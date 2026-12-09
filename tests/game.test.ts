import assert from 'node:assert/strict'
import test from 'node:test'
import { simulateBattle } from '../src/game/combatEngine.ts'
import {
  GENERALS,
  TROOP_COUNTER_MATRIX,
  getFormationSlotCount,
  getMainHallCap,
} from '../src/game/data.ts'
import { createInitialState, gameReducer, resolveStageBattle } from '../src/game/gameState.ts'
import type { CombatUnitSnapshot } from '../src/game/types.ts'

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
