const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const lib = (name) => require('./node_modules/firebase-tools/lib/' + name)
const { Client } = lib('apiv2')
const project = 'ravenloft-test-ayal'
const source = new Client({ urlPrefix: 'https://dnd-app-58c89-default-rtdb.firebaseio.com' })
const target = new Client({ urlPrefix: 'https://ravenloft-test-ayal-default-rtdb.firebaseio.com' })
const random = (n) => randomBytes(n).toString('hex')
const fields = ['cls', 'rs', 'atk', 'lvl', 'max', 'ac', 'sp', 'pp', 'dc']
const mac = process.platform === 'darwin'
let seal
const root = mac
  ? path.join(require('node:os').homedir(), 'Library', 'Application Support')
  : process.env.LOCALAPPDATA
const dir = path.join(root, 'Ravenloft-Test', new Date().toISOString().replace(/[:.]/g, '-'))

function powershell(command, input = '', extra = {}) {
  return execFileSync(
    'pwsh.exe',
    ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop';" + command],
    { input, encoding: 'utf8', windowsHide: true, env: { ...process.env, SYNC_DIR: dir, ...extra } },
  )
}
function protect(name, value) {
  if (mac) return seal(name, value)
  const sealed = powershell(
    `
    $s=ConvertTo-SecureString ([Console]::In.ReadToEnd()) -AsPlainText -Force
    $encrypted=ConvertFrom-SecureString $s
    if((ConvertTo-SecureString $encrypted | ConvertFrom-SecureString -AsPlainText) -cne (ConvertFrom-SecureString $s -AsPlainText)){throw 'Backup verification failed'}
    $encrypted`,
    Buffer.from(JSON.stringify(value)).toString('base64'),
  )
  fs.writeFileSync(path.join(dir, name + '.dpapi'), sealed.trim(), { flag: 'wx' })
}
function launcher(name, gid, key) {
  protect(name, 'https://ayalciobotaru.github.io/Ravenloft-test/?g=' + gid + '#dm=' + key)
  if (mac) return
  fs.copyFileSync(path.join(__dirname, 'test-shortcuts.ps1'), path.join(dir, 'launch.ps1'))
  fs.writeFileSync(
    path.join(dir, name + '.cmd'),
    '@echo off\r\npwsh.exe -NoProfile -File "%~dp0launch.ps1" "' + name + '"\r\n',
  )
  execFileSync('pwsh.exe', ['-NoProfile', '-File', path.join(dir, 'launch.ps1'), name, '-Check'])
}
async function sync() {
  await lib('requireAuth').requireAuth({ ...lib('auth').getGlobalDefaultAccount(), project })
  const before = (await target.get('/.json')).body
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  if (mac) seal = require('./mac-sync.cjs')(dir)
  console.log(dir)
  protect('before', { project, data: before })
  const campaigns = (await source.get('/dm.json')).body
  const updates = {}
  let count = 0
  for (const [old, r] of Object.entries(campaigns || {})) {
    assert.match(old, /^[\w-]+$/)
    const s = JSON.parse(r.j, (k, v) =>
      /^(nt|inv|notes?|inventory|dmkey|uid|password|secret|email)$/i.test(k) ? undefined : v,
    )
    assert(Array.isArray(s.party) && Array.isArray(s.battles))
    const gid = random(16),
      key = random(24)
    for (const node of ['dm', 'games', 'dmkeys', 'owners']) assert(!before?.[node]?.[gid])
    const sheets = (await source.get('/games/' + old + '/sheets.json')).body || {}
    const game = { party: { j: JSON.stringify(s.party.map((p) => ({ id: p.id, n: p.name }))) } }
    let copied = 0
    for (const p of s.party) {
      if (!Object.hasOwn(sheets, p.id)) continue
      assert.match(p.id, /^[\w-]+$/)
      const sh = JSON.parse(sheets[p.id])
      const safe = { pid: p.id, u: Date.now() }
      for (const k of fields) if (['number', 'string'].includes(typeof sh[k])) safe[k] = sh[k]
      // Older sheets may store combat stats only on the DM party member.
      for (const k of ['max', 'ac', 'sp', 'pp', 'dc']) {
        if (!Object.hasOwn(sh, k) && Number.isFinite(p[k])) safe[k] = p[k]
      }
      game.sheets ??= {}
      game.sheets[p.id] = JSON.stringify(safe)
      copied++
    }
    const name = 'Campaign-' + ++count + '-' + s.party.length + '-characters'
    launcher(name, gid, key)
    updates['dmkeys/' + gid] = { [key]: true }
    updates['dm/' + gid] = { j: JSON.stringify(s), t: Date.now(), d: 'test-import' }
    updates['games/' + gid] = game
    console.log(name, s.battles.length, 'battles', copied, 'sheets')
  }
  assert(count > 0)
  await target.request({ method: 'PATCH', path: '/.json', body: updates })
  for (const [p, expected] of Object.entries(updates)) {
    const actual = (await target.get('/' + p + '.json')).body
    if (!require('node:util').isDeepStrictEqual(actual, expected))
      throw Error('Verification failed for ' + p.split('/')[0])
  }
  console.log('Verified', count, 'new campaigns')
}
sync().catch((e) => {
  console.error(
    e.name,
    e.status || '',
    e.stack?.split('\n').find((l) => l.includes('sync-test.cjs:')),
  )
  process.exitCode = 1
})
