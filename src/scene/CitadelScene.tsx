import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { ComponentRef } from 'react'
import type { Mesh } from 'three'
import { getBuildingUpgradeCost } from '../game/data.ts'
import type { BuildingId, Season } from '../game/types.ts'
import {
  ArmoryBuilding,
  BarracksBuilding,
  CentralOctagonalPavilion,
  CityGateWall,
  MainHallBuilding,
  MarketBuilding,
  StrategyHallBuilding,
  TrainingGroundBuilding,
  WorkshopLandmark,
} from './CitadelBuildings.tsx'
import {
  DEFAULT_CITADEL_CAMERA,
  DEFAULT_CITADEL_TARGET,
  SEASON_PALETTES,
  TREE_PLACEMENTS,
} from './citadelLayout.ts'

interface CitadelSceneProps {
  season: Season
  buildings: Record<BuildingId, number>
  selectedBuilding: BuildingId | null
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
}: {
  pos: [number, number, number]
  scale: number
  color: string
}) {
  return (
    <group position={pos} scale={[scale, scale, scale]}>
      <mesh castShadow position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.07, 0.11, 0.68, 6]} />
        <meshStandardMaterial color="#614228" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0, 0.85, 0]}>
        <dodecahedronGeometry args={[0.48, 1]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      <mesh castShadow position={[0.22, 0.68, 0.15]}>
        <dodecahedronGeometry args={[0.3, 1]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
    </group>
  )
}

function AnimatedWaterfall({
  position,
  waterColor,
  foamColor,
}: {
  position: [number, number, number]
  waterColor: string
  foamColor: string
}) {
  const foamRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (foamRef.current) {
      const s = 1 + Math.sin(clock.elapsedTime * 4 + position[0]) * 0.08
      foamRef.current.scale.set(s, 1, s)
    }
  })

  return (
    <group position={position}>
      <mesh position={[0, 0.72, 0]} rotation={[-0.14, 0, 0]}>
        <boxGeometry args={[0.92, 1.48, 0.16]} />
        <meshStandardMaterial color={waterColor} roughness={0.22} metalness={0.08} />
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
        <circleGeometry args={[0.62, 14]} />
        <meshStandardMaterial color={foamColor} roughness={0.6} transparent opacity={0.85} />
      </mesh>
    </group>
  )
}

export function CitadelScene({
  season,
  buildings,
  selectedBuilding,
  mainHallCap,
  silver,
  onSelectBuilding,
  autoRotate,
  resetTrigger,
}: CitadelSceneProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const initializedRef = useRef(false)
  const { camera } = useThree()
  const palette = SEASON_PALETTES[season]

  useEffect(() => {
    initializedRef.current = false
    camera.position.set(...DEFAULT_CITADEL_CAMERA)
    if (controlsRef.current) {
      controlsRef.current.target.set(...DEFAULT_CITADEL_TARGET)
      controlsRef.current.update()
      initializedRef.current = true
    }
  }, [camera, resetTrigger])

  useFrame(() => {
    if (!initializedRef.current && controlsRef.current) {
      camera.position.set(...DEFAULT_CITADEL_CAMERA)
      controlsRef.current.target.set(...DEFAULT_CITADEL_TARGET)
      controlsRef.current.update()
      initializedRef.current = true
    }
  })

  const canUpgradeBuilding = (id: BuildingId): boolean => {
    const level = buildings[id]
    const cap = id === 'main-hall' ? mainHallCap : buildings['main-hall']
    return level < cap && silver >= getBuildingUpgradeCost(id, level)
  }

  return (
    <>
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.fog, 24, 52]} />

      <hemisphereLight args={[palette.hemiSky, palette.hemiGround, palette.hemiIntensity]} />
      <directionalLight
        castShadow
        position={[14, 20, 12]}
        intensity={palette.sunIntensity}
        color={palette.sunColor}
        shadow-mapSize={[2048, 2048]}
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
        <meshStandardMaterial color={palette.grass} roughness={0.95} />
      </mesh>

      {/* Outer Moat Water Strip (SW Perimeter) */}
      <mesh receiveShadow position={[-8.85, 0.08, 0]}>
        <boxGeometry args={[1.65, 0.12, 18.8]} />
        <meshStandardMaterial color={palette.water} roughness={0.28} metalness={0.08} />
      </mesh>
      <mesh receiveShadow position={[0, 0.08, 8.85]}>
        <boxGeometry args={[18.8, 0.12, 1.65]} />
        <meshStandardMaterial color={palette.water} roughness={0.28} metalness={0.08} />
      </mesh>

      {/* Diagonal / Central Turquoise Canal */}
      <mesh receiveShadow position={[-2.6, 0.14, 0.55]}>
        <boxGeometry args={[10.4, 0.14, 2.35]} />
        <meshStandardMaterial color={palette.water} roughness={0.25} metalness={0.1} />
      </mesh>

      {/* Paved Stone Courtyard Paths */}
      <mesh receiveShadow position={[-4.8, 0.21, 1.2]}>
        <boxGeometry args={[4.4, 0.04, 1.35]} />
        <meshStandardMaterial color={palette.stoneBase} roughness={0.88} />
      </mesh>
      <mesh receiveShadow position={[1.4, 0.21, 2.7]}>
        <boxGeometry args={[3.4, 0.04, 1.4]} />
        <meshStandardMaterial color={palette.stoneBase} roughness={0.88} />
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
        <meshStandardMaterial color={palette.stoneWall} roughness={0.88} />
      </mesh>
      <mesh receiveShadow position={[1.4, 1.56, -4.45]}>
        <boxGeometry args={[13.6, 0.08, 4.75]} />
        <meshStandardMaterial color={palette.stoneBase} roughness={0.84} />
      </mesh>

      {/* Golden Circular Medallions along Upper Retaining Wall */}
      {[-3.4, -0.1, 2.4, 5.4].map((mx) => (
        <mesh key={mx} position={[mx, 0.92, -1.97]}>
          <cylinderGeometry args={[0.26, 0.26, 0.06, 16]} />
          <meshStandardMaterial color="#d8ab4c" metalness={0.55} roughness={0.35} />
        </mesh>
      ))}

      {/* SE Elevated Military Terrace (Training Ground) */}
      <mesh receiveShadow castShadow position={[4.7, 0.5, 1.4]}>
        <boxGeometry args={[4.4, 0.7, 3.6]} />
        <meshStandardMaterial color={palette.stoneWall} roughness={0.88} />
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
      />
      <AnimatedWaterfall
        position={[2.55, 0.16, -1.85]}
        waterColor={palette.water}
        foamColor={palette.waterfallFoam}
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
        return <SeasonalTree key={idx} pos={tree.pos} scale={tree.scale} color={treeColor} />
      })}

      {/* Non-Interactive Iconic 2D Landmarks */}
      <CentralOctagonalPavilion />
      <CityGateWall stoneColor={palette.stoneWall} />
      <WorkshopLandmark />

      {/* 6 Interactive Core Ngọa Long Buildings */}
      <MainHallBuilding
        id="main-hall"
        level={buildings['main-hall']}
        selected={selectedBuilding === 'main-hall'}
        canUpgrade={canUpgradeBuilding('main-hall')}
        onSelect={onSelectBuilding}
      />
      <StrategyHallBuilding
        id="strategy-hall"
        level={buildings['strategy-hall']}
        selected={selectedBuilding === 'strategy-hall'}
        canUpgrade={canUpgradeBuilding('strategy-hall')}
        onSelect={onSelectBuilding}
      />
      <TrainingGroundBuilding
        id="training-ground"
        level={buildings['training-ground']}
        selected={selectedBuilding === 'training-ground'}
        canUpgrade={canUpgradeBuilding('training-ground')}
        onSelect={onSelectBuilding}
      />
      <BarracksBuilding
        id="barracks"
        level={buildings.barracks}
        selected={selectedBuilding === 'barracks'}
        canUpgrade={canUpgradeBuilding('barracks')}
        onSelect={onSelectBuilding}
      />
      <ArmoryBuilding
        id="armory"
        level={buildings.armory}
        selected={selectedBuilding === 'armory'}
        canUpgrade={canUpgradeBuilding('armory')}
        onSelect={onSelectBuilding}
      />
      <MarketBuilding
        id="market"
        level={buildings.market}
        selected={selectedBuilding === 'market'}
        canUpgrade={canUpgradeBuilding('market')}
        onSelect={onSelectBuilding}
      />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={DEFAULT_CITADEL_TARGET}
        autoRotate={autoRotate}
        autoRotateSpeed={0.5}
        enableDamping
        dampingFactor={0.07}
        minDistance={10}
        maxDistance={28}
        minPolarAngle={0.28}
        maxPolarAngle={Math.PI / 2.28}
      />
    </>
  )
}
