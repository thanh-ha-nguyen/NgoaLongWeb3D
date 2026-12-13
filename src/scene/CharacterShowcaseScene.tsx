import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { ComponentRef } from 'react'
import { Object3D } from 'three'
import type { InstancedMesh, Mesh } from 'three'
import { GRAPHICS_PRESETS } from '../game/settings.ts'
import type { GraphicsQuality } from '../game/settings.ts'
import type { CharacterAnimationClip, CharacterClipVariant } from './characterModels.ts'
import { installStudioEnvironment } from './glbLoader.ts'
import { getLodProfile } from './lod.ts'
import { ShadowReaperModel } from './ShadowReaperModel.tsx'
import type {
  CharacterModelStats,
  CharacterPlaybackState,
  CharacterScrubRequest,
} from './ShadowReaperModel.tsx'

export interface CharacterShowcaseSceneProps {
  glbPath: string | null
  clip: CharacterAnimationClip
  clipVariant: CharacterClipVariant
  loop: boolean
  paused: boolean
  playbackSpeed: number
  playSeq: number
  scrubRequest: CharacterScrubRequest | null
  graphics: GraphicsQuality
  autoRotate: boolean
  resetTrigger: number
  onModelStats?: (stats: CharacterModelStats) => void
  onPlaybackState?: (state: CharacterPlaybackState) => void
}

const DEFAULT_SHOWCASE_CAM: [number, number, number] = [0.46, 1.82, 5.75]
const DEFAULT_SHOWCASE_TARGET: [number, number, number] = [0, 1.42, 0]
const SCRATCH_EMBER = new Object3D()

function VoidEmbers({ count }: { count: number }) {
  const instRef = useRef<InstancedMesh>(null)
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i * 2.39996) % (Math.PI * 2)
        const radius = 0.85 + ((i * 37) % 140) / 100
        return {
          angle,
          radius,
          baseY: 0.25 + ((i * 53) % 210) / 100,
          speed: 0.45 + (i % 5) * 0.14,
          phase: i * 0.7,
          scale: 0.016 + (i % 4) * 0.006,
        }
      }),
    [count],
  )

  useFrame(({ clock }) => {
    const inst = instRef.current
    if (!inst) return
    const t = clock.elapsedTime
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i]
      const theta = s.angle + t * 0.16 * (i % 2 === 0 ? 1 : -1)
      SCRATCH_EMBER.position.set(
        Math.cos(theta) * s.radius,
        s.baseY + Math.sin(t * s.speed + s.phase) * 0.24,
        Math.sin(theta) * s.radius,
      )
      SCRATCH_EMBER.rotation.set(t * 0.8 + s.phase, t * 0.5, 0)
      SCRATCH_EMBER.scale.setScalar(s.scale * (0.75 + Math.sin(t * 2.4 + s.phase) * 0.28))
      SCRATCH_EMBER.updateMatrix()
      inst.setMatrixAt(i, SCRATCH_EMBER.matrix)
    }
    inst.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh key={`void-embers-${count}`} ref={instRef} args={[undefined, undefined, count]}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#d470ff" transparent opacity={0.72} />
    </instancedMesh>
  )
}

export function CharacterShowcaseScene({
  glbPath,
  clip,
  clipVariant,
  loop,
  paused,
  playbackSpeed,
  playSeq,
  scrubRequest,
  graphics,
  autoRotate,
  resetTrigger,
  onModelStats,
  onPlaybackState,
}: CharacterShowcaseSceneProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const runeRingRef = useRef<Mesh>(null)
  const { camera, gl, scene } = useThree()

  const preset = GRAPHICS_PRESETS[graphics]
  const lod = getLodProfile(graphics)

  useEffect(() => {
    return installStudioEnvironment(gl, scene)
  }, [gl, scene])

  useEffect(() => {
    camera.position.set(...DEFAULT_SHOWCASE_CAM)
    if (controlsRef.current) {
      controlsRef.current.target.set(...DEFAULT_SHOWCASE_TARGET)
      controlsRef.current.update()
    }
  }, [camera, resetTrigger])

  useFrame(({ clock }) => {
    if (runeRingRef.current) {
      runeRingRef.current.rotation.z = clock.elapsedTime * 0.28
    }
  })

  return (
    <>
      <color attach="background" args={['#0d0a18']} />
      <fog attach="fog" args={['#0d0a18', 7, 18]} />

      <hemisphereLight args={['#c8b6ff', '#160f26', 0.9]} />
      <directionalLight
        key={`showcase-key-${graphics}`}
        castShadow
        position={[3.2, 5.4, 4.2]}
        intensity={2.4}
        color="#fff0e4"
        shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        shadow-camera-near={0.5}
        shadow-camera-far={16}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
      />
      <pointLight position={[-2.6, 2.3, -2.6]} intensity={16} distance={10} color="#46e6ff" />
      <pointLight position={[2.4, 1.4, 2.2]} intensity={9} distance={9} color="#b85cff" />

      {/* Studio floor plane */}
      <mesh receiveShadow position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[12, Math.max(16, lod.ringSegments)]} />
        <meshStandardMaterial color="#120d22" roughness={0.92} metalness={0.08} />
      </mesh>

      {/* Octagonal Obsidian-Bronze Pedestal */}
      <group position={[0, 0, 0]}>
        <mesh receiveShadow castShadow position={[0, 0.07, 0]}>
          <cylinderGeometry args={[1.18, 1.32, 0.14, 8]} />
          <meshStandardMaterial color="#1d1830" roughness={0.62} metalness={0.35} />
        </mesh>
        {lod.showBuildingTrims && (
          <mesh receiveShadow position={[0, 0.145, 0]}>
            <cylinderGeometry args={[1.04, 1.12, 0.025, 8]} />
            <meshStandardMaterial color="#3c2666" roughness={0.45} metalness={0.45} />
          </mesh>
        )}
        <mesh ref={runeRingRef} position={[0, 0.162, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.88, 0.96, lod.ringSegments]} />
          <meshBasicMaterial color="#b458ff" transparent opacity={0.78} />
        </mesh>
      </group>

      {/* Floating Void Embers */}
      <VoidEmbers count={Math.max(8, Math.round(preset.particleCount * 0.45))} />

      {/* Animated Shadow Reaper GLB */}
      {glbPath ? (
        <ShadowReaperModel
          key={glbPath}
          glbPath={glbPath}
          clip={clip}
          clipVariant={clipVariant}
          loop={loop}
          paused={paused}
          playbackSpeed={playbackSpeed}
          playSeq={playSeq}
          scrubRequest={scrubRequest}
          graphics={graphics}
          position={[0, 0.16, 0]}
          scale={1.12}
          onModelStats={onModelStats}
          onPlaybackState={onPlaybackState}
        />
      ) : null}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        autoRotate={autoRotate}
        autoRotateSpeed={1.6}
        minDistance={1.35}
        maxDistance={6.8}
        minPolarAngle={0.4}
        maxPolarAngle={Math.PI / 2.02}
      />
    </>
  )
}

export default CharacterShowcaseScene
