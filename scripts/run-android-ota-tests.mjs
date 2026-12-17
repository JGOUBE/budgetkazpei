import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, createHash, createDecipheriv, publicDecrypt, constants, sign } from 'node:crypto'
import { createSignedBundle, isWebOnlyPath } from './android-ota-release.mjs'
import { verifyManifest, scheduleVerifiedUpdate, OTA_ORIGIN } from '../src/services/androidOtaProtocol.mjs'
import { zipSync, unzipSync } from 'fflate'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const config = { nativeVersion: '1.0.25', nativeCode: 27, publicSpki: publicKey.export({ type: 'spki', format: 'der' }).toString('base64') }
const zip = Buffer.from(zipSync({ 'index.html': new TextEncoder().encode('<html>BudgetKazPei</html>'), 'assets/app.js': new Uint8Array([1, 2, 3]) }))
const release = createSignedBundle(zip, privateKey, '1.0.25', 27, 1)
const raw = JSON.stringify(release.envelope)
const signed = payload => {
  const b = Buffer.from(JSON.stringify(payload))
  return JSON.stringify({ payload: b.toString('base64'), signature: sign('sha256', b, privateKey).toString('base64') })
}

test('signed manifest and native-compatible encrypted ZIP roundtrip', async () => {
  const m = await verifyManifest(raw, config)
  const [iv, encryptedKey] = m.sessionKey.split(':').map(s => Buffer.from(s, 'base64'))
  const decrypt = bytes => publicDecrypt({ key: publicKey, padding: constants.RSA_PKCS1_PADDING }, bytes)
  const cipher = createDecipheriv('aes-128-cbc', decrypt(encryptedKey), iv)
  const plaintext = Buffer.concat([cipher.update(release.bytes), cipher.final()])
  assert.deepEqual(plaintext, zip)
  assert.equal(decrypt(Buffer.from(m.checksum, 'hex')).toString('hex'), createHash('sha256').update(zip).digest('hex'))
  assert.ok(unzipSync(plaintext)['index.html'])
})
test('refuses tampered signature, wrong public key and incompatible native release', async () => {
  const changed = { ...release.envelope, payload: Buffer.from('{}').toString('base64') }
  await assert.rejects(verifyManifest(JSON.stringify(changed), config))
  await assert.rejects(verifyManifest(raw, { ...config, nativeCode: 26 }))
  await assert.rejects(verifyManifest(raw, { ...config, nativeVersion: '1.0.24' }))
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey
  await assert.rejects(verifyManifest(raw, { ...config, publicSpki: other.export({ type: 'spki', format: 'der' }).toString('base64') }))
})
test('refuses signed foreign path, invalid sequence and package', async () => {
  for (const change of [{ path: 'https://other.invalid/file.zip' }, { sequence: 0 }, { packageId: 'other.app' }, { size: 999999999 }, { checksum: '' }]) {
    await assert.rejects(verifyManifest(signed({ ...release.payload, ...change }), config))
  }
})
function mock() {
  const events = [], data = new Map()
  const storage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) }
  const plugin = {
    current: async () => ({ bundle: { version: 'builtin' } }),
    getNextBundle: async () => null,
    list: async () => ({ bundles: [] }),
    download: async opts => { events.push(opts.url); return { id: 'bundle', version: release.payload.version, checksum: release.payload.sha256 } },
    next: async ({ id }) => events.push(id),
  }
  return { plugin, storage, events }
}
test('downloads and schedules, never force reloads, prevents replay after rollback', async () => {
  const { plugin, storage, events } = mock()
  assert.equal(await scheduleVerifiedUpdate(plugin, release.payload, storage), true)
  assert.deepEqual(events, [OTA_ORIGIN + release.payload.path, 'bundle'])
  assert.equal(await scheduleVerifiedUpdate(plugin, release.payload, storage), false)
})
test('does not replace pending install, reinstall a known version or schedule corrupt ZIP', async () => {
  const { plugin, storage, events } = mock()
  plugin.getNextBundle = async () => ({ id: 'other' })
  assert.equal(await scheduleVerifiedUpdate(plugin, release.payload, storage), false)
  plugin.getNextBundle = async () => null
  plugin.list = async () => ({ bundles: [{ version: release.payload.version, status: 'error' }] })
  assert.equal(await scheduleVerifiedUpdate(plugin, release.payload, storage), false)
  plugin.list = async () => ({ bundles: [] })
  plugin.download = async () => ({ id: 'bad', version: release.payload.version, checksum: 'invalid' })
  await assert.rejects(scheduleVerifiedUpdate(plugin, release.payload, storage))
  assert.deepEqual(events, [])
})
test('native, dependencies and OTA trust changes require a new AAB', () => {
  for (const path of ['android/app/build.gradle','package-lock.json','capacitor.config.json','scripts/build-android-aab.ps1','src/services/androidOtaProtocol.mjs','src/components/system/AndroidLiveUpdate.jsx','src/file.apk']) assert.equal(isWebOnlyPath(path), false)
  for (const path of ['src/App.jsx','public/icon.png','index.html']) assert.equal(isWebOnlyPath(path), true)
})
