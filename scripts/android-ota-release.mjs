import { generateKeyPairSync, createPublicKey, createHash, randomBytes, createCipheriv, privateEncrypt, constants, sign } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, lstatSync, renameSync, realpathSync } from 'node:fs'
import { join, resolve, relative, isAbsolute, sep } from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { zipSync } from 'fflate'
import { OTA_PACKAGE, MAX_BUNDLE_BYTES, bundlePath, bundleVersion } from '../src/services/androidOtaProtocol.mjs'

const BRANCH = 'android/release-20261211'
const sha = data => createHash('sha256').update(data).digest('hex')
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const atomic = (path, data) => {
  const temp = path + '.tmp-' + randomBytes(6).toString('hex')
  writeFileSync(temp, data, { mode: 0o600, flag: 'wx' })
  renameSync(temp, path)
}
const json = (p, value) => atomic(p, JSON.stringify(value, null, 2) + '\n')
const readJson = p => JSON.parse(readFileSync(p, 'utf8'))

function keyInfo(dir, initialize = false) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const root = resolve(git('rev-parse', '--show-toplevel'))
  const rel = relative(realpathSync(root), realpathSync(dir))
  if (!rel || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep))) throw Error('Key directory must be outside the repository')
  const file = join(dir, 'private.pem')
  if (!existsSync(file)) {
    if (!initialize) throw Error('OTA key missing; initialize only for a new native release')
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'pkcs1', format: 'pem' },
    })
    writeFileSync(file, privateKey, { mode: 0o600, flag: 'wx' })
  }
  const privateKey = readFileSync(file)
  const publicKey = createPublicKey(privateKey)
  if (publicKey.asymmetricKeyType !== 'rsa' || publicKey.asymmetricKeyDetails.modulusLength !== 2048) throw Error('Invalid OTA key')
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  return { privateKey, publicPem: publicKey.export({ type: 'pkcs1', format: 'pem' }), publicSpki: spki.toString('base64'), fingerprint: sha(spki) }
}

export function createSignedBundle(zip, privateKey, nativeVersion, nativeCode, sequence) {
  if (!Number.isSafeInteger(sequence) || sequence < 1) throw Error('Invalid release sequence')
  const hash = sha(zip)
  const aesKey = randomBytes(16), iv = randomBytes(16)
  // Capgo v2 wire protocol: native pinned key authenticates the plaintext ZIP hash.
  const rsa = data => privateEncrypt({ key: privateKey, padding: constants.RSA_PKCS1_PADDING }, data)
  const cipher = createCipheriv('aes-128-cbc', aesKey, iv)
  const bytes = Buffer.concat([cipher.update(zip), cipher.final()])
  if (bytes.length > MAX_BUNDLE_BYTES) throw Error('Bundle exceeds Cloudflare Pages 25 MiB asset limit')
  const payload = {
    protocol: 1, packageId: OTA_PACKAGE, nativeVersion, nativeCode, sequence,
    version: bundleVersion(nativeCode, sequence), sha256: hash,
    path: bundlePath(nativeCode, sequence, hash), size: bytes.length,
    sessionKey: iv.toString('base64') + ':' + rsa(aesKey).toString('base64'),
    checksum: rsa(Buffer.from(hash, 'hex')).toString('hex'),
  }
  const data = Buffer.from(JSON.stringify(payload))
  return { bytes, payload, envelope: { payload: data.toString('base64'), signature: sign('sha256', data, privateKey).toString('base64') } }
}

function collectDist(root) {
  const files = Object.create(null)
  let total = 0
  function visit(folder, prefix = '') {
    for (const entry of readdirSync(folder).sort()) {
      if (entry.startsWith('.') || /[\\:\x00-\x1f]/.test(entry)) throw Error('Unexpected artifact: ' + entry)
      const file = join(folder, entry), path = prefix + entry
      const stat = lstatSync(file)
      if (stat.isSymbolicLink()) throw Error('Symlinks not allowed')
      if (stat.isDirectory()) visit(file, path + '/')
      else if (stat.isFile()) {
        if (/\.(apk|aab|dex|so|jar|exe|dll|pem|jks|keystore|p12|pfx)$/i.test(entry)) throw Error('Native or private artifact: ' + path)
        // Vite sourcemaps are not needed in live bundles.
        if (entry.endsWith('.map')) continue
        total += stat.size
        if (total > 200 * 1024 * 1024) throw Error('Unpacked bundle too large')
        files[path] = new Uint8Array(readFileSync(file))
      } else throw Error('Unexpected artifact: ' + path)
    }
  }
  visit(root)
  if (!files['index.html'] || !Object.keys(files).some(p => /^assets\/.+\.js$/.test(p))) throw Error('Missing built Vite application')
  return zipSync(files, { level: 6 })
}

function cleanBranch() {
  if (git('branch', '--show-current') !== BRANCH || git('status', '--porcelain', '--untracked-files=no')) throw Error('Use a clean Android release branch')
  return git('rev-parse', 'HEAD')
}

// Allow only web application source/assets between native and web release.
export function isWebOnlyPath(path) {
  if (/^(src\/main\.jsx|src\/components\/system\/AndroidLiveUpdate\.jsx|src\/services\/androidOtaProtocol\.mjs)$/.test(path)) return false
  return /^(src\/|public\/|index\.html$)/.test(path) && !/\.(apk|aab|dex|so|jar|exe|dll|pem|jks|keystore|p12|pfx)$/i.test(path)
}

function baseline(dir, code) { return join(dir, `native-${code}.json`) }
function validateNative(version, code) {
  if (!/^\d+\.\d+\.\d+$/.test(version) || !Number.isSafeInteger(code) || code < 2 || code > 2100000000) throw Error('Invalid native release')
}

function run() {
  const [command, ...args] = process.argv.slice(2)
  const arg = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
  const dirArg = arg('--key-dir')
  if (!dirArg) throw Error('Missing --key-dir')
  const dir = resolve(dirArg)
  const key = keyInfo(dir, command === 'key-info' && args.includes('--initialize'))
  if (command === 'key-info') {
    const { publicPem, publicSpki, fingerprint } = key
    console.log(JSON.stringify({ publicPem, publicSpki, fingerprint }))
    return
  }
  const version = arg('--native-version'), code = Number(arg('--native-code'))
  validateNative(version, code)
  const statePath = baseline(dir, code)
  if (command === 'record-native') {
    const commit = arg('--commit')
    if (!/^[0-9a-f]{40}$/.test(commit) || git('rev-parse', 'HEAD') !== commit) throw Error('Native baseline changed')
    if (existsSync(statePath)) {
      const old = readJson(statePath)
      if (old.commit !== commit || old.nativeVersion !== version || old.fingerprint !== key.fingerprint) throw Error('Do not reuse a native version code')
      return
    }
    json(statePath, { nativeVersion: version, nativeCode: code, commit, fingerprint: key.fingerprint, sequence: 0 })
    return
  }
  if (command !== 'check' && command !== 'package') throw Error('Unknown command')
  const head = cleanBranch()
  const state = readJson(statePath)
  if (state.nativeVersion !== version || state.nativeCode !== code || state.fingerprint !== key.fingerprint) throw Error('Native baseline / key mismatch')
  execFileSync('git', ['merge-base', '--is-ancestor', state.commit, head])
  const changed = git('diff', '--name-only', '--no-renames', state.commit, head).split(/\r?\n/).filter(Boolean)
  const blocked = changed.filter(path => !isWebOnlyPath(path))
  if (blocked.length) throw Error('New AAB required for changed files:\n' + blocked.join('\n'))
  // Only release changes explicitly approved on the Android branch; never build from main.
  if (command === 'check') return
  const sequence = state.sequence + 1
  const { bytes, payload, envelope } = createSignedBundle(collectDist('dist'), key.privateKey, version, code, sequence)
  const publish = join(dir, 'pages-upload')
  const channel = join(publish, `v${code}`)
  mkdirSync(join(channel, 'bundles'), { recursive: true })
  const channels = readdirSync(publish).filter(name => /^v[0-9]+$/.test(name))
  const headers = '/*\n  Access-Control-Allow-Origin: *\n  X-Content-Type-Options: nosniff\n' +
    channels.map(name => `/${name}/manifest.json\n  Cache-Control: no-store\n/${name}/bundles/*\n  Cache-Control: public, max-age=31536000, immutable\n`).join('')
  atomic(join(publish, '_headers'), headers)
  // Bump before exposing the manifest so the same sequence is never reused.
  json(statePath, { ...state, sequence, releaseCommit: head })
  atomic(join(publish, payload.path.slice(1)), bytes)
  json(join(channel, 'manifest.json'), envelope)
  console.log('Signed web update ' + payload.version + ': ' + publish)
  console.log('Upload ONLY the pages-upload directory to budgetkazpei-android-updates (production).')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { run() } catch (e) { console.error(e.message); process.exitCode = 1 }
}
