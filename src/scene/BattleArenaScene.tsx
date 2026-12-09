import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { ComponentRef } from 'react'
import { BackSide, Object3D, Quaternion, Vector3 } from 'three'
import type { Group, InstancedMesh, Mesh } from 'three'
import { getCopy } from '../game/i18n.ts'
import { GRAPHICS_PRESETS } from '../game/settings.ts'
import type { GraphicsQuality, Language } from '../game/settings.ts'
import type { BattleEvent, CombatUnitSnapshot, DamageChannel, GridSlot } from '../game/types.ts'
import type { ActiveCutsceneState } from './skillCutscenes.ts'
import {
  advanceWaterTextureOffset,
  getProceduralTextures,
  getSeasonSkyTexture,
} from './textures.ts'
import { TroopSquad3D } from './TroopSquad3D.tsx'
import type { ActivePopup } from './TroopSquad3D.tsx'

interface BattleArenaSceneProps {
  units: CombatUnitSnapshot[]
  currentEvent: BattleEvent | null
  showPlates?: boolean
  graphics?: GraphicsQuality
  language?: Language
  activeCutscene?: ActiveCutsceneState | null
  impactShakeSeq?: number
  impactIntensity?: number
}

const DEFAULT_BATTLE_CAM: [number, number, number] = [0, 7.8, 11.6]
const DEFAULT_BATTLE_TARGET: [number, number, number] = [0, 0.4, -0.3]
const SCRATCH_SPORE = new Object3D()

function getUnitWorldPos(side: 'player' | 'enemy', slot: GridSlot): [number, number, number] {
  const row = Math.floor(slot / 3)
  const col = slot % 3
  const xDist = 1.9 + col * 1.85
  const x = side === 'player' ? -xDist : xDist
  const z = (row - 1) * 2.1
  return [x, 0, z]
}

function ChannelImpactVfx({
  from,
  to,
  channel,
  isHeal,
}: {
  from: [number, number, number]
  to: [number, number, number]
  channel: DamageChannel
  isHeal: boolean
}) {
  const ringRef = useRef<Mesh>(null)
  const ring2Ref = useRef<Mesh>(null)
  const slashRef = useRef<Mesh>(null)

  const { midpoint, length, quaternion } = useMemo(() => {
    const start = new Vector3(from[0], 0.55, from[2])
    const end = new Vector3(to[0], 0.55, to[2])
    const diff = new Vector3().subVectors(end, start)
    const len = Math.max(0.1, diff.length())
    const mid = new Vector3().addVectors(start, end).multiplyScalar(0.5)
    const quat = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), diff.clone().normalize())
    return { midpoint: mid, length: len, quaternion: quat }
  }, [from, to])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (ringRef.current) {
      const pulse = 0.5 + ((t * 3.8) % 1) * 0.95
      ringRef.current.scale.set(pulse, pulse, 1)
    }
    if (ring2Ref.current) {
      const pulse2 = 0.4 + ((t * 3.8 + 0.5) % 1) * 1.1
      ring2Ref.current.scale.set(pulse2, pulse2, 1)
    }
    if (slashRef.current) {
      slashRef.current.rotation.z = Math.sin(t * 14) * 0.85
    }
  })

  if (isHeal) {
    return (
      <group position={[to[0], 0, to[2]]}>
        <mesh position={[0, 1.35, 0]}>
          <cylinderGeometry args={[0.38, 0.62, 2.7, 14, 1, true]} />
          <meshBasicMaterial color="#5be3a7" transparent opacity={0.48} />
        </mesh>
        <mesh ref={ringRef} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 0.72, 24]} />
          <meshBasicMaterial color="#7ef5be" transparent opacity={0.82} />
        </mesh>
      </group>
    )
  }

  if (channel === 'strategy') {
    return (
      <group position={[to[0], 0, to[2]]}>
        <mesh position={[0, 2.2, 0]}>
          <cylinderGeometry args={[0.28, 0.55, 4.4, 14, 1, true]} />
          <meshBasicMaterial color="#58d8e6" transparent opacity={0.55} />
        </mesh>
        <mesh ref={ringRef} position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.82, 24]} />
          <meshBasicMaterial color="#7cf0fc" transparent opacity={0.85} />
        </mesh>
      </group>
    )
  }

  const beamColor = channel === 'tactic' ? '#eb4c3b' : '#f2be54'

  return (
    <group>
      <mesh position={midpoint} quaternion={quaternion}>
        <cylinderGeometry args={[channel === 'tactic' ? 0.075 : 0.045, 0.045, length, 8]} />
        <meshBasicMaterial color={beamColor} transparent opacity={0.88} />
      </mesh>
      {channel === 'physical' && (
        <mesh ref={slashRef} position={[to[0], 0.7, to[2]]} rotation={[0.4, 0, 0]}>
          <torusGeometry args={[0.72, 0.06, 8, 16, Math.PI * 1.1]} />
          <meshBasicMaterial color="#ffe07d" />
        </mesh>
      )}
      <mesh ref={ringRef} position={[to[0], 0.12, to[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.52, 0.76, 24]} />
        <meshBasicMaterial color={beamColor} transparent opacity={0.82} />
      </mesh>
      {channel === 'tactic' && (
        <mesh ref={ring2Ref} position={[to[0], 0.14, to[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.42, 0.62, 24]} />
          <meshBasicMaterial color="#ff9d52" transparent opacity={0.68} />
        </mesh>
      )}
    </group>
  )
}

function ForestSpores({ count }: { count: number }) {
  const meshRef = useRef<InstancedMesh>(null)
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: ((i * 41) % 160) / 10 - 8,
        y: 0.4 + ((i * 29) % 35) / 10,
        z: ((i * 67) % 100) / 10 - 5,
        phase: i * 0.7,
        scale: 0.035 + (i % 4) * 0.012,
      })),
    [count],
  )

  useFrame(({ clock }) => {
    const inst = meshRef.current
    if (!inst) return
    const t = clock.elapsedTime
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i]
      SCRATCH_SPORE.position.set(
        s.x + Math.sin(t * 0.8 + s.phase) * 0.45,
        s.y + Math.cos(t * 1.1 + s.phase) * 0.3,
        s.z + Math.sin(t * 0.7 + s.phase) * 0.35,
      )
      SCRATCH_SPORE.scale.setScalar(s.scale * (0.8 + Math.sin(t * 3 + s.phase) * 0.25))
      SCRATCH_SPORE.updateMatrix()
      inst.setMatrixAt(i, SCRATCH_SPORE.matrix)
    }
    inst.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh key={`spores-${count}`} ref={meshRef} args={[undefined, undefined, count]}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#d8f29e" transparent opacity={0.68} />
    </instancedMesh>
  )
}

function ForestTree({
  pos,
  scale,
  sway,
}: {
  pos: [number, number, number]
  scale: number
  sway: boolean
}) {
  const canopyRef = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!canopyRef.current || !sway) return
    canopyRef.current.rotation.z = Math.sin(clock.elapsedTime * 1.3 + pos[0]) * 0.05
  })

  return (
    <group position={pos} scale={[scale, scale, scale]}>
      <mesh castShadow position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.14, 0.24, 1.3, 6]} />
        <meshStandardMaterial color="#4e3824" roughness={0.95} />
      </mesh>
      <group ref={canopyRef}>
        <mesh castShadow position={[0, 1.55, 0]}>
          <dodecahedronGeometry args={[0.82, 1]} />
          <meshStandardMaterial color="#2a572c" roughness={0.88} />
        </mesh>
        <mesh castShadow position={[0.4, 1.25, 0.2]}>
          <dodecahedronGeometry args={[0.55, 1]} />
          <meshStandardMaterial color="#366b35" roughness={0.88} />
        </mesh>
      </group>
    </group>
  )
}

export function BattleArenaScene({
  units,
  currentEvent,
  showPlates = true,
  graphics = 'high',
  language = 'vi',
  activeCutscene = null,
  impactShakeSeq = 0,
  impactIntensity = 0,
}: BattleArenaSceneProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  const waterfallRef = useRef<Mesh>(null)
  const cutsceneStartRef = useRef<number | null>(null)
  const shakeRemainingRef = useRef(0)
  const lastShakeSeqRef = useRef(impactShakeSeq)

  const preset = GRAPHICS_PRESETS[graphics]
  const textures = preset.useProceduralTextures ? getProceduralTextures() : null
  const skyTexture = getSeasonSkyTexture('battle')

  const defaultCamVec = useMemo(() => new Vector3(...DEFAULT_BATTLE_CAM), [])
  const defaultTargetVec = useMemo(() => new Vector3(...DEFAULT_BATTLE_TARGET), [])
  const desiredCamVec = useMemo(() => new Vector3(...DEFAULT_BATTLE_CAM), [])
  const desiredTargetVec = useMemo(() => new Vector3(...DEFAULT_BATTLE_TARGET), [])
  const shakeOffsetVec = useMemo(() => new Vector3(), [])

  useEffect(() => {
    camera.position.set(...DEFAULT_BATTLE_CAM)
    if (controlsRef.current) {
      controlsRef.current.target.set(...DEFAULT_BATTLE_TARGET)
      controlsRef.current.update()
    }
  }, [camera])

  useEffect(() => {
    cutsceneStartRef.current = activeCutscene ? -1 : null
  }, [activeCutscene])

  useEffect(() => {
    if (impactShakeSeq > 0 && impactShakeSeq !== lastShakeSeqRef.current) {
      lastShakeSeqRef.current = impactShakeSeq
      shakeRemainingRef.current = 0.36
    }
  }, [impactShakeSeq])

  const unitPositions = useMemo(() => {
    const map = new Map<string, [number, number, number]>()
    for (const u of units) {
      map.set(u.uid, getUnitWorldPos(u.side, u.slot))
    }
    return map
  }, [units])

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    if (waterfallRef.current) {
      const s = 1 + Math.sin(t * 5) * 0.09
      waterfallRef.current.scale.set(s, s, 1)
    }
    if (preset.useProceduralTextures) {
      advanceWaterTextureOffset(delta * 0.45)
    }

    if (controlsRef.current) {
      if (activeCutscene) {
        if (cutsceneStartRef.current === -1) {
          cutsceneStartRef.current = t
        }
        const elapsed = t - (cutsceneStartRef.current ?? t)
        const ap = unitPositions.get(activeCutscene.actor.uid) ?? [0, 0, 0]
        const dir = activeCutscene.actor.side === 'player' ? 1 : -1

        if (activeCutscene.style.cameraMode === 'closeup') {
          desiredCamVec.set(ap[0] + dir * 3.1, 2.3, ap[2] + 3.25)
          desiredTargetVec.set(ap[0], 0.72, ap[2])
        } else if (activeCutscene.style.cameraMode === 'orbit-track') {
          const angle = (dir > 0 ? 0.85 : Math.PI - 0.85) - elapsed * 0.8 * dir
          const radius = 3.85
          desiredCamVec.set(ap[0] + Math.cos(angle) * radius, 2.9, ap[2] + Math.sin(angle) * radius)
          const tp = activeCutscene.primaryTargetUid
            ? unitPositions.get(activeCutscene.primaryTargetUid)
            : undefined
          if (tp) {
            const blend = Math.min(0.45, elapsed * 0.35)
            desiredTargetVec.set(
              ap[0] + (tp[0] - ap[0]) * blend,
              0.68,
              ap[2] + (tp[2] - ap[2]) * blend,
            )
          } else {
            desiredTargetVec.set(ap[0], 0.68, ap[2])
          }
        } else {
          // steady-punch
          desiredCamVec.set(ap[0] * 0.35, 5.2, 8.6)
          desiredTargetVec.set(ap[0] * 0.45, 0.55, ap[2] * 0.45)
        }

        const lerpStep = Math.min(1, delta * 6.5)
        camera.position.lerp(desiredCamVec, lerpStep)
        controlsRef.current.target.lerp(desiredTargetVec, lerpStep)
        controlsRef.current.update()
      } else {
        const lerpStep = Math.min(1, delta * 5.8)
        camera.position.lerp(defaultCamVec, lerpStep)
        controlsRef.current.target.lerp(defaultTargetVec, lerpStep)

        if (shakeRemainingRef.current > 0) {
          shakeRemainingRef.current = Math.max(0, shakeRemainingRef.current - delta)
          const decay = shakeRemainingRef.current / 0.36
          const mag = 0.22 * impactIntensity * preset.cameraShakeScale * decay
          shakeOffsetVec.set(Math.sin(t * 62) * mag, Math.cos(t * 51) * mag * 0.7, 0)
          camera.position.add(shakeOffsetVec)
        }
        controlsRef.current.update()
      }
    }
  })

  const hitSet = useMemo(() => {
    const set = new Set<string>()
    if (currentEvent && !activeCutscene) {
      for (const out of currentEvent.outcomes) {
        if (out.damage > 0) set.add(out.targetUid)
      }
    }
    return set
  }, [currentEvent, activeCutscene])

  const popupsByUid = useMemo(() => {
    const map = new Map<string, ActivePopup>()
    if (!currentEvent || activeCutscene) return map
    const battleCopy = getCopy(language).battle
    if (currentEvent.kind === 'stunned') {
      map.set(currentEvent.actorUid, { text: battleCopy.stunPopup, tone: 'status' })
      return map
    }
    for (const out of currentEvent.outcomes) {
      if (out.heal > 0) {
        map.set(out.targetUid, {
          text: `+${out.heal}${out.moraleDelta > 0 ? ` / +${out.moraleDelta} ${battleCopy.moraleShort}` : ''}`,
          tone: 'heal',
        })
      } else if (out.damage > 0) {
        map.set(out.targetUid, {
          text: `${out.isCrit ? battleCopy.critPrefix : ''}-${out.damage}`,
          tone: out.isCrit ? 'crit' : 'damage',
        })
      }
    }
    return map
  }, [currentEvent, activeCutscene, language])

  const actorPos = currentEvent ? unitPositions.get(currentEvent.actorUid) : undefined

  return (
    <>
      <color attach="background" args={['#1d3124']} />
      <fog attach="fog" args={['#1d3124', 18, 42]} />

      {skyTexture && (
        <mesh>
          <sphereGeometry args={[48, 20, 14]} />
          <meshBasicMaterial map={skyTexture} side={BackSide} depthWrite={false} fog={false} />
        </mesh>
      )}

      <hemisphereLight args={['#c9e4cf', '#283622', 0.98]} />
      <directionalLight
        key={`battle-sun-${graphics}`}
        castShadow
        position={[7, 15, 10]}
        intensity={2.05}
        color="#ffe8c2"
        shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />

      {/* Forest clearing turf */}
      <mesh receiveShadow position={[0, -0.3, 0]}>
        <boxGeometry args={[20, 0.6, 13]} />
        <meshStandardMaterial
          key={textures ? 'tex' : 'flat'}
          color="#385c32"
          map={textures?.meadowNoise}
          roughness={0.96}
        />
      </mesh>

      {/* Central battle path clearing */}
      <mesh receiveShadow position={[0, 0.01, 0]}>
        <boxGeometry args={[14.2, 0.04, 6.8]} />
        <meshStandardMaterial color="#4b683b" roughness={0.94} />
      </mesh>

      {/* Center-back misty cliff and waterfall (faithful to 2D battle screen) */}
      <group position={[0, 0, -5.2]}>
        <mesh castShadow receiveShadow position={[-2.2, 1.8, -0.5]}>
          <dodecahedronGeometry args={[2.4, 1]} />
          <meshStandardMaterial color="#4c544f" roughness={0.95} />
        </mesh>
        <mesh castShadow receiveShadow position={[2.3, 1.9, -0.5]}>
          <dodecahedronGeometry args={[2.5, 1]} />
          <meshStandardMaterial color="#47504b" roughness={0.95} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 2.3, -1.0]}>
          <boxGeometry args={[4.0, 4.6, 1.6]} />
          <meshStandardMaterial
            key={textures ? 'tex' : 'flat'}
            color="#4a554e"
            map={textures?.stoneMasonry}
            roughness={0.95}
          />
        </mesh>
        {/* Waterfall stream */}
        <mesh position={[0, 1.8, 0.05]}>
          <boxGeometry args={[1.35, 3.6, 0.25]} />
          <meshStandardMaterial
            key={textures ? 'tex' : 'flat'}
            color="#4eb9c9"
            map={textures?.waterRipple}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[-0.3, 1.8, 0.16]}>
          <boxGeometry args={[0.2, 3.5, 0.1]} />
          <meshStandardMaterial color="#dff7fa" roughness={0.5} />
        </mesh>
        <mesh position={[0.32, 1.8, 0.16]}>
          <boxGeometry args={[0.16, 3.5, 0.1]} />
          <meshStandardMaterial color="#dff7fa" roughness={0.5} />
        </mesh>
        {/* Pond at waterfall base */}
        <mesh position={[0, 0.04, 0.95]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.65, 20]} />
          <meshStandardMaterial
            key={textures ? 'tex' : 'flat'}
            color="#2f8ea0"
            map={textures?.waterRipple}
            roughness={0.25}
          />
        </mesh>
        <mesh ref={waterfallRef} position={[0, 0.06, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.85, 16]} />
          <meshStandardMaterial color="#dff7fa" transparent opacity={0.82} />
        </mesh>
      </group>

      {/* Sunlit forest spores */}
      <ForestSpores count={Math.max(10, Math.round(preset.particleCount * 0.55))} />

      {/* Framing forest trees & mossy boulders */}
      <ForestTree pos={[-7.6, 0, -4.2]} scale={1.35} sway={preset.swayFoliage} />
      <ForestTree pos={[-8.2, 0, 1.6]} scale={1.15} sway={preset.swayFoliage} />
      <ForestTree pos={[7.6, 0, -4.2]} scale={1.35} sway={preset.swayFoliage} />
      <ForestTree pos={[8.2, 0, 1.6]} scale={1.15} sway={preset.swayFoliage} />
      <ForestTree pos={[-4.5, 0, -4.9]} scale={1.05} sway={preset.swayFoliage} />
      <ForestTree pos={[4.5, 0, -4.9]} scale={1.05} sway={preset.swayFoliage} />

      {[
        [-6.9, 0.35, -2.5, 0.7],
        [6.9, 0.35, -2.5, 0.7],
        [-7.2, 0.25, 3.3, 0.55],
        [7.2, 0.25, 3.3, 0.55],
      ].map(([rx, ry, rz, size], i) => (
        <mesh key={i} castShadow position={[rx, ry, rz]}>
          <dodecahedronGeometry args={[size, 0]} />
          <meshStandardMaterial color="#5c635c" roughness={0.92} />
        </mesh>
      ))}

      {/* Empty 3x3 slot outlines for visual grid clarity */}
      {(['player', 'enemy'] as const).map((side) =>
        ([0, 1, 2, 3, 4, 5, 6, 7, 8] as GridSlot[]).map((slot) => {
          const [ux, , uz] = getUnitWorldPos(side, slot)
          return (
            <mesh key={`${side}-${slot}`} receiveShadow position={[ux, 0.025, uz]}>
              <boxGeometry args={[1.48, 0.03, 1.48]} />
              <meshStandardMaterial color="#2c4427" roughness={0.95} />
            </mesh>
          )
        }),
      )}

      {/* Deployed Troop Squads */}
      {units.map((unit) => (
        <TroopSquad3D
          key={unit.uid}
          unit={unit}
          position={unitPositions.get(unit.uid) ?? [0, 0, 0]}
          isActor={currentEvent?.actorUid === unit.uid}
          isSkillCasting={currentEvent?.kind === 'skill' && currentEvent.actorUid === unit.uid}
          isHit={hitSet.has(unit.uid)}
          showPlate={showPlates && !activeCutscene}
          popup={popupsByUid.get(unit.uid)}
          language={language}
        />
      ))}

      {/* Channel-Specific Impact VFX (rendered once impact lands after cut-scene) */}
      {currentEvent &&
        !activeCutscene &&
        actorPos &&
        currentEvent.kind !== 'stunned' &&
        currentEvent.outcomes.map((out) => {
          const targetPos = unitPositions.get(out.targetUid)
          if (!targetPos || out.targetUid === currentEvent.actorUid) return null
          return (
            <ChannelImpactVfx
              key={out.targetUid}
              from={actorPos}
              to={targetPos}
              channel={currentEvent.channel}
              isHeal={out.heal > 0}
            />
          )
        })}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={DEFAULT_BATTLE_TARGET}
        enablePan={false}
        enabled={!activeCutscene}
        minDistance={8.5}
        maxDistance={17}
        minPolarAngle={0.45}
        maxPolarAngle={Math.PI / 2.4}
        minAzimuthAngle={-0.45}
        maxAzimuthAngle={0.45}
      />
    </>
  )
}
