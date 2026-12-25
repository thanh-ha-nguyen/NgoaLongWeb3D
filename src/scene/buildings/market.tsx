import { getBuildingTier } from '../../game/data.ts'
import { ProgressiveBuildingGlb } from '../CitadelBuildingGlb.tsx'
import { CobaltHipRoof } from '../CitadelBuildingParts.tsx'
import type { InteractiveBuildingProps } from '../CitadelBuildingParts.tsx'
import { BUILDING_POSITIONS, CITADEL_AXIS_ROTATION_Y } from '../citadelLayout.ts'
import { resolveBuildingTextures } from '../textures.ts'

function ProceduralMarketFallback({
  tier,
  highlighted,
  graphics,
  useTextures,
}: {
  tier: number
  highlighted: boolean
  graphics: Parameters<typeof resolveBuildingTextures>[0]
  useTextures: boolean
}) {
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const poleSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))

  return (
    <>
      {/* Warm cobbled market yard */}
      <mesh castShadow receiveShadow position={[0, 0.1, 0]}>
        <boxGeometry args={[2.75, 0.2, 2.3]} />
        <meshStandardMaterial
          key={texKey}
          color="#c9b48d"
          map={textures?.stoneMasonry}
          roughness={0.9}
        />
      </mesh>

      {/* Main straw-brown market hall */}
      <group position={[0.1, 0.2, -0.18]}>
        <mesh castShadow position={[0, 0.38, 0]}>
          <boxGeometry args={[1.55, 0.76, 1.2]} />
          <meshStandardMaterial
            key={texKey}
            color={highlighted ? '#a87842' : '#8b6133'}
            map={textures?.timberPlank}
            roughness={0.84}
          />
        </mesh>
        <CobaltHipRoof
          width={1.98}
          depth={1.65}
          height={0.62}
          y={0.76}
          highlighted={highlighted}
          graphics={graphics}
          useTextures={useTextures}
          roofTexture="ochre"
          roofColor="#b8843f"
          roofHighlight="#d69c4c"
          eaveColor="#e8d4a2"
        />
        {tier >= 2 && lod.showBuildingTrims && (
          <CobaltHipRoof
            width={1.2}
            depth={0.95}
            height={0.44}
            y={1.25}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
            roofTexture="ochre"
            roofColor="#b8843f"
            roofHighlight="#d69c4c"
          />
        )}
      </group>

      {/* Blue-and-white striped market umbrella (left) */}
      <group position={[-0.88, 0.2, -0.15]}>
        {lod.showBuildingTrims && (
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.025, 0.03, 0.7, poleSegments]} />
            <meshStandardMaterial color="#593c23" roughness={0.85} />
          </mesh>
        )}
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.72, 0]}>
          <coneGeometry args={[0.44, 0.22, lod.cylinderSegments]} />
          <meshStandardMaterial color="#2d6cb5" roughness={0.68} />
        </mesh>
        {lod.showBuildingTrims && (
          <mesh position={[0, 0.66, 0]}>
            <cylinderGeometry args={[0.42, 0.44, 0.05, lod.cylinderSegments]} />
            <meshStandardMaterial color="#eef4fa" roughness={0.7} />
          </mesh>
        )}
      </group>

      {/* Green-roofed wooden stall (front-left) */}
      <group position={[-0.65, 0.2, 0.75]}>
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.22, 0]}>
          <boxGeometry args={[0.56, 0.36, 0.42]} />
          <meshStandardMaterial color="#7b552c" roughness={0.85} />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.48, 0]}>
          <boxGeometry args={[0.64, 0.14, 0.5]} />
          <meshStandardMaterial color="#428546" roughness={0.72} />
        </mesh>
      </group>

      {/* Red-striped awning & grain sacks (front-right) */}
      <group position={[0.72, 0.2, 0.74]}>
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.22, 0]}>
          <boxGeometry args={[0.62, 0.34, 0.44]} />
          <meshStandardMaterial color="#7b552c" roughness={0.85} />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.46, 0]}>
          <boxGeometry args={[0.7, 0.12, 0.52]} />
          <meshStandardMaterial color="#bf3b2e" roughness={0.72} />
        </mesh>
      </group>
    </>
  )
}

export default function MarketBuilding({
  id,
  level,
  selected,
  canUpgrade,
  season = 'spring',
  graphics = 'high',
  useTextures = true,
  upgradeSeq = 0,
  language = 'vi',
  onSelect,
}: InteractiveBuildingProps) {
  const tier = getBuildingTier(level)
  const pos = BUILDING_POSITIONS[id]
  const { lod } = resolveBuildingTextures(graphics, useTextures)

  return (
    <ProgressiveBuildingGlb
      modelId="market"
      buildingId={id}
      level={level}
      position={pos}
      rotationY={CITADEL_AXIS_ROTATION_Y}
      season={season}
      graphics={graphics}
      showCourtyard={false}
      selected={selected}
      canUpgrade={canUpgrade}
      upgradeSeq={upgradeSeq}
      language={language}
      selectionRadius={2.3}
      ringSegments={lod.ringSegments}
      tagHeight={2.85}
      onSelect={() => onSelect(id)}
      fallback={
        <ProceduralMarketFallback
          tier={tier}
          highlighted={selected}
          graphics={graphics}
          useTextures={useTextures}
        />
      }
    />
  )
}
