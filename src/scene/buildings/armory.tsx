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

export default function ArmoryBuilding({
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
  const poleSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))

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
        radius={2.0}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Stone courtyard */}
        <mesh castShadow receiveShadow position={[0, 0.1, 0]}>
          <boxGeometry args={[2.7, 0.2, 2.25]} />
          <meshStandardMaterial
            key={texKey}
            color="#ccc3b3"
            map={textures?.stoneMasonry}
            roughness={0.88}
          />
        </mesh>

        {/* Main taller wing (left) */}
        <group position={[-0.45, 0.2, -0.35]}>
          <mesh castShadow position={[0, 0.48, 0]}>
            <boxGeometry args={[1.45, 0.96, 1.15]} />
            <meshStandardMaterial
              key={texKey}
              color={highlighted ? '#aa342b' : '#8d2a22'}
              map={textures?.crimsonWood}
              roughness={0.76}
            />
          </mesh>
          <CobaltHipRoof
            width={1.82}
            depth={1.45}
            height={0.58}
            y={0.96}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
          />
          {tier >= 2 && lod.showBuildingTrims && (
            <CobaltHipRoof
              width={1.2}
              depth={0.95}
              height={0.44}
              y={1.42}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
            />
          )}
        </group>

        {/* Lower L-wing (right) */}
        <group position={[0.68, 0.2, 0.15]}>
          <mesh castShadow position={[0, 0.34, 0]}>
            <boxGeometry args={[1.05, 0.68, 1.15]} />
            <meshStandardMaterial
              key={texKey}
              color="#754c29"
              map={textures?.timberPlank}
              roughness={0.82}
            />
          </mesh>
          <CobaltHipRoof
            width={1.32}
            depth={1.4}
            height={0.46}
            y={0.68}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
          />
        </group>

        {/* Red-and-gold striped circular umbrella over outdoor counter */}
        <group position={[0.58, 0.2, 0.92]}>
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.2, 0]}>
            <boxGeometry args={[0.52, 0.28, 0.36]} />
            <meshStandardMaterial color="#7b522c" roughness={0.85} />
          </mesh>
          {lod.showBuildingTrims && (
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.55, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.72, poleSegments]} />
              <meshStandardMaterial color="#593c23" roughness={0.85} />
            </mesh>
          )}
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.92, 0]}>
            <coneGeometry args={[0.48, 0.24, lod.cylinderSegments]} />
            <meshStandardMaterial color="#c4382b" roughness={0.68} />
          </mesh>
          {lod.showBuildingTrims && (
            <mesh position={[0, 0.85, 0]}>
              <cylinderGeometry args={[0.46, 0.48, 0.06, lod.cylinderSegments]} />
              <meshStandardMaterial color="#e6ba5b" roughness={0.65} />
            </mesh>
          )}
        </group>

        {/* Red-carpeted shop entrance */}
        {lod.showBuildingTrims && (
          <mesh position={[-0.45, 0.22, 0.42]}>
            <boxGeometry args={[0.42, 0.06, 0.42]} />
            <meshStandardMaterial color="#b32a24" roughness={0.78} />
          </mesh>
        )}
        {tier >= 3 && lod.showBuildingFineProps && (
          <RedBanner
            position={[-1.12, 0.2, 0.78]}
            color="#e0ae49"
            height={1.05}
            cylinderSegments={lod.cylinderSegments}
            sphereSegments={lod.sphereSegments}
            castShadows={lod.castShadowsOnProps}
          />
        )}
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={2.55}
        language={language}
      />
    </group>
  )
}
