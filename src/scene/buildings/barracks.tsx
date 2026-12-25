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

export default function BarracksBuilding({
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

  const huts: Array<[number, number, number]> = [
    [-0.5, -0.45, 0.95],
    [0.58, -0.45, 0.95],
    [-0.45, 0.48, 0.9],
    [0.58, 0.48, 1.0],
  ]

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
        radius={2.05}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Dirt camp ground */}
        <mesh castShadow receiveShadow position={[0, 0.09, 0]}>
          <boxGeometry args={[2.75, 0.18, 2.35]} />
          <meshStandardMaterial color="#a68557" roughness={0.94} />
        </mesh>

        {/* Front-left timber palisade wall with spear banners */}
        <mesh castShadow={lod.castShadowsOnProps} position={[-1.25, 0.38, 0]}>
          <boxGeometry args={[0.16, 0.56, 2.2]} />
          <meshStandardMaterial color="#734f2c" roughness={0.86} />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.38, 1.08]}>
          <boxGeometry args={[2.6, 0.56, 0.16]} />
          <meshStandardMaterial color="#734f2c" roughness={0.86} />
        </mesh>
        {lod.showBuildingFineProps &&
          [-0.85, -0.25, 0.35, 0.9].map((bx) => (
            <RedBanner
              key={bx}
              position={[bx, 0.25, 1.08]}
              height={0.95}
              cylinderSegments={lod.cylinderSegments}
              sphereSegments={lod.sphereSegments}
              castShadows={lod.castShadowsOnProps}
            />
          ))}

        {/* 4 clustered cobalt-blue-roofed camp huts */}
        {huts.map(([hx, hz, scale], idx) => (
          <group key={idx} position={[hx, 0.18, hz]} scale={[scale, scale, scale]}>
            <mesh castShadow position={[0, 0.32, 0]}>
              <boxGeometry args={[0.82, 0.64, 0.72]} />
              <meshStandardMaterial
                key={texKey}
                color={highlighted ? '#9c6e40' : '#805731'}
                map={textures?.timberPlank}
                roughness={0.84}
              />
            </mesh>
            <CobaltHipRoof
              width={1.04}
              depth={0.92}
              height={0.44}
              y={0.64}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
            />
          </group>
        ))}

        {tier >= 2 && lod.showBuildingFineProps && (
          <RedBanner
            position={[-1.2, 0.55, -0.7]}
            height={1.1}
            cylinderSegments={lod.cylinderSegments}
            sphereSegments={lod.sphereSegments}
            castShadows={lod.castShadowsOnProps}
          />
        )}
        {tier >= 3 && lod.showBuildingFineProps && (
          <mesh castShadow={lod.castShadowsOnProps} position={[0.58, 1.38, 0.48]}>
            <sphereGeometry args={[0.1, lod.sphereSegments, lod.sphereSegments]} />
            <meshStandardMaterial color="#eab956" metalness={0.7} roughness={0.25} />
          </mesh>
        )}
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={2.35}
        language={language}
      />
    </group>
  )
}
