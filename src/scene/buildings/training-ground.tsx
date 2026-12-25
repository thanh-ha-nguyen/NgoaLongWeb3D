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

export default function TrainingGroundBuilding({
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
        radius={2.2}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Sandy sparring pit platform */}
        <mesh castShadow receiveShadow position={[0, 0.12, 0]}>
          <boxGeometry args={[3.1, 0.24, 2.5]} />
          <meshStandardMaterial color="#c9a56e" roughness={0.92} />
        </mesh>
        {lod.showBuildingTrims && (
          <mesh receiveShadow position={[0, 0.25, 0.15]}>
            <boxGeometry args={[2.3, 0.04, 1.55]} />
            <meshStandardMaterial color="#d8ba84" roughness={0.95} />
          </mesh>
        )}

        {/* Low palisade perimeter */}
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.42, -1.18]}>
          <boxGeometry args={[3.0, 0.38, 0.14]} />
          <meshStandardMaterial
            key={texKey}
            color="#875d34"
            map={textures?.timberPlank}
            roughness={0.86}
          />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} position={[-1.44, 0.42, 0]}>
          <boxGeometry args={[0.14, 0.38, 2.4]} />
          <meshStandardMaterial color="#875d34" roughness={0.86} />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} position={[1.44, 0.42, 0]}>
          <boxGeometry args={[0.14, 0.38, 2.4]} />
          <meshStandardMaterial color="#875d34" roughness={0.86} />
        </mesh>

        {/* Central ochre-roofed command stand */}
        <mesh castShadow receiveShadow position={[0, 0.72, -0.58]}>
          <boxGeometry args={[1.45, 0.92, 0.95]} />
          <meshStandardMaterial
            key={texKey}
            color={highlighted ? '#b9894b' : '#9c723b'}
            map={textures?.timberPlank}
            roughness={0.8}
          />
        </mesh>
        <CobaltHipRoof
          width={1.75}
          depth={1.25}
          height={0.58}
          y={1.18}
          highlighted={highlighted}
          graphics={graphics}
          useTextures={useTextures}
          roofTexture="ochre"
          roofColor="#b88435"
          roofHighlight="#d69c42"
          eaveColor="#dfd0ae"
        />
        {tier >= 2 && lod.showBuildingTrims && (
          <CobaltHipRoof
            width={1.15}
            depth={0.85}
            height={0.42}
            y={1.65}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
            roofTexture="ochre"
            roofColor="#b88435"
            roofHighlight="#d69c42"
          />
        )}

        {/* Twin opposite square wooden watchtowers */}
        {[
          [-1.18, -0.88],
          [1.18, 0.88],
        ].map(([tx, tz], idx) => (
          <group key={idx} position={[tx, 0.24, tz]}>
            <mesh castShadow position={[0, 0.78, 0]}>
              <boxGeometry args={[0.62, 1.56, 0.62]} />
              <meshStandardMaterial
                key={texKey}
                color={highlighted ? '#aa7c42' : '#8d6433'}
                map={textures?.timberPlank}
                roughness={0.84}
              />
            </mesh>
            <CobaltHipRoof
              width={0.82}
              depth={0.82}
              height={0.42}
              y={1.55}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
              roofTexture="ochre"
              roofColor="#b88435"
              roofHighlight="#d69c42"
            />
            {lod.showBuildingFineProps && (
              <RedBanner
                position={[0, 1.92, 0]}
                height={0.55}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
            )}
          </group>
        ))}

        {/* Red war drum on front stand */}
        {lod.showBuildingTrims && (
          <group position={[-0.78, 0.26, 0.78]}>
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.16, 0]}>
              <boxGeometry args={[0.38, 0.18, 0.24]} />
              <meshStandardMaterial color="#5c391f" roughness={0.85} />
            </mesh>
            <mesh
              castShadow={lod.castShadowsOnProps}
              position={[0, 0.34, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.18, 0.18, 0.32, lod.cylinderSegments]} />
              <meshStandardMaterial color="#aa2a23" roughness={0.68} />
            </mesh>
          </group>
        )}

        {tier >= 3 && lod.showBuildingFineProps && (
          <RedBanner
            position={[0.4, 0.25, 0.95]}
            height={1.1}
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
        height={3.05}
        language={language}
      />
    </group>
  )
}
