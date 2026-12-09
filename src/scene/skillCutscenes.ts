import type { CutsceneMode } from '../game/settings.ts'
import type { BattleEvent, CombatUnitSnapshot } from '../game/types.ts'

export type CutsceneStyleId = 'imperial-closeup' | 'orbit-strike' | 'calligraphy-slash'

export type CutsceneCameraMode = 'closeup' | 'orbit-track' | 'steady-punch'

export type CutsceneOverlayMode = 'letterbox-crest' | 'minimal-badge' | 'diagonal-slash'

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
