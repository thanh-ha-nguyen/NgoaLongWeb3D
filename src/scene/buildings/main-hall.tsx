import { MainHallBuilding } from '../CitadelBuildings.tsx'
import type { BuildingRegistration } from './types.ts'

export const buildingRegistration: BuildingRegistration = {
  id: 'main-hall',
  order: 10,
  Component: MainHallBuilding,
}
