import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const environments = {
  preview: ['test-firebase.json', 'ravenloft-test-ayal', '1:181679766518:web:6c942e1b0dbe4ff98625d7'],
  production: ['production-firebase.json', 'dnd-app-58c89', '1:353910417661:web:ea3320ca84d4548c937694'],
}

export function releaseConfig(target, supplied) {
  assert(Object.hasOwn(environments, target), 'Unknown release target')
  const [file, project, appId] = environments[target]
  const config =
    supplied === undefined ? JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) : supplied
  assert.equal(config.projectId, project)
  assert.equal(config.appId, appId)
  assert.equal(config.databaseURL, 'https://' + project + '-default-rtdb.firebaseio.com')
  assert.equal(config.authDomain, project + '.firebaseapp.com')
  assert.equal(config.messagingSenderId, appId.split(':')[1])
  assert([project + '.appspot.com', project + '.firebasestorage.app'].includes(config.storageBucket))
  assert(typeof config.apiKey === 'string' && config.apiKey.trim().length > 0, 'Missing Firebase web API key')
  const fields = [
    'projectId',
    'appId',
    'databaseURL',
    'authDomain',
    'messagingSenderId',
    'storageBucket',
    'apiKey',
  ]
  return Object.fromEntries(fields.map((field) => [field, config[field]]))
}
