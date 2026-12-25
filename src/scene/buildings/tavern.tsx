import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { getBuildingTier } from '../../game/data.ts'
import type { GraphicsQuality } from '../../game/settings.ts'
import { ProgressiveBuildingGlb } from '../CitadelBuildingGlb.tsx'
import { CobaltHipRoof } from '../CitadelBuildingParts.tsx'
import type { InteractiveBuildingProps } from '../CitadelBuildingParts.tsx'
import { BUILDING_POSITIONS, CITADEL_AXIS_ROTATION_Y } from '../citadelLayout.ts'
import { resolveBuildingTextures } from '../textures.ts'

function ProceduralTavernFallback({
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
  const pillarSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))

  const signTexture = useMemo(() => {
    if (
      !lod.showBuildingTrims ||
      !useTextures ||
      lod.textureSize === 0 ||
      typeof document === 'undefined'
    ) {
      return null
    }
    const w = lod.textureSize >= 256 ? 256 : 128
    const h = lod.textureSize >= 256 ? 128 : 64
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const scale = w / 256
      ctx.fillStyle = '#2d1310'
      ctx.fillRect(0, 0, w, h)

      ctx.strokeStyle = '#e2b75b'
      ctx.lineWidth = Math.max(2, Math.round(6 * scale))
      ctx.strokeRect(5 * scale, 5 * scale, w - 10 * scale, h - 10 * scale)

      ctx.strokeStyle = '#9c6d27'
      ctx.lineWidth = Math.max(1, Math.round(2 * scale))
      ctx.strokeRect(12 * scale, 12 * scale, w - 24 * scale, h - 24 * scale)

      ctx.fillStyle = '#c93a2b'
      for (const cx of [34 * scale, w - 34 * scale]) {
        ctx.beginPath()
        ctx.arc(cx, h / 2, Math.max(4, 9 * scale), 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.font = `700 ${Math.round(58 * scale)}px "Noto Serif", Georgia, serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = 'rgba(15, 6, 4, 0.85)'
      ctx.fillText('TỬU', w / 2 + 2 * scale, h / 2 + 4 * scale)
      ctx.fillStyle = '#ffe9a6'
      ctx.fillText('TỬU', w / 2, h / 2 + 2 * scale)
    }

    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }, [lod.showBuildingTrims, lod.textureSize, useTextures])

  useEffect(() => {
    return () => {
      signTexture?.dispose()
    }
  }, [signTexture])

  return (
    <>
      {/* Warm stone courtyard plinth (bottom flush at terrain y = 0.20) */}
      <mesh castShadow receiveShadow position={[0, 0.08, 0]}>
        <boxGeometry args={[2.45, 0.22, 2.05]} />
        <meshStandardMaterial
          key={texKey}
          color="#cfc3ad"
          map={textures?.stoneMasonry}
          roughness={0.86}
        />
      </mesh>

      {/* Main 2-tier crimson-and-timber tavern pavilion */}
      <group position={[0.08, 0.19, -0.22]}>
        {/* Ground-floor crimson lacquer inn hall */}
        <mesh castShadow receiveShadow position={[0, 0.41, 0]}>
          <boxGeometry args={[1.64, 0.82, 1.18]} />
          <meshStandardMaterial
            key={texKey}
            color={highlighted ? '#b3342b' : '#962b23'}
            map={textures?.crimsonWood}
            roughness={0.74}
          />
        </mesh>

        {/* Primary Tier-1 upturned ochre hip roof */}
        <CobaltHipRoof
          width={2.04}
          depth={1.54}
          height={0.56}
          y={0.82}
          highlighted={highlighted}
          graphics={graphics}
          useTextures={useTextures}
          roofTexture="ochre"
          roofColor="#b8843f"
          roofHighlight="#d69c4c"
        />

        {/* Upper loft tier (Tier >= 2) */}
        {tier >= 2 && (
          <group position={[0, 0.82, 0]}>
            <mesh castShadow position={[0, 0.32, 0]}>
              <boxGeometry args={[1.18, 0.64, 0.88]} />
              <meshStandardMaterial
                key={texKey}
                color={highlighted ? '#a33027' : '#87251e'}
                map={textures?.crimsonWood}
                roughness={0.76}
              />
            </mesh>
            <CobaltHipRoof
              width={1.52}
              depth={1.22}
              height={0.46}
              y={0.64}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
              roofTexture="ochre"
              roofColor="#ad7835"
              roofHighlight="#cfae5f"
            />
          </group>
        )}

        {/* Grand balcony deck & structural eaves brackets */}
        {lod.showBuildingTrims && (
          <>
            <mesh castShadow position={[0, 0.04, 0.68]}>
              <boxGeometry args={[1.72, 0.08, 0.48]} />
              <meshStandardMaterial color="#6e4624" roughness={0.82} map={textures?.timberPlank} />
            </mesh>
            {[-0.72, 0.72].map((bx) => (
              <mesh key={bx} position={[bx, -0.16, 0.72]}>
                <boxGeometry args={[0.1, 0.42, 0.12]} />
                <meshStandardMaterial color="#593c23" roughness={0.88} />
              </mesh>
            ))}
          </>
        )}

        {/* Hanging "TỬU" signboard over main entrance */}
        {signTexture && lod.showBuildingTrims && (
          <mesh position={[0, 0.54, 0.62]}>
            <planeGeometry args={[0.42, 0.21]} />
            <meshBasicMaterial map={signTexture} transparent />
          </mesh>
        )}
      </group>

      {/* Wine jars & feast tables in outdoor courtyard garden */}
      {lod.showBuildingFineProps && (
        <>
          <group position={[-0.72, 0.19, 0.48]}>
            {[-0.18, 0.18].map((jx, idx) => (
              <group key={idx} position={[jx, 0, 0]}>
                <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.18, 0]}>
                  <cylinderGeometry args={[0.11, 0.13, 0.36, pillarSegments]} />
                  <meshStandardMaterial color="#6e5038" roughness={0.65} />
                </mesh>
                <mesh position={[0, 0.38, 0]}>
                  <sphereGeometry args={[0.08, lod.sphereSegments, lod.sphereSegments]} />
                  <meshStandardMaterial color="#8c6a4a" roughness={0.55} />
                </mesh>
              </group>
            ))}
          </group>
          <group position={[0.74, 0.19, 0.54]}>
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.22, 0]}>
              <boxGeometry args={[0.54, 0.08, 0.42]} />
              <meshStandardMaterial color="#7b522c" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.27, 0]}>
              <cylinderGeometry args={[0.036, 0.048, 0.1, pillarSegments]} />
              <meshStandardMaterial color="#d4b572" roughness={0.4} />
            </mesh>
            <mesh position={[-0.08, 0.245, 0.04]}>
              <cylinderGeometry args={[0.035, 0.025, 0.04, pillarSegments]} />
              <meshStandardMaterial color="#e3d5b8" roughness={0.5} />
            </mesh>
            {[-0.31, 0.31].map((sx) => (
              <mesh key={sx} castShadow={lod.castShadowsOnProps} position={[sx, 0.08, 0]}>
                <boxGeometry args={[0.15, 0.15, 0.15]} />
                <meshStandardMaterial color="#6b4220" roughness={0.86} />
              </mesh>
            ))}
          </group>

          {/* Standing red courtyard entrance lantern post */}
          <group position={[0.98, 0.19, 0.82]}>
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.28, 0]}>
              <cylinderGeometry args={[0.025, 0.032, 0.56, pillarSegments]} />
              <meshStandardMaterial color="#593c23" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.6, 0]}>
              <sphereGeometry args={[0.095, lod.sphereSegments, lod.sphereSegments]} />
              <meshStandardMaterial
                color="#df3e2c"
                emissive="#ff7a29"
                emissiveIntensity={0.95}
                roughness={0.38}
              />
            </mesh>
          </group>
        </>
      )}
    </>
  )
}

export default function TavernBuilding({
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
      modelId="tavern"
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
      selectionRadius={2.0}
      ringSegments={lod.ringSegments}
      tagHeight={2.75}
      onSelect={() => onSelect(id)}
      fallback={
        <ProceduralTavernFallback
          tier={tier}
          highlighted={selected}
          graphics={graphics}
          useTextures={useTextures}
        />
      }
    />
  )
}
