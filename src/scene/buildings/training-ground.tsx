import { TrainingGroundBuilding } from '../CitadelBuildings.tsx'
import type { BuildingRegistration } from './types.ts'

export const buildingRegistration: BuildingRegistration = {
  id: 'training-ground',
  order: 30,
  Component: TrainingGroundBuilding,
}
