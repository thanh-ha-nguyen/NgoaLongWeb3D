import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

type BuildingKey =
  'main-hall' | 'strategy-hall' | 'training-ground' | 'armory' | 'tavern' | 'market' | 'barracks'

interface BuildingSpec {
  id: BuildingKey
  nameVi: string
  nameEn: string
  canvasPoint: readonly [number, number]
}

const CITADEL_BUILDINGS: readonly BuildingSpec[] = [
  { id: 'main-hall', nameVi: 'Thành Chính', nameEn: 'Main Keep', canvasPoint: [640, 226] },
  {
    id: 'strategy-hall',
    nameVi: 'Phủ Sách Lược',
    nameEn: 'Strategy Hall',
    canvasPoint: [516, 248],
  },
  {
    id: 'training-ground',
    nameVi: 'Thao Trường',
    nameEn: 'Training Ground',
    canvasPoint: [845, 248],
  },
  { id: 'armory', nameVi: 'Cửa Hiệu', nameEn: 'Armory & Shop', canvasPoint: [479, 356] },
  { id: 'tavern', nameVi: 'Quán Rượu', nameEn: 'Tavern', canvasPoint: [464, 411] },
  { id: 'market', nameVi: 'Chợ & Kho Lương', nameEn: 'Market & Granary', canvasPoint: [816, 411] },
  { id: 'barracks', nameVi: 'Doanh Trại', nameEn: 'Barracks', canvasPoint: [765, 279] },
]

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function trackRuntimeErrors(page: Page) {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const failedRequests: string[] = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text())
    }
  })
  page.on('pageerror', (err) => {
    pageErrors.push(err.message)
  })
  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.method()} ${req.url()} (${req.failure()?.errorText ?? 'unknown'})`)
  })

  return {
    assertZeroErrors() {
      expect(consoleErrors, `Console errors detected: ${consoleErrors.join('; ')}`).toEqual([])
      expect(pageErrors, `Uncaught page errors detected: ${pageErrors.join('; ')}`).toEqual([])
      expect(failedRequests, `Failed requests detected: ${failedRequests.join('; ')}`).toEqual([])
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

async function assertInsideViewport(locator: Locator) {
  await expect(locator).toBeVisible()
  const box = await locator.boundingBox()
  expect(box).not.toBeNull()
  if (box) {
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(1280)
    expect(box.y + box.height).toBeLessThanOrEqual(720)
  }
}

async function assertZeroHorizontalOverflow(page: Page) {
  const noDocOverflow = await page.evaluate(
    'document.documentElement.scrollWidth <= document.documentElement.clientWidth',
  )
  expect(noDocOverflow).toBe(true)
  await assertInsideViewport(page.locator('.top-bar'))
  await assertInsideViewport(page.locator('.bottom-bar'))
  await assertInsideViewport(page.locator('.building-dock'))
  const dockButtons = page.locator('.building-dock .dock-btn')
  const count = await dockButtons.count()
  expect(count).toBe(7)
  for (let i = 0; i < count; i++) {
    await assertInsideViewport(dockButtons.nth(i))
  }
}

async function clickBuildingOnCanvas(
  page: Page,
  building: BuildingSpec,
  language: 'vi' | 'en',
): Promise<void> {
  const dialog = page.locator('dialog[open]')
  const title = dialog.locator('h2.dialog-title')
  const expectedTitle =
    language === 'vi'
      ? new RegExp(`^${escapeRegex(building.nameVi)} — Cấp \\d+$`)
      : new RegExp(`^${escapeRegex(building.nameEn)} — Lv\\.\\d+$`)

  await page.locator('#reset-camera-btn').click()

  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await page.mouse.click(building.canvasPoint[0], building.canvasPoint[1])
    }
    await expect(title).toHaveText(expectedTitle, { timeout: 1000 })
  }).toPass({ intervals: [300], timeout: 15_000 })

  const otherLangMarker =
    language === 'vi' ? /Lv\.|Main Keep|Tavern|·/ : /Cấp|Thành Chính|Quán Rượu|·/
  await expect(title).not.toContainText(otherLangMarker)

  await dialog.locator('[data-dialog-close="true"]').click()
  await expect(dialog).toHaveCount(0)
}

test(
  'CLM-E2E-01: renders rebuilt ceremonial landmarks without occluding any of the 7 buildings and triggers UpgradeBurstEffect cleanly (High LOD, vi)',
  { tag: ['@citadel'] },
  async ({ page }) => {
    test.setTimeout(180_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)
    await assertZeroHorizontalOverflow(page)

    // Verify strictly monolingual Vietnamese dock labels
    for (const building of CITADEL_BUILDINGS) {
      const dockBtn = page.locator(`#dock-${building.id}`)
      await expect(dockBtn).toContainText(building.nameVi)
      await expect(dockBtn).toContainText(/Cấp \d+/)
      await expect(dockBtn).not.toContainText(building.nameEn)
      await expect(dockBtn).not.toContainText(/Lv\.|·/)
    }

    // Click all 7 buildings directly on 3D <canvas> alongside new spine, Đỉnh Đồng, Nhật Quỹ & SE pavilion landmarks
    for (const building of CITADEL_BUILDINGS) {
      await clickBuildingOnCanvas(page, building, 'vi')
    }

    // Open Quán Rượu via dock and upgrade Cấp 3 -> Cấp 4 to exercise UpgradeBurstEffect & toast cleanly
    await page.locator('#dock-tavern').click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Quán Rượu — Cấp 3')
    const upgradeBtn = dialog.locator('button', { hasText: /Nâng lên Cấp 4/ })
    await expect(upgradeBtn).toBeEnabled()
    await upgradeBtn.click()
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Quán Rượu — Cấp 4')
    await expect(page.locator('#dock-tavern')).toContainText('Cấp 4')

    await dialog.locator('[data-dialog-close="true"]').click()
    await expect(dialog).toHaveCount(0)
    await page.locator('#reset-camera-btn').click()
    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)

test(
  'CLM-E2E-02: recolors all ceremonial and courtyard landmarks across 4 seasons while preserving 3D building clicks',
  { tag: ['@citadel'] },
  async ({ page }) => {
    test.setTimeout(120_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    const seasonChip = page.locator('.season-chip')
    const advanceBtn = page.locator('#advance-season-btn')

    await expect(seasonChip).toContainText('Năm 184')
    await expect(seasonChip).toContainText('Xuân')

    // Spring -> Summer
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Hạ')
    await assertCanvasHealthy(page)

    // Summer -> Autumn: click buildings bordering Ngự Đạo, Đỉnh Đồng, and Nhật Quỹ sundial
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Thu')
    await assertCanvasHealthy(page)
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[0], 'vi') // main-hall
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[1], 'vi') // strategy-hall
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[6], 'vi') // barracks

    // Autumn -> Winter: click buildings bordering SE Lakeside Pavilion, East Rockery, and Lower NW Courtyard
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Đông')
    await assertCanvasHealthy(page)
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[2], 'vi') // training-ground
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[4], 'vi') // tavern
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[5], 'vi') // market

    // Winter -> Spring (Year 185 wraparound)
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Năm 185')
    await expect(seasonChip).toContainText('Xuân')
    await assertCanvasHealthy(page)

    errors.assertZeroErrors()
  },
)

test(
  'CLM-E2E-03: verifies Medium LOD (128px) landmarks and strictly monolingual English (en) 7-building clickability',
  { tag: ['@citadel'] },
  async ({ page }) => {
    test.setTimeout(180_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-language-en').click()
    await page.locator('#settings-graphics-medium').click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByTestId('settings-lod-badge')).toContainText('128px')
    await page.locator('#settings-close-btn').click()

    await assertCanvasHealthy(page)
    await assertZeroHorizontalOverflow(page)
    await expect(page.locator('.season-chip')).toContainText('Spring')
    await expect(page.locator('.season-chip')).not.toContainText('Xuân')

    for (const building of CITADEL_BUILDINGS) {
      const dockBtn = page.locator(`#dock-${building.id}`)
      await expect(dockBtn).toContainText(building.nameEn)
      await expect(dockBtn).toContainText(/Lv\.\d+/)
      await expect(dockBtn).not.toContainText(building.nameVi)
      await expect(dockBtn).not.toContainText(/Cấp|·/)
    }

    for (const building of CITADEL_BUILDINGS) {
      await clickBuildingOnCanvas(page, building, 'en')
    }

    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)

test(
  'CLM-E2E-04: verifies Low LOD (Low-poly) landmarks, 360 orbit camera reset, and restoration to Vietnamese High LOD',
  { tag: ['@citadel'] },
  async ({ page }) => {
    test.setTimeout(180_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-language-en').click()
    await page.locator('#settings-graphics-low').click()
    await expect(page.getByTestId('settings-lod-badge')).toContainText('Low-poly')
    await page.locator('#settings-close-btn').click()

    await page.locator('#advance-season-btn').click()
    await expect(page.locator('.season-chip')).toContainText('Summer')
    await assertCanvasHealthy(page)

    for (const building of CITADEL_BUILDINGS) {
      await clickBuildingOnCanvas(page, building, 'en')
    }

    // Orbit drag across open sky, wait for OrbitControls damping frames to settle (see #47), then reset framing
    await page.mouse.move(240, 180)
    await page.mouse.down()
    await page.mouse.move(300, 200, { steps: 10 })
    await page.mouse.up()
    await page.evaluate(
      'new Promise((resolve) => { let frames = 0; const tick = () => (++frames >= 48 ? resolve() : requestAnimationFrame(tick)); requestAnimationFrame(tick); })',
    )
    await page.locator('#reset-camera-btn').click()
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[0], 'en')

    // Restore Vietnamese + High LOD
    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-language-vi').click()
    await page.locator('#settings-graphics-high').click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
    await expect(page.getByTestId('settings-lod-badge')).toContainText('256px')
    await page.locator('#settings-close-btn').click()

    await assertCanvasHealthy(page)
    await expect(page.locator('.season-chip')).toContainText('Hạ')
    await expect(page.locator('#dock-main-hall')).toContainText('Thành Chính')
    await expect(page.locator('#dock-main-hall')).not.toContainText('Main Keep')

    errors.assertZeroErrors()
  },
)
