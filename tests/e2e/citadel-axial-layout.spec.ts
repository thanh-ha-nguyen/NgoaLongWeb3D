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

  if (building.id === 'main-hall') {
    await expect
      .poll(
        async () =>
          page.evaluate(
            "(() => { const b = window.__NGOALONG_BUILDINGS__?.['main-hall']?.status; const env = window.__NGOALONG_ENV__ ?? {}; const kits = ['wall-kit-4sided','upper-terrace','ceremonial-spine','courtyard-landmarks','cliffs-and-karst','seasonal-trees-kit']; const ok = (s) => /^(ready|fallback|missing|error)$/.test(s ?? ''); return ok(b) && kits.every((k) => ok(env[k]?.status)); })()",
          ),
        { timeout: 60_000 },
      )
      .toBe(true)
  }

  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await page.mouse.click(building.canvasPoint[0], building.canvasPoint[1])
    }
    await expect(title).toHaveText(expectedTitle, { timeout: 1500 })
  }).toPass({ intervals: [400], timeout: 30_000 })

  const otherLangMarker =
    language === 'vi' ? /Lv\.|Main Keep|Tavern|·/ : /Cấp|Thành Chính|Quán Rượu|·/
  await expect(title).not.toContainText(otherLangMarker)

  await dialog.locator('[data-dialog-close="true"]').click()
  await expect(dialog).toHaveCount(0)
}

async function openBuildingViaDock(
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

  await page.locator(`#dock-${building.id}`).click()
  await expect(title).toHaveText(expectedTitle)
  await dialog.locator('[data-dialog-close="true"]').click()
  await expect(dialog).toHaveCount(0)
}

test(
  'CAX-E2E-01: selects all 7 Citadel buildings via 3D canvas in Vietnamese (High LOD) with zero dock overflow',
  { tag: ['@citadel'] },
  async ({ page }) => {
    test.setTimeout(180_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)
    await assertZeroHorizontalOverflow(page)

    // Verify strictly monolingual Vietnamese dock labels for all 7 active pads
    for (const building of CITADEL_BUILDINGS) {
      const dockBtn = page.locator(`#dock-${building.id}`)
      await expect(dockBtn).toContainText(building.nameVi)
      await expect(dockBtn).toContainText(/Cấp \d+/)
      await expect(dockBtn).not.toContainText(building.nameEn)
      await expect(dockBtn).not.toContainText(/Lv\.|·/)
    }

    // Click all 7 buildings directly on the 3D <canvas>
    for (const building of CITADEL_BUILDINGS) {
      await clickBuildingOnCanvas(page, building, 'vi')
    }

    await page.locator('#reset-camera-btn').click()
    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)

test(
  'CAX-E2E-02: cycles all 4 seasons cleanly while keeping 3D Citadel canvas healthy and buildings clickable',
  { tag: ['@citadel'] },
  async ({ page }) => {
    test.setTimeout(150_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    const seasonChip = page.locator('.season-chip')
    const advanceBtn = page.locator('#advance-season-btn')

    await expect(seasonChip).toContainText('Năm 184')
    await expect(seasonChip).toContainText('Xuân')

    // Spring -> Summer
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Năm 184')
    await expect(seasonChip).toContainText('Hạ')
    await assertCanvasHealthy(page)

    // Summer -> Autumn, verify 3D clicks on Upper Terrace & Lower SE Courtyard
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Năm 184')
    await expect(seasonChip).toContainText('Thu')
    await assertCanvasHealthy(page)
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[0], 'vi') // main-hall
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[6], 'vi') // barracks

    // Autumn -> Winter, verify 3D clicks on Lower NW Courtyard & Lower SE Courtyard
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Năm 184')
    await expect(seasonChip).toContainText('Đông')
    await assertCanvasHealthy(page)
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[3], 'vi') // armory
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
  'CAX-E2E-03: verifies Medium LOD and strictly monolingual English Citadel across all 7 3D buildings',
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
  'CAX-E2E-04: verifies Low LOD 7-building 3D clicks, 360 orbit camera reset, and restoration to Vietnamese High LOD',
  { tag: ['@citadel'] },
  async ({ page }) => {
    test.setTimeout(270_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    // Switch to Low LOD + English and advance season to Summer
    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-language-en').click()
    await page.locator('#settings-graphics-low').click()
    await expect(page.getByTestId('settings-lod-badge')).toContainText('Low-poly')
    await page.locator('#settings-close-btn').click()

    await page.locator('#advance-season-btn').click()
    await expect(page.locator('.season-chip')).toContainText('Summer')
    await assertCanvasHealthy(page)

    // Verify all 7 buildings remain directly clickable on 3D <canvas> under Low LOD
    for (const building of CITADEL_BUILDINGS) {
      await clickBuildingOnCanvas(page, building, 'en')
    }

    // Drag 3D canvas to orbit, wait for OrbitControls damping frames to settle (see #47), then reset view
    await page.mouse.move(240, 180)
    await page.mouse.down()
    await page.mouse.move(300, 200, { steps: 4 })
    await page.mouse.up()
    await page.evaluate(
      'new Promise((resolve) => { let frames = 0; const tick = () => (++frames >= 6 ? resolve() : requestAnimationFrame(tick)); requestAnimationFrame(tick); })',
    )
    await page.locator('#reset-camera-btn').click()
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[0], 'en')

    // Restore Vietnamese + High LOD and verify strictly monolingual Citadel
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

test(
  'CAX-E2E-05: opens and closes all 7 .building-dock shortcuts cleanly in Vietnamese and English',
  { tag: ['@citadel'] },
  async ({ page }) => {
    test.setTimeout(180_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)
    await assertZeroHorizontalOverflow(page)

    for (const building of CITADEL_BUILDINGS) {
      await openBuildingViaDock(page, building, 'vi')
    }

    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-language-en').click()
    await page.locator('#settings-close-btn').click()
    await assertZeroHorizontalOverflow(page)

    for (const building of CITADEL_BUILDINGS) {
      await openBuildingViaDock(page, building, 'en')
    }

    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)
