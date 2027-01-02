import assert from 'node:assert/strict'
import { test } from 'vitest'
import { registerOwner } from '../services/firebase.ts'
import { createGame } from '../services/game.ts'
import { createDMSync } from '../services/sync.ts'
import { emptyCampaign } from '../schemas/campaign.ts'
import { liveView } from '../domain/snapshot.ts'

test('a returning DM must prove ownership even when key creation is denied', async () => {
  const writes = []
  const client = {
    uid: 'dm',
    async set(path, value) {
      writes.push(path)
      if (!path.startsWith('owners/') || value !== 'fixture') throw Error('Denied')
    },
  }
  assert.equal(await registerOwner(client, 'game', null), false)
  assert.deepEqual(writes, [])
  assert.equal(await registerOwner(client, 'game', 'fixture'), true)
  assert.deepEqual(writes, ['dmkeys/game/fixture', 'owners/game/dm'])
  assert.equal(await registerOwner(client, 'game', 'incorrect'), false)
})

test('player watches public channels and one sheet, ignoring callbacks after unsubscribe', () => {
  const subscriptions = new Map()
  const game = createGame(
    {
      on(path, receive, deny) {
        subscriptions.set(path, { receive, deny })
        return () => subscriptions.delete(path)
      },
    },
    'room',
    false,
  )
  const stop = game.subscribe({})
  assert.deepEqual([...subscriptions.keys()], ['games/room/live', 'games/room/party', 'games/room/claimed'])
  const data = []
  const cancel = game.watchSheet(
    'p',
    (sheet) => data.push(sheet),
    () => data.push('denied'),
  )
  const sheet = subscriptions.get('games/room/sheets/p')
  sheet.receive('{"max":16}')
  sheet.receive('invalid')
  cancel()
  sheet.receive('{"max":9}')
  sheet.deny()
  stop()
  assert.deepEqual(data, [{ max: 16 }, 'denied'])
  assert.equal(subscriptions.size, 0)
})

test('published party and live payloads exclude DM-only fields and hidden portraits', async () => {
  const writes = []
  const game = createGame(
    {
      async set(path, value) {
        writes.push([path, JSON.parse(value.j)])
      },
    },
    'room',
    true,
  )
  const state = emptyCampaign()
  state.party.push({ id: 'a', name: 'Ash', max: 14, rs: 'private' })
  state.img = { Wolf: 'private' }
  state.cur = {
    round: 1,
    log: [],
    rc: true,
    cs: [
      { id: '1', type: 'pc', pid: 'a', name: 'Ash', rdy: true, hp: 14, max: 14, conds: [] },
      { id: '2', type: 'en', name: 'Wolf', hn: true, hp: 7, max: 11, note: 'private', conds: [] },
    ],
  }
  state.cur.cs[0].conds = [
    { n: 'Frightened', d: 2, s: 'Wolf', cc: '2', x: 'private action' },
    { n: 'Blessed', d: 1, s: 'Ash' },
  ]
  state.cur.cs[1].conds = [{ n: 'Concentrating', s: 'Wolf', x: 'private action' }]
  for (let i = 0; i < 2; i++) {
    game.publishParty(state.party)
    game.publishLive(liveView(state, true))
  }
  game.publishLive(liveView(state, false))
  assert.equal(writes.length, 3)
  assert.deepEqual(writes[0], ['games/room/party', [{ id: 'a', n: 'Ash' }]])
  assert.deepEqual(writes[1][1].rc, [{ id: 'a', n: 'Ash', ok: true }])
  assert.deepEqual(writes[2], ['games/room/live', { off: 1 }])
  assert.doesNotMatch(JSON.stringify(writes), /private|Wolf/)
  assert.deepEqual(writes[1][1].cs.find((a) => a.id === '1').cd, [
    { n: 'Frightened', d: 2, s: 'Unknown creature' },
    { n: 'Blessed', d: 1, s: 'Ash' },
  ])
  assert.equal(state.cur.cs[0].conds[0].s, 'Wolf')
})

function fixture() {
  const events = [],
    writes = []
  const state = emptyCampaign()
  let receive,
    timer,
    time = 10
  const sync = createDMSync(
    {
      onDM(callback) {
        receive = callback
      },
      async writeDM(record) {
        writes.push(record)
      },
    },
    {
      local: () => ({ state, time, device: 'local' }),
      adopt(data, stamp) {
        time = stamp
        events.push('adopt')
      },
      subscribe() {
        events.push('subscribe')
      },
      publish() {
        events.push('publish')
      },
      pause() {
        events.push('pause')
      },
    },
    {
      setTimeout(callback, ms) {
        assert.equal(ms, 600)
        timer = callback
        return callback
      },
      clearTimeout(id) {
        if (id === timer) timer = null
      },
    },
  )
  sync.start()
  return {
    sync,
    events,
    writes,
    flush: () => timer?.(),
    send: (t, d = 'other', j = JSON.stringify(state)) => receive({ t, d, j }),
  }
}

test('DM loads before publishing and cancels queued writes on newer remote changes', () => {
  const f = fixture()
  f.sync.schedule()
  f.flush()
  assert.equal(f.writes.length, 0)
  f.send(11)
  assert.deepEqual(f.events, ['adopt', 'publish', 'subscribe'])
  f.sync.schedule()
  f.send(12, 'local')
  f.send(11)
  f.send(10)
  assert.equal(f.events.length, 3)
  f.send(13)
  f.flush()
  assert.equal(f.writes.length, 0)
  assert.deepEqual(f.events.slice(3), ['adopt', 'publish'])
})

test('invalid DM snapshots pause writes, including pending uploads', () => {
  const f = fixture()
  f.send(5)
  assert.equal(f.sync.active, true)
  f.send(20, 'other', '{}')
  f.send(21)
  f.sync.schedule()
  f.flush()
  assert.equal(f.sync.active, false)
  assert.deepEqual(f.events, ['publish', 'subscribe', 'pause'])
  assert.deepEqual(f.writes, [])
})

test('a completed shared battle publishes the victory summary', () => {
  const state = emptyCampaign()
  state.cur = { round: 2, won: true, cs: [{ type: 'en', name: 'Wolf', hp: 0, max: 11 }], log: [] }
  assert.deepEqual(liveView(state, true).victory, { rounds: 2, en: 1, fl: 0, rows: [] })
})
