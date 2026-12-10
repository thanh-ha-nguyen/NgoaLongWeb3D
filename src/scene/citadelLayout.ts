import type { BuildingId, Season } from '../game/types.ts'

export interface SeasonPalette {
  sky: string
  fog: string
  grass: string
  grassAlt: string
  paddy: string
  stoneBase: string
  stoneWall: string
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

export const BUILDING_POSITIONS: Record<BuildingId, [number, number, number]> = {
  'main-hall': [4.5, 1.55, -4.1],
  'strategy-hall': [-1.7, 1.55, -4.5],
  'training-ground': [4.4, 0.85, 1.4],
  barracks: [5.9, 0.45, 4.9],
  armory: [-4.5, 0.25, -1.6],
  market: [0.9, 0.25, 4.9],
  tavern: [-3.9, 0.25, 4.4],
}

export const TREE_PLACEMENTS: Array<{
  pos: [number, number, number]
  scale: number
  variant: 'primary' | 'secondary' | 'blossom'
}> = [
  { pos: [-6.4, 0.2, -5.8], scale: 1.15, variant: 'blossom' },
  { pos: [-5.1, 0.2, -6.2], scale: 0.95, variant: 'primary' },
  { pos: [-7.0, 0.2, -3.5], scale: 1.05, variant: 'secondary' },
  { pos: [-6.2, 0.2, 2.5], scale: 0.9, variant: 'blossom' },
  { pos: [-5.2, 0.2, 5.8], scale: 1.0, variant: 'primary' },
  { pos: [-2.8, 0.2, 6.2], scale: 0.85, variant: 'blossom' },
  { pos: [3.2, 0.2, 6.5], scale: 0.92, variant: 'secondary' },
  { pos: [7.3, 0.3, 2.2], scale: 1.0, variant: 'primary' },
  { pos: [7.2, 1.55, -2.5], scale: 1.1, variant: 'blossom' },
  { pos: [6.8, 1.55, -6.1], scale: 1.25, variant: 'primary' },
  { pos: [1.5, 1.55, -6.6], scale: 1.05, variant: 'secondary' },
  { pos: [-4.2, 1.55, -6.4], scale: 1.1, variant: 'blossom' },
]

export const DEFAULT_CITADEL_CAMERA: [number, number, number] = [-14.6, 13.6, 15.6]
export const DEFAULT_CITADEL_TARGET: [number, number, number] = [0.2, 1.35, -0.35]
