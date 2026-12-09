import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Object3D } from 'three'
import type { Group, InstancedMesh, Mesh } from 'three'
import { GRAPHICS_PRESETS } from '../game/settings.ts'
import type { GraphicsQuality } from '../game/settings.ts'
import type { BuildingId, Season } from '../game/types.ts'
import { BUILDING_POSITIONS } from './citadelLayout.ts'

export interface UpgradePulse {
  buildingId: BuildingId
  seq: number
}

interface CitadelAmbienceProps {
  season: Season
  graphics: GraphicsQuality
  upgradePulse: UpgradePulse | null
}

const SCRATCH_OBJ = new Object3D()

function SeasonalParticles({ season, count }: { season: Season; count: number }) {
  const meshRef = useRef<InstancedMesh>(null)

  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: ((i * 37) % 170) / 10 - 8.5,
        y: 1.5 + ((i * 53) % 70) / 10,
        z: ((i * 71) % 170) / 10 - 8.5,
        speed: 0.45 + ((i * 19) % 10) * 0.08,
        drift: ((i * 23) % 100) / 100,
        phase: i * 0.85,
        scale: 0.06 + ((i * 13) % 5) * 0.015,
      })),
    [count],
  )

  useFrame(({ clock }) => {
    const inst = meshRef.current
    if (!inst) return
    const t = clock.elapsedTime

    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i]
      if (season === 'summer') {
        // Gentle rising & bobbing fireflies
        const y = 0.8 + ((s.y + Math.sin(t * 1.4 + s.phase) * 0.55) % 4.5)
        const x = s.x + Math.cos(t * 0.9 + s.phase) * 0.45
        const z = s.z + Math.sin(t * 0.8 + s.phase) * 0.45
        SCRATCH_OBJ.position.set(x, y, z)
        const pulse = s.scale * (0.85 + Math.sin(t * 5 + s.phase) * 0.35)
        SCRATCH_OBJ.scale.setScalar(pulse)
        SCRATCH_OBJ.rotation.set(0, 0, 0)
      } else {
        // Drifting petals / leaves / snowflakes
        const span = 8.2
        const y = 8.4 - (((s.y + t * s.speed) % span) + 0.2)
        const sway = Math.sin(t * 1.3 + s.phase) * 0.65
        const x = s.x + sway + (season === 'autumn' ? Math.cos(t + s.phase) * 0.4 : 0)
        const z = s.z + Math.cos(t * 1.1 + s.phase) * 0.45
        SCRATCH_OBJ.position.set(x, y, z)
        SCRATCH_OBJ.rotation.set(t * 1.4 + s.phase, t * 1.1, s.drift * Math.PI)
        SCRATCH_OBJ.scale.set(s.scale * 1.25, s.scale * (season === 'winter' ? 1.1 : 0.45), s.scale)
      }
      SCRATCH_OBJ.updateMatrix()
      inst.setMatrixAt(i, SCRATCH_OBJ.matrix)
    }
    inst.instanceMatrix.needsUpdate = true
  })

  const color =
    season === 'spring'
      ? '#f7adc9'
      : season === 'summer'
        ? '#c7f578'
        : season === 'autumn'
          ? '#df6f2d'
          : '#f4f9ff'

  return (
    <instancedMesh key={`particles-${count}`} ref={meshRef} args={[undefined, undefined, count]}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={color} transparent opacity={season === 'summer' ? 0.9 : 0.82} />
    </instancedMesh>
  )
}

function DriftingClouds() {
  const cloudsRef = useRef<Group>(null)
  const cloudConfigs = useMemo(
    () => [
      { baseX: -12, y: 6.8, z: -10.5, speed: 0.36, scale: 1.2 },
      { baseX: -4, y: 7.4, z: -12.0, speed: 0.28, scale: 1.45 },
      { baseX: 5, y: 6.5, z: -9.8, speed: 0.32, scale: 1.15 },
      { baseX: 11, y: 7.2, z: -11.5, speed: 0.25, scale: 1.35 },
      { baseX: -8, y: 8.6, z: -13.2, speed: 0.3, scale: 1.1 },
    ],
    [],
  )

  useFrame(({ clock }) => {
    const group = cloudsRef.current
    if (!group) return
    const t = clock.elapsedTime
    group.children.forEach((child, idx) => {
      const cfg = cloudConfigs[idx]
      if (!cfg) return
      const wrapped = ((cfg.baseX + t * cfg.speed + 16) % 32) - 16
      child.position.x = wrapped
    })
  })

  return (
    <group ref={cloudsRef}>
      {cloudConfigs.map((cfg, i) => (
        <group
          key={i}
          position={[cfg.baseX, cfg.y, cfg.z]}
          scale={[cfg.scale, cfg.scale, cfg.scale]}
        >
          <mesh position={[0, 0, 0]}>
            <dodecahedronGeometry args={[0.9, 1]} />
            <meshStandardMaterial color="#f6f9fc" roughness={0.95} transparent opacity={0.86} />
          </mesh>
          <mesh position={[-0.78, -0.14, 0.1]}>
            <dodecahedronGeometry args={[0.62, 1]} />
            <meshStandardMaterial color="#eff4f8" roughness={0.95} transparent opacity={0.84} />
          </mesh>
          <mesh position={[0.82, -0.16, -0.05]}>
            <dodecahedronGeometry args={[0.68, 1]} />
            <meshStandardMaterial color="#eff4f8" roughness={0.95} transparent opacity={0.84} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function ImperialLanterns() {
  const lanternsRef = useRef<Group>(null)
  const positions: Array<[number, number, number]> = [
    [-3.1, 1.92, -2.15],
    [-0.2, 1.92, -2.15],
    [2.6, 1.92, -2.15],
    [5.8, 1.92, -2.15],
    [-6.9, 1.1, 0.25],
    [-6.9, 1.1, 2.15],
  ]

  useFrame(({ clock }) => {
    const g = lanternsRef.current
    if (!g) return
    const t = clock.elapsedTime
    g.children.forEach((child, idx) => {
      const pulse = 1 + Math.sin(t * 4.5 + idx * 1.3) * 0.08
      child.scale.setScalar(pulse)
    })
  })

  return (
    <group ref={lanternsRef}>
      {positions.map((pos, idx) => (
        <group key={idx} position={pos}>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[0.02, 0.025, 0.36, 6]} />
            <meshStandardMaterial color="#4a311e" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.38, 0]}>
            <sphereGeometry args={[0.11, 10, 10]} />
            <meshStandardMaterial
              color="#df3e2c"
              emissive="#ff7a29"
              emissiveIntensity={0.85}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function ChimneySmoke() {
  const groupRef = useRef<Group>(null)
  const puffs = useMemo(
    () => [
      { x: -5.35, z: -5.95, offset: 0 },
      { x: -5.35, z: -5.95, offset: 0.33 },
      { x: -5.35, z: -5.95, offset: 0.66 },
      { x: -4.48, z: -5.95, offset: 0.18 },
      { x: -4.48, z: -5.95, offset: 0.52 },
      { x: -4.48, z: -5.95, offset: 0.84 },
    ],
    [],
  )

  useFrame(({ clock }) => {
    const g = groupRef.current
    if (!g) return
    const t = clock.elapsedTime
    g.children.forEach((child, idx) => {
      const p = puffs[idx]
      if (!p) return
      const cycle = (t * 0.32 + p.offset) % 1
      child.position.set(
        p.x + Math.sin(cycle * 5 + idx) * 0.14,
        3.55 + cycle * 2.1,
        p.z - cycle * 0.35,
      )
      const s = 0.14 + cycle * 0.28
      child.scale.setScalar(s)
    })
  })

  return (
    <group ref={groupRef}>
      {puffs.map((_, idx) => (
        <mesh key={idx}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#dde3e8" transparent opacity={0.42} roughness={0.95} />
        </mesh>
      ))}
    </group>
  )
}

function PatrollingGuards() {
  const guardsRef = useRef<Group>(null)
  const routes = useMemo(
    () => [
      { x0: -6.4, z0: 1.2, x1: -1.8, z1: 1.2, y: 0.24, speed: 0.38, phase: 0 },
      { x0: 0.2, z0: 2.7, x1: 2.9, z1: 2.7, y: 0.24, speed: 0.34, phase: 1.6 },
      { x0: -1.6, z0: -2.4, x1: 3.1, z1: -2.4, y: 1.6, speed: 0.3, phase: 0.8 },
      { x0: 2.9, z0: 0.2, x1: 6.2, z1: 0.2, y: 0.9, speed: 0.32, phase: 2.5 },
    ],
    [],
  )

  useFrame(({ clock }) => {
    const g = guardsRef.current
    if (!g) return
    const t = clock.elapsedTime
    g.children.forEach((child, idx) => {
      const r = routes[idx]
      if (!r) return
      const ping = (Math.sin(t * r.speed + r.phase) + 1) * 0.5
      const dir = Math.cos(t * r.speed + r.phase) >= 0 ? 1 : -1
      const x = r.x0 + (r.x1 - r.x0) * ping
      const z = r.z0 + (r.z1 - r.z0) * ping
      const bob = Math.abs(Math.sin(t * 7 + r.phase)) * 0.04
      child.position.set(x, r.y + bob, z)
      child.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2
    })
  })

  return (
    <group ref={guardsRef}>
      {routes.map((r, idx) => (
        <group key={idx} position={[r.x0, r.y, r.z0]}>
          <mesh castShadow position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 0.24, 6]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#a82e24' : '#2a5f9e'} roughness={0.75} />
          </mesh>
          <mesh castShadow position={[0, 0.33, 0]}>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshStandardMaterial color="#ebd0b3" roughness={0.75} />
          </mesh>
          <mesh castShadow position={[0, 0.38, 0]}>
            <coneGeometry args={[0.07, 0.08, 6]} />
            <meshStandardMaterial color="#758290" metalness={0.4} roughness={0.45} />
          </mesh>
          <mesh position={[0.08, 0.26, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.42, 4]} />
            <meshStandardMaterial color="#5c3e24" roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function UpgradeBurstEffect({ pulse }: { pulse: UpgradePulse }) {
  const ringRef = useRef<Mesh>(null)
  const sparksRef = useRef<InstancedMesh>(null)
  const startTimeRef = useRef<number | null>(null)
  const targetPos = BUILDING_POSITIONS[pulse.buildingId]

  const sparkDirs = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2
        const speed = 1.4 + (i % 3) * 0.45
        return {
          vx: Math.cos(angle) * speed,
          vy: 2.2 + (i % 4) * 0.55,
          vz: Math.sin(angle) * speed,
        }
      }),
    [],
  )

  useEffect(() => {
    startTimeRef.current = null
  }, [pulse.seq])

  useFrame(({ clock }) => {
    if (startTimeRef.current === null) {
      startTimeRef.current = clock.elapsedTime
    }
    const elapsed = clock.elapsedTime - startTimeRef.current
    const progress = Math.min(1, elapsed / 1.15)
    const active = elapsed < 1.15

    if (ringRef.current) {
      ringRef.current.visible = active
      const s = 0.7 + progress * 3.2
      ringRef.current.scale.set(s, s, 1)
    }

    if (sparksRef.current) {
      sparksRef.current.visible = active
      if (active) {
        for (let i = 0; i < sparkDirs.length; i++) {
          const d = sparkDirs[i]
          const y = d.vy * elapsed - 1.6 * elapsed * elapsed
          SCRATCH_OBJ.position.set(d.vx * elapsed, Math.max(0.1, y), d.vz * elapsed)
          SCRATCH_OBJ.scale.setScalar(0.12 * (1 - progress * 0.7))
          SCRATCH_OBJ.updateMatrix()
          sparksRef.current.setMatrixAt(i, SCRATCH_OBJ.matrix)
        }
        sparksRef.current.instanceMatrix.needsUpdate = true
      }
    }
  })

  return (
    <group key={pulse.seq} position={[targetPos[0], targetPos[1] + 0.25, targetPos[2]]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 1.0, 32]} />
        <meshBasicMaterial color="#f5d16e" transparent opacity={0.82} />
      </mesh>
      <instancedMesh ref={sparksRef} args={[undefined, undefined, 18]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#7ef0a6" />
      </instancedMesh>
    </group>
  )
}

export function CitadelAmbience({ season, graphics, upgradePulse }: CitadelAmbienceProps) {
  const preset = GRAPHICS_PRESETS[graphics]

  return (
    <>
      <SeasonalParticles season={season} count={preset.particleCount} />
      {preset.showClouds && <DriftingClouds />}
      {preset.showLanternGlow && <ImperialLanterns />}
      {preset.showChimneySmoke && <ChimneySmoke />}
      {preset.showPatrolGuards && <PatrollingGuards />}
      {upgradePulse && <UpgradeBurstEffect pulse={upgradePulse} />}
    </>
  )
}
