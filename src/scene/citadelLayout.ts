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
 *   - local -X points NW (Lower NW Courtyard, Upper NW Wing, NW Harbor & River)
 *   - local +X points SE (Lower SE Courtyard, Upper SE Wing, SE Meadow & Manor)
 */
export const CITADEL_AXIS_ROTATION_Y = -Math.PI / 4

export function citadelLocalToWorld(lx: number, y: number, lz: number): [number, number, number] {
  const cos = Math.cos(CITADEL_AXIS_ROTATION_Y)
  const sin = Math.sin(CITADEL_AXIS_ROTATION_Y)
  return [lx * cos + lz * sin, y, -lx * sin + lz * cos]
}

export type CitadelZoneId =
  'upper-center' | 'upper-nw' | 'upper-se' | 'ceremonial-spine' | 'lower-nw' | 'lower-se' | 'outer'

export type CitadelPadStatus = 'active' | 'expansion'
export type CitadelPadSurface = 'marble' | 'turf' | 'stone' | 'shore'

export type ExpansionBuildingSlug =
  | 'finance-office'
  | 'military-hall'
  | 'trial-tower'
  | 'general-statue'
  | 'arena'
  | 'residences'
  | 'treasury'
  | 'workshop'
  | 'trading-hall'
  | 'harbor'
  | 'farmland'
  | 'hunting-forest'
  | 'manor'

export type CitadelBuildingSlug = BuildingId | ExpansionBuildingSlug

interface CitadelBuildingPadBase {
  slotId: string
  slug: CitadelBuildingSlug
  nameVi: string
  nameEn: string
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

export interface ExpansionCitadelBuildingPad extends CitadelBuildingPadBase {
  status: 'expansion'
  buildingId: null
  slug: ExpansionBuildingSlug
}

export type CitadelBuildingPad = ActiveCitadelBuildingPad | ExpansionCitadelBuildingPad

function defineActivePad(
  slotId: string,
  buildingId: BuildingId,
  nameVi: string,
  nameEn: string,
  zone: CitadelZoneId,
  localPos: readonly [number, number, number],
  footprint: readonly [number, number],
  surfaceKind: CitadelPadSurface,
): ActiveCitadelBuildingPad {
  return {
    slotId,
    status: 'active',
    buildingId,
    slug: buildingId,
    nameVi,
    nameEn,
    zone,
    localPos,
    worldPos: citadelLocalToWorld(localPos[0], localPos[1], localPos[2]),
    footprint,
    rotationY: CITADEL_AXIS_ROTATION_Y,
    surfaceKind,
  }
}

function defineExpansionPad(
  slotId: string,
  slug: ExpansionBuildingSlug,
  nameVi: string,
  nameEn: string,
  zone: CitadelZoneId,
  localPos: readonly [number, number, number],
  footprint: readonly [number, number],
  surfaceKind: CitadelPadSurface,
): ExpansionCitadelBuildingPad {
  return {
    slotId,
    status: 'expansion',
    buildingId: null,
    slug,
    nameVi,
    nameEn,
    zone,
    localPos,
    worldPos: citadelLocalToWorld(localPos[0], localPos[1], localPos[2]),
    footprint,
    rotationY: CITADEL_AXIS_ROTATION_Y,
    surfaceKind,
  }
}

/**
 * Canonical 20-building pad registry aligned 1:1 with Ngọa Long VNG layout
 * and GameAssets v0.5.0 environment kits:
 *   - Upper Imperial Terrace (offsetZ = -4.55): 6 pads (4 active + 2 expansion)
 *   - Ceremonial Spine (offsetZ = +2.00):       2 anchors (2 expansion: Tháp Thí Luyện + Tướng Đài)
 *   - Lower NW Courtyard (offsetZ = +2.80):     4 pads (2 active + 2 expansion)
 *   - Lower SE Courtyard (offsetZ = +2.80):     4 pads (1 active + 3 expansion)
 *   - Outer / Shoreline Compounds:              4 anchors (4 expansion)
 */
export const CITADEL_BUILDING_PADS: readonly CitadelBuildingPad[] = [
  // Upper Imperial Terrace (6 pads)
  defineActivePad(
    'upper-center-main-hall',
    'main-hall',
    'Thành Chính',
    'Main Keep',
    'upper-center',
    [0, 1.56, -5.8],
    [4.1, 3.0],
    'marble',
  ),
  defineActivePad(
    'upper-nw-strategy-hall',
    'strategy-hall',
    'Phủ Sách Lược',
    'Strategy Hall',
    'upper-nw',
    [-5.2, 1.4, -4.8],
    [2.9, 2.4],
    'marble',
  ),
  defineExpansionPad(
    'upper-nw-finance-office',
    'finance-office',
    'Tài Vụ',
    'Finance Office',
    'upper-nw',
    [-4.6, 1.4, -7.7],
    [2.5, 2.1],
    'marble',
  ),
  defineExpansionPad(
    'upper-se-military-hall',
    'military-hall',
    'Quân Sự Phủ',
    'Military Affairs Hall',
    'upper-se',
    [4.8, 1.4, -5.1],
    [2.7, 2.3],
    'marble',
  ),
  defineActivePad(
    'upper-se-training-ground',
    'training-ground',
    'Thao Trường',
    'Training Ground',
    'upper-se',
    [8.6, 1.4, -5.0],
    [2.9, 2.4],
    'marble',
  ),
  defineActivePad(
    'upper-se-barracks',
    'barracks',
    'Doanh Trại',
    'Barracks',
    'upper-se',
    [4.9, 1.4, -2.0],
    [2.8, 2.2],
    'marble',
  ),

  // Ceremonial Spine (2 anchors — Tháp Thí Luyện replaces procedural Đình Bát Giác)
  defineExpansionPad(
    'spine-central-dais-trial-tower',
    'trial-tower',
    'Tháp Thí Luyện',
    'Trial Tower',
    'ceremonial-spine',
    [0, 0.56, 1.7],
    [2.8, 2.8],
    'stone',
  ),
  defineExpansionPad(
    'spine-bridge-general-statue',
    'general-statue',
    'Tướng Đài',
    "General's Dais",
    'ceremonial-spine',
    [0, 0.28, 4.6],
    [1.8, 1.8],
    'stone',
  ),

  // Lower NW Courtyard (4 pads)
  defineExpansionPad(
    'lower-nw-arena',
    'arena',
    'Đấu Trường',
    'Arena',
    'lower-nw',
    [-9.7, 0.24, 1.65],
    [2.6, 2.2],
    'turf',
  ),
  defineActivePad(
    'lower-nw-armory',
    'armory',
    'Cửa Hiệu',
    'Armory & Shop',
    'lower-nw',
    [-5.9, 0.24, 1.65],
    [2.6, 2.2],
    'turf',
  ),
  defineExpansionPad(
    'lower-nw-residences',
    'residences',
    'Cư Dân',
    'Civilian Residence',
    'lower-nw',
    [-9.7, 0.24, 5.15],
    [2.5, 2.1],
    'turf',
  ),
  defineActivePad(
    'lower-nw-tavern',
    'tavern',
    'Tửu Quán',
    'Tavern',
    'lower-nw',
    [-5.9, 0.24, 5.15],
    [2.5, 2.1],
    'turf',
  ),

  // Lower SE Courtyard (4 pads; [5.9, 0.24, 8.4] hosts Nhật Quỹ Sundial Plaza)
  defineExpansionPad(
    'lower-se-treasury',
    'treasury',
    'Tiền Trang',
    'Treasury',
    'lower-se',
    [5.9, 0.24, 1.65],
    [2.5, 2.1],
    'turf',
  ),
  defineExpansionPad(
    'lower-se-workshop',
    'workshop',
    'Xưởng',
    'Artisan Workshop',
    'lower-se',
    [9.7, 0.24, 1.65],
    [2.6, 2.2],
    'turf',
  ),
  defineActivePad(
    'lower-se-market',
    'market',
    'Chợ',
    'Market',
    'lower-se',
    [5.9, 0.24, 5.15],
    [2.6, 2.2],
    'turf',
  ),
  defineExpansionPad(
    'lower-se-trading-hall',
    'trading-hall',
    'Thương Xá',
    'Trading Hall',
    'lower-se',
    [9.7, 0.24, 5.15],
    [2.5, 2.1],
    'turf',
  ),

  // Outer / Shoreline Compounds (4 anchors)
  defineExpansionPad(
    'outer-nw-harbor',
    'harbor',
    'Hải Cảng',
    'Maritime Harbor',
    'outer',
    [-17.8, 0.2, 5.8],
    [3.2, 2.8],
    'shore',
  ),
  defineExpansionPad(
    'outer-nw-farmland',
    'farmland',
    'Ruộng',
    'Farmland & Watermill',
    'outer',
    [-17.8, 0.2, 0.4],
    [3.2, 2.8],
    'shore',
  ),
  defineExpansionPad(
    'outer-nw-hunting-forest',
    'hunting-forest',
    'Rừng Săn Bắn',
    'Hunting Forest',
    'outer',
    [-17.2, 0.2, -6.2],
    [3.2, 2.8],
    'shore',
  ),
  defineExpansionPad(
    'outer-se-manor',
    'manor',
    'Dinh Phủ',
    'Scenic Manor',
    'outer',
    [18.2, 0.2, 4.2],
    [3.2, 2.8],
    'shore',
  ),
]

export const ACTIVE_BUILDING_PADS: Record<BuildingId, ActiveCitadelBuildingPad> =
  Object.fromEntries(
    CITADEL_BUILDING_PADS.filter(
      (pad): pad is ActiveCitadelBuildingPad => pad.status === 'active',
    ).map((pad) => [pad.buildingId, pad]),
  ) as Record<BuildingId, ActiveCitadelBuildingPad>

export const EXPANSION_BUILDING_PADS: readonly ExpansionCitadelBuildingPad[] =
  CITADEL_BUILDING_PADS.filter(
    (pad): pad is ExpansionCitadelBuildingPad => pad.status === 'expansion',
  )

export const CITADEL_PADS_BY_SLUG: Record<CitadelBuildingSlug, CitadelBuildingPad> =
  Object.fromEntries(CITADEL_BUILDING_PADS.map((pad) => [pad.slug, pad])) as Record<
    CitadelBuildingSlug,
    CitadelBuildingPad
  >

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
  | 'central-dais'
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
  'qilin-nw': defineLandmarkAnchor('qilin-nw', [-1.95, 0.24, 6.85], [0.72, 0.72]),
  'qilin-se': defineLandmarkAnchor('qilin-se', [1.95, 0.24, 6.85], [0.72, 0.72]),
  'central-dais': defineLandmarkAnchor('central-dais', [0, 0.56, 1.7], [3.6, 3.6]),
  'dinh-dong': defineLandmarkAnchor('dinh-dong', [-9.4, 1.4, -7.1], [2.4, 2.2]),
  'nhat-quy': defineLandmarkAnchor('nhat-quy', [5.9, 0.24, 8.4], [2.2, 2.2]),
  'se-lakeside-pavilion': defineLandmarkAnchor(
    'se-lakeside-pavilion',
    [12.8, 0.2, 3.4],
    [1.6, 1.6],
  ),
  'east-rockery-pond': defineLandmarkAnchor('east-rockery-pond', [10.3, 1.4, -2.05], [2.4, 2.2]),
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
  makeGuardRoute(-1.4, 7.2, 1.4, 7.2, 0.24, 0.38, 0),
  makeGuardRoute(-10.8, 3.4, -4.4, 3.4, 0.24, 0.32, 1.4),
  makeGuardRoute(4.4, 3.4, 10.8, 3.4, 0.24, 0.34, 2.3),
  makeGuardRoute(-6.5, -1.6, 2.6, -1.6, 1.44, 0.28, 0.8),
]

export const CITADEL_LANTERN_POSITIONS: ReadonlyArray<[number, number, number]> = [
  citadelLocalToWorld(-6.6, 1.72, -0.45),
  citadelLocalToWorld(-3.2, 1.72, -0.45),
  citadelLocalToWorld(3.2, 1.72, -0.45),
  citadelLocalToWorld(6.5, 1.72, -0.45),
  citadelLocalToWorld(-1.85, 1.25, 10.1),
  citadelLocalToWorld(1.85, 1.25, 10.1),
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
  // Upper terrace perimeter framing (clear of all 6 pads & Đỉnh Đồng)
  makeTree(-10.9, 1.4, -8.5, 1.02, 'blossom'),
  makeTree(-7.5, 1.4, -8.6, 0.96, 'primary'),
  makeTree(-2.4, 1.4, -8.9, 0.94, 'secondary'),
  makeTree(2.4, 1.4, -8.9, 0.96, 'blossom'),
  makeTree(7.4, 1.4, -8.6, 1.04, 'primary'),
  makeTree(11.1, 1.4, -8.4, 1.02, 'secondary'),

  // Courtyard corners & outer meadows outside 4-sided Concept B curtain wall & moats
  makeTree(-12.8, 0.2, 8.8, 0.94, 'blossom'),
  makeTree(12.8, 0.2, 8.8, 0.94, 'primary'),
  makeTree(-9.6, 0.2, 17.6, 1.08, 'primary'),
  makeTree(-4.2, 0.2, 18.2, 0.96, 'blossom'),
  makeTree(4.2, 0.2, 18.2, 0.98, 'secondary'),
  makeTree(9.6, 0.2, 17.6, 1.08, 'primary'),
  makeTree(-12.8, 0.2, 19.0, 1.15, 'secondary'),
  makeTree(12.8, 0.2, 19.0, 1.12, 'blossom'),
  makeTree(16.6, 0.2, -3.2, 1.1, 'primary'),
  makeTree(16.8, 0.2, 8.8, 1.04, 'blossom'),
]

export const DEFAULT_CITADEL_CAMERA: [number, number, number] = citadelLocalToWorld(0, 19.6, 30.8)
export const DEFAULT_CITADEL_TARGET: [number, number, number] = citadelLocalToWorld(0, 0.9, 1.4)
export const CITADEL_FOCUS_CAMERA_OFFSET: [number, number, number] = citadelLocalToWorld(
  -0.8,
  4.9,
  8.2,
)
