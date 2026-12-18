import type { GraphicsQuality } from '../game/settings.ts'

export interface LodProfile {
  quality: GraphicsQuality
  textureSize: 0 | 128 | 256
  cylinderSegments: number
  sphereSegments: number
  ringSegments: number
  canopyDetail: number
  maxFlankerSoldiers: number
  outerForestCount: number
  cliffRockCount: number
  karstPeakCount: number
  showBuildingTrims: boolean
  showBuildingFineProps: boolean
  showSoldierAccents: boolean
  showSecondaryCanopy: boolean
  castShadowsOnProps: boolean
}

export const LOD_PROFILES: Record<GraphicsQuality, LodProfile> = {
  high: {
    quality: 'high',
    textureSize: 256,
    cylinderSegments: 12,
    sphereSegments: 12,
    ringSegments: 40,
    canopyDetail: 1,
    maxFlankerSoldiers: 4,
    outerForestCount: 110,
    cliffRockCount: 54,
    karstPeakCount: 14,
    showBuildingTrims: true,
    showBuildingFineProps: true,
    showSoldierAccents: true,
    showSecondaryCanopy: true,
    castShadowsOnProps: true,
  },
  medium: {
    quality: 'medium',
    textureSize: 128,
    cylinderSegments: 8,
    sphereSegments: 8,
    ringSegments: 24,
    canopyDetail: 0,
    maxFlankerSoldiers: 2,
    outerForestCount: 66,
    cliffRockCount: 32,
    karstPeakCount: 9,
    showBuildingTrims: true,
    showBuildingFineProps: false,
    showSoldierAccents: true,
    showSecondaryCanopy: true,
    castShadowsOnProps: false,
  },
  low: {
    quality: 'low',
    textureSize: 0,
    cylinderSegments: 6,
    sphereSegments: 6,
    ringSegments: 12,
    canopyDetail: 0,
    maxFlankerSoldiers: 1,
    outerForestCount: 36,
    cliffRockCount: 18,
    karstPeakCount: 5,
    showBuildingTrims: false,
    showBuildingFineProps: false,
    showSoldierAccents: false,
    showSecondaryCanopy: false,
    castShadowsOnProps: false,
  },
}

export function getLodProfile(quality: GraphicsQuality): LodProfile {
  return LOD_PROFILES[quality] ?? LOD_PROFILES.high
}

export function computeLodFlankerCount(
  troopRatio: number,
  isAlive: boolean,
  quality: GraphicsQuality,
): number {
  if (!isAlive) return 0
  const profile = getLodProfile(quality)
  const clampedRatio = Number.isFinite(troopRatio) ? Math.max(0, troopRatio) : 0
  return Math.min(
    profile.maxFlankerSoldiers,
    Math.max(0, Math.ceil(clampedRatio * profile.maxFlankerSoldiers)),
  )
}
