import { createServer } from 'node:http'
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const origin = 'http://127.0.0.1:4173'
const sdk = 'https://www.gstatic.com/firebasejs/13.2.0/'
const dir = mkdtempSync(join(tmpdir(), 'cowboy-'))
const out = join(dir, 'site')
const server = createServer((req, res) => {
  if (req.url.split('?')[0] !== '/') return res.writeHead(404).end()
  const html = readFileSync(join(out, 'index.html'), 'utf8')
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html)
})
test.beforeAll(async () => {
  expect(process.env.FIREBASE_DATABASE_EMULATOR_HOST).toBe('127.0.0.1:9000')
  expect(process.env.FIREBASE_AUTH_EMULATOR_HOST).toBe('127.0.0.1:9099')
  execFileSync(process.execPath, ['build-test.mjs', out, 'multiplayer-fixture'])
  await new Promise((resolve) => server.listen(4173, '127.0.0.1', resolve))
})
// Manually opened DM/player sessions keep requesting assets on sync events.
// Close them before the generated site disappears.
const sessions = new Set()
test.afterEach(async () => {
  await Promise.all([...sessions].map((context) => context.close()))
  sessions.clear()
})
test.afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  rmSync(dir, { recursive: true, force: true })
})

// Serve the generated page entirely from local files. Intercept SDK imports
// before initialization so even the first anonymous login stays local.
async function open(browser, url) {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  sessions.add(page.context())
  page.setDefaultTimeout(7000)
  page.on('dialog', (d) => d.accept())
  page.on('pageerror', (e) => {
    throw e
  })
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url())
    if (u.hostname === '127.0.0.1' && ['9000', '9099'].includes(u.port)) return route.continue()
    if (u.origin === origin && u.pathname === '/') return route.continue()
    if (u.origin === origin && /^\/assets\/[\w.-]+\.(js|css)$/.test(u.pathname)) {
      return route.fulfill({ path: join(out, u.pathname) })
    }
    if (u.origin === origin && u.pathname === '/test-config.js') {
      return route.fulfill({
        contentType: 'text/javascript',
        body: `window.FB_CONFIG={
        projectId:'demo-ravenloft',apiKey:'demo',appId:'demo',
        databaseURL:'https://demo-ravenloft.firebaseio.com'
      }`,
      })
    }
    if (u.origin === origin && /^\/[\w-]+\.(gif|png|webp)$/.test(u.pathname))
      return route.fulfill({ path: join(out, u.pathname.slice(1)) })
    if (
      u.hostname !== 'www.gstatic.com' ||
      !/^\/firebasejs\/[\d.]+\/firebase-(app|auth|database)\.js$/.test(u.pathname)
    )
      return route.abort()
    const file = u.pathname.split('/').pop()
    const real = './' + file + '?local'
    let body = readFileSync(join('node_modules/firebase', file), 'utf8').replaceAll(
      /https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\//g,
      sdk,
    )
    if (!u.search && file === 'firebase-auth.js')
      body = `
      export * from '${real}'
      import * as auth from '${real}'
      export function getAuth(a){const x=auth.getAuth(a);auth.connectAuthEmulator(x,'http://127.0.0.1:9099');return x}
    `
    if (!u.search && file === 'firebase-database.js')
      body = `
      export * from '${real}'
      import * as db from '${real}'
      export function getDatabase(a){const x=db.getDatabase(a);db.connectDatabaseEmulator(x,'127.0.0.1',9000);return x}
    `
    return route.fulfill({
      body,
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
    })
  })
  await page.goto(url)
  return page
}

const button = (page, name) => page.getByRole('button', { name, exact: true })
test('DM approval, private sheet, persistence, release and reclaim', async ({ browser }) => {
  test.setTimeout(60000)
  const dm = await open(browser, origin)
  await dm.locator('.tabs').getByText('Party', { exact: true }).click()
  await dm.locator('#pn').fill('Scout')
  await dm.locator('#pm').fill('25')
  await button(dm, 'Add').click()
  await button(dm, 'Create shared game').click()
  await expect(dm.getByText(/Connected ✔/)).toBeVisible({ timeout: 12000 })
  const link = await dm.locator('#lk1').inputValue()
  expect(link).not.toContain('#')
  await button(dm, 'Sheet').click()
  await dm.locator('#ds_max').fill('31')
  await dm.locator('#ds_nt').fill('Private fixture')
  await button(dm, 'Save').click()
  await expect(dm.getByText(/31 max HP/)).toBeVisible()
  const joinGame = async () => {
    const player = await open(browser, link)
    await button(player, 'My sheet').click()
    await expect(player.locator('select option').last()).toHaveText('Scout')
    await player.locator('select').selectOption({ label: 'Scout' })
    await expect(player.getByText(/Ask the DM to approve/)).toBeVisible()
    await expect(player.locator('#sh_nt')).toHaveCount(0)
    return player
  }
  const player = await joinGame()
  await dm.bringToFront()
  await button(dm, 'Approve sheet').click()
  await expect(dm.locator('#al')).toContainText('Approved.')
  await dm.locator('#al button').click()
  await button(player, 'Check access').click()
  await expect(player.locator('#sh_max')).toHaveValue('31')
  await expect(player.locator('#sh_nt')).toHaveValue('Private fixture')
  await player.locator('#sh_max').fill('37')
  await player.locator('#sh_max').blur()
  await expect(dm.getByText(/37 max HP/)).toBeVisible()
  await player.reload()
  await button(player, 'My sheet').click()
  await expect(player.locator('#sh_max')).toHaveValue('37')
  await button(dm, 'Release').click()
  await dm.locator('.ov button.p').click()
  await expect(player.locator('#sh_nt')).toHaveCount(0)
  await joinGame()
})

test('second DM adopts newer saves and ignores older or equal timestamps', async ({ browser }) => {
  const first = await open(browser, origin)
  await first.locator('.tabs').getByText('Party', { exact: true }).click()
  await button(first, 'Create shared game').click()
  await expect(first.getByText(/Connected ✔/)).toBeVisible({ timeout: 12000 })
  await first.waitForFunction(() => dmSync?.active)
  await first.evaluate(() => {
    S.party = [{ id: 'a', name: 'Ash', max: 20, hp: 20 }]
    sv()
  })
  await first.evaluate(
    () =>
      new Promise((resolve) => {
        NETA.onDM((r) => {
          if (r && JSON.parse(r.j).party[0]?.hp === 20) resolve(true)
        })
      }),
  )
  const second = await open(browser, await first.locator('#lk2').inputValue())
  await second.waitForFunction(() => dmSync?.active && S.party[0]?.hp === 20)
  const timestamp = await second.evaluate(() => LT)
  // Feed competing writes through the emulator with explicit device times.
  const send = (t, hp) =>
    first.evaluate(
      ({ t, hp }) => {
        // Simulate an older DM client writing a pre-versioned campaign.
        const j = JSON.stringify({ ...S, schemaVersion: undefined, party: [{ ...S.party[0], hp }] })
        return NETA.writeDM({ j, t, d: DEV })
      },
      { t, hp },
    )
  await second.evaluate(() => {
    window.received = []
    NETA.onDM((r) => {
      if (r) window.received.push(JSON.parse(r.j).party[0].hp)
    })
  })
  for (const [offset, hp] of [
    [-1, 10],
    [0, 11],
    [1, 12],
  ]) {
    await send(timestamp + offset, hp)
    await second.waitForFunction((value) => window.received.includes(value), hp)
    expect(await second.evaluate(() => S.party[0].hp)).toBe(offset > 0 ? hp : 20)
  }

  expect(
    await second.evaluate(() => [S.schemaVersion, LT, JSON.parse(localStorage['test-rcl']).schemaVersion]),
  ).toEqual([1, timestamp + 1, 1])
  // A newer unsupported snapshot must cancel the pending local write.
  await second.evaluate(() => {
    S.party[0].hp = 13
    sv()
  })
  await first.evaluate(() =>
    NETA.writeDM({
      j: JSON.stringify({ ...S, schemaVersion: 99 }),
      t: Date.now() + 5000,
      d: DEV,
    }),
  )
  await expect(second.locator('#al')).toContainText('DM sync paused')
  expect(await second.evaluate(() => [dmSync?.active, S.party[0].hp])).toEqual([false, 13])
  const third = await open(browser, await first.locator('#lk2').inputValue())
  await expect(third.locator('#al')).toContainText('DM sync paused')
  expect(await third.evaluate(() => [dmSync?.active, S.party.length])).toEqual([false, 0])
})

test('switching, release, reconnect and initiative stay scoped to the current claim', async ({ browser }) => {
  test.setTimeout(60000)
  const dm = await open(browser, origin)
  await dm.locator('.tabs').getByText('Party', { exact: true }).click()
  await dm.evaluate(() => {
    S.party = ['Ash', 'Birch', 'Cedar'].map((name) => ({ id: name, name, max: 20, ac: 12 }))
    sv()
  })
  await button(dm, 'Create shared game').click()
  await dm.waitForFunction(() => dmSync?.active)
  const link = await dm.locator('#lk1').inputValue()
  const player = await open(browser, link)
  const other = await open(browser, link)
  for (const client of [player, other]) await client.waitForFunction(() => PL.length === 3)
  await player.evaluate(() => claim('Ash'))
  await other.evaluate(() => claim('Birch'))
  await dm.waitForFunction(() => CL.Ash && CL.Birch)
  await dm.evaluate(async () => {
    await NETA.saveSheet('Ash', { pid: 'Ash', nt: 'Private fixture' })
    await NETA.approve('Ash', CL.Ash)
  })
  await player.evaluate(() => watchMySheet())
  await player.waitForFunction(() => SH.Ash?.nt === 'Private fixture')
  // Simulate another player taking a choice after the selection was rendered.
  expect(
    await player.evaluate(async () => {
      try {
        await NETA.claim('Birch', 'Ash')
        return false
      } catch {
        return true
      }
    }),
  ).toBe(true)
  await player.waitForFunction(() => myPid() === 'Ash')
  await player.evaluate(() => claim('Cedar'))
  await dm.waitForFunction(() => !CL.Ash && CL.Cedar && CL.Birch)
  await player.waitForFunction(() => myPid() === 'Cedar' && sheetError)
  expect(await player.evaluate(() => Object.keys(SH))).toEqual([])
  await player.evaluate(() => unclaim())
  await dm.waitForFunction(() => !CL.Cedar)
  await player.evaluate(() => claim('Ash'))
  await player.waitForFunction(() => myPid() === 'Ash' && sheetError)
  expect(await player.evaluate(() => Object.keys(SH))).toEqual([])
  await dm.waitForFunction(() => CL.Ash)
  await dm.evaluate(() => NETA.approve('Ash', CL.Ash))
  await player.evaluate(() => watchMySheet())
  await player.waitForFunction(() => SH.Ash?.nt === 'Private fixture')
  await dm.evaluate(() => NETA.release('Ash'))
  await player.waitForFunction(() => myPid() === null && !SH.Ash)
  await player.evaluate(() => claim('Ash'))
  await player.waitForFunction(() => myPid() === 'Ash' && sheetError)
  await player.reload()
  await player.waitForFunction(() => myPid() === 'Ash' && sheetError)
  expect(await player.evaluate(() => Object.keys(SH))).toEqual([])
  await dm.evaluate(() => {
    nb()
    addAll()
    startRC()
  })
  await player.waitForFunction(() => P?.rc?.length === 3)
  await player.evaluate(() => NETA.submitInitiative('Ash', 16.7))
  await dm.waitForFunction(() => S.cur.cs.find((actor) => actor.pid === 'Ash')?.rdy)
  expect(await dm.evaluate(() => S.cur.cs.map((actor) => [actor.pid, actor.init, actor.rdy]))).toEqual([
    ['Ash', 17, true],
    ['Birch', 0, false],
    ['Cedar', 0, false],
  ])
})
