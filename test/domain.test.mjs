import { test } from 'vitest'
import assert from 'node:assert/strict'
import { resolveHit, deathSave } from '../domain/health.ts'
import { nextTurn } from '../domain/turns.ts'
import { snapshot } from '../domain/snapshot.ts'
import { aggregate, victory } from '../domain/statistics.ts'

const ash = Object.freeze({
  id: 'a',
  type: 'pc',
  name: 'Ash',
  hp: 0,
  max: 16,
  temp: 4,
  fl: 1,
  init: 8,
  conds: Object.freeze([Object.freeze({ n: 'Concentrating' })]),
})

test('only damage beyond temporary HP adds failures at zero HP', () => {
  const hit = { type: 'Fire', amount: 9, critical: true, multiplier: 0.5 }
  const absorbed = resolveHit(ash, hit)
  assert.deepEqual(absorbed, { changes: { temp: 0, hp: 0 }, amount: 4, kill: false, dc: 10 })
  const lethal = resolveHit(ash, { ...hit, amount: 10 })
  assert.deepEqual(lethal.changes, { temp: 0, hp: 0, fl: 3, dead: 1 })
  assert.equal(lethal.kill, false)
  assert.equal(resolveHit(ash, { ...hit, amount: 200 }).dc, 30)
})

test('healing resets saves, while dead targets require revival', () => {
  const healing = { type: 'Healing', amount: 25, multiplier: 0 }
  assert.deepEqual(resolveHit(ash, healing).changes, { hp: 16, ok: 0, fl: 0, stab: 0 })
  const dead = { ...ash, dead: 1 }
  assert.equal(resolveHit(dead, healing).needsRevival, true)
  assert.equal(resolveHit(dead, { type: 'Fire', amount: 9 }), null)
  const revived = resolveHit(dead, { ...healing, action: 'Revivify', amount: 0 })
  assert.deepEqual(revived.changes, { dead: 0, hp: 1, fl: 0, ok: 0, stab: 0 })
})

test('natural one logs the round and final result without changing the input', () => {
  const save = deathSave(ash, '1', 4)
  assert.deepEqual(save.changes, { fl: 3, dead: 1, dr: 4, dl: 'Natural 1 (two failures) – dead' })
  assert.equal(save.entry.res, save.changes.dl)
  assert.equal(save.entry.r, 4)
})

test('round wrap ticks only outgoing conditions and restores legendary actions', () => {
  const boss = { id: 'b', type: 'en', hp: 9, init: 12, lm: 3, la: 0, conds: [{ n: 'Slow', d: 1 }] }
  const actor = { ...ash, conds: [{ n: 'Slow', d: 1 }, { n: 'Blind', d: 2 }, { n: 'Prone' }] }
  const battle = { turn: 'a', round: 2, cs: [actor, boss] }
  const before = structuredClone(battle)
  const next = nextTurn(battle)
  assert.deepEqual(battle, before)
  assert.equal(next.round, 3)
  assert.equal(next.turn, 'b')
  assert.deepEqual(next.cs[0].conds, [{ n: 'Blind', d: 1 }, { n: 'Prone' }])
  assert.deepEqual(next.cs[1], { ...boss, la: 3 })
  assert.equal(nextTurn({ cs: [] }), null)
})

test('hidden aliases follow encounter order and reveal a defeated enemy', () => {
  const first = { id: 'e1', hp: 6, max: 10, type: 'en', hn: true, name: 'Wolf', init: 3, conds: [] }
  const second = { ...first, id: 'e2', name: 'Bear', init: 15 }
  const battle = { cs: [first, second], log: [], round: 1 }
  assert.deepEqual(
    snapshot(battle, []).cs.map((x) => x.n),
    ['Unknown 2', 'Unknown 1'],
  )
  const defeated = snapshot({ ...battle, cs: [{ ...first, hp: 0 }, second] }, [])
  assert.deepEqual(
    defeated.cs.map((x) => [x.n, x.k]),
    [
      ['Unknown creature', ''],
      ['Wolf', 'Wolf'],
    ],
  )
})

test('victory counts fled enemies separately and credits spells across logs', () => {
  const attack = { src: 'Ash', tgt: 'Wolf', ty: 'Fire', amt: 8, act: 'Fire Bolt', kill: true, crit: true }
  const log = [attack, { src: 'Ash', ty: 'Miss' }]
  const battle = { round: 2, cs: [ash, { type: 'en' }, { type: 'en', fled: 1 }], log }
  assert.deepEqual(victory(battle, [ash]), {
    rounds: 2,
    en: 1,
    fl: 1,
    rows: [{ n: 'Ash', d: 8, h: 0, k: 1, hi: 8, c: 1 }],
  })
  const stats = aggregate([log, [attack]], [ash]).Ash
  assert.equal(stats.sp, 2)
  assert.equal(stats.ms, 1)
  assert.equal(stats.by.Fire, 16)
})

test('condition source aliases follow encounter order and keep public concentration details', () => {
  const actor = { type: 'en', hp: 10, max: 10, hn: true, conds: [] }
  const first = { ...actor, id: 'one', name: 'Caster A', base: 'Secret', init: 1 }
  const second = { ...actor, id: 'two', name: 'Caster B', init: 20 }
  const pc = {
    id: 'pc',
    type: 'pc',
    name: 'Scout',
    hp: 10,
    max: 10,
    init: 5,
    conds: [
      { n: 'Frightened', s: 'Secret' },
      { n: 'Charmed', s: 'old name', cc: 'two' },
      { n: 'Concentrating', x: 'Bless', s: 'Scout' },
    ],
  }
  const live = snapshot({ cs: [first, second, pc], round: 1, log: [] }, [])
  assert.deepEqual(JSON.parse(JSON.stringify(live.cs.find((x) => x.id === 'pc').cd)), [
    { n: 'Frightened', s: 'Unknown 1' },
    { n: 'Charmed', s: 'Unknown 2' },
    { n: 'Concentrating', x: 'Bless' },
  ])
})
