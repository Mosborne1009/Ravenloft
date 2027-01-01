import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { build } from 'vite'

const out = resolve(process.argv[2] || 'dist')
const target = process.argv[3] || 'preview'
assert(['preview', 'combat-fixture', 'multiplayer-fixture'].includes(target))
const preview = target !== 'combat-fixture'
const fixture = target !== 'preview'
const config = JSON.parse(readFileSync('test-firebase.json', 'utf8'))
assert.equal(config.projectId, 'ravenloft-test-ayal')
assert.equal(config.appId, '1:181679766518:web:6c942e1b0dbe4ff98625d7')
assert.equal(config.databaseURL, 'https://ravenloft-test-ayal-default-rtdb.firebaseio.com')
assert.equal(config.authDomain, 'ravenloft-test-ayal.firebaseapp.com')
mkdirSync(out) // Never clean or reuse a caller's folder.
const plugins = []
if (fixture) {
  const { browserBindings } = await import('./test/browser-bindings.mjs')
  plugins.push({
    name: 'playwright-only',
    transform(source, id) {
      if (id === resolve('src/main.js')) return source + '\n' + browserBindings()
    },
  })
}
await build({
  base: './',
  mode: preview ? 'preview' : 'combat-fixture',
  plugins,
  logLevel: 'warn',
  build: { target: 'es2022', outDir: out, emptyOutDir: false },
})
const assets = readdirSync(out + '/assets').filter((name) => name.endsWith('.js'))
const bundle = assets.map((file) => readFileSync(out + '/assets/' + file, 'utf8')).join('\n')
assert.equal(bundle.includes('__browserFixture'), fixture)
assert.doesNotMatch(bundle, /dnd-app-58c89|firebaseio\.com|firebasedatabase\.app/)
if (preview) {
  assert(bundle.includes('test-rcl'))
  assert.doesNotMatch(bundle, /["'`]rcl(?:_|["'`])/)
  const html = readFileSync(out + '/index.html', 'utf8')
    .replace('<title>', '<title>TEST · ')
    .replace(
      '<body>',
      '<body><div class="test-banner">TEST BUILD · Test Firebase · Synthetic campaigns only</div>',
    )
    .replace('</head>', '<script src="./test-config.js"></script></head>')
  assert(html.includes('TEST BUILD') && html.includes('src="./test-config.js"'))
  assert.doesNotMatch(html, /src=["']config\.js|firebaseio\.com|firebasedatabase\.app/)
  writeFileSync(out + '/index.html', html)
  writeFileSync(out + '/test-config.js', 'window.FB_CONFIG = ' + JSON.stringify(config) + ';')
  const manifest = JSON.parse(readFileSync(out + '/manifest.json'))
  manifest.name = manifest.short_name = 'Cowboy TEST'
  writeFileSync(out + '/manifest.json', JSON.stringify(manifest))
}
