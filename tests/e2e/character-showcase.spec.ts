import { existsSync } from 'node:fs'
import path from 'node:path'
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

function parseVisibleMeshCount(text: string): number {
  const match = text.match(/(\d+)\s*\/\s*(\d+)/)
  if (!match) return -1
  return Number.parseInt(match[1], 10)
}

test('loads animated Shadow Reaper GLB in Character Showcase, toggles clips/LOD, and runs Battle Demo cleanly', async ({
  page,
}) => {
  test.skip(
    !existsSync(path.resolve('public/models/shadow-reaper.glb')),
    'public/models/shadow-reaper.glb is git-ignored and generated in deploy-pages.yml',
  )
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
    if (new URL(res.url()).pathname === '/models/shadow-reaper.glb') {
      glbStatus = res.status()
    }
  })

  await page.goto('/')
  await expectHealthyCanvas(page)

  // Open Character Showcase from Citadel dock (Vietnamese default)
  await page.locator('#open-character-showcase-btn').click()
  await expect(page.locator('.showcase-top-bar')).toBeVisible()
  await expect(page.locator('.showcase-title')).toHaveText('U Minh Ảnh Sát')
  await expect(page.locator('.showcase-top-bar')).not.toContainText('Shadow Reaper')
  await expectHealthyCanvas(page)

  // Verify GLB loaded via HTTP 200, dropdown populated from manifest, and stats populated
  await expect(page.locator('#showcase-model-select')).toHaveValue('shadow-reaper')
  await expect.poll(() => glbStatus).toBe(200)
  const statsLocator = page.getByTestId('showcase-mesh-stats')
  await expect(statsLocator).toContainText('4 hoạt ảnh')

  const highCount = parseVisibleMeshCount((await statsLocator.textContent()) ?? '')
  expect(highCount).toBeGreaterThan(40)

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

  // Switch LOD tiers and verify visible mesh counts scale strictly: high > medium > low > 0
  await page.locator('#showcase-lod-medium').click()
  await expect(page.locator('#showcase-lod-medium')).toHaveAttribute('aria-pressed', 'true')
  const mediumCount = parseVisibleMeshCount((await statsLocator.textContent()) ?? '')
  expect(mediumCount).toBeGreaterThan(0)
  expect(mediumCount).toBeLessThan(highCount)

  await page.locator('#showcase-lod-low').click()
  await expect(page.locator('#showcase-lod-low')).toHaveAttribute('aria-pressed', 'true')
  const lowCount = parseVisibleMeshCount((await statsLocator.textContent()) ?? '')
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
  await expect(page.locator('.showcase-title')).toHaveText('Shadow Reaper')
  await expect(page.locator('.showcase-top-bar')).not.toContainText('U Minh Ảnh Sát')
  await expect(statsLocator).toContainText('4 clips')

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
  await expect(reportOverlay).toContainText('Shadow Reaper')

  await page.locator('#battle-return-citadel-btn').click()
  await expect(page.locator('#open-campaign-btn')).toBeVisible()
  await expectHealthyCanvas(page)

  expect(consoleErrors, `Console errors detected: ${consoleErrors.join('; ')}`).toEqual([])
  expect(pageErrors, `Uncaught page errors detected: ${pageErrors.join('; ')}`).toEqual([])
})
