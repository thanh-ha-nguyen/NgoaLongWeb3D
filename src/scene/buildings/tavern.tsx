import { TavernBuilding } from '../CitadelBuildings.tsx'
import type { BuildingRegistration } from './types.ts'

export const buildingRegistration: BuildingRegistration = {
  id: 'tavern',
  order: 70,
  Component: TavernBuilding,
}
