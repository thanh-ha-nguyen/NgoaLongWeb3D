import { existsSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

type BuildingLodTier = 'low' | 'medium' | 'high'

interface BuildingGlbTelemetry {
  modelId: string
  status: 'loading' | 'ready' | 'fallback' | 'missing' | 'error'
  activeTier: BuildingLodTier | null
  loadedTiers: BuildingLodTier[]
  disposedCount: number
  visibleMeshes: number
  totalMeshes: number
  visibleTriangles: number
  totalTriangles: number
  season: 'spring' | 'summer' | 'autumn' | 'winter'
  graphics: 'high' | 'medium' | 'low'
  showSnow: boolean
  showCourtyard: boolean
  fallback: boolean
}

const SETTINGS_KEY = 'ngoalong-web3d-settings-v1'
const MAIN_HALL_CANVAS_POINT = [640, 226] as const

function hasLocalMainHallGlbs(): boolean {
  const dir = path.resolve('public', 'models', 'buildings', 'main-hall')
  return (
    existsSync(path.join(dir, 'main-hall.low.glb')) &&
    existsSync(path.join(dir, 'main-hall.medium.glb')) &&
    existsSync(path.join(dir, 'main-hall.high.glb'))
  )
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

function trackMainHallRequests(page: Page) {
  const statuses = new Map<string, number>()
  const requestedTiers: string[] = []

  page.on('request', (req) => {
    const pathname = new URL(req.url()).pathname
    const match = pathname.match(
      /^\/models\/buildings\/main-hall\/main-hall\.(low|medium|high)\.glb$/,
    )
    if (match?.[1] && !requestedTiers.includes(match[1])) {
      requestedTiers.push(match[1])
    }
  })
  page.on('response', (res) => {
    const pathname = new URL(res.url()).pathname
    if (
      pathname === '/models/buildings/manifest.json' ||
      pathname.startsWith('/models/buildings/main-hall/')
    ) {
      statuses.set(pathname, res.status())
    }
  })

  return { statuses, requestedTiers }
}

async function expectHealthyCanvas(page: Page) {
  const canvas = page.locator('canvas').first()
  await expect(canvas).toBeVisible()
  await expect
    .poll(async () => {
      const box = await canvas.boundingBox()
      return Boolean(box && box.width > 300 && box.height > 300)
    })
    .toBe(true)
}

async function readMainHallTelemetry(page: Page): Promise<BuildingGlbTelemetry | null> {
  return (await page.evaluate(
    "window.__NGOALONG_BUILDINGS__?.['main-hall'] ?? null",
  )) as BuildingGlbTelemetry | null
}

async function clickMainHallOnCanvas(page: Page, language: 'vi' | 'en') {
  const dialog = page.locator('dialog[open]')
  const title = dialog.locator('h2.dialog-title')
  const expectedTitle = language === 'vi' ? /^Thành Chính — Cấp \d+$/ : /^Main Keep — Lv\.\d+$/
  const otherLangMarker = language === 'vi' ? /Lv\.|Main Keep|·/ : /Cấp|Thành Chính|·/

  await page.locator('#reset-camera-btn').click()
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await page.mouse.click(MAIN_HALL_CANVAS_POINT[0], MAIN_HALL_CANVAS_POINT[1])
    }
    await expect(title).toHaveText(expectedTitle, { timeout: 1000 })
  }).toPass({ intervals: [300], timeout: 25_000 })

  await expect(title).not.toContainText(otherLangMarker)
  await dialog.locator('[data-dialog-close="true"]').click()
  await expect(dialog).toHaveCount(0)
}

async function seedSettings(
  page: Page,
  settings: { language: 'vi' | 'en'; graphics: BuildingLodTier },
) {
  const keyLiteral = JSON.stringify(SETTINGS_KEY)
  const valLiteral = JSON.stringify(JSON.stringify(settings))
  await page.addInitScript(`window.localStorage.setItem(${keyLiteral}, ${valLiteral});`)
}

test(
  'CBG-E2E-01: high LOD progressively streams low->high, toggles winter snow, hides courtyard, and renders monolingual vi',
  { tag: ['@citadel', '@3d-lod'] },
  async ({ page }) => {
    test.skip(
      !hasLocalMainHallGlbs(),
      'public/models/buildings/main-hall/*.glb files are git-ignored and pulled via pnpm pull:assets',
    )
    test.setTimeout(120_000)

    const errors = trackRuntimeErrors(page)
    const net = trackMainHallRequests(page)

    await page.goto('/')
    await expectHealthyCanvas(page)

    await expect
      .poll(async () => (await readMainHallTelemetry(page))?.activeTier, { timeout: 45_000 })
      .toBe('high')

    expect(net.statuses.get('/models/buildings/manifest.json')).toBe(200)
    expect(net.statuses.get('/models/buildings/main-hall/main-hall.low.glb')).toBe(200)
    expect(net.statuses.get('/models/buildings/main-hall/main-hall.high.glb')).toBe(200)
    expect(net.requestedTiers).toEqual(['low', 'high'])
    expect(net.requestedTiers).not.toContain('medium')

    const spring = await readMainHallTelemetry(page)
    expect(spring).not.toBeNull()
    expect(spring?.status).toBe('ready')
    expect(spring?.fallback).toBe(false)
    expect(spring?.loadedTiers).toEqual(['low', 'high'])
    expect(spring?.disposedCount).toBeGreaterThanOrEqual(1)
    expect(spring?.showCourtyard).toBe(false)
    expect(spring?.showSnow).toBe(false)
    expect(spring?.season).toBe('spring')
    expect(spring?.visibleTriangles).toBeGreaterThan(0)

    // Monolingual Vietnamese dock & direct 3D click
    const dockBtn = page.locator('#dock-main-hall')
    await expect(dockBtn).toContainText('Thành Chính')
    await expect(dockBtn).toContainText(/Cấp \d+/)
    await expect(dockBtn).not.toContainText(/Main Keep|Lv\.|·/)
    await clickMainHallOnCanvas(page, 'vi')

    // Spring -> Summer -> Autumn (snow stays off)
    const advanceSeason = async () => {
      await page.locator('#advance-season-btn').click()
    }
    const seasonChip = page.locator('.season-chip')
    await advanceSeason()
    await expect(seasonChip).toContainText('Hạ')
    await expect.poll(async () => (await readMainHallTelemetry(page))?.season).toBe('summer')
    expect((await readMainHallTelemetry(page))?.showSnow).toBe(false)

    await advanceSeason()
    await expect(seasonChip).toContainText('Thu')
    await expect.poll(async () => (await readMainHallTelemetry(page))?.season).toBe('autumn')
    expect((await readMainHallTelemetry(page))?.showSnow).toBe(false)

    // Autumn -> Winter (SnowCore auto-enables)
    await advanceSeason()
    await expect(seasonChip).toContainText('Đông')
    await expect
      .poll(async () => {
        const t = await readMainHallTelemetry(page)
        return t?.season === 'winter' && t.showSnow === true
      })
      .toBe(true)

    const winter = await readMainHallTelemetry(page)
    expect(winter?.visibleMeshes).toBeGreaterThan(spring?.visibleMeshes ?? 0)
    expect(winter?.visibleTriangles).toBeGreaterThan(spring?.visibleTriangles ?? 0)
    expect(winter?.showCourtyard).toBe(false)

    // Winter -> Spring Year 185 (snow turns back off)
    await advanceSeason()
    await expect(seasonChip).toContainText('Năm 185')
    await expect(seasonChip).toContainText('Xuân')
    await expect.poll(async () => (await readMainHallTelemetry(page))?.showSnow).toBe(false)
    expect((await readMainHallTelemetry(page))?.visibleTriangles).toBe(spring?.visibleTriangles)

    errors.assertZeroErrors()
  },
)

test(
  'CBG-E2E-02: low LOD cold boot halts cleanly at main-hall.low.glb without requesting medium or high',
  { tag: ['@citadel', '@3d-lod'] },
  async ({ page }) => {
    test.skip(
      !hasLocalMainHallGlbs(),
      'public/models/buildings/main-hall/*.glb files are git-ignored and pulled via pnpm pull:assets',
    )
    test.setTimeout(90_000)

    const errors = trackRuntimeErrors(page)
    const net = trackMainHallRequests(page)
    await seedSettings(page, { language: 'vi', graphics: 'low' })

    await page.goto('/')
    await expectHealthyCanvas(page)

    await expect
      .poll(async () => (await readMainHallTelemetry(page))?.status, { timeout: 45_000 })
      .toBe('ready')

    // Allow any accidental background streaming attempts to fire before asserting halt
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, 1200)
        }),
    )

    expect(net.statuses.get('/models/buildings/main-hall/main-hall.low.glb')).toBe(200)
    expect(net.requestedTiers).toEqual(['low'])

    const low = await readMainHallTelemetry(page)
    expect(low?.activeTier).toBe('low')
    expect(low?.loadedTiers).toEqual(['low'])
    expect(low?.fallback).toBe(false)
    expect(low?.showCourtyard).toBe(false)
    expect(low?.visibleTriangles).toBeGreaterThan(0)
    expect(low?.visibleTriangles).toBeLessThan(10_000)

    await clickMainHallOnCanvas(page, 'vi')
    errors.assertZeroErrors()
  },
)

test(
  'CBG-E2E-03: medium LOD streams low->medium in English, toggles winter snow, and hot-swaps high->low with disposal',
  { tag: ['@citadel', '@3d-lod'] },
  async ({ page }) => {
    test.skip(
      !hasLocalMainHallGlbs(),
      'public/models/buildings/main-hall/*.glb files are git-ignored and pulled via pnpm pull:assets',
    )
    test.setTimeout(120_000)

    const errors = trackRuntimeErrors(page)
    const net = trackMainHallRequests(page)
    await seedSettings(page, { language: 'en', graphics: 'medium' })

    await page.goto('/')
    await expectHealthyCanvas(page)

    await expect
      .poll(async () => (await readMainHallTelemetry(page))?.activeTier, { timeout: 45_000 })
      .toBe('medium')

    expect(net.statuses.get('/models/buildings/main-hall/main-hall.low.glb')).toBe(200)
    expect(net.statuses.get('/models/buildings/main-hall/main-hall.medium.glb')).toBe(200)
    expect(net.requestedTiers).toEqual(['low', 'medium'])
    expect(net.requestedTiers).not.toContain('high')

    const medSpring = await readMainHallTelemetry(page)
    expect(medSpring?.status).toBe('ready')
    expect(medSpring?.fallback).toBe(false)
    expect(medSpring?.loadedTiers).toEqual(['low', 'medium'])
    expect(medSpring?.disposedCount).toBeGreaterThanOrEqual(1)
    expect(medSpring?.showCourtyard).toBe(false)
    expect(medSpring?.showSnow).toBe(false)
    const medSpringTris = medSpring?.visibleTriangles ?? 0
    const initialDisposed = medSpring?.disposedCount ?? 0

    // Strictly monolingual English dock & 3D click
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    const dockBtn = page.locator('#dock-main-hall')
    await expect(dockBtn).toContainText('Main Keep')
    await expect(dockBtn).toContainText(/Lv\.\d+/)
    await expect(dockBtn).not.toContainText(/Thành Chính|Cấp|·/)
    await clickMainHallOnCanvas(page, 'en')

    // Advance to Winter and verify snow sub-mesh increases visible triangles in Medium LOD
    const advanceSeason = async () => {
      await page.locator('#advance-season-btn').click()
    }
    await advanceSeason()
    await advanceSeason()
    await advanceSeason()
    await expect(page.locator('.season-chip')).toContainText('Winter')
    await expect.poll(async () => (await readMainHallTelemetry(page))?.showSnow).toBe(true)
    const medWinterTris = (await readMainHallTelemetry(page))?.visibleTriangles ?? 0
    expect(medWinterTris).toBeGreaterThan(medSpringTris)

    // Hot-swap Medium -> High -> Low in Settings and confirm triangle scaling & GPU disposal count growth
    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-graphics-high').click()
    await expect
      .poll(async () => (await readMainHallTelemetry(page))?.activeTier, { timeout: 45_000 })
      .toBe('high')
    const highWinter = await readMainHallTelemetry(page)
    expect(highWinter?.visibleTriangles ?? 0).toBeGreaterThan(medWinterTris)
    expect(highWinter?.disposedCount ?? 0).toBeGreaterThan(initialDisposed)
    const highDisposed = highWinter?.disposedCount ?? 0

    await page.locator('#settings-graphics-low').click()
    await expect
      .poll(async () => (await readMainHallTelemetry(page))?.activeTier, { timeout: 30_000 })
      .toBe('low')
    const lowWinter = await readMainHallTelemetry(page)
    expect(lowWinter?.visibleTriangles ?? 0).toBeGreaterThan(0)
    expect(lowWinter?.visibleTriangles ?? 0).toBeLessThan(medWinterTris)
    expect(lowWinter?.disposedCount ?? 0).toBeGreaterThan(highDisposed)

    await page.locator('#settings-close-btn').click()
    await expect(page.locator('#settings-close-btn')).not.toBeVisible()
    errors.assertZeroErrors()
  },
)

test(
  'CBG-E2E-04: headless-test-only procedural fallback activates cleanly when building GLB manifest is empty',
  { tag: ['@citadel', '@3d-lod'] },
  async ({ page }) => {
    test.setTimeout(90_000)

    const errors = trackRuntimeErrors(page)
    await page.route('**/models/buildings/manifest.json', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json; charset=utf-8',
        body: '[]',
      })
    })

    await page.goto('/')
    await expectHealthyCanvas(page)

    await expect
      .poll(async () => (await readMainHallTelemetry(page))?.status, { timeout: 30_000 })
      .toBe('fallback')

    const fallbackTelemetry = await readMainHallTelemetry(page)
    expect(fallbackTelemetry?.fallback).toBe(true)
    expect(fallbackTelemetry?.activeTier).toBeNull()
    expect(fallbackTelemetry?.loadedTiers).toEqual([])

    await clickMainHallOnCanvas(page, 'vi')
    errors.assertZeroErrors()
  },
)
