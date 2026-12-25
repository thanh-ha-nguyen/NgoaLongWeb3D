import type { ComponentType } from 'react'
import type { GraphicsQuality, Language } from '../../game/settings.ts'
import type { Season } from '../../game/types.ts'
import type { ExpansionBuildingSlug } from '../citadelLayout.ts'

export interface ExpansionBuildingProps {
  slug: ExpansionBuildingSlug
  season?: Season
  graphics?: GraphicsQuality
  language?: Language
}

export interface ExpansionBuildingRegistration {
  slug: ExpansionBuildingSlug
  Component: ComponentType<ExpansionBuildingProps>
}

interface ExpansionBuildingComponentModule {
  default: ComponentType<ExpansionBuildingProps>
}

const modules = import.meta.glob<ExpansionBuildingComponentModule>('./*.tsx', { eager: true })

export const EXPANSION_BUILDING_REGISTRATIONS: readonly ExpansionBuildingRegistration[] =
  Object.entries(modules)
    .map(([filePath, mod]) => {
      const slug = filePath.replace(/^\.\//, '').replace(/\.tsx$/, '') as ExpansionBuildingSlug
      return { slug, Component: mod.default }
    })
    .sort((a, b) => a.slug.localeCompare(b.slug))
