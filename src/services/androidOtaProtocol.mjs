// Fixed Android release channel. No user/account data is sent to this endpoint.
export const OTA_ORIGIN = 'https://budgetkazpei-android-updates.pages.dev'
export const OTA_PACKAGE = 'com.budgetkazpei.app'
export const MAX_BUNDLE_BYTES = 25 * 1024 * 1024
const MAX_MANIFEST_BYTES = 16384
const hex = (v, n) => typeof v === 'string' && v.length === n && /^[0-9a-f]+$/.test(v)
const base64 = (v, n) => typeof v === 'string' && v.length === n && /^[A-Za-z0-9+/]+={0,2}$/.test(v)
const decode = v => Uint8Array.from(atob(v), c => c.charCodeAt(0))
export const bundleVersion = (code, sequence) => `${code}.0.${sequence}`
export const bundlePath = (code, sequence, hash) => `/v${code}/bundles/${sequence}-${hash}.zip`
export const manifestPath = code => `/v${code}/manifest.json`

export async function verifyManifest(raw, { nativeVersion, nativeCode, publicSpki }, subtle = globalThis.crypto.subtle) {
  if (typeof raw !== 'string' || raw.length > MAX_MANIFEST_BYTES) throw Error('Invalid manifest size')
  const envelope = JSON.parse(raw)
  if (typeof envelope.payload !== 'string' || !base64(envelope.signature, 344)) throw Error('Invalid envelope')
  const bytes = decode(envelope.payload)
  const key = await subtle.importKey('spki', decode(publicSpki), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
  if (!await subtle.verify('RSASSA-PKCS1-v1_5', key, decode(envelope.signature), bytes)) throw Error('Untrusted manifest')
  const m = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  if (m.protocol !== 1 || m.packageId !== OTA_PACKAGE || m.nativeVersion !== nativeVersion ||
      m.nativeCode !== nativeCode || !Number.isSafeInteger(m.sequence) || m.sequence < 1 ||
      m.version !== bundleVersion(nativeCode, m.sequence) || !hex(m.sha256, 64) ||
      m.path !== bundlePath(nativeCode, m.sequence, m.sha256) ||
      !Number.isSafeInteger(m.size) || m.size < 16 || m.size > MAX_BUNDLE_BYTES ||
      !hex(m.checksum, 512) || typeof m.sessionKey !== 'string') throw Error('Incompatible manifest')
  const keyParts = m.sessionKey.split(':')
  if (keyParts.length !== 2 || !base64(keyParts[0], 24) || !base64(keyParts[1], 344)) throw Error('Invalid session key')
  return m
}

const versionSequence = (version, code) => {
  const match = new RegExp(`^${code}\\.0\\.([1-9][0-9]*)$`).exec(version ?? '')
  return match && Number.isSafeInteger(Number(match[1])) ? Number(match[1]) : 0
}

export async function scheduleVerifiedUpdate(plugin, m, storage) {
  const storageKey = `bkp:android-ota:${m.nativeCode}:accepted`
  const current = await plugin.current()
  const pending = await plugin.getNextBundle()
  if (pending?.id && pending.id !== 'builtin') return false
  const seen = Number(storage.getItem(storageKey) || 0)
  if (m.sequence <= Math.max(Number.isSafeInteger(seen) ? seen : 0, versionSequence(current.bundle?.version, m.nativeCode))) return false
  const { bundles } = await plugin.list()
  // Never reinstall a bundle already attempted (including a native rollback).
  if (bundles.some(b => b.version === m.version)) return false
  const result = await plugin.download({
    url: OTA_ORIGIN + m.path, version: m.version, sessionKey: m.sessionKey, checksum: m.checksum,
  })
  if (!result?.id || result.version !== m.version || result.checksum !== m.sha256) throw Error('Downloaded bundle mismatch')
  // Record before scheduling: never loop on an update that cannot boot.
  storage.setItem(storageKey, String(m.sequence))
  await plugin.next({ id: result.id })
  return true
}

export async function fetchVerifiedManifest(config, fetcher = fetch) {
  const response = await fetcher(OTA_ORIGIN + manifestPath(config.nativeCode), {
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(8000),
  })
  if (response.status === 404) return null
  if (!response.ok) throw Error('Update server unavailable')
  const length = Number(response.headers.get('content-length'))
  if (length > MAX_MANIFEST_BYTES) throw Error('Manifest too large')
  return verifyManifest(await response.text(), config)
}
