import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

interface ObservedCutscene {
  styleClass: 'is-imperial' | 'is-minimal' | 'is-slash'
  faction: string | null
  crest: string | null
  calligraphy: string | null
  boss: string | null
  crestText: string
  rootText: string
}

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

async function readStoredSettings(
  page: Page,
): Promise<{ language?: string; graphics?: string; muted?: boolean } | null> {
  const storage = await page.context().storageState()
  const raw = storage.origins
    .flatMap((origin) => origin.localStorage)
    .find((entry) => entry.name === 'ngoalong-web3d-settings-v1')?.value
  if (!raw) return null
  return JSON.parse(raw) as { language?: string; graphics?: string; muted?: boolean }
}

async function launchStage1(page: Page) {
  await page.locator('#open-campaign-btn').click()
  await page.locator('#attack-stage-kd-1').click()
  await expect(page.locator('.battle-vs-banner')).toBeVisible()
  await assertCanvasHealthy(page)
}

async function skipBattleToReport(page: Page) {
  const reportOverlay = page.locator('.battle-report-overlay')
  const skipBtn = page.locator('#battle-skip-btn')
  const cutsceneOverlay = page.locator('.cutscene-root')

  await expect(reportOverlay.or(skipBtn)).toBeVisible({ timeout: 25_000 })

  const deadline = Date.now() + 45_000
  while (!(await reportOverlay.isVisible())) {
    if (await cutsceneOverlay.isVisible()) {
      await page.keyboard.press('Space')
      if (await cutsceneOverlay.isVisible()) {
        await cutsceneOverlay.click({ timeout: 1500 }).catch(() => undefined)
      }
    } else if (await skipBtn.isVisible()) {
      await skipBtn.click({ timeout: 1500 }).catch(() => undefined)
    }
    if (Date.now() > deadline) {
      break
    }
    await page.waitForTimeout(150)
  }

  await expect(reportOverlay).toBeVisible()
}

type PolledArenaOutcome = { kind: 'report' } | { kind: 'cutscene'; snapshot: ObservedCutscene }

async function readCutsceneOrReport(
  cutscene: Locator,
  reportOverlay: Locator,
): Promise<PolledArenaOutcome | null> {
  const results = await cutscene.or(reportOverlay).evaluateAll((els) => {
    const report = els.find((el) => el.classList.contains('battle-report-overlay'))
    if (report) {
      return [{ kind: 'report' as const }]
    }
    const el = els.find((node) => node.classList.contains('cutscene-root'))
    if (!el) return []
    const styleClass: 'is-imperial' | 'is-minimal' | 'is-slash' = el.classList.contains(
      'is-imperial',
    )
      ? 'is-imperial'
      : el.classList.contains('is-minimal')
        ? 'is-minimal'
        : 'is-slash'
    const badge = el.querySelector('.cutscene-crest-badge')
    return [
      {
        kind: 'cutscene' as const,
        snapshot: {
          styleClass,
          faction: el.getAttribute('data-faction'),
          crest: el.getAttribute('data-crest'),
          calligraphy: el.getAttribute('data-calligraphy'),
          boss: el.getAttribute('data-boss'),
          crestText: badge?.textContent?.trim() ?? '',
          rootText: el.textContent?.trim() ?? '',
        },
      },
    ]
  })
  return results[0] ?? null
}

async function waitForCutsceneOrReport(
  cutscene: Locator,
  reportOverlay: Locator,
): Promise<PolledArenaOutcome> {
  let latest: PolledArenaOutcome | null = null
  await expect
    .poll(
      async () => {
        latest = await readCutsceneOrReport(cutscene, reportOverlay)
        return latest !== null
      },
      { intervals: [40], timeout: 15_000 },
    )
    .toBe(true)
  return latest ?? { kind: 'report' }
}

function assertMonolingualCutscene(snapshot: ObservedCutscene, language: 'vi' | 'en') {
  expect(['shu', 'wei', 'wu', 'qun']).toContain(snapshot.faction)
  const expectedCrests: Record<string, string> = {
    shu: 'shu-jade',
    wei: 'wei-cobalt',
    wu: 'wu-crimson',
    qun: 'qun-bronze',
  }
  const expectedLabelsVi: Record<string, string> = {
    shu: 'Thục',
    wei: 'Ngụy',
    wu: 'Ngô',
    qun: 'Quần',
  }
  const expectedLabelsEn: Record<string, string> = {
    shu: 'Shu',
    wei: 'Wei',
    wu: 'Wu',
    qun: 'Warlords',
  }

  const faction = snapshot.faction ?? 'shu'
  expect(snapshot.crest).toBe(expectedCrests[faction])
  expect(['imperial-seal', 'banner-crest', 'ink-brush']).toContain(snapshot.calligraphy)
  expect(['true', 'false']).toContain(snapshot.boss)

  if (language === 'vi') {
    expect(snapshot.crestText).toBe(expectedLabelsVi[faction])
    expect(snapshot.rootText).not.toMatch(/\b(Shu|Wei|Wu|Warlords|ALLIES|ENEMY|STRATEGY|TACTIC)\b/)
    expect(snapshot.rootText).not.toContain('Space / Click')
  } else {
    expect(snapshot.crestText).toBe(expectedLabelsEn[faction])
    expect(snapshot.rootText).not.toMatch(
      /(Thục|Ngụy|Ngô|Quần|PHE TA|MƯU CÔNG|CHIẾN PHÁP|VẬT CÔNG)/,
    )
    expect(snapshot.rootText).not.toContain('Nhấn')
  }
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

test(
  'toggles Battle HUD quick-mute, persists muted state, and syncs with Citadel TopResourceBar',
  { tag: ['@combat', '@ui'] },
  async ({ page }) => {
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    const citadelMuteBtn = page.locator('#toggle-mute-btn')
    await expect(citadelMuteBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(citadelMuteBtn).toHaveAttribute('title', 'Tắt âm thanh')

    await launchStage1(page)

    const battleMuteBtn = page.locator('#battle-mute-btn')
    await expect(battleMuteBtn).toBeVisible()
    await expect(battleMuteBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(battleMuteBtn).toHaveAttribute('title', 'Tắt âm thanh')
    await expect(battleMuteBtn).toContainText('Tắt tiếng')
    await expect(battleMuteBtn).not.toContainText('Mute')

    // Toggle false -> true -> false inside battle
    await battleMuteBtn.click()
    await expect(battleMuteBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(battleMuteBtn).toHaveAttribute('title', 'Bật lại âm thanh')
    await expect(battleMuteBtn).toContainText('🔇')
    await expect.poll(async () => (await readStoredSettings(page))?.muted).toBe(true)

    await battleMuteBtn.click()
    await expect(battleMuteBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(battleMuteBtn).toHaveAttribute('title', 'Tắt âm thanh')
    await expect(battleMuteBtn).toContainText('🔊')
    await expect.poll(async () => (await readStoredSettings(page))?.muted).toBe(false)

    // Mute again, return to Citadel, and verify TopResourceBar + Settings + reload sync
    await battleMuteBtn.click()
    await expect(battleMuteBtn).toHaveAttribute('aria-pressed', 'true')

    await skipBattleToReport(page)
    await page.locator('#battle-return-citadel-btn').click()
    await assertCanvasHealthy(page)

    await expect(citadelMuteBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(citadelMuteBtn).toHaveAttribute('title', 'Bật âm thanh')
    await expect(citadelMuteBtn).toContainText('🔇')

    await page.locator('#open-settings-btn').click()
    await expect(page.locator('#settings-mute-toggle')).toBeChecked()
    await page.locator('#settings-close-btn').click()

    await page.reload()
    await assertCanvasHealthy(page)
    await expect(citadelMuteBtn).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(async () => (await readStoredSettings(page))?.muted).toBe(true)

    errors.assertZeroErrors()
  },
)

test(
  'renders faction cut-scene crests across rotating styles and supports Space and click interrupts',
  { tag: ['@combat', '@ui'] },
  async ({ page }) => {
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await launchStage1(page)

    const cutscene = page.locator('.cutscene-root')
    const reportOverlay = page.locator('.battle-report-overlay')

    const observedStyles = new Set<string>()
    const observedFactions = new Set<string>()
    let lastStyle: string | null = null
    let interruptCount = 0

    while (interruptCount < 4) {
      const outcome = await waitForCutsceneOrReport(cutscene, reportOverlay)
      if (outcome.kind === 'report') break

      const snap = outcome.snapshot
      assertMonolingualCutscene(snap, 'vi')
      expect(snap.styleClass).not.toBe(lastStyle)

      lastStyle = snap.styleClass
      observedStyles.add(snap.styleClass)
      if (snap.faction) observedFactions.add(snap.faction)

      if (interruptCount % 2 === 0) {
        await page.keyboard.press('Space')
      } else {
        await page.mouse.click(640, 360)
      }
      await expect(cutscene).not.toBeVisible()
      interruptCount += 1
    }

    expect(interruptCount).toBeGreaterThanOrEqual(2)
    expect(observedStyles.size).toBeGreaterThanOrEqual(2)
    expect(observedFactions.has('shu')).toBe(true)

    if (!(await reportOverlay.isVisible())) {
      await skipBattleToReport(page)
    }
    await expect(reportOverlay).toContainText('CHIẾN THẮNG!')
    await page.locator('#battle-return-citadel-btn').click()
    await assertCanvasHealthy(page)

    errors.assertZeroErrors()
  },
)

test(
  'renders collapsed-by-default Chiến Báo drawer in Vietnamese and keeps report actions inside 1280x720',
  { tag: ['@combat', '@ui'] },
  async ({ page }) => {
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await launchStage1(page)
    await skipBattleToReport(page)

    const reportOverlay = page.locator('.battle-report-overlay')
    const toggleBtn = page.locator('#battle-log-toggle-btn')
    const drawer = page.locator('#battle-log-drawer')
    const returnBtn = page.locator('#battle-return-citadel-btn')
    const nextCampaignBtn = page.locator('#battle-next-campaign-btn')

    await expect(reportOverlay).toContainText('CHIẾN THẮNG!')
    await expect(toggleBtn).toBeVisible()
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(toggleBtn).toHaveAttribute('aria-controls', 'battle-log-drawer')
    await expect(toggleBtn).toContainText(/Xem chiến báo \(\d+ diễn biến\)/)
    await expect(drawer).not.toBeVisible()

    // Expand Chiến Báo drawer
    await toggleBtn.click()
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true')
    await expect(toggleBtn).toContainText(/Ẩn chiến báo \(\d+ diễn biến\)/)
    await expect(drawer).toBeVisible()

    const entries = drawer.locator('.battle-log-entry')
    const entryCount = await entries.count()
    expect(entryCount).toBeGreaterThanOrEqual(3)

    const skillEntries = drawer.locator('.battle-log-entry.is-skill')
    expect(await skillEntries.count()).toBeGreaterThanOrEqual(1)
    await expect(skillEntries.first().locator('.battle-log-tag.is-skill')).toHaveText('Tuyệt Kỹ')

    const drawerText = await drawer.innerText()
    expect(drawerText).toContain('Lượt 1')
    expect(drawerText).not.toMatch(
      /\b(Round \d+|Show Battle Log|Hide Battle Log|casts \[|strikes )\b/,
    )

    await assertInsideViewport(returnBtn)
    await assertInsideViewport(nextCampaignBtn)

    // Collapse again cleanly
    await toggleBtn.click()
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(drawer).not.toBeVisible()

    // Enter a second battle via Campaign shortcut and verify drawer resets to collapsed
    await nextCampaignBtn.click()
    await expect(page.locator('#attack-stage-kd-1')).toBeVisible()
    await page.locator('#attack-stage-kd-1').click()
    await skipBattleToReport(page)
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(drawer).not.toBeVisible()

    await returnBtn.click()
    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)

test(
  'verifies English Battle HUD quick-mute, hero crests, and Detailed Battle Log under Medium LOD',
  { tag: ['@combat', '@ui'] },
  async ({ page }) => {
    const errors = trackRuntimeErrors(page)
    await page.goto('/')
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-language-en').click()
    await page.locator('#settings-graphics-medium').click()
    await expect(page.getByTestId('settings-lod-badge')).toHaveText('3D LOD: 128px, 1+2 squad')
    await page.locator('#settings-close-btn').click()

    // Mute in Citadel first, then verify Battle HUD starts synced as muted and unmutes back cleanly
    const citadelMuteBtn = page.locator('#toggle-mute-btn')
    await citadelMuteBtn.click()
    await expect(citadelMuteBtn).toHaveAttribute('aria-pressed', 'true')

    await launchStage1(page)

    const cutscene = page.locator('.cutscene-root')
    const reportOverlay = page.locator('.battle-report-overlay')
    const outcome = await waitForCutsceneOrReport(cutscene, reportOverlay)
    expect(outcome.kind).toBe('cutscene')
    if (outcome.kind === 'cutscene') {
      assertMonolingualCutscene(outcome.snapshot, 'en')
    }
    await page.mouse.click(640, 360)
    await expect(cutscene).not.toBeVisible()

    const battleMuteBtn = page.locator('#battle-mute-btn')
    await expect(battleMuteBtn).toHaveAttribute('aria-pressed', 'true')
    await expect(battleMuteBtn).toHaveAttribute('title', 'Unmute audio')
    await expect(battleMuteBtn).toContainText('Mute')
    await expect(battleMuteBtn).not.toContainText('Tắt tiếng')

    await battleMuteBtn.click()
    await expect(battleMuteBtn).toHaveAttribute('aria-pressed', 'false')
    await expect(battleMuteBtn).toHaveAttribute('title', 'Mute audio')

    await skipBattleToReport(page)
    await expect(page.locator('.battle-report-overlay')).toContainText('VICTORY!')

    const toggleBtn = page.locator('#battle-log-toggle-btn')
    const drawer = page.locator('#battle-log-drawer')
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(toggleBtn).toContainText(/Show Battle Log \(\d+ events?\)/)
    await expect(drawer).not.toBeVisible()

    await toggleBtn.click()
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true')
    await expect(toggleBtn).toContainText(/Hide Battle Log \(\d+ events?\)/)
    await expect(drawer).toBeVisible()

    const skillEntries = drawer.locator('.battle-log-entry.is-skill')
    expect(await skillEntries.count()).toBeGreaterThanOrEqual(1)
    await expect(skillEntries.first().locator('.battle-log-tag.is-skill')).toHaveText('Skill')

    const drawerText = await drawer.innerText()
    expect(drawerText).toContain('Round 1')
    expect(drawerText).not.toMatch(/(Lượt \d+|Tuyệt Kỹ|Bạo Kích|Choáng|Chiến Báo)/)

    await assertInsideViewport(page.locator('#battle-return-citadel-btn'))
    await assertInsideViewport(page.locator('#battle-next-campaign-btn'))

    await toggleBtn.click()
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(drawer).not.toBeVisible()

    await page.locator('#battle-return-citadel-btn').click()
    await assertCanvasHealthy(page)
    await expect(citadelMuteBtn).toHaveAttribute('aria-pressed', 'false')
    errors.assertZeroErrors()
  },
)

test(
  'verifies Battle HUD, reduced-motion cut-scenes, and Battle Log under Low LOD',
  { tag: ['@combat', '@ui'] },
  async ({ page }) => {
    test.setTimeout(120_000)
    const errors = trackRuntimeErrors(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await assertCanvasHealthy(page)

    await page.locator('#open-settings-btn').click()
    await page.locator('#settings-graphics-low').click()
    await expect(page.getByTestId('settings-lod-badge')).toContainText('1+1')
    await page.locator('#settings-close-btn').click()

    await launchStage1(page)

    const cutscene = page.locator('.cutscene-root')
    const reportOverlay = page.locator('.battle-report-overlay')
    const outcome = await waitForCutsceneOrReport(cutscene, reportOverlay)
    expect(outcome.kind).toBe('cutscene')
    if (outcome.kind === 'cutscene') {
      assertMonolingualCutscene(outcome.snapshot, 'vi')
    }

    await expect(cutscene.locator('.cutscene-crest-badge')).toHaveCSS('animation-name', 'none')

    await page.keyboard.press('Space')
    await expect(cutscene).not.toBeVisible()

    const battleMuteBtn = page.locator('#battle-mute-btn')
    await battleMuteBtn.click()
    await expect(battleMuteBtn).toHaveAttribute('aria-pressed', 'true')
    await battleMuteBtn.click()
    await expect(battleMuteBtn).toHaveAttribute('aria-pressed', 'false')

    await skipBattleToReport(page)
    const toggleBtn = page.locator('#battle-log-toggle-btn')
    const drawer = page.locator('#battle-log-drawer')
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false')
    await toggleBtn.click()
    await expect(drawer).toBeVisible()
    expect(await drawer.locator('.battle-log-entry').count()).toBeGreaterThanOrEqual(3)

    await toggleBtn.click()
    await expect(drawer).not.toBeVisible()

    await page.locator('#battle-return-citadel-btn').click()
    await assertCanvasHealthy(page)
    errors.assertZeroErrors()
  },
)
