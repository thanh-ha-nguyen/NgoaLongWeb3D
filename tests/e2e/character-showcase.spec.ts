import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

interface ManifestModelEntry {
  id: string
  glbPath: string
  nameVi?: string
  nameEn?: string
}

interface ResolvedShowcaseModel {
  id: string
  glbPath: string
  nameVi: string
  nameEn: string
}

function formatSlugLabel(id: string): string {
  return (
    id
      .split('/')
      .pop()
      ?.split(/[-_]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ') || id
  )
}

function readFirstShowcaseModel(): ResolvedShowcaseModel | null {
  const manifestPath = path.resolve('public/models/manifest.json')
  if (!existsSync(manifestPath)) return null
  const entries = JSON.parse(readFileSync(manifestPath, 'utf8')) as ManifestModelEntry[]
  const first = entries[0]
  if (!first) return null
  const glbFile = path.resolve('public', first.glbPath.replace(/^\/+/, ''))
  if (!existsSync(glbFile)) return null
  const fallback = formatSlugLabel(first.id)
  return {
    id: first.id,
    glbPath: first.glbPath,
    nameVi: first.nameVi?.trim() || fallback,
    nameEn: first.nameEn?.trim() || fallback,
  }
}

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

function parseShowcaseDetailCount(text: string): number {
  const triMatch = text.match(/([\d.,]+)\s*(?:tam giác|tris)/i)
  if (triMatch?.[1]) {
    const normalized = triMatch[1].replace(/[.,]/g, '')
    const parsed = Number.parseInt(normalized, 10)
    if (Number.isFinite(parsed)) return parsed
  }
  const meshMatch = text.match(/(\d+)\s*\/\s*(\d+)/)
  if (meshMatch?.[1]) return Number.parseInt(meshMatch[1], 10)
  return -1
}

test(
  'loads animated character GLB in Character Showcase, toggles clips/LOD, and runs Battle Demo cleanly',
  { tag: ['@3d-lod', '@combat'] },
  async ({ page }) => {
    test.setTimeout(150_000)
    const modelMeta = readFirstShowcaseModel()
    test.skip(
      !modelMeta,
      'public/models/manifest.json and GLB assets are git-ignored and pulled via pnpm pull:assets',
    )
    if (!modelMeta) return
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    let glbStatus: number | null = null

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => {
      pageErrors.push(err.message)
    })
    page.on('response', (res) => {
      if (new URL(res.url()).pathname === modelMeta.glbPath) {
        glbStatus = res.status()
      }
    })

    await page.goto('/')
    await expectHealthyCanvas(page)

    // Open Character Showcase from Citadel dock (Vietnamese default)
    await page.locator('#open-character-showcase-btn').click()
    await expect(page.locator('.showcase-top-bar')).toBeVisible()
    await expect(page.locator('.showcase-title')).toHaveText(modelMeta.nameVi)
    if (modelMeta.nameEn !== modelMeta.nameVi) {
      await expect(page.locator('.showcase-top-bar')).not.toContainText(modelMeta.nameEn)
    }
    await expectHealthyCanvas(page)

    // Verify GLB loaded via HTTP 200, dropdown populated from manifest, and stats populated
    await expect(page.locator('#showcase-model-select')).toHaveValue(modelMeta.id)
    await expect.poll(() => glbStatus).toBe(200)
    const statsLocator = page.getByTestId('showcase-mesh-stats')
    await expect(statsLocator).toContainText(/[1-9]\d* hoạt ảnh/)

    await expect
      .poll(async () => parseShowcaseDetailCount((await statsLocator.textContent()) ?? ''))
      .toBeGreaterThan(0)
    const highCount = parseShowcaseDetailCount((await statsLocator.textContent()) ?? '')
    expect(highCount).toBeGreaterThan(0)

    // Switch animation clips + playback controls
    await page.locator('#showcase-clip-attack').click()
    await expect(page.locator('#showcase-clip-attack')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#showcase-clip-skill').click()
    await expect(page.locator('#showcase-clip-skill')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#showcase-clip-hit').click()
    await expect(page.locator('#showcase-clip-hit')).toHaveAttribute('aria-pressed', 'true')

    await page.locator('#showcase-play-pause-btn').click()
    await expect(page.locator('#showcase-play-pause-btn')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#showcase-play-pause-btn').click()
    await expect(page.locator('#showcase-play-pause-btn')).toHaveAttribute('aria-pressed', 'false')

    await page.locator('#showcase-speed-btn').click()
    await expect(page.locator('#showcase-speed-btn')).toContainText('1.5×')

    // Switch LOD tiers and verify visible mesh/triangle counts scale strictly: high > medium > low > 0
    await page.locator('#showcase-lod-medium').click()
    await expect(page.locator('#showcase-lod-medium')).toHaveAttribute('aria-pressed', 'true')
    const mediumCount = parseShowcaseDetailCount((await statsLocator.textContent()) ?? '')
    expect(mediumCount).toBeGreaterThan(0)
    expect(mediumCount).toBeLessThan(highCount)

    await page.locator('#showcase-lod-low').click()
    await expect(page.locator('#showcase-lod-low')).toHaveAttribute('aria-pressed', 'true')
    const lowCount = parseShowcaseDetailCount((await statsLocator.textContent()) ?? '')
    expect(lowCount).toBeGreaterThan(0)
    expect(lowCount).toBeLessThan(mediumCount)

    // Restore High LOD and return to Citadel
    await page.locator('#showcase-lod-high').click()
    await page.locator('#showcase-close-btn').click()
    await expect(page.locator('#open-campaign-btn')).toBeVisible()

    // Switch to English and re-open Showcase via URL query parameter
    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-language-en').click()
    await page.locator('#settings-close-btn').click()

    await page.goto('/?view=character')
    await expect(page.locator('.showcase-top-bar')).toBeVisible()
    await expect(page.locator('.showcase-title')).toHaveText(modelMeta.nameEn)
    if (modelMeta.nameEn !== modelMeta.nameVi) {
      await expect(page.locator('.showcase-top-bar')).not.toContainText(modelMeta.nameVi)
    }
    await expect(statsLocator).toContainText(/[1-9]\d* clips/)

    // Launch Battle Demo directly from Character Showcase
    await page.locator('#showcase-battle-demo-btn').click()
    await expect(page.locator('.battle-vs-banner')).toBeVisible()
    await expectHealthyCanvas(page)

    // Skip to report (dismissing cut-scene if active) and return cleanly to Citadel
    const reportOverlay = page.locator('.battle-report-overlay')
    const skipBtn = page.locator('#battle-skip-btn')
    const cutsceneOverlay = page.locator('.cutscene-root')
    await expect(reportOverlay.or(skipBtn)).toBeVisible()
    if (!(await reportOverlay.isVisible())) {
      if (await cutsceneOverlay.isVisible()) {
        await page.keyboard.press('Space')
        await expect(cutsceneOverlay).not.toBeVisible()
      }
      if (!(await reportOverlay.isVisible()) && (await skipBtn.isVisible())) {
        await skipBtn.click({ timeout: 25_000 })
      }
    }
    await expect(reportOverlay).toBeVisible()
    await expect(reportOverlay).toContainText(modelMeta.nameEn)

    await page.locator('#battle-return-citadel-btn').click()
    await expect(page.locator('#open-campaign-btn')).toBeVisible()
    await expectHealthyCanvas(page)

    expect(consoleErrors, `Console errors detected: ${consoleErrors.join('; ')}`).toEqual([])
    expect(pageErrors, `Uncaught page errors detected: ${pageErrors.join('; ')}`).toEqual([])
  },
)

test(
  'character showcase localizes model name, omits f in frame controls, and keeps orbit + animation toggles when HUD is hidden',
  { tag: ['@3d-lod', '@combat'] },
  async ({ page }) => {
    const modelMeta = readFirstShowcaseModel()
    test.skip(
      !modelMeta,
      'public/models/manifest.json and GLB assets are git-ignored and pulled via pnpm pull:assets',
    )
    if (!modelMeta) return

    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => {
      pageErrors.push(err.message)
    })

    await page.goto('/?view=character')
    await expectHealthyCanvas(page)
    await expect(page.locator('.showcase-top-bar')).toBeVisible()

    // Vietnamese default model name
    await expect(page.locator('#showcase-model-select')).toHaveValue(modelMeta.id)
    await expect(page.locator('.showcase-title')).toHaveText(modelMeta.nameVi)
    if (modelMeta.nameEn !== modelMeta.nameVi) {
      await expect(page.locator('.showcase-top-bar')).not.toContainText(modelMeta.nameEn)
    }

    // Frame playback controls omit "f"
    await expect(page.locator('#showcase-prev-frame-btn')).toHaveText('◀ 1')
    await expect(page.locator('#showcase-next-frame-btn')).toHaveText('1 ▶')
    const frameStatus = page.getByTestId('showcase-frame-status')
    await expect(frameStatus).toContainText('/')
    const statusText = (await frameStatus.textContent()) ?? ''
    expect(statusText).not.toMatch(/\d+f\b/)

    // Hide HUD: top bar & dock disappear, while orbit toggle, show HUD, random, and 6 clip toggles remain
    await page.locator('#showcase-toggle-hud-btn').click()
    await expect(page.locator('.showcase-top-bar')).toHaveCount(0)
    await expect(page.locator('.showcase-dock')).toHaveCount(0)
    await expect(page.locator('#showcase-autorotate-btn')).toBeVisible()
    await expect(page.locator('#showcase-toggle-hud-btn')).toBeVisible()
    await expect(page.locator('#showcase-clip-random')).toBeVisible()
    for (const clipId of ['idle', 'move', 'attack', 'skill', 'hit', 'death']) {
      await expect(page.locator(`#showcase-clip-${clipId}`)).toBeVisible()
    }

    // Toggle orbit on/off while HUD is hidden
    await page.locator('#showcase-autorotate-btn').click()
    await expect(page.locator('#showcase-autorotate-btn')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#showcase-autorotate-btn').click()
    await expect(page.locator('#showcase-autorotate-btn')).toHaveAttribute('aria-pressed', 'false')

    // Toggle individual clip sets and Random auto-cycle (3s interval excluding Hit & Death)
    await page.locator('#showcase-clip-hit').click()
    await expect(page.locator('#showcase-clip-hit')).toHaveAttribute('aria-pressed', 'true')

    await page.locator('#showcase-clip-random').click()
    await expect(page.locator('#showcase-clip-random')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#showcase-clip-hit')).toHaveAttribute('aria-pressed', 'false')
    const firstPlaying = page.locator('[data-playing-clip="true"]')
    await expect(firstPlaying).toHaveCount(1)
    const firstId = await firstPlaying.getAttribute('id')
    expect([
      'showcase-clip-idle',
      'showcase-clip-move',
      'showcase-clip-attack',
      'showcase-clip-skill',
    ]).toContain(firstId)

    // Wait > 3s for automatic animation set switch and confirm it transitions to another valid non-Hit/Death clip
    await expect
      .poll(async () => page.locator('[data-playing-clip="true"]').getAttribute('id'), {
        timeout: 5500,
      })
      .not.toBe(firstId)
    const secondId = await page.locator('[data-playing-clip="true"]').getAttribute('id')
    expect([
      'showcase-clip-idle',
      'showcase-clip-move',
      'showcase-clip-attack',
      'showcase-clip-skill',
    ]).toContain(secondId)

    // Restore HUD cleanly
    await page.locator('#showcase-toggle-hud-btn').click()
    await expect(page.locator('.showcase-top-bar')).toBeVisible()

    expect(consoleErrors, `Console errors detected: ${consoleErrors.join('; ')}`).toEqual([])
    expect(pageErrors, `Uncaught page errors detected: ${pageErrors.join('; ')}`).toEqual([])
  },
)
