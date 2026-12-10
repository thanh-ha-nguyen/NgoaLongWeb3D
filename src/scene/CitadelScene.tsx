import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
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
  WorkshopLandmark,
} from './CitadelBuildings.tsx'
import {
  BUILDING_POSITIONS,
  DEFAULT_CITADEL_CAMERA,
  DEFAULT_CITADEL_TARGET,
  SEASON_PALETTES,
  TREE_PLACEMENTS,
} from './citadelLayout.ts'
import { getLodProfile } from './lod.ts'
import {
  advanceWaterTextureOffset,
  getProceduralTextures,
  getSeasonSkyTexture,
} from './textures.ts'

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
  const { camera } = useThree()

  const palette = SEASON_PALETTES[season]
  const preset = GRAPHICS_PRESETS[graphics]
  const lod = getLodProfile(graphics)
  const textures =
    preset.useProceduralTextures && lod.textureSize > 0 ? getProceduralTextures(graphics) : null
  const texKey = textures ? `tex-${lod.textureSize}` : 'flat'
  const skyTexture = getSeasonSkyTexture(season)
  const skyWidthSegments = lod.sphereSegments >= 12 ? 24 : lod.sphereSegments >= 8 ? 18 : 14
  const skyHeightSegments = lod.sphereSegments >= 12 ? 16 : lod.sphereSegments >= 8 ? 12 : 10

  const desiredTarget = useMemo(() => new Vector3(...DEFAULT_CITADEL_TARGET), [])
  const desiredCam = useMemo(() => new Vector3(...DEFAULT_CITADEL_CAMERA), [])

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
        desiredCam.set(bp[0] - 5.6, bp[1] + 4.9, bp[2] + 6.4)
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
  })

  const canUpgradeBuilding = (id: BuildingId): boolean => {
    const level = buildings[id]
    const cap = id === 'main-hall' ? mainHallCap : buildings['main-hall']
    return level < cap && silver >= getBuildingUpgradeCost(id, level)
  }

  const getUpgradeSeq = (id: BuildingId): number =>
    upgradePulse && upgradePulse.buildingId === id ? upgradePulse.seq : 0

  return (
    <>
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.fog, 26, 58]} />

      {/* Atmospheric Seasonal Sky Dome */}
      {skyTexture && (
        <mesh>
          <sphereGeometry args={[56, skyWidthSegments, skyHeightSegments]} />
          <meshBasicMaterial map={skyTexture} side={BackSide} depthWrite={false} fog={false} />
        </mesh>
      )}

      <hemisphereLight args={[palette.hemiSky, palette.hemiGround, palette.hemiIntensity]} />
      <directionalLight
        key={`sun-${graphics}`}
        castShadow
        position={[14, 20, 12]}
        intensity={palette.sunIntensity}
        color={palette.sunColor}
        shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        shadow-camera-near={1}
        shadow-camera-far={55}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-12, 9, -10]} intensity={0.45} color="#a4c3de" />

      {/* Base Earth Slab */}
      <mesh receiveShadow position={[0, -0.42, 0]}>
        <boxGeometry args={[20, 0.84, 20]} />
        <meshStandardMaterial color="#4b4236" roughness={0.95} />
      </mesh>

      {/* Main Grassy Ground */}
      <mesh receiveShadow position={[0, 0.1, 0]}>
        <boxGeometry args={[17.4, 0.2, 17.4]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.grass}
          map={textures?.meadowNoise}
          roughness={0.95}
        />
      </mesh>

      {/* Outer Moat Water Strip (SW Perimeter) */}
      <mesh receiveShadow position={[-8.85, 0.08, 0]}>
        <boxGeometry args={[1.65, 0.12, 18.8]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.water}
          map={textures?.waterRipple}
          roughness={0.28}
          metalness={0.08}
        />
      </mesh>
      <mesh receiveShadow position={[0, 0.08, 8.85]}>
        <boxGeometry args={[18.8, 0.12, 1.65]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.water}
          map={textures?.waterRipple}
          roughness={0.28}
          metalness={0.08}
        />
      </mesh>

      {/* Diagonal / Central Turquoise Canal */}
      <mesh receiveShadow position={[-2.6, 0.14, 0.55]}>
        <boxGeometry args={[10.4, 0.14, 2.35]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.water}
          map={textures?.waterRipple}
          roughness={0.25}
          metalness={0.1}
        />
      </mesh>

      {/* Paved Stone Courtyard Paths */}
      <mesh receiveShadow position={[-4.8, 0.21, 1.2]}>
        <boxGeometry args={[4.4, 0.04, 1.35]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.stoneBase}
          map={textures?.stoneMasonry}
          roughness={0.88}
        />
      </mesh>
      <mesh receiveShadow position={[1.4, 0.21, 2.7]}>
        <boxGeometry args={[3.4, 0.04, 1.4]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.stoneBase}
          map={textures?.stoneMasonry}
          roughness={0.88}
        />
      </mesh>

      {/* Stepped Rice Paddies (Far-West Agricultural Bank) */}
      {[0, 1, 2, 3].map((step) => (
        <mesh key={step} receiveShadow position={[-5.75, 0.22 + step * 0.04, -3.55 - step * 0.72]}>
          <boxGeometry args={[2.2 - step * 0.12, 0.06, 0.6]} />
          <meshStandardMaterial
            color={step % 2 === 0 ? palette.paddy : palette.grassAlt}
            roughness={0.92}
          />
        </mesh>
      ))}

      {/* Upper North Stone Terrace (Main Keep + Strategy Hall + Workshop) */}
      <mesh receiveShadow castShadow position={[1.4, 0.85, -4.45]}>
        <boxGeometry args={[13.8, 1.4, 4.9]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.stoneWall}
          map={textures?.stoneMasonry}
          roughness={0.88}
        />
      </mesh>
      <mesh receiveShadow position={[1.4, 1.56, -4.45]}>
        <boxGeometry args={[13.6, 0.08, 4.75]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.stoneBase}
          map={textures?.stoneMasonry}
          roughness={0.84}
        />
      </mesh>

      {/* Golden Circular Medallions along Upper Retaining Wall */}
      {lod.showBuildingTrims &&
        [-3.4, -0.1, 2.4, 5.4].map((mx) => (
          <mesh key={mx} position={[mx, 0.92, -1.97]}>
            <cylinderGeometry
              args={[0.26, 0.26, 0.06, Math.round(lod.cylinderSegments * (4 / 3))]}
            />
            <meshStandardMaterial color="#d8ab4c" metalness={0.55} roughness={0.35} />
          </mesh>
        ))}

      {/* SE Elevated Military Terrace (Training Ground) */}
      <mesh receiveShadow castShadow position={[4.7, 0.5, 1.4]}>
        <boxGeometry args={[4.4, 0.7, 3.6]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.stoneWall}
          map={textures?.stoneMasonry}
          roughness={0.88}
        />
      </mesh>
      <mesh receiveShadow position={[4.7, 0.86, 1.4]}>
        <boxGeometry args={[4.2, 0.06, 3.45]} />
        <meshStandardMaterial color={palette.stoneBase} roughness={0.85} />
      </mesh>

      {/* Twin Waterfalls Cascading from Upper Terrace into Canal */}
      <AnimatedWaterfall
        position={[-1.65, 0.16, -1.85]}
        waterColor={palette.water}
        foamColor={palette.waterfallFoam}
        waterMap={textures?.waterRipple}
        textureSize={lod.textureSize}
        ringSegments={lod.ringSegments}
        showMist={lod.showBuildingFineProps}
      />
      <AnimatedWaterfall
        position={[2.55, 0.16, -1.85]}
        waterColor={palette.water}
        foamColor={palette.waterfallFoam}
        waterMap={textures?.waterRipple}
        textureSize={lod.textureSize}
        ringSegments={lod.ringSegments}
        showMist={lod.showBuildingFineProps}
      />

      {/* Northern Mountain Cliff Backdrop */}
      {[
        [-5.8, 2.2, -7.8, 3.2, 3.4],
        [-1.8, 2.5, -8.1, 3.8, 3.9],
        [2.6, 2.7, -8.0, 4.1, 4.2],
        [6.8, 2.4, -7.5, 3.5, 3.6],
        [8.4, 1.9, -4.2, 2.8, 2.8],
      ].map(([cx, cy, cz, radius, height], idx) => (
        <mesh key={idx} castShadow receiveShadow position={[cx, cy, cz]}>
          <coneGeometry args={[radius, height, 6]} />
          <meshStandardMaterial
            color={season === 'winter' ? '#8c99a6' : '#576258'}
            roughness={0.94}
          />
        </mesh>
      ))}

      {/* Seasonal Trees */}
      {TREE_PLACEMENTS.map((tree, idx) => {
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

      {/* Non-Interactive Iconic 2D Landmarks */}
      <CentralOctagonalPavilion graphics={graphics} useTextures={preset.useProceduralTextures} />
      <CityGateWall
        stoneColor={palette.stoneWall}
        graphics={graphics}
        useTextures={preset.useProceduralTextures}
      />
      <WorkshopLandmark graphics={graphics} useTextures={preset.useProceduralTextures} />

      {/* 7 Interactive Core Ngọa Long Buildings */}
      <MainHallBuilding
        id="main-hall"
        level={buildings['main-hall']}
        selected={selectedBuilding === 'main-hall'}
        canUpgrade={canUpgradeBuilding('main-hall')}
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
        minDistance={8}
        maxDistance={28}
        minPolarAngle={0.28}
        maxPolarAngle={Math.PI / 2.28}
        onStart={() => {
          glideStateRef.current = 'idle'
        }}
      />
    </>
  )
}

export default CitadelScene
