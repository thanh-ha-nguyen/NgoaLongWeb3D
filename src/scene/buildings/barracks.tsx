import { BarracksBuilding } from '../CitadelBuildings.tsx'
import type { BuildingRegistration } from './types.ts'

export const buildingRegistration: BuildingRegistration = {
  id: 'barracks',
  order: 40,
  Component: BarracksBuilding,
}
