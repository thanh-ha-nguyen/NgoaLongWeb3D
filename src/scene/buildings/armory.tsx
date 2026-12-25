import { ArmoryBuilding } from '../CitadelBuildings.tsx'
import type { BuildingRegistration } from './types.ts'

export const buildingRegistration: BuildingRegistration = {
  id: 'armory',
  order: 50,
  Component: ArmoryBuilding,
}
