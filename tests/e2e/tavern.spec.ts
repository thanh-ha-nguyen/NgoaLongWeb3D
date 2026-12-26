import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const SAVE_STORAGE_KEY = 'ngoalong-web3d-save-v1'
const BASE_ORIGIN = 'http://127.0.0.1:4173'

interface SavedGameSnapshot {
  year?: number
  season?: string
  silver?: number
  buildings?: Record<string, number>
  generals?: Record<string, { id: string; level: number; currentTroops: number }>
  unlockedGeneralIds?: string[]
  clearedStageIds?: string[]
  heroSouls?: Record<string, number>
  tavernTalkCount?: number
  formationAssignments?: Record<string, Record<string, string>>
  activeFormationId?: string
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

async function readSavedGameState(page: Page): Promise<SavedGameSnapshot | null> {
  const storage = await page.context().storageState()
  const raw = storage.origins
    .flatMap((origin) => origin.localStorage)
    .find((entry) => entry.name === SAVE_STORAGE_KEY)?.value
  if (!raw) return null
  return JSON.parse(raw) as SavedGameSnapshot
}

async function click3dTavern(page: Page) {
  const dialog = page.locator('dialog[open]')
  const title = dialog.locator('h2.dialog-title')
  const expectedTitle = /^(Tửu Quán — Cấp \d+|Tavern — Lv\.\d+)$/

  await page.locator('#reset-camera-btn').waitFor({ state: 'visible' })
  await page.locator('#reset-camera-btn').click({ force: true })

  const coords = [
    { x: 464, y: 411 },
    { x: 440, y: 395 },
    { x: 420, y: 380 },
    { x: 390, y: 360 },
    { x: 464, y: 430 },
  ]
  let attempt = 0

  await expect(async () => {
    if (await dialog.isVisible()) {
      const currentTitle = (await title.textContent()) ?? ''
      if (!expectedTitle.test(currentTitle.trim())) {
        await dialog.locator('[data-dialog-close="true"]').click({ force: true })
        await expect(dialog).toHaveCount(0, { timeout: 3000 })
      }
    }
    if (!(await dialog.isVisible())) {
      const pt = coords[attempt % coords.length]
      attempt++
      await page.mouse.click(pt.x, pt.y)
    }
    await expect(title).toHaveText(expectedTitle, { timeout: 1500 })
  }).toPass({ intervals: [500], timeout: 45_000 })
}

async function sumSoulProgressValues(dialog: Locator): Promise<number> {
  const bars = dialog.locator('progress.army-progress.is-souls')
  const values = await bars.evaluateAll((nodes) =>
    nodes.map((node) => Number(node.getAttribute('value') ?? '0')),
  )
  return values.reduce((sum, val) => sum + val, 0)
}

test(
  'TAV-E2E-01: boots Citadel with 7 dock buildings, opens Tửu Quán via 3D canvas, dock, and Thao Trường, and runs Hội Đàm',
  { tag: ['@citadel', '@ui'] },
  async ({ page }) => {
    test.setTimeout(180_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    // Verify 7 building shortcuts in .building-dock including #dock-tavern with zero horizontal overflow
    const dockButtons = page.locator('.building-dock .dock-btn')
    await expect(dockButtons).toHaveCount(7)
    await expect(page.locator('#dock-tavern')).toContainText('Tửu Quán')
    await expect(page.locator('#dock-tavern')).toContainText('Cấp 3')
    await assertZeroHorizontalOverflow(page)

    // Open Tửu Quán by clicking TavernBuilding directly in the 3D Citadel canvas (High LOD)
    await click3dTavern(page)

    const dialog = page.locator('dialog[open]')
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Tửu Quán — Cấp 3')
    await expect(dialog).toContainText('Hội Đàm Danh Tướng')
    await expect(dialog).toContainText('Bạc hiện có: 1.800 — Đã hội đàm 0 lượt')
    await expect(dialog).not.toContainText('·')

    const talkBtn = dialog.locator('#tavern-talk-btn')
    await expect(talkBtn).toHaveText('Hội Đàm (-150 Bạc)')
    await expect(talkBtn).toBeEnabled()

    for (const heroName of ['Củng Chí', 'Văn Phượng Khanh', 'Điêu Thuyền', 'Hoa Đà']) {
      await expect(dialog).toContainText(heroName)
    }

    const soulBars = dialog.locator('progress.army-progress.is-souls')
    await expect(soulBars).toHaveCount(4)
    expect(await sumSoulProgressValues(dialog)).toBe(0)

    // Perform 2 live Hội Đàm clicks and verify Bạc deduction, <progress> growth, and persisted state
    await talkBtn.click()
    await expect(dialog).toContainText('Bạc hiện có: 1.650 — Đã hội đàm 1 lượt')
    await expect(page.locator('.resource-strip')).toContainText('1.650')
    const soulsAfterFirst = await sumSoulProgressValues(dialog)
    expect(soulsAfterFirst).toBeGreaterThanOrEqual(1)
    expect(soulsAfterFirst).toBeLessThanOrEqual(3)

    await talkBtn.click()
    await expect(dialog).toContainText('Bạc hiện có: 1.500 — Đã hội đàm 2 lượt')
    await expect(page.locator('.resource-strip')).toContainText('1.500')
    const soulsAfterSecond = await sumSoulProgressValues(dialog)
    expect(soulsAfterSecond).toBeGreaterThanOrEqual(soulsAfterFirst + 1)
    expect(soulsAfterSecond).toBeLessThanOrEqual(6)

    await expect
      .poll(async () => {
        const saved = await readSavedGameState(page)
        if (!saved || !saved.heroSouls) return null
        const soulTotal = Object.values(saved.heroSouls).reduce((acc, n) => acc + n, 0)
        return {
          silver: saved.silver,
          tavernTalkCount: saved.tavernTalkCount,
          soulTotal,
        }
      })
      .toEqual({
        silver: 1500,
        tavernTalkCount: 2,
        soulTotal: soulsAfterSecond,
      })

    // Close, test #dock-tavern, then test Thao Trường -> Chiêu Mộ Tướng -> Tửu Quán (Hồn Tướng) shortcut
    await dialog.locator('[data-dialog-close="true"]').click({ force: true })
    await expect(page.locator('dialog[open]')).toHaveCount(0)

    await page.locator('#dock-tavern').waitFor({ state: 'visible' })
    await page.locator('#dock-tavern').click({ force: true })
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Tửu Quán — Cấp 3')
    await dialog.locator('[data-dialog-close="true"]').click({ force: true })
    await expect(page.locator('dialog[open]')).toHaveCount(0)

    await page.locator('#dock-training-ground').click()
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Thao Trường — Cấp 3')
    await dialog.locator('.panel-tabs button', { hasText: /Chiêu Mộ Tướng/ }).click()

    const tavernShortcut = dialog.locator('button', { hasText: 'Tửu Quán (Hồn Tướng)' }).first()
    await expect(tavernShortcut).toBeVisible()
    await tavernShortcut.click()
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Tửu Quán — Cấp 3')

    await dialog.locator('[data-dialog-close="true"]').click({ force: true })
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    errors.assertZeroErrors()
  },
)

test(
  'TAV-E2E-02: recruits Tavern officer via EXCHANGE_HERO_SOULS and deploys into Thao Trường and 3x3 FormationEditor',
  { tag: ['@citadel', '@ui'] },
  async ({ browser }) => {
    test.setTimeout(180_000)
    const seededSave = {
      year: 184,
      season: 'spring',
      silver: 4200,
      grain: 1200,
      reserveTroops: 1800,
      merit: 350,
      orders: 15,
      maxOrders: 20,
      marketGrainPrice: 1.15,
      buildings: {
        'main-hall': 5,
        'training-ground': 3,
        barracks: 3,
        armory: 3,
        'strategy-hall': 3,
        market: 3,
        tavern: 3,
      },
      generals: {
        'quan-binh': { id: 'quan-binh', level: 3, exp: 0, currentTroops: 404, equipment: {} },
        'chau-thuong': { id: 'chau-thuong', level: 3, exp: 0, currentTroops: 428, equipment: {} },
        'gian-ung': { id: 'gian-ung', level: 3, exp: 0, currentTroops: 342, equipment: {} },
      },
      unlockedGeneralIds: ['quan-binh', 'chau-thuong', 'gian-ung'],
      inventory: [],
      nextItemSeq: 1,
      activeFormationId: 'ngu-lan',
      formationLevels: { 'ngu-lan': 1 },
      formationAssignments: { 'ngu-lan': { 3: 'quan-binh', 0: 'chau-thuong', 7: 'gian-ung' } },
      techLevels: { 'vat-cong': 1 },
      clearedStageIds: [],
      heroSouls: { 'dieu-thuyen': 10 },
      tavernTalkCount: 4,
      activityLog: [],
    }

    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: {
        cookies: [],
        origins: [
          {
            origin: BASE_ORIGIN,
            localStorage: [
              {
                name: SAVE_STORAGE_KEY,
                value: JSON.stringify(seededSave),
              },
            ],
          },
        ],
      },
    })

    try {
      const page = await context.newPage()
      const errors = trackRuntimeErrors(page)

      await page.goto('/')
      await assertCanvasHealthy(page)

      await page.locator('#dock-tavern').waitFor({ state: 'visible' })
      await page.locator('#dock-tavern').click({ force: true })
      const dialog = page.locator('dialog[open]')
      await expect(dialog.locator('h2.dialog-title')).toHaveText('Tửu Quán — Cấp 3')

      const exchangeBtn = dialog.locator('#tavern-exchange-dieu-thuyen')
      await expect(exchangeBtn).toBeEnabled()
      await expect(exchangeBtn).toHaveText('Đổi 10 Hồn Chiêu Mộ')

      const dieuProgress = dialog.locator('progress[aria-label="Hồn Tướng Điêu Thuyền: 10/10"]')
      await expect(dieuProgress).toHaveAttribute('value', '10')
      await expect(dieuProgress).toHaveAttribute('max', '10')
      await expect(dieuProgress).toHaveClass(/is-ready/)

      await exchangeBtn.click()
      await expect(exchangeBtn).toHaveCount(0)
      await expect(dialog).toContainText('✓ Đã chiêu mộ')
      await expect(dialog).toContainText('Hồn Tướng: 0/10')

      await expect
        .poll(async () => {
          const saved = await readSavedGameState(page)
          return {
            hasGeneral: Boolean(saved?.generals?.['dieu-thuyen']),
            isUnlocked: saved?.unlockedGeneralIds?.includes('dieu-thuyen') ?? false,
            remainingSouls: saved?.heroSouls?.['dieu-thuyen'],
          }
        })
        .toEqual({
          hasGeneral: true,
          isUnlocked: true,
          remainingSouls: 0,
        })

      // Verify Điêu Thuyền appears in Thao Trường & deploys cleanly into FormationEditor 3x3 selector
      await dialog.locator('[data-dialog-close="true"]').click({ force: true })
      await expect(page.locator('dialog[open]')).toHaveCount(0)
      await page.locator('#dock-training-ground').click()
      await expect(dialog.locator('h2.dialog-title')).toHaveText('Thao Trường — Cấp 3')

      const ownedDieuBtn = dialog.locator('button', { hasText: /Điêu Thuyền/ }).first()
      await expect(ownedDieuBtn).toBeVisible()
      await ownedDieuBtn.click()
      await expect(dialog).toContainText('Kỹ Năng Sĩ Khí 100: Mê Hoặc')

      await dialog.locator('.panel-tabs button', { hasText: /Chiêu Mộ Tướng/ }).click()
      await expect(dialog).toContainText('Điêu Thuyền')
      await expect(dialog).toContainText('✓ Đã chiêu mộ')

      await dialog.locator('.panel-tabs button', { hasText: 'Trận Pháp 3×3' }).click()
      const assignSection = dialog.locator('.formation-layout .section-card').nth(1)
      const rosterRow = assignSection.locator('> div > div').filter({ hasText: 'Điêu Thuyền' })
      await expect(rosterRow).toHaveCount(1)
      const deployBtn = rosterRow.locator('button', { hasText: 'Xếp vào ô' })
      await expect(deployBtn).toBeVisible()
      await deployBtn.click()

      await expect(dialog.locator('.grid-3x3')).toContainText('Điêu Thuyền')
      await expect(rosterRow.locator('button', { hasText: 'Đang ở ô này' })).toBeVisible()

      await dialog.locator('[data-dialog-close="true"]').click({ force: true })
      await expect(page.locator('dialog[open]')).toHaveCount(0)
      errors.assertZeroErrors()
    } finally {
      await context.close()
    }
  },
)

test(
  'TAV-E2E-03: switches strictly monolingual vi <-> en and cycles high -> medium -> low LOD across 3D Tửu Quán with zero errors',
  { tag: ['@citadel', '@ui'] },
  async ({ page }) => {
    test.setTimeout(180_000)
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    // 1. Switch to English & Medium LOD in Settings
    await page.locator('#open-settings-btn').click({ force: true })
    await page.locator('#settings-language-en').click({ force: true })
    await page.locator('#settings-graphics-medium').click({ force: true })
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('#settings-graphics-medium')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('settings-lod-badge')).toContainText('128px')
    await page.locator('#settings-close-btn').click({ force: true })

    await assertCanvasHealthy(page)
    await expect(page.locator('.building-dock .dock-btn')).toHaveCount(7)
    await expect(page.locator('#dock-tavern')).toContainText('Tavern')
    await expect(page.locator('#dock-tavern')).toContainText('Lv.3')
    await expect(page.locator('#dock-tavern')).not.toContainText(/Tửu Quán|Cấp|·/)
    await assertZeroHorizontalOverflow(page)

    // Open Tavern via 3D canvas under Medium LOD in English
    await click3dTavern(page)
    const dialog = page.locator('dialog[open]')
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Tavern — Lv.3')
    await expect(dialog).toContainText('Officer Parley')
    await expect(dialog).toContainText('Current Silver: 1,800 — Parleys held: 0')
    await expect(dialog).toContainText('Tavern Officer Roster')
    await expect(dialog).toContainText('Hero Souls:')
    await expect(dialog.locator('#tavern-talk-btn')).toHaveText('Parley (-150 Silver)')
    for (const enHero of ['Gong Zhi', 'Wen Fengqing', 'Diao Chan', 'Hua Tuo']) {
      await expect(dialog).toContainText(enHero)
    }
    await expect(dialog).not.toContainText(/Tửu Quán|Hội Đàm|Hồn Tướng|Bạc|Cấp|Điêu Thuyền|·/)

    await dialog.locator('#tavern-talk-btn').click()
    await expect(dialog).toContainText('Current Silver: 1,650 — Parleys held: 1')
    await dialog.locator('[data-dialog-close="true"]').click({ force: true })
    await expect(page.locator('dialog[open]')).toHaveCount(0)

    // Verify English Training Ground shortcut back to Tavern
    await page.locator('#dock-training-ground').click({ force: true })
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Training Ground — Lv.3')
    await dialog.locator('.panel-tabs button', { hasText: /Recruit/ }).click({ force: true })
    const enTavernShortcut = dialog.locator('button', { hasText: 'Tavern (Hero Souls)' }).first()
    await expect(enTavernShortcut).toBeVisible()
    await enTavernShortcut.click({ force: true })
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Tavern — Lv.3')
    await dialog.locator('[data-dialog-close="true"]').click({ force: true })
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await page.locator('#reset-camera-btn').waitFor({ state: 'visible' })
    await page.locator('#reset-camera-btn').click()

    // 2. Switch to Low LOD & back to Vietnamese, verifying 3D Tửu Quán click & zero English bleed
    await page.locator('#open-settings-btn').click({ force: true })
    await page.locator('#settings-language-vi').click({ force: true })
    await page.locator('#settings-graphics-low').click({ force: true })
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
    await expect(page.locator('#settings-graphics-low')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('settings-lod-badge')).toContainText('Tối giản')
    await page.locator('#settings-close-btn').click({ force: true })

    await assertCanvasHealthy(page)
    await expect(page.locator('#dock-tavern')).toContainText('Tửu Quán')
    await expect(page.locator('#dock-tavern')).not.toContainText(/Tavern|Lv\.|·/)

    await click3dTavern(page)
    await expect(dialog.locator('h2.dialog-title')).toHaveText('Tửu Quán — Cấp 3')
    await expect(dialog).toContainText('Hội Đàm Danh Tướng')
    await expect(dialog).toContainText('Hồn Tướng:')
    await expect(dialog.locator('#tavern-talk-btn')).toHaveText('Hội Đàm (-150 Bạc)')
    await expect(dialog).not.toContainText(/Tavern|Parley|Hero Souls|Silver|Diao Chan|·/)
    await dialog.locator('[data-dialog-close="true"]').click({ force: true })
    await expect(page.locator('dialog[open]')).toHaveCount(0)

    // 3. Restore High LOD and verify healthy Citadel <canvas>
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await page.waitForTimeout(300)
    await page.locator('#open-settings-btn').click({ force: true })
    await page.locator('#settings-graphics-high').click({ force: true })
    await expect(page.locator('#settings-graphics-high')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('settings-lod-badge')).toContainText('256px')
    await page.locator('#settings-close-btn').click({ force: true })
    await expect(page.locator('#settings-close-btn')).not.toBeVisible()
    await assertCanvasHealthy(page)

    errors.assertZeroErrors()
  },
)

test(
  'TAV-E2E-04: migrates legacy v1 localStorage save missing tavern, heroSouls, and tavernTalkCount cleanly',
  { tag: ['@citadel', '@ui'] },
  async ({ browser }) => {
    test.setTimeout(180_000)
    const legacyV1Save = {
      year: 186,
      season: 'autumn',
      silver: 4250,
      grain: 2100,
      reserveTroops: 1950,
      merit: 880,
      orders: 12,
      maxOrders: 20,
      marketGrainPrice: 0.92,
      buildings: {
        'main-hall': 12,
        'training-ground': 10,
        barracks: 9,
        armory: 11,
        'strategy-hall': 8,
        market: 9,
      },
      generals: {
        'quan-binh': {
          id: 'quan-binh',
          level: 8,
          exp: 40,
          currentTroops: 564,
          equipment: { weapon: 'item-1' },
        },
        'chau-thuong': {
          id: 'chau-thuong',
          level: 8,
          exp: 20,
          currentTroops: 598,
          equipment: { armor: 'item-2' },
        },
        'gian-ung': {
          id: 'gian-ung',
          level: 8,
          exp: 10,
          currentTroops: 472,
          equipment: {},
        },
      },
      unlockedGeneralIds: ['quan-binh', 'chau-thuong', 'gian-ung', 'bui-nguyen-thieu'],
      inventory: [
        { instanceId: 'item-1', templateId: 'thiet-kiem', level: 5 },
        { instanceId: 'item-2', templateId: 'bo-giap', level: 4 },
      ],
      nextItemSeq: 4,
      activeFormationId: 'ngu-lan',
      formationLevels: { 'ngu-lan': 3 },
      formationAssignments: {
        'ngu-lan': { 3: 'quan-binh', 0: 'chau-thuong', 7: 'gian-ung' },
      },
      techLevels: { 'vat-cong': 4 },
      clearedStageIds: ['kd-1', 'kd-2', 'kd-3', 'kd-4', 'kd-5'],
      activityLog: [],
    }

    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: {
        cookies: [],
        origins: [
          {
            origin: BASE_ORIGIN,
            localStorage: [
              {
                name: SAVE_STORAGE_KEY,
                value: JSON.stringify(legacyV1Save),
              },
            ],
          },
        ],
      },
    })

    try {
      const page = await context.newPage()
      const errors = trackRuntimeErrors(page)

      await page.goto('/')
      await assertCanvasHealthy(page)

      // Verify existing silver & Main Keep progress were preserved rather than wiped
      await expect(page.locator('.resource-strip')).toContainText('Cấp 12')
      await expect(page.locator('.resource-strip')).toContainText('4.250')
      await expect(page.locator('#dock-main-hall')).toContainText('Cấp 12')
      await expect(page.locator('#dock-tavern')).toContainText('Tửu Quán')
      await expect(page.locator('#dock-tavern')).toContainText('Cấp 3')

      // Open Tửu Quán, verify migrated defaults, and run live Hội Đàm
      await page.locator('#dock-tavern').waitFor({ state: 'visible' })
      await page.locator('#dock-tavern').click({ force: true })
      const dialog = page.locator('dialog[open]')
      await expect(dialog.locator('h2.dialog-title')).toHaveText('Tửu Quán — Cấp 3')
      await expect(dialog).toContainText('Bạc hiện có: 4.250 — Đã hội đàm 0 lượt')
      expect(await sumSoulProgressValues(dialog)).toBe(0)

      await dialog.locator('#tavern-talk-btn').click()
      await expect(dialog).toContainText('Bạc hiện có: 4.100 — Đã hội đàm 1 lượt')

      await expect
        .poll(async () => {
          const migrated = await readSavedGameState(page)
          if (!migrated) return null
          return {
            silver: migrated.silver,
            mainHall: migrated.buildings?.['main-hall'],
            tavern: migrated.buildings?.tavern,
            tavernTalkCount: migrated.tavernTalkCount,
            clearedCount: migrated.clearedStageIds?.length,
          }
        })
        .toMatchObject({
          silver: 4100,
          mainHall: 12,
          tavern: 3,
          tavernTalkCount: 1,
          clearedCount: 5,
        })

      const finalSaved = await readSavedGameState(page)
      const soulSum = Object.values(finalSaved?.heroSouls ?? {}).reduce((sum, v) => sum + v, 0)
      expect(soulSum).toBeGreaterThanOrEqual(1)
      expect(soulSum).toBeLessThanOrEqual(3)

      await dialog.locator('[data-dialog-close="true"]').click({ force: true })
      await expect(page.locator('dialog[open]')).toHaveCount(0)
      errors.assertZeroErrors()
    } finally {
      await context.close()
    }
  },
)
