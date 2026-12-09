import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { ComponentRef } from 'react'
import type { Mesh } from 'three'
import type { StructureId } from './structures'

interface CitadelSceneProps {
  selectedId: StructureId
  onSelect: (id: StructureId) => void
  autoRotate: boolean
  resetTrigger: number
}

const DEFAULT_CAMERA_POSITION: [number, number, number] = [11.5, 9.5, 11.5]
const DEFAULT_TARGET: [number, number, number] = [0, 1.1, 0]

function SwayingBanner({ position }: { position: [number, number, number] }) {
  const clothRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    if (clothRef.current) {
      clothRef.current.rotation.y = Math.sin(clock.elapsedTime * 2.2 + position[0]) * 0.18
    }
  })

  return (
    <group position={position}>
      <mesh castShadow position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 2.1, 8]} />
        <meshStandardMaterial color="#5c4028" roughness={0.85} />
      </mesh>
      <mesh ref={clothRef} castShadow position={[0.32, 1.72, 0]}>
        <boxGeometry args={[0.62, 0.42, 0.04]} />
        <meshStandardMaterial color="#a83228" roughness={0.75} />
      </mesh>
      <mesh position={[0, 2.16, 0]}>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial color="#d8b16a" metalness={0.65} roughness={0.3} />
      </mesh>
    </group>
  )
}

function Watchtower({
  position,
  selected,
  onSelect,
}: {
  position: [number, number, number]
  selected: boolean
  onSelect: () => void
}) {
  return (
    <group
      position={position}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
    >
      <mesh castShadow receiveShadow position={[0, 1.15, 0]}>
        <boxGeometry args={[1.35, 2.3, 1.35]} />
        <meshStandardMaterial color={selected ? '#9c8a72' : '#7b7164'} roughness={0.88} />
      </mesh>
      <mesh castShadow position={[0, 2.48, 0]}>
        <boxGeometry args={[1.6, 0.35, 1.6]} />
        <meshStandardMaterial color="#8f3026" roughness={0.7} />
      </mesh>
      <mesh castShadow position={[0, 3.05, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.35, 0.9, 4]} />
        <meshStandardMaterial color={selected ? '#3d4d59' : '#2d3740'} roughness={0.65} />
      </mesh>
    </group>
  )
}

export function CitadelScene({
  selectedId,
  onSelect,
  autoRotate,
  resetTrigger,
}: CitadelSceneProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()

  useEffect(() => {
    if (resetTrigger === 0) return
    camera.position.set(...DEFAULT_CAMERA_POSITION)
    if (controlsRef.current) {
      controlsRef.current.target.set(...DEFAULT_TARGET)
      controlsRef.current.update()
    }
  }, [camera, resetTrigger])

  const cornerPositions: [number, number, number][] = [
    [-4.6, 0, -4.6],
    [4.6, 0, -4.6],
    [-4.6, 0, 4.6],
    [4.6, 0, 4.6],
  ]

  return (
    <>
      <color attach="background" args={['#1c1916']} />
      <fog attach="fog" args={['#1c1916', 20, 42]} />

      <hemisphereLight args={['#f5dfb8', '#332b24', 0.9]} />
      <directionalLight
        castShadow
        position={[12, 18, 10]}
        intensity={2.1}
        color="#ffe5be"
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={45}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-10, 8, -8]} intensity={0.45} color="#8ba8c4" />

      {/* Outer terrain base */}
      <mesh receiveShadow position={[0, -0.35, 0]}>
        <boxGeometry args={[13.6, 0.7, 13.6]} />
        <meshStandardMaterial color="#4e583b" roughness={0.95} />
      </mesh>

      {/* Stone courtyard */}
      <mesh receiveShadow position={[0, 0.04, 0]}>
        <boxGeometry args={[9.4, 0.16, 9.4]} />
        <meshStandardMaterial color="#9e927c" roughness={0.92} />
      </mesh>

      {/* Central pathway */}
      <mesh receiveShadow position={[0, 0.13, 2.2]}>
        <boxGeometry args={[1.5, 0.04, 4.8]} />
        <meshStandardMaterial color="#b8aa90" roughness={0.88} />
      </mesh>

      {/* Perimeter rampart walls */}
      <mesh castShadow receiveShadow position={[0, 0.75, -4.6]}>
        <boxGeometry args={[8.2, 1.5, 0.6]} />
        <meshStandardMaterial color="#756b5e" roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[-4.6, 0.75, 0]}>
        <boxGeometry args={[0.6, 1.5, 8.2]} />
        <meshStandardMaterial color="#756b5e" roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[4.6, 0.75, 0]}>
        <boxGeometry args={[0.6, 1.5, 8.2]} />
        <meshStandardMaterial color="#756b5e" roughness={0.9} />
      </mesh>
      {/* South walls flanking the main gate */}
      <mesh castShadow receiveShadow position={[-2.6, 0.75, 4.6]}>
        <boxGeometry args={[3.2, 1.5, 0.6]} />
        <meshStandardMaterial color="#756b5e" roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[2.6, 0.75, 4.6]}>
        <boxGeometry args={[3.2, 1.5, 0.6]} />
        <meshStandardMaterial color="#756b5e" roughness={0.9} />
      </mesh>

      {/* Main Keep (Chinh Dien) */}
      <group
        position={[0, 0.12, -1.1]}
        onClick={(event) => {
          event.stopPropagation()
          onSelect('main-hall')
        }}
      >
        <mesh castShadow receiveShadow position={[0, 0.28, 0]}>
          <boxGeometry args={[4.2, 0.56, 3.2]} />
          <meshStandardMaterial color="#aba08e" roughness={0.85} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 1.35, 0]}>
          <boxGeometry args={[3.3, 1.6, 2.3]} />
          <meshStandardMaterial
            color={selectedId === 'main-hall' ? '#b83c30' : '#942e24'}
            roughness={0.72}
          />
        </mesh>
        <mesh castShadow position={[0, 2.42, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[2.9, 0.95, 4]} />
          <meshStandardMaterial
            color={selectedId === 'main-hall' ? '#3d4e5c' : '#2a343d'}
            roughness={0.6}
          />
        </mesh>
        <mesh castShadow position={[0, 3.12, 0]}>
          <boxGeometry args={[1.9, 0.75, 1.35]} />
          <meshStandardMaterial color="#942e24" roughness={0.72} />
        </mesh>
        <mesh castShadow position={[0, 3.88, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[1.85, 0.85, 4]} />
          <meshStandardMaterial
            color={selectedId === 'main-hall' ? '#3d4e5c' : '#2a343d'}
            roughness={0.6}
          />
        </mesh>
        <mesh castShadow position={[0, 4.42, 0]}>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshStandardMaterial color="#e0ba72" metalness={0.75} roughness={0.25} />
        </mesh>
      </group>

      {/* Barracks (West Wing) */}
      <group
        position={[-2.65, 0.12, 1.65]}
        onClick={(event) => {
          event.stopPropagation()
          onSelect('barracks')
        }}
      >
        <mesh castShadow receiveShadow position={[0, 0.65, 0]}>
          <boxGeometry args={[2.1, 1.3, 1.6]} />
          <meshStandardMaterial
            color={selectedId === 'barracks' ? '#8f5d38' : '#734b2d'}
            roughness={0.82}
          />
        </mesh>
        <mesh castShadow position={[0, 1.6, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[1.75, 0.72, 4]} />
          <meshStandardMaterial
            color={selectedId === 'barracks' ? '#495866' : '#323d47'}
            roughness={0.68}
          />
        </mesh>
      </group>

      {/* Granary (East Wing) */}
      <group
        position={[2.65, 0.12, 1.65]}
        onClick={(event) => {
          event.stopPropagation()
          onSelect('granary')
        }}
      >
        <mesh castShadow receiveShadow position={[0, 0.72, 0]}>
          <cylinderGeometry args={[0.92, 1.0, 1.44, 16]} />
          <meshStandardMaterial
            color={selectedId === 'granary' ? '#d4b886' : '#b89f72'}
            roughness={0.86}
          />
        </mesh>
        <mesh castShadow position={[0, 1.75, 0]}>
          <coneGeometry args={[1.25, 0.78, 16]} />
          <meshStandardMaterial
            color={selectedId === 'granary' ? '#9e5c2c' : '#7d4923'}
            roughness={0.75}
          />
        </mesh>
      </group>

      {/* Corner Watchtowers */}
      {cornerPositions.map((pos, index) => (
        <Watchtower
          key={index}
          position={pos}
          selected={selectedId === 'watchtower'}
          onSelect={() => onSelect('watchtower')}
        />
      ))}

      {/* Gate Banners */}
      <SwayingBanner position={[-1.15, 0.12, 4.95]} />
      <SwayingBanner position={[1.15, 0.12, 4.95]} />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={DEFAULT_TARGET}
        autoRotate={autoRotate}
        autoRotateSpeed={0.65}
        enableDamping
        dampingFactor={0.07}
        minDistance={7}
        maxDistance={24}
        minPolarAngle={0.25}
        maxPolarAngle={Math.PI / 2.25}
      />
    </>
  )
}
