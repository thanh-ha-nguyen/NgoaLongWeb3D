import {
  FORMATIONS,
  GENERALS,
  TECHS,
  TROOP_CLASSES,
  TROOP_COUNTER_MATRIX,
  getEquipmentStat,
  getFormationBonusPct,
} from './data.ts'
import type {
  BattleEvent,
  BattleResult,
  BattleTargetOutcome,
  CampaignStageDef,
  CombatUnitSnapshot,
  DamageChannel,
  EquipmentItem,
  FormationId,
  GameState,
  GeneralTemplate,
  GridSlot,
  OwnedGeneral,
  StatusEffectType,
  TechId,
} from './types.ts'
import { EQUIPMENT_TEMPLATES } from './data.ts'

const GRID_TURN_ORDER: GridSlot[] = [0, 3, 6, 1, 4, 7, 2, 5, 8]
const MAX_BATTLE_ROUNDS = 30

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface ComputedGeneralStats {
  maxTroops: number
  physicalAtk: number
  physicalDef: number
  tacticAtk: number
  tacticDef: number
  strategyAtk: number
  strategyDef: number
  powerScore: number
}

export function computeGeneralStats(
  owned: OwnedGeneral,
  template: GeneralTemplate,
  equippedItems: EquipmentItem[],
  formationId: FormationId,
  formationLevel: number,
  techLevels: Record<TechId, number>,
): ComputedGeneralStats {
  let weaponStat = 0
  let armorStat = 0
  let horseStat = 0
  let cloakStat = 0
  let bookStat = 0
  let shieldStat = 0

  for (const item of equippedItems) {
    const itemTemplate = EQUIPMENT_TEMPLATES[item.templateId]
    if (!itemTemplate) continue
    const val = getEquipmentStat(itemTemplate, item.level)
    switch (itemTemplate.slot) {
      case 'weapon':
        weaponStat += val
        break
      case 'armor':
        armorStat += val
        break
      case 'horse':
        horseStat += val
        break
      case 'cloak':
        cloakStat += val
        break
      case 'book':
        bookStat += val
        break
      case 'shield':
        shieldStat += val
        break
    }
  }

  const profile = TROOP_CLASSES[template.troopClass]
  const formation = FORMATIONS[formationId]
  const formationMult = 1 + getFormationBonusPct(formationId, formationLevel) / 100
  const mult = (techId: TechId) => (formation.bonusType === techId ? formationMult : 1)

  const techVatCong = (techLevels['vat-cong'] - 1) * TECHS['vat-cong'].bonusPerLevel
  const techVatPhong = (techLevels['vat-phong'] - 1) * TECHS['vat-phong'].bonusPerLevel
  const techChienCong = (techLevels['chien-cong'] - 1) * TECHS['chien-cong'].bonusPerLevel
  const techChienPhong = (techLevels['chien-phong'] - 1) * TECHS['chien-phong'].bonusPerLevel
  const techMuuCong = (techLevels['muu-cong'] - 1) * TECHS['muu-cong'].bonusPerLevel
  const techMuuPhong = (techLevels['muu-phong'] - 1) * TECHS['muu-phong'].bonusPerLevel

  const maxTroops = template.baseTroops + (owned.level - 1) * template.troopsPerLevel
  const physicalAtk = Math.round(
    (template.might * 1.55 + owned.level * 7 + weaponStat + techVatCong) *
      profile.atkProfileMult *
      mult('vat-cong'),
  )
  const physicalDef = Math.round(
    (template.leadership * 0.95 + owned.level * 4 + armorStat + techVatPhong) *
      profile.defProfileMult *
      mult('vat-phong'),
  )
  const tacticAtk = Math.round(
    (template.might * 1.45 +
      template.leadership * 0.25 +
      owned.level * 7 +
      horseStat +
      techChienCong) *
      profile.atkProfileMult *
      mult('chien-cong'),
  )
  const tacticDef = Math.round(
    (template.leadership * 0.9 + owned.level * 4 + cloakStat + techChienPhong) *
      profile.defProfileMult *
      mult('chien-phong'),
  )
  const strategyAtk = Math.round(
    (template.intellect * 1.7 + owned.level * 7 + bookStat + techMuuCong) *
      profile.atkProfileMult *
      mult('muu-cong'),
  )
  const strategyDef = Math.round(
    (template.intellect * 0.85 +
      template.leadership * 0.25 +
      owned.level * 4 +
      shieldStat +
      techMuuPhong) *
      profile.defProfileMult *
      mult('muu-phong'),
  )

  const powerScore = Math.round(
    maxTroops * 0.65 +
      (physicalAtk + tacticAtk + strategyAtk) * 0.68 +
      (physicalDef + tacticDef + strategyDef) * 0.58,
  )

  return {
    maxTroops,
    physicalAtk,
    physicalDef,
    tacticAtk,
    tacticDef,
    strategyAtk,
    strategyDef,
    powerScore,
  }
}

export function buildPlayerCombatUnits(state: GameState): CombatUnitSnapshot[] {
  const formationId = state.activeFormationId
  const formationLevel = state.formationLevels[formationId] ?? 1
  const assignments = state.formationAssignments[formationId] ?? {}
  const itemById = new Map(state.inventory.map((item) => [item.instanceId, item]))
  const units: CombatUnitSnapshot[] = []

  for (const slot of GRID_TURN_ORDER) {
    const generalId = assignments[slot]
    if (!generalId) continue
    const owned = state.generals[generalId]
    const template = GENERALS[generalId]
    if (!owned || !template || owned.currentTroops <= 0) continue

    const equipped: EquipmentItem[] = []
    for (const itemId of Object.values(owned.equipment)) {
      if (!itemId) continue
      const found = itemById.get(itemId)
      if (found) equipped.push(found)
    }

    const stats = computeGeneralStats(
      owned,
      template,
      equipped,
      formationId,
      formationLevel,
      state.techLevels,
    )

    units.push({
      uid: `player:${generalId}`,
      generalId,
      side: 'player',
      faction: template.faction,
      nameVi: template.nameVi,
      nameEn: template.nameEn,
      level: owned.level,
      troopClass: template.troopClass,
      slot,
      troops: Math.min(owned.currentTroops, stats.maxTroops),
      maxTroops: stats.maxTroops,
      morale: template.troopClass === 'strategist' ? 75 : 50,
      physicalAtk: stats.physicalAtk,
      physicalDef: stats.physicalDef,
      tacticAtk: stats.tacticAtk,
      tacticDef: stats.tacticDef,
      strategyAtk: stats.strategyAtk,
      strategyDef: stats.strategyDef,
      skill: template.skill,
      stunTurns: 0,
      defDownTurns: 0,
      atkUpTurns: 0,
    })
  }

  return units
}

export function buildEnemyCombatUnits(stage: CampaignStageDef): CombatUnitSnapshot[] {
  return stage.enemies.map((enemy) => ({
    uid: `enemy:${enemy.id}`,
    generalId: enemy.id,
    side: 'enemy',
    faction: enemy.faction ?? (enemy.id === 'hl-3-b' ? 'wei' : 'qun'),
    nameVi: enemy.nameVi,
    nameEn: enemy.nameEn,
    level: enemy.level,
    troopClass: enemy.troopClass,
    slot: enemy.slot,
    troops: enemy.maxTroops,
    maxTroops: enemy.maxTroops,
    morale: enemy.troopClass === 'strategist' ? 75 : 50,
    physicalAtk: enemy.physicalAtk,
    physicalDef: enemy.physicalDef,
    tacticAtk: enemy.tacticAtk,
    tacticDef: enemy.tacticDef,
    strategyAtk: enemy.strategyAtk,
    strategyDef: enemy.strategyDef,
    skill: enemy.skill,
    isBoss: enemy.isBoss,
    stunTurns: 0,
    defDownTurns: 0,
    atkUpTurns: 0,
  }))
}

function getSlotRow(slot: GridSlot): number {
  return Math.floor(slot / 3)
}

function getSlotCol(slot: GridSlot): number {
  return slot % 3
}

function clampMorale(value: number): number {
  return Math.max(0, Math.min(200, Math.round(value)))
}

function findPrimaryTarget(
  actor: CombatUnitSnapshot,
  livingOpponents: CombatUnitSnapshot[],
): CombatUnitSnapshot | undefined {
  if (livingOpponents.length === 0) return undefined
  const actorRow = getSlotRow(actor.slot)
  const sorted = [...livingOpponents].sort((a, b) => {
    const rowDistA = Math.abs(getSlotRow(a.slot) - actorRow)
    const rowDistB = Math.abs(getSlotRow(b.slot) - actorRow)
    if (rowDistA !== rowDistB) return rowDistA - rowDistB
    const colA = getSlotCol(a.slot)
    const colB = getSlotCol(b.slot)
    if (colA !== colB) return colA - colB
    return a.slot - b.slot
  })
  return sorted[0]
}

function getChannelStats(
  actor: CombatUnitSnapshot,
  target: CombatUnitSnapshot,
  channel: DamageChannel,
): { atk: number; def: number } {
  switch (channel) {
    case 'physical':
      return { atk: actor.physicalAtk, def: target.physicalDef }
    case 'tactic':
      return { atk: actor.tacticAtk, def: target.tacticDef }
    case 'strategy':
      return { atk: actor.strategyAtk, def: target.strategyDef }
  }
}

function computeDamageHit(
  actor: CombatUnitSnapshot,
  target: CombatUnitSnapshot,
  channel: DamageChannel,
  powerPct: number,
  moraleScale: number,
  rng: () => number,
): { damage: number; isCrit: boolean; counterMultiplier: number } {
  const { atk, def } = getChannelStats(actor, target, channel)
  const effectiveAtk = atk * (actor.atkUpTurns > 0 ? 1.22 : 1.0)
  const effectiveDef = def * (target.defDownTurns > 0 ? 0.78 : 1.0)
  const troopRatio = 0.45 + 0.55 * (actor.troops / Math.max(1, actor.maxTroops))
  const counterMultiplier =
    channel === 'strategy' ? 1.0 : TROOP_COUNTER_MATRIX[actor.troopClass][target.troopClass]

  const baseRaw = Math.max(14, effectiveAtk * 1.18 - effectiveDef * 0.52)
  const isCrit = rng() < TROOP_CLASSES[actor.troopClass].critChance
  const critMult = isCrit ? 1.5 : 1.0
  const variance = 0.95 + rng() * 0.1

  const damage = Math.max(
    12,
    Math.round(
      baseRaw *
        (powerPct / 100) *
        troopRatio *
        counterMultiplier *
        moraleScale *
        critMult *
        variance,
    ),
  )

  return { damage, isCrit, counterMultiplier }
}

function cloneUnits(units: CombatUnitSnapshot[]): CombatUnitSnapshot[] {
  return units.map((u) => ({ ...u }))
}

export function simulateBattle(
  playerUnitsInput: CombatUnitSnapshot[],
  enemyUnitsInput: CombatUnitSnapshot[],
  stageId: string,
  seed = 184,
): Omit<BattleResult, 'rewards'> {
  const rng = createSeededRng(seed)
  const initialUnits = [...cloneUnits(playerUnitsInput), ...cloneUnits(enemyUnitsInput)]
  const units = cloneUnits(initialUnits)
  const events: BattleEvent[] = []

  const livingOnSide = (side: 'player' | 'enemy') =>
    units
      .filter((u) => u.side === side && u.troops > 0)
      .sort((a, b) => GRID_TURN_ORDER.indexOf(a.slot) - GRID_TURN_ORDER.indexOf(b.slot))

  let roundsPlayed = 0

  for (let round = 1; round <= MAX_BATTLE_ROUNDS; round++) {
    const playersStart = livingOnSide('player')
    const enemiesStart = livingOnSide('enemy')
    if (playersStart.length === 0 || enemiesStart.length === 0) break

    roundsPlayed = round

    const turnQueue: CombatUnitSnapshot[] = []
    const maxLen = Math.max(playersStart.length, enemiesStart.length)
    for (let i = 0; i < maxLen; i++) {
      if (i < playersStart.length) turnQueue.push(playersStart[i])
      if (i < enemiesStart.length) turnQueue.push(enemiesStart[i])
    }

    for (const actor of turnQueue) {
      if (actor.troops <= 0) continue
      const foes = livingOnSide(actor.side === 'player' ? 'enemy' : 'player')
      if (foes.length === 0) break

      if (actor.stunTurns > 0) {
        actor.stunTurns -= 1
        events.push({
          round,
          actorUid: actor.uid,
          actorSide: actor.side,
          kind: 'stunned',
          channel: 'physical',
          actorMoraleAfter: actor.morale,
          outcomes: [],
          logTextVi: `Lượt ${round}: ${actor.nameVi} bị Choáng, bỏ qua lượt!`,
          logTextEn: `Round ${round}: ${actor.nameEn} is Stunned and skips their turn!`,
        })
        if (actor.atkUpTurns > 0) actor.atkUpTurns -= 1
        if (actor.defDownTurns > 0) actor.defDownTurns -= 1
        continue
      }

      const useSkill = actor.morale >= 100

      if (useSkill) {
        const excessMorale = Math.max(0, actor.morale - 100)
        const moraleScale = 1 + excessMorale * 0.005
        actor.morale = clampMorale(actor.morale - 100 + (actor.skill.moraleDeltaSelf ?? 0))

        const allies = livingOnSide(actor.side)
        let targets: CombatUnitSnapshot[] = []

        if (actor.skill.target === 'all-allies') {
          targets = allies
        } else if (actor.skill.target === 'all-enemies') {
          targets = foes
        } else {
          const primary = findPrimaryTarget(actor, foes)
          if (primary) {
            if (actor.skill.target === 'single') {
              targets = [primary]
            } else if (actor.skill.target === 'row') {
              const targetRow = getSlotRow(primary.slot)
              targets = foes.filter((f) => getSlotRow(f.slot) === targetRow)
            } else if (actor.skill.target === 'column') {
              const targetCol = getSlotCol(primary.slot)
              targets = foes.filter((f) => getSlotCol(f.slot) === targetCol)
            }
          }
        }

        const outcomes: BattleTargetOutcome[] = []
        let totalDamage = 0
        let totalHeal = 0

        for (const target of targets) {
          if (actor.skill.target === 'all-allies') {
            const healAmount = actor.skill.healPct
              ? Math.max(
                  15,
                  Math.round(actor.strategyAtk * (actor.skill.healPct / 100) * moraleScale),
                )
              : 0
            target.troops = Math.min(target.maxTroops, target.troops + healAmount)
            const moraleGain = actor.skill.moraleDeltaAllies ?? 0
            target.morale = clampMorale(target.morale + moraleGain)
            let appliedStatus: StatusEffectType | undefined
            if (actor.skill.statusApplied?.type === 'atk-up') {
              target.atkUpTurns = Math.max(target.atkUpTurns, actor.skill.statusApplied.duration)
              appliedStatus = 'atk-up'
            }
            totalHeal += healAmount
            outcomes.push({
              targetUid: target.uid,
              damage: 0,
              heal: healAmount,
              isCrit: false,
              counterMultiplier: 1,
              moraleDelta: moraleGain,
              statusApplied: appliedStatus,
              remainingTroops: target.troops,
              remainingMorale: target.morale,
            })
          } else {
            const hit = computeDamageHit(
              actor,
              target,
              actor.skill.channel,
              actor.skill.powerPct,
              moraleScale,
              rng,
            )
            target.troops = Math.max(0, target.troops - hit.damage)
            const moraleDelta = actor.skill.moraleDeltaEnemies ?? 0
            target.morale = clampMorale(target.morale + moraleDelta)
            totalDamage += hit.damage

            let appliedStatus: StatusEffectType | undefined
            if (target.troops > 0 && actor.skill.statusApplied) {
              const chance = actor.skill.statusApplied.chance ?? 1
              if (actor.skill.statusApplied.type === 'atk-up') {
                actor.atkUpTurns = Math.max(actor.atkUpTurns, actor.skill.statusApplied.duration)
                appliedStatus = 'atk-up'
              } else if (rng() < chance) {
                if (actor.skill.statusApplied.type === 'def-down') {
                  target.defDownTurns = Math.max(
                    target.defDownTurns,
                    actor.skill.statusApplied.duration,
                  )
                  appliedStatus = 'def-down'
                } else if (actor.skill.statusApplied.type === 'stun') {
                  target.stunTurns = Math.max(target.stunTurns, actor.skill.statusApplied.duration)
                  appliedStatus = 'stun'
                }
              }
            }

            outcomes.push({
              targetUid: target.uid,
              damage: hit.damage,
              heal: 0,
              isCrit: hit.isCrit,
              counterMultiplier: hit.counterMultiplier,
              moraleDelta,
              statusApplied: appliedStatus,
              remainingTroops: target.troops,
              remainingMorale: target.morale,
            })
          }
        }

        const summary =
          actor.skill.target === 'all-allies'
            ? `hồi ${totalHeal} lính & +${actor.skill.moraleDeltaAllies ?? 0} Sĩ Khí toàn quân!`
            : `gây ${totalDamage} sát thương (${targets.length} mục tiêu)!`
        const summaryEn =
          actor.skill.target === 'all-allies'
            ? `heals ${totalHeal} troops & +${actor.skill.moraleDeltaAllies ?? 0} Morale to all allies!`
            : `deals ${totalDamage} DMG (${targets.length} target${targets.length === 1 ? '' : 's'})!`

        events.push({
          round,
          actorUid: actor.uid,
          actorSide: actor.side,
          kind: 'skill',
          channel: actor.skill.channel,
          skillNameVi: actor.skill.nameVi,
          skillNameEn: actor.skill.nameEn,
          actorMoraleAfter: actor.morale,
          outcomes,
          logTextVi: `Lượt ${round}: ${actor.nameVi} tung [${actor.skill.nameVi}] ${summary}`,
          logTextEn: `Round ${round}: ${actor.nameEn} casts [${actor.skill.nameEn}] — ${summaryEn}`,
        })
      } else {
        const target = findPrimaryTarget(actor, foes)
        if (target) {
          const channel: DamageChannel = actor.troopClass === 'strategist' ? 'strategy' : 'physical'
          const hit = computeDamageHit(actor, target, channel, 100, 1, rng)
          target.troops = Math.max(0, target.troops - hit.damage)
          actor.morale = clampMorale(actor.morale + 25)
          const defenderMoraleGain = target.troops > 0 ? 25 : 0
          target.morale = clampMorale(target.morale + defenderMoraleGain)

          events.push({
            round,
            actorUid: actor.uid,
            actorSide: actor.side,
            kind: 'normal',
            channel,
            actorMoraleAfter: actor.morale,
            outcomes: [
              {
                targetUid: target.uid,
                damage: hit.damage,
                heal: 0,
                isCrit: hit.isCrit,
                counterMultiplier: hit.counterMultiplier,
                moraleDelta: defenderMoraleGain,
                remainingTroops: target.troops,
                remainingMorale: target.morale,
              },
            ],
            logTextVi: `Lượt ${round}: ${actor.nameVi} đánh ${target.nameVi} gây ${hit.damage}${hit.isCrit ? ' (BẠO KÍCH!)' : ''}`,
            logTextEn: `Round ${round}: ${actor.nameEn} strikes ${target.nameEn} for ${hit.damage}${hit.isCrit ? ' (CRIT!)' : ''}`,
          })
        }
      }

      if (actor.atkUpTurns > 0) actor.atkUpTurns -= 1
      if (actor.defDownTurns > 0) actor.defDownTurns -= 1

      if (livingOnSide('player').length === 0 || livingOnSide('enemy').length === 0) {
        break
      }
    }
  }

  const playerAlive = livingOnSide('player').length > 0
  const enemyAlive = livingOnSide('enemy').length > 0
  const victory = playerAlive && !enemyAlive

  return {
    stageId,
    victory,
    roundsPlayed,
    initialUnits,
    finalUnits: units,
    events,
  }
}
