import { test, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

test('published bundle runs under a Pages subpath without a test bridge', async ({ page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'cowboy-preview-'))
  const site = join(dir, 'dist')
  const base = 'http://127.0.0.1/Ravenloft-test/'
  try {
    execFileSync(process.execPath, ['build-test.mjs', site])
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('**/*', (route) => {
      const url = route.request().url()
      if (!url.startsWith(base)) return route.abort()
      const file = url.slice(base.length) || 'index.html'
      if (!/^(assets\/)?[\w-]+\.[a-z0-9]+$/.test(file)) return route.abort()
      return route.fulfill({ path: join(site, file) })
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(base)
    const click = (name) => page.getByRole('button', { name, exact: true }).click({ timeout: 3000 })
    await expect(page.locator('.test-banner')).toBeVisible()
    expect(
      await page.evaluate(() => ['S', 'sv', 'dmSync', '__browserFixture'].filter((key) => key in window)),
    ).toEqual([])
    for (const name of ['Prep', 'History', 'Stats', 'Party']) await click(name)
    await page.locator('#pn').fill('Ash & Oak')
    await page.locator('#pm').fill('14')
    await click('Add')
    await click('Combat')
    await click('Empty battle')
    await click('Add')
    await page.locator('#et').selectOption({ label: 'Wolf' })
    await click('Add enemy')
    const actor = (name) => page.locator('[data-cid]').filter({ hasText: name })
    await actor('Ash & Oak').locator('[data-change=setI]').fill('17')
    await actor('Ash & Oak').locator('[data-change=setI]').blur()
    await click('Next Turn')
    await expect(actor('Ash & Oak')).toHaveClass(/turn/)
    await actor('Ash & Oak').getByText('Act', { exact: true }).click()
    await page.locator('[data-pk]').filter({ hasText: 'Wolf' }).click()
    await page.locator('#ma').fill('3')
    await click('Apply')
    await expect(actor('Wolf')).toContainText('8/11')
    await page.reload()
    await expect(actor('Wolf')).toContainText('8/11')
    await expect(page.locator('[onclick],[onchange],[oninput],[onerror]')).toHaveCount(0)
    expect(
      await page.evaluate(() => [
        localStorage.getItem('rcl'),
        JSON.parse(localStorage['test-rcl']).schemaVersion,
      ]),
    ).toEqual([null, 1])
    expect(errors).toEqual([])
  } finally {
    await page.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
