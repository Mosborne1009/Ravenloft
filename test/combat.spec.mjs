import { test, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Synthetic fixtures characterized against test-build 6b65399.
let dir
test.beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'raven-combat-'))
  execFileSync(process.execPath, ['build-test.mjs', join(dir, 'site'), 'combat-fixture'])
})
test.afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true })
})
test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== 'http://127.0.0.1') return route.abort()
    if (url.pathname === '/') return route.fulfill({ path: join(dir, 'site/index.html') })
    if (/^\/assets\/[\w.-]+\.(js|css)$/.test(url.pathname))
      return route.fulfill({ path: join(dir, 'site', url.pathname) })
    return route.fulfill({ status: 204 })
  })
  page.on('pageerror', (error) => {
    throw error
  })
  await page.clock.install({ time: new Date('2027-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2027-01-01T00:00:01Z'))
  await page.addInitScript(() => {
    let seed = 42
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  })
  await page.goto('http://127.0.0.1/')
  await page.locator('.tabs').waitFor({ state: 'attached' })
})

async function battle(page, ...actors) {
  await page.evaluate((rows) => {
    const cs = rows.map(({ id, ...fields }) => ({
      id,
      name: id,
      type: 'pc',
      hp: 20,
      max: 20,
      temp: 0,
      ac: 12,
      init: 10,
      conds: [],
      ...fields,
    }))
    S.party = cs
      .filter((x) => x.type === 'pc')
      .map((x) => {
        x.pid = x.id
        return { ...x }
      })
    S.cur = { id: 'fixture', date: Date.now(), round: 1, turn: null, cs, log: [] }
    sv()
  }, actors)
}

for (const [roll, normal, count, status, label] of [
  ['20', 's', 'ok', 'stab', 'stable'],
  ['1', 'f', 'fl', 'dead', 'dead'],
]) {
  test('natural ' + roll + ' counts twice and three makes a PC ' + label, async ({ page }) => {
    await battle(page, { id: 'Ash', hp: 0 })
    await page.evaluate((k) => ds('Ash', k), roll)
    const state = () =>
      page.evaluate(
        ([n, flag]) => {
          const actor = gc('Ash')
          return [actor[n], !!actor[flag], actor.hp]
        },
        [count, status],
      )
    expect(await state()).toEqual([2, false, 0])
    await page.evaluate((k) => ds('Ash', k), normal)
    expect(await state()).toEqual([3, true, 0])
    expect(await page.evaluate(() => S.cur.log.at(-1).res)).toContain(label)
  })
}

async function attack(page, target, amount, { crit = false, graze = false, type = 'Fire' } = {}) {
  await page.evaluate(
    ({ target, amount, crit, graze, type }) => {
      dm('Ash')
      for (const box of document.querySelectorAll('.mt2')) box.checked = box.value === target
      $('#ma').value = amount
      $('#mt').value = type
      $('#mc').checked = crit
      if (graze) gz()
      else ap()
    },
    { target, amount, crit, graze, type },
  )
}

test('temporary HP absorbs damage first, Graze misses and friendly fire stays separate', async ({ page }) => {
  await battle(page, { id: 'Ash' }, { id: 'Birch', hp: 5 }, { id: 'Wolf', type: 'en', temp: 4 })
  await attack(page, 'Wolf', 7, { crit: true })
  expect(await page.evaluate(() => gc('Wolf'))).toMatchObject({ hp: 17, temp: 0 })
  await attack(page, 'Wolf', 2, { graze: true, crit: true })
  await attack(page, 'Birch', 8, { crit: true })
  expect(await page.evaluate(() => gc('Birch').hp)).toBe(0)
  await attack(page, 'Birch', 25, { type: 'Healing' })
  expect(await page.evaluate(() => gc('Birch').hp)).toBe(20)
  expect(await page.evaluate(() => agg([S.cur.log]))).toMatchObject({
    Ash: { dmg: 9, hi: 7, h: 1, cr: 1, ms: 1, gz: 1, ff: 8, k: 0, heal: 25 },
    Birch: { tk: 8, dn: 1 },
  })
})

test('serialized player snapshot redacts hidden enemies and pending saves', async ({ page }) => {
  await battle(
    page,
    { id: 'Ash', hp: 0, ok: 2, fl: 1, dr: 1, dl: 'Secret result' },
    { id: 'e', type: 'en', name: 'Silent wolf', base: 'Secret portrait', hn: true, hp: 137, max: 317 },
  )
  const wire = await page.evaluate(() => JSON.stringify(snap()))
  expect(wire).not.toMatch(/Silent wolf|Secret|137|317|"(ok|fl|dl)":/)
  expect(JSON.parse(wire).cs).toEqual([
    expect.objectContaining({ id: 'Ash', hp: 0, dr: 1, sb: 0, dd: 0 }),
    { id: 'e', n: 'Unknown creature', k: '', st: 'Bloodied', f: 0.4, cd: [], sk: 0 },
  ])
})

test('initiative sorts by total, override, Dexterity and insertion order', async ({ page }) => {
  await battle(
    page,
    { id: 'Z' },
    { id: 'A' },
    { id: 'Dex', dx: 4 },
    { id: 'Manual', ox: 1 },
    { id: 'First', init: 11 },
  )
  const order = () => page.evaluate(() => srt().map((x) => x.id))
  expect(await order()).toEqual(['First', 'Manual', 'Dex', 'Z', 'A'])
  await page.evaluate(() => setI('Manual', '10'))
  expect(await order()).toEqual(['First', 'Dex', 'Z', 'A', 'Manual'])
})

test('turns skip inactive actors and refresh legendary actions only on wrap', async ({ page }) => {
  await battle(
    page,
    { id: 'Boss', type: 'en', lm: 3, la: 1 },
    { id: 'Lost', type: 'en', hp: 0 },
    { id: 'Dead', hp: 0, dead: 1 },
    { id: 'Stable', hp: 0, stab: 1 },
    { id: 'Gone', fled: 1 },
    { id: 'Saving', hp: 0 },
  )
  const next = () =>
    page.evaluate(() => {
      nx()
      return [S.cur.turn, S.cur.round, gc('Boss').la]
    })
  expect(await next()).toEqual(['Boss', 1, 1])
  expect(await next()).toEqual(['Saving', 1, 1])
  expect(await next()).toEqual(['Boss', 2, 3])
})

test('runtime exhaustion uses the 2024 description', async ({ page }) => {
  expect(await page.evaluate(() => FX.exhaustion)).toBe(
    '2024: each level gives –2 to d20 Tests and –5 ft speed per level; level 6 is death. A long rest removes one level.',
  )
})

test('undo restores combat, party HP and the persisted log', async ({ page }) => {
  await battle(page, { id: 'Ash' }, { id: 'Birch' })
  await attack(page, 'Birch', 4)
  expect(await page.evaluate(() => S.party[1].hp)).toBe(16)
  await page.evaluate(() => undo())
  expect(await page.evaluate(() => JSON.parse(localStorage.rcl))).toMatchObject({
    party: [{ hp: 20 }, { hp: 20 }],
    cur: { cs: [{ hp: 20 }, { hp: 20 }], log: [] },
  })
})

test('campaign JSON round trips through confirmed import', async ({ page }) => {
  await battle(page, { id: 'Ash', hp: 0 })
  const backup = await page.evaluate(() => {
    ds('Ash', 's')
    tab = 'party'
    render()
    exp()
    return $('#bk').value
  })
  await page.evaluate((json) => {
    ds('Ash', 'f')
    $('#bk').value = json
    imp()
  }, backup)
  expect(await page.evaluate(() => S.cur.log.length)).toBe(2)
  await page.evaluate(() => dgGo())
  expect(await page.evaluate(() => JSON.parse(localStorage.rcl))).toEqual(JSON.parse(backup))
})

test('ready check resets readiness and starts with highest initiative', async ({ page }) => {
  await battle(page, { id: 'Ash', rdy: true }, { id: 'Birch' })
  await page.evaluate(() => startRC())
  expect(await page.evaluate(() => S.cur.cs.map((x) => x.rdy))).toEqual([false, false])
  await page.evaluate(() => {
    setI('Ash', 8)
    setI('Birch', 15)
  })
  expect(await page.evaluate(() => S.cur.cs.map((x) => x.rdy))).toEqual([true, true])
  await page.evaluate(() => beginB())
  expect(await page.evaluate(() => S.cur)).toMatchObject({ round: 1, turn: 'Birch', rc: false })
})

test('victory waits for the critical hit overlay', async ({ page }) => {
  await battle(page, { id: 'Ash' }, { id: 'Wolf', type: 'en' })
  await attack(page, 'Wolf', 20, { crit: true })
  const victory = page.getByText('VICTORY', { exact: true })
  await page.clock.runFor(3999)
  expect(await page.locator('.cpop').count()).toBe(1)
  expect(await victory.count()).toBe(0)
  await page.clock.runFor(81)
  expect(await page.locator('.cpop').count()).toBe(0)
  expect(await victory.count()).toBe(1)
})

test('player effects play once per new event ID', async ({ page }) => {
  const play = (id) =>
    page.evaluate((key) => {
      P = { fx: { id: key, k: 'hit' } }
      fxEarly()
      return document.querySelectorAll('.cpop').length
    }, id)
  expect(await play('initial')).toBe(0)
  await page.evaluate(() => {
    window.FXI = 1
    FXID = P.fx.id
  })
  expect(await play('new')).toBe(1)
  await page.clock.runFor(4000)
  expect(await play('new')).toBe(0)
  expect(await play('another')).toBe(1)
})

test('reference lookups preserve aliases, derived choices and campaign overrides', async ({ page }) => {
  const values = await page.evaluate(() => {
    S.tpl.Wolf = [40, 15, 6, 'Custom wolf']
    S.enc.Patrol = [['Wolf', 2]]
    return {
      template: T().Wolf,
      original: TPL.Wolf,
      initiative: ib('Wolf'),
      feature: PFO('Wolf').t,
      encounter: EN().Patrol,
      alias: SPL['acid arrow'] === SPL["melf's acid arrow"],
      dice: SPL['acid arrow'].d,
      effect: SPF(' Hunter’s Mark '),
      mastery: HNT[nk(' Longsword ')],
      potion: ITEMS['Potion of Healing'],
      scroll: LL.includes('Scroll of Fire Bolt'),
    }
  })
  expect(values).toEqual({
    template: [40, 15, 6, 'Custom wolf'],
    original: [11, 13],
    initiative: 6,
    feature: 'Custom wolf',
    encounter: [['Wolf', 2]],
    alias: true,
    dice: '4d4',
    effect: ["Hunter's Mark", "Hunter's Mark", null, 1],
    mastery: expect.stringContaining('Mastery: Sap'),
    potion: 'Drink to regain 2d4+2 HP.',
    scroll: true,
  })
})

test('legacy browser saves migrate without changing the DM timestamp', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.rcl = JSON.stringify({ party: [{ id: 'a', name: 'Ash', max: 10 }], battles: [] })
    localStorage.rcl_t = '1234'
  })
  await page.reload()
  await page.locator('.tabs').waitFor({ state: 'attached' })
  expect(await page.evaluate(() => [S.schemaVersion, S.party[0].name, LT, localStorage.rcl_t])).toEqual([
    1,
    'Ash',
    1234,
    '1234',
  ])
  expect(await page.evaluate(() => JSON.parse(localStorage.rcl))).toMatchObject({ schemaVersion: 1 })
  expect(await page.evaluate(async () => JSON.parse(await IDB.get()))).toMatchObject({ schemaVersion: 1 })
})

test('IndexedDB recovers a legacy library even without party members', async ({ page }) => {
  await page.evaluate(async () => {
    await IDB.set(JSON.stringify({ party: [], battles: [], tpl: { Sprite: [4, 12] } }))
    localStorage.removeItem('rcl')
  })
  await page.reload()
  await page.locator('.tabs').waitFor({ state: 'attached' })
  expect(await page.evaluate(() => JSON.parse(localStorage.rcl))).toMatchObject({
    schemaVersion: 1,
    tpl: { Sprite: [4, 12] },
  })
})

test('incompatible saves are preserved without overwriting either browser copy', async ({ page }) => {
  await page.evaluate(async () => {
    await IDB.set('{"party":[],"battles":[]}')
    localStorage.rcl = '{"schemaVersion":999,"party":[],"battles":[]}'
  })
  await page.reload()
  await expect(page.locator('#app')).toContainText('Campaign could not be loaded')
  expect(await page.evaluate(async () => [localStorage.rcl, await IDB.get()])).toEqual([
    '{"schemaVersion":999,"party":[],"battles":[]}',
    '{"party":[],"battles":[]}',
  ])
})

test('invalid import leaves the active battle and undo history intact', async ({ page }) => {
  await battle(page, { id: 'Ash' })
  const result = await page.evaluate(() => {
    tab = 'party'
    render()
    const before = JSON.stringify([S, UN, LT, localStorage.rcl])
    $('#bk').value = '{"party":{},"battles":[]}'
    imp()
    return [before === JSON.stringify([S, UN, LT, localStorage.rcl]), !!dg, !!$('#al')]
  })
  expect(result).toEqual([true, false, true])
})

test('confirmed legacy import starts a new undo history', async ({ page }) => {
  await battle(page, { id: 'Ash' })
  const result = await page.evaluate(() => {
    tab = 'party'
    render()
    $('#bk').value = '{"party":[],"battles":[]}'
    imp()
    dgGo()
    undo()
    return [S.schemaVersion, S.cur, UN.length, JSON.parse(localStorage.rcl).party]
  })
  expect(result).toEqual([1, null, 0, []])
})

test('a newer mirror restores HP and its own timestamp after a failed local write', async ({ page }) => {
  await page.evaluate(async () => {
    const save = (hp) => JSON.stringify({ party: [{ id: 'a', name: 'Ash', hp, max: 20 }], battles: [] })
    localStorage.rcl = save(15)
    localStorage.rcl_t = '30'
    await IDB.set(save(8), 40)
  })
  await page.reload()
  await page.locator('.tabs').waitFor({ state: 'attached' })
  expect(await page.evaluate(() => [S.party[0].hp, LT, localStorage.rcl_t])).toEqual([8, 40, '40'])
})

test('malformed mirror leaves the primary intact and offers both copies', async ({ page }) => {
  await page.evaluate(async () => {
    localStorage.rcl = '{"party":[],"battles":[]}'
    await IDB.set('{broken')
  })
  await page.reload()
  await expect(page.locator('#app a[download]')).toHaveCount(2)
  expect(await page.evaluate(async () => [localStorage.rcl, await IDB.get()])).toEqual([
    '{"party":[],"battles":[]}',
    '{broken',
  ])
})

test('a failed localStorage write survives reload via IndexedDB', async ({ page }) => {
  await battle(page, { id: 'Ash', hp: 0 })
  await page.clock.runFor(10)
  await page.evaluate(async () => {
    const write = Storage.prototype.setItem
    try {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError')
      }
      ds('Ash', '20')
      await IDB.get()
    } finally {
      Storage.prototype.setItem = write
    }
  })
  expect(await page.evaluate(() => JSON.parse(localStorage.rcl).cur.log.length)).toBe(0)
  await page.reload()
  await page.locator('.tabs').waitFor({ state: 'attached' })
  expect(await page.evaluate(() => [S.cur.cs[0].ok, JSON.parse(localStorage.rcl).cur.log.length])).toEqual([
    2, 1,
  ])
})
