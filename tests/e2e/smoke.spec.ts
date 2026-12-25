import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function expectHealthyCanvas(page: Page) {
  const canvas = page.locator('canvas').first()
  await expect(canvas).toBeVisible()
  await expect
    .poll(async () => {
      const box = await canvas.boundingBox()
      return box ? Math.min(box.width, box.height) : 0
    })
    .toBeGreaterThan(300)
}

test(
  'covers Citadel boot, LOD presets, Vi/En locales, and persisted settings with zero errors',
  { tag: ['@smoke'] },
  async ({ page }) => {
    test.setTimeout(150_000)
    const consoleErrors: string[] = []
    const pageErrors: string[] = []

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => {
      pageErrors.push(err.message)
    })

    // SMK-01 & SMK-02: Initial load and default Vietnamese monolingual HUD
    await page.goto('/')
    await expectHealthyCanvas(page)

    await expect(page.locator('.brand-title')).toHaveText('Ngọa Long 3D')
    await expect(page.locator('#open-campaign-btn')).toBeVisible()
    await expect(page.locator('#open-campaign-btn')).toContainText('Phó Bản')
    await expect(page.locator('#open-campaign-btn')).not.toContainText('Campaign')
    await expect(page.locator('.resource-strip')).toContainText('Thành')
    await expect(page.locator('.resource-strip')).not.toContainText('Keep')

    await page.locator('#open-settings-btn').click()
    await expect(page.locator('#settings-language-vi')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#settings-graphics-high')).toHaveAttribute('aria-pressed', 'true')

    // SMK-03: Graphics LOD presets (high -> medium -> low)
    await page.locator('#settings-graphics-medium').click()
    await expect(page.locator('#settings-graphics-medium')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#settings-graphics-high')).toHaveAttribute('aria-pressed', 'false')
    await expectHealthyCanvas(page)

    await page.locator('#settings-graphics-low').click()
    await expect(page.locator('#settings-graphics-low')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#settings-graphics-medium')).toHaveAttribute('aria-pressed', 'false')
    await expectHealthyCanvas(page)

    // SMK-04: Monolingual English locale switching & <dialog> close
    await page.locator('#settings-language-en').click()
    await expect(page.locator('#settings-language-en')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#settings-language-vi')).toHaveAttribute('aria-pressed', 'false')

    await page.locator('#settings-close-btn').click()
    await expect(page.locator('#settings-close-btn')).not.toBeVisible()

    await expect(page.locator('.brand-title')).toHaveText('Ngoa Long 3D')
    await expect(page.locator('.resource-strip')).toContainText('Keep')
    await expect(page.locator('.resource-strip')).not.toContainText('Thành')
    await expect(page.locator('#open-campaign-btn')).toContainText('Campaign')
    await expect(page.locator('#open-campaign-btn')).not.toContainText('Phó Bản')

    // SMK-05: Persisted localStorage settings across reload
    await expect
      .poll(async () => {
        const state = await page.context().storageState()
        const raw = state.origins
          .flatMap((origin) => origin.localStorage)
          .find((entry) => entry.name === 'ngoalong-web3d-settings-v1')?.value
        if (!raw) return null
        const parsed = JSON.parse(raw) as { language?: string; graphics?: string }
        return { language: parsed.language, graphics: parsed.graphics }
      })
      .toEqual({ language: 'en', graphics: 'low' })

    await page.reload()
    await expectHealthyCanvas(page)

    await expect(page.locator('.brand-title')).toHaveText('Ngoa Long 3D')
    await expect(page.locator('.resource-strip')).toContainText('Keep')
    await expect(page.locator('.resource-strip')).not.toContainText('Thành')
    await expect(page.locator('#open-campaign-btn')).toContainText('Campaign')

    await page.locator('#open-settings-btn').click()
    await expect(page.locator('#settings-language-en')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#settings-graphics-low')).toHaveAttribute('aria-pressed', 'true')

    await page.locator('#settings-close-btn').click()
    await expect(page.locator('#settings-close-btn')).not.toBeVisible()

    expect(consoleErrors, `Console errors detected: ${consoleErrors.join('; ')}`).toEqual([])
    expect(pageErrors, `Uncaught page errors detected: ${pageErrors.join('; ')}`).toEqual([])
  },
)
