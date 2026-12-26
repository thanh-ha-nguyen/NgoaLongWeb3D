import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const SPEC_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(SPEC_DIR, '..', '..')
const DIST_DIR = path.join(ROOT_DIR, 'dist')
const DIST_ASSETS_DIR = path.join(DIST_DIR, 'assets')
const MAX_CHUNK_BYTES = 500 * 1024

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
}

function ensureBuiltDist(): void {
  if (existsSync(path.join(DIST_DIR, 'index.html')) && existsSync(DIST_ASSETS_DIR)) {
    return
  }
  execFileSync('pnpm', ['build'], { cwd: ROOT_DIR, stdio: 'inherit' })
}

function resolveDistFilePath(rawUrl: string): string | null {
  const pathname = decodeURIComponent(new URL(rawUrl, 'http://127.0.0.1').pathname)
  const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '')
  const candidate = path.resolve(DIST_DIR, relPath)
  const relative = path.relative(DIST_DIR, candidate)
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return null
  }
  if (!existsSync(candidate) || !statSync(candidate).isFile()) {
    return null
  }
  return candidate
}

async function withDistServer<T>(run: (baseUrl: string) => Promise<T>): Promise<T> {
  const server: Server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const filePath = resolveDistFilePath(req.url ?? '/')
    if (!filePath) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not Found')
      return
    }
    const ext = path.extname(filePath).toLowerCase()
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream'
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    })
    res.end(readFileSync(filePath))
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve())
  })

  const address = server.address()
  if (!address || typeof address === 'string') {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    throw new Error('Failed to bind ephemeral HTTP server for dist/')
  }
  const baseUrl = `http://127.0.0.1:${address.port}`

  try {
    return await run(baseUrl)
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => {
        if (err) reject(err)
        else resolve()
      })
    })
  }
}

function trackPageHealth(page: Page, baseUrl: string) {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const failedRequests: string[] = []
  const errorResponses: string[] = []
  const localAssetStatuses = new Map<string, number>()

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text())
    }
  })
  page.on('pageerror', (err) => {
    pageErrors.push(err.message)
  })
  page.on('requestfailed', (req) => {
    const errorText = req.failure()?.errorText ?? 'unknown'
    // Intentional page.reload() mid-stream aborts in-flight GLB/blob texture requests in Chromium
    if (errorText === 'net::ERR_ABORTED') return
    failedRequests.push(`${req.method()} ${req.url()} (${errorText})`)
  })
  page.on('response', (res) => {
    const status = res.status()
    const url = res.url()
    if (status >= 400) {
      errorResponses.push(`${status} ${url}`)
    }
    if (url.startsWith(baseUrl)) {
      const pathname = new URL(url).pathname
      localAssetStatuses.set(pathname, status)
    }
  })

  return {
    hasRequestedChunk(prefix: string): boolean {
      for (const pathname of localAssetStatuses.keys()) {
        if (pathname.startsWith(`/assets/${prefix}`) && pathname.endsWith('.js')) {
          return true
        }
      }
      return false
    },
    getChunkStatus(prefix: string): number | undefined {
      for (const [pathname, status] of localAssetStatuses.entries()) {
        if (pathname.startsWith(`/assets/${prefix}`) && pathname.endsWith('.js')) {
          return status
        }
      }
      return undefined
    },
    assertZeroErrors() {
      expect(consoleErrors, `Console errors detected: ${consoleErrors.join('; ')}`).toEqual([])
      expect(pageErrors, `Uncaught page errors detected: ${pageErrors.join('; ')}`).toEqual([])
      expect(failedRequests, `Failed requests detected: ${failedRequests.join('; ')}`).toEqual([])
      expect(
        errorResponses,
        `HTTP >= 400 responses detected: ${errorResponses.join('; ')}`,
      ).toEqual([])
    },
  }
}

async function assertCanvasHealthy(page: Page) {
  const canvas = page.locator('canvas').first()
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(
      async () => {
        const box = await canvas.boundingBox()
        return Boolean(box && box.width > 300 && box.height > 300)
      },
      { timeout: 30_000 },
    )
    .toBe(true)
}

async function skipBattleToReport(page: Page) {
  const reportOverlay = page.locator('.battle-report-overlay')
  const skipBtn = page.locator('#battle-skip-btn')
  const cutsceneOverlay = page.locator('.cutscene-root')

  await expect(reportOverlay.or(skipBtn)).toBeVisible({ timeout: 30_000 })

  const deadline = Date.now() + 60_000
  while (!(await reportOverlay.isVisible())) {
    if (await cutsceneOverlay.isVisible()) {
      await page.keyboard.press('Space')
      const dismissed = await cutsceneOverlay
        .waitFor({ state: 'hidden', timeout: 2_500 })
        .then(() => true)
        .catch(() => false)
      if (!dismissed && (await cutsceneOverlay.isVisible())) {
        await cutsceneOverlay.click({ timeout: 3_000 }).catch(() => undefined)
        await cutsceneOverlay.waitFor({ state: 'hidden', timeout: 2_500 }).catch(() => undefined)
      }
      if (await skipBtn.isVisible()) {
        await skipBtn.click({ timeout: 5_000 }).catch(() => undefined)
        await reportOverlay.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined)
      }
    } else if (await skipBtn.isVisible()) {
      await skipBtn.click({ timeout: 5_000 }).catch(() => undefined)
      await reportOverlay.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined)
    }
    if (Date.now() > deadline) {
      break
    }
    await page.waitForTimeout(150)
  }

  await expect(reportOverlay).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('#battle-return-citadel-btn')).toBeVisible()
}

async function readStoredSettings(
  page: Page,
): Promise<{ language?: string; graphics?: string } | null> {
  const storage = await page.context().storageState()
  const raw = storage.origins
    .flatMap((origin) => origin.localStorage)
    .find((entry) => entry.name === 'ngoalong-web3d-settings-v1')?.value
  if (!raw) return null
  return JSON.parse(raw) as { language?: string; graphics?: string }
}

test(
  'verifies production build chunk budgets (<500 kB) and on-demand lazy chunk network requests',
  { tag: ['@ui', '@3d-lod'] },
  async ({ page }) => {
    test.setTimeout(120_000)
    ensureBuiltDist()

    const assetFiles = readdirSync(DIST_ASSETS_DIR)
    const jsAssets = assetFiles.filter((file) => file.endsWith('.js'))
    expect(jsAssets.length).toBeGreaterThanOrEqual(12)

    for (const file of jsAssets) {
      const size = statSync(path.join(DIST_ASSETS_DIR, file)).size
      expect(size, `Chunk ${file} exceeded 500 kB raw budget (${size} bytes)`).toBeLessThan(
        MAX_CHUNK_BYTES,
      )
    }

    const expectedSplitPrefixes = [
      'index-',
      'react-vendor-',
      'three-core-',
      'three-render-',
      'three-gltf-',
      'r3f-ecosystem-',
      'GameViewport-',
      'CitadelScene-',
      'BattleArenaScene-',
      'CharacterShowcaseScene-',
      'CharacterShowcaseHUD-',
      'BattleHUD-',
      'SkillCutsceneOverlay-',
      'BuildingModal-',
      'CampaignModal-',
      'SettingsModal-',
    ]
    for (const prefix of expectedSplitPrefixes) {
      const matches = jsAssets.filter((file) => file.startsWith(prefix))
      expect(matches.length, `Missing expected split chunk matching ${prefix}*.js`).toBe(1)
    }

    const indexHtml = readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8')
    for (const deferredPrefix of [
      'three-core-',
      'three-render-',
      'three-gltf-',
      'r3f-ecosystem-',
      'BattleArenaScene-',
      'CharacterShowcaseScene-',
      'CharacterShowcaseHUD-',
      'BattleHUD-',
      'SkillCutsceneOverlay-',
      'BuildingModal-',
      'CampaignModal-',
      'SettingsModal-',
    ]) {
      expect(indexHtml).not.toContain(deferredPrefix)
    }

    await withDistServer(async (baseUrl) => {
      const health = trackPageHealth(page, baseUrl)

      await page.goto(baseUrl)
      await assertCanvasHealthy(page)
      await expect(page.locator('.brand-title')).toHaveText('Ngọa Long 3D')
      await expect(page.locator('#open-campaign-btn')).toContainText('Phó Bản')

      // Initial Citadel boot fetches entry, vendors, GameViewport, CitadelScene, and GLTF loader
      // (used by ProgressiveBuildingGlb; index.html still does not eagerly preload three-gltf-)
      for (const eagerPrefix of [
        'index-',
        'react-vendor-',
        'three-core-',
        'three-render-',
        'three-gltf-',
        'r3f-ecosystem-',
        'GameViewport-',
        'CitadelScene-',
      ]) {
        expect(health.getChunkStatus(eagerPrefix), `Expected ${eagerPrefix}*.js status 200`).toBe(
          200,
        )
      }

      for (const lazyPrefix of [
        'BattleArenaScene-',
        'CharacterShowcaseScene-',
        'CharacterShowcaseHUD-',
        'BattleHUD-',
        'SkillCutsceneOverlay-',
        'BuildingModal-',
        'CampaignModal-',
        'SettingsModal-',
      ]) {
        expect(
          health.hasRequestedChunk(lazyPrefix),
          `Deferred chunk ${lazyPrefix}*.js should not load on initial Citadel boot`,
        ).toBe(false)
      }

      // 1. Open SettingsModal on demand & switch LOD / locale and back
      await page.locator('#open-settings-btn').click()
      await expect(page.locator('#settings-close-btn')).toBeVisible()
      expect(health.getChunkStatus('SettingsModal-')).toBe(200)
      expect(health.hasRequestedChunk('BuildingModal-')).toBe(false)
      expect(health.hasRequestedChunk('CampaignModal-')).toBe(false)
      expect(health.hasRequestedChunk('BattleArenaScene-')).toBe(false)

      await page.locator('#settings-graphics-medium').click()
      await page.locator('#settings-language-en').click()
      await expect(page.locator('dialog[open] h2.dialog-title')).toHaveText('System Settings')
      await expect(page.getByTestId('settings-lod-badge')).toHaveText('3D LOD: 128px, 1+2 squad')

      await page.locator('#settings-language-vi').click()
      await page.locator('#settings-graphics-high').click()
      await expect(page.locator('dialog[open] h2.dialog-title')).toHaveText('Cài Đặt Hệ Thống')
      await expect(page.getByTestId('settings-lod-badge')).toHaveText(
        'Chi tiết 3D: 256px, 1+4 quân/ô',
      )
      await page.locator('#settings-close-btn').click()
      await expect(page.locator('#settings-close-btn')).not.toBeVisible()

      // 2. Open BuildingModal on demand
      await page.locator('#dock-main-hall').click()
      await expect(page.locator('dialog[open] h2.dialog-title')).toHaveText(
        /^Thành Chính — Cấp \d+$/,
      )
      await expect(page.locator('dialog[open]')).not.toContainText('Main Keep')
      expect(health.getChunkStatus('BuildingModal-')).toBe(200)
      expect(health.hasRequestedChunk('CampaignModal-')).toBe(false)
      expect(health.hasRequestedChunk('BattleArenaScene-')).toBe(false)
      await page.locator('dialog[open] [data-dialog-close="true"]').click()
      await expect(page.locator('dialog[open]')).toHaveCount(0)

      // 3. Open CampaignModal on demand
      await page.locator('#open-campaign-btn').click()
      await expect(page.locator('#attack-stage-kd-1')).toBeVisible()
      expect(health.getChunkStatus('CampaignModal-')).toBe(200)
      expect(health.hasRequestedChunk('BattleArenaScene-')).toBe(false)
      expect(health.hasRequestedChunk('BattleHUD-')).toBe(false)

      // 4. Launch Battle Arena -> BattleArenaScene, BattleHUD, and SkillCutsceneOverlay load on demand
      await page.locator('#attack-stage-kd-1').click()
      await expect(page.locator('.battle-vs-banner')).toBeVisible()
      await assertCanvasHealthy(page)
      expect(health.getChunkStatus('BattleArenaScene-')).toBe(200)
      expect(health.getChunkStatus('BattleHUD-')).toBe(200)
      expect(health.getChunkStatus('SkillCutsceneOverlay-')).toBe(200)

      await skipBattleToReport(page)
      await expect(page.locator('.battle-report-overlay')).toContainText('CHIẾN THẮNG!')
      await page.locator('#battle-return-citadel-btn').click()
      await expect(page.locator('#open-campaign-btn')).toBeVisible()
      await assertCanvasHealthy(page)

      health.assertZeroErrors()
    })
  },
)

function createGate(): { promise: Promise<void>; open: () => void } {
  let open = () => {}
  const promise = new Promise<void>((resolve) => {
    open = resolve
  })
  return { promise, open }
}

async function holdChunkRoute(page: Page, pattern: string) {
  const requested = createGate()
  const release = createGate()
  const continued = createGate()

  await page.route(
    pattern,
    async (route) => {
      requested.open()
      await release.promise
      await route.continue()
      continued.open()
    },
    { times: 1 },
  )

  return {
    waitForRequest: () => requested.promise,
    async releaseAndWait() {
      release.open()
      await continued.promise
    },
  }
}

test(
  'renders strictly monolingual SceneLoadingShell while lazy chunks are delayed in vi and en',
  { tag: ['@ui', '@3d-lod'] },
  async ({ browser, page }) => {
    test.setTimeout(180_000)
    ensureBuiltDist()

    await withDistServer(async (baseUrl) => {
      // Phase A: Vietnamese (default vi) delayed GameViewport and delayed BattleArenaScene
      const viHealth = trackPageHealth(page, baseUrl)
      const viewportHoldVi = await holdChunkRoute(page, '**/assets/GameViewport-*.js')

      await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
      await viewportHoldVi.waitForRequest()

      const loadingShellVi = page.locator('.scene-loading-shell[role="status"]')
      await expect(loadingShellVi).toBeVisible()
      await expect(loadingShellVi.locator('.ng-loading-spinner')).toBeVisible()
      await expect(loadingShellVi.locator('.scene-loading-text')).toHaveText(
        'Đang dựng Thành Chính 3D…',
      )
      await expect(loadingShellVi).not.toContainText(/Loading|Imperial|Citadel|Battle|Arena|·/)
      await expect(page.locator('canvas')).toHaveCount(0)
      await expect(page.locator('#open-campaign-btn')).toBeVisible()

      await viewportHoldVi.releaseAndWait()

      await expect(loadingShellVi).not.toBeVisible()
      await assertCanvasHealthy(page)

      // Now delay BattleArenaScene chunk during Citadel -> Battle transition
      const arenaHoldVi = await holdChunkRoute(page, '**/assets/BattleArenaScene-*.js')

      await page.locator('#open-campaign-btn').click()
      await page.locator('#attack-stage-kd-1').click()
      await arenaHoldVi.waitForRequest()
      await expect(page.locator('.battle-vs-banner')).toBeVisible()

      await arenaHoldVi.releaseAndWait()

      await assertCanvasHealthy(page)
      await skipBattleToReport(page)
      await page.locator('#battle-return-citadel-btn').click()
      await assertCanvasHealthy(page)
      viHealth.assertZeroErrors()

      // Phase B: English (en) delayed GameViewport covering both Citadel and Battle loading labels
      const enContext = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        storageState: {
          cookies: [],
          origins: [
            {
              origin: baseUrl,
              localStorage: [
                {
                  name: 'ngoalong-web3d-settings-v1',
                  value: JSON.stringify({
                    language: 'en',
                    graphics: 'medium',
                    cutsceneMode: 'all',
                    sfxEnabled: true,
                    ambienceEnabled: true,
                    masterVolume: 70,
                    muted: false,
                  }),
                },
              ],
            },
          ],
        },
      })
      try {
        const enPage = await enContext.newPage()
        const enHealth = trackPageHealth(enPage, baseUrl)

        const viewportHoldEn = await holdChunkRoute(enPage, '**/assets/GameViewport-*.js')

        await enPage.goto(baseUrl, { waitUntil: 'domcontentloaded' })
        await viewportHoldEn.waitForRequest()

        const loadingShellEn = enPage.locator('.scene-loading-shell[role="status"]')
        await expect(loadingShellEn).toBeVisible()
        await expect(loadingShellEn.locator('.scene-loading-text')).toHaveText(
          'Loading 3D Imperial Citadel…',
        )
        await expect(loadingShellEn).not.toContainText(/Đang|Thành Chính|Chiến Trường|·/)
        await expect(enPage.locator('canvas')).toHaveCount(0)

        // Launch battle while GameViewport is still suspended to verify English battle loading label
        await enPage.locator('#open-campaign-btn').click()
        await expect(enPage.locator('#attack-stage-kd-1')).toBeVisible()
        await enPage.locator('#attack-stage-kd-1').click()

        await expect(loadingShellEn.locator('.scene-loading-text')).toHaveText(
          'Preparing 3D Battle Arena…',
        )
        await expect(loadingShellEn).not.toContainText(/Đang|Thành Chính|Chiến Trường|·/)

        await viewportHoldEn.releaseAndWait()

        await expect(loadingShellEn).not.toBeVisible()
        await expect(enPage.locator('.battle-vs-banner')).toContainText('Allied Forces')
        await assertCanvasHealthy(enPage)

        await skipBattleToReport(enPage)
        await expect(enPage.locator('.battle-report-overlay')).toContainText('VICTORY!')
        await enPage.locator('#battle-return-citadel-btn').click()
        await expect(enPage.locator('.resource-strip')).toContainText('Keep')
        await assertCanvasHealthy(enPage)
        await expect.poll(() => enHealth.getChunkStatus('CitadelScene-')).toBe(200)

        enHealth.assertZeroErrors()
      } finally {
        await enContext.close()
      }
    })
  },
)

test(
  'preserves WebGL canvas health, LOD presets, and monolingual UI across multi-LOD Citadel <-> Battle round trips',
  { tag: ['@ui', '@3d-lod'] },
  async ({ page }) => {
    test.setTimeout(180_000)
    ensureBuiltDist()

    await withDistServer(async (baseUrl) => {
      const health = trackPageHealth(page, baseUrl)

      await page.goto(baseUrl)
      await assertCanvasHealthy(page)

      // 1. High LOD (Cao) in Vietnamese
      await page.locator('#open-settings-btn').click()
      await expect(page.locator('#settings-graphics-high')).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('#settings-graphics-high')).toHaveText('Cao')
      await expect(page.getByTestId('settings-lod-badge')).toHaveText(
        'Chi tiết 3D: 256px, 1+4 quân/ô',
      )
      await page.locator('#settings-close-btn').click()

      await page.locator('#dock-main-hall').click()
      await expect(page.locator('dialog[open] h2.dialog-title')).toHaveText(
        /^Thành Chính — Cấp \d+$/,
      )
      await page.locator('dialog[open] [data-dialog-close="true"]').click()

      await page.locator('#open-campaign-btn').click()
      await page.locator('#attack-stage-kd-1').click()
      await expect(page.locator('.battle-vs-banner')).toContainText('Quân Ta')
      await assertCanvasHealthy(page)
      await skipBattleToReport(page)
      await page.locator('#battle-return-citadel-btn').click()
      await assertCanvasHealthy(page)

      // 2. Medium LOD (Trung Bình) in English
      await page.locator('#open-settings-btn').click()
      await page.locator('#settings-language-en').click()
      await page.locator('#settings-graphics-medium').click()
      await expect(page.locator('#settings-graphics-medium')).toHaveText('Medium')
      await expect(page.getByTestId('settings-lod-badge')).toHaveText('3D LOD: 128px, 1+2 squad')
      await page.locator('#settings-close-btn').click()

      await page.locator('#dock-main-hall').click()
      await expect(page.locator('dialog[open] h2.dialog-title')).toHaveText(/^Main Keep — Lv\.\d+$/)
      await expect(page.locator('dialog[open]')).not.toContainText('Thành Chính')
      await page.locator('dialog[open] [data-dialog-close="true"]').click()

      await page.locator('#open-campaign-btn').click()
      await page.locator('#attack-stage-kd-1').click()
      await expect(page.locator('.battle-vs-banner')).toContainText('Allied Forces')
      await expect(page.locator('.battle-vs-banner')).not.toContainText('Quân Ta')
      await assertCanvasHealthy(page)
      await skipBattleToReport(page)
      await expect(page.locator('.battle-report-overlay')).toContainText('VICTORY!')
      await page.locator('#battle-return-citadel-btn').click()
      await assertCanvasHealthy(page)

      // 3. Low LOD (Thấp) in Vietnamese & re-enter Battle Arena
      await page.locator('#open-settings-btn').click()
      await page.locator('#settings-language-vi').click()
      await page.locator('#settings-graphics-low').click()
      await expect(page.locator('#settings-graphics-low')).toHaveText('Thấp')
      await expect(page.getByTestId('settings-lod-badge')).toHaveText(
        'Chi tiết 3D: Tối giản, 1+1 quân/ô',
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

      // 4. Verify localStorage persistence across reload
      await expect
        .poll(async () => readStoredSettings(page))
        .toMatchObject({ language: 'vi', graphics: 'low' })

      await page.reload()
      await assertCanvasHealthy(page)
      await expect(page.locator('#open-campaign-btn')).toContainText('Phó Bản')
      await expect(page.locator('#open-campaign-btn')).not.toContainText('Campaign')

      await page.locator('#open-settings-btn').click()
      await expect(page.locator('#settings-language-vi')).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('#settings-graphics-low')).toHaveAttribute('aria-pressed', 'true')
      await expect(page.getByTestId('settings-lod-badge')).toHaveText(
        'Chi tiết 3D: Tối giản, 1+1 quân/ô',
      )
      await page.locator('#settings-close-btn').click()

      health.assertZeroErrors()
    })
  },
)
