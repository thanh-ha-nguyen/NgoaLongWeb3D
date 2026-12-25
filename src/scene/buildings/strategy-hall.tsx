import { StrategyHallBuilding } from '../CitadelBuildings.tsx'
import type { BuildingRegistration } from './types.ts'

export const buildingRegistration: BuildingRegistration = {
  id: 'strategy-hall',
  order: 20,
  Component: StrategyHallBuilding,
}
