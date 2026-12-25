import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

function trackRuntimeErrors(page: Page) {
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

  return {
    assertZeroErrors() {
      expect(consoleErrors, `Console errors detected: ${consoleErrors.join('; ')}`).toEqual([])
      expect(pageErrors, `Uncaught page errors detected: ${pageErrors.join('; ')}`).toEqual([])
    },
  }
}

async function assertCanvasHealthy(page: Page) {
  const canvas = page.locator('canvas').first()
  await expect(canvas).toBeVisible()
  await expect
    .poll(async () => {
      const box = await canvas.boundingBox()
      return Boolean(box && box.width > 300 && box.height > 300)
    })
    .toBe(true)
}

async function skipBattleToReport(page: Page) {
  await expect(page.locator('#battle-skip-btn')).toBeVisible()
  const cutsceneOverlay = page.locator('.cutscene-root')
  if (await cutsceneOverlay.isVisible()) {
    await page.keyboard.press('Space')
  }
  await page.locator('#battle-skip-btn').click()
  await expect(page.locator('.battle-report-overlay')).toBeVisible()
  await expect(page.locator('#battle-return-citadel-btn')).toBeVisible()
}

test(
  'cycles High/Medium/Low 3D LOD tiers in Settings and persists Low LOD across reload',
  { tag: ['@3d-lod', '@ui'] },
  async ({ page }) => {
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()

    const highBtn = page.locator('#settings-graphics-high')
    const mediumBtn = page.locator('#settings-graphics-medium')
    const lowBtn = page.locator('#settings-graphics-low')
    const lodBadge = page.getByTestId('settings-lod-badge')

    await expect(highBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(mediumBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(lowBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(lodBadge).toContainText('256px')
    await expect(lodBadge).toContainText('1+4')

    await mediumBtn.click()
    await expect(mediumBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(highBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(lowBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(lodBadge).toContainText('128px')
    await expect(lodBadge).toContainText('1+2')

    await lowBtn.click()
    await expect(lowBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(mediumBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(highBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(lodBadge).toContainText('1+1')
    await expect(lodBadge).not.toContainText('256px')
    await expect(lodBadge).not.toContainText('128px')

    await page.locator('#settings-close-btn').click()
    await expect(page.locator('#settings-close-btn')).not.toBeVisible()
    await assertCanvasHealthy(page)

    await expect
      .poll(async () => {
        const storage = await page.context().storageState()
        const raw = storage.origins
          .flatMap((origin) => origin.localStorage)
          .find((entry) => entry.name === 'ngoalong-web3d-settings-v1')?.value
        return raw ? (JSON.parse(raw) as { graphics?: string }).graphics : null
      })
      .toBe('low')

    await page.reload()
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()
    await expect(page.locator('#settings-graphics-low')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#settings-graphics-medium')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('#settings-graphics-high')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByTestId('settings-lod-badge')).toContainText('1+1')

    await page.locator('#settings-close-btn').click()
    errors.assertZeroErrors()
  },
)

test(
  'switches between strictly monolingual English and Vietnamese UI without dual-language bleed',
  { tag: ['@3d-lod', '@ui'] },
  async ({ page }) => {
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()

    const enBtn = page.locator('#settings-language-en')
    const viBtn = page.locator('#settings-language-vi')
    const lodBadge = page.getByTestId('settings-lod-badge')
    const dialogTitle = page.locator('dialog[open] h2.dialog-title')

    await enBtn.click()
    await expect(enBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(viBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    await expect(dialogTitle).toHaveText('System Settings')
    await expect(page.locator('#settings-graphics-high')).toHaveText('High')
    await expect(page.locator('#settings-graphics-medium')).toHaveText('Medium')
    await expect(page.locator('#settings-graphics-low')).toHaveText('Low')
    await expect(lodBadge).toContainText('3D LOD:')
    await expect(lodBadge).toContainText('256px, 1+4 squad')
    await expect(lodBadge).not.toContainText('Chi tiết 3D')
    await expect(lodBadge).not.toContainText('quân/ô')

    await page.locator('#settings-close-btn').click()
    await expect(page.locator('#open-campaign-btn')).toContainText('Campaign')
    await expect(page.locator('#open-campaign-btn')).not.toContainText('Phó Bản')
    await expect(page.locator('.resource-strip')).toContainText('Keep')
    await expect(page.locator('.resource-strip')).not.toContainText('Thành')
    await expect(page.locator('#dock-main-hall')).toContainText('Main Keep')
    await expect(page.locator('#dock-main-hall')).not.toContainText('Thành Chính')

    await page.locator('#open-settings-btn').click()
    await viBtn.click()
    await expect(viBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(enBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi')

    await expect(dialogTitle).toHaveText('Cài Đặt Hệ Thống')
    await expect(page.locator('#settings-graphics-high')).toHaveText('Cao')
    await expect(page.locator('#settings-graphics-medium')).toHaveText('Trung Bình')
    await expect(page.locator('#settings-graphics-low')).toHaveText('Thấp')
    await expect(lodBadge).toContainText('Chi tiết 3D:')
    await expect(lodBadge).toContainText('256px, 1+4 quân/ô')
    await expect(lodBadge).not.toContainText('3D LOD:')
    await expect(lodBadge).not.toContainText('squad')
    await expect(lodBadge).not.toContainText('·')

    await page.locator('#settings-close-btn').click()
    await expect(page.locator('#open-campaign-btn')).toContainText('Phó Bản')
    await expect(page.locator('#open-campaign-btn')).not.toContainText('Campaign')
    await expect(page.locator('.resource-strip')).toContainText('Thành')
    await expect(page.locator('.resource-strip')).not.toContainText('Keep')
    await expect(page.locator('#dock-main-hall')).toContainText('Thành Chính')
    await expect(page.locator('#dock-main-hall')).not.toContainText('Main Keep')

    errors.assertZeroErrors()
  },
)

test(
  'renders Battle Arena under Low LOD, finishes Stage 1, returns to Citadel, and restores High LOD',
  { tag: ['@3d-lod', '@ui'] },
  async ({ page }) => {
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-graphics-low').click()
    await expect(page.locator('#settings-graphics-low')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('settings-lod-badge')).toContainText('1+1')
    await page.locator('#settings-close-btn').click()

    await page.locator('#open-campaign-btn').click()
    await page.locator('#attack-stage-kd-1').click()

    await expect(page.locator('.battle-vs-banner')).toBeVisible()
    await assertCanvasHealthy(page)
    await skipBattleToReport(page)

    await page.locator('#battle-return-citadel-btn').click()
    await expect(page.locator('#open-settings-btn')).toBeVisible()
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-graphics-high').click()
    await expect(page.locator('#settings-graphics-high')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('settings-lod-badge')).toContainText('256px')
    await expect(page.getByTestId('settings-lod-badge')).toContainText('1+4')
    await page.locator('#settings-close-btn').click()

    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)

test(
  'renders Battle Arena cleanly under Medium LOD in English',
  { tag: ['@3d-lod', '@ui'] },
  async ({ page }) => {
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-language-en').click()
    await page.locator('#settings-graphics-medium').click()
    await expect(page.getByTestId('settings-lod-badge')).toHaveText('3D LOD: 128px, 1+2 squad')
    await page.locator('#settings-close-btn').click()

    await page.locator('#open-campaign-btn').click()
    await page.locator('#attack-stage-kd-1').click()
    await expect(page.locator('.battle-vs-banner')).toContainText('Allied Forces')
    await expect(page.locator('.battle-vs-banner')).not.toContainText('Quân Ta')
    await assertCanvasHealthy(page)

    await skipBattleToReport(page)
    await expect(page.locator('.battle-report-overlay')).toContainText('VICTORY!')
    await expect(page.locator('#battle-return-citadel-btn')).toHaveText('Return to Citadel')

    await page.locator('#battle-return-citadel-btn').click()
    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)

test(
  'renders Battle Arena cleanly under High LOD in Vietnamese',
  { tag: ['@3d-lod', '@ui'] },
  async ({ page }) => {
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()
    await expect(page.locator('#settings-graphics-high')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('settings-lod-badge')).toHaveText(
      'Chi tiết 3D: 256px, 1+4 quân/ô',
    )
    await page.locator('#settings-close-btn').click()

    await page.locator('#open-campaign-btn').click()
    await page.locator('#attack-stage-kd-1').click()
    await expect(page.locator('.battle-vs-banner')).toContainText('Quân Ta')
    await expect(page.locator('.battle-vs-banner')).not.toContainText('Allied Forces')
    await assertCanvasHealthy(page)

    await skipBattleToReport(page)
    await expect(page.locator('.battle-report-overlay')).toContainText('CHIẾN THẮNG!')
    await page.locator('#battle-return-citadel-btn').click()
    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)
