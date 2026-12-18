import type { GraphicsQuality } from '../game/settings.ts'
import { getLodProfile } from './lod.ts'

export type CharacterModelId = string

export type CharacterAnimationClip = 'Idle' | 'Move' | 'Attack' | 'Skill' | 'Hit' | 'Death'

export type CharacterClipVariant = 'random' | 1 | 2 | 3

export type GlbNodeLodTier = 'core' | 'lod1' | 'lod0'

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

export const SHOWCASE_BATTLE_STAGE_ID = 'showcase-battle'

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

export function classifyExclusiveLodNode(nodeName: string): GraphicsQuality | null {
  if (nodeName === 'LOD0_High' || nodeName.startsWith('LOD0_')) return 'high'
  if (nodeName === 'LOD1_Medium' || nodeName.startsWith('LOD1_')) return 'medium'
  if (nodeName === 'LOD2_Low' || nodeName.startsWith('LOD2_')) return 'low'
  return null
}

export function shouldShowExclusiveLodNode(nodeName: string, quality: GraphicsQuality): boolean {
  const tier = classifyExclusiveLodNode(nodeName)
  if (!tier) return true
  return tier === quality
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
  nameVi?: string
  nameEn?: string
  titleVi?: string
  titleEn?: string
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
  const fallbackName = formatModelSlugLabel(entry.id)
  return {
    id: entry.id,
    glbPath: entry.glbPath,
    nameVi: entry.nameVi?.trim() || fallbackName,
    nameEn: entry.nameEn?.trim() || fallbackName,
    titleVi: entry.titleVi?.trim() || 'GLB',
    titleEn: entry.titleEn?.trim() || 'GLB',
  }
}
