import type { BuildingId, Season } from '../game/types.ts'

export interface SeasonPalette {
  sky: string
  fog: string
  grass: string
  grassAlt: string
  paddy: string
  stoneBase: string
  stoneWall: string
  marble: string
  water: string
  waterfallFoam: string
  treePrimary: string
  treeSecondary: string
  treeBlossom: string
  sunColor: string
  sunIntensity: number
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
}

export const SEASON_PALETTES: Record<Season, SeasonPalette> = {
  spring: {
    sky: '#7aa7bd',
    fog: '#92b6c4',
    grass: '#699945',
    grassAlt: '#7cab4f',
    paddy: '#99bf4f',
    stoneBase: '#d4d0c5',
    stoneWall: '#b9b4a8',
    marble: '#ebe5d9',
    water: '#2ca2b3',
    waterfallFoam: '#e4f7fb',
    treePrimary: '#4d8c3f',
    treeSecondary: '#6aa74c',
    treeBlossom: '#e98eb2',
    sunColor: '#fff1d4',
    sunIntensity: 2.15,
    hemiSky: '#dfeff7',
    hemiGround: '#4a5c3a',
    hemiIntensity: 1.0,
  },
  summer: {
    sky: '#5d93b5',
    fog: '#77a7c2',
    grass: '#488234',
    grassAlt: '#56913d',
    paddy: '#7db042',
    stoneBase: '#cfc9bc',
    stoneWall: '#b3ada0',
    marble: '#e7e0d2',
    water: '#209ab5',
    waterfallFoam: '#ebfbff',
    treePrimary: '#2f6d2c',
    treeSecondary: '#478436',
    treeBlossom: '#6aa442',
    sunColor: '#fff4da',
    sunIntensity: 2.35,
    hemiSky: '#d4ebfa',
    hemiGround: '#3c4f2d',
    hemiIntensity: 1.05,
  },
  autumn: {
    sky: '#968779',
    fog: '#ae9b86',
    grass: '#a88743',
    grassAlt: '#b8944a',
    paddy: '#c7a44d',
    stoneBase: '#cdc3b2',
    stoneWall: '#b0a493',
    marble: '#e4dac9',
    water: '#378895',
    waterfallFoam: '#dfeef0',
    treePrimary: '#bf532d',
    treeSecondary: '#d8882e',
    treeBlossom: '#c7432a',
    sunColor: '#ffe0b2',
    sunIntensity: 2.05,
    hemiSky: '#f7dec2',
    hemiGround: '#5d4b31',
    hemiIntensity: 0.95,
  },
  winter: {
    sky: '#7e90a3',
    fog: '#9aaab9',
    grass: '#dce6ee',
    grassAlt: '#cbd8e4',
    paddy: '#8c9c80',
    stoneBase: '#cfd6dc',
    stoneWall: '#adb8c2',
    marble: '#e9eff4',
    water: '#4c7d96',
    waterfallFoam: '#f3f9fc',
    treePrimary: '#e3ecf3',
    treeSecondary: '#cbd9e6',
    treeBlossom: '#f4f8fc',
    sunColor: '#eef5ff',
    sunIntensity: 1.85,
    hemiSky: '#dde9f5',
    hemiGround: '#6d7b8a',
    hemiIntensity: 1.05,
  },
}

/**
 * Canonical SW -> NE imperial axis rotation around world +Y (-45 deg).
 * In this local axial frame:
 *   - local +Z faces SW toward DEFAULT_CITADEL_CAMERA (Thành Môn & approach road)
 *   - local -Z points NE toward Thành Chính & northern cliffs
 *   - local -X points NW (Lower NW Courtyard & Upper NW Wing)
 *   - local +X points SE (Lower SE Courtyard & Upper SE Wing)
 */
export const CITADEL_AXIS_ROTATION_Y = -Math.PI / 4

export function citadelLocalToWorld(lx: number, y: number, lz: number): [number, number, number] {
  const cos = Math.cos(CITADEL_AXIS_ROTATION_Y)
  const sin = Math.sin(CITADEL_AXIS_ROTATION_Y)
  return [lx * cos + lz * sin, y, -lx * sin + lz * cos]
}

export type CitadelZoneId = 'upper-center' | 'upper-nw' | 'upper-se' | 'lower-nw' | 'lower-se'

export type CitadelPadStatus = 'active' | 'reserved'
export type CitadelPadSurface = 'marble' | 'turf'

interface CitadelBuildingPadBase {
  slotId: string
  zone: CitadelZoneId
  localPos: readonly [number, number, number]
  worldPos: readonly [number, number, number]
  footprint: readonly [number, number]
  rotationY: number
  surfaceKind: CitadelPadSurface
}

export interface ActiveCitadelBuildingPad extends CitadelBuildingPadBase {
  status: 'active'
  buildingId: BuildingId
}

export interface ReservedCitadelBuildingPad extends CitadelBuildingPadBase {
  status: 'reserved'
  buildingId: null
}

export type CitadelBuildingPad = ActiveCitadelBuildingPad | ReservedCitadelBuildingPad

function defineActivePad(
  slotId: string,
  buildingId: BuildingId,
  zone: CitadelZoneId,
  localPos: readonly [number, number, number],
  footprint: readonly [number, number],
  surfaceKind: CitadelPadSurface,
): ActiveCitadelBuildingPad {
  return {
    slotId,
    status: 'active',
    buildingId,
    zone,
    localPos,
    worldPos: citadelLocalToWorld(localPos[0], localPos[1], localPos[2]),
    footprint,
    rotationY: CITADEL_AXIS_ROTATION_Y,
    surfaceKind,
  }
}

function defineReservedPad(
  slotId: string,
  zone: CitadelZoneId,
  localPos: readonly [number, number, number],
  footprint: readonly [number, number],
  surfaceKind: CitadelPadSurface,
): ReservedCitadelBuildingPad {
  return {
    slotId,
    status: 'reserved',
    buildingId: null,
    zone,
    localPos,
    worldPos: citadelLocalToWorld(localPos[0], localPos[1], localPos[2]),
    footprint,
    rotationY: CITADEL_AXIS_ROTATION_Y,
    surfaceKind,
  }
}

export const CITADEL_BUILDING_PADS: readonly CitadelBuildingPad[] = [
  // Upper Imperial Terrace (3 active + 1 reserved)
  defineActivePad(
    'upper-center-main-hall',
    'main-hall',
    'upper-center',
    [0, 1.55, -5.6],
    [3.9, 2.8],
    'marble',
  ),
  defineActivePad(
    'upper-nw-strategy-hall',
    'strategy-hall',
    'upper-nw',
    [-4.7, 1.4, -5.7],
    [2.8, 2.4],
    'marble',
  ),
  defineActivePad(
    'upper-se-training-ground',
    'training-ground',
    'upper-se',
    [4.8, 1.4, -5.8],
    [3.1, 2.5],
    'marble',
  ),
  defineReservedPad('upper-se-reserved-1', 'upper-se', [8.3, 1.4, -6.3], [2.2, 2.0], 'marble'),

  // Lower NW Courtyard (2 active + 2 reserved)
  defineActivePad('lower-nw-armory', 'armory', 'lower-nw', [-8.2, 0.25, 2.3], [2.7, 2.25], 'turf'),
  defineActivePad('lower-nw-tavern', 'tavern', 'lower-nw', [-4.7, 0.25, 5.5], [2.45, 2.05], 'turf'),
  defineReservedPad('lower-nw-reserved-1', 'lower-nw', [-4.7, 0.22, 2.3], [2.3, 2.0], 'turf'),
  defineReservedPad('lower-nw-reserved-2', 'lower-nw', [-8.2, 0.22, 5.5], [2.3, 2.0], 'turf'),

  // Lower SE Courtyard (2 active + 1 reserved; [4.7, 0.22, 5.5] hosts Nhật Quỹ Sundial Plaza)
  defineActivePad('lower-se-market', 'market', 'lower-se', [4.7, 0.25, 2.5], [2.75, 2.3], 'turf'),
  defineActivePad(
    'lower-se-barracks',
    'barracks',
    'lower-se',
    [8.2, 0.25, 5.5],
    [2.75, 2.35],
    'turf',
  ),
  defineReservedPad('lower-se-reserved-2', 'lower-se', [8.4, 0.22, 2.4], [2.3, 2.0], 'turf'),
]

export const ACTIVE_BUILDING_PADS: Record<BuildingId, ActiveCitadelBuildingPad> =
  Object.fromEntries(
    CITADEL_BUILDING_PADS.filter(
      (pad): pad is ActiveCitadelBuildingPad => pad.status === 'active',
    ).map((pad) => [pad.buildingId, pad]),
  ) as Record<BuildingId, ActiveCitadelBuildingPad>

export const RESERVED_BUILDING_PADS: readonly ReservedCitadelBuildingPad[] =
  CITADEL_BUILDING_PADS.filter(
    (pad): pad is ReservedCitadelBuildingPad => pad.status === 'reserved',
  )

export const BUILDING_POSITIONS: Record<BuildingId, [number, number, number]> = {
  'main-hall': [...ACTIVE_BUILDING_PADS['main-hall'].worldPos],
  'training-ground': [...ACTIVE_BUILDING_PADS['training-ground'].worldPos],
  barracks: [...ACTIVE_BUILDING_PADS.barracks.worldPos],
  armory: [...ACTIVE_BUILDING_PADS.armory.worldPos],
  'strategy-hall': [...ACTIVE_BUILDING_PADS['strategy-hall'].worldPos],
  market: [...ACTIVE_BUILDING_PADS.market.worldPos],
  tavern: [...ACTIVE_BUILDING_PADS.tavern.worldPos],
}

export type CitadelLandmarkId =
  | 'qilin-nw'
  | 'qilin-se'
  | 'dinh-bat-giac'
  | 'dinh-dong'
  | 'nhat-quy'
  | 'se-lakeside-pavilion'
  | 'east-rockery-pond'

export interface CitadelLandmarkAnchor {
  id: CitadelLandmarkId
  localPos: readonly [number, number, number]
  worldPos: readonly [number, number, number]
  footprint: readonly [number, number]
}

function defineLandmarkAnchor(
  id: CitadelLandmarkId,
  localPos: readonly [number, number, number],
  footprint: readonly [number, number],
): CitadelLandmarkAnchor {
  return {
    id,
    localPos,
    worldPos: citadelLocalToWorld(localPos[0], localPos[1], localPos[2]),
    footprint,
  }
}

export const CITADEL_LANDMARK_ANCHORS: Record<CitadelLandmarkId, CitadelLandmarkAnchor> = {
  'qilin-nw': defineLandmarkAnchor('qilin-nw', [-1.85, 0.24, 6.55], [0.72, 0.72]),
  'qilin-se': defineLandmarkAnchor('qilin-se', [1.85, 0.24, 6.55], [0.72, 0.72]),
  'dinh-bat-giac': defineLandmarkAnchor('dinh-bat-giac', [0, 0.08, 2.3], [3.1, 3.1]),
  'dinh-dong': defineLandmarkAnchor('dinh-dong', [-8.4, 1.41, -6.3], [3.2, 3.6]),
  'nhat-quy': defineLandmarkAnchor('nhat-quy', [4.7, 0.23, 5.5], [2.4, 2.2]),
  'se-lakeside-pavilion': defineLandmarkAnchor(
    'se-lakeside-pavilion',
    [10.6, 0.14, -0.5],
    [3.4, 2.8],
  ),
  'east-rockery-pond': defineLandmarkAnchor('east-rockery-pond', [11.1, 1.41, -6.1], [2.1, 2.4]),
}

export interface CitadelGuardRoute {
  x0: number
  z0: number
  x1: number
  z1: number
  y: number
  speed: number
  phase: number
}

function makeGuardRoute(
  lx0: number,
  lz0: number,
  lx1: number,
  lz1: number,
  y: number,
  speed: number,
  phase: number,
): CitadelGuardRoute {
  const [x0, , z0] = citadelLocalToWorld(lx0, y, lz0)
  const [x1, , z1] = citadelLocalToWorld(lx1, y, lz1)
  return { x0, z0, x1, z1, y, speed, phase }
}

export const CITADEL_GUARD_ROUTES: readonly CitadelGuardRoute[] = [
  makeGuardRoute(-1.25, 6.15, 1.25, 6.15, 0.24, 0.38, 0),
  makeGuardRoute(-9.8, 3.95, -3.2, 3.95, 0.24, 0.32, 1.4),
  makeGuardRoute(3.2, 3.95, 9.8, 3.95, 0.24, 0.34, 2.3),
  makeGuardRoute(-6.2, -3.55, 6.2, -3.55, 1.44, 0.28, 0.8),
]

export const CITADEL_LANTERN_POSITIONS: ReadonlyArray<[number, number, number]> = [
  citadelLocalToWorld(-6.6, 1.72, -3.15),
  citadelLocalToWorld(-3.1, 1.72, -3.15),
  citadelLocalToWorld(3.1, 1.72, -3.15),
  citadelLocalToWorld(6.2, 1.72, -3.15),
  citadelLocalToWorld(-1.65, 1.15, 8.25),
  citadelLocalToWorld(1.65, 1.15, 8.25),
]

function makeTree(
  lx: number,
  y: number,
  lz: number,
  scale: number,
  variant: 'primary' | 'secondary' | 'blossom',
): {
  pos: [number, number, number]
  scale: number
  variant: 'primary' | 'secondary' | 'blossom'
} {
  return {
    pos: citadelLocalToWorld(lx, y, lz),
    scale,
    variant,
  }
}

export const TREE_PLACEMENTS: Array<{
  pos: [number, number, number]
  scale: number
  variant: 'primary' | 'secondary' | 'blossom'
}> = [
  // Upper terrace northern/flank framing
  makeTree(-10.3, 1.4, -8.3, 1.12, 'blossom'),
  makeTree(-6.5, 1.4, -8.5, 1.05, 'primary'),
  makeTree(-2.7, 1.55, -8.4, 0.98, 'secondary'),
  makeTree(2.7, 1.55, -8.4, 1.02, 'blossom'),
  makeTree(6.8, 1.4, -8.5, 1.15, 'primary'),
  makeTree(11.6, 1.4, -8.3, 1.08, 'secondary'),

  // Courtyard perimeter & outer meadows outside SW wall/moats
  makeTree(-12.7, 0.2, 2.0, 1.05, 'blossom'),
  makeTree(-12.8, 0.2, 6.2, 0.95, 'primary'),
  makeTree(12.6, 0.2, 2.2, 1.02, 'secondary'),
  makeTree(12.6, 0.2, 6.2, 0.96, 'blossom'),
  makeTree(-8.8, 0.2, 11.6, 1.08, 'primary'),
  makeTree(-3.4, 0.2, 14.3, 0.92, 'blossom'),
  makeTree(3.4, 0.2, 14.3, 0.94, 'secondary'),
  makeTree(8.8, 0.2, 11.6, 1.06, 'primary'),
  makeTree(-11.2, 0.2, 14.6, 1.15, 'secondary'),
  makeTree(11.2, 0.2, 14.6, 1.12, 'blossom'),
]

export const DEFAULT_CITADEL_CAMERA: [number, number, number] = citadelLocalToWorld(0, 18.8, 28.8)
export const DEFAULT_CITADEL_TARGET: [number, number, number] = citadelLocalToWorld(0, 0.8, 2.2)
export const CITADEL_FOCUS_CAMERA_OFFSET: [number, number, number] = citadelLocalToWorld(
  -0.8,
  4.9,
  8.2,
)
