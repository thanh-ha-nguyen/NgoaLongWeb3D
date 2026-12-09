import { GENERALS } from '../game/data.ts'
import type { CutsceneMode } from '../game/settings.ts'
import type { BattleEvent, CombatUnitSnapshot, FactionId, TroopClass } from '../game/types.ts'

export type CutsceneStyleId = 'imperial-closeup' | 'orbit-strike' | 'calligraphy-slash'

export type CutsceneCameraMode = 'closeup' | 'orbit-track' | 'steady-punch'

export type CutsceneOverlayMode = 'letterbox-crest' | 'minimal-badge' | 'diagonal-slash'

export type HeroCrestId = 'shu-jade' | 'wei-cobalt' | 'wu-crimson' | 'qun-bronze'

export type FactionCssClass = `faction-${FactionId}`

export type CalligraphyVariant = 'imperial-seal' | 'banner-crest' | 'ink-brush'

export interface FactionCutsceneTheme {
  faction: FactionId
  crestId: HeroCrestId
  cssClass: FactionCssClass
  accentColor: string
  glowColor: string
  badgeBgColor: string
  sealBorderColor: string
  factionLabelVi: string
  factionLabelEn: string
}

export interface HeroCutsceneEmblem extends FactionCutsceneTheme {
  isBoss: boolean
  bossLabelVi: string
  bossLabelEn: string
  calligraphyVariant: CalligraphyVariant
  troopClass: TroopClass
  side: 'player' | 'enemy'
}

export type HeroCutsceneActorInput = Partial<
  Pick<CombatUnitSnapshot, 'isBoss' | 'generalId' | 'faction'>
> &
  Pick<CombatUnitSnapshot, 'troopClass' | 'side'>

export interface CutsceneStyleDef {
  id: CutsceneStyleId
  nameVi: string
  nameEn: string
  baseDurationMs: number
  cameraMode: CutsceneCameraMode
  overlayMode: CutsceneOverlayMode
}

export interface ActiveCutsceneState {
  style: CutsceneStyleDef
  actor: CombatUnitSnapshot
  event: BattleEvent
  primaryTargetUid?: string
}

export const FACTION_CUTSCENE_THEMES: Record<FactionId, FactionCutsceneTheme> = {
  shu: {
    faction: 'shu',
    crestId: 'shu-jade',
    cssClass: 'faction-shu',
    accentColor: '#44d18c',
    glowColor: 'rgba(68, 209, 140, 0.42)',
    badgeBgColor: 'rgba(14, 46, 33, 0.92)',
    sealBorderColor: '#7ce8b4',
    factionLabelVi: 'Thục',
    factionLabelEn: 'Shu',
  },
  wei: {
    faction: 'wei',
    crestId: 'wei-cobalt',
    cssClass: 'faction-wei',
    accentColor: '#5b9dff',
    glowColor: 'rgba(91, 157, 255, 0.42)',
    badgeBgColor: 'rgba(15, 34, 66, 0.92)',
    sealBorderColor: '#8cbaff',
    factionLabelVi: 'Ngụy',
    factionLabelEn: 'Wei',
  },
  wu: {
    faction: 'wu',
    crestId: 'wu-crimson',
    cssClass: 'faction-wu',
    accentColor: '#ff6a4d',
    glowColor: 'rgba(255, 106, 77, 0.42)',
    badgeBgColor: 'rgba(56, 19, 15, 0.92)',
    sealBorderColor: '#ff9680',
    factionLabelVi: 'Ngô',
    factionLabelEn: 'Wu',
  },
  qun: {
    faction: 'qun',
    crestId: 'qun-bronze',
    cssClass: 'faction-qun',
    accentColor: '#f2b34c',
    glowColor: 'rgba(242, 179, 76, 0.42)',
    badgeBgColor: 'rgba(48, 33, 12, 0.92)',
    sealBorderColor: '#f7cf86',
    factionLabelVi: 'Quần',
    factionLabelEn: 'Warlords',
  },
}

const CALLIGRAPHY_VARIANTS: readonly CalligraphyVariant[] = [
  'imperial-seal',
  'banner-crest',
  'ink-brush',
]

function resolveActorFaction(actor: HeroCutsceneActorInput): FactionId {
  if (actor.faction && Object.hasOwn(FACTION_CUTSCENE_THEMES, actor.faction)) {
    return actor.faction
  }
  if (actor.generalId) {
    const knownGeneral = GENERALS[actor.generalId]
    if (knownGeneral) {
      return knownGeneral.faction
    }
    if (actor.generalId === 'hl-3-b') {
      return 'wei'
    }
  }
  return actor.side === 'player' ? 'shu' : 'qun'
}

function resolveCalligraphyVariant(
  actor: HeroCutsceneActorInput,
  faction: FactionId,
): CalligraphyVariant {
  if (actor.isBoss) {
    return 'imperial-seal'
  }
  if (actor.troopClass === 'strategist') {
    return 'ink-brush'
  }
  if (actor.generalId && actor.generalId.length > 0) {
    let hash = faction.charCodeAt(0)
    for (let i = 0; i < actor.generalId.length; i++) {
      hash = (hash * 31 + actor.generalId.charCodeAt(i)) >>> 0
    }
    return CALLIGRAPHY_VARIANTS[hash % CALLIGRAPHY_VARIANTS.length]
  }
  if (actor.troopClass === 'cavalry') return 'imperial-seal'
  if (actor.troopClass === 'archer') return 'ink-brush'
  return 'banner-crest'
}

export function buildHeroCutsceneEmblem(actor: HeroCutsceneActorInput): HeroCutsceneEmblem {
  const faction = resolveActorFaction(actor)
  const theme = FACTION_CUTSCENE_THEMES[faction]
  const isBoss = Boolean(actor.isBoss)

  return {
    ...theme,
    isBoss,
    bossLabelVi: 'Thủ Lĩnh',
    bossLabelEn: 'Boss',
    calligraphyVariant: resolveCalligraphyVariant(actor, faction),
    troopClass: actor.troopClass,
    side: actor.side,
  }
}

export const SKILL_CUTSCENE_STYLES: CutsceneStyleDef[] = [
  {
    id: 'imperial-closeup',
    nameVi: 'Cận Cảnh Hoàng Kim',
    nameEn: 'Imperial Close-up',
    baseDurationMs: 1250,
    cameraMode: 'closeup',
    overlayMode: 'letterbox-crest',
  },
  {
    id: 'orbit-strike',
    nameVi: 'Xoay Trận Xuất Kích',
    nameEn: 'Dynamic Orbit Strike',
    baseDurationMs: 1300,
    cameraMode: 'orbit-track',
    overlayMode: 'minimal-badge',
  },
  {
    id: 'calligraphy-slash',
    nameVi: 'Bút Pháp Phá Trận',
    nameEn: 'Calligraphy Slash',
    baseDurationMs: 1150,
    cameraMode: 'steady-punch',
    overlayMode: 'diagonal-slash',
  },
]

export function pickNextCutsceneStyle(
  lastStyleId: CutsceneStyleId | null,
  seed: number,
): CutsceneStyleDef {
  const pool =
    SKILL_CUTSCENE_STYLES.length > 1 && lastStyleId
      ? SKILL_CUTSCENE_STYLES.filter((s) => s.id !== lastStyleId)
      : SKILL_CUTSCENE_STYLES
  const idx = Math.abs(Math.floor(seed)) % pool.length
  return pool[idx]
}

export function shouldPlayCutscene(
  event: BattleEvent,
  actor: CombatUnitSnapshot | undefined,
  mode: CutsceneMode,
): boolean {
  if (event.kind !== 'skill' || mode === 'off') return false
  if (mode === 'allies-boss') {
    return event.actorSide === 'player' || Boolean(actor?.isBoss)
  }
  return true
}
