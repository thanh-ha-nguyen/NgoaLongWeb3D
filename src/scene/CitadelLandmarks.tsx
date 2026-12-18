import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Mesh } from 'three'
import type { GraphicsQuality } from '../game/settings.ts'
import type { Season } from '../game/types.ts'
import { CobaltHipRoof, RedBanner } from './CitadelBuildings.tsx'
import {
  CITADEL_AXIS_ROTATION_Y,
  CITADEL_LANDMARK_ANCHORS,
  SEASON_PALETTES,
} from './citadelLayout.ts'
import { resolveBuildingTextures } from './textures.ts'

interface CitadelLandmarkProps {
  season: Season
  graphics?: GraphicsQuality
  useTextures?: boolean
}

export function QilinGatePlaza({
  season,
  graphics = 'high',
  useTextures = true,
}: CitadelLandmarkProps) {
  const palette = SEASON_PALETTES[season]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const qilinPositions = [
    CITADEL_LANDMARK_ANCHORS['qilin-nw'].localPos,
    CITADEL_LANDMARK_ANCHORS['qilin-se'].localPos,
  ]

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      {qilinPositions.map(([qx, qy, qz], idx) => (
        <group key={idx} position={[qx, qy, qz]}>
          {/* Two-stepped carved white-stone guardian pedestal */}
          <mesh castShadow receiveShadow position={[0, 0.1, 0]}>
            <boxGeometry args={[0.72, 0.2, 0.72]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.stoneBase}
              map={textures?.stoneMasonry}
              roughness={0.85}
            />
          </mesh>
          <mesh castShadow={lod.castShadowsOnProps} receiveShadow position={[0, 0.25, 0]}>
            <boxGeometry args={[0.56, 0.12, 0.56]} />
            <meshStandardMaterial color={palette.marble} roughness={0.82} />
          </mesh>
          {lod.showBuildingFineProps && (
            <mesh position={[0, 0.26, 0.285]}>
              <boxGeometry args={[0.32, 0.08, 0.02]} />
              <meshStandardMaterial color="#d8ab4c" metalness={0.55} roughness={0.35} />
            </mesh>
          )}

          {/* Bronze Qilin guardian statue facing SW (+Z) */}
          <group position={[0, 0.31, 0]}>
            <mesh castShadow position={[0, 0.17, -0.04]}>
              <boxGeometry args={[0.26, 0.32, 0.38]} />
              <meshStandardMaterial
                key={texKey}
                color="#8c753d"
                map={textures?.bronzePatina}
                metalness={0.55}
                roughness={0.42}
              />
            </mesh>
            <mesh castShadow position={[0, 0.42, 0.12]}>
              <sphereGeometry args={[0.14, lod.sphereSegments, lod.sphereSegments]} />
              <meshStandardMaterial
                key={texKey}
                color="#9a8245"
                map={textures?.bronzePatina}
                metalness={0.58}
                roughness={0.38}
              />
            </mesh>
            {lod.showBuildingTrims && (
              <>
                <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.56, 0.1]}>
                  <coneGeometry
                    args={[0.045, 0.16, Math.max(4, Math.floor(lod.cylinderSegments * 0.5))]}
                  />
                  <meshStandardMaterial color="#c9a552" metalness={0.65} roughness={0.3} />
                </mesh>
                <mesh
                  castShadow={lod.castShadowsOnProps}
                  position={[0, 0.24, -0.25]}
                  rotation={[-0.5, 0, 0]}
                >
                  <boxGeometry args={[0.12, 0.22, 0.08]} />
                  <meshStandardMaterial color="#7d6734" metalness={0.5} roughness={0.45} />
                </mesh>
              </>
            )}
            {lod.showBuildingFineProps && (
              <mesh position={[0, 0.22, 0.17]}>
                <sphereGeometry args={[0.05, lod.sphereSegments, lod.sphereSegments]} />
                <meshStandardMaterial
                  color="#44d18c"
                  emissive="#1c6e46"
                  emissiveIntensity={0.35}
                  roughness={0.3}
                />
              </mesh>
            )}
          </group>
        </group>
      ))}
    </group>
  )
}

export function LotusCanalFloraAndBridges({
  season,
  graphics = 'high',
  useTextures = true,
}: CitadelLandmarkProps) {
  const palette = SEASON_PALETTES[season]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const archPositionsX = [-5.6, 4.4]
  const lilyClusters: Array<{ pos: [number, number]; blossom: boolean; tint: string }> = [
    { pos: [-1.62, 0.95], blossom: true, tint: '#f3a4be' },
    { pos: [1.62, 0.95], blossom: true, tint: '#fcebf0' },
    { pos: [-1.62, 3.85], blossom: true, tint: '#f5b3c8' },
    { pos: [1.62, 3.85], blossom: false, tint: '#fcebf0' },
    { pos: [-8.2, -1.45], blossom: true, tint: '#f3a4be' },
    { pos: [-7.4, -1.05], blossom: false, tint: '#fcebf0' },
    { pos: [-3.7, -1.2], blossom: true, tint: '#f5b3c8' },
    { pos: [3.15, -1.25], blossom: true, tint: '#fcebf0' },
    { pos: [5.35, -1.55], blossom: false, tint: '#f3a4be' },
  ]
  const padSegments = Math.max(6, Math.round(lod.cylinderSegments * 0.8))

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      {/* Twin Side Arched Stone Footbridges Crossing Transverse Lotus Canal */}
      {archPositionsX.map((bx) => (
        <group key={bx} position={[bx, 0.14, -1.4]}>
          {/* Approaching ramps & raised arch crown */}
          <mesh castShadow receiveShadow position={[0, 0.14, 0.82]} rotation={[0.16, 0, 0]}>
            <boxGeometry args={[1.25, 0.16, 0.95]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.stoneBase}
              map={textures?.stoneMasonry}
              roughness={0.85}
            />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 0.14, -0.82]} rotation={[-0.16, 0, 0]}>
            <boxGeometry args={[1.25, 0.16, 0.95]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.stoneBase}
              map={textures?.stoneMasonry}
              roughness={0.85}
            />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 0.24, 0]}>
            <boxGeometry args={[1.25, 0.18, 0.95]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.marble}
              map={textures?.stoneMasonry}
              roughness={0.82}
            />
          </mesh>

          {lod.showBuildingTrims &&
            [-0.56, 0.56].map((rx) => (
              <group key={rx}>
                <mesh castShadow={lod.castShadowsOnProps} position={[rx, 0.4, 0]}>
                  <boxGeometry args={[0.09, 0.2, 0.95]} />
                  <meshStandardMaterial color="#a83226" roughness={0.76} />
                </mesh>
                <mesh
                  castShadow={lod.castShadowsOnProps}
                  position={[rx, 0.3, 0.82]}
                  rotation={[0.16, 0, 0]}
                >
                  <boxGeometry args={[0.09, 0.18, 0.92]} />
                  <meshStandardMaterial color="#bfb8aa" roughness={0.84} />
                </mesh>
                <mesh
                  castShadow={lod.castShadowsOnProps}
                  position={[rx, 0.3, -0.82]}
                  rotation={[-0.16, 0, 0]}
                >
                  <boxGeometry args={[0.09, 0.18, 0.92]} />
                  <meshStandardMaterial color="#bfb8aa" roughness={0.84} />
                </mesh>
              </group>
            ))}
        </group>
      ))}

      {/* Lotus Pond Lily Pads & Blossoms */}
      {lod.showBuildingTrims &&
        lilyClusters.map((item, idx) => (
          <group key={idx} position={[item.pos[0], 0.228, item.pos[1]]}>
            <mesh>
              <cylinderGeometry args={[0.24, 0.24, 0.02, padSegments]} />
              <meshStandardMaterial
                color={
                  season === 'autumn' ? '#6c803b' : season === 'winter' ? '#6d8a7e' : '#3a8847'
                }
                roughness={0.85}
              />
            </mesh>
            <mesh position={[0.26, 0, 0.14]}>
              <cylinderGeometry args={[0.16, 0.16, 0.02, padSegments]} />
              <meshStandardMaterial
                color={
                  season === 'autumn' ? '#7b8a42' : season === 'winter' ? '#739084' : '#449852'
                }
                roughness={0.85}
              />
            </mesh>
            {lod.showBuildingFineProps && item.blossom && (
              <group position={[0, 0.04, 0]}>
                <mesh castShadow={lod.castShadowsOnProps}>
                  <dodecahedronGeometry args={[0.09, 0]} />
                  <meshStandardMaterial color={item.tint} roughness={0.65} />
                </mesh>
                <mesh position={[0, 0.05, 0]}>
                  <sphereGeometry args={[0.035, 6, 6]} />
                  <meshStandardMaterial color="#f5cf60" roughness={0.5} />
                </mesh>
              </group>
            )}
          </group>
        ))}
    </group>
  )
}

export function CeremonialForecourtAndNguDao({
  season,
  graphics = 'high',
  useTextures = true,
}: CitadelLandmarkProps) {
  const palette = SEASON_PALETTES[season]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      {/* Gilded Dragon-Runner Arched Bridge Bisecting Twin Waterfalls */}
      <group position={[0, 0.14, -0.95]}>
        <mesh castShadow receiveShadow position={[0, 0.16, 0.65]} rotation={[0.14, 0, 0]}>
          <boxGeometry args={[1.65, 0.18, 0.85]} />
          <meshStandardMaterial
            key={texKey}
            color="#e7d6af"
            map={textures?.gildedRunner}
            roughness={0.65}
          />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.16, -0.65]} rotation={[-0.14, 0, 0]}>
          <boxGeometry args={[1.65, 0.18, 0.85]} />
          <meshStandardMaterial
            key={texKey}
            color="#e7d6af"
            map={textures?.gildedRunner}
            roughness={0.65}
          />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.25, 0]}>
          <boxGeometry args={[1.68, 0.2, 0.92]} />
          <meshStandardMaterial
            key={texKey}
            color="#ecd59a"
            map={textures?.gildedRunner}
            metalness={0.18}
            roughness={0.55}
          />
        </mesh>
        {lod.showBuildingTrims &&
          [-0.78, 0.78].map((rx) => (
            <group key={rx}>
              <mesh castShadow={lod.castShadowsOnProps} position={[rx, 0.42, 0]}>
                <boxGeometry args={[0.1, 0.22, 0.96]} />
                <meshStandardMaterial color="#e0b24d" metalness={0.45} roughness={0.38} />
              </mesh>
              <mesh
                castShadow={lod.castShadowsOnProps}
                position={[rx, 0.34, 0.65]}
                rotation={[0.14, 0, 0]}
              >
                <boxGeometry args={[0.1, 0.2, 0.82]} />
                <meshStandardMaterial color="#d8a947" metalness={0.4} roughness={0.42} />
              </mesh>
              <mesh
                castShadow={lod.castShadowsOnProps}
                position={[rx, 0.34, -0.65]}
                rotation={[-0.14, 0, 0]}
              >
                <boxGeometry args={[0.1, 0.2, 0.82]} />
                <meshStandardMaterial color="#d8a947" metalness={0.4} roughness={0.42} />
              </mesh>
              {lod.showBuildingFineProps &&
                [-0.95, 0.95].map((pz) => (
                  <group key={pz} position={[rx, 0.36, pz]}>
                    <mesh castShadow={lod.castShadowsOnProps}>
                      <boxGeometry args={[0.16, 0.32, 0.16]} />
                      <meshStandardMaterial color="#e4dcd0" roughness={0.8} />
                    </mesh>
                    <mesh position={[0, 0.2, 0]}>
                      <sphereGeometry args={[0.075, lod.sphereSegments, lod.sphereSegments]} />
                      <meshStandardMaterial color="#f0c55b" metalness={0.65} roughness={0.28} />
                    </mesh>
                  </group>
                ))}
            </group>
          ))}
      </group>

      {/* Sunken Forecourt Side Marble Stairs Rising to NW & SE Upper Terrace Wings */}
      {[-2.32, 2.32].map((sx, sideIdx) => (
        <group key={sx} position={[sx, 0.77, -3.6]}>
          {[0, 1, 2, 3].map((step) => {
            const stepHeight = (step + 1) * 0.16
            return (
              <mesh
                key={step}
                castShadow
                receiveShadow
                position={[(sideIdx === 0 ? -0.18 : 0.18) * (step - 1.5), stepHeight * 0.5, 0]}
              >
                <boxGeometry args={[0.28, stepHeight, 1.1]} />
                <meshStandardMaterial
                  key={texKey}
                  color={palette.marble}
                  map={textures?.stoneMasonry}
                  roughness={0.84}
                />
              </mesh>
            )
          })}
        </group>
      ))}

      {/* Twin Ceremonial Red War Drums (Trống trận) Flanking Sunken Forecourt */}
      {lod.showBuildingTrims &&
        [-1.48, 1.48].map((dx) => (
          <group key={dx} position={[dx, 0.79, -2.52]}>
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.16, 0]}>
              <boxGeometry args={[0.42, 0.2, 0.32]} />
              <meshStandardMaterial color="#5b341b" roughness={0.85} />
            </mesh>
            <mesh
              castShadow={lod.castShadowsOnProps}
              position={[0, 0.36, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.21, 0.21, 0.38, lod.cylinderSegments]} />
              <meshStandardMaterial color="#a62821" roughness={0.68} />
            </mesh>
            {[-0.195, 0.195].map((hx) => (
              <mesh key={hx} position={[hx, 0.36, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.19, 0.19, 0.02, lod.cylinderSegments]} />
                <meshStandardMaterial color="#eadbbf" roughness={0.75} />
              </mesh>
            ))}
            {lod.showBuildingFineProps && (
              <mesh position={[0, 0.57, 0]}>
                <sphereGeometry args={[0.045, lod.sphereSegments, lod.sphereSegments]} />
                <meshStandardMaterial color="#eab956" metalness={0.65} roughness={0.3} />
              </mesh>
            )}
          </group>
        ))}

      {/* Ceremonial Imperial Banners Flanking Sunken Forecourt (High only) */}
      {lod.showBuildingFineProps &&
        [-1.92, 1.92].map((bx) => (
          <RedBanner
            key={bx}
            position={[bx, 0.79, -2.12]}
            color="#c12b22"
            height={1.35}
            cylinderSegments={lod.cylinderSegments}
            sphereSegments={lod.sphereSegments}
            castShadows={lod.castShadowsOnProps}
          />
        ))}

      {/* Crimson-Carpeted Imperial Staircase (Ngự Đạo) with Gold Trim Ascending to Thành Chính */}
      <group position={[0, 0.77, -3.28]}>
        {[0, 1, 2, 3, 4].map((step) => {
          const stepHeight = (step + 1) * 0.16
          return (
            <mesh
              key={step}
              castShadow
              receiveShadow
              position={[0, stepHeight * 0.5, 0.76 - step * 0.38]}
            >
              <boxGeometry args={[2.22, stepHeight, 0.42]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.marble}
                map={textures?.stoneMasonry}
                roughness={0.82}
              />
            </mesh>
          )
        })}
        {/* Crimson dragon-carpeted center runner */}
        <mesh position={[0, 0.49, 0]} rotation={[0.4, 0, 0]}>
          <boxGeometry args={[1.18, 0.05, 2.08]} />
          <meshStandardMaterial
            key={texKey}
            color={textures ? '#ffffff' : '#9c201b'}
            map={textures?.crimsonCarpet}
            roughness={0.72}
          />
        </mesh>
        {/* Gilded imperial side curbs */}
        {lod.showBuildingTrims &&
          [-0.66, 0.66].map((gx) => (
            <mesh
              key={gx}
              castShadow={lod.castShadowsOnProps}
              position={[gx, 0.53, 0]}
              rotation={[0.4, 0, 0]}
            >
              <boxGeometry args={[0.1, 0.14, 2.1]} />
              <meshStandardMaterial color="#e5b855" metalness={0.48} roughness={0.35} />
            </mesh>
          ))}
      </group>
    </group>
  )
}

export function DinhDongSanctuary({
  season,
  graphics = 'high',
  useTextures = true,
}: CitadelLandmarkProps) {
  const palette = SEASON_PALETTES[season]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const [cx, cy, cz] = CITADEL_LANDMARK_ANCHORS['dinh-dong'].localPos
  const incenseRef = useRef<Mesh>(null)
  const plinthSegments = Math.max(8, lod.cylinderSegments)
  const legSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))

  useFrame(({ clock }) => {
    if (!incenseRef.current || !lod.showBuildingFineProps) return
    const cycle = (clock.elapsedTime * 0.45) % 1
    incenseRef.current.position.y = 1.65 + cycle * 0.85
    incenseRef.current.scale.setScalar(0.08 + cycle * 0.14)
  })

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      {/* Ornate Bronze Tripod Cauldron (Đỉnh Đồng) on Carved Octagonal Plinth */}
      <group position={[cx, cy, cz]}>
        <mesh castShadow receiveShadow position={[0, 0.12, 0]}>
          <cylinderGeometry args={[1.18, 1.28, 0.24, plinthSegments]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.marble}
            map={textures?.stoneMasonry}
            roughness={0.82}
          />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} receiveShadow position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.88, 0.96, 0.14, plinthSegments]} />
          <meshStandardMaterial color="#d8d0c2" roughness={0.82} />
        </mesh>

        {/* Three Tripod Cauldron Legs */}
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((angle, idx) => (
          <mesh
            key={idx}
            castShadow={lod.castShadowsOnProps}
            position={[Math.cos(angle) * 0.38, 0.56, Math.sin(angle) * 0.38]}
            rotation={[Math.sin(angle) * 0.14, 0, -Math.cos(angle) * 0.14]}
          >
            <cylinderGeometry args={[0.08, 0.06, 0.42, legSegments]} />
            <meshStandardMaterial
              key={texKey}
              color="#7a6839"
              map={textures?.bronzePatina}
              metalness={0.58}
              roughness={0.38}
            />
          </mesh>
        ))}

        {/* Cauldron Belly & Rim Collar */}
        <mesh castShadow position={[0, 0.92, 0]} scale={[1.1, 0.85, 1.1]}>
          <sphereGeometry args={[0.52, lod.sphereSegments, lod.sphereSegments]} />
          <meshStandardMaterial
            key={texKey}
            color="#756a3f"
            map={textures?.bronzePatina}
            metalness={0.55}
            roughness={0.4}
          />
        </mesh>
        <mesh castShadow position={[0, 1.24, 0]}>
          <cylinderGeometry args={[0.54, 0.48, 0.12, lod.cylinderSegments]} />
          <meshStandardMaterial color="#9c8245" metalness={0.62} roughness={0.34} />
        </mesh>

        {/* Twin Upright Bronze Cauldron Ear Handles */}
        {lod.showBuildingTrims &&
          [-0.55, 0.55].map((ex) => (
            <mesh key={ex} castShadow={lod.castShadowsOnProps} position={[ex, 1.38, 0]}>
              <boxGeometry args={[0.1, 0.3, 0.12]} />
              <meshStandardMaterial color="#a68a4b" metalness={0.62} roughness={0.32} />
            </mesh>
          ))}

        {/* Pierced Conical Lid & Golden Incense Glow (High) */}
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 1.44, 0]}>
          <coneGeometry args={[0.46, 0.28, lod.cylinderSegments]} />
          <meshStandardMaterial
            key={texKey}
            color="#7a6d40"
            map={textures?.bronzePatina}
            metalness={0.56}
            roughness={0.38}
          />
        </mesh>
        {lod.showBuildingFineProps && (
          <>
            <mesh position={[0, 1.62, 0]}>
              <sphereGeometry args={[0.08, lod.sphereSegments, lod.sphereSegments]} />
              <meshStandardMaterial color="#efc25b" metalness={0.75} roughness={0.22} />
            </mesh>
            <mesh ref={incenseRef} position={[0, 1.85, 0]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color="#9eead6" transparent opacity={0.45} roughness={0.9} />
            </mesh>
          </>
        )}
      </group>

      {/* Twin Jade Reflection Pools + Miniature Arched Stone Bridge (Front of Đỉnh Đồng) */}
      <group position={[cx, cy, cz + 1.9]}>
        {[-1.12, 1.12].map((px) => (
          <group key={px} position={[px, 0, 0]}>
            <mesh receiveShadow position={[0, 0.03, 0]}>
              <boxGeometry args={[1.65, 0.06, 1.35]} />
              <meshStandardMaterial color={palette.marble} roughness={0.82} />
            </mesh>
            <mesh receiveShadow position={[0, 0.055, 0]}>
              <boxGeometry args={[1.45, 0.03, 1.14]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.water}
                map={textures?.waterRipple}
                roughness={0.22}
                metalness={0.12}
              />
            </mesh>
          </group>
        ))}

        {/* Connecting jade rill channel & miniature stone arch bridge */}
        <mesh receiveShadow position={[0, 0.048, 0]}>
          <boxGeometry args={[0.92, 0.025, 0.65]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.water}
            map={textures?.waterRipple}
            roughness={0.24}
            metalness={0.1}
          />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.12, 0]}>
          <boxGeometry args={[0.72, 0.12, 0.96]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.marble}
            map={textures?.stoneMasonry}
            roughness={0.82}
          />
        </mesh>
        {lod.showBuildingTrims &&
          [-0.31, 0.31].map((rx) => (
            <mesh key={rx} castShadow={lod.castShadowsOnProps} position={[rx, 0.22, 0]}>
              <boxGeometry args={[0.06, 0.12, 0.92]} />
              <meshStandardMaterial color="#d4ccbe" roughness={0.82} />
            </mesh>
          ))}
      </group>
    </group>
  )
}

export function NhatQuySundialPlaza({
  season,
  graphics = 'high',
  useTextures = true,
}: CitadelLandmarkProps) {
  const palette = SEASON_PALETTES[season]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const [sx, sy, sz] = CITADEL_LANDMARK_ANCHORS['nhat-quy'].localPos
  const dialSegments = Math.max(8, lod.cylinderSegments)

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      <group position={[sx, sy, sz]}>
        {/* Stone plaza border & paved deck */}
        <mesh receiveShadow position={[0, 0.015, 0]}>
          <boxGeometry args={[2.5, 0.03, 2.3]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.stoneWall}
            map={textures?.stoneMasonry}
            roughness={0.86}
          />
        </mesh>
        <mesh receiveShadow position={[0, 0.035, 0]}>
          <boxGeometry args={[2.22, 0.03, 2.02]} />
          <meshStandardMaterial color={palette.marble} roughness={0.84} />
        </mesh>

        {/* 4-Stepped Ancient Stone Sundial (Nhật Quỹ) Pedestal */}
        {[
          { w: 1.46, h: 0.1, y: 0.08 },
          { w: 1.18, h: 0.1, y: 0.18 },
          { w: 0.9, h: 0.1, y: 0.28 },
          { w: 0.62, h: 0.12, y: 0.39 },
        ].map((tier, idx) => (
          <mesh key={idx} castShadow receiveShadow position={[0, tier.y, 0]}>
            <boxGeometry args={[tier.w, tier.h, tier.w]} />
            <meshStandardMaterial
              key={texKey}
              color={idx % 2 === 0 ? palette.stoneBase : palette.marble}
              map={textures?.stoneMasonry}
              roughness={0.84}
            />
          </mesh>
        ))}

        {/* Angled Carved Circular Sundial Plate & Bronze Gnomon */}
        <group position={[0, 0.56, 0]} rotation={[0.42, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.38, 0.38, 0.06, dialSegments]} />
            <meshStandardMaterial
              key={texKey}
              color="#9a824d"
              map={textures?.bronzePatina}
              metalness={0.48}
              roughness={0.42}
            />
          </mesh>
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.018, 0.024, 0.28, 4]} />
            <meshStandardMaterial color="#e0b557" metalness={0.7} roughness={0.28} />
          </mesh>
        </group>

        {/* Flanking Corner Stone Lanterns (High only) */}
        {lod.showBuildingFineProps &&
          [
            [-0.92, -0.82],
            [0.92, -0.82],
            [-0.92, 0.82],
            [0.92, 0.82],
          ].map(([lx, lz], idx) => (
            <group key={idx} position={[lx, 0.05, lz]}>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.18, 0]}>
                <cylinderGeometry args={[0.05, 0.07, 0.36, 6]} />
                <meshStandardMaterial color="#c9c2b4" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.4, 0]}>
                <boxGeometry args={[0.14, 0.14, 0.14]} />
                <meshStandardMaterial
                  color="#f2cf7a"
                  emissive="#ff9f38"
                  emissiveIntensity={0.65}
                  roughness={0.4}
                />
              </mesh>
              <mesh
                castShadow={lod.castShadowsOnProps}
                position={[0, 0.52, 0]}
                rotation={[0, Math.PI / 4, 0]}
              >
                <coneGeometry args={[0.16, 0.12, 4]} />
                <meshStandardMaterial color="#8f897d" roughness={0.84} />
              </mesh>
            </group>
          ))}
      </group>
    </group>
  )
}

export function SELakesidePavilion({
  season,
  graphics = 'high',
  useTextures = true,
}: CitadelLandmarkProps) {
  const palette = SEASON_PALETTES[season]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const [px, py, pz] = CITADEL_LANDMARK_ANCHORS['se-lakeside-pavilion'].localPos
  const pillarSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      <group position={[px, py, pz]}>
        {/* Turquoise Pond Basin below Grand SE Staircase */}
        <mesh receiveShadow position={[0, 0, 0]}>
          <boxGeometry args={[3.4, 0.16, 2.8]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.water}
            map={textures?.waterRipple}
            roughness={0.25}
            metalness={0.1}
          />
        </mesh>
        {lod.showBuildingTrims && (
          <>
            {[-1.4, 1.4].map((ez) => (
              <mesh key={ez} receiveShadow position={[0, 0.08, ez]}>
                <boxGeometry args={[3.5, 0.08, 0.18]} />
                <meshStandardMaterial color={palette.stoneWall} roughness={0.86} />
              </mesh>
            ))}
            <mesh receiveShadow position={[1.7, 0.08, 0]}>
              <boxGeometry args={[0.18, 0.08, 2.95]} />
              <meshStandardMaterial color={palette.stoneWall} roughness={0.86} />
            </mesh>
          </>
        )}

        {/* Wooden Pier Extending from SE Courtyard Edge */}
        <group position={[-1.08, 0.12, 0]}>
          <mesh castShadow receiveShadow position={[0, 0.06, 0]}>
            <boxGeometry args={[1.6, 0.08, 0.92]} />
            <meshStandardMaterial
              key={texKey}
              color="#7f5731"
              map={textures?.timberPlank}
              roughness={0.85}
            />
          </mesh>
          {lod.showBuildingTrims &&
            [-0.5, 0.45].map((tx) =>
              [-0.36, 0.36].map((tz) => (
                <mesh
                  key={`${tx}-${tz}`}
                  castShadow={lod.castShadowsOnProps}
                  position={[tx, -0.06, tz]}
                >
                  <cylinderGeometry args={[0.04, 0.045, 0.28, pillarSegments]} />
                  <meshStandardMaterial color="#583a1f" roughness={0.88} />
                </mesh>
              )),
            )}
        </group>

        {/* Lakeside Crimson & Ochre Pavilion on Pond */}
        <group position={[0.48, 0.1, 0]}>
          <mesh castShadow receiveShadow position={[0, 0.1, 0]}>
            <boxGeometry args={[1.65, 0.2, 1.65]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.stoneBase}
              map={textures?.stoneMasonry}
              roughness={0.84}
            />
          </mesh>
          {[-0.6, 0.6].map((cx) =>
            [-0.6, 0.6].map((cz) => (
              <mesh key={`${cx}-${cz}`} castShadow position={[cx, 0.56, cz]}>
                <cylinderGeometry args={[0.055, 0.06, 0.72, pillarSegments]} />
                <meshStandardMaterial color="#a62b22" roughness={0.7} />
              </mesh>
            )),
          )}
          {lod.showBuildingTrims && (
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.26, 0]}>
              <boxGeometry args={[1.55, 0.12, 1.55]} />
              <meshStandardMaterial color="#8f2922" roughness={0.76} />
            </mesh>
          )}
          <CobaltHipRoof
            width={1.92}
            depth={1.92}
            height={0.58}
            y={0.92}
            highlighted={false}
            graphics={graphics}
            useTextures={useTextures}
            roofTexture="ochre"
            roofColor="#c66b28"
            roofHighlight="#dd7b32"
          />
          {lod.showBuildingFineProps && (
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 1.64, 0]}>
              <coneGeometry args={[0.1, 0.26, pillarSegments]} />
              <meshStandardMaterial color="#efc25b" metalness={0.75} roughness={0.22} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  )
}

export function EastRockeryPond({
  season,
  graphics = 'high',
  useTextures = true,
}: CitadelLandmarkProps) {
  const palette = SEASON_PALETTES[season]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const [rx, ry, rz] = CITADEL_LANDMARK_ANCHORS['east-rockery-pond'].localPos
  const rockColor = season === 'winter' ? '#8c99a6' : '#5f695e'

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      <group position={[rx, ry, rz]}>
        {/* White-marble jade rockery basin at far-east Upper Terrace corner */}
        <mesh receiveShadow position={[0, 0.03, 0]}>
          <boxGeometry args={[2.08, 0.06, 2.35]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.marble}
            map={textures?.stoneMasonry}
            roughness={0.82}
          />
        </mesh>
        <mesh receiveShadow position={[0, 0.055, 0]}>
          <boxGeometry args={[1.82, 0.03, 2.08]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.water}
            map={textures?.waterRipple}
            roughness={0.22}
            metalness={0.12}
          />
        </mesh>

        {/* Sculpted Hòn Non Bộ Karst Crags */}
        <mesh castShadow receiveShadow position={[0.15, 0.52, -0.2]}>
          <dodecahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial color={rockColor} roughness={0.92} />
        </mesh>
        <mesh castShadow receiveShadow position={[-0.36, 0.34, 0.25]}>
          <dodecahedronGeometry args={[0.34, 0]} />
          <meshStandardMaterial color={rockColor} roughness={0.92} />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} receiveShadow position={[0.42, 0.32, 0.42]}>
          <dodecahedronGeometry args={[0.28, 0]} />
          <meshStandardMaterial color={rockColor} roughness={0.92} />
        </mesh>

        {/* Miniature Cascade & Seasonal Blossom/Pine Accent */}
        {lod.showBuildingTrims && (
          <>
            <mesh position={[-0.08, 0.32, 0.12]} rotation={[0.24, 0, 0]}>
              <boxGeometry args={[0.22, 0.46, 0.08]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.waterfallFoam}
                map={textures?.waterRipple}
                roughness={0.4}
              />
            </mesh>
            <mesh castShadow={lod.castShadowsOnProps} position={[0.25, 0.96, -0.2]}>
              <dodecahedronGeometry args={[0.26, lod.canopyDetail]} />
              <meshStandardMaterial color={palette.treeBlossom} roughness={0.85} />
            </mesh>
          </>
        )}
      </group>
    </group>
  )
}
