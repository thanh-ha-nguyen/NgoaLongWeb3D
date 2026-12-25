import { useState } from 'react'
import { getBuildingTier } from '../../game/data.ts'
import {
  BuildingBounceGroup,
  BuildingTag,
  CobaltHipRoof,
  RedBanner,
  SelectionRing,
} from '../CitadelBuildingParts.tsx'
import type { InteractiveBuildingProps } from '../CitadelBuildingParts.tsx'
import { BUILDING_POSITIONS, CITADEL_AXIS_ROTATION_Y } from '../citadelLayout.ts'
import { resolveBuildingTextures } from '../textures.ts'

export default function StrategyHallBuilding({
  id,
  level,
  selected,
  canUpgrade,
  graphics = 'high',
  useTextures = true,
  upgradeSeq = 0,
  language = 'vi',
  onSelect,
}: InteractiveBuildingProps) {
  const [hovered, setHovered] = useState(false)
  const tier = getBuildingTier(level)
  const highlighted = selected || hovered
  const pos = BUILDING_POSITIONS[id]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const medallionSegments = Math.max(10, Math.round(lod.ringSegments * 0.6))

  return (
    <group
      position={pos}
      rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      <SelectionRing
        radius={2.15}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Stone balustrade terrace */}
        <mesh castShadow receiveShadow position={[0, 0.18, 0]}>
          <boxGeometry args={[2.8, 0.36, 2.4]} />
          <meshStandardMaterial
            key={texKey}
            color="#dad4c8"
            map={textures?.stoneMasonry}
            roughness={0.84}
          />
        </mesh>
        {/* Circular plaza medallion in front */}
        {lod.showBuildingTrims && (
          <mesh receiveShadow position={[0, 0.04, 1.75]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.72, medallionSegments]} />
            <meshStandardMaterial color="#dfd8cb" roughness={0.85} />
          </mesh>
        )}
        {/* Red carpet front stairs */}
        <mesh position={[0, 0.14, 1.32]} rotation={[0.45, 0, 0]}>
          <boxGeometry args={[0.56, 0.12, 0.72]} />
          <meshStandardMaterial color="#b62e26" roughness={0.75} />
        </mesh>

        {/* Symmetrical crimson pavilion */}
        <mesh castShadow receiveShadow position={[0, 0.76, 0]}>
          <boxGeometry args={[2.0, 0.82, 1.65]} />
          <meshStandardMaterial
            key={texKey}
            color={highlighted ? '#b3342b' : '#962b23'}
            map={textures?.crimsonWood}
            roughness={0.74}
          />
        </mesh>
        <CobaltHipRoof
          width={2.48}
          depth={2.05}
          height={0.62}
          y={1.18}
          highlighted={highlighted}
          graphics={graphics}
          useTextures={useTextures}
        />

        {/* Upper story */}
        {lod.showBuildingTrims && (
          <>
            <mesh castShadow position={[0, 1.78, 0]}>
              <boxGeometry args={[1.3, 0.56, 1.05]} />
              <meshStandardMaterial
                key={texKey}
                color={highlighted ? '#b3342b' : '#962b23'}
                map={textures?.crimsonWood}
                roughness={0.72}
              />
            </mesh>
            <CobaltHipRoof
              width={1.75}
              depth={1.45}
              height={0.65}
              y={2.06}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
            />
          </>
        )}

        {/* Golden roof finial & flanking urn pillars */}
        {lod.showBuildingFineProps && (
          <>
            <mesh position={[0, 2.84, 0]}>
              <sphereGeometry args={[0.11, lod.sphereSegments, lod.sphereSegments]} />
              <meshStandardMaterial color="#eab856" metalness={0.72} roughness={0.25} />
            </mesh>

            {[-1.18, 1.18].map((x) => (
              <group key={x} position={[x, 0.36, 1.02]}>
                <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.28, 0]}>
                  <cylinderGeometry args={[0.11, 0.14, 0.56, lod.cylinderSegments]} />
                  <meshStandardMaterial color="#cfc8bc" roughness={0.8} />
                </mesh>
                <mesh position={[0, 0.6, 0]}>
                  <sphereGeometry args={[0.1, lod.sphereSegments, lod.sphereSegments]} />
                  <meshStandardMaterial color={tier >= 2 ? '#eab856' : '#c98838'} roughness={0.4} />
                </mesh>
              </group>
            ))}
            {tier >= 3 && (
              <RedBanner
                position={[0, 0.36, 1.25]}
                color="#d4982c"
                height={1.25}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
            )}
          </>
        )}
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={lod.showBuildingTrims ? 3.45 : 2.6}
        language={language}
      />
    </group>
  )
}
