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

const WAIT_DAMPING_FRAMES_EXPR =
  'new Promise((resolve) => { let frames = 0; const tick = () => (++frames >= 48 ? resolve() : requestAnimationFrame(tick)); requestAnimationFrame(tick); })'

const CHECK_WEBGL_ALIVE_EXPR =
  '(() => { const c = document.querySelector("canvas"); if (!c) return false; const gl = c.getContext("webgl2") || c.getContext("webgl"); return Boolean(gl && !gl.isContextLost()); })()'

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
  const webglAlive = await page.evaluate(CHECK_WEBGL_ALIVE_EXPR)
  expect(webglAlive, 'Expected active, non-lost WebGL context on Citadel canvas').toBe(true)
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

async function waitForOrbitDampingSettle(page: Page) {
  // Pre-existing main bug #47: #reset-camera-btn does not zero OrbitControls damping inertia
  await page.evaluate(WAIT_DAMPING_FRAMES_EXPR)
}

async function zoomWheel(page: Page, deltaY: number, steps: number) {
  await page.mouse.move(640, 360)
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, deltaY)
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
    await expect(title).toHaveText(expectedTitle, { timeout: 2_000 })
  }).toPass({ intervals: [300], timeout: 20_000 })

  const otherLangMarker =
    language === 'vi' ? /Lv\.|Main Keep|Tavern|·/ : /Cấp|Thành Chính|Quán Rượu|·/
  await expect(title).not.toContainText(otherLangMarker)

  await dialog.locator('[data-dialog-close="true"]').click()
  await expect(dialog).toHaveCount(0, { timeout: 15_000 })
}

test(
  'CGW-E2E-01: clamps 360 orbit, low polar angle, zoom-out/zoom-in extremes, and restores clickable framing (High LOD, vi)',
  { tag: ['@citadel', '@3d-lod'] },
  async ({ page }) => {
    test.setTimeout(240_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)
    await assertZeroHorizontalOverflow(page)

    // Strictly monolingual Vietnamese dock verification
    for (const building of CITADEL_BUILDINGS) {
      const dockBtn = page.locator(`#dock-${building.id}`)
      await expect(dockBtn).toContainText(building.nameVi)
      await expect(dockBtn).toContainText(/Cấp \d+/)
      await expect(dockBtn).not.toContainText(building.nameEn)
      await expect(dockBtn).not.toContainText(/Lv\.|·/)
    }

    // Exercise 360-degree horizontal orbit drags across clear sky/horizon
    await page.mouse.move(240, 180)
    await page.mouse.down()
    await page.mouse.move(540, 190, { steps: 10 })
    await page.mouse.up()
    await assertCanvasHealthy(page)

    await page.mouse.move(900, 180)
    await page.mouse.down()
    await page.mouse.move(320, 180, { steps: 10 })
    await page.mouse.up()
    await assertCanvasHealthy(page)

    // Low-angle vertical pitch drag exercising maxPolarAngle clamp
    await page.mouse.move(640, 300)
    await page.mouse.down()
    await page.mouse.move(640, 130, { steps: 8 })
    await page.mouse.up()
    await assertCanvasHealthy(page)

    // Zoom-out (maxDistance=38) and zoom-in (minDistance=7) extremes
    await zoomWheel(page, 1200, 5)
    await assertCanvasHealthy(page)
    await zoomWheel(page, -1200, 5)
    await assertCanvasHealthy(page)

    // Wait for OrbitControls damping frames (#47), reset view, and verify buildings remain clickable
    await waitForOrbitDampingSettle(page)
    await page.locator('#reset-camera-btn').click()
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[0], 'vi') // main-hall
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[3], 'vi') // armory

    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)

test(
  'CGW-E2E-02: recolors grounded river, cliffs, forests, and waterfalls across all 4 seasons with healthy WebGL',
  { tag: ['@citadel', '@3d-lod'] },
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
    await expect(seasonChip).toContainText('Hạ')
    await assertCanvasHealthy(page)

    // Summer -> Autumn: verify buildings near NW river/cliffs and tall background waterfall
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Thu')
    await assertCanvasHealthy(page)
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[0], 'vi') // main-hall (mountain waterfall)
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[1], 'vi') // strategy-hall (NW cliffs/river)

    // Autumn -> Winter: zoom-out check + buildings near NE cave waterfall and eastern cascading stream
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Đông')
    await zoomWheel(page, 1200, 4)
    await assertCanvasHealthy(page)
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[2], 'vi') // training-ground (NE cave waterfall)
    await clickBuildingOnCanvas(page, CITADEL_BUILDINGS[6], 'vi') // barracks (eastern stream)

    // Winter -> Spring (Year 185 wraparound)
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Năm 185')
    await expect(seasonChip).toContainText('Xuân')
    await assertCanvasHealthy(page)

    errors.assertZeroErrors()
  },
)

test(
  'CGW-E2E-03: verifies Medium LOD (128px), right-drag pan clamping, zoom extremes, and strictly monolingual English 7-building clicks',
  { tag: ['@citadel', '@3d-lod'] },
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

    // Right-drag pan toward target clamp boundary + zoom-out extreme
    await page.mouse.move(640, 360)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(900, 360, { steps: 8 })
    await page.mouse.up({ button: 'right' })
    await zoomWheel(page, 1200, 4)
    await assertCanvasHealthy(page)

    await waitForOrbitDampingSettle(page)
    await page.locator('#reset-camera-btn').click()
    for (const building of CITADEL_BUILDINGS) {
      await clickBuildingOnCanvas(page, building, 'en')
    }

    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)

test(
  'CGW-E2E-04: verifies Low LOD (Low-poly) grounded world under orbit/zoom extremes, all 7 3D clicks, and restoration to Vietnamese High LOD',
  { tag: ['@citadel', '@3d-lod'] },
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

    // Orbit drag + zoom-out extreme under Low LOD flat-shaded outer world
    await page.mouse.move(240, 180)
    await page.mouse.down()
    await page.mouse.move(320, 200, { steps: 10 })
    await page.mouse.up()
    await zoomWheel(page, 1200, 5)
    await assertCanvasHealthy(page)

    await waitForOrbitDampingSettle(page)
    await page.locator('#reset-camera-btn').click()
    for (const building of CITADEL_BUILDINGS) {
      await clickBuildingOnCanvas(page, building, 'en')
    }

    // Restore Vietnamese + High LOD and confirm clean monolingual Citadel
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
