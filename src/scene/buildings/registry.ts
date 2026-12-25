import type { BuildingRegistration } from './types.ts'

interface BuildingRegistrationModule {
  buildingRegistration: BuildingRegistration
}

const modules = import.meta.glob<BuildingRegistrationModule>('./*.tsx', { eager: true })

export const BUILDING_REGISTRATIONS: readonly BuildingRegistration[] = Object.values(modules)
  .map((mod) => mod.buildingRegistration)
  .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
