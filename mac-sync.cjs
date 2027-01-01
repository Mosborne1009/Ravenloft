// Copied beside the encrypted files so launchers survive moving the checkout.
const fs = require('node:fs')
const path = require('node:path')
const { randomBytes, createCipheriv, createDecipheriv } = require('node:crypto')
const { execFileSync, spawn } = require('node:child_process')
const service = 'Ravenloft-Test'
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

function keyFor(dir) {
  const account = path.basename(dir)
  if (!/^[a-zA-Z0-9-]+$/.test(account)) throw Error('Invalid backup folder')
  const read = () =>
    Buffer.from(
      execFileSync('/usr/bin/security', ['find-generic-password', '-s', service, '-a', account, '-w'], {
        encoding: 'utf8',
      }).trim(),
      'hex',
    )
  if (require.main === module) return read()
  const key = randomBytes(32)
  // Send the key on stdin so it never appears in process arguments.
  execFileSync('/usr/bin/security', ['-i'], {
    input: `add-generic-password -s ${service} -a ${account} -w ${key.toString('hex')}\n`,
    stdio: ['pipe', 'ignore', 'ignore'],
  })
  if (!read().equals(key)) throw Error('Keychain verification failed')
  return key
}

function decrypt(dir, name, key) {
  const bytes = fs.readFileSync(path.join(dir, name + '.sealed'))
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
  cipher.setAAD(Buffer.from(name))
  cipher.setAuthTag(bytes.subarray(12, 28))
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()])
}

function link(dir, name, key) {
  const url = JSON.parse(decrypt(dir, name, key))
  if (!/^https:\/\/ayalciobotaru\.github\.io\/Ravenloft-test\/\?g=[a-f0-9]{32}#dm=[a-f0-9]{48}$/.test(url))
    throw Error('Invalid test link')
  return url
}

module.exports = (dir) => {
  fs.accessSync(chrome, fs.constants.X_OK)
  const key = keyFor(dir)
  fs.copyFileSync(__filename, path.join(dir, 'mac-sync.cjs'), fs.constants.COPYFILE_EXCL)
  return (name, value) => {
    const data = Buffer.from(JSON.stringify(value))
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    cipher.setAAD(Buffer.from(name))
    const body = Buffer.concat([cipher.update(data), cipher.final()])
    fs.writeFileSync(path.join(dir, name + '.sealed'), Buffer.concat([iv, cipher.getAuthTag(), body]), {
      flag: 'wx',
      mode: 0o600,
    })
    if (!decrypt(dir, name, key).equals(data)) throw Error('Backup verification failed')
    if (name === 'before') return
    link(dir, name, key)
    fs.writeFileSync(
      path.join(dir, name + '.command'),
      `#!/bin/zsh\ncd "${'$'}{0:A:h}" || exit 1\nexec "${process.execPath}" mac-sync.cjs "${name}"\n`,
      { flag: 'wx', mode: 0o700 },
    )
  }
}

if (require.main === module) {
  const name = process.argv[2]
  if (!/^Campaign-\d+-\d+-characters$/.test(name)) throw Error('Invalid campaign')
  const url = link(__dirname, name, keyFor(__dirname))
  if (process.argv[3] !== '--check') {
    const child = spawn(
      chrome,
      ['--user-data-dir=' + path.join(__dirname, 'profile-' + name), '--no-first-run', url],
      { detached: true, stdio: 'ignore' },
    )
    child.unref()
  }
}
