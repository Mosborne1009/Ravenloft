import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { build, normalizePath } from 'vite'

import { releaseConfig } from './config/release.mjs'

const production = process.argv[2] === '--production'
const out = resolve(process.argv[production ? 3 : 2] || (production ? 'dist-production' : 'dist'))
const target = production ? 'production' : (process.argv[3] ?? 'preview')
assert(
  process.argv.length <= 4 &&
    (production || ['preview', 'combat-fixture', 'multiplayer-fixture'].includes(target)),
  'Unknown build target',
)
const preview = !production && target !== 'combat-fixture'
const fixture = target.endsWith('-fixture')
const config = releaseConfig(production ? 'production' : 'preview')
mkdirSync(out) // Never clean or reuse a caller's folder.
const plugins = []
if (fixture) {
  plugins.push({
    name: 'playwright-only',
    transform(source, id) {
      if (normalizePath(id) === normalizePath(resolve('src/main.ts')))
        return source + "\nimport {installFixture} from '../test/fixture.ts'\ninstallFixture()"
    },
  })
}
await build({
  base: './',
  mode: production ? 'production' : preview ? 'preview' : 'combat-fixture',
  plugins,
  logLevel: 'warn',
  build: { target: 'es2022', outDir: out, emptyOutDir: false },
})
const assets = readdirSync(out + '/assets').filter((name) => name.endsWith('.js'))
const bundle = assets.map((file) => readFileSync(out + '/assets/' + file, 'utf8')).join('\n')
assert.equal(bundle.includes('__browserFixture'), fixture)
assert.doesNotMatch(bundle, /dnd-app-58c89|ravenloft-test-ayal|firebaseio\.com|firebasedatabase\.app/)
if (production) {
  assert.doesNotMatch(bundle, /test-rcl|test-config\.js/)
  assert(bundle.includes('rcl_game'))
  const html = readFileSync(out + '/index.html', 'utf8').replace(
    '</head>',
    '<script src="./config.js"></script></head>',
  )
  assert(html.includes('src="./config.js"'))
  assert.doesNotMatch(html, /TEST BUILD|test-config|test-banner|ravenloft-test-ayal/)
  writeFileSync(out + '/index.html', html)
  writeFileSync(out + '/config.js', 'window.FB_CONFIG = ' + JSON.stringify(config) + ';')
} else if (preview) {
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
