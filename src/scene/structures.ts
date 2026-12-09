export type StructureId = 'main-hall' | 'barracks' | 'granary' | 'watchtower'

export interface StructureInfo {
  id: StructureId
  name: string
  category: string
  description: string
}

export const STRUCTURES: Record<StructureId, StructureInfo> = {
  'main-hall': {
    id: 'main-hall',
    name: 'Chinh Dien (Main Keep)',
    category: 'Command Center',
    description:
      'Seat of governance and silver taxation. Upgrading unlocks higher maximum levels for all surrounding citadel structures.',
  },
  barracks: {
    id: 'barracks',
    name: 'Doanh Trai (Barracks)',
    category: 'Military',
    description:
      'Trains infantry, cavalry, and siege regiments and replenishes garrison reserves between campaigns.',
  },
  granary: {
    id: 'granary',
    name: 'Kho Luong (Granary)',
    category: 'Economy',
    description:
      'Stores grain harvests to sustain troops during prolonged sieges and seasonal trade shifts.',
  },
  watchtower: {
    id: 'watchtower',
    name: 'Vong Lau (Watchtower)',
    category: 'Defense',
    description:
      'Fortifies the outer wall perimeter, increasing early warning range and archer bastion coverage.',
  },
}
