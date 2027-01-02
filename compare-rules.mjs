import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'

const read = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))
const deployed = read('deployed.local.json')
if (!deployed.rules) throw Error('Expected a JSON rules object, never a database export')
if (isDeepStrictEqual(deployed, read('config/review.rules.json'))) {
  console.log('Export matches review copy')
} else {
  console.error('Rules differ from review copy. Inspect locally before rollout.')
  process.exitCode = 1
}
