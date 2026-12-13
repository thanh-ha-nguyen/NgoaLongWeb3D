import {
  ALL_STAGES,
  BUILDING_ORDER,
  BUILDINGS,
  EQUIPMENT_TEMPLATES,
  FORMATIONS,
  GENERALS,
  SEASONS,
  SEASON_ORDER,
  TAVERN_HERO_IDS,
  TECHS,
  getBuildingUpgradeCost,
  getEnhanceCost,
  getExpForNextLevel,
  getFormationSlotCount,
  getFormationUpgradeCost,
  getMainHallCap,
  getMaxGrain,
  getMaxReserveTroops,
  getTavernTalkCost,
  getTaxYield,
  getTechUpgradeCost,
} from './data.ts'
import { SHOWCASE_BATTLE_STAGE_ID } from '../scene/characterModels.ts'
import type { ShowcaseModelMeta } from '../scene/characterModels.ts'
import {
  buildEnemyCombatUnits,
  buildPlayerCombatUnits,
  computeGeneralStats,
  createSeededRng,
  simulateBattle,
} from './combatEngine.ts'
import type {
  ActivityEntry,
  BattleResult,
  BattleRewards,
  CombatUnitSnapshot,
  EquipmentItem,
  FormationId,
  GameAction,
  GameState,
  GridSlot,
  OwnedGeneral,
  Season,
} from './types.ts'

export const STORAGE_KEY = 'ngoalong-web3d-save-v1'

function pushLog(
  log: ActivityEntry[],
  textVi: string,
  textEn: string,
  tone: ActivityEntry['tone'] = 'info',
): ActivityEntry[] {
  const prevTop = log[0]?.id ?? 'init-0'
  const prevSeq = Number.parseInt(prevTop.split('-')[1] ?? '0', 10)
  const nextSeq = Number.isFinite(prevSeq) ? prevSeq + 1 : log.length + 1
  const entry: ActivityEntry = {
    id: `log-${nextSeq}`,
    textVi,
    textEn,
    tone,
  }
  return [entry, ...log].slice(0, 14)
}

function addExpToGeneral(
  general: OwnedGeneral,
  expGain: number,
  maxLevel: number,
): { updated: OwnedGeneral; leveledUp: boolean } {
  let level = general.level
  let exp = general.exp + expGain
  let leveledUp = false

  while (level < maxLevel) {
    const needed = getExpForNextLevel(level)
    if (exp < needed) break
    exp -= needed
    level += 1
    leveledUp = true
  }

  if (level >= maxLevel) {
    exp = Math.min(exp, getExpForNextLevel(level) - 1)
  }

  return {
    updated: {
      ...general,
      level,
      exp,
    },
    leveledUp,
  }
}

export function getGeneralMaxTroops(generalId: string, level: number): number {
  const template = GENERALS[generalId]
  if (!template) return 300
  return template.baseTroops + (level - 1) * template.troopsPerLevel
}

export function computeTotalSquadPower(state: GameState): number {
  const formationId = state.activeFormationId
  const formationLevel = state.formationLevels[formationId] ?? 1
  const assignments = state.formationAssignments[formationId] ?? {}
  const itemById = new Map(state.inventory.map((item) => [item.instanceId, item]))
  let total = 0

  for (const generalId of Object.values(assignments)) {
    if (!generalId) continue
    const owned = state.generals[generalId]
    const template = GENERALS[generalId]
    if (!owned || !template) continue

    const equipped: EquipmentItem[] = []
    for (const itemId of Object.values(owned.equipment)) {
      if (!itemId) continue
      const found = itemById.get(itemId)
      if (found) equipped.push(found)
    }

    total += computeGeneralStats(
      owned,
      template,
      equipped,
      formationId,
      formationLevel,
      state.techLevels,
    ).powerScore
  }

  return total
}

export function computeStageOrderCost(mainHallLevel: number): number {
  return mainHallLevel < 10 ? 0 : 1
}

export function getEquippedItemOwnerMap(state: GameState): Map<string, string> {
  const map = new Map<string, string>()
  for (const general of Object.values(state.generals)) {
    for (const itemId of Object.values(general.equipment)) {
      if (itemId) map.set(itemId, general.id)
    }
  }
  return map
}

export function createInitialState(): GameState {
  const initialBuildings: GameState['buildings'] = {
    'main-hall': 5,
    'training-ground': 3,
    barracks: 3,
    armory: 3,
    'strategy-hall': 3,
    market: 3,
    tavern: 3,
  }

  const starterGeneralIds = ['quan-binh', 'chau-thuong', 'gian-ung']
  const starterGenerals: Record<string, OwnedGeneral> = {
    'quan-binh': {
      id: 'quan-binh',
      level: 3,
      exp: 0,
      currentTroops: getGeneralMaxTroops('quan-binh', 3),
      equipment: { weapon: 'item-1' },
    },
    'chau-thuong': {
      id: 'chau-thuong',
      level: 3,
      exp: 0,
      currentTroops: getGeneralMaxTroops('chau-thuong', 3),
      equipment: { armor: 'item-2' },
    },
    'gian-ung': {
      id: 'gian-ung',
      level: 3,
      exp: 0,
      currentTroops: getGeneralMaxTroops('gian-ung', 3),
      equipment: {},
    },
  }

  const formationAssignments = {} as Record<FormationId, Partial<Record<GridSlot, string>>>
  for (const formationId of Object.keys(FORMATIONS) as FormationId[]) {
    const slots = FORMATIONS[formationId].slotsByUnlockOrder
    formationAssignments[formationId] = {
      [slots[0]]: 'quan-binh',
      [slots[1]]: 'chau-thuong',
      [slots[2]]: 'gian-ung',
    }
  }

  return {
    year: 184,
    season: 'spring',
    silver: 1800,
    grain: 1200,
    reserveTroops: 1800,
    merit: 350,
    orders: 15,
    maxOrders: 20,
    marketGrainPrice: 1.15,
    buildings: initialBuildings,
    generals: starterGenerals,
    unlockedGeneralIds: starterGeneralIds,
    inventory: [
      { instanceId: 'item-1', templateId: 'thiet-kiem', level: 2 },
      { instanceId: 'item-2', templateId: 'bo-giap', level: 2 },
      { instanceId: 'item-3', templateId: 'binh-thu-so', level: 1 },
    ],
    nextItemSeq: 4,
    activeFormationId: 'ngu-lan',
    formationLevels: {
      'ngu-lan': 1,
      'phong-thi': 1,
      'co-hanh': 1,
      'truong-xa': 1,
      'hac-duc': 1,
      'nhan-hanh': 1,
    },
    formationAssignments,
    techLevels: {
      'vat-cong': 1,
      'vat-phong': 1,
      'chien-cong': 1,
      'chien-phong': 1,
      'muu-cong': 1,
      'muu-phong': 1,
    },
    clearedStageIds: [],
    heroSouls: {},
    tavernTalkCount: 0,
    activityLog: [
      {
        id: 'init-1',
        textVi:
          'Năm 184 Xuân: Tiếp quản Thành Chính! Hãy nâng cấp, bày trận và đánh Phó Bản Khúc Dương.',
        textEn:
          'Year 184 Spring: Citadel ready! Upgrade structures, set your formation, and challenge Quyang.',
        tone: 'info',
      },
    ],
  }
}

function computeSeasonGrainPrice(season: Season, year: number): number {
  const seasonDef = SEASONS[season]
  const rng = createSeededRng(year * 31 + SEASON_ORDER.indexOf(season) * 17 + 9)
  const raw = seasonDef.grainPriceMin + rng() * (seasonDef.grainPriceMax - seasonDef.grainPriceMin)
  return Math.round(raw * 100) / 100
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'UPGRADE_BUILDING': {
      const { buildingId } = action
      const currentLevel = state.buildings[buildingId]
      const buildingDef = BUILDINGS[buildingId]
      const mainHallCap = getMainHallCap(state.clearedStageIds)
      const cap =
        buildingId === 'main-hall'
          ? Math.min(buildingDef.maxLevel, mainHallCap)
          : Math.min(buildingDef.maxLevel, state.buildings['main-hall'])
      if (currentLevel >= cap) return state

      const cost = getBuildingUpgradeCost(buildingId, currentLevel)
      if (state.silver < cost) return state

      const nextLevel = currentLevel + 1
      return {
        ...state,
        silver: state.silver - cost,
        buildings: {
          ...state.buildings,
          [buildingId]: nextLevel,
        },
        activityLog: pushLog(
          state.activityLog,
          `Nâng cấp ${buildingDef.nameVi} lên Cấp ${nextLevel} (-${cost} Bạc).`,
          `Upgraded ${buildingDef.nameEn} to Lv.${nextLevel} (-${cost} Silver).`,
          'success',
        ),
      }
    }

    case 'COLLECT_TAX': {
      const yieldSilver = getTaxYield(state.buildings['main-hall'], state.buildings.market)
      return {
        ...state,
        silver: state.silver + yieldSilver,
        activityLog: pushLog(
          state.activityLog,
          `Trưng Thu thành công: +${yieldSilver} Bạc.`,
          `Tax collected: +${yieldSilver} Silver.`,
          'success',
        ),
      }
    }

    case 'ADVANCE_SEASON': {
      const idx = SEASON_ORDER.indexOf(state.season)
      const nextIdx = (idx + 1) % SEASON_ORDER.length
      const nextSeason = SEASON_ORDER[nextIdx]
      const nextYear = nextIdx === 0 ? state.year + 1 : state.year
      const nextPrice = computeSeasonGrainPrice(nextSeason, nextYear)
      const maxGrain = getMaxGrain(state.buildings.market)
      const grainHarvest = 140 + state.buildings.market * 35
      const nextGrain = Math.min(maxGrain, state.grain + grainHarvest)
      const gainedGrain = nextGrain - state.grain
      const nextOrders = Math.min(state.maxOrders, state.orders + 3)

      return {
        ...state,
        year: nextYear,
        season: nextSeason,
        marketGrainPrice: nextPrice,
        grain: nextGrain,
        orders: nextOrders,
        activityLog: pushLog(
          state.activityLog,
          `Sang mùa ${SEASONS[nextSeason].nameVi} năm ${nextYear}: +${gainedGrain} Lúa, +3 Quân Lệnh.`,
          `Entered ${SEASONS[nextSeason].nameEn}, Year ${nextYear}: +${gainedGrain} Grain, +3 Orders.`,
          'info',
        ),
      }
    }

    case 'RECRUIT_RESERVE_TROOPS': {
      const maxReserve = getMaxReserveTroops(state.buildings.barracks)
      const space = Math.max(0, maxReserve - state.reserveTroops)
      const actual = Math.min(action.amount, space, state.grain)
      if (actual <= 0) return state

      return {
        ...state,
        grain: state.grain - actual,
        reserveTroops: state.reserveTroops + actual,
        activityLog: pushLog(
          state.activityLog,
          `Chiêu mộ +${actual} Binh Lực Dự Bị (-${actual} Lúa).`,
          `Recruited +${actual} reserve troops (-${actual} Grain).`,
          'success',
        ),
      }
    }

    case 'CLAIM_MILITIA': {
      const maxReserve = getMaxReserveTroops(state.buildings.barracks)
      const space = Math.max(0, maxReserve - state.reserveTroops)
      const gain = Math.min(space, 250 + state.buildings.barracks * 45)
      if (gain <= 0) return state

      return {
        ...state,
        reserveTroops: state.reserveTroops + gain,
        activityLog: pushLog(
          state.activityLog,
          `Chiêu tập Nghĩa Binh miễn phí: +${gain} binh lực.`,
          `Called Militia: +${gain} reserve troops.`,
          'info',
        ),
      }
    }

    case 'REPLENISH_ALL_GENERALS': {
      let reserve = state.reserveTroops
      if (reserve <= 0) return state

      const activeSet = new Set(
        Object.values(state.formationAssignments[state.activeFormationId] ?? {}).filter(
          (v): v is string => Boolean(v),
        ),
      )
      const orderedIds = [
        ...Object.keys(state.generals).filter((id) => activeSet.has(id)),
        ...Object.keys(state.generals).filter((id) => !activeSet.has(id)),
      ]

      const nextGenerals = { ...state.generals }
      let replenishedTotal = 0

      for (const id of orderedIds) {
        const gen = nextGenerals[id]
        const maxTroops = getGeneralMaxTroops(id, gen.level)
        const need = Math.max(0, maxTroops - gen.currentTroops)
        if (need === 0 || reserve <= 0) continue
        const add = Math.min(need, reserve)
        nextGenerals[id] = {
          ...gen,
          currentTroops: gen.currentTroops + add,
        }
        reserve -= add
        replenishedTotal += add
      }

      if (replenishedTotal === 0) return state

      return {
        ...state,
        reserveTroops: reserve,
        generals: nextGenerals,
        activityLog: pushLog(
          state.activityLog,
          `Đã bổ sung ${replenishedTotal} binh lực đầy đội hình.`,
          `Replenished ${replenishedTotal} troops across generals.`,
          'success',
        ),
      }
    }

    case 'TRAIN_GENERAL': {
      const gen = state.generals[action.generalId]
      const template = GENERALS[action.generalId]
      if (!gen || !template) return state
      const mainHallLevel = state.buildings['main-hall']
      if (gen.level >= mainHallLevel) return state

      const tgLevel = state.buildings['training-ground']
      if (action.mode === 'merit') {
        const meritCost = 60
        if (state.merit < meritCost) return state
        const expGain = 95 + tgLevel * 20
        const { updated } = addExpToGeneral(gen, expGain, mainHallLevel)
        const maxTroops = getGeneralMaxTroops(gen.id, updated.level)
        return {
          ...state,
          merit: state.merit - meritCost,
          generals: {
            ...state.generals,
            [gen.id]: {
              ...updated,
              currentTroops: Math.min(
                maxTroops,
                updated.currentTroops + (updated.level - gen.level) * template.troopsPerLevel,
              ),
            },
          },
          activityLog: pushLog(
            state.activityLog,
            `Huấn luyện ${template.nameVi} (+${expGain} kinh nghiệm → Cấp ${updated.level}).`,
            `Trained ${template.nameEn} (+${expGain} EXP → Lv.${updated.level}).`,
            'success',
          ),
        }
      }

      const silverCost = 120
      if (state.silver < silverCost) return state
      const expGain = 75 + tgLevel * 16
      const { updated } = addExpToGeneral(gen, expGain, mainHallLevel)
      const maxTroops = getGeneralMaxTroops(gen.id, updated.level)
      return {
        ...state,
        silver: state.silver - silverCost,
        generals: {
          ...state.generals,
          [gen.id]: {
            ...updated,
            currentTroops: Math.min(
              maxTroops,
              updated.currentTroops + (updated.level - gen.level) * template.troopsPerLevel,
            ),
          },
        },
        activityLog: pushLog(
          state.activityLog,
          `Huấn luyện ${template.nameVi} (+${expGain} kinh nghiệm → Cấp ${updated.level}).`,
          `Trained ${template.nameEn} (+${expGain} EXP → Lv.${updated.level}).`,
          'success',
        ),
      }
    }

    case 'RECRUIT_GENERAL': {
      const { generalId } = action
      if (!state.unlockedGeneralIds.includes(generalId) || state.generals[generalId]) {
        return state
      }
      const template = GENERALS[generalId]
      if (
        !template ||
        template.recruitSource === 'tavern' ||
        state.silver < template.recruitCostSilver
      ) {
        return state
      }

      const startLevel = Math.max(
        3,
        Math.min(state.buildings['main-hall'], Math.floor(state.buildings['main-hall'] * 0.7)),
      )
      const newGeneral: OwnedGeneral = {
        id: generalId,
        level: startLevel,
        exp: 0,
        currentTroops: getGeneralMaxTroops(generalId, startLevel),
        equipment: {},
      }

      return {
        ...state,
        silver: state.silver - template.recruitCostSilver,
        generals: {
          ...state.generals,
          [generalId]: newGeneral,
        },
        activityLog: pushLog(
          state.activityLog,
          `Chiêu mộ thành công ${template.nameVi} (Cấp ${startLevel})!`,
          `Recruited ${template.nameEn} (Lv.${startLevel})!`,
          'success',
        ),
      }
    }

    case 'BUY_EQUIPMENT': {
      const template = EQUIPMENT_TEMPLATES[action.templateId]
      if (!template || template.buyCostSilver === undefined) return state
      if (state.silver < template.buyCostSilver) return state

      const newItem: EquipmentItem = {
        instanceId: `item-${state.nextItemSeq}`,
        templateId: template.id,
        level: 1,
      }

      return {
        ...state,
        silver: state.silver - template.buyCostSilver,
        inventory: [...state.inventory, newItem],
        nextItemSeq: state.nextItemSeq + 1,
        activityLog: pushLog(
          state.activityLog,
          `Mua [${template.nameVi}] (-${template.buyCostSilver} Bạc).`,
          `Purchased [${template.nameEn}] (-${template.buyCostSilver} Silver).`,
          'success',
        ),
      }
    }

    case 'ENHANCE_EQUIPMENT': {
      const idx = state.inventory.findIndex((i) => i.instanceId === action.instanceId)
      if (idx === -1) return state
      const item = state.inventory[idx]
      const template = EQUIPMENT_TEMPLATES[item.templateId]
      if (!template || item.level >= state.buildings.armory) return state

      const cost = getEnhanceCost(template, item.level)
      if (state.silver < cost) return state

      const nextInventory = [...state.inventory]
      nextInventory[idx] = { ...item, level: item.level + 1 }

      return {
        ...state,
        silver: state.silver - cost,
        inventory: nextInventory,
        activityLog: pushLog(
          state.activityLog,
          `Cường hóa [${template.nameVi}] → +${item.level + 1} (-${cost} Bạc).`,
          `Enhanced [${template.nameEn}] → +${item.level + 1} (-${cost} Silver).`,
          'success',
        ),
      }
    }

    case 'EQUIP_ITEM': {
      const item = state.inventory.find((i) => i.instanceId === action.instanceId)
      const gen = state.generals[action.generalId]
      if (!item || !gen) return state
      const template = EQUIPMENT_TEMPLATES[item.templateId]
      if (!template) return state

      const nextGenerals: Record<string, OwnedGeneral> = {}
      for (const [id, owned] of Object.entries(state.generals)) {
        const cleanedEquipment = { ...owned.equipment }
        for (const [slotKey, eqId] of Object.entries(cleanedEquipment)) {
          if (eqId === item.instanceId) {
            delete cleanedEquipment[slotKey as keyof typeof cleanedEquipment]
          }
        }
        nextGenerals[id] = { ...owned, equipment: cleanedEquipment }
      }

      nextGenerals[action.generalId] = {
        ...nextGenerals[action.generalId],
        equipment: {
          ...nextGenerals[action.generalId].equipment,
          [template.slot]: item.instanceId,
        },
      }

      return {
        ...state,
        generals: nextGenerals,
      }
    }

    case 'UNEQUIP_ITEM': {
      const gen = state.generals[action.generalId]
      if (!gen || !gen.equipment[action.slot]) return state
      const nextEq = { ...gen.equipment }
      delete nextEq[action.slot]
      return {
        ...state,
        generals: {
          ...state.generals,
          [action.generalId]: {
            ...gen,
            equipment: nextEq,
          },
        },
      }
    }

    case 'SELL_EQUIPMENT': {
      const item = state.inventory.find((i) => i.instanceId === action.instanceId)
      if (!item) return state
      const template = EQUIPMENT_TEMPLATES[item.templateId]
      if (!template) return state

      const nextGenerals: Record<string, OwnedGeneral> = {}
      for (const [id, owned] of Object.entries(state.generals)) {
        const cleaned = { ...owned.equipment }
        for (const [slotKey, eqId] of Object.entries(cleaned)) {
          if (eqId === item.instanceId) {
            delete cleaned[slotKey as keyof typeof cleaned]
          }
        }
        nextGenerals[id] = { ...owned, equipment: cleaned }
      }

      const sellGain = template.sellValueSilver + (item.level - 1) * 35

      return {
        ...state,
        silver: state.silver + sellGain,
        inventory: state.inventory.filter((i) => i.instanceId !== action.instanceId),
        generals: nextGenerals,
        activityLog: pushLog(
          state.activityLog,
          `Bán [${template.nameVi}] thu về +${sellGain} Bạc.`,
          `Sold [${template.nameEn}] for +${sellGain} Silver.`,
          'info',
        ),
      }
    }

    case 'UPGRADE_FORMATION': {
      const { formationId } = action
      const currentLevel = state.formationLevels[formationId] ?? 1
      if (currentLevel >= state.buildings['strategy-hall']) return state

      const cost = getFormationUpgradeCost(currentLevel)
      if (state.merit < cost) return state

      const nextLevel = currentLevel + 1
      const def = FORMATIONS[formationId]

      return {
        ...state,
        merit: state.merit - cost,
        formationLevels: {
          ...state.formationLevels,
          [formationId]: nextLevel,
        },
        activityLog: pushLog(
          state.activityLog,
          `Thăng cấp [${def.nameVi}] lên Cấp ${nextLevel} (${getFormationSlotCount(nextLevel)} vị trí).`,
          `Upgraded [${def.nameEn}] to Lv.${nextLevel} (${getFormationSlotCount(nextLevel)} slots).`,
          'success',
        ),
      }
    }

    case 'SET_ACTIVE_FORMATION': {
      return {
        ...state,
        activeFormationId: action.formationId,
      }
    }

    case 'ASSIGN_FORMATION_SLOT': {
      const { formationId, slot, generalId } = action
      const level = state.formationLevels[formationId] ?? 1
      const unlockedSlots = FORMATIONS[formationId].slotsByUnlockOrder.slice(
        0,
        getFormationSlotCount(level),
      )
      if (!unlockedSlots.includes(slot)) return state
      if (generalId !== null && !state.generals[generalId]) return state

      const prevAssignments = { ...(state.formationAssignments[formationId] ?? {}) }
      if (generalId === null) {
        delete prevAssignments[slot]
      } else {
        for (const [k, v] of Object.entries(prevAssignments)) {
          if (v === generalId) {
            delete prevAssignments[Number(k) as GridSlot]
          }
        }
        prevAssignments[slot] = generalId
      }

      return {
        ...state,
        formationAssignments: {
          ...state.formationAssignments,
          [formationId]: prevAssignments,
        },
      }
    }

    case 'UPGRADE_TECH': {
      const { techId } = action
      const currentLevel = state.techLevels[techId] ?? 1
      if (currentLevel >= state.buildings['strategy-hall']) return state

      const cost = getTechUpgradeCost(currentLevel)
      if (state.merit < cost) return state

      const nextLevel = currentLevel + 1
      return {
        ...state,
        merit: state.merit - cost,
        techLevels: {
          ...state.techLevels,
          [techId]: nextLevel,
        },
        activityLog: pushLog(
          state.activityLog,
          `Nghiên cứu ${TECHS[techId].nameVi} lên Cấp ${nextLevel}.`,
          `Researched ${TECHS[techId].nameEn} to Lv.${nextLevel}.`,
          'success',
        ),
      }
    }

    case 'TRADE_GRAIN': {
      const maxGrain = getMaxGrain(state.buildings.market)
      if (action.direction === 'buy') {
        const space = Math.max(0, maxGrain - state.grain)
        const actual = Math.min(action.amount, space)
        if (actual <= 0) return state
        const cost = Math.round(actual * state.marketGrainPrice)
        if (state.silver < cost) return state
        return {
          ...state,
          silver: state.silver - cost,
          grain: state.grain + actual,
          activityLog: pushLog(
            state.activityLog,
            `Mua ${actual} Lúa giá ${state.marketGrainPrice} (-${cost} Bạc).`,
            `Bought ${actual} Grain at ${state.marketGrainPrice} (-${cost} Silver).`,
            'info',
          ),
        }
      }

      const actual = Math.min(action.amount, state.grain)
      if (actual <= 0) return state
      const gain = Math.round(actual * state.marketGrainPrice)
      return {
        ...state,
        silver: state.silver + gain,
        grain: state.grain - actual,
        activityLog: pushLog(
          state.activityLog,
          `Bán ${actual} Lúa giá ${state.marketGrainPrice} (+${gain} Bạc).`,
          `Sold ${actual} Grain at ${state.marketGrainPrice} (+${gain} Silver).`,
          'success',
        ),
      }
    }

    case 'TAVERN_TALK': {
      const tavernLevel = Math.max(1, state.buildings.tavern ?? 1)
      const cost = getTavernTalkCost(tavernLevel)
      if (state.silver < cost || TAVERN_HERO_IDS.length === 0) return state

      const fallbackSeed =
        state.tavernTalkCount * 101 +
        state.year * 37 +
        SEASON_ORDER.indexOf(state.season) * 19 +
        tavernLevel * 13 +
        state.silver
      const seed =
        typeof action.seed === 'number' && Number.isFinite(action.seed)
          ? Math.floor(action.seed)
          : fallbackSeed
      const rng = createSeededRng(seed)

      const heroIdx = Math.min(
        TAVERN_HERO_IDS.length - 1,
        Math.floor(rng() * TAVERN_HERO_IDS.length),
      )
      const heroId = TAVERN_HERO_IDS[heroIdx]
      const hero = GENERALS[heroId]
      if (!hero) return state

      const tierBonus = Math.min(0.32, Math.max(0, tavernLevel - 1) * 0.015)
      const soulRoll = rng() + tierBonus
      const soulsAwarded = soulRoll >= 0.95 ? 3 : soulRoll >= 0.55 ? 2 : 1

      const isOwned = Boolean(state.generals[heroId])
      const meritBonus = isOwned ? 35 + tavernLevel * 5 : 0
      const silverRefund = isOwned
        ? Math.min(cost - 10, Math.round(cost * 0.4) + Math.min(40, tavernLevel * 2))
        : 0

      return {
        ...state,
        silver: state.silver - cost + silverRefund,
        merit: state.merit + meritBonus,
        heroSouls: {
          ...state.heroSouls,
          [heroId]: (state.heroSouls[heroId] ?? 0) + soulsAwarded,
        },
        tavernTalkCount: state.tavernTalkCount + 1,
        activityLog: pushLog(
          state.activityLog,
          isOwned
            ? `Tái ngộ ${hero.nameVi} tại Quán Rượu: +${soulsAwarded} Hồn Tướng, hoàn ${silverRefund} Bạc & +${meritBonus} Chiến Công.`
            : `Hội Đàm tại Quán Rượu gặp ${hero.nameVi}: +${soulsAwarded} Hồn Tướng (-${cost} Bạc).`,
          isOwned
            ? `Reunited with ${hero.nameEn} at the Tavern: +${soulsAwarded} Hero Soul${soulsAwarded > 1 ? 's' : ''}, +${silverRefund} Silver refund & +${meritBonus} Merit.`
            : `Tavern Parley with ${hero.nameEn}: +${soulsAwarded} Hero Soul${soulsAwarded > 1 ? 's' : ''} (-${cost} Silver).`,
          'success',
        ),
      }
    }

    case 'EXCHANGE_HERO_SOULS': {
      const { generalId } = action
      const template = GENERALS[generalId]
      const requiredSouls = template?.requiredSouls ?? 0
      if (
        !template ||
        template.recruitSource !== 'tavern' ||
        requiredSouls <= 0 ||
        state.generals[generalId]
      ) {
        return state
      }

      const currentSouls = state.heroSouls[generalId] ?? 0
      if (currentSouls < requiredSouls) return state

      const remainingSouls = currentSouls - requiredSouls
      const nextUnlocked = state.unlockedGeneralIds.includes(generalId)
        ? state.unlockedGeneralIds
        : [...state.unlockedGeneralIds, generalId]

      const newGeneral: OwnedGeneral = {
        id: generalId,
        level: 1,
        exp: 0,
        currentTroops: getGeneralMaxTroops(generalId, 1),
        equipment: {},
      }

      return {
        ...state,
        heroSouls: {
          ...state.heroSouls,
          [generalId]: remainingSouls,
        },
        unlockedGeneralIds: nextUnlocked,
        generals: {
          ...state.generals,
          [generalId]: newGeneral,
        },
        activityLog: pushLog(
          state.activityLog,
          `Đổi ${requiredSouls} Hồn Tướng chiêu mộ thành công ${template.nameVi}!`,
          `Exchanged ${requiredSouls} Hero Souls to recruit ${template.nameEn}!`,
          'success',
        ),
      }
    }

    case 'APPLY_BATTLE_RESULT': {
      const { result } = action
      const orderCost = computeStageOrderCost(state.buildings['main-hall'])
      if (state.orders < orderCost) return state

      const mainHallLevel = state.buildings['main-hall']
      const nextGenerals = { ...state.generals }

      for (const unit of result.finalUnits) {
        if (unit.side !== 'player') continue
        const owned = nextGenerals[unit.generalId]
        if (!owned) continue
        const afterTroops = Math.max(0, Math.round(unit.troops))
        if (result.rewards.exp > 0) {
          const { updated } = addExpToGeneral(
            { ...owned, currentTroops: afterTroops },
            result.rewards.exp,
            mainHallLevel,
          )
          nextGenerals[unit.generalId] = updated
        } else {
          nextGenerals[unit.generalId] = {
            ...owned,
            currentTroops: afterTroops,
          }
        }
      }

      let nextInventory = state.inventory
      let nextSeq = state.nextItemSeq
      if (result.victory && result.rewards.droppedItemTemplateId) {
        nextInventory = [
          ...state.inventory,
          {
            instanceId: `item-${nextSeq}`,
            templateId: result.rewards.droppedItemTemplateId,
            level: 1,
          },
        ]
        nextSeq += 1
      }

      let nextUnlocked = state.unlockedGeneralIds
      if (
        result.victory &&
        result.rewards.unlockedGeneralId &&
        !state.unlockedGeneralIds.includes(result.rewards.unlockedGeneralId)
      ) {
        nextUnlocked = [...state.unlockedGeneralIds, result.rewards.unlockedGeneralId]
      }

      const nextCleared =
        result.victory && !state.clearedStageIds.includes(result.stageId)
          ? [...state.clearedStageIds, result.stageId]
          : state.clearedStageIds

      const stageNameVi = ALL_STAGES[result.stageId]?.nameVi ?? result.stageId
      const stageNameEn = ALL_STAGES[result.stageId]?.nameEn ?? result.stageId
      const totalSilver = result.rewards.silver + result.rewards.firstClearBonus

      return {
        ...state,
        orders: Math.max(0, state.orders - orderCost),
        silver: state.silver + totalSilver,
        merit: state.merit + result.rewards.merit,
        generals: nextGenerals,
        inventory: nextInventory,
        nextItemSeq: nextSeq,
        unlockedGeneralIds: nextUnlocked,
        clearedStageIds: nextCleared,
        activityLog: pushLog(
          state.activityLog,
          result.victory
            ? `Chiến thắng [${stageNameVi}]! +${totalSilver} Bạc, +${result.rewards.merit} Chiến Công.`
            : `Thất bại tại [${stageNameVi}]. Hãy bổ sung binh lực và cường hóa trang bị!`,
          result.victory
            ? `Victory at [${stageNameEn}]! +${totalSilver} Silver, +${result.rewards.merit} Merit.`
            : `Defeated at [${stageNameEn}]. Replenish troops and upgrade gear!`,
          result.victory ? 'success' : 'warning',
        ),
      }
    }

    case 'REGEN_ORDERS': {
      if (state.orders >= state.maxOrders) return state
      return {
        ...state,
        orders: Math.min(state.maxOrders, state.orders + 1),
      }
    }

    case 'RESET_SAVE': {
      return createInitialState()
    }
  }
}

export function resolveStageBattle(state: GameState, stageId: string, seed = 184): BattleResult {
  const stage = ALL_STAGES[stageId]
  if (!stage) {
    throw new Error(`Unknown stage: ${stageId}`)
  }

  const playerUnits = buildPlayerCombatUnits(state)
  const enemyUnits = buildEnemyCombatUnits(stage)
  const sim = simulateBattle(playerUnits, enemyUnits, stageId, seed)

  let rewards: BattleRewards
  if (!sim.victory) {
    rewards = {
      silver: 0,
      merit: Math.round(stage.rewardMerit * 0.25),
      exp: Math.round(stage.rewardExp * 0.3),
      firstClearBonus: 0,
    }
  } else {
    const isFirstClear = !state.clearedStageIds.includes(stage.id)
    const dropRng = createSeededRng(seed + stage.order * 97 + state.clearedStageIds.length * 13)
    const droppedItemTemplateId =
      stage.dropTemplateId && (isFirstClear || dropRng() < stage.dropChance)
        ? stage.dropTemplateId
        : undefined
    const unlockedGeneralId =
      stage.unlockGeneralId && !state.unlockedGeneralIds.includes(stage.unlockGeneralId)
        ? stage.unlockGeneralId
        : undefined
    const prevCap = getMainHallCap(state.clearedStageIds)
    const nextCap = getMainHallCap(
      isFirstClear ? [...state.clearedStageIds, stage.id] : state.clearedStageIds,
    )

    rewards = {
      silver: stage.rewardSilver,
      merit: stage.rewardMerit,
      exp: stage.rewardExp,
      firstClearBonus: isFirstClear ? stage.firstClearSilverBonus : 0,
      droppedItemTemplateId,
      unlockedGeneralId,
      newMainHallCap: nextCap > prevCap ? nextCap : undefined,
    }
  }

  return {
    ...sim,
    rewards,
  }
}

export function resolveShowcaseBattle(
  state: GameState,
  seed = 184,
  showcaseModel?: ShowcaseModelMeta | null,
): BattleResult {
  const playerUnits = buildPlayerCombatUnits(state)
  const enemyUnits: CombatUnitSnapshot[] = [
    {
      uid: 'enemy:showcase-boss',
      generalId: showcaseModel?.id ?? 'showcase-boss',
      side: 'enemy',
      faction: 'qun',
      nameVi: showcaseModel?.nameVi ?? 'Thủ Lĩnh Thử Nghiệm',
      nameEn: showcaseModel?.nameEn ?? 'Showcase Boss',
      level: 10,
      troopClass: 'strategist',
      slot: 4,
      troops: 760,
      maxTroops: 760,
      morale: 75,
      physicalAtk: 145,
      physicalDef: 82,
      tacticAtk: 175,
      tacticDef: 88,
      strategyAtk: 195,
      strategyDef: 92,
      glbPath: showcaseModel?.glbPath,
      isBoss: true,
      stunTurns: 0,
      defDownTurns: 0,
      atkUpTurns: 0,
      skill: {
        id: 'showcase-boss-cleave',
        nameVi: 'Cuồng Phong Loạn Trảm',
        nameEn: 'Tempest Cleave',
        descriptionVi: 'Quét cuồng phong toàn quân địch (145% Mưu Công) và giảm phòng thủ 2 lượt.',
        descriptionEn: 'Sweeps all foes with a tempest cleave (145% Strategy DMG) and lowers DEF.',
        channel: 'strategy',
        target: 'all-enemies',
        powerPct: 145,
        statusApplied: { type: 'def-down', duration: 2 },
      },
    },
    {
      uid: 'enemy:showcase-guard-1',
      generalId: 'linh-khan-vang',
      side: 'enemy',
      faction: 'qun',
      nameVi: 'Chiến Binh Tiền Phong',
      nameEn: 'Vanguard Infantry',
      level: 6,
      troopClass: 'infantry',
      slot: 3,
      troops: 360,
      maxTroops: 360,
      morale: 20,
      physicalAtk: 105,
      physicalDef: 64,
      tacticAtk: 95,
      tacticDef: 55,
      strategyAtk: 55,
      strategyDef: 50,
      stunTurns: 0,
      defDownTurns: 0,
      atkUpTurns: 0,
      skill: GENERALS['chau-thuong'].skill,
    },
    {
      uid: 'enemy:showcase-guard-2',
      generalId: 'linh-khan-vang-2',
      side: 'enemy',
      faction: 'qun',
      nameVi: 'Cung Thủ Hậu Phương',
      nameEn: 'Rearguard Archer',
      level: 6,
      troopClass: 'archer',
      slot: 7,
      troops: 310,
      maxTroops: 310,
      morale: 25,
      physicalAtk: 120,
      physicalDef: 48,
      tacticAtk: 128,
      tacticDef: 46,
      strategyAtk: 60,
      strategyDef: 44,
      stunTurns: 0,
      defDownTurns: 0,
      atkUpTurns: 0,
      skill: GENERALS['chau-thuong'].skill,
    },
  ]

  const sim = simulateBattle(playerUnits, enemyUnits, SHOWCASE_BATTLE_STAGE_ID, seed)
  return {
    ...sim,
    rewards: {
      silver: 0,
      merit: 0,
      exp: 0,
      firstClearBonus: 0,
    },
  }
}

export function migrateLoadedState(
  parsed: unknown,
  base: GameState = createInitialState(),
): GameState {
  if (!parsed || typeof parsed !== 'object') {
    return base
  }
  const candidate = parsed as Partial<GameState>
  if (
    typeof candidate.silver !== 'number' ||
    !Number.isFinite(candidate.silver) ||
    !candidate.buildings ||
    typeof candidate.buildings !== 'object' ||
    typeof candidate.buildings['main-hall'] !== 'number' ||
    !Number.isFinite(candidate.buildings['main-hall']) ||
    !candidate.generals ||
    typeof candidate.generals !== 'object' ||
    !candidate.formationAssignments ||
    typeof candidate.formationAssignments !== 'object' ||
    !candidate.activeFormationId
  ) {
    return base
  }

  const mergedBuildings = { ...base.buildings }
  for (const key of BUILDING_ORDER) {
    const val = candidate.buildings[key]
    if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
      mergedBuildings[key] = Math.floor(val)
    }
  }

  const mergedHeroSouls: Record<string, number> = {}
  if (
    candidate.heroSouls &&
    typeof candidate.heroSouls === 'object' &&
    !Array.isArray(candidate.heroSouls)
  ) {
    for (const [heroId, count] of Object.entries(candidate.heroSouls)) {
      if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
        mergedHeroSouls[heroId] = Math.floor(count)
      }
    }
  }

  const tavernTalkCount =
    typeof candidate.tavernTalkCount === 'number' &&
    Number.isFinite(candidate.tavernTalkCount) &&
    candidate.tavernTalkCount >= 0
      ? Math.floor(candidate.tavernTalkCount)
      : base.tavernTalkCount

  return {
    ...base,
    ...candidate,
    buildings: mergedBuildings,
    formationLevels: { ...base.formationLevels, ...candidate.formationLevels },
    formationAssignments: { ...base.formationAssignments, ...candidate.formationAssignments },
    techLevels: { ...base.techLevels, ...candidate.techLevels },
    heroSouls: mergedHeroSouls,
    tavernTalkCount,
  }
}

export function loadGameState(): GameState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialState()
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createInitialState()
    const parsed: unknown = JSON.parse(raw)
    return migrateLoadedState(parsed, createInitialState())
  } catch {
    return createInitialState()
  }
}

export function saveGameState(state: GameState): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}
