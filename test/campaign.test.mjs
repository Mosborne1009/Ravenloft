import { test } from 'vitest'
import assert from 'node:assert/strict'
import { migrateCampaign, parseCampaign, mergeLibrary } from '../schemas/campaign.mjs'

// Synthetic unversioned export using the c764c8b campaign layout.
const legacy = {
  party: [{ id: 'p', name: 'Ash', max: 18, hp: 0 }],
  battles: [{ id: 'past', rounds: 2, log: [{ src: 'Ash', tgt: 'Wolf', ty: 'Fire', amt: 8 }] }],
  cur: {
    id: 'now',
    round: 2,
    cs: [
      { id: 'a', pid: 'p', type: 'pc', name: 'Ash', hp: 0, max: 18, ok: 2 },
      { id: 'b', type: 'en', name: 'Wolf', hp: 3, max: 11, conds: [{ n: 'Slow', d: 1 }] },
    ],
    log: [],
  },
  loot: { Forest: [{ n: 'Coin' }] },
  img: { Ash: 'fixture' },
  extension: { value: 42 },
}

test('legacy migration is repeatable and preserves IDs, zero HP, history and extensions', () => {
  const original = structuredClone(legacy)
  const migrated = migrateCampaign(legacy)
  assert.deepEqual(legacy, original)
  assert.deepEqual(migrated, {
    ...legacy,
    schemaVersion: 1,
    tpl: {},
    enc: {},
    cur: {
      ...legacy.cur,
      turn: null,
      cs: [
        { ...legacy.cur.cs[0], init: 0, temp: 0, conds: [] },
        { ...legacy.cur.cs[1], init: 0, temp: 0 },
      ],
    },
  })
  assert.deepEqual(migrateCampaign(migrated), migrated)
  assert.equal(JSON.stringify(parseCampaign(JSON.stringify(migrated))), JSON.stringify(migrated))
})

test('reject malformed collections, combatants, logs and unsupported versions', () => {
  for (const change of [
    { party: {} },
    { party: [null] },
    { party: [...legacy.party, ...legacy.party] },
    { battles: [{ id: 'b', log: [null] }] },
    { battles: 'none' },
    { cur: { ...legacy.cur, cs: [null] } },
    { cur: { ...legacy.cur, cs: [{ ...legacy.cur.cs[0], conds: 'Slow' }] } },
    { cur: { ...legacy.cur, cs: [{ ...legacy.cur.cs[0], hp: 'x' }] } },
    { enc: { Forest: [null] } },
    { tpl: { Wolf: {} } },
    { loot: { Forest: [null] } },
    { schemaVersion: 42 },
    { schemaVersion: '1' },
    { schemaVersion: null },
  ])
    assert.throws(() => parseCampaign(JSON.stringify({ ...legacy, ...change })))
  for (const text of ['{', 'null', '{}', '[]']) assert.throws(() => parseCampaign(text))
})

test('library imports validate the entire merge before changing the current state', () => {
  const state = migrateCampaign(legacy)
  const library = { monsters: { Bat: [5, 13] }, enc: { Cave: [['Bat', 3]] } }
  const { next, count } = mergeLibrary(state, JSON.stringify(library))
  assert.equal(count, 2)
  assert.deepEqual(next.tpl.Bat, [5, 13, 0, ''])
  assert.deepEqual(next.loot, state.loot)
  assert.throws(() => mergeLibrary(state, JSON.stringify({ ...library, enc: { Cave: [null] } })))
  assert.deepEqual(state, migrateCampaign(legacy))
})
