import { expect, test } from '@playwright/test'
import linuxRelease from '../fixtures/jabref-6.0-linux.json' with { type: 'json' }

for (const [name, path] of [
  ['home', '/'],
  ['legal-notices', '/legal-notices/'],
  ['privacy-policy', '/privacy-policy/'],
] as const) {
  test(`${name} renders`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    await page.evaluate(() => document.fonts.ready)
    if (name === 'home') {
      await expect(page.locator('.download-options')).toHaveAttribute('aria-busy', 'false')
    }
    await expect.poll(() => page.locator('img').evaluateAll(images =>
      images.every(image => image.complete && image.naturalWidth > 0),
    )).toBe(true)
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true, animations: 'disabled' })
  })
}

test('hero and download sections in dark mode', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('.download-options')).toHaveAttribute('aria-busy', 'false')
  await page.evaluate(() => document.fonts.ready)
  await expect.poll(() => page.locator('.hero img').evaluateAll(images =>
    images.every(image => image.complete && image.naturalWidth > 0),
  )).toBe(true)
  await expect(page.locator('.hero')).toHaveScreenshot('hero-dark.png', { animations: 'disabled' })
  await expect(page.locator('#download')).toHaveScreenshot('download-dark.png', { animations: 'disabled' })
})

test('mobile navigation opens', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile')
  await page.goto('/')
  await page.getByRole('button', { name: 'Open navigation menu' }).click()
  await expect(page.locator('#site-navigation')).toHaveScreenshot('mobile-navigation.png', { animations: 'disabled' })
})

for (const platform of ['Linux x86_64', 'Linux aarch64']) {
  test(`Linux architecture choices on ${platform}`, async ({page}) => {
    // Keep exact URL assertions independent of the scheduled manifest updates.
    // JabKit/JabLS precede JabRef in the fixture to exercise product filtering.
    await page.route('**/downloads.json', route => route.fulfill({ json: linuxRelease }))
    await page.addInitScript(platform => {
      Object.defineProperty(navigator, 'platform', {get: () => platform})
    }, platform)
    await page.goto('/')
    await expect(page.locator('.download-options')).toHaveAttribute('aria-busy', 'false')
    const releaseUrl = 'https://github.com/JabRef/jabref/releases/download/v6.0/'
    const choices = [
      ['.deb (Ubuntu, Debian) — x86-64', 'jabref_6.0.deb'],
      ['.rpm (Fedora, RedHat) — x86-64', 'jabref-6.0-1.x86_64.rpm'],
      ['.deb (Ubuntu, Debian) — ARM64', 'jabref_6.0_arm64.deb'],
      ['.rpm (Fedora, RedHat) — ARM64', 'jabref-6.0_arm64-1.aarch64.rpm'],
      ['Linux Portable — x86-64', 'JabRef-portable_linux.tar.gz'],
      ['Linux Portable — ARM64', 'JabRef-portable_linux_arm64.tar.gz'],
    ] as const
    for (const [label, asset] of choices) {
      const link = page.locator('#download').getByRole('link', {
        name: label,
        exact: true
      })
      await expect(link).toBeVisible()
      await expect(link).toHaveAttribute('href', releaseUrl + asset)
    }
    await expect(page.locator('.hero').getByRole('link', {
      name: 'Download for Linux (Ubuntu, Debian, x86-64)',
      exact: true,
    })).toHaveAttribute('href', releaseUrl + 'jabref_6.0.deb')
  })
}
