import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const out = process.argv[2] || 'dist'
mkdirSync(out) // Fail on stale output, especially a leftover production config.
const html = readFileSync('index.html', 'utf8')
  .replace('<script src="config.js"></script>', '<script src="test-config.js"></script>')
  .replace(/(["'])rcl(?=_|["'])/g, '$1test-rcl')
  .replace('<title>', '<title>TEST · ')
  .replace('<body>', '<body><div style="text-align:center;background:#ffcf60;color:#191919;font:bold 14px system-ui;padding:5px">TEST BUILD · Test Firebase · Synthetic campaigns only</div>')
assert(html.includes('TEST BUILD'))
assert(html.includes("openMirror('test-rcl'"))
assert.doesNotMatch(html, /src=["']config\.js|firebaseio\.com|firebasedatabase\.app|["']rcl(?:_|["'])/)
const config = JSON.parse(readFileSync('test-firebase.json', 'utf8'))
assert.equal(config.projectId, 'ravenloft-test-ayal')
assert.equal(config.appId, '1:181679766518:web:6c942e1b0dbe4ff98625d7')
assert.equal(config.databaseURL, 'https://ravenloft-test-ayal-default-rtdb.firebaseio.com')
assert.equal(config.authDomain, 'ravenloft-test-ayal.firebaseapp.com')
assert(html.includes('src="test-config.js"'))
writeFileSync(out + '/test-config.js', 'window.FB_CONFIG = ' + JSON.stringify(config) + ';')
writeFileSync(out + '/index.html', html)
for (const directory of ['data', 'domain', 'schemas', 'services']) {
  mkdirSync(out + '/' + directory)
  for (const file of readdirSync(directory).filter(name => name.endsWith('.mjs'))) {
    copyFileSync(directory + '/' + file, out + '/' + directory + '/' + file)
  }
}
const manifest = JSON.parse(readFileSync('manifest.json'))
manifest.name = manifest.short_name = 'Cowboy TEST'
writeFileSync(out + '/manifest.json', JSON.stringify(manifest))
for (const asset of readdirSync('.').filter(name => /\.(gif|png|webp)$/.test(name))) {
  copyFileSync(asset, out + '/' + asset)
}
