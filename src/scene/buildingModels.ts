import type { GraphicsQuality } from '../game/settings.ts'
import type { Season } from '../game/types.ts'
import type { PublicGlbModelEntry } from './characterModels.ts'
import { formatModelSlugLabel } from './characterModels.ts'
import { getLodProfile } from './lod.ts'

export type BuildingLodTier = 'low' | 'medium' | 'high'

export type BuildingPartKind = 'core' | 'courtyard' | 'snow-core' | 'snow-courtyard' | 'other'

export interface BuildingLodEntry {
  glbPath: string
  relativeGlbPath?: string
  glbDriveId?: string
  fileSizeBytes?: number
  vertices?: number
  triangles?: number
}

export interface BuildingManifestEntry {
  id: string
  buildingId?: string
  nameVi?: string
  nameEn?: string
  titleVi?: string
  titleEn?: string
  footprint?: readonly [number, number]
  hasSnow?: boolean
  hasCourtyard?: boolean
  parts?: readonly string[]
  blendDriveId?: string
  lods?: Partial<Record<BuildingLodTier, BuildingLodEntry>>
}

export interface NormalizedBuildingModelMeta {
  id: string
  buildingId: string
  nameVi: string
  nameEn: string
  titleVi: string
  titleEn: string
  footprint: readonly [number, number]
  hasSnow: boolean
  hasCourtyard: boolean
  parts: readonly string[]
  blendDriveId?: string
  lods: Partial<Record<BuildingLodTier, BuildingLodEntry>>
}

const BUILDING_LOD_TIERS: ReadonlyArray<BuildingLodTier> = ['low', 'medium', 'high']

export type EnvironmentKitId =
  | 'wall-kit-4sided'
  | 'ceremonial-spine'
  | 'upper-terrace'
  | 'courtyard-landmarks'
  | 'cliffs-and-karst'
  | 'seasonal-trees-kit'

/**
 * Priority loading order: foreground structural perimeter and active terrace load first
 * so the Citadel silhouette paints cleanly before background horizon cliffs and orchard kits.
 */
export const ENVIRONMENT_KIT_IDS: ReadonlyArray<EnvironmentKitId> = [
  'wall-kit-4sided',
  'upper-terrace',
  'ceremonial-spine',
  'courtyard-landmarks',
  'cliffs-and-karst',
  'seasonal-trees-kit',
]

export interface EnvironmentKitTransform {
  position: readonly [number, number, number]
  rotationY?: number
  scale?: number
}

/**
 * Exact local axial placement offsets aligning each GameAssets environment kit
 * inside the SW -> NE CITADEL_AXIS_ROTATION_Y coordinate frame.
 */
export const ENVIRONMENT_KIT_TRANSFORMS: Record<EnvironmentKitId, EnvironmentKitTransform> = {
  'wall-kit-4sided': { position: [0, 0.2, 0] },
  'upper-terrace': { position: [0, 0, -4.55] },
  'ceremonial-spine': { position: [0, 0, 2.0] },
  'courtyard-landmarks': { position: [0, 0.2, 2.8] },
  'cliffs-and-karst': { position: [0, 0, -1.5] },
  'seasonal-trees-kit': { position: [0, 0.2, 0] },
}

export type SeasonalTreeArchetype = 'cherry' | 'summer' | 'maple' | 'willow'

export interface SeasonalTreeBand {
  archetype: SeasonalTreeArchetype
  minX: number
  maxX: number
  centerX: number
}

export const SEASONAL_TREE_ARCHETYPE_BANDS: ReadonlyArray<SeasonalTreeBand> = [
  { archetype: 'cherry', minX: -Infinity, maxX: -3.5, centerX: -5.5 },
  { archetype: 'summer', minX: -3.5, maxX: 0.1, centerX: -1.7 },
  { archetype: 'maple', minX: 0.1, maxX: 3.7, centerX: 1.9 },
  { archetype: 'willow', minX: 3.7, maxX: Infinity, centerX: 5.5 },
]

export function resolveTreeArchetypeForSeason(
  season: Season,
  variant: 'primary' | 'secondary' | 'blossom',
): SeasonalTreeArchetype {
  if (season === 'spring') return variant === 'blossom' ? 'cherry' : 'summer'
  if (season === 'summer') return 'summer'
  if (season === 'autumn') return variant === 'secondary' ? 'summer' : 'maple'
  return variant === 'blossom' ? 'cherry' : 'summer'
}

export interface EnvironmentManifestEntry extends Omit<BuildingManifestEntry, 'buildingId'> {
  kitId?: string
}

export interface NormalizedEnvironmentKitMeta extends Omit<
  NormalizedBuildingModelMeta,
  'buildingId'
> {
  kitId: string
}

export function normalizeEnvironmentManifest(raw: unknown): NormalizedEnvironmentKitMeta[] {
  if (!Array.isArray(raw)) return []
  const result: NormalizedEnvironmentKitMeta[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as EnvironmentManifestEntry
    const normalized = normalizeBuildingManifestEntry({
      ...rec,
      buildingId: rec.kitId ?? rec.id,
    })
    if (!normalized) continue
    const lods: Partial<Record<BuildingLodTier, BuildingLodEntry>> = {}
    for (const tier of BUILDING_LOD_TIERS) {
      const lod = normalized.lods[tier]
      if (!lod) continue
      lods[tier] = {
        ...lod,
        glbPath:
          typeof rec.lods?.[tier]?.glbPath === 'string' && rec.lods[tier].glbPath.trim()
            ? rec.lods[tier].glbPath.trim()
            : `/models/environment/${normalized.id}/${normalized.id}.${tier}.glb`,
      }
    }
    result.push({
      id: normalized.id,
      kitId: typeof rec.kitId === 'string' && rec.kitId.trim() ? rec.kitId.trim() : normalized.id,
      nameVi: normalized.nameVi,
      nameEn: normalized.nameEn,
      titleVi: normalized.titleVi,
      titleEn: normalized.titleEn,
      footprint: normalized.footprint,
      hasSnow: normalized.hasSnow,
      hasCourtyard: normalized.hasCourtyard,
      parts: normalized.parts,
      ...(normalized.blendDriveId ? { blendDriveId: normalized.blendDriveId } : {}),
      lods,
    })
  }
  return result
}

export function normalizeCharacterManifest(raw: unknown): PublicGlbModelEntry[] {
  if (!Array.isArray(raw)) return []
  const result: PublicGlbModelEntry[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const id = typeof rec.id === 'string' ? rec.id.trim() : ''
    if (!id) continue
    const glbPath =
      typeof rec.glbPath === 'string' && rec.glbPath.trim()
        ? rec.glbPath.trim()
        : `/models/characters/${id}/${id}.glb`
    const entry: PublicGlbModelEntry = { id, glbPath }
    if (typeof rec.nameVi === 'string' && rec.nameVi.trim()) entry.nameVi = rec.nameVi.trim()
    if (typeof rec.nameEn === 'string' && rec.nameEn.trim()) entry.nameEn = rec.nameEn.trim()
    if (typeof rec.titleVi === 'string' && rec.titleVi.trim()) entry.titleVi = rec.titleVi.trim()
    if (typeof rec.titleEn === 'string' && rec.titleEn.trim()) entry.titleEn = rec.titleEn.trim()
    result.push(entry)
  }
  return result
}

export function normalizeBuildingManifestEntry(
  raw: BuildingManifestEntry,
): NormalizedBuildingModelMeta | null {
  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (!id) return null

  const fallbackName = formatModelSlugLabel(id)
  const lods: Partial<Record<BuildingLodTier, BuildingLodEntry>> = {}
  const rawLods = raw.lods && typeof raw.lods === 'object' ? raw.lods : {}
  for (const tier of BUILDING_LOD_TIERS) {
    const rawTier = rawLods[tier]
    if (!rawTier || typeof rawTier !== 'object') continue
    const glbPath =
      typeof rawTier.glbPath === 'string' && rawTier.glbPath.trim()
        ? rawTier.glbPath.trim()
        : `/models/buildings/${id}/${id}.${tier}.glb`
    const normalizedTier: BuildingLodEntry = { glbPath }
    if (typeof rawTier.relativeGlbPath === 'string' && rawTier.relativeGlbPath.trim()) {
      normalizedTier.relativeGlbPath = rawTier.relativeGlbPath.replace(/^\/+/, '')
    }
    if (typeof rawTier.glbDriveId === 'string' && rawTier.glbDriveId.trim()) {
      normalizedTier.glbDriveId = rawTier.glbDriveId.trim()
    }
    if (typeof rawTier.fileSizeBytes === 'number' && Number.isFinite(rawTier.fileSizeBytes)) {
      normalizedTier.fileSizeBytes = rawTier.fileSizeBytes
    }
    if (typeof rawTier.vertices === 'number' && Number.isFinite(rawTier.vertices)) {
      normalizedTier.vertices = rawTier.vertices
    }
    if (typeof rawTier.triangles === 'number' && Number.isFinite(rawTier.triangles)) {
      normalizedTier.triangles = rawTier.triangles
    }
    lods[tier] = normalizedTier
  }

  const rawFootprint = raw.footprint
  const footprint: readonly [number, number] =
    Array.isArray(rawFootprint) &&
    rawFootprint.length === 2 &&
    rawFootprint.every((v) => typeof v === 'number' && Number.isFinite(v) && v > 0)
      ? [rawFootprint[0], rawFootprint[1]]
      : [2.5, 2.5]

  const meta: NormalizedBuildingModelMeta = {
    id,
    buildingId:
      typeof raw.buildingId === 'string' && raw.buildingId.trim() ? raw.buildingId.trim() : id,
    nameVi: typeof raw.nameVi === 'string' && raw.nameVi.trim() ? raw.nameVi.trim() : fallbackName,
    nameEn: typeof raw.nameEn === 'string' && raw.nameEn.trim() ? raw.nameEn.trim() : fallbackName,
    titleVi: typeof raw.titleVi === 'string' && raw.titleVi.trim() ? raw.titleVi.trim() : 'GLB',
    titleEn: typeof raw.titleEn === 'string' && raw.titleEn.trim() ? raw.titleEn.trim() : 'GLB',
    footprint,
    hasSnow: Boolean(raw.hasSnow),
    hasCourtyard: Boolean(raw.hasCourtyard),
    parts: Array.isArray(raw.parts)
      ? raw.parts.filter((part): part is string => typeof part === 'string' && part.trim() !== '')
      : [],
    lods,
  }
  if (typeof raw.blendDriveId === 'string' && raw.blendDriveId.trim()) {
    meta.blendDriveId = raw.blendDriveId.trim()
  }
  return meta
}

export function normalizeBuildingManifest(raw: unknown): NormalizedBuildingModelMeta[] {
  if (!Array.isArray(raw)) return []
  const result: NormalizedBuildingModelMeta[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const normalized = normalizeBuildingManifestEntry(item as BuildingManifestEntry)
    if (normalized) result.push(normalized)
  }
  return result
}

/**
 * Progressive streaming plan per graphics quality:
 *   - low: instant paint with low.glb and halt
 *   - medium: instant low.glb, then asynchronously upgrade to medium.glb
 *   - high: instant low.glb, then asynchronously upgrade to high.glb
 */
export function resolveProgressiveLodPlan(quality: GraphicsQuality): readonly BuildingLodTier[] {
  if (quality === 'low') return ['low']
  if (quality === 'medium') return ['low', 'medium']
  return ['low', 'high']
}

export function resolveBuildingTierUrl(
  entry: Pick<NormalizedBuildingModelMeta, 'lods'>,
  tier: BuildingLodTier,
): string | null {
  return entry.lods[tier]?.glbPath ?? null
}

export function resolveAvailableLodPlan(
  entry: Pick<NormalizedBuildingModelMeta, 'lods'>,
  quality: GraphicsQuality,
): readonly BuildingLodTier[] {
  const desired = resolveProgressiveLodPlan(quality)
  const available = desired.filter((tier) => Boolean(entry.lods[tier]?.glbPath))
  if (available.length > 0) return available

  const fallbackOrder: readonly BuildingLodTier[] =
    quality === 'high'
      ? ['high', 'medium', 'low']
      : quality === 'medium'
        ? ['medium', 'low', 'high']
        : ['low', 'medium', 'high']
  const firstAvailable = fallbackOrder.find((tier) => Boolean(entry.lods[tier]?.glbPath))
  return firstAvailable ? [firstAvailable] : []
}

export function classifyBuildingPart(nodeName: string): BuildingPartKind {
  if (/Snow_?Courtyard/i.test(nodeName)) return 'snow-courtyard'
  if (/Snow_?Core/i.test(nodeName) || /Snow/i.test(nodeName)) return 'snow-core'
  if (/Courtyard/i.test(nodeName)) return 'courtyard'
  if (/Core/i.test(nodeName)) return 'core'
  return 'other'
}

export function shouldShowBuildingPart(
  nodeName: string,
  options: { season: Season; showCourtyard: boolean; showSnow?: boolean },
): boolean {
  const part = classifyBuildingPart(nodeName)
  const showSnow = options.showSnow ?? options.season === 'winter'
  if (part === 'courtyard') return options.showCourtyard
  if (part === 'snow-core') return showSnow
  if (part === 'snow-courtyard') return showSnow && options.showCourtyard
  return true
}

const BUILDING_SEASON_TINTS: Record<Season, string> = {
  spring: '#ffffff',
  summer: '#fffdf8',
  autumn: '#f6ead9',
  winter: '#eef4fa',
}

export function getBuildingSeasonTint(season: Season): string {
  return BUILDING_SEASON_TINTS[season]
}

export function getBuildingGlbCastShadow(nodeName: string, quality: GraphicsQuality): boolean {
  const part = classifyBuildingPart(nodeName)
  if (part === 'core') return true
  return getLodProfile(quality).castShadowsOnProps
}

export interface RuntimeEnvironmentHints {
  webdriver?: boolean
  userAgent?: string
  mode?: string
}

export function isHeadlessTestRuntime(env: RuntimeEnvironmentHints = {}): boolean {
  if (env.mode === 'test') return true
  if (env.webdriver === true) return true
  if (typeof env.userAgent === 'string' && /HeadlessChrome|Playwright/i.test(env.userAgent)) {
    return true
  }
  return false
}

export function detectHeadlessTestRuntime(): boolean {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined
  const mode =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: { MODE?: string } }).env?.MODE
      : undefined
  return isHeadlessTestRuntime({
    webdriver: nav?.webdriver === true,
    userAgent: nav?.userAgent,
    mode,
  })
}

/**
 * Procedural building fallbacks are strictly reserved for automated headless tests
 * when local building GLBs have not been pulled. Real gameplay always expects GLBs.
 */
export function shouldUseProceduralBuildingFallback(options: {
  hasManifestEntry: boolean
  loadFailed: boolean
  isHeadlessTest: boolean
}): boolean {
  if (options.hasManifestEntry) return false
  if (options.loadFailed) return false
  return options.isHeadlessTest
}
