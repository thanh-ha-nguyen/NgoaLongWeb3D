export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

export type BuildingId =
  'main-hall' | 'training-ground' | 'barracks' | 'armory' | 'strategy-hall' | 'market' | 'tavern'

export type TroopClass = 'infantry' | 'spearman' | 'cavalry' | 'archer' | 'strategist'

export type DamageChannel = 'physical' | 'tactic' | 'strategy'

export type EquipmentSlot = 'weapon' | 'armor' | 'horse' | 'cloak' | 'book' | 'shield'

export type EquipmentRarity = 'white' | 'blue' | 'green' | 'yellow'

export type FormationId =
  'ngu-lan' | 'phong-thi' | 'co-hanh' | 'truong-xa' | 'hac-duc' | 'nhan-hanh'

export type TechId =
  'vat-cong' | 'vat-phong' | 'chien-cong' | 'chien-phong' | 'muu-cong' | 'muu-phong'

export type GridSlot = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

export type SkillTarget = 'single' | 'row' | 'column' | 'all-enemies' | 'all-allies'

export type StatusEffectType = 'stun' | 'def-down' | 'atk-up'

export type FactionId = 'shu' | 'wei' | 'wu' | 'qun'

export interface SkillDef {
  id: string
  nameVi: string
  nameEn: string
  descriptionVi: string
  descriptionEn: string
  channel: DamageChannel
  target: SkillTarget
  powerPct: number
  healPct?: number
  moraleDeltaSelf?: number
  moraleDeltaAllies?: number
  moraleDeltaEnemies?: number
  statusApplied?: {
    type: StatusEffectType
    duration: number
    chance?: number
  }
}

export interface GeneralTemplate {
  id: string
  nameVi: string
  nameEn: string
  titleVi: string
  titleEn: string
  faction: FactionId
  troopClass: TroopClass
  baseTroops: number
  troopsPerLevel: number
  leadership: number
  might: number
  intellect: number
  skill: SkillDef
  unlockStageId?: string
  recruitSource?: 'campaign' | 'tavern'
  requiredSouls?: number
  recruitCostSilver: number
}

export interface OwnedGeneral {
  id: string
  level: number
  exp: number
  currentTroops: number
  equipment: Partial<Record<EquipmentSlot, string>>
}

export interface EquipmentTemplate {
  id: string
  nameVi: string
  nameEn: string
  slot: EquipmentSlot
  rarity: EquipmentRarity
  baseStat: number
  statPerLevel: number
  buyCostSilver?: number
  sellValueSilver: number
}

export interface EquipmentItem {
  instanceId: string
  templateId: string
  level: number
}

export interface FormationDef {
  id: FormationId
  nameVi: string
  nameEn: string
  bonusStatLabelVi: string
  bonusStatLabelEn: string
  bonusType: TechId
  baseBonusPct: number
  bonusPctPerLevel: number
  slotsByUnlockOrder: [GridSlot, GridSlot, GridSlot, GridSlot, GridSlot]
}

export interface TechDef {
  id: TechId
  nameVi: string
  nameEn: string
  descriptionVi: string
  descriptionEn: string
  bonusPerLevel: number
}

export interface BuildingDef {
  id: BuildingId
  nameVi: string
  nameEn: string
  categoryVi: string
  categoryEn: string
  descriptionVi: string
  descriptionEn: string
  maxLevel: number
}

export interface CampaignEnemyUnit {
  id: string
  nameVi: string
  nameEn: string
  faction?: FactionId
  level: number
  troopClass: TroopClass
  slot: GridSlot
  maxTroops: number
  physicalAtk: number
  physicalDef: number
  tacticAtk: number
  tacticDef: number
  strategyAtk: number
  strategyDef: number
  skill: SkillDef
  glbPath?: string
  isBoss?: boolean
}

export interface CampaignStageDef {
  id: string
  mapId: string
  order: number
  nameVi: string
  nameEn: string
  difficultyLabelVi: string
  difficultyLabelEn: string
  recommendedPower: number
  isBoss: boolean
  formationId: FormationId
  enemies: CampaignEnemyUnit[]
  rewardSilver: number
  rewardMerit: number
  rewardExp: number
  firstClearSilverBonus: number
  dropTemplateId?: string
  dropChance: number
  unlockGeneralId?: string
}

export interface CampaignMapDef {
  id: string
  order: number
  nameVi: string
  nameEn: string
  factionLabelVi: string
  factionLabelEn: string
  requiredMainHallLevel: number
  requiredPrevMapId?: string
  unlocksMainHallCap: number
  descriptionVi: string
  descriptionEn: string
  stages: CampaignStageDef[]
}

export interface CombatUnitSnapshot {
  uid: string
  generalId: string
  side: 'player' | 'enemy'
  faction?: FactionId
  nameVi: string
  nameEn: string
  level: number
  troopClass: TroopClass
  slot: GridSlot
  troops: number
  maxTroops: number
  morale: number
  physicalAtk: number
  physicalDef: number
  tacticAtk: number
  tacticDef: number
  strategyAtk: number
  strategyDef: number
  skill: SkillDef
  glbPath?: string
  isBoss?: boolean
  stunTurns: number
  defDownTurns: number
  atkUpTurns: number
}

export interface BattleTargetOutcome {
  targetUid: string
  damage: number
  heal: number
  isCrit: boolean
  counterMultiplier: number
  moraleDelta: number
  statusApplied?: StatusEffectType
  remainingTroops: number
  remainingMorale: number
}

export interface BattleEvent {
  round: number
  actorUid: string
  actorSide: 'player' | 'enemy'
  kind: 'normal' | 'skill' | 'stunned'
  channel: DamageChannel
  skillNameVi?: string
  skillNameEn?: string
  actorMoraleAfter: number
  outcomes: BattleTargetOutcome[]
  logTextVi: string
  logTextEn: string
}

export interface BattleRewards {
  silver: number
  merit: number
  exp: number
  firstClearBonus: number
  droppedItemTemplateId?: string
  unlockedGeneralId?: string
  newMainHallCap?: number
}

export interface BattleResult {
  stageId: string
  victory: boolean
  roundsPlayed: number
  initialUnits: CombatUnitSnapshot[]
  finalUnits: CombatUnitSnapshot[]
  events: BattleEvent[]
  rewards: BattleRewards
}

export interface ActivityEntry {
  id: string
  textVi: string
  textEn: string
  tone: 'info' | 'success' | 'warning'
}

export interface GameState {
  year: number
  season: Season
  silver: number
  grain: number
  reserveTroops: number
  merit: number
  orders: number
  maxOrders: number
  marketGrainPrice: number
  buildings: Record<BuildingId, number>
  generals: Record<string, OwnedGeneral>
  unlockedGeneralIds: string[]
  inventory: EquipmentItem[]
  nextItemSeq: number
  activeFormationId: FormationId
  formationLevels: Record<FormationId, number>
  formationAssignments: Record<FormationId, Partial<Record<GridSlot, string>>>
  techLevels: Record<TechId, number>
  clearedStageIds: string[]
  heroSouls: Record<string, number>
  tavernTalkCount: number
  activityLog: ActivityEntry[]
}

export type GameAction =
  | { type: 'UPGRADE_BUILDING'; buildingId: BuildingId }
  | { type: 'COLLECT_TAX' }
  | { type: 'ADVANCE_SEASON' }
  | { type: 'RECRUIT_RESERVE_TROOPS'; amount: number }
  | { type: 'CLAIM_MILITIA' }
  | { type: 'REPLENISH_ALL_GENERALS' }
  | { type: 'TRAIN_GENERAL'; generalId: string; mode: 'merit' | 'silver' }
  | { type: 'RECRUIT_GENERAL'; generalId: string }
  | { type: 'BUY_EQUIPMENT'; templateId: string }
  | { type: 'ENHANCE_EQUIPMENT'; instanceId: string }
  | { type: 'EQUIP_ITEM'; generalId: string; instanceId: string }
  | { type: 'UNEQUIP_ITEM'; generalId: string; slot: EquipmentSlot }
  | { type: 'SELL_EQUIPMENT'; instanceId: string }
  | { type: 'UPGRADE_FORMATION'; formationId: FormationId }
  | { type: 'SET_ACTIVE_FORMATION'; formationId: FormationId }
  | {
      type: 'ASSIGN_FORMATION_SLOT'
      formationId: FormationId
      slot: GridSlot
      generalId: string | null
    }
  | { type: 'UPGRADE_TECH'; techId: TechId }
  | { type: 'TRADE_GRAIN'; direction: 'buy' | 'sell'; amount: number }
  | { type: 'TAVERN_TALK'; seed?: number }
  | { type: 'EXCHANGE_HERO_SOULS'; generalId: string }
  | { type: 'APPLY_BATTLE_RESULT'; result: BattleResult }
  | { type: 'REGEN_ORDERS' }
  | { type: 'RESET_SAVE' }
