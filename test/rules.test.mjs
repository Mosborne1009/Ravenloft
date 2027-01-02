import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'

const projectId = 'demo-ravenloft'
assert.equal(process.env.FIREBASE_DATABASE_EMULATOR_HOST, '127.0.0.1:9000')

async function setup(t, file) {
  const env = await initializeTestEnvironment({
    projectId,
    database: { rules: readFileSync(file, 'utf8') },
  })
  t.after(() => env.cleanup())
  await env.clearDatabase()
  const client = (uid) => {
    const ctx = uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()
    const db = ctx.database()
    return (path) => db.ref(path)
  }
  const dm = client('dm'),
    alice = client('alice'),
    bob = client('bob')
  await dm('dmkeys/g/secret').set(true)
  await dm('owners/g/dm').set('secret')
  await alice('games/g/claimed/a').set('alice')
  await dm('games/g/sheets/a').set('{"nt":"private"}')
  return { env, dm, alice, bob, guest: client(null) }
}

test('review copy exposes sheets to an unrelated signed-in player', async (t) => {
  const { bob } = await setup(t, 'config/review.rules.json')
  assert.equal((await bob('games/g').once('value')).child('sheets/a').val(), '{"nt":"private"}')
})

test('candidate permissions', async (t) => {
  const { dm, alice, bob, guest } = await setup(t, 'config/database.rules.json')
  const read = (ref) => ref.once('value')
  await t.test('only key holders can register on an existing game', async () => {
    await assertFails(bob('dmkeys/g/other').set(true))
    await assertFails(bob('owners/g/bob').set('other'))
    for (const path of ['dmkeys/g', 'owners/g/dm', 'dm/g']) await assertFails(read(bob(path)))
    await assertFails(bob('dm/g').set('fake'))
    await dm('dm/g').set({ j: '{}' })
    await assertSucceeds(read(dm('dm/g')))
    await assertFails(dm('dm/other').set('fake'))
  })
  await t.test('shared views remain accessible only to signed-in clients', async () => {
    for (const node of ['party', 'live']) {
      const path = 'games/g/' + node
      await dm(path).set({ j: '[]' })
      await assertFails(read(guest(path)))
      await assertSucceeds(read(bob(path)))
      await assertFails(bob(path).remove())
    }
    await assertSucceeds(read(alice('games/g/claimed')))
    await assertFails(bob('games/g/claimed/a').set('bob'))
    await assertFails(bob('games/g/claimed/a').remove())
  })
  await t.test('sheet access requires both claim and DM approval', async () => {
    const sheet = 'games/g/sheets/a'
    const approval = 'games/g/approved/a'
    await assertFails(read(alice(sheet)))
    await assertFails(alice(approval).set('alice'))
    await dm(approval).set('alice')
    await alice(sheet).set('{"inv":"private"}')
    await assertSucceeds(read(alice(sheet)))
    await assertSucceeds(read(dm('games/g/sheets')))
    for (const path of ['games/g', 'games/g/sheets', sheet, approval]) await assertFails(read(bob(path)))
    await assertFails(bob(sheet).set('{}'))
    await assertFails(alice(sheet).set('x'.repeat(20000)))
    const shared = 'games/g/shared/a'
    assert.equal((await read(bob(shared))).exists(), false)
    await alice(shared).set('public excerpt')
    assert.equal((await read(bob(shared))).val(), 'public excerpt')
    await assertFails(bob(shared).remove())
    await alice(shared).remove()
    await assertFails(dm('games/g/claimed/a').remove())
    await dm('games/g').update({ 'claimed/a': null, 'approved/a': null })
    await bob('games/g/claimed/a').set('bob')
    await assertFails(read(alice(sheet)))
    await assertFails(read(bob(sheet)))
    await assertFails(bob(sheet).remove())
  })
  await t.test('initiative is scoped, validated and resettable by DM', async () => {
    const path = 'games/g/inits/a'
    await bob(path).set({ v: 12, t: 123 })
    await assertFails(read(alice(path)))
    await assertFails(alice(path).set({ v: 1, t: 123 }))
    for (const x of [
      { v: 61, t: 1 },
      { v: 1.5, t: 1 },
      { v: 1, t: 'x' },
      { v: 1, t: 2, x: true },
    ])
      await assertFails(bob(path).set(x))
    await assertSucceeds(read(dm('games/g/inits')))
    await dm('games/g/inits').remove()
  })
})

test('self-release revokes access and removes excerpts without a connected DM', async (t) => {
  const { dm, alice, bob } = await setup(t, 'config/database.rules.json')
  await dm('games/g/approved/a').set('alice')
  await alice('games/g/shared/a').set('excerpt')
  const release = { 'claimed/a': null, 'approved/a': null, 'shared/a': null }
  await assertFails(bob('games/g').update(release))
  await assertFails(bob('games/g/approved/a').remove())
  await assertFails(alice('games/g/claimed/a').remove())
  await assertFails(alice('games/g').update({ 'claimed/a': null, 'approved/a': null }))
  await assertFails(alice('games/g').update({ 'claimed/a': null, 'shared/a': null }))
  await assertSucceeds(alice('games/g').update(release))
  assert.equal((await bob('games/g/shared/a').once('value')).exists(), false)
  await assertFails(dm('games/g/approved/a').set('alice'))
  await alice('games/g/claimed/a').set('alice')
  await assertFails(alice('games/g/sheets/a').once('value'))
  await assertFails(alice('games/g/sheets/a').set('{}'))
  await assertFails(alice('games/g/approved/a').set('alice'))
  await assertFails(dm('games/g/approved/a').set('bob'))
  await dm('games/g/approved/a').set('alice')
  assert.equal((await alice('games/g/sheets/a').once('value')).val(), '{"nt":"private"}')
})

test('legacy stale approval cannot be reused by a direct reclaim', async (t) => {
  const { dm, alice, env } = await setup(t, 'config/database.rules.json')
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx.database().ref('games/g').update({
      'claimed/a': null,
      'approved/a': 'alice',
      'shared/a': 'old excerpt',
    })
  })
  await assertFails(alice('games/g/claimed/a').set('alice'))
  await assertSucceeds(
    alice('games/g').update({
      'claimed/a': 'alice',
      'approved/a': null,
      'shared/a': null,
    }),
  )
  await assertFails(alice('games/g/sheets/a').once('value'))
  assert.equal((await dm('games/g/approved/a').once('value')).exists(), false)
})

test('legacy and candidate cutover, write freeze and isolated rollback preserve private records', async (t) => {
  const baseline = readFileSync('config/review.rules.json', 'utf8')
  const candidate = readFileSync('config/database.rules.json', 'utf8')
  const paused = JSON.stringify({ rules: { '.read': false, '.write': false } })
  const { dm } = await setup(t, 'config/review.rules.json')
  await dm('dm/g').set({ j: '{"party":[]}', t: 1, d: 'fixture' })
  // The new client writes three sibling paths even on first claim.
  const claim = { 'claimed/b': 'bob', 'approved/b': null, 'shared/b': null }
  const fresh = async (rules) => {
    const env = await initializeTestEnvironment({ projectId, database: { rules } })
    t.after(() => env.cleanup())
    return (uid) => env.authenticatedContext(uid).database().ref('games/g')
  }
  const old = await fresh(baseline)
  await assertFails(old('bob').update(claim))
  const read = (ref) => ref.once('value')
  const freeze = async () => {
    const user = await fresh(paused)
    await assertFails(read(user('alice').child('sheets/a')))
    await assertFails(user('dm').child('live').set({ j: '{}' }))
    await assertFails(user('dm').root.child('dm/g').remove())
  }
  await freeze()
  const current = await fresh(candidate)
  await assertFails(read(current('alice').child('sheets')))
  await assertFails(read(current('alice').child('sheets/a')))
  await assertSucceeds(current('bob').update(claim))
  await current('dm').child('approved/a').set('alice')
  assert.equal((await read(current('alice').child('sheets/a'))).val(), '{"nt":"private"}')
  await assertFails(current('alice').child('claimed/a').remove())
  await current('dm').update({ 'claimed/a': null, 'approved/a': null, 'shared/a': null })
  await assertFails(read(current('alice').child('sheets/a')))
  await freeze()
  // Reproduce legacy exposure only inside the emulator. Never restore it automatically.
  const rollback = await fresh(baseline)
  assert.equal((await read(rollback('bob').child('sheets'))).child('a').val(), '{"nt":"private"}')
  assert.equal((await read(rollback('dm').root.child('dm/g'))).child('t').val(), 1)
  await freeze()
  const restored = await fresh(candidate)
  await assertFails(read(restored('bob').child('sheets/a')))
  assert.equal((await read(restored('dm').child('sheets/a'))).val(), '{"nt":"private"}')
})
