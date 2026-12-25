import { getBuildingTier } from '../../game/data.ts'
import type { GraphicsQuality } from '../../game/settings.ts'
import { ProgressiveBuildingGlb } from '../CitadelBuildingGlb.tsx'
import { CobaltHipRoof, RedBanner } from '../CitadelBuildingParts.tsx'
import type { InteractiveBuildingProps } from '../CitadelBuildingParts.tsx'
import { BUILDING_POSITIONS, CITADEL_AXIS_ROTATION_Y } from '../citadelLayout.ts'
import { resolveBuildingTextures } from '../textures.ts'

function ProceduralMainHallFallback({
  tier,
  highlighted,
  graphics,
  useTextures,
}: {
  tier: number
  highlighted: boolean
  graphics: GraphicsQuality
  useTextures: boolean
}) {
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const pillarSegments = Math.max(5, Math.floor(lod.cylinderSegments * 0.67))

  return (
    <>
      {/* Imperial terraced white stone plinth */}
      <mesh castShadow receiveShadow position={[0, 0.2, 0]}>
        <boxGeometry args={[3.9, 0.4, 2.8]} />
        <meshStandardMaterial
          key={texKey}
          color="#d8d2c6"
          map={textures?.stoneMasonry}
          roughness={0.85}
        />
      </mesh>
      <mesh castShadow={lod.castShadowsOnProps} receiveShadow position={[0, 0.46, 0]}>
        <boxGeometry args={[3.4, 0.16, 2.35]} />
        <meshStandardMaterial
          key={texKey}
          color="#c8c1b3"
          map={textures?.stoneMasonry}
          roughness={0.82}
        />
      </mesh>

      {/* Crimson ground-floor palace body & pillars */}
      <mesh castShadow receiveShadow position={[0, 1.05, 0]}>
        <boxGeometry args={[2.85, 1.05, 1.85]} />
        <meshStandardMaterial
          key={texKey}
          color={highlighted ? '#b3342b' : '#962b23'}
          map={textures?.crimsonWood}
          roughness={0.72}
        />
      </mesh>
      {lod.showBuildingTrims &&
        [-1.25, -0.45, 0.45, 1.25].map((px) => (
          <mesh key={px} castShadow={lod.castShadowsOnProps} position={[px, 1.05, 0.96]}>
            <cylinderGeometry args={[0.06, 0.065, 1.05, pillarSegments]} />
            <meshStandardMaterial color="#b93228" roughness={0.65} />
          </mesh>
        ))}

      {/* Lower sweeping cobalt-blue roof */}
      <CobaltHipRoof
        width={3.4}
        depth={2.35}
        height={0.78}
        y={1.58}
        highlighted={highlighted}
        graphics={graphics}
        useTextures={useTextures}
      />

      {/* Upper palace tier */}
      {lod.showBuildingTrims && (
        <>
          <mesh castShadow position={[0, 2.32, 0]}>
            <boxGeometry args={[1.9, 0.65, 1.25]} />
            <meshStandardMaterial
              key={texKey}
              color={highlighted ? '#b3342b' : '#962b23'}
              map={textures?.crimsonWood}
              roughness={0.72}
            />
          </mesh>
          <CobaltHipRoof
            width={2.45}
            depth={1.7}
            height={0.75}
            y={2.65}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
          />
        </>
      )}

      {/* Golden ridge finials */}
      {lod.showBuildingFineProps && (
        <>
          <mesh position={[-0.58, 3.55, 0]}>
            <sphereGeometry args={[0.09, lod.sphereSegments, lod.sphereSegments]} />
            <meshStandardMaterial color="#eab956" metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[0.58, 3.55, 0]}>
            <sphereGeometry args={[0.09, lod.sphereSegments, lod.sphereSegments]} />
            <meshStandardMaterial color="#eab956" metalness={0.7} roughness={0.25} />
          </mesh>
          {tier >= 2 && (
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 3.68, 0]}>
              <coneGeometry args={[0.14, 0.42, pillarSegments]} />
              <meshStandardMaterial color="#f0c769" metalness={0.75} roughness={0.22} />
            </mesh>
          )}
          {tier >= 3 && (
            <>
              <RedBanner
                position={[-1.75, 0.4, 1.15]}
                height={1.4}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
              <RedBanner
                position={[1.75, 0.4, 1.15]}
                height={1.4}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
            </>
          )}
        </>
      )}

      {/* Long red-carpeted ceremonial staircase descending to courtyard */}
      <group position={[0, -0.35, 2.15]} rotation={[0.42, 0, 0]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[1.05, 0.22, 2.1]} />
          <meshStandardMaterial color="#d2cbc0" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[0.58, 0.03, 2.08]} />
          <meshStandardMaterial color="#b32a24" roughness={0.75} />
        </mesh>
      </group>
    </>
  )
}

export default function MainHallBuilding({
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
  const pillarSegments = Math.max(5, Math.floor(lod.cylinderSegments * 0.67))

  return (
    <ProgressiveBuildingGlb
      modelId="main-hall"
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
      selectionRadius={2.6}
      ringSegments={lod.ringSegments}
      tagHeight={4.25}
      onSelect={() => onSelect(id)}
      fallback={
        <ProceduralMainHallFallback
          tier={tier}
          highlighted={selected}
          graphics={graphics}
          useTextures={useTextures}
        />
      }
    >
      {lod.showBuildingFineProps && tier >= 2 && (
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 3.78, 0.2]}>
          <coneGeometry args={[0.12, 0.36, pillarSegments]} />
          <meshStandardMaterial color="#f0c769" metalness={0.75} roughness={0.22} />
        </mesh>
      )}
      {lod.showBuildingFineProps && tier >= 3 && (
        <>
          <RedBanner
            position={[-1.9, 0.32, 1.35]}
            height={1.45}
            cylinderSegments={lod.cylinderSegments}
            sphereSegments={lod.sphereSegments}
            castShadows={lod.castShadowsOnProps}
          />
          <RedBanner
            position={[1.9, 0.32, 1.35]}
            height={1.45}
            cylinderSegments={lod.cylinderSegments}
            sphereSegments={lod.sphereSegments}
            castShadows={lod.castShadowsOnProps}
          />
        </>
      )}
    </ProgressiveBuildingGlb>
  )
}
