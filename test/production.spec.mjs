import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('production preserves legacy saves and both link types under /Ravenloft/', async ({ page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'cowboy-prod-'))
  const site = join(dir, 'site')
  const base = 'http://127.0.0.1/Ravenloft/'
  try {
    execFileSync(process.execPath, ['build-test.mjs', '--production', site])
    expect(existsSync(join(site, 'test-config.js'))).toBe(false)
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (!url.href.startsWith(base)) return route.abort()
      const file = url.pathname.slice('/Ravenloft/'.length) || 'index.html'
      if (!/^(assets\/)?[\w-]+\.[a-z0-9]+$/.test(file)) return route.abort()
      return route.fulfill({ path: join(site, file) })
    })
    await page.goto(base)
    await page.evaluate(() => {
      localStorage.rcl = JSON.stringify({
        party: [{ id: 'a', name: 'Legacy Scout', max: 22, ac: 12 }],
        battles: [],
      })
      localStorage.rcl_t = '123'
    })
    await page.reload()
    await page.getByRole('button', { name: 'Party', exact: true }).click()
    await expect(page.getByText('Legacy Scout', { exact: true }).first()).toBeVisible()
    await expect(page.locator('.test-banner')).toHaveCount(0)
    expect(
      await page.evaluate(() => [
        window.FB_CONFIG.projectId,
        JSON.parse(localStorage.rcl).schemaVersion,
        localStorage.getItem('test-rcl'),
        '__browserFixture' in window,
      ]),
    ).toEqual(['dnd-app-58c89', 1, null, false])
    await page.evaluate(() => {
      localStorage.removeItem('rcl')
      localStorage.removeItem('rcl_t')
    })
    await page.goto(base + '?g=demo123#dm=synthetic')
    await page.getByRole('button', { name: 'Party', exact: true }).click()
    await expect(page.getByText('Legacy Scout', { exact: true }).first()).toBeVisible()
    await expect(page.locator('#lk2')).toHaveValue(base + '?g=demo123#dm=synthetic')
    await expect(page.locator('#lk1')).toHaveValue(base + '?g=demo123&p=1')
    await page.goto(base + '?g=demo123&p=1')
    await expect(page.getByRole('button', { name: 'My sheet' })).toBeVisible()
    await expect(page.locator('#lk2')).toHaveCount(0)
  } finally {
    await page.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
