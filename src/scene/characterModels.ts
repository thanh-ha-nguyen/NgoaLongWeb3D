import type { GraphicsQuality } from '../game/settings.ts'
import type { CombatUnitSnapshot } from '../game/types.ts'
import { getLodProfile } from './lod.ts'

export type CharacterModelId = 'shadow-reaper' | 'spectral-warden'

export type CharacterAnimationClip = 'Idle' | 'Move' | 'Attack' | 'Skill' | 'Hit' | 'Death'

export type CharacterClipVariant = 'random' | 1 | 2 | 3

export type GlbNodeLodTier = 'core' | 'lod1' | 'lod0'

export interface CharacterModelDef {
  id: CharacterModelId
  glbPath: string
  nameVi: string
  nameEn: string
  titleVi: string
  titleEn: string
  clips: ReadonlyArray<CharacterAnimationClip>
}

export const CHARACTER_ANIMATION_CLIPS: ReadonlyArray<CharacterAnimationClip> = [
  'Idle',
  'Move',
  'Attack',
  'Skill',
  'Hit',
  'Death',
]

export function isLoopingAnimationCategory(clip: CharacterAnimationClip): boolean {
  return clip === 'Idle' || clip === 'Move'
}

export function collectCategoryClipNames(
  availableClipNames: ReadonlyArray<string>,
  category: CharacterAnimationClip,
): string[] {
  const prefix = `${category}_`
  const variants = availableClipNames.filter((name) => name.startsWith(prefix))
  if (variants.length > 0) {
    return variants
  }
  return availableClipNames.includes(category) ? [category] : []
}

export function pickRandomAnimationClipName(
  availableClipNames: ReadonlyArray<string>,
  category: CharacterAnimationClip,
  lastPlayedName: string | null = null,
  rng: () => number = Math.random,
): string | null {
  const candidates = collectCategoryClipNames(availableClipNames, category)
  if (candidates.length === 0) return null
  if (candidates.length === 1) return candidates[0] ?? null

  const pool =
    lastPlayedName && candidates.includes(lastPlayedName)
      ? candidates.filter((name) => name !== lastPlayedName)
      : candidates
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length))
  return pool[idx] ?? candidates[0] ?? null
}

export function pickAnimationClipName(
  availableClipNames: ReadonlyArray<string>,
  category: CharacterAnimationClip,
  variant: CharacterClipVariant = 'random',
  lastPlayedName: string | null = null,
  rng: () => number = Math.random,
): string | null {
  if (variant !== 'random') {
    const exact = `${category}_${variant}`
    if (availableClipNames.includes(exact)) {
      return exact
    }
  }
  return pickRandomAnimationClipName(availableClipNames, category, lastPlayedName, rng)
}

export const SHOWCASE_AUTO_CYCLE_MS = 3000

export const SHOWCASE_AUTO_CYCLE_CLIPS: ReadonlyArray<CharacterAnimationClip> = [
  'Idle',
  'Move',
  'Attack',
  'Skill',
]

export function isShowcaseAutoCycleClip(clip: CharacterAnimationClip): boolean {
  return SHOWCASE_AUTO_CYCLE_CLIPS.includes(clip)
}

export function pickNextShowcaseAutoClip(
  currentClip: CharacterAnimationClip | null = null,
  rng: () => number = Math.random,
): CharacterAnimationClip {
  const pool =
    currentClip && SHOWCASE_AUTO_CYCLE_CLIPS.includes(currentClip)
      ? SHOWCASE_AUTO_CYCLE_CLIPS.filter((c) => c !== currentClip)
      : SHOWCASE_AUTO_CYCLE_CLIPS
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length))
  return pool[idx] ?? 'Idle'
}

export const SHOWCASE_BATTLE_STAGE_ID = 'showcase-shadow-reaper'

export const CHARACTER_MODELS: Record<CharacterModelId, CharacterModelDef> = {
  'shadow-reaper': {
    id: 'shadow-reaper',
    glbPath: '/models/shadow-reaper.glb',
    nameVi: 'U Minh Ảnh Sát',
    nameEn: 'Shadow Reaper',
    titleVi: 'Hư Không Nguyệt Trảm',
    titleEn: 'Void Crescent Wraith',
    clips: CHARACTER_ANIMATION_CLIPS,
  },
  'spectral-warden': {
    id: 'spectral-warden',
    glbPath: '/models/spectral-warden.glb',
    nameVi: 'U Linh Giám Quân',
    nameEn: 'Spectral Warden',
    titleVi: 'Trọng Bộ Binh U Hỏa',
    titleEn: 'Hellfire Heavy Infantry',
    clips: CHARACTER_ANIMATION_CLIPS,
  },
}

const SHADOW_REAPER_GENERAL_IDS = new Set(['shadow-reaper', 'truong-bao', 'truong-giac'])
const NON_SHADOW_CASTING_PREFIXES = [
  'SlashArc',
  'AuraRay',
  'GroundShadow',
  'SmokeWisp',
  'CloakAsh',
  'CyanEye',
  'MouthFire',
]

export function classifyGlbNodeLod(nodeName: string): GlbNodeLodTier {
  if (nodeName.endsWith('_LOD0')) return 'lod0'
  if (nodeName.endsWith('_LOD1')) return 'lod1'
  return 'core'
}

export function shouldShowGlbNodeForLod(nodeName: string, quality: GraphicsQuality): boolean {
  const tier = classifyGlbNodeLod(nodeName)
  if (tier === 'core') return true
  const profile = getLodProfile(quality)
  if (tier === 'lod1') return profile.showBuildingTrims
  return profile.showBuildingFineProps
}

export function shouldCastShadowForGlbNode(nodeName: string, quality: GraphicsQuality): boolean {
  for (const prefix of NON_SHADOW_CASTING_PREFIXES) {
    if (nodeName.startsWith(prefix)) return false
  }
  const profile = getLodProfile(quality)
  const tier = classifyGlbNodeLod(nodeName)
  if (tier === 'core') return true
  return profile.castShadowsOnProps
}

export interface PublicGlbModelEntry {
  id: string
  glbPath: string
}

export interface ShowcaseModelMeta {
  id: string
  glbPath: string
  nameVi: string
  nameEn: string
  titleVi: string
  titleEn: string
}

export function formatModelSlugLabel(id: string): string {
  const leaf = id.split('/').pop() ?? id
  const words = leaf
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  return words.join(' ') || id
}

export function resolveShowcaseModelMeta(entry: PublicGlbModelEntry): ShowcaseModelMeta {
  const known = CHARACTER_MODELS[entry.id as CharacterModelId]
  if (known) {
    return {
      id: known.id,
      glbPath: entry.glbPath,
      nameVi: known.nameVi,
      nameEn: known.nameEn,
      titleVi: known.titleVi,
      titleEn: known.titleEn,
    }
  }
  const label = formatModelSlugLabel(entry.id)
  return {
    id: entry.id,
    glbPath: entry.glbPath,
    nameVi: label,
    nameEn: label,
    titleVi: 'GLB',
    titleEn: 'GLB',
  }
}

export function resolveUnitCharacterModel(
  unit: Pick<CombatUnitSnapshot, 'generalId' | 'isBoss'>,
): CharacterModelId | null {
  if (unit.isBoss === true || SHADOW_REAPER_GENERAL_IDS.has(unit.generalId)) {
    return 'shadow-reaper'
  }
  return null
}
