import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  buildEnemyCombatUnits,
  buildPlayerCombatUnits,
  simulateBattle,
} from '../src/game/combatEngine.ts'
import {
  ALL_STAGES,
  BUILDING_ORDER,
  BUILDINGS,
  CAMPAIGN_MAPS,
  GENERALS,
  SEASON_ORDER,
  TAVERN_HERO_IDS,
  TAVERN_TALK_SILVER_COST,
  TROOP_COUNTER_MATRIX,
  getFormationSlotCount,
  getMainHallCap,
  getTavernTalkCost,
} from '../src/game/data.ts'
import {
  STORAGE_KEY,
  createInitialState,
  gameReducer,
  getGeneralMaxTroops,
  loadGameState,
  migrateLoadedState,
  resolveShowcaseBattle,
  resolveStageBattle,
} from '../src/game/gameState.ts'
import {
  SUPPORTED_LANGUAGES,
  UI_COPY,
  formatLevel,
  getCopy,
  pickLocalized,
} from '../src/game/i18n.ts'
import { DEFAULT_SETTINGS, GRAPHICS_PRESETS } from '../src/game/settings.ts'
import type {
  BattleEvent,
  CampaignStageDef,
  CombatUnitSnapshot,
  FactionId,
} from '../src/game/types.ts'
import {
  ENVIRONMENT_KIT_IDS,
  ENVIRONMENT_KIT_TRANSFORMS,
  classifyBuildingPart,
  getBuildingGlbCastShadow,
  getBuildingSeasonTint,
  isHeadlessTestRuntime,
  normalizeBuildingManifest,
  normalizeCharacterManifest,
  normalizeEnvironmentManifest,
  resolveAvailableLodPlan,
  resolveBuildingTierUrl,
  resolveProgressiveLodPlan,
  resolveTreeArchetypeForSeason,
  shouldShowBuildingPart,
  shouldUseProceduralBuildingFallback,
} from '../src/scene/buildingModels.ts'
import {
  CHARACTER_ANIMATION_CLIPS,
  SHOWCASE_AUTO_CYCLE_CLIPS,
  SHOWCASE_AUTO_CYCLE_MS,
  SHOWCASE_BATTLE_STAGE_ID,
  classifyExclusiveLodNode,
  classifyGlbNodeLod,
  collectCategoryClipNames,
  isLoopingAnimationCategory,
  isShowcaseAutoCycleClip,
  pickNextShowcaseAutoClip,
  pickRandomAnimationClipName,
  resolveShowcaseModelMeta,
  shouldCastShadowForGlbNode,
  shouldShowExclusiveLodNode,
  shouldShowGlbNodeForLod,
} from '../src/scene/characterModels.ts'
import {
  ACTIVE_BUILDING_PADS,
  BUILDING_POSITIONS,
  CITADEL_AXIS_ROTATION_Y,
  CITADEL_BUILDING_PADS,
  CITADEL_FOCUS_CAMERA_OFFSET,
  CITADEL_GUARD_ROUTES,
  CITADEL_LANDMARK_ANCHORS,
  CITADEL_LANTERN_POSITIONS,
  CITADEL_PADS_BY_SLUG,
  DEFAULT_CITADEL_CAMERA,
  DEFAULT_CITADEL_TARGET,
  EXPANSION_BUILDING_PADS,
  SEASON_PALETTES,
  TREE_PLACEMENTS,
  citadelLocalToWorld,
} from '../src/scene/citadelLayout.ts'
import { createFlailVerletState, stepFlailVerletChain } from '../src/scene/flailPhysics.ts'
import {
  computeAdaptiveRenderCooldownMs,
  computeGlbStreamPriority,
  createGlbLoadQueue,
  isGlbLoadCancelledError,
  isSoftwareWebGlRendererName,
  resolveGlbStreamPhase,
} from '../src/scene/glbLoadQueue.ts'
import { LOD_PROFILES, computeLodFlankerCount, getLodProfile } from '../src/scene/lod.ts'
import {
  FACTION_CUTSCENE_THEMES,
  SKILL_CUTSCENE_STYLES,
  buildHeroCutsceneEmblem,
  pickNextCutsceneStyle,
  shouldPlayCutscene,
} from '../src/scene/skillCutscenes.ts'

function makeUnit(overrides: Partial<CombatUnitSnapshot> = {}): CombatUnitSnapshot {
  return {
    uid: 'player:test',
    generalId: 'quan-binh',
    side: 'player',
    nameVi: 'Quan Bình',
    nameEn: 'Guan Ping',
    level: 5,
    troopClass: 'infantry',
    slot: 3,
    troops: 500,
    maxTroops: 500,
    morale: 50,
    physicalAtk: 180,
    physicalDef: 90,
    tacticAtk: 160,
    tacticDef: 85,
    strategyAtk: 90,
    strategyDef: 75,
    skill: GENERALS['quan-binh'].skill,
    stunTurns: 0,
    defDownTurns: 0,
    atkUpTurns: 0,
    ...overrides,
  }
}

test('Troop counter matrix follows Bộ > Thương > Kỵ > Bộ and Thương > Cung 1.5x', () => {
  assert.equal(TROOP_COUNTER_MATRIX.infantry.spearman, 1.25)
  assert.equal(TROOP_COUNTER_MATRIX.spearman.cavalry, 1.25)
  assert.equal(TROOP_COUNTER_MATRIX.cavalry.infantry, 1.25)
  assert.equal(TROOP_COUNTER_MATRIX.infantry.cavalry, 0.75)
  assert.equal(TROOP_COUNTER_MATRIX.spearman.archer, 1.5)
})

test('Morale >= 100 triggers signature skill, consumes 100 morale, and excess morale scales damage', () => {
  const playerAt100 = makeUnit({ morale: 100 })
  const enemy = makeUnit({
    uid: 'enemy:target',
    side: 'enemy',
    troopClass: 'infantry',
    morale: 0,
    troops: 1200,
    maxTroops: 1200,
    physicalAtk: 40,
  })

  const sim100 = simulateBattle([playerAt100], [enemy], 'test-stage', 42)
  const firstEvent100 = sim100.events[0]
  assert.equal(firstEvent100.kind, 'skill')
  assert.equal(firstEvent100.skillNameVi, 'Liên Trảm')
  assert.equal(firstEvent100.actorMoraleAfter, 0)

  const playerAt150 = makeUnit({ morale: 150 })
  const sim150 = simulateBattle([playerAt150], [enemy], 'test-stage', 42)
  const firstEvent150 = sim150.events[0]
  assert.equal(firstEvent150.kind, 'skill')
  assert.equal(firstEvent150.actorMoraleAfter, 50)
  assert.ok(
    firstEvent150.outcomes[0].damage > firstEvent100.outcomes[0].damage,
    '150 morale should deal more damage than 100 morale',
  )
})

test('Fresh starter squad defeats Map 1 Stage 1 (Bùi Nguyên Thiệu) cleanly', () => {
  const state = createInitialState()
  const result = resolveStageBattle(state, 'kd-1', 184)

  assert.equal(result.victory, true)
  assert.ok(result.roundsPlayed >= 1 && result.roundsPlayed <= 12)
  assert.ok(result.events.length >= 3)
  assert.ok(
    result.events.some((ev) => ev.kind === 'skill' && ev.actorSide === 'player'),
    'At least one player general triggers a 100-Morale skill',
  )

  for (const unit of result.finalUnits) {
    assert.ok(!Number.isNaN(unit.troops))
    assert.ok(unit.troops >= 0 && unit.troops <= unit.maxTroops)
  }

  assert.equal(result.rewards.unlockedGeneralId, 'bui-nguyen-thieu')
  assert.equal(result.rewards.droppedItemTemplateId, 'bo-giap')
})

test('Un-upgraded starter squad loses against Map 3 Final Boss (Lữ Bố)', () => {
  const state = createInitialState()
  const result = resolveStageBattle(state, 'hl-4', 184)

  assert.equal(result.victory, false)
  assert.equal(result.rewards.silver, 0)
  assert.equal(result.rewards.unlockedGeneralId, undefined)
})

test('gameReducer enforces building caps, formation slot unlocks, gear limits, and progression', () => {
  let state = createInitialState()

  // Initial Main Keep is Lv 5, barracks is Lv 3 -> can upgrade barracks to Lv 4 & 5, blocked at Lv 5
  state = gameReducer(state, { type: 'UPGRADE_BUILDING', buildingId: 'barracks' })
  assert.equal(state.buildings.barracks, 4)
  state = gameReducer(state, { type: 'UPGRADE_BUILDING', buildingId: 'barracks' })
  assert.equal(state.buildings.barracks, 5)
  state = gameReducer(state, { type: 'UPGRADE_BUILDING', buildingId: 'barracks' })
  assert.equal(state.buildings.barracks, 5, 'Barracks cannot exceed Main Keep level')

  // Armory enhancement capped by Armory level (Lv 3)
  state = gameReducer(state, { type: 'ENHANCE_EQUIPMENT', instanceId: 'item-1' })
  assert.equal(state.inventory[0].level, 3)
  state = gameReducer(state, { type: 'ENHANCE_EQUIPMENT', instanceId: 'item-1' })
  assert.equal(state.inventory[0].level, 3, 'Enhancement cannot exceed Armory level')

  // Formation slot unlock progression: Lv 1 -> 3, Lv 3 -> 4, Lv 5 -> 5
  assert.equal(getFormationSlotCount(1), 3)
  assert.equal(getFormationSlotCount(3), 4)
  assert.equal(getFormationSlotCount(5), 5)

  // Tax & season cycle
  const silverBeforeTax = state.silver
  state = gameReducer(state, { type: 'COLLECT_TAX' })
  assert.ok(state.silver > silverBeforeTax)
  state = gameReducer(state, { type: 'ADVANCE_SEASON' })
  assert.equal(state.season, 'summer')

  // Applying kd-1 battle victory unlocks Bùi Nguyên Thiệu & adds drop
  const kd1 = resolveStageBattle(state, 'kd-1', 184)
  const itemsBefore = state.inventory.length
  state = gameReducer(state, { type: 'APPLY_BATTLE_RESULT', result: kd1 })
  assert.ok(state.clearedStageIds.includes('kd-1'))
  assert.ok(state.unlockedGeneralIds.includes('bui-nguyen-thieu'))
  assert.equal(state.inventory.length, itemsBefore + 1)

  // Clearing Map 1 Boss raises Main Keep cap from 10 to 20
  assert.equal(getMainHallCap(state.clearedStageIds), 10)
  assert.equal(getMainHallCap(['kd-5']), 20)
})

test('GRAPHICS_PRESETS scale shadow resolution, particles, and living ambient toggles cleanly', () => {
  const { high, medium, low } = GRAPHICS_PRESETS
  assert.ok(high.shadowMapSize > medium.shadowMapSize)
  assert.ok(medium.shadowMapSize > low.shadowMapSize)
  assert.ok(high.particleCount > medium.particleCount)
  assert.ok(medium.particleCount > low.particleCount)

  assert.equal(high.useProceduralTextures, true)
  assert.equal(medium.useProceduralTextures, true)
  assert.equal(low.useProceduralTextures, false)

  assert.equal(high.showPatrolGuards, true)
  assert.equal(medium.showPatrolGuards, false)
  assert.equal(low.showPatrolGuards, false)
  assert.equal(high.showChimneySmoke, true)
  assert.equal(medium.showChimneySmoke, false)
  assert.equal(low.showChimneySmoke, false)
})

test('pickNextCutsceneStyle avoids immediate repeats and visits all 3 styles', () => {
  let prev = null as ReturnType<typeof pickNextCutsceneStyle>['id'] | null
  const seen = new Set<string>()
  for (let i = 0; i < 20; i++) {
    const picked = pickNextCutsceneStyle(prev, i * 3 + 1)
    assert.notEqual(picked.id, prev, 'Should not repeat cutscene style back-to-back')
    seen.add(picked.id)
    prev = picked.id
  }
  assert.equal(seen.size, SKILL_CUTSCENE_STYLES.length)
})

test('shouldPlayCutscene respects event kind and CutsceneMode filtering', () => {
  const playerUnit = makeUnit({ side: 'player', isBoss: false })
  const enemyMinion = makeUnit({ uid: 'enemy:minion', side: 'enemy', isBoss: false })
  const enemyBoss = makeUnit({ uid: 'enemy:boss', side: 'enemy', isBoss: true })

  const normalEv: BattleEvent = {
    round: 1,
    actorUid: playerUnit.uid,
    actorSide: 'player',
    kind: 'normal',
    channel: 'physical',
    actorMoraleAfter: 75,
    outcomes: [],
    logTextVi: 'Đánh thường',
    logTextEn: 'Normal attack',
  }
  const stunnedEv: BattleEvent = { ...normalEv, kind: 'stunned' }
  const playerSkillEv: BattleEvent = {
    ...normalEv,
    kind: 'skill',
    skillNameVi: 'Long Đao',
    skillNameEn: 'Dragon Blade',
  }
  const minionSkillEv: BattleEvent = {
    ...playerSkillEv,
    actorUid: enemyMinion.uid,
    actorSide: 'enemy',
  }
  const bossSkillEv: BattleEvent = {
    ...playerSkillEv,
    actorUid: enemyBoss.uid,
    actorSide: 'enemy',
  }

  assert.equal(shouldPlayCutscene(normalEv, playerUnit, 'all'), false)
  assert.equal(shouldPlayCutscene(stunnedEv, playerUnit, 'all'), false)
  assert.equal(shouldPlayCutscene(playerSkillEv, playerUnit, 'off'), false)
  assert.equal(shouldPlayCutscene(minionSkillEv, enemyMinion, 'all'), true)

  assert.equal(shouldPlayCutscene(playerSkillEv, playerUnit, 'allies-boss'), true)
  assert.equal(shouldPlayCutscene(bossSkillEv, enemyBoss, 'allies-boss'), true)
  assert.equal(shouldPlayCutscene(minionSkillEv, enemyMinion, 'allies-boss'), false)
})

test('default language is vi and GRAPHICS_PRESETS have monolingual labels and descriptions', () => {
  assert.equal(DEFAULT_SETTINGS.language, 'vi')
  for (const preset of Object.values(GRAPHICS_PRESETS)) {
    assert.ok(preset.labelVi.length > 0 && !/\((High|Medium|Low)\)/.test(preset.labelVi))
    assert.ok(preset.labelEn.length > 0)
    assert.ok(preset.descriptionVi.length > 0)
    assert.ok(preset.descriptionEn.length > 0)
  }
})

test('i18n helpers route strictly monolingual UI copy in both vi and en', () => {
  assert.deepEqual(
    SUPPORTED_LANGUAGES.map((entry) => entry.id),
    ['vi', 'en'],
  )
  assert.equal(pickLocalized('vi', 'Thành Chính', 'Main Keep'), 'Thành Chính')
  assert.equal(pickLocalized('en', 'Thành Chính', 'Main Keep'), 'Main Keep')
  assert.equal(formatLevel('vi', 5), 'Cấp 5')
  assert.equal(formatLevel('en', 5), 'Lv.5')

  for (const lang of ['vi', 'en'] as const) {
    const copy = getCopy(lang)
    assert.equal(copy, UI_COPY[lang])
    assert.ok(copy.topBar.campaignBtn.length > 0)
    assert.ok(copy.settings.title.length > 0)
    assert.ok(copy.battle.victoryHeading.length > 0)
    assert.ok(!copy.topBar.campaignBtn.includes('·'))
    assert.ok(!copy.settings.title.includes('·'))
    assert.ok(!copy.battle.victoryHeading.includes('·'))
  }
})

test('simulateBattle emits both logTextVi and logTextEn on every BattleEvent', () => {
  const res = resolveStageBattle(createInitialState(), 'kd-1', 77)
  assert.ok(res.events.length > 0)
  for (const ev of res.events) {
    assert.ok(ev.logTextVi.trim().length > 0)
    assert.ok(ev.logTextEn.trim().length > 0)
  }
})

test('all generals and campaign maps/stages provide English metadata', () => {
  for (const officer of Object.values(GENERALS)) {
    assert.ok(officer.titleVi.trim().length > 0)
    assert.ok(officer.titleEn.trim().length > 0)
  }
  for (const map of CAMPAIGN_MAPS) {
    assert.ok(map.factionLabelVi.trim().length > 0)
    assert.ok(map.factionLabelEn.trim().length > 0)
    for (const stage of map.stages) {
      assert.ok(stage.difficultyLabelVi.trim().length > 0)
      assert.ok(stage.difficultyLabelEn.trim().length > 0)
    }
  }
})

test('APPLY_BATTLE_RESULT records localized stage names separately in textVi and textEn', () => {
  const initial = createInitialState()
  const result = resolveStageBattle(initial, 'kd-1', 42)
  const next = gameReducer(initial, { type: 'APPLY_BATTLE_RESULT', result })
  const latest = next.activityLog[0]
  assert.ok(latest.textVi.includes('Bùi Nguyên Thiệu'))
  assert.ok(latest.textEn.includes('Pei Yuanshao'))
  assert.equal(latest.textEn.includes('Bùi Nguyên Thiệu'), false)
})

test('LOD_PROFILES scale geometry segments, textures, and feature flags monotonically across tiers', () => {
  const high = getLodProfile('high')
  const medium = getLodProfile('medium')
  const low = getLodProfile('low')

  assert.equal(high, LOD_PROFILES.high)
  assert.equal(medium, LOD_PROFILES.medium)
  assert.equal(low, LOD_PROFILES.low)

  assert.ok(high.textureSize > medium.textureSize)
  assert.ok(medium.textureSize > low.textureSize)
  assert.equal(high.textureSize, 256)
  assert.equal(medium.textureSize, 128)
  assert.equal(low.textureSize, 0)

  assert.ok(high.cylinderSegments > medium.cylinderSegments)
  assert.ok(medium.cylinderSegments > low.cylinderSegments)
  assert.ok(high.sphereSegments > medium.sphereSegments)
  assert.ok(medium.sphereSegments > low.sphereSegments)
  assert.ok(high.ringSegments > medium.ringSegments)
  assert.ok(medium.ringSegments > low.ringSegments)
  assert.ok(high.maxFlankerSoldiers > medium.maxFlankerSoldiers)
  assert.ok(medium.maxFlankerSoldiers > low.maxFlankerSoldiers)
  assert.ok(high.outerForestCount > medium.outerForestCount)
  assert.ok(medium.outerForestCount > low.outerForestCount)
  assert.equal(high.outerForestCount, 110)
  assert.equal(medium.outerForestCount, 66)
  assert.equal(low.outerForestCount, 36)
  assert.ok(high.cliffRockCount > medium.cliffRockCount)
  assert.ok(medium.cliffRockCount > low.cliffRockCount)
  assert.equal(high.cliffRockCount, 54)
  assert.equal(medium.cliffRockCount, 32)
  assert.equal(low.cliffRockCount, 18)
  assert.ok(high.karstPeakCount > medium.karstPeakCount)
  assert.ok(medium.karstPeakCount > low.karstPeakCount)
  assert.equal(high.karstPeakCount, 14)
  assert.equal(medium.karstPeakCount, 9)
  assert.equal(low.karstPeakCount, 5)

  assert.equal(high.showBuildingFineProps, true)
  assert.equal(medium.showBuildingFineProps, false)
  assert.equal(low.showBuildingFineProps, false)
  assert.equal(high.castShadowsOnProps, true)
  assert.equal(medium.castShadowsOnProps, false)
  assert.equal(low.castShadowsOnProps, false)

  for (const flag of ['showBuildingTrims', 'showSoldierAccents', 'showSecondaryCanopy'] as const) {
    assert.equal(high[flag], true)
    assert.equal(medium[flag], true)
    assert.equal(low[flag], false)
  }
})

test('computeLodFlankerCount respects alive state, partial HP ratios, clamping, and NaN across LOD tiers', () => {
  assert.equal(computeLodFlankerCount(1, false, 'high'), 0)
  assert.equal(computeLodFlankerCount(1, false, 'medium'), 0)
  assert.equal(computeLodFlankerCount(1, false, 'low'), 0)

  assert.equal(computeLodFlankerCount(1, true, 'high'), 4)
  assert.equal(computeLodFlankerCount(1, true, 'medium'), 2)
  assert.equal(computeLodFlankerCount(1, true, 'low'), 1)

  assert.equal(computeLodFlankerCount(1.5, true, 'high'), 4)
  assert.equal(computeLodFlankerCount(2.2, true, 'medium'), 2)
  assert.equal(computeLodFlankerCount(3.0, true, 'low'), 1)

  assert.equal(computeLodFlankerCount(0.5, true, 'high'), 2)
  assert.equal(computeLodFlankerCount(0.5, true, 'medium'), 1)
  assert.equal(computeLodFlankerCount(0.5, true, 'low'), 1)

  assert.equal(computeLodFlankerCount(0.26, true, 'high'), 2)
  assert.equal(computeLodFlankerCount(0.24, true, 'high'), 1)
  assert.equal(computeLodFlankerCount(0, true, 'high'), 0)
  assert.equal(computeLodFlankerCount(-0.4, true, 'medium'), 0)
  assert.equal(computeLodFlankerCount(Number.NaN, true, 'high'), 0)
  assert.equal(computeLodFlankerCount(Number.POSITIVE_INFINITY, true, 'low'), 0)
})

test('settings lodBadge returns distinct strictly monolingual strings for vi and en', () => {
  const viSettings = getCopy('vi').settings
  const enSettings = getCopy('en').settings

  for (const quality of ['high', 'medium', 'low'] as const) {
    const lod = getLodProfile(quality)
    const viBadge = viSettings.lodBadge(lod.textureSize, lod.maxFlankerSoldiers)
    const enBadge = enSettings.lodBadge(lod.textureSize, lod.maxFlankerSoldiers)

    assert.ok(viBadge.trim().length > 0)
    assert.ok(enBadge.trim().length > 0)
    assert.notEqual(viBadge, enBadge)
    assert.ok(!viBadge.includes('·'))
    assert.ok(!enBadge.includes('·'))
    assert.ok(viBadge.includes(String(lod.maxFlankerSoldiers)))
    assert.ok(enBadge.includes(String(lod.maxFlankerSoldiers)))
    if (lod.textureSize > 0) {
      assert.ok(viBadge.includes(String(lod.textureSize)))
      assert.ok(enBadge.includes(String(lod.textureSize)))
    }
  }
})

test('buildPlayerCombatUnits propagates template faction onto CombatUnitSnapshot', () => {
  const initial = createInitialState()
  const starterUnits = buildPlayerCombatUnits(initial)
  assert.equal(starterUnits.length, 3)
  for (const unit of starterUnits) {
    assert.equal(unit.faction, 'shu')
  }

  // Recruit a Wei officer (Trương Liêu) and Qun officer (Lữ Bố) and deploy them
  const deployedState = {
    ...initial,
    generals: {
      ...initial.generals,
      'truong-lieu': {
        id: 'truong-lieu',
        level: 26,
        exp: 0,
        currentTroops: 1200,
        equipment: {},
      },
      'lu-bo': {
        id: 'lu-bo',
        level: 28,
        exp: 0,
        currentTroops: 1500,
        equipment: {},
      },
    },
    formationAssignments: {
      ...initial.formationAssignments,
      [initial.activeFormationId]: {
        0: 'quan-binh',
        3: 'truong-lieu',
        7: 'lu-bo',
      },
    },
  }

  const mixedUnits = buildPlayerCombatUnits(deployedState)
  const byId = new Map(mixedUnits.map((u) => [u.generalId, u]))
  assert.equal(byId.get('quan-binh')?.faction, 'shu')
  assert.equal(byId.get('truong-lieu')?.faction, 'wei')
  assert.equal(byId.get('lu-bo')?.faction, 'qun')
})

test('buildEnemyCombatUnits propagates stage factions including Wei for Zhang Liao in hl-3 and fallbacks', () => {
  const kd1Units = buildEnemyCombatUnits(ALL_STAGES['kd-1'])
  assert.ok(kd1Units.length > 0)
  for (const unit of kd1Units) {
    assert.equal(unit.faction, 'qun')
  }

  const hl3Units = buildEnemyCombatUnits(ALL_STAGES['hl-3'])
  const hl3ById = new Map(hl3Units.map((u) => [u.generalId, u]))
  assert.equal(hl3ById.get('hl-3-a')?.faction, 'qun')
  assert.equal(hl3ById.get('hl-3-b')?.faction, 'wei')
  assert.equal(hl3ById.get('hl-3-c')?.faction, 'qun')
  assert.equal(hl3ById.get('hl-3-d')?.faction, 'qun')

  // Synthetic stage omitting explicit faction uses hl-3-b -> wei and default -> qun
  const syntheticStage: CampaignStageDef = {
    ...ALL_STAGES['kd-1'],
    id: 'synthetic-faction-test',
    enemies: [
      { ...ALL_STAGES['kd-1'].enemies[0], id: 'custom-enemy', faction: undefined },
      { ...ALL_STAGES['hl-3'].enemies[1], id: 'hl-3-b', faction: undefined },
      { ...ALL_STAGES['kd-1'].enemies[1], id: 'custom-wu', faction: 'wu' },
    ],
  }
  const syntheticUnits = buildEnemyCombatUnits(syntheticStage)
  const synById = new Map(syntheticUnits.map((u) => [u.generalId, u]))
  assert.equal(synById.get('custom-enemy')?.faction, 'qun')
  assert.equal(synById.get('hl-3-b')?.faction, 'wei')
  assert.equal(synById.get('custom-wu')?.faction, 'wu')
})

test('FACTION_CUTSCENE_THEMES and buildHeroCutsceneEmblem produce expected crests, variants, boss flags, and monolingual labels', () => {
  const expectedCrests: Record<FactionId, string> = {
    shu: 'shu-jade',
    wei: 'wei-cobalt',
    wu: 'wu-crimson',
    qun: 'qun-bronze',
  }

  for (const faction of ['shu', 'wei', 'wu', 'qun'] as const) {
    const theme = FACTION_CUTSCENE_THEMES[faction]
    assert.equal(theme.faction, faction)
    assert.equal(theme.crestId, expectedCrests[faction])
    assert.equal(theme.cssClass, `faction-${faction}`)
    assert.ok(theme.accentColor.startsWith('#'))
    assert.ok(theme.glowColor.length > 0)
    assert.ok(theme.badgeBgColor.length > 0)
    assert.ok(theme.sealBorderColor.startsWith('#'))
    assert.ok(theme.factionLabelVi.trim().length > 0)
    assert.ok(theme.factionLabelEn.trim().length > 0)
    assert.ok(!theme.factionLabelVi.includes('·'))
    assert.ok(!theme.factionLabelEn.includes('·'))

    const emblem = buildHeroCutsceneEmblem({
      faction,
      troopClass: 'cavalry',
      side: 'player',
      isBoss: false,
    })
    assert.equal(emblem.crestId, expectedCrests[faction])
    assert.equal(emblem.cssClass, `faction-${faction}`)
    assert.equal(emblem.isBoss, false)
    assert.equal(emblem.bossLabelVi, 'Thủ Lĩnh')
    assert.equal(emblem.bossLabelEn, 'Boss')
    assert.equal(emblem.calligraphyVariant, 'imperial-seal')
  }

  // Boss always receives imperial-seal; strategist receives ink-brush
  const luBuBoss = buildHeroCutsceneEmblem({
    generalId: 'lu-bo',
    faction: 'qun',
    troopClass: 'cavalry',
    side: 'enemy',
    isBoss: true,
  })
  assert.equal(luBuBoss.isBoss, true)
  assert.equal(luBuBoss.calligraphyVariant, 'imperial-seal')
  assert.equal(luBuBoss.crestId, 'qun-bronze')

  const strategistEmblem = buildHeroCutsceneEmblem({
    generalId: 'gian-ung',
    troopClass: 'strategist',
    side: 'player',
  })
  assert.equal(strategistEmblem.faction, 'shu')
  assert.equal(strategistEmblem.crestId, 'shu-jade')
  assert.equal(strategistEmblem.calligraphyVariant, 'ink-brush')

  // Fallback cases without explicit faction
  const weiFallback = buildHeroCutsceneEmblem({
    generalId: 'hl-3-b',
    troopClass: 'spearman',
    side: 'enemy',
  })
  assert.equal(weiFallback.faction, 'wei')
  assert.equal(weiFallback.crestId, 'wei-cobalt')

  const playerFallback = buildHeroCutsceneEmblem({
    troopClass: 'archer',
    side: 'player',
  })
  assert.equal(playerFallback.faction, 'shu')
  assert.equal(playerFallback.calligraphyVariant, 'ink-brush')

  const enemyFallback = buildHeroCutsceneEmblem({
    troopClass: 'infantry',
    side: 'enemy',
  })
  assert.equal(enemyFallback.faction, 'qun')
  assert.equal(enemyFallback.calligraphyVariant, 'banner-crest')
})

test('UI_COPY battle quick-mute and detailed battle log strings are strictly monolingual and non-empty', () => {
  const viBattle = getCopy('vi').battle
  const enBattle = getCopy('en').battle

  const viStrings = [
    viBattle.muteBtn,
    viBattle.muteTip,
    viBattle.unmuteTip,
    viBattle.detailedLogTitle,
    viBattle.showLogBtn(12),
    viBattle.hideLogBtn(12),
    viBattle.emptyLogText,
    viBattle.eventSkillTag,
    viBattle.eventCritTag,
    viBattle.eventStunTag,
    viBattle.eventRoundLabel(4),
  ]

  const enStrings = [
    enBattle.muteBtn,
    enBattle.muteTip,
    enBattle.unmuteTip,
    enBattle.detailedLogTitle,
    enBattle.showLogBtn(12),
    enBattle.hideLogBtn(12),
    enBattle.emptyLogText,
    enBattle.eventSkillTag,
    enBattle.eventCritTag,
    enBattle.eventStunTag,
    enBattle.eventRoundLabel(4),
  ]

  for (let i = 0; i < viStrings.length; i++) {
    assert.ok(viStrings[i].trim().length > 0)
    assert.ok(enStrings[i].trim().length > 0)
    assert.notEqual(viStrings[i], enStrings[i])
    assert.ok(!viStrings[i].includes('·'))
    assert.ok(!enStrings[i].includes('·'))
  }

  assert.ok(viBattle.showLogBtn(7).includes('7'))
  assert.ok(viBattle.hideLogBtn(7).includes('7'))
  assert.ok(enBattle.showLogBtn(7).includes('7'))
  assert.ok(enBattle.hideLogBtn(7).includes('7'))
  assert.ok(
    enBattle.showLogBtn(1).includes('1 event') && !enBattle.showLogBtn(1).includes('events'),
  )
  assert.ok(viBattle.eventRoundLabel(3).includes('3'))
  assert.ok(enBattle.eventRoundLabel(3).includes('3'))
})

test('UI_COPY scene loading labels are non-empty, distinct, and strictly monolingual', () => {
  const viScene = getCopy('vi').scene
  const enScene = getCopy('en').scene

  assert.ok(viScene.loadingSceneLabel.trim().length > 0)
  assert.ok(enScene.loadingSceneLabel.trim().length > 0)
  assert.notEqual(viScene.loadingSceneLabel, enScene.loadingSceneLabel)
  assert.ok(!viScene.loadingSceneLabel.includes('·'))
  assert.ok(!enScene.loadingSceneLabel.includes('·'))

  assert.ok(viScene.loadingBattleLabel.trim().length > 0)
  assert.ok(enScene.loadingBattleLabel.trim().length > 0)
  assert.notEqual(viScene.loadingBattleLabel, enScene.loadingBattleLabel)
  assert.ok(!viScene.loadingBattleLabel.includes('·'))
  assert.ok(!enScene.loadingBattleLabel.includes('·'))
})

test('Tavern is included in BUILDING_ORDER and all 4 Tavern heroes have valid monolingual, combat, and emblem data', () => {
  assert.equal(BUILDING_ORDER.length, 7)
  assert.ok(BUILDING_ORDER.includes('tavern'))
  assert.ok(BUILDINGS.tavern)

  const expectedIds = ['dieu-thuyen', 'hoa-da', 'cong-chi', 'van-phuong-khanh']
  assert.equal(TAVERN_HERO_IDS.length, 4)
  for (const id of expectedIds) {
    assert.ok(TAVERN_HERO_IDS.includes(id), `TAVERN_HERO_IDS should include ${id}`)
    const officer = GENERALS[id]
    assert.ok(officer, `GENERALS should contain ${id}`)
    assert.equal(officer.recruitSource, 'tavern')
    assert.ok(typeof officer.requiredSouls === 'number' && officer.requiredSouls > 0)
    assert.ok(['shu', 'wei', 'wu', 'qun'].includes(officer.faction))

    for (const field of [
      officer.nameVi,
      officer.nameEn,
      officer.titleVi,
      officer.titleEn,
      officer.skill.nameVi,
      officer.skill.nameEn,
      officer.skill.descriptionVi,
      officer.skill.descriptionEn,
    ]) {
      assert.ok(field.trim().length > 0)
      assert.ok(!field.includes('·'))
    }

    const emblem = buildHeroCutsceneEmblem({
      generalId: officer.id,
      faction: officer.faction,
      troopClass: officer.troopClass,
      side: 'player',
      isBoss: false,
    })
    assert.equal(emblem.faction, officer.faction)
    assert.equal(emblem.cssClass, `faction-${officer.faction}`)

    const simUnit = makeUnit({
      uid: `player:${officer.id}`,
      generalId: officer.id,
      faction: officer.faction,
      nameVi: officer.nameVi,
      nameEn: officer.nameEn,
      troopClass: officer.troopClass,
      morale: 100,
      troops: 260,
      maxTroops: 400,
      strategyAtk: 220,
      tacticAtk: 210,
      skill: officer.skill,
    })
    const ally = makeUnit({
      uid: 'player:quan-binh',
      slot: 0,
      troops: 200,
      maxTroops: 500,
    })
    const foe = makeUnit({
      uid: 'enemy:target',
      side: 'enemy',
      slot: 3,
      morale: 60,
      troops: 900,
      maxTroops: 900,
    })
    const sim = simulateBattle([simUnit, ally], [foe], 'tavern-combat-check', 77)
    const skillEvent = sim.events.find((ev) => ev.actorUid === simUnit.uid && ev.kind === 'skill')
    assert.ok(skillEvent, `${id} should trigger their signature skill in simulateBattle`)
    assert.equal(skillEvent.skillNameVi, officer.skill.nameVi)
    assert.equal(skillEvent.skillNameEn, officer.skill.nameEn)
  }
})

test('TAVERN_TALK enforces Silver cost, is deterministic via createSeededRng, scales with Tavern level, and rewards duplicates', () => {
  const initial = createInitialState()
  assert.equal(getTavernTalkCost(3), TAVERN_TALK_SILVER_COST)
  assert.ok(getTavernTalkCost(15) <= getTavernTalkCost(3))

  // Insufficient silver leaves state unchanged
  const broke = { ...initial, silver: TAVERN_TALK_SILVER_COST - 1 }
  assert.equal(gameReducer(broke, { type: 'TAVERN_TALK', seed: 11 }), broke)

  // Same seed yields byte-for-byte identical deterministic outcome
  const talkA = gameReducer(initial, { type: 'TAVERN_TALK', seed: 2025 })
  const talkB = gameReducer(initial, { type: 'TAVERN_TALK', seed: 2025 })
  assert.deepEqual(talkA, talkB)

  assert.equal(talkA.tavernTalkCount, 1)
  assert.equal(talkA.silver, initial.silver - getTavernTalkCost(initial.buildings.tavern))

  const soulEntries = Object.entries(talkA.heroSouls)
  assert.equal(soulEntries.length, 1)
  const [metHeroId, gainedSouls] = soulEntries[0]
  assert.ok(TAVERN_HERO_IDS.includes(metHeroId))
  assert.ok(gainedSouls >= 1 && gainedSouls <= 3)

  const logEntry = talkA.activityLog[0]
  assert.ok(logEntry.textVi.includes(GENERALS[metHeroId].nameVi))
  assert.ok(logEntry.textEn.includes(GENERALS[metHeroId].nameEn))
  assert.ok(!logEntry.textVi.includes('·'))
  assert.ok(!logEntry.textEn.includes('·'))

  // Higher Tavern level stays deterministic and yields 1..3 souls
  const highLevelTavern = {
    ...initial,
    buildings: { ...initial.buildings, tavern: 25 },
  }
  const highTalk = gameReducer(highLevelTavern, { type: 'TAVERN_TALK', seed: 99 })
  const highTotalSouls = Object.values(highTalk.heroSouls).reduce((sum, n) => sum + n, 0)
  assert.ok(highTotalSouls >= 1 && highTotalSouls <= 3)

  // Duplicate encounter when already owning metHeroId grants bonus Merit + Silver refund
  const owningMetHero = {
    ...initial,
    generals: {
      ...initial.generals,
      [metHeroId]: {
        id: metHeroId,
        level: 1,
        exp: 0,
        currentTroops: getGeneralMaxTroops(metHeroId, 1),
        equipment: {},
      },
    },
  }
  const duplicateTalk = gameReducer(owningMetHero, { type: 'TAVERN_TALK', seed: 2025 })
  const talkCost = getTavernTalkCost(owningMetHero.buildings.tavern)
  assert.ok(duplicateTalk.merit > owningMetHero.merit, 'Duplicate encounter awards bonus Merit')
  assert.ok(
    duplicateTalk.silver > owningMetHero.silver - talkCost,
    'Duplicate encounter refunds partial Silver',
  )
  assert.ok(
    duplicateTalk.silver < owningMetHero.silver,
    'Duplicate refund must stay below talk cost',
  )
  assert.ok((duplicateTalk.heroSouls[metHeroId] ?? 0) >= 1)
  assert.ok(!duplicateTalk.activityLog[0].textVi.includes('·'))
  assert.ok(!duplicateTalk.activityLog[0].textEn.includes('·'))
})

test('EXCHANGE_HERO_SOULS validates soul threshold, deducts souls, recruits officer, and allows formation deployment', () => {
  const initial = createInitialState()
  const targetId = 'dieu-thuyen'
  const required = GENERALS[targetId].requiredSouls ?? 10

  // Insufficient souls or invalid targets do not mutate state
  assert.equal(gameReducer(initial, { type: 'EXCHANGE_HERO_SOULS', generalId: targetId }), initial)
  const almostReady = { ...initial, heroSouls: { [targetId]: required - 1 } }
  assert.equal(
    gameReducer(almostReady, { type: 'EXCHANGE_HERO_SOULS', generalId: targetId }),
    almostReady,
  )
  assert.equal(
    gameReducer(almostReady, { type: 'EXCHANGE_HERO_SOULS', generalId: 'quan-binh' }),
    almostReady,
  )

  // RECRUIT_GENERAL refuses Tavern heroes even if listed in unlockedGeneralIds
  const unlockedSneak = {
    ...initial,
    unlockedGeneralIds: [...initial.unlockedGeneralIds, targetId],
  }
  assert.equal(
    gameReducer(unlockedSneak, { type: 'RECRUIT_GENERAL', generalId: targetId }),
    unlockedSneak,
  )

  // Valid EXCHANGE_HERO_SOULS recruits officer at Lv.1, deducts souls, and allows deployment
  const readyState = {
    ...initial,
    heroSouls: { [targetId]: required + 2 },
  }
  const recruited = gameReducer(readyState, { type: 'EXCHANGE_HERO_SOULS', generalId: targetId })
  assert.equal(recruited.heroSouls[targetId], 2)
  assert.ok(recruited.unlockedGeneralIds.includes(targetId))
  assert.deepEqual(recruited.generals[targetId], {
    id: targetId,
    level: 1,
    exp: 0,
    currentTroops: getGeneralMaxTroops(targetId, 1),
    equipment: {},
  })

  // Cannot exchange same hero twice once owned
  const dupExchange = gameReducer(
    { ...recruited, heroSouls: { [targetId]: required + 5 } },
    { type: 'EXCHANGE_HERO_SOULS', generalId: targetId },
  )
  assert.equal(dupExchange.heroSouls[targetId], required + 5)

  // Immediately deployable into unlocked formation slot and built into CombatUnitSnapshot
  const deployed = gameReducer(recruited, {
    type: 'ASSIGN_FORMATION_SLOT',
    formationId: recruited.activeFormationId,
    slot: 7,
    generalId: targetId,
  })
  const units = buildPlayerCombatUnits(deployed)
  const dieuUnit = units.find((u) => u.generalId === targetId)
  assert.ok(dieuUnit, 'Recruited Tavern hero should be deployable into combat')
  assert.equal(dieuUnit.faction, 'qun')
  assert.equal(dieuUnit.skill.id, 'me-hoac')
})

test('migrateLoadedState and loadGameState migrate legacy v1 saves lacking tavern, heroSouls, and tavernTalkCount', () => {
  const legacySave = {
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
    generals: createInitialState().generals,
    unlockedGeneralIds: ['quan-binh', 'chau-thuong', 'gian-ung', 'bui-nguyen-thieu'],
    inventory: createInitialState().inventory,
    nextItemSeq: 4,
    activeFormationId: 'ngu-lan',
    formationLevels: { 'ngu-lan': 3 },
    formationAssignments: createInitialState().formationAssignments,
    techLevels: { 'vat-cong': 4 },
    clearedStageIds: ['kd-1', 'kd-2', 'kd-3', 'kd-4', 'kd-5'],
    activityLog: [],
  }

  const migrated = migrateLoadedState(legacySave)
  assert.equal(migrated.silver, 4250)
  assert.equal(migrated.buildings['main-hall'], 12)
  assert.equal(migrated.buildings.armory, 11)
  assert.equal(migrated.buildings.tavern, 3)
  assert.deepEqual(migrated.heroSouls, {})
  assert.equal(migrated.tavernTalkCount, 0)
  assert.deepEqual(migrated.clearedStageIds, ['kd-1', 'kd-2', 'kd-3', 'kd-4', 'kd-5'])
  assert.equal(migrated.formationLevels['ngu-lan'], 3)
  assert.equal(migrated.techLevels['vat-cong'], 4)

  const prevWindow = (globalThis as { window?: unknown }).window
  try {
    ;(globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (key: string) => (key === STORAGE_KEY ? JSON.stringify(legacySave) : null),
      },
    }
    const loaded = loadGameState()
    assert.equal(loaded.silver, 4250)
    assert.equal(loaded.buildings['main-hall'], 12)
    assert.equal(loaded.buildings.tavern, 3)
    assert.deepEqual(loaded.heroSouls, {})
    assert.equal(loaded.tavernTalkCount, 0)
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window
    } else {
      ;(globalThis as { window?: unknown }).window = prevWindow
    }
  }
})

test('UI_COPY Tavern strings and citadel.dockLabel are strictly monolingual without dual-language bleed or hardcoded 6', () => {
  const viCopy = getCopy('vi')
  const enCopy = getCopy('en')

  assert.ok(!viCopy.citadel.dockLabel.includes('6'))
  assert.ok(!viCopy.citadel.dockLabel.includes('·'))
  assert.ok(!enCopy.citadel.dockLabel.includes('6'))
  assert.ok(!enCopy.citadel.dockLabel.includes('·'))
  assert.notEqual(viCopy.citadel.dockLabel, enCopy.citadel.dockLabel)

  const viTavernStrings = [
    viCopy.buildingModal.trainingGround.tavernSourceBadge,
    viCopy.buildingModal.tavern.parleyTitle,
    viCopy.buildingModal.tavern.parleyDesc('1.800', 2),
    viCopy.buildingModal.tavern.parleyHint(3),
    viCopy.buildingModal.tavern.talkBtn('150'),
    viCopy.buildingModal.tavern.rosterTitle,
    viCopy.buildingModal.tavern.statsLine('Quan Văn', 73, 42, 92),
    viCopy.buildingModal.tavern.skillPrefix,
    viCopy.buildingModal.tavern.soulsLabel(4, 10),
    viCopy.buildingModal.tavern.exchangeBtn(10),
    viCopy.buildingModal.tavern.recruitedBadge,
    viCopy.buildingModal.tavern.progressAria('Điêu Thuyền', 4, 10),
    viCopy.toasts.tavernTalkSuccess,
    viCopy.toasts.tavernTalkNotEnoughSilver,
    viCopy.toasts.tavernRecruitSuccess('Điêu Thuyền'),
  ]

  const enTavernStrings = [
    enCopy.buildingModal.trainingGround.tavernSourceBadge,
    enCopy.buildingModal.tavern.parleyTitle,
    enCopy.buildingModal.tavern.parleyDesc('1,800', 2),
    enCopy.buildingModal.tavern.parleyHint(3),
    enCopy.buildingModal.tavern.talkBtn('150'),
    enCopy.buildingModal.tavern.rosterTitle,
    enCopy.buildingModal.tavern.statsLine('Strategist', 73, 42, 92),
    enCopy.buildingModal.tavern.skillPrefix,
    enCopy.buildingModal.tavern.soulsLabel(4, 10),
    enCopy.buildingModal.tavern.exchangeBtn(10),
    enCopy.buildingModal.tavern.recruitedBadge,
    enCopy.buildingModal.tavern.progressAria('Diao Chan', 4, 10),
    enCopy.toasts.tavernTalkSuccess,
    enCopy.toasts.tavernTalkNotEnoughSilver,
    enCopy.toasts.tavernRecruitSuccess('Diao Chan'),
  ]

  for (let i = 0; i < viTavernStrings.length; i++) {
    assert.ok(viTavernStrings[i].trim().length > 0)
    assert.ok(enTavernStrings[i].trim().length > 0)
    assert.notEqual(viTavernStrings[i], enTavernStrings[i])
    assert.ok(
      !viTavernStrings[i].includes('·'),
      `Unexpected '·' in vi string: ${viTavernStrings[i]}`,
    )
    assert.ok(
      !enTavernStrings[i].includes('·'),
      `Unexpected '·' in en string: ${enTavernStrings[i]}`,
    )
  }
})

test('BUILDINGS.tavern upgrades obey Main Keep cap, talk cost floors at 90, and migrateLoadedState preserves valid Tavern data', () => {
  const tavernDef = BUILDINGS.tavern
  assert.equal(tavernDef.nameVi, 'Tửu Quán')
  assert.equal(tavernDef.nameEn, 'Tavern')
  assert.equal(tavernDef.maxLevel, 40)
  for (const text of [
    tavernDef.nameVi,
    tavernDef.nameEn,
    tavernDef.categoryVi,
    tavernDef.categoryEn,
    tavernDef.descriptionVi,
    tavernDef.descriptionEn,
  ]) {
    assert.ok(text.trim().length > 0)
    assert.ok(!text.includes('·'))
  }

  assert.equal(getTavernTalkCost(1), 150)
  assert.equal(getTavernTalkCost(8), 140)
  assert.equal(getTavernTalkCost(40), 90)

  let state = { ...createInitialState(), silver: 2000 }
  state = gameReducer(state, { type: 'UPGRADE_BUILDING', buildingId: 'tavern' })
  assert.equal(state.buildings.tavern, 4)
  state = gameReducer(state, { type: 'UPGRADE_BUILDING', buildingId: 'tavern' })
  assert.equal(state.buildings.tavern, 5)
  state = gameReducer(state, { type: 'UPGRADE_BUILDING', buildingId: 'tavern' })
  assert.equal(state.buildings.tavern, 5, 'Tavern level cannot exceed Main Keep level')

  const migratedExisting = migrateLoadedState({
    ...state,
    buildings: { ...state.buildings, tavern: 7 },
    heroSouls: { 'dieu-thuyen': 5, 'hoa-da': -2, bad: Number.NaN },
    tavernTalkCount: 4,
  })
  assert.equal(migratedExisting.buildings.tavern, 7)
  assert.deepEqual(migratedExisting.heroSouls, { 'dieu-thuyen': 5 })
  assert.equal(migratedExisting.tavernTalkCount, 4)
})

test('generated public/models/**/*.glb assets have valid glTF2 binary headers, PBR textures, animations (characters), and Meshopt tiers (buildings)', (t) => {
  const testDir = path.dirname(fileURLToPath(import.meta.url))
  const modelsDir = path.resolve(testDir, '..', 'public', 'models')
  const collectGlbs = (dir: string): string[] => {
    if (!existsSync(dir)) return []
    const found: string[] = []
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) found.push(...collectGlbs(full))
      else if (entry.isFile() && entry.name.endsWith('.glb')) found.push(full)
    }
    return found.sort()
  }

  const charDir = path.join(modelsDir, 'characters')
  const buildingDir = path.join(modelsDir, 'buildings')
  const envDir = path.join(modelsDir, 'environment')
  const legacyCharGlbs = existsSync(modelsDir)
    ? readdirSync(modelsDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.glb'))
        .map((entry) => path.join(modelsDir, entry.name))
    : []
  const charGlbs = [...legacyCharGlbs, ...collectGlbs(charDir)]
  const buildingGlbs = collectGlbs(buildingDir)
  const envGlbs = collectGlbs(envDir)

  if (charGlbs.length === 0 && buildingGlbs.length === 0 && envGlbs.length === 0) {
    t.skip('public/models/**/*.glb files are git-ignored and generated in deploy-pages.yml')
    return
  }

  for (const glbPath of charGlbs) {
    const fileName = path.relative(modelsDir, glbPath)
    const buf = readFileSync(glbPath)

    assert.ok(buf.byteLength > 10_000, `${fileName} should be non-trivial`)
    assert.ok(
      buf.byteLength < 5 * 1024 * 1024,
      `${fileName} (${buf.byteLength} bytes) should stay under 5 MB`,
    )
    assert.equal(buf.toString('ascii', 0, 4), 'glTF')
    assert.equal(buf.readUInt32LE(4), 2)
    assert.equal(buf.readUInt32LE(8), buf.byteLength)

    const jsonChunkLength = buf.readUInt32LE(12)
    assert.equal(buf.readUInt32LE(16), 0x4e4f534a, `${fileName} first GLB chunk must be JSON`)
    const gltfJson = JSON.parse(buf.toString('utf8', 20, 20 + jsonChunkLength)) as {
      nodes: Array<{ name?: string }>
      images?: unknown[]
      textures?: unknown[]
      animations: Array<{ name?: string; channels?: unknown[]; samplers?: unknown[] }>
    }

    assert.ok((gltfJson.images?.length ?? 0) >= 3, `${fileName} should embed PBR texture images`)
    assert.ok((gltfJson.textures?.length ?? 0) >= 3, `${fileName} should define PBR textures`)

    const animByName = new Map(gltfJson.animations.map((a) => [a.name, a]))
    const availableNames = gltfJson.animations.map((a) => a.name ?? '').filter(Boolean)
    for (const category of CHARACTER_ANIMATION_CLIPS) {
      const matchedNames = collectCategoryClipNames(availableNames, category)
      assert.ok(
        matchedNames.length > 0,
        `${fileName} missing animation clip(s) for category: ${category}`,
      )
      for (const clipName of matchedNames) {
        const clip = animByName.get(clipName)
        assert.ok(clip, `${fileName} missing animation clip: ${clipName}`)
        assert.ok((clip.channels?.length ?? 0) > 0, `${clipName} must have animation channels`)
        assert.ok((clip.samplers?.length ?? 0) > 0, `${clipName} must have animation samplers`)
      }
    }

    const nodeNames = gltfJson.nodes.map((n) => n.name ?? '')
    const hasExclusiveLods =
      nodeNames.some((n) => n === 'LOD0_High' || n.startsWith('LOD0_')) &&
      nodeNames.some((n) => n === 'LOD1_Medium' || n.startsWith('LOD1_')) &&
      nodeNames.some((n) => n === 'LOD2_Low' || n.startsWith('LOD2_'))
    const hasAdditiveLods =
      nodeNames.some((n) => n.endsWith('_LOD0')) &&
      nodeNames.some((n) => n.endsWith('_LOD1')) &&
      nodeNames.some((n) => n.endsWith('_Core'))
    assert.ok(
      hasExclusiveLods || hasAdditiveLods,
      `${fileName} expected exclusive (LOD0_High/LOD1_Medium/LOD2_Low) or additive (_LOD0/_LOD1/_Core) LOD nodes`,
    )
  }

  for (const glbPath of [...buildingGlbs, ...envGlbs]) {
    const fileName = path.relative(modelsDir, glbPath)
    const buf = readFileSync(glbPath)

    assert.ok(buf.byteLength > 10_000, `${fileName} should be non-trivial`)
    assert.ok(
      buf.byteLength < 4.5 * 1024 * 1024,
      `${fileName} (${buf.byteLength} bytes) should stay under 4.5 MB`,
    )
    assert.equal(buf.toString('ascii', 0, 4), 'glTF')
    assert.equal(buf.readUInt32LE(4), 2)
    assert.equal(buf.readUInt32LE(8), buf.byteLength)

    const jsonChunkLength = buf.readUInt32LE(12)
    assert.equal(buf.readUInt32LE(16), 0x4e4f534a, `${fileName} first GLB chunk must be JSON`)
    const gltfJson = JSON.parse(buf.toString('utf8', 20, 20 + jsonChunkLength)) as {
      extensionsRequired?: string[]
      nodes: Array<{ name?: string }>
      images?: unknown[]
      textures?: unknown[]
    }

    assert.ok(
      gltfJson.extensionsRequired?.includes('EXT_meshopt_compression'),
      `${fileName} must use EXT_meshopt_compression`,
    )
    assert.ok((gltfJson.images?.length ?? 0) >= 1, `${fileName} should embed PBR texture images`)
    assert.ok((gltfJson.textures?.length ?? 0) >= 1, `${fileName} should define PBR textures`)
    const nodeNames = gltfJson.nodes.map((n) => n.name ?? '')
    assert.ok(
      nodeNames.some((n) => classifyBuildingPart(n) === 'core'),
      `${fileName} must contain a Core mesh node`,
    )
  }
})

test('characterModels LOD classifiers behave deterministically across tiers', () => {
  assert.equal(classifyGlbNodeLod('BladeOuterLeft_Core'), 'core')
  assert.equal(classifyGlbNodeLod('CyanEyeLeft_LOD1'), 'lod1')
  assert.equal(classifyGlbNodeLod('SmokeWisp1Left_LOD0'), 'lod0')

  assert.equal(shouldShowGlbNodeForLod('BladeOuterLeft_Core', 'low'), true)
  assert.equal(shouldShowGlbNodeForLod('CyanEyeLeft_LOD1', 'low'), false)
  assert.equal(shouldShowGlbNodeForLod('CyanEyeLeft_LOD1', 'medium'), true)
  assert.equal(shouldShowGlbNodeForLod('SmokeWisp1Left_LOD0', 'medium'), false)
  assert.equal(shouldShowGlbNodeForLod('SmokeWisp1Left_LOD0', 'high'), true)

  assert.equal(classifyExclusiveLodNode('LOD0_High'), 'high')
  assert.equal(classifyExclusiveLodNode('LOD1_Medium'), 'medium')
  assert.equal(classifyExclusiveLodNode('LOD2_Low'), 'low')
  assert.equal(classifyExclusiveLodNode('Armature'), null)

  assert.equal(shouldShowExclusiveLodNode('LOD0_High', 'high'), true)
  assert.equal(shouldShowExclusiveLodNode('LOD0_High', 'medium'), false)
  assert.equal(shouldShowExclusiveLodNode('LOD1_Medium', 'medium'), true)
  assert.equal(shouldShowExclusiveLodNode('LOD1_Medium', 'low'), false)
  assert.equal(shouldShowExclusiveLodNode('LOD2_Low', 'low'), true)
  assert.equal(shouldShowExclusiveLodNode('Armature', 'low'), true)

  assert.equal(shouldCastShadowForGlbNode('BladeOuterLeft_Core', 'low'), true)
  assert.equal(shouldCastShadowForGlbNode('HoodCrest_LOD1', 'medium'), false)
  assert.equal(shouldCastShadowForGlbNode('HoodCrest_LOD1', 'high'), true)
  assert.equal(shouldCastShadowForGlbNode('SlashArc_Core', 'high'), false)
  assert.equal(shouldCastShadowForGlbNode('AuraRay_Left0_LOD1', 'high'), false)
  assert.equal(shouldCastShadowForGlbNode('GroundShadow_Disc_LOD1', 'high'), false)
})

test('resolveShowcaseBattle produces deterministic BattleResult with generic or provided showcase boss and zero rewards', () => {
  const state = createInitialState()
  const simA = resolveShowcaseBattle(state, 42)
  const simB = resolveShowcaseBattle(state, 42)

  assert.equal(simA.stageId, SHOWCASE_BATTLE_STAGE_ID)
  assert.deepEqual(simA, simB)
  assert.ok(simA.events.length > 0)
  assert.equal(simA.rewards.silver, 0)
  assert.equal(simA.rewards.merit, 0)
  assert.equal(simA.rewards.exp, 0)

  const fallbackBoss = simA.initialUnits.find((u) => u.isBoss === true)
  assert.ok(fallbackBoss)
  assert.equal(fallbackBoss.side, 'enemy')
  assert.equal(fallbackBoss.generalId, 'showcase-boss')
  assert.equal(fallbackBoss.glbPath, undefined)

  const customSim = resolveShowcaseBattle(state, 42, {
    id: 'sample-hero',
    glbPath: '/models/sample-hero.glb',
    nameVi: 'Tướng Mẫu',
    nameEn: 'Sample Hero',
    titleVi: 'Bộ binh',
    titleEn: 'Infantry',
  })
  const customBoss = customSim.initialUnits.find((u) => u.isBoss === true)
  assert.ok(customBoss)
  assert.equal(customBoss.generalId, 'sample-hero')
  assert.equal(customBoss.glbPath, '/models/sample-hero.glb')
  assert.equal(customBoss.nameVi, 'Tướng Mẫu')
  assert.equal(customBoss.nameEn, 'Sample Hero')
})

test('character animation categories support 3 variants per category with non-repeating random selection', () => {
  assert.deepEqual(CHARACTER_ANIMATION_CLIPS, ['Idle', 'Move', 'Attack', 'Skill', 'Hit', 'Death'])
  assert.equal(isLoopingAnimationCategory('Idle'), true)
  assert.equal(isLoopingAnimationCategory('Move'), true)
  assert.equal(isLoopingAnimationCategory('Attack'), false)
  assert.equal(isLoopingAnimationCategory('Skill'), false)
  assert.equal(isLoopingAnimationCategory('Hit'), false)
  assert.equal(isLoopingAnimationCategory('Death'), false)

  const all18Clips = CHARACTER_ANIMATION_CLIPS.flatMap((cat) => [
    `${cat}_1`,
    `${cat}_2`,
    `${cat}_3`,
  ])

  for (const category of CHARACTER_ANIMATION_CLIPS) {
    const variants = collectCategoryClipNames(all18Clips, category)
    assert.deepEqual(variants, [`${category}_1`, `${category}_2`, `${category}_3`])

    // Avoiding immediate repeat when lastPlayedName is provided
    const pickedFromRemaining = pickRandomAnimationClipName(
      all18Clips,
      category,
      `${category}_1`,
      () => 0,
    )
    assert.equal(pickedFromRemaining, `${category}_2`)

    const pickedLast = pickRandomAnimationClipName(
      all18Clips,
      category,
      `${category}_2`,
      () => 0.99,
    )
    assert.equal(pickedLast, `${category}_3`)
  }

  // Fallback to legacy un-suffixed single clip
  assert.deepEqual(collectCategoryClipNames(['Idle', 'Attack'], 'Idle'), ['Idle'])
  assert.equal(
    pickRandomAnimationClipName(['Idle', 'Attack'], 'Idle', 'Idle', () => 0),
    'Idle',
  )
  assert.equal(pickRandomAnimationClipName(['Idle'], 'Death'), null)
})

test('showcase model metadata resolves dynamically from generated manifest entries, auto-cycle excludes Hit/Death with 3s delay, and frame controls omit f suffix', () => {
  const localizedMeta = resolveShowcaseModelMeta({
    id: 'sample-hero',
    glbPath: '/models/sample-hero.glb',
    nameVi: 'Anh Hùng Mẫu',
    nameEn: 'Sample Hero',
    titleVi: 'Bộ binh',
    titleEn: 'Infantry',
  })
  assert.equal(localizedMeta.nameVi, 'Anh Hùng Mẫu')
  assert.equal(localizedMeta.nameEn, 'Sample Hero')
  assert.equal(localizedMeta.titleVi, 'Bộ binh')
  assert.equal(localizedMeta.titleEn, 'Infantry')

  const slugFallbackMeta = resolveShowcaseModelMeta({
    id: 'iron-vanguard',
    glbPath: '/models/iron-vanguard.glb',
  })
  assert.equal(slugFallbackMeta.nameVi, 'Iron Vanguard')
  assert.equal(slugFallbackMeta.nameEn, 'Iron Vanguard')
  assert.equal(slugFallbackMeta.titleVi, 'GLB')
  assert.equal(slugFallbackMeta.titleEn, 'GLB')

  assert.equal(SHOWCASE_AUTO_CYCLE_MS, 3000)
  assert.deepEqual(SHOWCASE_AUTO_CYCLE_CLIPS, ['Idle', 'Move', 'Attack', 'Skill'])
  assert.equal(isShowcaseAutoCycleClip('Idle'), true)
  assert.equal(isShowcaseAutoCycleClip('Move'), true)
  assert.equal(isShowcaseAutoCycleClip('Attack'), true)
  assert.equal(isShowcaseAutoCycleClip('Skill'), true)
  assert.equal(isShowcaseAutoCycleClip('Hit'), false)
  assert.equal(isShowcaseAutoCycleClip('Death'), false)

  for (const current of CHARACTER_ANIMATION_CLIPS) {
    for (const roll of [0, 0.34, 0.67, 0.99]) {
      const next = pickNextShowcaseAutoClip(current, () => roll)
      assert.ok(SHOWCASE_AUTO_CYCLE_CLIPS.includes(next))
      assert.notEqual(next, 'Hit')
      assert.notEqual(next, 'Death')
      if (isShowcaseAutoCycleClip(current)) {
        assert.notEqual(next, current)
      }
    }
  }

  for (const lang of ['vi', 'en'] as const) {
    const sc = getCopy(lang).showcase
    assert.equal(sc.prevFrameBtn, '◀ 1')
    assert.equal(sc.nextFrameBtn, '1 ▶')
    assert.equal(sc.frameStatus('Attack_1', 12, 46), 'Attack_1 · 12/46')
    assert.equal(sc.frameStatus('', 0, 24), '0/24')
    assert.ok(!sc.prevFrameBtn.includes('f'))
    assert.ok(!sc.nextFrameBtn.includes('f'))
    assert.ok(!sc.frameStatus('Idle_1', 5, 48).includes('f'))
  }
})

test('flail Verlet physics obeys gravity, link length conservation, inertia, floor collision, and torso clearance', () => {
  const lengths = [0.165, 0.151, 0.19] as const
  const baseParams = {
    lengths,
    scale: 1,
    floorY: 0,
    bodyCenterX: 0,
    bodyCenterZ: 0,
    bodyMinY: 0.18,
    bodyMaxY: 1.65,
    bodyRadius: 0.31,
    handleDir: { x: -1, y: 0, z: 0 },
  }

  // 1. Released horizontally at y=1.2, gravity swings the heavy ball downward while preserving link lengths
  const state = createFlailVerletState(
    { x: -0.65, y: 1.2, z: 0 },
    { x: -0.65 - lengths[0], y: 1.2, z: 0 },
    { x: -0.65 - lengths[0] - lengths[1], y: 1.2, z: 0 },
    { x: -0.65 - lengths[0] - lengths[1] - lengths[2], y: 1.2, z: 0 },
  )

  for (let i = 0; i < 180; i++) {
    stepFlailVerletChain(state, { x: -0.65, y: 1.2, z: 0 }, 1 / 60, baseParams)
  }

  assert.ok(state.pos[1].y < state.pos[0].y, 'Chain_1 should hang below anchor under gravity')
  assert.ok(state.pos[2].y < state.pos[1].y, 'Chain_2 should hang below Chain_1 under gravity')
  assert.ok(state.pos[3].y < state.pos[2].y, 'FlailHead should hang below Chain_2 under gravity')

  for (let i = 0; i < 3; i++) {
    const a = state.pos[i]
    const b = state.pos[i + 1]
    const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
    assert.ok(
      Math.abs(dist - lengths[i]) < 0.004,
      `Link ${i} length should stay conserved (${dist.toFixed(4)} vs ${lengths[i]})`,
    )
  }

  // 2. Rapid forward acceleration (+Z) makes heavy ball lag behind anchor (inertial trail)
  const swingState = createFlailVerletState(
    { x: -0.7, y: 1.1, z: 0 },
    { x: -0.7, y: 1.1 - lengths[0], z: 0 },
    { x: -0.7, y: 1.1 - lengths[0] - lengths[1], z: 0 },
    { x: -0.7, y: 1.1 - lengths[0] - lengths[1] - lengths[2], z: 0 },
  )
  for (let i = 1; i <= 10; i++) {
    stepFlailVerletChain(swingState, { x: -0.7, y: 1.1, z: i * 0.08 }, 1 / 60, baseParams)
  }
  assert.ok(
    swingState.pos[3].z < swingState.pos[0].z - 0.12,
    'Heavy flail ball should trail behind rapidly accelerating handle',
  )

  // 3. Low drop near ground never penetrates floorY + ball clearance
  const dropState = createFlailVerletState(
    { x: -0.7, y: 0.28, z: 0.2 },
    { x: -0.7, y: 0.2, z: 0.2 },
    { x: -0.7, y: 0.1, z: 0.2 },
    { x: -0.7, y: 0.02, z: 0.2 },
  )
  for (let i = 0; i < 60; i++) {
    stepFlailVerletChain(dropState, { x: -0.7, y: 0.22, z: 0.2 }, 1 / 60, baseParams)
  }
  assert.ok(dropState.pos[3].y >= 0.14, 'Flail ball must never sink beneath ground pedestal')

  // 4. Body capsule collision keeps flail ball outside armored torso cylinder
  const bodyState = createFlailVerletState(
    { x: -0.45, y: 1.1, z: 0 },
    { x: -0.25, y: 1.0, z: 0 },
    { x: -0.1, y: 0.9, z: 0 },
    { x: 0.0, y: 0.85, z: 0 },
  )
  stepFlailVerletChain(bodyState, { x: -0.45, y: 1.1, z: 0 }, 1 / 60, baseParams)
  const radialDist = Math.hypot(bodyState.pos[3].x, bodyState.pos[3].z)
  assert.ok(
    radialDist >= baseParams.bodyRadius,
    `Flail ball should stay clear of torso capsule (r=${radialDist.toFixed(3)})`,
  )

  // 5. Active arm thrust flings the flail far outward, then heavy weight damps it back in 1-2 slowing swings
  const heavyState = createFlailVerletState(
    { x: -0.7, y: 1.2, z: 0 },
    { x: -0.7, y: 1.2 - lengths[0], z: 0 },
    { x: -0.7, y: 1.2 - lengths[0] - lengths[1], z: 0 },
    { x: -0.7, y: 1.2 - lengths[0] - lengths[1] - lengths[2], z: 0 },
  )
  let peakForwardFling = 0
  let peakReverseSwing = 0
  let peakSecondForward = 0
  let swingSignFlips = 0
  let prevSign = 0
  for (let i = 1; i <= 120; i++) {
    // Realistic 12-frame forward arm swing arc, then handle brakes and holds steady
    const t = Math.min(1, i / 12)
    const anchorZ = 0.85 * (1 - (1 - t) * (1 - t))
    const anchorY = 1.2 + 0.18 * Math.sin(t * Math.PI)
    stepFlailVerletChain(heavyState, { x: -0.7, y: anchorY, z: anchorZ }, 1 / 60, baseParams)

    if (i > 14) {
      const dz = heavyState.pos[3].z - heavyState.pos[0].z
      if (dz > peakForwardFling && peakReverseSwing === 0) peakForwardFling = dz
      if (peakForwardFling > 0.25 && -dz > peakReverseSwing) {
        peakReverseSwing = -dz
      }
      if (peakReverseSwing > 0.08 && dz > peakSecondForward) {
        peakSecondForward = dz
      }
      if (Math.abs(dz) > 0.03) {
        const sign = dz > 0 ? 1 : -1
        if (prevSign !== 0 && sign !== prevSign) {
          swingSignFlips += 1
        }
        prevSign = sign
      }
    }
  }
  assert.ok(
    peakForwardFling >= 0.44,
    `Flail must fling far outward when the arm thrusts forward (got +${peakForwardFling.toFixed(3)}m)`,
  )
  assert.ok(
    peakReverseSwing >= 0.2 && peakReverseSwing < peakForwardFling * 0.8,
    `First return swing should be shorter/slower than initial fling (reverse=${peakReverseSwing.toFixed(3)}m vs fling=${peakForwardFling.toFixed(3)}m)`,
  )
  assert.ok(
    peakSecondForward <= peakReverseSwing * 0.4,
    `Second swing should decay rapidly under heavy weight (second=${peakSecondForward.toFixed(3)}m vs reverse=${peakReverseSwing.toFixed(3)}m)`,
  )
  assert.ok(
    swingSignFlips >= 1 && swingSignFlips <= 2,
    `Heavy flail should swing back 1-2 times after initial fling (got ${swingSignFlips})`,
  )
  assert.ok(
    Math.abs(heavyState.pos[3].z - heavyState.pos[0].z) < 0.025 &&
      heavyState.pos[3].y < heavyState.pos[0].y - 0.49,
    'Flail ball should settle dead vertical beneath the handle after 1-2 progressively slower swings',
  )
})

test('citadelLocalToWorld transforms SW->NE axial coordinates faithfully with distance preservation', () => {
  assert.equal(CITADEL_AXIS_ROTATION_Y, -Math.PI / 4)

  // Local +Z faces SW toward default camera (-X, +Z in world)
  const sw = citadelLocalToWorld(0, 1.25, 10)
  assert.ok(sw[0] < -7 && sw[2] > 7)
  assert.equal(sw[1], 1.25)
  assert.ok(Math.abs(sw[0] + sw[2]) < 1e-9)

  // Local -Z points NE toward Thành Chính (+X, -Z in world)
  const ne = citadelLocalToWorld(0, 1.55, -10)
  assert.ok(ne[0] > 7 && ne[2] < -7)

  // Local -X points NW (-X, -Z) and local +X points SE (+X, +Z)
  const nw = citadelLocalToWorld(-6, 0.25, 0)
  assert.ok(nw[0] < -4 && nw[2] < -4)
  const se = citadelLocalToWorld(6, 0.25, 0)
  assert.ok(se[0] > 4 && se[2] > 4)

  // Planar distance is preserved across arbitrary local coordinates
  const sample = citadelLocalToWorld(-4.7, 1.4, -5.7)
  assert.ok(Math.abs(Math.hypot(sample[0], sample[2]) - Math.hypot(-4.7, -5.7)) < 1e-9)

  // Default camera stays on SW side of default target looking NE
  assert.ok(DEFAULT_CITADEL_CAMERA[0] < DEFAULT_CITADEL_TARGET[0])
  assert.ok(DEFAULT_CITADEL_CAMERA[2] > DEFAULT_CITADEL_TARGET[2])
})

test('CITADEL_BUILDING_PADS maps canonical 20 buildings (7 active + 13 expansion: 6/2/4/4/4) with zero overlap and synced BUILDING_POSITIONS', () => {
  const activePads = CITADEL_BUILDING_PADS.filter((p) => p.status === 'active')
  assert.equal(activePads.length, BUILDING_ORDER.length)
  assert.equal(activePads.length, 7)
  assert.equal(EXPANSION_BUILDING_PADS.length, 13)
  assert.equal(CITADEL_BUILDING_PADS.length, 20)

  // Unique slot IDs and slugs, exact BUILDING_ORDER coverage
  const slotIds = new Set(CITADEL_BUILDING_PADS.map((p) => p.slotId))
  assert.equal(slotIds.size, 20)
  const slugs = new Set(CITADEL_BUILDING_PADS.map((p) => p.slug))
  assert.equal(slugs.size, 20)

  for (const buildingId of BUILDING_ORDER) {
    const pad = ACTIVE_BUILDING_PADS[buildingId]
    assert.ok(pad, `Missing active pad for ${buildingId}`)
    assert.equal(pad.buildingId, buildingId)
    assert.equal(pad.rotationY, CITADEL_AXIS_ROTATION_Y)
    assert.deepEqual(BUILDING_POSITIONS[buildingId], [...pad.worldPos])
    const expectedWorld = citadelLocalToWorld(pad.localPos[0], pad.localPos[1], pad.localPos[2])
    assert.deepEqual(BUILDING_POSITIONS[buildingId], expectedWorld)
  }

  // Exact canonical zone breakdown: 6 Upper Terrace, 2 Ceremonial Spine, 4 Lower NW, 4 Lower SE, 4 Outer
  const countZone = (pred: (zone: string) => boolean) =>
    CITADEL_BUILDING_PADS.filter((p) => pred(p.zone)).length
  assert.equal(
    countZone((z) => z.startsWith('upper-')),
    6,
  )
  assert.equal(
    countZone((z) => z === 'ceremonial-spine'),
    2,
  )
  assert.equal(
    countZone((z) => z === 'lower-nw'),
    4,
  )
  assert.equal(
    countZone((z) => z === 'lower-se'),
    4,
  )
  assert.equal(
    countZone((z) => z === 'outer'),
    4,
  )

  // Canonical active & special expansion placements
  assert.equal(ACTIVE_BUILDING_PADS['main-hall'].zone, 'upper-center')
  assert.equal(ACTIVE_BUILDING_PADS['main-hall'].localPos[0], 0)
  assert.ok(ACTIVE_BUILDING_PADS['main-hall'].localPos[2] < 0)
  assert.equal(ACTIVE_BUILDING_PADS['strategy-hall'].zone, 'upper-nw')
  assert.ok(ACTIVE_BUILDING_PADS['strategy-hall'].localPos[0] < 0)
  assert.equal(ACTIVE_BUILDING_PADS['training-ground'].zone, 'upper-se')
  assert.ok(ACTIVE_BUILDING_PADS['training-ground'].localPos[0] > 0)
  assert.equal(ACTIVE_BUILDING_PADS.barracks.zone, 'upper-se')
  assert.equal(ACTIVE_BUILDING_PADS.armory.zone, 'lower-nw')
  assert.equal(ACTIVE_BUILDING_PADS.tavern.zone, 'lower-nw')
  assert.equal(ACTIVE_BUILDING_PADS.market.zone, 'lower-se')
  assert.deepEqual(
    CITADEL_PADS_BY_SLUG['trial-tower'].localPos,
    CITADEL_LANDMARK_ANCHORS['central-dais'].localPos,
  )
  assert.equal(CITADEL_PADS_BY_SLUG['general-statue'].zone, 'ceremonial-spine')

  // Verify zero footprint overlap and >= 2.8m center spacing across all 20 pads + non-host landmarks
  const occupancyBoxes = [
    ...CITADEL_BUILDING_PADS.map((p) => ({
      id: p.slotId,
      lx: p.localPos[0],
      lz: p.localPos[2],
      halfW: p.footprint[0] * 0.5,
      halfD: p.footprint[1] * 0.5,
    })),
    ...Object.values(CITADEL_LANDMARK_ANCHORS)
      .filter((lm) => lm.id !== 'central-dais')
      .map((lm) => ({
        id: lm.id,
        lx: lm.localPos[0],
        lz: lm.localPos[2],
        halfW: lm.footprint[0] * 0.5,
        halfD: lm.footprint[1] * 0.5,
      })),
  ]

  for (let i = 0; i < occupancyBoxes.length; i++) {
    for (let j = i + 1; j < occupancyBoxes.length; j++) {
      const a = occupancyBoxes[i]
      const b = occupancyBoxes[j]
      const centerDist = Math.hypot(a.lx - b.lx, a.lz - b.lz)
      assert.ok(
        centerDist >= 2.8,
        `Anchors ${a.id} and ${b.id} are too close (${centerDist.toFixed(2)} < 2.8)`,
      )
      const overlapsX = Math.abs(a.lx - b.lx) < a.halfW + b.halfW + 0.45
      const overlapsZ = Math.abs(a.lz - b.lz) < a.halfD + b.halfD + 0.45
      assert.equal(
        overlapsX && overlapsZ,
        false,
        `Anchors ${a.id} and ${b.id} footprints overlap or lack 0.45m walkway buffer`,
      )
    }
  }

  // Derived landmark/ambience anchors stay finite and synced (central-dais replaces dinh-bat-giac)
  const expectedLandmarkIds = [
    'central-dais',
    'dinh-dong',
    'east-rockery-pond',
    'nhat-quy',
    'qilin-nw',
    'qilin-se',
    'se-lakeside-pavilion',
  ]
  assert.deepEqual(Object.keys(CITADEL_LANDMARK_ANCHORS).sort(), expectedLandmarkIds)
  for (const lm of Object.values(CITADEL_LANDMARK_ANCHORS)) {
    assert.deepEqual(
      [...lm.worldPos],
      citadelLocalToWorld(lm.localPos[0], lm.localPos[1], lm.localPos[2]),
    )
    assert.ok(lm.worldPos.every(Number.isFinite))
  }
  assert.equal(CITADEL_LANDMARK_ANCHORS['central-dais'].localPos[0], 0)
  assert.equal(
    CITADEL_LANDMARK_ANCHORS['qilin-nw'].localPos[0],
    -CITADEL_LANDMARK_ANCHORS['qilin-se'].localPos[0],
  )
  assert.equal(
    CITADEL_LANDMARK_ANCHORS['qilin-nw'].localPos[2],
    CITADEL_LANDMARK_ANCHORS['qilin-se'].localPos[2],
  )
  assert.equal(CITADEL_GUARD_ROUTES.length, 4)
  assert.equal(CITADEL_LANTERN_POSITIONS.length, 6)
  for (const pos of CITADEL_LANTERN_POSITIONS) {
    assert.ok(pos.every(Number.isFinite))
  }

  // Focus camera offset remains finite on SW side looking NE
  assert.ok(CITADEL_FOCUS_CAMERA_OFFSET.every(Number.isFinite))
  assert.ok(CITADEL_FOCUS_CAMERA_OFFSET[0] < 0)
  assert.ok(CITADEL_FOCUS_CAMERA_OFFSET[1] > 0)
  assert.ok(CITADEL_FOCUS_CAMERA_OFFSET[2] > 0)

  // Zone <-> surfaceKind consistency and expansion pad null buildingId
  for (const pad of CITADEL_BUILDING_PADS) {
    const expectedSurface = pad.zone.startsWith('upper-')
      ? 'marble'
      : pad.zone === 'ceremonial-spine'
        ? 'stone'
        : pad.zone === 'outer'
          ? 'shore'
          : 'turf'
    assert.equal(pad.surfaceKind, expectedSurface, `Pad ${pad.slotId} surfaceKind mismatch`)
    if (pad.status === 'expansion') {
      assert.equal(pad.buildingId, null)
    }
  }
})

test('3-manifest environment normalizer, kit transforms, and seasonal tree archetypes resolve deterministically', () => {
  assert.deepEqual(ENVIRONMENT_KIT_IDS, [
    'wall-kit-4sided',
    'upper-terrace',
    'ceremonial-spine',
    'courtyard-landmarks',
    'cliffs-and-karst',
    'seasonal-trees-kit',
  ])
  for (const kitId of ENVIRONMENT_KIT_IDS) {
    const t = ENVIRONMENT_KIT_TRANSFORMS[kitId]
    assert.ok(t, `Missing transform for ${kitId}`)
    assert.equal(t.position.length, 3)
    assert.ok(t.position.every(Number.isFinite))
  }

  const normalized = normalizeEnvironmentManifest([
    {
      id: 'wall-kit-4sided',
      nameVi: 'Tường Thành 4 Mặt',
      nameEn: '4-Sided Curtain Wall Kit',
      hasSnow: true,
      lods: {
        low: { glbPath: '/models/environment/wall-kit-4sided/wall-kit-4sided.low.glb' },
        high: { glbDriveId: 'drive-high' },
      },
    },
    null,
    { id: '' },
  ])
  assert.equal(normalized.length, 1)
  assert.equal(normalized[0].kitId, 'wall-kit-4sided')
  assert.equal(normalized[0].hasSnow, true)
  assert.equal(
    normalized[0].lods.high?.glbPath,
    '/models/environment/wall-kit-4sided/wall-kit-4sided.high.glb',
  )
  assert.deepEqual(normalizeEnvironmentManifest({ invalid: true }), [])

  assert.equal(resolveTreeArchetypeForSeason('spring', 'blossom'), 'cherry')
  assert.equal(resolveTreeArchetypeForSeason('spring', 'primary'), 'summer')
  assert.equal(resolveTreeArchetypeForSeason('summer', 'blossom'), 'summer')
  assert.equal(resolveTreeArchetypeForSeason('autumn', 'primary'), 'maple')
  assert.equal(resolveTreeArchetypeForSeason('autumn', 'secondary'), 'summer')
  assert.equal(resolveTreeArchetypeForSeason('winter', 'blossom'), 'cherry')
  assert.equal(resolveTreeArchetypeForSeason('winter', 'primary'), 'summer')
})

test('TREE_PLACEMENTS stay finite and clear of all Citadel building pads and landmarks, and SEASON_PALETTES cover all 4 seasons', () => {
  assert.ok(TREE_PLACEMENTS.length >= 12)
  for (const tree of TREE_PLACEMENTS) {
    assert.ok(tree.pos.every(Number.isFinite))
    assert.ok(tree.scale > 0)
    assert.ok(['primary', 'secondary', 'blossom'].includes(tree.variant))

    for (const pad of CITADEL_BUILDING_PADS) {
      const dist = Math.hypot(tree.pos[0] - pad.worldPos[0], tree.pos[2] - pad.worldPos[2])
      const minClearance = Math.max(pad.footprint[0], pad.footprint[1]) * 0.5 + 0.45
      assert.ok(
        dist >= minClearance,
        `Tree at (${tree.pos[0].toFixed(2)}, ${tree.pos[2].toFixed(2)}) encroaches on pad ${pad.slotId} (${dist.toFixed(2)} < ${minClearance.toFixed(2)})`,
      )
    }

    for (const lm of Object.values(CITADEL_LANDMARK_ANCHORS)) {
      const dist = Math.hypot(tree.pos[0] - lm.worldPos[0], tree.pos[2] - lm.worldPos[2])
      const minClearance = Math.max(lm.footprint[0], lm.footprint[1]) * 0.5 + 0.45
      assert.ok(
        dist >= minClearance,
        `Tree at (${tree.pos[0].toFixed(2)}, ${tree.pos[2].toFixed(2)}) encroaches on landmark ${lm.id} (${dist.toFixed(2)} < ${minClearance.toFixed(2)})`,
      )
    }
  }

  assert.deepEqual(Object.keys(SEASON_PALETTES).sort(), [...SEASON_ORDER].sort())
  for (const season of SEASON_ORDER) {
    const p = SEASON_PALETTES[season]
    assert.ok(p.sky.startsWith('#') && p.fog.startsWith('#'))
    assert.ok(p.grass.startsWith('#') && p.water.startsWith('#'))
    assert.ok(p.marble.startsWith('#') && p.stoneWall.startsWith('#'))
    assert.ok(p.sunIntensity > 0 && p.hemiIntensity > 0)
  }
})

test('dual-manifest normalizers handle characters and 3-tier buildings with defaults and invalid input filtering', () => {
  const chars = normalizeCharacterManifest([
    {
      id: '01050003',
      nameVi: 'Diệm Thủ',
      nameEn: 'Flame Guardian',
      titleVi: 'Bộ Binh · Cấp 5',
      titleEn: 'Infantry · Lv. 5',
    },
    { id: '' },
    null,
  ])
  assert.equal(chars.length, 1)
  assert.equal(chars[0].id, '01050003')
  assert.equal(chars[0].glbPath, '/models/characters/01050003/01050003.glb')
  assert.equal(chars[0].nameVi, 'Diệm Thủ')
  assert.deepEqual(normalizeCharacterManifest({ bad: true }), [])

  const buildings = normalizeBuildingManifest([
    {
      id: 'main-hall',
      nameVi: 'Thành Chính',
      nameEn: 'Main Keep',
      titleVi: 'Trung Tâm Triều Chính',
      titleEn: 'Imperial Citadel Keep',
      footprint: [3.9, 2.8],
      hasSnow: true,
      hasCourtyard: true,
      parts: ['Core', 'Courtyard', 'SnowCore', 'SnowCourtyard'],
      blendDriveId: 'blend-123',
      lods: {
        high: {
          glbPath: '/models/buildings/main-hall/main-hall.high.glb',
          relativeGlbPath: '/models/buildings/main-hall/main-hall.high.glb',
          glbDriveId: 'drive-h',
          fileSizeBytes: 2378752,
          vertices: 35312,
          triangles: 18813,
        },
        medium: {
          glbPath: '/models/buildings/main-hall/main-hall.medium.glb',
          glbDriveId: 'drive-m',
          fileSizeBytes: 738732,
          vertices: 16247,
          triangles: 8889,
        },
        low: {
          glbPath: '/models/buildings/main-hall/main-hall.low.glb',
          glbDriveId: 'drive-l',
          fileSizeBytes: 262200,
          vertices: 6384,
          triangles: 3151,
        },
      },
    },
    { id: '   ' },
    42,
  ])

  assert.equal(buildings.length, 1)
  const mh = buildings[0]
  assert.equal(mh.buildingId, 'main-hall')
  assert.deepEqual(mh.footprint, [3.9, 2.8])
  assert.equal(mh.hasSnow, true)
  assert.equal(mh.hasCourtyard, true)
  assert.equal(mh.blendDriveId, 'blend-123')
  assert.equal(mh.lods.high?.relativeGlbPath, 'models/buildings/main-hall/main-hall.high.glb')
  assert.equal(resolveBuildingTierUrl(mh, 'low'), '/models/buildings/main-hall/main-hall.low.glb')
  assert.equal(
    resolveBuildingTierUrl(mh, 'medium'),
    '/models/buildings/main-hall/main-hall.medium.glb',
  )
  assert.equal(resolveBuildingTierUrl(mh, 'high'), '/models/buildings/main-hall/main-hall.high.glb')

  // Minimal entry defaults cleanly
  const minimal = normalizeBuildingManifest([{ id: 'watch-tower' }])
  assert.equal(minimal[0].nameVi, 'Watch Tower')
  assert.equal(minimal[0].nameEn, 'Watch Tower')
  assert.deepEqual(minimal[0].footprint, [2.5, 2.5])
  assert.equal(minimal[0].hasSnow, false)
  assert.equal(minimal[0].hasCourtyard, false)
  assert.equal(resolveBuildingTierUrl(minimal[0], 'low'), null)
})

test('progressive building LOD plan streams low first, halts in low mode, and handles missing tiers', () => {
  assert.deepEqual(resolveProgressiveLodPlan('low'), ['low'])
  assert.deepEqual(resolveProgressiveLodPlan('medium'), ['low', 'medium'])
  assert.deepEqual(resolveProgressiveLodPlan('high'), ['low', 'high'])

  const fullLods = {
    lods: {
      low: { glbPath: '/a.low.glb' },
      medium: { glbPath: '/a.medium.glb' },
      high: { glbPath: '/a.high.glb' },
    },
  }
  assert.deepEqual(resolveAvailableLodPlan(fullLods, 'low'), ['low'])
  assert.deepEqual(resolveAvailableLodPlan(fullLods, 'medium'), ['low', 'medium'])
  assert.deepEqual(resolveAvailableLodPlan(fullLods, 'high'), ['low', 'high'])

  const mediumOnly = { lods: { medium: { glbPath: '/a.medium.glb' } } }
  assert.deepEqual(resolveAvailableLodPlan(mediumOnly, 'high'), ['medium'])
  assert.deepEqual(resolveAvailableLodPlan(mediumOnly, 'low'), ['medium'])
  assert.deepEqual(resolveAvailableLodPlan({ lods: {} }, 'high'), [])
})

test('building part classification, winter snow/courtyard visibility, seasonal tint, and shadow rules behave consistently', () => {
  assert.equal(classifyBuildingPart('LOD0_High_Core'), 'core')
  assert.equal(classifyBuildingPart('LOD1_Medium_Courtyard'), 'courtyard')
  assert.equal(classifyBuildingPart('LOD2_Low_SnowCore'), 'snow-core')
  assert.equal(classifyBuildingPart('LOD0_High_SnowCourtyard'), 'snow-courtyard')
  assert.equal(classifyBuildingPart('LOD2_Low'), 'other')

  for (const season of SEASON_ORDER) {
    const isWinter = season === 'winter'
    assert.equal(shouldShowBuildingPart('LOD0_High_Core', { season, showCourtyard: false }), true)
    assert.equal(
      shouldShowBuildingPart('LOD0_High_Courtyard', { season, showCourtyard: false }),
      false,
    )
    assert.equal(
      shouldShowBuildingPart('LOD0_High_Courtyard', { season, showCourtyard: true }),
      true,
    )
    assert.equal(
      shouldShowBuildingPart('LOD0_High_SnowCore', { season, showCourtyard: false }),
      isWinter,
    )
    assert.equal(
      shouldShowBuildingPart('LOD0_High_SnowCourtyard', { season, showCourtyard: false }),
      false,
    )
    assert.equal(
      shouldShowBuildingPart('LOD0_High_SnowCourtyard', { season, showCourtyard: true }),
      isWinter,
    )
    assert.ok(getBuildingSeasonTint(season).startsWith('#'))
  }

  // Explicit snow overrides work in both directions
  assert.equal(
    shouldShowBuildingPart('LOD0_High_SnowCore', {
      season: 'spring',
      showCourtyard: false,
      showSnow: true,
    }),
    true,
  )
  assert.equal(
    shouldShowBuildingPart('LOD0_High_Snow_Core', {
      season: 'winter',
      showCourtyard: false,
      showSnow: false,
    }),
    false,
  )
  assert.equal(classifyBuildingPart('lod0_high_snow_courtyard'), 'snow-courtyard')
  assert.deepEqual(resolveAvailableLodPlan({ lods: { high: { glbPath: '/h.glb' } } }, 'low'), [
    'high',
  ])
  assert.deepEqual(resolveAvailableLodPlan({ lods: { low: { glbPath: '/l.glb' } } }, 'high'), [
    'low',
  ])
  const invalidFootprint = normalizeBuildingManifest([
    { id: 'bad-fp', footprint: [-1, Number.NaN] as unknown as [number, number] },
  ])
  assert.deepEqual(invalidFootprint[0].footprint, [2.5, 2.5])

  // Shadow policy: Core always casts; secondary parts follow LOD castShadowsOnProps
  assert.equal(getBuildingGlbCastShadow('LOD2_Low_Core', 'low'), true)
  assert.equal(getBuildingGlbCastShadow('LOD1_Medium_Core', 'medium'), true)
  assert.equal(getBuildingGlbCastShadow('LOD0_High_SnowCore', 'high'), true)
  assert.equal(getBuildingGlbCastShadow('LOD1_Medium_SnowCore', 'medium'), false)
  assert.equal(getBuildingGlbCastShadow('LOD2_Low_Courtyard', 'low'), false)
})

test('procedural building fallback is strictly gated to automated headless tests with absent GLB manifest', () => {
  assert.equal(
    isHeadlessTestRuntime({ webdriver: false, userAgent: 'Mozilla/5.0 Chrome/130' }),
    false,
  )
  assert.equal(isHeadlessTestRuntime({ webdriver: true }), true)
  assert.equal(isHeadlessTestRuntime({ userAgent: 'Mozilla/5.0 HeadlessChrome/130' }), true)
  assert.equal(isHeadlessTestRuntime({ userAgent: 'Playwright/1.65' }), true)
  assert.equal(isHeadlessTestRuntime({ mode: 'test' }), true)

  // Real browser never uses procedural fallback
  assert.equal(
    shouldUseProceduralBuildingFallback({
      hasManifestEntry: false,
      loadFailed: false,
      isHeadlessTest: false,
    }),
    false,
  )
  assert.equal(
    shouldUseProceduralBuildingFallback({
      hasManifestEntry: true,
      loadFailed: true,
      isHeadlessTest: false,
    }),
    false,
  )
  // Headless tests use fallback ONLY when no local manifest entry exists and load didn't fail
  assert.equal(
    shouldUseProceduralBuildingFallback({
      hasManifestEntry: false,
      loadFailed: false,
      isHeadlessTest: true,
    }),
    true,
  )
  assert.equal(
    shouldUseProceduralBuildingFallback({
      hasManifestEntry: true,
      loadFailed: false,
      isHeadlessTest: true,
    }),
    false,
  )
  assert.equal(
    shouldUseProceduralBuildingFallback({
      hasManifestEntry: true,
      loadFailed: true,
      isHeadlessTest: true,
    }),
    false,
  )
  assert.equal(
    shouldUseProceduralBuildingFallback({
      hasManifestEntry: false,
      loadFailed: true,
      isHeadlessTest: true,
    }),
    false,
  )
})

test('GLB load queue drains low-tier loads before medium/high upgrades in priority order', async () => {
  assert.equal(resolveGlbStreamPhase('low'), 'low')
  assert.equal(resolveGlbStreamPhase('medium'), 'upgrade')
  assert.equal(resolveGlbStreamPhase('high'), 'upgrade')
  assert.ok(computeGlbStreamPriority('hero', 0) < computeGlbStreamPriority('env-kit', 0))
  assert.ok(computeGlbStreamPriority('env-kit', 5) < computeGlbStreamPriority('core-building', 0))
  assert.ok(
    computeGlbStreamPriority('core-building', 0) <
      computeGlbStreamPriority('expansion-building', 0),
  )

  const started: string[] = []
  const yields: number[] = []
  const queue = createGlbLoadQueue({
    maxLowConcurrency: 2,
    maxUpgradeConcurrency: 1,
    lowYieldMs: 0,
    upgradeYieldMs: 32,
    yieldFn: async (ms) => {
      yields.push(ms)
    },
  })

  const deferreds = new Map<string, () => void>()
  const scheduleDeferred = (id: string, phase: 'low' | 'upgrade', priority: number) =>
    queue.schedule({
      phase,
      priority,
      run: () =>
        new Promise<string>((resolve) => {
          started.push(id)
          deferreds.set(id, () => resolve(id))
        }),
    })

  // Enqueue upgrades first, then low tasks — low tasks must still run before upgrades
  const lowA = scheduleDeferred('low-hero', 'low', computeGlbStreamPriority('hero', 0))
  const lowB = scheduleDeferred('low-env', 'low', computeGlbStreamPriority('env-kit', 0))
  const lowC = scheduleDeferred('low-exp', 'low', computeGlbStreamPriority('expansion-building', 0))
  const upExp = scheduleDeferred(
    'up-exp',
    'upgrade',
    computeGlbStreamPriority('expansion-building', 0),
  )
  const upHero = scheduleDeferred('up-hero', 'upgrade', computeGlbStreamPriority('hero', 0))
  const upCore = scheduleDeferred(
    'up-core',
    'upgrade',
    computeGlbStreamPriority('core-building', 0),
  )

  // Only 2 low tasks may be active at once; 0 upgrades active while low queue is non-empty
  assert.deepEqual(started, ['low-hero', 'low-env'])
  assert.deepEqual(queue.getSnapshot(), {
    activeLow: 2,
    activeUpgrade: 0,
    pendingLow: 1,
    pendingUpgrade: 3,
  })

  deferreds.get('low-hero')?.()
  await lowA.promise
  assert.deepEqual(started, ['low-hero', 'low-env', 'low-exp'])

  deferreds.get('low-env')?.()
  await lowB.promise
  // Still 1 low active, so upgrades must remain blocked
  assert.equal(queue.getSnapshot().activeUpgrade, 0)

  deferreds.get('low-exp')?.()
  await lowC.promise

  // All low tasks drained -> highest-priority upgrade ('up-hero') starts alone
  assert.deepEqual(started, ['low-hero', 'low-env', 'low-exp', 'up-hero'])
  assert.equal(queue.getSnapshot().activeUpgrade, 1)

  deferreds.get('up-hero')?.()
  await upHero.promise
  // Wait microtasks for yieldFn + next pump
  await Promise.resolve()
  await Promise.resolve()

  assert.deepEqual(started, ['low-hero', 'low-env', 'low-exp', 'up-hero', 'up-core'])
  deferreds.get('up-core')?.()
  await upCore.promise
  await Promise.resolve()
  await Promise.resolve()

  assert.deepEqual(started, ['low-hero', 'low-env', 'low-exp', 'up-hero', 'up-core', 'up-exp'])
  deferreds.get('up-exp')?.()
  await upExp.promise

  assert.deepEqual(yields, [32, 32])
  assert.deepEqual(queue.getSnapshot(), {
    activeLow: 0,
    activeUpgrade: 0,
    pendingLow: 0,
    pendingUpgrade: 0,
  })
})

test('GLB load queue cancels queued tasks without running them and unblocks upgrades cleanly', async () => {
  const started: string[] = []
  const queue = createGlbLoadQueue({
    maxLowConcurrency: 1,
    maxUpgradeConcurrency: 1,
    upgradeYieldMs: 0,
  })

  let finishFirstLow!: () => void
  const firstLow = queue.schedule({
    phase: 'low',
    priority: 0,
    run: () =>
      new Promise<string>((resolve) => {
        started.push('low-1')
        finishFirstLow = () => resolve('low-1')
      }),
  })
  const cancelledLow = queue.schedule({
    phase: 'low',
    priority: 1,
    run: async () => {
      started.push('low-2-cancelled')
      return 'low-2'
    },
  })
  const cancelledUpgrade = queue.schedule({
    phase: 'upgrade',
    priority: 0,
    run: async () => {
      started.push('up-1-cancelled')
      return 'up-1'
    },
  })
  const keptUpgrade = queue.schedule({
    phase: 'upgrade',
    priority: 10,
    run: async () => {
      started.push('up-2-kept')
      return 'up-2'
    },
  })

  cancelledLow.cancel()
  cancelledUpgrade.cancel()

  await assert.rejects(cancelledLow.promise, (err) => isGlbLoadCancelledError(err))
  await assert.rejects(cancelledUpgrade.promise, (err) => isGlbLoadCancelledError(err))

  finishFirstLow()
  assert.equal(await firstLow.promise, 'low-1')
  assert.equal(await keptUpgrade.promise, 'up-2')
  assert.deepEqual(started, ['low-1', 'up-2-kept'])
})

test('GLB load queue notifies subscribers on completed tasks and detects software WebGL renderers', async () => {
  const queue = createGlbLoadQueue({ upgradeYieldMs: 0 })
  let notifications = 0
  const unsub = queue.subscribe(() => {
    notifications += 1
  })

  const okTask = queue.schedule({
    phase: 'low',
    priority: 0,
    run: async () => 'done',
  })
  assert.equal(await okTask.promise, 'done')
  assert.equal(notifications, 1)

  unsub()
  const secondTask = queue.schedule({
    phase: 'upgrade',
    priority: 0,
    run: async () => 'done-2',
  })
  assert.equal(await secondTask.promise, 'done-2')
  assert.equal(notifications, 1)

  assert.equal(
    isSoftwareWebGlRendererName(
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    ),
    true,
  )
  assert.equal(isSoftwareWebGlRendererName('llvmpipe (LLVM 15.0.7, 256 bits)'), true)
  assert.equal(isSoftwareWebGlRendererName('ANGLE (NVIDIA, NVIDIA GeForce RTX 4080)'), false)
  assert.equal(isSoftwareWebGlRendererName('Apple M3 Pro'), false)
  assert.equal(isSoftwareWebGlRendererName(''), false)
  assert.equal(isSoftwareWebGlRendererName(null), false)

  assert.equal(computeAdaptiveRenderCooldownMs(16, 450, 2000), 450)
  assert.equal(computeAdaptiveRenderCooldownMs(800, 450, 2000), 1200)
  assert.equal(computeAdaptiveRenderCooldownMs(5000, 450, 2000), 2000)
  assert.equal(computeAdaptiveRenderCooldownMs(Number.NaN, 450, 2000), 450)
})
