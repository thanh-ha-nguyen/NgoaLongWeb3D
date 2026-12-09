import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { ComponentRef } from 'react'
import { Quaternion, Vector3 } from 'three'
import type { Mesh } from 'three'
import type { BattleEvent, CombatUnitSnapshot, GridSlot } from '../game/types.ts'
import { TroopSquad3D } from './TroopSquad3D.tsx'
import type { ActivePopup } from './TroopSquad3D.tsx'

interface BattleArenaSceneProps {
  units: CombatUnitSnapshot[]
  currentEvent: BattleEvent | null
  showPlates?: boolean
}

const DEFAULT_BATTLE_CAM: [number, number, number] = [0, 7.8, 11.6]
const DEFAULT_BATTLE_TARGET: [number, number, number] = [0, 0.4, -0.3]

function getUnitWorldPos(side: 'player' | 'enemy', slot: GridSlot): [number, number, number] {
  const row = Math.floor(slot / 3)
  const col = slot % 3
  const xDist = 1.9 + col * 1.85
  const x = side === 'player' ? -xDist : xDist
  const z = (row - 1) * 2.1
  return [x, 0, z]
}

function BattleVfxBeam({
  from,
  to,
  color,
}: {
  from: [number, number, number]
  to: [number, number, number]
  color: string
}) {
  const ringRef = useRef<Mesh>(null)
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
    if (ringRef.current) {
      const pulse = 0.5 + ((clock.elapsedTime * 3.5) % 1) * 0.9
      ringRef.current.scale.set(pulse, pulse, 1)
    }
  })

  return (
    <group>
      <mesh position={midpoint} quaternion={quaternion}>
        <cylinderGeometry args={[0.045, 0.045, length, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} />
      </mesh>
      <mesh ref={ringRef} position={[to[0], 0.12, to[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.52, 0.72, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.78} />
      </mesh>
    </group>
  )
}

function ForestTree({ pos, scale }: { pos: [number, number, number]; scale: number }) {
  return (
    <group position={pos} scale={[scale, scale, scale]}>
      <mesh castShadow position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.14, 0.24, 1.3, 6]} />
        <meshStandardMaterial color="#4e3824" roughness={0.95} />
      </mesh>
      <mesh castShadow position={[0, 1.55, 0]}>
        <dodecahedronGeometry args={[0.82, 1]} />
        <meshStandardMaterial color="#2a572c" roughness={0.88} />
      </mesh>
      <mesh castShadow position={[0.4, 1.25, 0.2]}>
        <dodecahedronGeometry args={[0.55, 1]} />
        <meshStandardMaterial color="#366b35" roughness={0.88} />
      </mesh>
    </group>
  )
}

export function BattleArenaScene({
  units,
  currentEvent,
  showPlates = true,
}: BattleArenaSceneProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { camera } = useThree()
  const waterfallRef = useRef<Mesh>(null)

  useEffect(() => {
    camera.position.set(...DEFAULT_BATTLE_CAM)
    if (controlsRef.current) {
      controlsRef.current.target.set(...DEFAULT_BATTLE_TARGET)
      controlsRef.current.update()
    }
  }, [camera])

  useFrame(({ clock }) => {
    if (waterfallRef.current) {
      const s = 1 + Math.sin(clock.elapsedTime * 5) * 0.09
      waterfallRef.current.scale.set(s, 1, s)
    }
  })

  const unitPositions = useMemo(() => {
    const map = new Map<string, [number, number, number]>()
    for (const u of units) {
      map.set(u.uid, getUnitWorldPos(u.side, u.slot))
    }
    return map
  }, [units])

  const hitSet = useMemo(() => {
    const set = new Set<string>()
    if (currentEvent) {
      for (const out of currentEvent.outcomes) {
        if (out.damage > 0) set.add(out.targetUid)
      }
    }
    return set
  }, [currentEvent])

  const popupsByUid = useMemo(() => {
    const map = new Map<string, ActivePopup>()
    if (!currentEvent) return map
    if (currentEvent.kind === 'stunned') {
      map.set(currentEvent.actorUid, { text: 'CHOÁNG!', tone: 'status' })
      return map
    }
    for (const out of currentEvent.outcomes) {
      if (out.heal > 0) {
        map.set(out.targetUid, {
          text: `+${out.heal}${out.moraleDelta > 0 ? ` / +${out.moraleDelta} SK` : ''}`,
          tone: 'heal',
        })
      } else if (out.damage > 0) {
        map.set(out.targetUid, {
          text: `${out.isCrit ? 'BẠO ' : ''}-${out.damage}`,
          tone: out.isCrit ? 'crit' : 'damage',
        })
      }
    }
    return map
  }, [currentEvent])

  const vfxColor =
    currentEvent?.channel === 'strategy'
      ? '#4bd49c'
      : currentEvent?.channel === 'tactic'
        ? '#e8523f'
        : '#f2be54'

  const actorPos = currentEvent ? unitPositions.get(currentEvent.actorUid) : undefined

  return (
    <>
      <color attach="background" args={['#1d3124']} />
      <fog attach="fog" args={['#1d3124', 18, 38]} />

      <hemisphereLight args={['#c9e4cf', '#283622', 0.95]} />
      <directionalLight
        castShadow
        position={[7, 15, 10]}
        intensity={2.0}
        color="#ffe8c2"
        shadow-mapSize={[2048, 2048]}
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
        <meshStandardMaterial color="#385c32" roughness={0.96} />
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
          <meshStandardMaterial color="#4a554e" roughness={0.95} />
        </mesh>
        {/* Waterfall stream */}
        <mesh position={[0, 1.8, 0.05]}>
          <boxGeometry args={[1.35, 3.6, 0.25]} />
          <meshStandardMaterial color="#4eb9c9" roughness={0.25} />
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
          <meshStandardMaterial color="#2f8ea0" roughness={0.25} />
        </mesh>
        <mesh ref={waterfallRef} position={[0, 0.06, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.85, 16]} />
          <meshStandardMaterial color="#dff7fa" transparent opacity={0.82} />
        </mesh>
      </group>

      {/* Framing forest trees & mossy boulders */}
      <ForestTree pos={[-7.6, 0, -4.2]} scale={1.35} />
      <ForestTree pos={[-8.2, 0, 1.6]} scale={1.15} />
      <ForestTree pos={[7.6, 0, -4.2]} scale={1.35} />
      <ForestTree pos={[8.2, 0, 1.6]} scale={1.15} />
      <ForestTree pos={[-4.5, 0, -4.9]} scale={1.05} />
      <ForestTree pos={[4.5, 0, -4.9]} scale={1.05} />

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
          showPlate={showPlates}
          popup={popupsByUid.get(unit.uid)}
        />
      ))}

      {/* Active Turn Attack Beams */}
      {currentEvent &&
        actorPos &&
        currentEvent.kind !== 'stunned' &&
        currentEvent.outcomes.map((out) => {
          const targetPos = unitPositions.get(out.targetUid)
          if (!targetPos || out.targetUid === currentEvent.actorUid) return null
          return (
            <BattleVfxBeam
              key={out.targetUid}
              from={actorPos}
              to={targetPos}
              color={out.heal > 0 ? '#5be3a7' : vfxColor}
            />
          )
        })}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        target={DEFAULT_BATTLE_TARGET}
        enablePan={false}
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
