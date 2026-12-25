import { existsSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

type BuildingLodTier = 'low' | 'medium' | 'high'
type EnvironmentKitId =
  | 'wall-kit-4sided'
  | 'upper-terrace'
  | 'ceremonial-spine'
  | 'courtyard-landmarks'
  | 'cliffs-and-karst'
  | 'seasonal-trees-kit'

interface EnvironmentKitTelemetry {
  kitId: EnvironmentKitId
  status: 'loading' | 'ready' | 'fallback' | 'missing' | 'error'
  activeTier: BuildingLodTier | null
  loadedTiers: BuildingLodTier[]
  disposedCount: number
  visibleMeshes: number
  totalMeshes: number
  visibleTriangles: number
  totalTriangles: number
  season: 'spring' | 'summer' | 'autumn' | 'winter'
  graphics: BuildingLodTier
  showSnow: boolean
  fallback: boolean
}

const ENV_KIT_IDS: readonly EnvironmentKitId[] = [
  'wall-kit-4sided',
  'upper-terrace',
  'ceremonial-spine',
  'courtyard-landmarks',
  'cliffs-and-karst',
  'seasonal-trees-kit',
]

const SETTINGS_KEY = 'ngoalong-web3d-settings-v1'

function hasAllLocalEnvGlbs(): boolean {
  const baseDir = path.resolve('public', 'models', 'environment')
  return ENV_KIT_IDS.every(
    (kit) =>
      existsSync(path.join(baseDir, kit, `${kit}.low.glb`)) &&
      existsSync(path.join(baseDir, kit, `${kit}.medium.glb`)) &&
      existsSync(path.join(baseDir, kit, `${kit}.high.glb`)),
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

function trackEnvRequests(page: Page) {
  const statuses = new Map<string, number>()
  const requestedByKit = new Map<string, string[]>()

  page.on('request', (req) => {
    const pathname = new URL(req.url()).pathname
    const match = pathname.match(
      /^\/models\/environment\/([a-z0-9-]+)\/\1\.(low|medium|high)\.glb$/,
    )
    if (match?.[1] && match[2]) {
      const list = requestedByKit.get(match[1]) ?? []
      if (!list.includes(match[2])) list.push(match[2])
      requestedByKit.set(match[1], list)
    }
  })
  page.on('response', (res) => {
    const pathname = new URL(res.url()).pathname
    if (
      pathname === '/models/environment/manifest.json' ||
      pathname.startsWith('/models/environment/')
    ) {
      statuses.set(pathname, res.status())
    }
  })

  return { statuses, requestedByKit }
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

async function readEnvTelemetry(
  page: Page,
): Promise<Partial<Record<EnvironmentKitId, EnvironmentKitTelemetry>>> {
  return (await page.evaluate('window.__NGOALONG_ENV__ ?? {}')) as Partial<
    Record<EnvironmentKitId, EnvironmentKitTelemetry>
  >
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
  'ENV-E2E-01: high LOD streams low->high across all 6 environment kits, toggles winter snow, handles 360 orbit reset, and renders monolingual vi',
  { tag: ['@citadel', '@3d-lod'] },
  async ({ page }) => {
    test.skip(
      !hasAllLocalEnvGlbs(),
      'public/models/environment/**/*.glb files are git-ignored and pulled via pnpm pull:assets',
    )
    test.setTimeout(240_000)

    const errors = trackRuntimeErrors(page)
    const net = trackEnvRequests(page)

    await page.goto('/')
    await expectHealthyCanvas(page)

    await expect
      .poll(
        async () => {
          const map = await readEnvTelemetry(page)
          return ENV_KIT_IDS.every((id) => map[id]?.activeTier === 'high')
        },
        { timeout: 90_000 },
      )
      .toBe(true)

    expect(net.statuses.get('/models/environment/manifest.json')).toBe(200)
    const springMap = await readEnvTelemetry(page)
    for (const kitId of ENV_KIT_IDS) {
      expect(net.statuses.get(`/models/environment/${kitId}/${kitId}.low.glb`)).toBe(200)
      expect(net.statuses.get(`/models/environment/${kitId}/${kitId}.high.glb`)).toBe(200)
      expect(net.requestedByKit.get(kitId)).toEqual(['low', 'high'])
      expect(springMap[kitId]?.status).toBe('ready')
      expect(springMap[kitId]?.fallback).toBe(false)
      expect(springMap[kitId]?.loadedTiers).toEqual(['low', 'high'])
      expect(springMap[kitId]?.disposedCount).toBeGreaterThanOrEqual(1)
      expect(springMap[kitId]?.showSnow).toBe(false)
      expect(springMap[kitId]?.visibleTriangles).toBeGreaterThan(0)
    }

    // Strictly monolingual Vietnamese HUD
    const dockMain = page.locator('#dock-main-hall')
    await expect(dockMain).toContainText('Thành Chính')
    await expect(dockMain).not.toContainText(/Main Keep|Lv\.|·/)

    // Spring -> Summer -> Autumn (snow stays off)
    const advanceBtn = page.locator('#advance-season-btn')
    const seasonChip = page.locator('.season-chip')
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Hạ')
    await expect
      .poll(async () => (await readEnvTelemetry(page))['wall-kit-4sided']?.season)
      .toBe('summer')
    expect((await readEnvTelemetry(page))['wall-kit-4sided']?.showSnow).toBe(false)

    await advanceBtn.click()
    await expect(seasonChip).toContainText('Thu')
    await expect
      .poll(async () => (await readEnvTelemetry(page))['wall-kit-4sided']?.season)
      .toBe('autumn')
    expect((await readEnvTelemetry(page))['wall-kit-4sided']?.showSnow).toBe(false)

    // Autumn -> Winter (snow sub-meshes enable cleanly)
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Đông')
    await expect
      .poll(async () => {
        const map = await readEnvTelemetry(page)
        return ENV_KIT_IDS.every((id) => map[id]?.season === 'winter' && map[id]?.showSnow === true)
      })
      .toBe(true)

    const winterMap = await readEnvTelemetry(page)
    const snowIncreasedCount = ENV_KIT_IDS.filter(
      (id) => (winterMap[id]?.visibleTriangles ?? 0) > (springMap[id]?.visibleTriangles ?? 0),
    ).length
    expect(snowIncreasedCount).toBeGreaterThanOrEqual(4)

    // Winter -> Spring Year 185 (snow turns off cleanly)
    await advanceBtn.click()
    await expect(seasonChip).toContainText('Năm 185')
    await expect(seasonChip).toContainText('Xuân')
    await expect
      .poll(async () => {
        const map = await readEnvTelemetry(page)
        return ENV_KIT_IDS.every((id) => map[id]?.showSnow === false)
      })
      .toBe(true)

    // 360 orbit drag + reset camera stays healthy
    await page.mouse.move(240, 220)
    await page.mouse.down()
    await page.mouse.move(320, 250, { steps: 10 })
    await page.mouse.up()
    await page.evaluate(
      'new Promise((resolve) => { let frames = 0; const tick = () => (++frames >= 4 ? resolve() : requestAnimationFrame(tick)); requestAnimationFrame(tick); })',
    )
    await page.locator('#reset-camera-btn').click()
    await expectHealthyCanvas(page)

    errors.assertZeroErrors()
  },
)

test(
  'ENV-E2E-02: low LOD cold boot halts cleanly at low.glb for all 6 environment kits without requesting medium or high',
  { tag: ['@citadel', '@3d-lod'] },
  async ({ page }) => {
    test.skip(
      !hasAllLocalEnvGlbs(),
      'public/models/environment/**/*.glb files are git-ignored and pulled via pnpm pull:assets',
    )
    test.setTimeout(120_000)

    const errors = trackRuntimeErrors(page)
    const net = trackEnvRequests(page)
    await seedSettings(page, { language: 'vi', graphics: 'low' })

    await page.goto('/')
    await expectHealthyCanvas(page)

    await expect
      .poll(
        async () => {
          const map = await readEnvTelemetry(page)
          return ENV_KIT_IDS.every((id) => map[id]?.status === 'ready')
        },
        { timeout: 60_000 },
      )
      .toBe(true)

    await page.evaluate(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, 1200)
        }),
    )

    const lowMap = await readEnvTelemetry(page)
    for (const kitId of ENV_KIT_IDS) {
      expect(net.statuses.get(`/models/environment/${kitId}/${kitId}.low.glb`)).toBe(200)
      expect(net.requestedByKit.get(kitId)).toEqual(['low'])
      expect(lowMap[kitId]?.activeTier).toBe('low')
      expect(lowMap[kitId]?.loadedTiers).toEqual(['low'])
      expect(lowMap[kitId]?.fallback).toBe(false)
      expect(lowMap[kitId]?.visibleTriangles).toBeGreaterThan(0)
    }

    errors.assertZeroErrors()
  },
)

test(
  'ENV-E2E-03: medium LOD streams low->medium in English, toggles winter snow, and hot-swaps high->low with disposal',
  { tag: ['@citadel', '@3d-lod'] },
  async ({ page }) => {
    test.skip(
      !hasAllLocalEnvGlbs(),
      'public/models/environment/**/*.glb files are git-ignored and pulled via pnpm pull:assets',
    )
    test.setTimeout(180_000)

    const errors = trackRuntimeErrors(page)
    const net = trackEnvRequests(page)
    await seedSettings(page, { language: 'en', graphics: 'medium' })

    await page.goto('/')
    await expectHealthyCanvas(page)

    await expect
      .poll(
        async () => {
          const map = await readEnvTelemetry(page)
          return ENV_KIT_IDS.every((id) => map[id]?.activeTier === 'medium')
        },
        { timeout: 90_000 },
      )
      .toBe(true)

    for (const kitId of ENV_KIT_IDS) {
      expect(net.statuses.get(`/models/environment/${kitId}/${kitId}.low.glb`)).toBe(200)
      expect(net.statuses.get(`/models/environment/${kitId}/${kitId}.medium.glb`)).toBe(200)
      expect(net.requestedByKit.get(kitId)).toEqual(['low', 'medium'])
    }

    // Strictly monolingual English HUD
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('.season-chip')).toContainText('Spring')
    await expect(page.locator('.season-chip')).not.toContainText('Xuân')
    await expect(page.locator('#dock-main-hall')).toContainText('Main Keep')
    await expect(page.locator('#dock-main-hall')).not.toContainText(/Thành Chính|Cấp|·/)

    const medSpringWall = (await readEnvTelemetry(page))['wall-kit-4sided']
    const medSpringTris = medSpringWall?.visibleTriangles ?? 0
    const initialDisposed = medSpringWall?.disposedCount ?? 0
    expect(initialDisposed).toBeGreaterThanOrEqual(1)

    // Advance to Winter
    const advanceBtn = page.locator('#advance-season-btn')
    await advanceBtn.click()
    await advanceBtn.click()
    await advanceBtn.click()
    await expect(page.locator('.season-chip')).toContainText('Winter')
    await expect
      .poll(async () => (await readEnvTelemetry(page))['wall-kit-4sided']?.showSnow)
      .toBe(true)
    const medWinterTris = (await readEnvTelemetry(page))['wall-kit-4sided']?.visibleTriangles ?? 0
    expect(medWinterTris).toBeGreaterThan(medSpringTris)

    // Dynamic hot-swap Medium -> High -> Low
    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-graphics-high').click()
    await expect
      .poll(async () => (await readEnvTelemetry(page))['wall-kit-4sided']?.activeTier, {
        timeout: 60_000,
      })
      .toBe('high')
    const highWinterWall = (await readEnvTelemetry(page))['wall-kit-4sided']
    expect(highWinterWall?.visibleTriangles ?? 0).toBeGreaterThan(medWinterTris)
    expect(highWinterWall?.disposedCount ?? 0).toBeGreaterThan(initialDisposed)
    const highDisposed = highWinterWall?.disposedCount ?? 0

    await page.locator('#settings-graphics-low').click()
    await expect
      .poll(async () => (await readEnvTelemetry(page))['wall-kit-4sided']?.activeTier, {
        timeout: 45_000,
      })
      .toBe('low')
    const lowWinterWall = (await readEnvTelemetry(page))['wall-kit-4sided']
    expect(lowWinterWall?.visibleTriangles ?? 0).toBeGreaterThan(0)
    expect(lowWinterWall?.visibleTriangles ?? 0).toBeLessThan(medWinterTris)
    expect(lowWinterWall?.disposedCount ?? 0).toBeGreaterThan(highDisposed)

    await page.locator('#settings-close-btn').click()
    await expect(page.locator('#settings-close-btn')).not.toBeVisible()
    errors.assertZeroErrors()
  },
)

test(
  'ENV-E2E-04: headless-test-only procedural fallback activates cleanly when environment manifest is empty',
  { tag: ['@citadel', '@3d-lod'] },
  async ({ page }) => {
    test.setTimeout(90_000)

    const errors = trackRuntimeErrors(page)
    await page.route('**/models/environment/manifest.json', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json; charset=utf-8',
        body: '[]',
      })
    })

    await page.goto('/')
    await expectHealthyCanvas(page)

    await expect
      .poll(
        async () => {
          const map = await readEnvTelemetry(page)
          return ENV_KIT_IDS.every((id) => map[id]?.status === 'fallback')
        },
        { timeout: 30_000 },
      )
      .toBe(true)

    const fallbackMap = await readEnvTelemetry(page)
    for (const kitId of ENV_KIT_IDS) {
      expect(fallbackMap[kitId]?.fallback).toBe(true)
      expect(fallbackMap[kitId]?.activeTier).toBeNull()
      expect(fallbackMap[kitId]?.loadedTiers).toEqual([])
    }

    errors.assertZeroErrors()
  },
)
