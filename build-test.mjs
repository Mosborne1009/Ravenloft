import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

mkdirSync('dist') // Fail on stale output, especially a leftover production config.
const html = readFileSync('index.html', 'utf8')
  .replace('<script src="config.js"></script>', '')
  .replace(/(["'])rcl(?=_|["'])/g, '$1test-rcl')
  .replace('<title>', '<title>TEST · ')
  .replace('<body>', '<body><div style="text-align:center;background:#ffcf60;color:#191919;font:bold 14px system-ui;padding:5px">TEST BUILD · Local saves only · Firebase disabled</div>')
assert(html.includes('TEST BUILD'))
assert(html.includes("indexedDB.open('test-rcl'"))
assert.doesNotMatch(html, /src=["']config\.js|firebaseio\.com|firebasedatabase\.app|["']rcl(?:_|["'])/)
writeFileSync('dist/index.html', html)
const manifest = JSON.parse(readFileSync('manifest.json'))
manifest.name = manifest.short_name = 'Cowboy TEST'
writeFileSync('dist/manifest.json', JSON.stringify(manifest))
for (const asset of readdirSync('.').filter(name => /\.(gif|png|webp)$/.test(name))) {
  copyFileSync(asset, 'dist/' + asset)
}

