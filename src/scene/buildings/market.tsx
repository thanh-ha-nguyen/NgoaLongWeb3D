import { MarketBuilding } from '../CitadelBuildings.tsx'
import type { BuildingRegistration } from './types.ts'

export const buildingRegistration: BuildingRegistration = {
  id: 'market',
  order: 60,
  Component: MarketBuilding,
}
