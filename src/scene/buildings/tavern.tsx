import { useEffect, useMemo, useState } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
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

export default function TavernBuilding({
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
        radius={1.95}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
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
            eaveColor="#e8d4a2"
          />

          {/* Architectural trims & Tier-2 upper inn story (High & Medium) */}
          {lod.showBuildingTrims && (
            <>
              {/* Front timber veranda columns */}
              {[-0.76, -0.34, 0.34, 0.76].map((px) => (
                <mesh key={px} castShadow={lod.castShadowsOnProps} position={[px, 0.41, 0.62]}>
                  <cylinderGeometry args={[0.045, 0.05, 0.82, pillarSegments]} />
                  <meshStandardMaterial color="#6b4423" roughness={0.82} />
                </mesh>
              ))}

              {/* Warm lit inn doorway & side window */}
              <mesh position={[0, 0.35, 0.588]}>
                <boxGeometry args={[0.58, 0.68, 0.025]} />
                <meshStandardMaterial color="#4a2b16" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.34, 0.598]}>
                <boxGeometry args={[0.48, 0.62, 0.025]} />
                <meshStandardMaterial
                  color="#e8aa4d"
                  emissive="#c96b1f"
                  emissiveIntensity={0.4}
                  roughness={0.55}
                />
              </mesh>
              <mesh position={[-0.825, 0.45, 0.02]}>
                <boxGeometry args={[0.03, 0.34, 0.44]} />
                <meshStandardMaterial
                  color="#e8aa4d"
                  emissive="#c96b1f"
                  emissiveIntensity={0.35}
                  roughness={0.55}
                />
              </mesh>

              {/* Cobalt-glazed porch awning trim */}
              <mesh
                castShadow={lod.castShadowsOnProps}
                position={[0, 0.68, 0.7]}
                rotation={[0.3, 0, 0]}
              >
                <boxGeometry args={[0.96, 0.05, 0.28]} />
                <meshStandardMaterial
                  key={texKey}
                  color={highlighted ? '#2c6bb8' : '#25548d'}
                  map={textures?.cobaltRoof}
                  roughness={0.62}
                />
              </mesh>

              {/* Tier-2 timber balcony waistband & upper crimson loft */}
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 1.14, 0]}>
                <boxGeometry args={[1.18, 0.09, 0.9]} />
                <meshStandardMaterial
                  key={texKey}
                  color="#6b4423"
                  map={textures?.timberPlank}
                  roughness={0.82}
                />
              </mesh>
              <mesh castShadow receiveShadow position={[0, 1.38, 0]}>
                <boxGeometry args={[1.02, 0.46, 0.76]} />
                <meshStandardMaterial
                  key={texKey}
                  color={highlighted ? '#b3342b' : '#962b23'}
                  map={textures?.crimsonWood}
                  roughness={0.72}
                />
              </mesh>
              <CobaltHipRoof
                width={1.44}
                depth={1.1}
                height={0.5}
                y={1.61}
                highlighted={highlighted}
                graphics={graphics}
                useTextures={useTextures}
                roofTexture="ochre"
                roofColor="#b8843f"
                roofHighlight="#d69c4c"
                eaveColor="#e8d4a2"
              />

              {/* Tửu signboard plaque & mounting brackets above front eave */}
              <group position={[0, 0.94, 0.87]} rotation={[-0.22, 0, 0]}>
                <mesh position={[-0.26, -0.05, -0.05]}>
                  <boxGeometry args={[0.05, 0.08, 0.1]} />
                  <meshStandardMaterial color="#4a2b16" roughness={0.85} />
                </mesh>
                <mesh position={[0.26, -0.05, -0.05]}>
                  <boxGeometry args={[0.05, 0.08, 0.1]} />
                  <meshStandardMaterial color="#4a2b16" roughness={0.85} />
                </mesh>
                <mesh castShadow={lod.castShadowsOnProps} position={[0, 0, 0]}>
                  <boxGeometry args={[0.84, 0.36, 0.04]} />
                  <meshStandardMaterial color="#5c351e" roughness={0.8} />
                </mesh>
                <mesh position={[0, 0, -0.004]}>
                  <boxGeometry args={[0.88, 0.4, 0.025]} />
                  <meshStandardMaterial color="#e0b55c" roughness={0.48} metalness={0.28} />
                </mesh>
                <mesh position={[0, 0, 0.023]}>
                  <planeGeometry args={[0.8, 0.32]} />
                  <meshStandardMaterial
                    key={signTexture ? `sign-${lod.textureSize}` : 'sign-flat'}
                    color={signTexture ? '#ffffff' : '#2d1310'}
                    map={signTexture ?? undefined}
                    roughness={0.45}
                  />
                </mesh>
              </group>
            </>
          )}

          {/* Fine roof finial & hanging red porch lanterns (High only) */}
          {lod.showBuildingFineProps && (
            <>
              <mesh position={[0, 2.2, 0]}>
                <sphereGeometry args={[0.085, lod.sphereSegments, lod.sphereSegments]} />
                <meshStandardMaterial color="#eab956" metalness={0.72} roughness={0.25} />
              </mesh>
              {tier >= 2 && (
                <mesh castShadow={lod.castShadowsOnProps} position={[0, 2.34, 0]}>
                  <coneGeometry args={[0.11, 0.32, pillarSegments]} />
                  <meshStandardMaterial color="#f0c769" metalness={0.75} roughness={0.22} />
                </mesh>
              )}

              {[-0.68, 0.68].map((lx) => (
                <group key={lx} position={[lx, 0.74, 0.76]}>
                  <mesh position={[0, 0.07, 0]}>
                    <cylinderGeometry args={[0.015, 0.015, 0.14, 4]} />
                    <meshStandardMaterial color="#4a311e" roughness={0.85} />
                  </mesh>
                  <mesh castShadow={lod.castShadowsOnProps} position={[0, -0.02, 0]}>
                    <sphereGeometry args={[0.085, lod.sphereSegments, lod.sphereSegments]} />
                    <meshStandardMaterial
                      color="#df3e2c"
                      emissive="#ff7a29"
                      emissiveIntensity={0.95}
                      roughness={0.38}
                    />
                  </mesh>
                </group>
              ))}
            </>
          )}
        </group>

        {/* Fine courtyard props: waving tavern banners, wine barrels/jars, table & lantern post (High only) */}
        {lod.showBuildingFineProps && (
          <>
            <RedBanner
              position={[-1.02, 0.19, -0.18]}
              color="#c43026"
              height={1.42}
              cylinderSegments={lod.cylinderSegments}
              sphereSegments={lod.sphereSegments}
              castShadows={lod.castShadowsOnProps}
            />
            {tier >= 3 && (
              <RedBanner
                position={[1.02, 0.19, 0.62]}
                color="#e0ae49"
                height={1.25}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
            )}

            {/* Wooden wine barrels along visible west & front-right deck */}
            <group position={[-0.96, 0.19, 0.25]}>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.14, 0]}>
                <cylinderGeometry args={[0.13, 0.11, 0.28, lod.cylinderSegments]} />
                <meshStandardMaterial color="#7c4d28" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.134, 0.134, 0.04, lod.cylinderSegments]} />
                <meshStandardMaterial color="#3a3632" roughness={0.65} metalness={0.4} />
              </mesh>
            </group>
            <group position={[0.92, 0.19, 0.48]}>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.12, 0]}>
                <cylinderGeometry args={[0.11, 0.095, 0.24, lod.cylinderSegments]} />
                <meshStandardMaterial color="#704422" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.17, 0]}>
                <cylinderGeometry args={[0.114, 0.114, 0.035, lod.cylinderSegments]} />
                <meshStandardMaterial color="#3a3632" roughness={0.65} metalness={0.4} />
              </mesh>
            </group>

            {/* Ceramic wine jars with crimson cloth caps */}
            {[
              [-0.96, 0.19, 0.56],
              [-0.64, 0.19, 0.68],
              [0.98, 0.19, 0.2],
            ].map(([jx, jy, jz], idx) => (
              <group key={idx} position={[jx, jy, jz]}>
                <mesh
                  castShadow={lod.castShadowsOnProps}
                  position={[0, 0.11, 0]}
                  scale={[1, 1.25, 1]}
                >
                  <sphereGeometry args={[0.1, lod.sphereSegments, lod.sphereSegments]} />
                  <meshStandardMaterial color="#8f3b26" roughness={0.45} />
                </mesh>
                <mesh position={[0, 0.23, 0]}>
                  <cylinderGeometry args={[0.05, 0.055, 0.05, pillarSegments]} />
                  <meshStandardMaterial color="#b82c24" roughness={0.75} />
                </mesh>
              </group>
            ))}

            {/* Low wooden courtyard table, stools & wine flagon */}
            <group position={[0.26, 0.19, 0.72]}>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.09, 0]}>
                <boxGeometry args={[0.32, 0.18, 0.24]} />
                <meshStandardMaterial color="#5c381b" roughness={0.86} />
              </mesh>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.2, 0]}>
                <boxGeometry args={[0.46, 0.05, 0.36]} />
                <meshStandardMaterial color="#82532a" roughness={0.82} />
              </mesh>
              <mesh position={[0.06, 0.27, -0.02]}>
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
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={lod.showBuildingTrims ? 2.75 : 2.05}
        language={language}
      />
    </group>
  )
}
