import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import { BackSide, Vector3 } from 'three'
import type { Group, Mesh } from 'three'
import { getBuildingUpgradeCost } from '../game/data.ts'
import { GRAPHICS_PRESETS } from '../game/settings.ts'
import type { GraphicsQuality, Language } from '../game/settings.ts'
import type { BuildingId, Season } from '../game/types.ts'
import { CitadelAmbience } from './CitadelAmbience.tsx'
import type { UpgradePulse } from './CitadelAmbience.tsx'
import {
  ArmoryBuilding,
  BarracksBuilding,
  CentralOctagonalPavilion,
  CityGateWall,
  MainHallBuilding,
  MarketBuilding,
  StrategyHallBuilding,
  TavernBuilding,
  TrainingGroundBuilding,
} from './CitadelBuildings.tsx'
import { CitadelEnvironmentGlb } from './CitadelEnvironmentGlb.tsx'
import type { EnvironmentKitLoadReport } from './CitadelEnvironmentGlb.tsx'
import {
  CeremonialForecourtAndNguDao,
  DinhDongSanctuary,
  EastRockeryPond,
  LotusCanalFloraAndBridges,
  NhatQuySundialPlaza,
  QilinGatePlaza,
  SELakesidePavilion,
} from './CitadelLandmarks.tsx'
import { CitadelEnvironment } from './CitadelEnvironment.tsx'
import {
  BUILDING_POSITIONS,
  CITADEL_AXIS_ROTATION_Y,
  CITADEL_BUILDING_PADS,
  CITADEL_FOCUS_CAMERA_OFFSET,
  DEFAULT_CITADEL_CAMERA,
  DEFAULT_CITADEL_TARGET,
  SEASON_PALETTES,
  TREE_PLACEMENTS,
} from './citadelLayout.ts'
import { installCitadelEnvironment } from './glbLoader.ts'
import { getLodProfile } from './lod.ts'
import {
  advanceWaterTextureOffset,
  getProceduralTextures,
  getSeasonSkyTexture,
} from './textures.ts'

const CITADEL_TARGET_MIN = new Vector3(-18, 0.4, -14)
const CITADEL_TARGET_MAX = new Vector3(18, 5.5, 14)

interface CitadelSceneProps {
  season: Season
  graphics: GraphicsQuality
  language?: Language
  buildings: Record<BuildingId, number>
  selectedBuilding: BuildingId | null
  focusBuilding: BuildingId | null
  upgradePulse: UpgradePulse | null
  mainHallCap: number
  silver: number
  onSelectBuilding: (id: BuildingId) => void
  autoRotate: boolean
  resetTrigger: number
}

function SeasonalTree({
  pos,
  scale,
  color,
  sway,
  canopyDetail,
  cylinderSegments,
  showSecondaryCanopy,
  castShadowsOnProps,
}: {
  pos: [number, number, number]
  scale: number
  color: string
  sway: boolean
  canopyDetail: number
  cylinderSegments: number
  showSecondaryCanopy: boolean
  castShadowsOnProps: boolean
}) {
  const canopyRef = useRef<Group>(null)
  const trunkSegments = Math.max(4, Math.floor(cylinderSegments * 0.67))
  useFrame(({ clock }) => {
    if (!canopyRef.current || !sway) return
    const t = clock.elapsedTime
    canopyRef.current.rotation.z = Math.sin(t * 1.4 + pos[0] + pos[2]) * 0.055
    canopyRef.current.rotation.x = Math.cos(t * 1.1 + pos[2]) * 0.035
  })

  return (
    <group position={pos} scale={[scale, scale, scale]}>
      <mesh castShadow={castShadowsOnProps} position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.07, 0.11, 0.68, trunkSegments]} />
        <meshStandardMaterial color="#614228" roughness={0.9} />
      </mesh>
      <group ref={canopyRef}>
        <mesh castShadow={castShadowsOnProps} position={[0, 0.85, 0]}>
          <dodecahedronGeometry args={[0.48, canopyDetail]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
        {showSecondaryCanopy && (
          <mesh castShadow={castShadowsOnProps} position={[0.22, 0.68, 0.15]}>
            <dodecahedronGeometry args={[0.3, canopyDetail]} />
            <meshStandardMaterial color={color} roughness={0.85} />
          </mesh>
        )}
      </group>
    </group>
  )
}

function AnimatedWaterfall({
  position,
  waterColor,
  foamColor,
  waterMap,
  textureSize,
  ringSegments,
  showMist,
}: {
  position: [number, number, number]
  waterColor: string
  foamColor: string
  waterMap?: ReturnType<typeof getProceduralTextures> extends infer T
    ? T extends { waterRipple: infer W }
      ? W
      : never
    : never
  textureSize: 0 | 128 | 256
  ringSegments: number
  showMist: boolean
}) {
  const foamRef = useRef<Mesh>(null)
  const mistRef = useRef<Mesh>(null)
  const foamSegments = Math.max(6, Math.round(ringSegments * 0.4))

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (foamRef.current) {
      const s = 1 + Math.sin(t * 4.2 + position[0]) * 0.1
      foamRef.current.scale.set(s, s, 1)
    }
    if (showMist && mistRef.current) {
      const cycle = (t * 0.65 + Math.abs(position[0])) % 1
      mistRef.current.position.y = 0.22 + cycle * 0.65
      mistRef.current.scale.setScalar(0.55 + cycle * 0.45)
    }
  })

  return (
    <group position={position}>
      <mesh position={[0, 0.72, 0]} rotation={[-0.14, 0, 0]}>
        <boxGeometry args={[0.92, 1.48, 0.16]} />
        <meshStandardMaterial
          key={waterMap ? `tex-${textureSize}` : 'flat'}
          color={waterColor}
          map={waterMap}
          roughness={0.22}
          metalness={0.08}
        />
      </mesh>
      <mesh position={[-0.22, 0.72, 0.08]} rotation={[-0.14, 0, 0]}>
        <boxGeometry args={[0.14, 1.44, 0.06]} />
        <meshStandardMaterial color={foamColor} roughness={0.5} />
      </mesh>
      <mesh position={[0.24, 0.72, 0.08]} rotation={[-0.14, 0, 0]}>
        <boxGeometry args={[0.12, 1.44, 0.06]} />
        <meshStandardMaterial color={foamColor} roughness={0.5} />
      </mesh>
      <mesh ref={foamRef} position={[0, 0.06, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.62, foamSegments]} />
        <meshStandardMaterial color={foamColor} roughness={0.6} transparent opacity={0.85} />
      </mesh>
      {showMist && (
        <mesh ref={mistRef} position={[0, 0.35, 0.32]}>
          <dodecahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial color={foamColor} transparent opacity={0.35} roughness={0.95} />
        </mesh>
      )}
    </group>
  )
}

function MarbleBalustradeRun({
  x0,
  z0,
  x1,
  z1,
  y,
  marbleColor,
  showPosts,
  castShadowsOnProps,
}: {
  x0: number
  z0: number
  x1: number
  z1: number
  y: number
  marbleColor: string
  showPosts: boolean
  castShadowsOnProps: boolean
}) {
  const dx = x1 - x0
  const dz = z1 - z0
  const length = Math.hypot(dx, dz)
  const cx = (x0 + x1) * 0.5
  const cz = (z0 + z1) * 0.5
  const angleY = Math.atan2(dx, dz)
  const postCount = Math.max(2, Math.round(length / 1.1) + 1)

  return (
    <group position={[cx, y, cz]} rotation={[0, angleY, 0]}>
      {/* Clean coping rail across all tiers; full posts + raised rail on High & Medium */}
      <mesh castShadow={castShadowsOnProps} position={[0, showPosts ? 0.24 : 0.07, 0]}>
        <boxGeometry args={[0.14, showPosts ? 0.07 : 0.14, length]} />
        <meshStandardMaterial color={marbleColor} roughness={0.78} />
      </mesh>
      {showPosts &&
        Array.from({ length: postCount }).map((_, idx) => {
          const t = postCount === 1 ? 0 : idx / (postCount - 1) - 0.5
          return (
            <mesh
              key={idx}
              castShadow={castShadowsOnProps}
              position={[0, 0.12, t * (length - 0.14)]}
            >
              <boxGeometry args={[0.14, 0.24, 0.14]} />
              <meshStandardMaterial color="#d8d1c4" roughness={0.82} />
            </mesh>
          )
        })}
    </group>
  )
}

export function CitadelScene({
  season,
  graphics,
  language = 'vi',
  buildings,
  selectedBuilding,
  focusBuilding,
  upgradePulse,
  mainHallCap,
  silver,
  onSelectBuilding,
  autoRotate,
  resetTrigger,
}: CitadelSceneProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const initializedRef = useRef(false)
  const glideStateRef = useRef<'idle' | 'to-building' | 'to-overview'>('idle')
  const { camera, gl, scene } = useThree()

  const palette = SEASON_PALETTES[season]
  const preset = GRAPHICS_PRESETS[graphics]
  const lod = getLodProfile(graphics)
  const textures =
    preset.useProceduralTextures && lod.textureSize > 0 ? getProceduralTextures(graphics) : null
  const texKey = textures ? `tex-${lod.textureSize}` : 'flat'
  const skyTexture = getSeasonSkyTexture(season)
  const skyWidthSegments = lod.sphereSegments >= 12 ? 24 : lod.sphereSegments >= 8 ? 18 : 14
  const skyHeightSegments = lod.sphereSegments >= 12 ? 16 : lod.sphereSegments >= 8 ? 12 : 10

  const [envReport, setEnvReport] = useState<EnvironmentKitLoadReport>({
    manifestResolved: false,
    hasEnvManifest: false,
    useFallback: false,
    loadedKits: {},
  })
  const handleEnvStatus = useCallback((report: EnvironmentKitLoadReport) => {
    setEnvReport((prev) => {
      if (
        prev.manifestResolved === report.manifestResolved &&
        prev.hasEnvManifest === report.hasEnvManifest &&
        prev.useFallback === report.useFallback &&
        prev.loadedKits['wall-kit-4sided'] === report.loadedKits['wall-kit-4sided'] &&
        prev.loadedKits['upper-terrace'] === report.loadedKits['upper-terrace'] &&
        prev.loadedKits['ceremonial-spine'] === report.loadedKits['ceremonial-spine'] &&
        prev.loadedKits['courtyard-landmarks'] === report.loadedKits['courtyard-landmarks'] &&
        prev.loadedKits['cliffs-and-karst'] === report.loadedKits['cliffs-and-karst'] &&
        prev.loadedKits['seasonal-trees-kit'] === report.loadedKits['seasonal-trees-kit']
      ) {
        return prev
      }
      return report
    })
  }, [])
  const showProceduralWall =
    envReport.manifestResolved && !envReport.loadedKits['wall-kit-4sided'] && envReport.useFallback
  const showProceduralTerrace =
    envReport.manifestResolved && !envReport.loadedKits['upper-terrace'] && envReport.useFallback
  const showProceduralSpine =
    envReport.manifestResolved && !envReport.loadedKits['ceremonial-spine'] && envReport.useFallback
  const showProceduralCourtyard =
    envReport.manifestResolved &&
    !envReport.loadedKits['courtyard-landmarks'] &&
    envReport.useFallback
  const showProceduralCliffs =
    envReport.manifestResolved && !envReport.loadedKits['cliffs-and-karst'] && envReport.useFallback
  const showProceduralTrees =
    envReport.manifestResolved &&
    !envReport.loadedKits['seasonal-trees-kit'] &&
    envReport.useFallback

  const desiredTarget = useMemo(() => new Vector3(...DEFAULT_CITADEL_TARGET), [])
  const desiredCam = useMemo(() => new Vector3(...DEFAULT_CITADEL_CAMERA), [])

  useEffect(() => {
    return installCitadelEnvironment(gl, scene, {
      sky: palette.sky,
      sunColor: palette.sunColor,
      hemiSky: palette.hemiSky,
      hemiGround: palette.hemiGround,
    })
  }, [gl, scene, palette.sky, palette.sunColor, palette.hemiSky, palette.hemiGround])

  useEffect(() => {
    initializedRef.current = false
    glideStateRef.current = 'idle'
    camera.position.set(...DEFAULT_CITADEL_CAMERA)
    if (controlsRef.current) {
      controlsRef.current.target.set(...DEFAULT_CITADEL_TARGET)
      controlsRef.current.update()
      initializedRef.current = true
    }
  }, [camera, resetTrigger])

  useEffect(() => {
    if (focusBuilding) {
      glideStateRef.current = 'to-building'
    } else if (initializedRef.current) {
      glideStateRef.current = 'to-overview'
    }
  }, [focusBuilding])

  useFrame((_, delta) => {
    if (!initializedRef.current && controlsRef.current) {
      camera.position.set(...DEFAULT_CITADEL_CAMERA)
      controlsRef.current.target.set(...DEFAULT_CITADEL_TARGET)
      controlsRef.current.update()
      initializedRef.current = true
    }

    if (preset.useProceduralTextures && lod.textureSize > 0) {
      advanceWaterTextureOffset(delta * 0.32, delta * 0.07)
    }

    if (controlsRef.current && glideStateRef.current !== 'idle') {
      if (glideStateRef.current === 'to-building' && focusBuilding) {
        const bp = BUILDING_POSITIONS[focusBuilding]
        desiredTarget.set(bp[0], bp[1] + 1.0, bp[2])
        desiredCam.set(
          bp[0] + CITADEL_FOCUS_CAMERA_OFFSET[0],
          bp[1] + CITADEL_FOCUS_CAMERA_OFFSET[1],
          bp[2] + CITADEL_FOCUS_CAMERA_OFFSET[2],
        )
      } else {
        desiredTarget.set(...DEFAULT_CITADEL_TARGET)
        desiredCam.set(...DEFAULT_CITADEL_CAMERA)
      }

      const t = Math.min(1, delta * 5.2)
      camera.position.lerp(desiredCam, t)
      controlsRef.current.target.lerp(desiredTarget, t)
      controlsRef.current.update()

      if (
        camera.position.distanceTo(desiredCam) < 0.08 &&
        controlsRef.current.target.distanceTo(desiredTarget) < 0.08
      ) {
        glideStateRef.current = 'idle'
      }
    }

    if (controlsRef.current) {
      controlsRef.current.target.clamp(CITADEL_TARGET_MIN, CITADEL_TARGET_MAX)
      if (camera.position.y < 1.2) {
        camera.position.setY(1.2)
      }
    }
  })

  const canUpgradeBuilding = (id: BuildingId): boolean => {
    const level = buildings[id]
    const cap = id === 'main-hall' ? mainHallCap : buildings['main-hall']
    return level < cap && silver >= getBuildingUpgradeCost(id, level)
  }

  const getUpgradeSeq = (id: BuildingId): number =>
    upgradePulse && upgradePulse.buildingId === id ? upgradePulse.seq : 0

  const turfPads = CITADEL_BUILDING_PADS.filter((pad) => pad.surfaceKind === 'turf')
  const marblePads = CITADEL_BUILDING_PADS.filter((pad) => pad.surfaceKind === 'marble')
  const reliefPanelX = [-9.2, -6.8, -4.8, 4.8, 10.4]

  return (
    <>
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.fog, 42, 108]} />

      {/* Atmospheric Seasonal Sky Dome */}
      {skyTexture && (
        <mesh>
          <sphereGeometry args={[125, skyWidthSegments, skyHeightSegments]} />
          <meshBasicMaterial map={skyTexture} side={BackSide} depthWrite={false} fog={false} />
        </mesh>
      )}

      <hemisphereLight args={[palette.hemiSky, palette.hemiGround, palette.hemiIntensity]} />
      <directionalLight
        key={`sun-${graphics}`}
        castShadow
        position={[14, 22, 12]}
        intensity={palette.sunIntensity}
        color={palette.sunColor}
        shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        shadow-camera-near={1}
        shadow-camera-far={72}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-12, 9, -10]} intensity={0.45} color="#a4c3de" />

      {/* Continuous Grounded World Environment (Live Scrolling Water, River, Horizon Skirts, Waterfalls) */}
      <CitadelEnvironment
        season={season}
        graphics={graphics}
        showProceduralCliffs={showProceduralCliffs}
        showProceduralWillows={showProceduralTrees}
      />

      {/* 6 Progressive Meshopt Environment Kits (wall-kit-4sided, upper-terrace, ceremonial-spine, courtyard-landmarks, cliffs-and-karst, seasonal-trees-kit) */}
      <CitadelEnvironmentGlb season={season} graphics={graphics} onStatusChange={handleEnvStatus} />

      {/* Canonical SW -> NE Axial Citadel Grounds, Moats, Courtyards & Upper Imperial Terrace */}
      <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
        {/* Main Citadel Inner Grassy Ground (flush at y = 0.20 with CitadelEnvironment outer skirts) */}
        <mesh receiveShadow position={[0.725, 0.1, 1.5]}>
          <boxGeometry args={[31.05, 0.2, 29.5]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.grass}
            map={textures?.meadowNoise}
            roughness={0.95}
          />
        </mesh>

        {/* Outer Moat Water Strip Connecting NW River to Eastern Stream */}
        <mesh receiveShadow position={[-0.25, 0.13, showProceduralWall ? 12.9 : 15.85]}>
          <boxGeometry args={[29.4, 0.16, 1.45]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.water}
            map={textures?.waterRipple}
            roughness={0.28}
            metalness={0.08}
          />
        </mesh>
        {lod.showBuildingTrims &&
          (showProceduralWall ? [12.15, 13.65] : [15.1, 16.6]).map((mz) => (
            <mesh key={mz} receiveShadow position={[-0.75, 0.21, mz]}>
              <boxGeometry args={[28.0, 0.06, 0.15]} />
              <meshStandardMaterial color={palette.stoneWall} roughness={0.88} />
            </mesh>
          ))}

        {/* Outer Moat Stone Bridge Crossing on Approach Road */}
        <group position={[0, 0.22, showProceduralWall ? 12.9 : 15.85]}>
          <mesh castShadow receiveShadow position={[0, 0, 0]}>
            <boxGeometry args={[2.6, 0.2, 2.05]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.stoneBase}
              map={textures?.stoneMasonry}
              roughness={0.86}
            />
          </mesh>
          {lod.showBuildingTrims &&
            [-1.2, 1.2].map((rx) => (
              <mesh key={rx} castShadow={lod.castShadowsOnProps} position={[rx, 0.14, 0]}>
                <boxGeometry args={[0.14, 0.14, 2.0]} />
                <meshStandardMaterial color="#bfb8aa" roughness={0.85} />
              </mesh>
            ))}
        </group>

        {/* Inner Moat Water Strip Directly Outside SW Curtain Wall */}
        <mesh receiveShadow position={[-0.1, 0.14, showProceduralWall ? 10.35 : 13.35]}>
          <boxGeometry args={[showProceduralWall ? 25.8 : 28.4, 0.16, 1.15]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.water}
            map={textures?.waterRipple}
            roughness={0.28}
            metalness={0.08}
          />
        </mesh>
        {lod.showBuildingTrims &&
          (showProceduralWall ? [9.75, 10.95] : [12.75, 13.95]).map((mz) => (
            <mesh key={mz} receiveShadow position={[-0.1, 0.21, mz]}>
              <boxGeometry args={[showProceduralWall ? 25.8 : 28.4, 0.06, 0.14]} />
              <meshStandardMaterial color={palette.stoneWall} roughness={0.88} />
            </mesh>
          ))}

        {/* Inner Moat Stone Bridge Crossings (Main Centered Gate Bridge + Twin Flank Crossings) */}
        <group position={[0, 0.22, showProceduralWall ? 10.35 : 13.35]}>
          <mesh castShadow receiveShadow position={[0, 0, 0]}>
            <boxGeometry args={[2.5, 0.2, 1.75]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.stoneBase}
              map={textures?.stoneMasonry}
              roughness={0.86}
            />
          </mesh>
          {lod.showBuildingTrims &&
            [-1.16, 1.16].map((rx) => (
              <mesh key={rx} castShadow={lod.castShadowsOnProps} position={[rx, 0.14, 0]}>
                <boxGeometry args={[0.14, 0.14, 1.7]} />
                <meshStandardMaterial color="#bfb8aa" roughness={0.85} />
              </mesh>
            ))}
        </group>
        {[-5.8, 5.8].map((bx) => (
          <group key={bx} position={[bx, 0.22, showProceduralWall ? 10.35 : 13.35]}>
            <mesh castShadow receiveShadow position={[0, 0, 0]}>
              <boxGeometry args={[1.35, 0.18, 1.7]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.stoneBase}
                map={textures?.stoneMasonry}
                roughness={0.86}
              />
            </mesh>
            {lod.showBuildingTrims &&
              [-0.6, 0.6].map((rx) => (
                <mesh key={rx} castShadow={lod.castShadowsOnProps} position={[rx, 0.12, 0]}>
                  <boxGeometry args={[0.1, 0.12, 1.65]} />
                  <meshStandardMaterial color="#bfb8aa" roughness={0.85} />
                </mesh>
              ))}
          </group>
        ))}

        {/* Paved SW -> NE Approach Road Segments & Centered Gate Plaza */}
        {(showProceduralWall
          ? [
              { z: 14.8, w: 2.35, d: 2.2 },
              { z: 11.6, w: 2.35, d: 1.4 },
              { z: 9.25, w: 2.4, d: 1.25 },
            ]
          : [
              { z: 17.0, w: 2.35, d: 1.6 },
              { z: 14.6, w: 2.35, d: 1.6 },
              { z: 9.65, w: 2.6, d: 3.2 },
            ]
        ).map((seg, idx) => (
          <mesh key={idx} receiveShadow position={[0, 0.21, seg.z]}>
            <boxGeometry args={[seg.w, 0.05, seg.d]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.stoneBase}
              map={textures?.stoneMasonry}
              roughness={0.88}
            />
          </mesh>
        ))}
        {showProceduralSpine && (
          <mesh receiveShadow position={[0, 0.21, 7.0]}>
            <boxGeometry args={[5.0, 0.06, 3.3]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.stoneBase}
              map={textures?.stoneMasonry}
              roughness={0.86}
            />
          </mesh>
        )}

        {/* Transverse Lotus Canal Basin & Central Axial Canal (Live scrolling water shader) */}
        {showProceduralSpine ? (
          <>
            <mesh receiveShadow position={[-2.0, 0.14, -1.4]}>
              <boxGeometry args={[16.4, 0.16, 2.3]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.water}
                map={textures?.waterRipple}
                roughness={0.25}
                metalness={0.1}
              />
            </mesh>
            <mesh receiveShadow position={[0, 0.14, 2.55]}>
              <boxGeometry args={[4.8, 0.16, 5.7]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.water}
                map={textures?.waterRipple}
                roughness={0.25}
                metalness={0.1}
              />
            </mesh>
          </>
        ) : (
          <mesh receiveShadow position={[0, 0.16, 2.8]}>
            <boxGeometry args={[8.4, 0.14, 6.2]} />
            <meshStandardMaterial
              key={texKey}
              color={palette.water}
              map={textures?.waterRipple}
              roughness={0.24}
              metalness={0.1}
            />
          </mesh>
        )}
        {showProceduralSpine && lod.showBuildingTrims && (
          <>
            {[-2.45, 2.45].map((cx) => (
              <group key={cx}>
                <mesh receiveShadow position={[cx, 0.22, 0.72]}>
                  <boxGeometry args={[0.16, 0.06, 1.75]} />
                  <meshStandardMaterial color={palette.stoneWall} roughness={0.86} />
                </mesh>
                <mesh receiveShadow position={[cx, 0.22, 4.2]}>
                  <boxGeometry args={[0.16, 0.06, 2.25]} />
                  <meshStandardMaterial color={palette.stoneWall} roughness={0.86} />
                </mesh>
              </group>
            ))}
            <mesh receiveShadow position={[-8.25, 0.22, -0.22]}>
              <boxGeometry args={[3.9, 0.06, 0.16]} />
              <meshStandardMaterial color={palette.stoneWall} roughness={0.86} />
            </mesh>
            <mesh receiveShadow position={[-3.7, 0.22, -0.22]}>
              <boxGeometry args={[2.5, 0.06, 0.16]} />
              <meshStandardMaterial color={palette.stoneWall} roughness={0.86} />
            </mesh>
            <mesh receiveShadow position={[3.1, 0.22, -0.22]}>
              <boxGeometry args={[1.3, 0.06, 0.16]} />
              <meshStandardMaterial color={palette.stoneWall} roughness={0.86} />
            </mesh>
            <mesh receiveShadow position={[5.6, 0.22, -0.22]}>
              <boxGeometry args={[1.1, 0.06, 0.16]} />
              <meshStandardMaterial color={palette.stoneWall} roughness={0.86} />
            </mesh>
          </>
        )}

        {/* Paved Lower NW & Lower SE Courtyard Walkways (deferred when courtyard-landmarks GLB is active) */}
        {showProceduralCourtyard && (
          <>
            <mesh receiveShadow position={[-6.6, 0.21, 4.2]}>
              <boxGeometry args={[8.0, 0.04, 7.2]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.stoneBase}
                map={textures?.stoneMasonry}
                roughness={0.88}
              />
            </mesh>
            <mesh receiveShadow position={[6.6, 0.21, 4.2]}>
              <boxGeometry args={[8.0, 0.04, 7.2]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.stoneBase}
                map={textures?.stoneMasonry}
                roughness={0.88}
              />
            </mesh>
            {/* SE Staircase Landing Courtyard Apron */}
            <mesh receiveShadow position={[7.6, 0.21, 0.1]}>
              <boxGeometry args={[3.6, 0.04, 1.5]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.stoneBase}
                map={textures?.stoneMasonry}
                roughness={0.88}
              />
            </mesh>
          </>
        )}

        {/* Inlaid Courtyard Building Pads (Recessed Turf Plots Framed by Stone Borders) */}
        {showProceduralCourtyard &&
          turfPads.map((pad) => (
            <group key={pad.slotId} position={[pad.localPos[0], 0.225, pad.localPos[2]]}>
              <mesh receiveShadow position={[0, 0, 0]}>
                <boxGeometry args={[pad.footprint[0] + 0.42, 0.03, pad.footprint[1] + 0.42]} />
                <meshStandardMaterial color={palette.stoneWall} roughness={0.86} />
              </mesh>
              <mesh receiveShadow position={[0, 0.012, 0]}>
                <boxGeometry args={[pad.footprint[0] + 0.16, 0.025, pad.footprint[1] + 0.16]} />
                <meshStandardMaterial
                  key={texKey}
                  color={pad.status === 'expansion' ? palette.grassAlt : palette.grass}
                  map={textures?.meadowNoise}
                  roughness={0.94}
                />
              </mesh>
              {pad.status === 'expansion' && lod.showBuildingTrims && (
                <>
                  {[
                    [-pad.footprint[0] * 0.42, -pad.footprint[1] * 0.42],
                    [pad.footprint[0] * 0.42, -pad.footprint[1] * 0.42],
                    [-pad.footprint[0] * 0.42, pad.footprint[1] * 0.42],
                    [pad.footprint[0] * 0.42, pad.footprint[1] * 0.42],
                  ].map(([mx, mz], idx) => (
                    <mesh key={idx} receiveShadow position={[mx, 0.03, mz]}>
                      <boxGeometry args={[0.22, 0.025, 0.22]} />
                      <meshStandardMaterial color={palette.marble} roughness={0.82} />
                    </mesh>
                  ))}
                </>
              )}
            </group>
          ))}

        {/* Unified Multi-Winged White-Marble Upper Imperial Terrace with Recessed Center Forecourt */}
        {showProceduralTerrace && (
          <>
            <mesh receiveShadow castShadow position={[0.8, 0.78, -6.7]}>
              <boxGeometry args={[23.0, 1.16, 5.0]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.stoneWall}
                map={textures?.stoneMasonry}
                roughness={0.86}
              />
            </mesh>
            <mesh receiveShadow position={[0.8, 1.38, -6.7]}>
              <boxGeometry args={[22.8, 0.06, 4.9]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.marble}
                map={textures?.stoneMasonry}
                roughness={0.82}
              />
            </mesh>

            {/* Upper NW & SE Front Wing Projections Flanking Recessed Sunken Forecourt */}
            <mesh receiveShadow castShadow position={[-6.7, 0.78, -3.6]}>
              <boxGeometry args={[8.0, 1.16, 1.2]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.stoneWall}
                map={textures?.stoneMasonry}
                roughness={0.86}
              />
            </mesh>
            <mesh receiveShadow position={[-6.7, 1.38, -3.6]}>
              <boxGeometry args={[7.85, 0.06, 1.15]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.marble}
                map={textures?.stoneMasonry}
                roughness={0.82}
              />
            </mesh>
            <mesh receiveShadow castShadow position={[7.5, 0.78, -3.6]}>
              <boxGeometry args={[9.6, 1.16, 1.2]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.stoneWall}
                map={textures?.stoneMasonry}
                roughness={0.86}
              />
            </mesh>
            <mesh receiveShadow position={[7.5, 1.38, -3.6]}>
              <boxGeometry args={[9.45, 0.06, 1.15]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.marble}
                map={textures?.stoneMasonry}
                roughness={0.82}
              />
            </mesh>

            {/* Elevated Center Imperial Dais (Thành Chính Summit Plateau) */}
            <mesh receiveShadow castShadow position={[0, 1.48, -6.7]}>
              <boxGeometry args={[5.4, 0.16, 5.0]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.marble}
                map={textures?.stoneMasonry}
                roughness={0.82}
              />
            </mesh>
            {[-2.82, 2.82].map((sx) => (
              <mesh key={sx} receiveShadow position={[sx, 1.44, -6.6]}>
                <boxGeometry args={[0.24, 0.08, 4.5]} />
                <meshStandardMaterial color="#dad2c3" roughness={0.84} />
              </mesh>
            ))}

            {/* Upper Terrace Inlaid Marble Pad Borders (Active + Reserved Slots) */}
            {marblePads.map((pad) => (
              <group
                key={pad.slotId}
                position={[pad.localPos[0], pad.localPos[1] + 0.006, pad.localPos[2]]}
              >
                <mesh receiveShadow position={[0, 0, 0]}>
                  <boxGeometry args={[pad.footprint[0] + 0.36, 0.02, pad.footprint[1] + 0.36]} />
                  <meshStandardMaterial color="#cfc6b5" roughness={0.84} />
                </mesh>
                <mesh receiveShadow position={[0, 0.008, 0]}>
                  <boxGeometry args={[pad.footprint[0] + 0.12, 0.018, pad.footprint[1] + 0.12]} />
                  <meshStandardMaterial color={palette.marble} roughness={0.8} />
                </mesh>
              </group>
            ))}

            {/* Sunken Forecourt Deck Supporting Ngự Đạo Stairs, War Drums & Side Stairs */}
            <mesh receiveShadow castShadow position={[0, 0.48, -3.0]}>
              <boxGeometry args={[5.4, 0.58, 2.4]} />
              <meshStandardMaterial
                key={texKey}
                color={palette.stoneWall}
                map={textures?.stoneMasonry}
                roughness={0.86}
              />
            </mesh>
            <mesh receiveShadow position={[0, 0.78, -3.0]}>
              <boxGeometry args={[5.25, 0.04, 2.3]} />
              <meshStandardMaterial color={palette.marble} roughness={0.82} />
            </mesh>

            {/* Carved White-Marble Balustrades along Upper Imperial Terrace */}
            <MarbleBalustradeRun
              x0={-10.55}
              z0={-3.08}
              x1={-2.85}
              z1={-3.08}
              y={1.41}
              marbleColor={palette.marble}
              showPosts={lod.showBuildingTrims}
              castShadowsOnProps={lod.castShadowsOnProps}
            />
            <MarbleBalustradeRun
              x0={2.85}
              z0={-3.08}
              x1={6.35}
              z1={-3.08}
              y={1.41}
              marbleColor={palette.marble}
              showPosts={lod.showBuildingTrims}
              castShadowsOnProps={lod.castShadowsOnProps}
            />
            <MarbleBalustradeRun
              x0={8.45}
              z0={-3.08}
              x1={12.15}
              z1={-3.08}
              y={1.41}
              marbleColor={palette.marble}
              showPosts={lod.showBuildingTrims}
              castShadowsOnProps={lod.castShadowsOnProps}
            />
            <MarbleBalustradeRun
              x0={-10.55}
              z0={-9.05}
              x1={-10.55}
              z1={-3.08}
              y={1.41}
              marbleColor={palette.marble}
              showPosts={lod.showBuildingTrims}
              castShadowsOnProps={lod.castShadowsOnProps}
            />
            <MarbleBalustradeRun
              x0={12.15}
              z0={-9.05}
              x1={12.15}
              z1={-3.08}
              y={1.41}
              marbleColor={palette.marble}
              showPosts={lod.showBuildingTrims}
              castShadowsOnProps={lod.castShadowsOnProps}
            />

            {/* Procedural Dragon & Cloud Bas-Relief Wall Panels along Upper Retaining Wall (High only) */}
            {lod.showBuildingFineProps &&
              reliefPanelX.map((rx) => (
                <group key={rx} position={[rx, 0.82, -2.98]}>
                  <mesh castShadow={lod.castShadowsOnProps} position={[0, 0, 0]}>
                    <boxGeometry args={[1.65, 0.78, 0.08]} />
                    <meshStandardMaterial color="#8f8677" roughness={0.85} />
                  </mesh>
                  <mesh position={[0, 0, 0.045]}>
                    <planeGeometry args={[1.48, 0.64]} />
                    <meshStandardMaterial
                      key={textures ? `relief-${lod.textureSize}` : 'relief-flat'}
                      color="#d9ceb8"
                      map={textures?.dragonRelief}
                      roughness={0.72}
                    />
                  </mesh>
                </group>
              ))}

            {/* Grand SE Stone Side Staircase Descending from Upper SE Wing to Lower SE Courtyard */}
            <group position={[7.4, 0, -1.7]}>
              {Array.from({ length: 8 }).map((_, idx) => {
                const treadHeight = 1.24 - idx * 0.14
                const treadZ = -1.22 + idx * 0.35
                return (
                  <mesh
                    key={idx}
                    receiveShadow
                    castShadow
                    position={[0, 0.2 + treadHeight * 0.5, treadZ]}
                  >
                    <boxGeometry args={[2.0, treadHeight, 0.36]} />
                    <meshStandardMaterial
                      key={texKey}
                      color={palette.marble}
                      map={textures?.stoneMasonry}
                      roughness={0.84}
                    />
                  </mesh>
                )
              })}
              {lod.showBuildingTrims &&
                [-1.06, 1.06].map((sx) => (
                  <mesh
                    key={sx}
                    castShadow={lod.castShadowsOnProps}
                    receiveShadow
                    position={[sx, 0.92, 0]}
                    rotation={[0.38, 0, 0]}
                  >
                    <boxGeometry args={[0.16, 0.36, 3.05]} />
                    <meshStandardMaterial color="#d8d0c2" roughness={0.84} />
                  </mesh>
                ))}
            </group>
          </>
        )}

        {/* Twin Waterfalls Cascading from Upper Terrace Flanking Sunken Forecourt & Gilded Bridge */}
        <AnimatedWaterfall
          position={[-3.25, 0.08, showProceduralTerrace ? -2.96 : -0.35]}
          waterColor={palette.water}
          foamColor={palette.waterfallFoam}
          waterMap={textures?.waterRipple}
          textureSize={lod.textureSize}
          ringSegments={lod.ringSegments}
          showMist={lod.showBuildingFineProps}
        />
        <AnimatedWaterfall
          position={[3.25, 0.08, showProceduralTerrace ? -2.96 : -0.35]}
          waterColor={palette.water}
          foamColor={palette.waterfallFoam}
          waterMap={textures?.waterRipple}
          textureSize={lod.textureSize}
          ringSegments={lod.ringSegments}
          showMist={lod.showBuildingFineProps}
        />
      </group>

      {/* Seasonal Trees (deferred when seasonal-trees-kit GLB is active) */}
      {showProceduralTrees &&
        TREE_PLACEMENTS.map((tree, idx) => {
          const treeColor =
            tree.variant === 'blossom'
              ? palette.treeBlossom
              : tree.variant === 'secondary'
                ? palette.treeSecondary
                : palette.treePrimary
          return (
            <SeasonalTree
              key={idx}
              pos={tree.pos}
              scale={tree.scale}
              color={treeColor}
              sway={preset.swayFoliage}
              canopyDetail={lod.canopyDetail}
              cylinderSegments={lod.cylinderSegments}
              showSecondaryCanopy={lod.showSecondaryCanopy}
              castShadowsOnProps={lod.castShadowsOnProps}
            />
          )
        })}

      {/* Ambient World Life & Upgrade Burst Effects */}
      <CitadelAmbience season={season} graphics={graphics} upgradePulse={upgradePulse} />

      {/* Non-Interactive Iconic 2D Landmarks & Ceremonial Spine (test-only fallback when env GLBs are absent) */}
      {showProceduralSpine && (
        <CentralOctagonalPavilion graphics={graphics} useTextures={preset.useProceduralTextures} />
      )}
      {showProceduralWall && (
        <CityGateWall
          stoneColor={palette.stoneWall}
          graphics={graphics}
          useTextures={preset.useProceduralTextures}
        />
      )}
      {showProceduralSpine && (
        <QilinGatePlaza
          season={season}
          graphics={graphics}
          useTextures={preset.useProceduralTextures}
        />
      )}
      {showProceduralCourtyard && (
        <LotusCanalFloraAndBridges
          season={season}
          graphics={graphics}
          useTextures={preset.useProceduralTextures}
        />
      )}
      {showProceduralSpine && (
        <CeremonialForecourtAndNguDao
          season={season}
          graphics={graphics}
          useTextures={preset.useProceduralTextures}
        />
      )}
      {showProceduralTerrace && (
        <DinhDongSanctuary
          season={season}
          graphics={graphics}
          useTextures={preset.useProceduralTextures}
        />
      )}
      {showProceduralCourtyard && (
        <NhatQuySundialPlaza
          season={season}
          graphics={graphics}
          useTextures={preset.useProceduralTextures}
        />
      )}
      {showProceduralCourtyard && (
        <SELakesidePavilion
          season={season}
          graphics={graphics}
          useTextures={preset.useProceduralTextures}
        />
      )}
      {showProceduralTerrace && (
        <EastRockeryPond
          season={season}
          graphics={graphics}
          useTextures={preset.useProceduralTextures}
        />
      )}

      {/* 7 Interactive Core Ngọa Long Buildings */}
      <MainHallBuilding
        id="main-hall"
        level={buildings['main-hall']}
        selected={selectedBuilding === 'main-hall'}
        canUpgrade={canUpgradeBuilding('main-hall')}
        season={season}
        graphics={graphics}
        useTextures={preset.useProceduralTextures}
        upgradeSeq={getUpgradeSeq('main-hall')}
        language={language}
        onSelect={onSelectBuilding}
      />
      <StrategyHallBuilding
        id="strategy-hall"
        level={buildings['strategy-hall']}
        selected={selectedBuilding === 'strategy-hall'}
        canUpgrade={canUpgradeBuilding('strategy-hall')}
        graphics={graphics}
        useTextures={preset.useProceduralTextures}
        upgradeSeq={getUpgradeSeq('strategy-hall')}
        language={language}
        onSelect={onSelectBuilding}
      />
      <TrainingGroundBuilding
        id="training-ground"
        level={buildings['training-ground']}
        selected={selectedBuilding === 'training-ground'}
        canUpgrade={canUpgradeBuilding('training-ground')}
        graphics={graphics}
        useTextures={preset.useProceduralTextures}
        upgradeSeq={getUpgradeSeq('training-ground')}
        language={language}
        onSelect={onSelectBuilding}
      />
      <BarracksBuilding
        id="barracks"
        level={buildings.barracks}
        selected={selectedBuilding === 'barracks'}
        canUpgrade={canUpgradeBuilding('barracks')}
        graphics={graphics}
        useTextures={preset.useProceduralTextures}
        upgradeSeq={getUpgradeSeq('barracks')}
        language={language}
        onSelect={onSelectBuilding}
      />
      <ArmoryBuilding
        id="armory"
        level={buildings.armory}
        selected={selectedBuilding === 'armory'}
        canUpgrade={canUpgradeBuilding('armory')}
        graphics={graphics}
        useTextures={preset.useProceduralTextures}
        upgradeSeq={getUpgradeSeq('armory')}
        language={language}
        onSelect={onSelectBuilding}
      />
      <MarketBuilding
        id="market"
        level={buildings.market}
        selected={selectedBuilding === 'market'}
        canUpgrade={canUpgradeBuilding('market')}
        graphics={graphics}
        useTextures={preset.useProceduralTextures}
        upgradeSeq={getUpgradeSeq('market')}
        language={language}
        onSelect={onSelectBuilding}
      />
      <TavernBuilding
        id="tavern"
        level={buildings.tavern}
        selected={selectedBuilding === 'tavern'}
        canUpgrade={canUpgradeBuilding('tavern')}
        graphics={graphics}
        useTextures={preset.useProceduralTextures}
        upgradeSeq={getUpgradeSeq('tavern')}
        language={language}
        onSelect={onSelectBuilding}
      />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={DEFAULT_CITADEL_TARGET}
        autoRotate={autoRotate && !focusBuilding}
        autoRotateSpeed={0.5}
        enableDamping
        dampingFactor={0.07}
        minDistance={7}
        maxDistance={46}
        minPolarAngle={0.28}
        maxPolarAngle={Math.PI / 2.32}
        onStart={() => {
          glideStateRef.current = 'idle'
        }}
      />
    </>
  )
}

export default CitadelScene
