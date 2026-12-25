import type { ComponentType } from 'react'
import type { BuildingId } from '../../game/types.ts'
import type { InteractiveBuildingProps } from '../CitadelBuildings.tsx'

export interface BuildingRegistration {
  id: BuildingId
  order: number
  Component: ComponentType<InteractiveBuildingProps>
}
