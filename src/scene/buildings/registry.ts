import type { ComponentType } from 'react'
import type { BuildingId } from '../../game/types.ts'
import type { InteractiveBuildingProps } from '../CitadelBuildingParts.tsx'

export interface BuildingRegistration {
  id: BuildingId
  Component: ComponentType<InteractiveBuildingProps>
}

interface BuildingComponentModule {
  default: ComponentType<InteractiveBuildingProps>
}

const modules = import.meta.glob<BuildingComponentModule>('./*.tsx', { eager: true })

export const BUILDING_REGISTRATIONS: readonly BuildingRegistration[] = Object.entries(modules)
  .map(([filePath, mod]) => {
    const id = filePath.replace(/^\.\//, '').replace(/\.tsx$/, '') as BuildingId
    return { id, Component: mod.default }
  })
  .sort((a, b) => a.id.localeCompare(b.id))
