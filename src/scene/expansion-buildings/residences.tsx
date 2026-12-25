import { CITADEL_PADS_BY_SLUG } from '../citadelLayout.ts'
import { ProgressiveBuildingGlb } from '../CitadelBuildingGlb.tsx'
import type { ExpansionBuildingProps } from './registry.ts'

const pad = CITADEL_PADS_BY_SLUG['residences']

export default function ResidencesBuilding({
  season = 'spring',
  graphics = 'high',
}: ExpansionBuildingProps) {
  if (!pad) return null

  return (
    <ProgressiveBuildingGlb
      modelId="residences"
      position={pad.worldPos}
      rotationY={pad.rotationY}
      season={season}
      graphics={graphics}
      showCourtyard={false}
    />
  )
}
