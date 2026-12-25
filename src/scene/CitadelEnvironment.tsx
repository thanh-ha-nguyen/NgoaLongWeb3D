import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, Object3D } from 'three'
import type { Group, InstancedMesh, Mesh } from 'three'
import { GRAPHICS_PRESETS } from '../game/settings.ts'
import type { GraphicsQuality } from '../game/settings.ts'
import type { Season } from '../game/types.ts'
import { CITADEL_AXIS_ROTATION_Y, SEASON_PALETTES } from './citadelLayout.ts'
import { resolveBuildingTextures } from './textures.ts'

interface CitadelEnvironmentProps {
  season: Season
  graphics: GraphicsQuality
  showProceduralCliffs?: boolean
  showProceduralWillows?: boolean
}

const SCRATCH_OBJ = new Object3D()
const SCRATCH_COLOR = new Color()

function createDeterministicRng(initialSeed: number) {
  let state = initialSeed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function WeepingWillow({
  position,
  scale,
  foliageColor,
  sway,
  cylinderSegments,
}: {
  position: [number, number, number]
  scale: number
  foliageColor: string
  sway: boolean
  cylinderSegments: number
}) {
  const crownRef = useRef<Group>(null)
  const trunkSegments = Math.max(4, Math.floor(cylinderSegments * 0.67))

  useFrame(({ clock }) => {
    if (!crownRef.current || !sway) return
    const t = clock.elapsedTime
    crownRef.current.rotation.z = Math.sin(t * 1.15 + position[0] + position[2]) * 0.045
    crownRef.current.rotation.x = Math.cos(t * 0.95 + position[2]) * 0.03
  })

  return (
    <group position={position} scale={[scale, scale, scale]}>
      <mesh castShadow position={[0, 0.55, 0]} rotation={[0.04, 0, -0.06]}>
        <cylinderGeometry args={[0.09, 0.16, 1.1, trunkSegments]} />
        <meshStandardMaterial color="#583c24" roughness={0.9} />
      </mesh>
      <group ref={crownRef} position={[0, 1.15, 0]}>
        <mesh castShadow position={[0, 0.18, 0]}>
          <dodecahedronGeometry args={[0.68, 1]} />
          <meshStandardMaterial color={foliageColor} roughness={0.86} />
        </mesh>
        {[
          [-0.42, -0.25, 0.2],
          [0.44, -0.28, -0.16],
          [0.05, -0.3, 0.45],
          [-0.18, -0.28, -0.44],
        ].map(([bx, by, bz], idx) => (
          <mesh key={idx} position={[bx, by, bz]}>
            <cylinderGeometry args={[0.16, 0.06, 0.72, 5]} />
            <meshStandardMaterial color={foliageColor} roughness={0.88} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function EnvironmentWaterfall({
  position,
  width,
  height,
  tiltX,
  waterColor,
  foamColor,
  waterMap,
  textureSize,
  ringSegments,
  showMist,
}: {
  position: [number, number, number]
  width: number
  height: number
  tiltX: number
  waterColor: string
  foamColor: string
  waterMap?: ReturnType<typeof resolveBuildingTextures>['textures'] extends infer T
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
  const foamSegments = Math.max(6, Math.round(ringSegments * 0.45))

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (foamRef.current) {
      const s = 1 + Math.sin(t * 3.8 + position[0] + position[2]) * 0.1
      foamRef.current.scale.set(s, s, 1)
    }
    if (showMist && mistRef.current) {
      const cycle = (t * 0.55 + Math.abs(position[0])) % 1
      mistRef.current.position.y = 0.25 + cycle * 0.9
      mistRef.current.scale.setScalar(0.75 + cycle * 0.65)
    }
  })

  return (
    <group position={position}>
      <mesh position={[0, height * 0.5, 0]} rotation={[tiltX, 0, 0]}>
        <boxGeometry args={[width, height, 0.22]} />
        <meshStandardMaterial
          key={waterMap ? `env-wf-${textureSize}` : 'env-wf-flat'}
          color={waterColor}
          map={waterMap}
          roughness={0.22}
          metalness={0.08}
        />
      </mesh>
      <mesh position={[-width * 0.24, height * 0.5, 0.1]} rotation={[tiltX, 0, 0]}>
        <boxGeometry args={[width * 0.16, height * 0.97, 0.08]} />
        <meshStandardMaterial color={foamColor} roughness={0.5} />
      </mesh>
      <mesh position={[width * 0.26, height * 0.5, 0.1]} rotation={[tiltX, 0, 0]}>
        <boxGeometry args={[width * 0.14, height * 0.97, 0.08]} />
        <meshStandardMaterial color={foamColor} roughness={0.5} />
      </mesh>
      <mesh ref={foamRef} position={[0, 0.08, 0.45]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[width * 0.85, foamSegments]} />
        <meshStandardMaterial color={foamColor} roughness={0.58} transparent opacity={0.86} />
      </mesh>
      {showMist && (
        <mesh ref={mistRef} position={[0, 0.5, 0.55]}>
          <dodecahedronGeometry args={[width * 0.45, 0]} />
          <meshStandardMaterial color={foamColor} transparent opacity={0.38} roughness={0.95} />
        </mesh>
      )}
    </group>
  )
}

interface ForestTreePlacement {
  x: number
  y: number
  z: number
  scale: number
  variant: 0 | 1 | 2
}

interface RockPlacement {
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  ry: number
  tint: number
}

function buildForestPlacements(count: number, includeCliffLedges: boolean): ForestTreePlacement[] {
  const rng = createDeterministicRng(39017)
  const items: ForestTreePlacement[] = []

  const pushChecked = (x: number, y: number, z: number, scale: number, variant: 0 | 1 | 2) => {
    // Keep strictly outside Citadel walls, moats, approach road, NW river water, and eastern stream
    const inCitadelCore = x > -15.6 && x < 15.6 && z > -13.0 && z < 17.2
    const inApproachRoad = Math.abs(x) < 2.8 && z > 13.0
    const inNwRiver = x < -14.7 && z < 24.4
    const inEastStream = x > 12.6 && x < 15.9 && z > -9.2 && z < 14.0
    if (inCitadelCore || inApproachRoad || inNwRiver || inEastStream) return
    items.push({ x, y, z, scale, variant })
  }

  let attempts = 0
  while (items.length < count && attempts < count * 8) {
    const zone = attempts % 5
    attempts++
    const variant = (items.length % 3) as 0 | 1 | 2
    const scale = 0.92 + rng() * 0.65

    if (zone === 0) {
      // NW grassy riverbank edge & southern river bend shore
      if (rng() < 0.55) {
        pushChecked(-14.3 + rng() * 0.9, 0.22, -9.5 + rng() * 27, scale, variant)
      } else {
        pushChecked(-46 + rng() * 31, 0.22, 25.0 + rng() * 18, scale, variant)
      }
    } else if (zone === 1) {
      // South & SW outer fields flanking approach road
      const side = rng() < 0.5 ? -1 : 1
      pushChecked(side * (3.3 + rng() * 18), 0.22, 17.6 + rng() * 26, scale, variant)
    } else if (zone === 2) {
      // East & SE outer meadow beyond the eastern stream & craggy ridge
      pushChecked(16.6 + rng() * 22, 0.22, -8.5 + rng() * 36, scale, variant)
    } else if (zone === 3) {
      if (!includeCliffLedges) continue
      // Northern & NE cliffside canopy ledges (procedural cliff fallback only)
      pushChecked(-14.5 + rng() * 35, 3.6 + rng() * 2.8, -11.4 - rng() * 5.8, scale * 1.12, variant)
    } else {
      // Distant outer meadow perimeter groves
      const angle = rng() * Math.PI * 2
      const radius = 24 + rng() * 24
      pushChecked(Math.cos(angle) * radius, 0.22, Math.sin(angle) * radius, scale * 1.15, variant)
    }
  }
  return items
}

function buildCliffRocks(count: number): RockPlacement[] {
  const rng = createDeterministicRng(88421)
  const rocks: RockPlacement[] = []
  for (let i = 0; i < count; i++) {
    const zone = i % 3
    if (zone === 0) {
      // Northern cliff base & ledges
      rocks.push({
        x: -14.2 + rng() * 31.5,
        y: 1.4 + rng() * 3.8,
        z: -9.8 - rng() * 6.5,
        sx: 0.7 + rng() * 1.2,
        sy: 0.5 + rng() * 0.9,
        sz: 0.7 + rng() * 1.1,
        ry: rng() * Math.PI,
        tint: rng(),
      })
    } else if (zone === 1) {
      // East & SE craggy rock ridge framing eastern stream
      rocks.push({
        x: 13.0 + (rng() < 0.5 ? -0.4 : 2.3) + rng() * 1.6,
        y: 0.35 + rng() * 0.9,
        z: -8.5 + rng() * 21.0,
        sx: 0.65 + rng() * 0.95,
        sy: 0.45 + rng() * 0.85,
        sz: 0.65 + rng() * 1.0,
        ry: rng() * Math.PI,
        tint: rng(),
      })
    } else {
      // NW river shoreline boulders
      rocks.push({
        x: -15.1 + rng() * 0.9,
        y: 0.22,
        z: -10.0 + rng() * 32.0,
        sx: 0.45 + rng() * 0.55,
        sy: 0.28 + rng() * 0.32,
        sz: 0.45 + rng() * 0.6,
        ry: rng() * Math.PI,
        tint: rng(),
      })
    }
  }
  return rocks
}

export function CitadelEnvironment({
  season,
  graphics,
  showProceduralCliffs = true,
  showProceduralWillows = true,
}: CitadelEnvironmentProps) {
  const palette = SEASON_PALETTES[season]
  const preset = GRAPHICS_PRESETS[graphics]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, preset.useProceduralTextures)

  const trunksRef = useRef<InstancedMesh>(null)
  const canopyPrimaryRef = useRef<InstancedMesh>(null)
  const canopySecondaryRef = useRef<InstancedMesh>(null)
  const rocksRef = useRef<InstancedMesh>(null)

  const forestTrees = useMemo(
    () => buildForestPlacements(lod.outerForestCount, showProceduralCliffs),
    [lod.outerForestCount, showProceduralCliffs],
  )
  const cliffRocks = useMemo(() => buildCliffRocks(lod.cliffRockCount), [lod.cliffRockCount])

  const karstPeaks = useMemo(() => {
    const rng = createDeterministicRng(51923)
    return Array.from({ length: lod.karstPeakCount }, (_, idx) => {
      const t = lod.karstPeakCount === 1 ? 0.5 : idx / (lod.karstPeakCount - 1)
      // Arc sweeping across distant NW -> N -> NE horizon behind river and cliffs
      const angle = -Math.PI * 0.95 + t * Math.PI * 0.92
      const dist = 48 + (idx % 3) * 9 + rng() * 5
      return {
        x: Math.cos(angle) * dist,
        z: Math.sin(angle) * dist - 8,
        radius: 4.5 + rng() * 4.2,
        height: 11 + rng() * 11,
      }
    })
  }, [lod.karstPeakCount])

  useEffect(() => {
    const trunks = trunksRef.current
    const canopyPrimary = canopyPrimaryRef.current
    const canopySecondary = canopySecondaryRef.current
    if (!trunks || !canopyPrimary) return

    for (let i = 0; i < forestTrees.length; i++) {
      const tree = forestTrees[i]
      SCRATCH_OBJ.position.set(tree.x, tree.y + 0.34 * tree.scale, tree.z)
      SCRATCH_OBJ.rotation.set(0, (i * 0.7) % Math.PI, 0)
      SCRATCH_OBJ.scale.set(tree.scale, tree.scale, tree.scale)
      SCRATCH_OBJ.updateMatrix()
      trunks.setMatrixAt(i, SCRATCH_OBJ.matrix)

      SCRATCH_OBJ.position.set(tree.x, tree.y + 0.9 * tree.scale, tree.z)
      SCRATCH_OBJ.rotation.set(0, (i * 1.1) % Math.PI, 0)
      SCRATCH_OBJ.scale.set(tree.scale, tree.scale, tree.scale)
      SCRATCH_OBJ.updateMatrix()
      canopyPrimary.setMatrixAt(i, SCRATCH_OBJ.matrix)

      const hex =
        tree.variant === 2
          ? palette.treeBlossom
          : tree.variant === 1
            ? palette.treeSecondary
            : palette.treePrimary
      SCRATCH_COLOR.set(hex)
      canopyPrimary.setColorAt(i, SCRATCH_COLOR)

      if (canopySecondary) {
        SCRATCH_OBJ.position.set(
          tree.x + 0.24 * tree.scale,
          tree.y + 0.72 * tree.scale,
          tree.z + 0.16 * tree.scale,
        )
        SCRATCH_OBJ.scale.set(tree.scale, tree.scale, tree.scale)
        SCRATCH_OBJ.updateMatrix()
        canopySecondary.setMatrixAt(i, SCRATCH_OBJ.matrix)
        canopySecondary.setColorAt(i, SCRATCH_COLOR)
      }
    }

    trunks.instanceMatrix.needsUpdate = true
    canopyPrimary.instanceMatrix.needsUpdate = true
    if (canopyPrimary.instanceColor) canopyPrimary.instanceColor.needsUpdate = true
    if (canopySecondary) {
      canopySecondary.instanceMatrix.needsUpdate = true
      if (canopySecondary.instanceColor) canopySecondary.instanceColor.needsUpdate = true
    }
  }, [
    forestTrees,
    palette.treeBlossom,
    palette.treePrimary,
    palette.treeSecondary,
    lod.showSecondaryCanopy,
  ])

  useEffect(() => {
    const inst = rocksRef.current
    if (!inst) return
    const rockDark = season === 'winter' ? '#7a8794' : '#4a524c'
    const rockMoss = season === 'winter' ? '#aebbc7' : '#5e6b58'

    for (let i = 0; i < cliffRocks.length; i++) {
      const r = cliffRocks[i]
      SCRATCH_OBJ.position.set(r.x, r.y, r.z)
      SCRATCH_OBJ.rotation.set(0.15, r.ry, 0.1)
      SCRATCH_OBJ.scale.set(r.sx, r.sy, r.sz)
      SCRATCH_OBJ.updateMatrix()
      inst.setMatrixAt(i, SCRATCH_OBJ.matrix)
      SCRATCH_COLOR.set(r.tint > 0.5 ? rockMoss : rockDark)
      inst.setColorAt(i, SCRATCH_COLOR)
    }
    inst.instanceMatrix.needsUpdate = true
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true
  }, [cliffRocks, season])

  const cliffRockColor = season === 'winter' ? '#8593a1' : '#525b52'
  const cragColor = season === 'winter' ? '#6d7985' : '#414742'
  const karstColor = useMemo(
    () => new Color(palette.fog).lerp(new Color(palette.sky), 0.35).getStyle(),
    [palette.fog, palette.sky],
  )
  const trunkSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.67))

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      {/* Deep Continuous Under-World Floor Safety Plane (Zero Empty Void) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <planeGeometry args={[260, 260]} />
        <meshStandardMaterial color={palette.grass} roughness={0.96} />
      </mesh>

      {/* Flush Outer Meadow Horizon Skirts Meeting Inner Citadel Edges at Exact y = 0.20 */}
      {/* South Outer Meadow (lz in [16.25, 125], full width) */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 70.625]}>
        <planeGeometry args={[250, 108.75]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.grass}
          map={textures?.outerMeadow}
          roughness={0.95}
        />
      </mesh>
      {/* East Outer Meadow (lx in [16.25, 125], lz in [-125, 16.25]) */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[70.625, 0.2, -54.375]}>
        <planeGeometry args={[108.75, 141.25]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.grass}
          map={textures?.outerMeadow}
          roughness={0.95}
        />
      </mesh>
      {/* North Outer Meadow under cliffs (lx in [-14.8, 16.25], lz in [-125, -13.25]) */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0.725, 0.2, -69.125]}>
        <planeGeometry args={[31.05, 111.75]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.grass}
          map={textures?.outerMeadow}
          roughness={0.95}
        />
      </mesh>

      {/* Wide Shimmering NW River / Estuary Stretching to Distant Horizon */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[-69.9, 0.16, -50.5]}>
        <planeGeometry args={[110.2, 149]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.water}
          map={textures?.riverRipple}
          roughness={0.22}
          metalness={0.12}
        />
      </mesh>

      {/* NW Grassy Shoreline Bank & Stone Riverside Footpath */}
      <mesh receiveShadow position={[-14.35, 0.16, 4.0]}>
        <boxGeometry args={[0.9, 0.14, 34]} />
        <meshStandardMaterial color={palette.grassAlt} roughness={0.94} />
      </mesh>
      <mesh receiveShadow position={[-13.6, 0.21, 2.0]}>
        <boxGeometry args={[0.68, 0.04, 24.5]} />
        <meshStandardMaterial
          key={texKey}
          color={palette.stoneBase}
          map={textures?.stoneMasonry}
          roughness={0.88}
        />
      </mesh>
      <mesh receiveShadow position={[-28, 0.18, 24.3]}>
        <boxGeometry args={[28, 0.16, 1.4]} />
        <meshStandardMaterial color={palette.grassAlt} roughness={0.94} />
      </mesh>

      {/* Weeping Willows Along NW Riverbank (deferred when seasonal-trees-kit GLB is active) */}
      {showProceduralWillows &&
        [
          [-14.1, 0.2, -3.6, 1.12] as const,
          [-14.0, 0.2, 4.5, 1.04] as const,
          [-14.2, 0.2, 11.4, 1.15] as const,
        ].map(([wx, wy, wz, sc], idx) => (
          <WeepingWillow
            key={idx}
            position={[wx, wy, wz]}
            scale={sc}
            foliageColor={season === 'winter' ? palette.treePrimary : palette.treeSecondary}
            sway={preset.swayFoliage}
            cylinderSegments={lod.cylinderSegments}
          />
        ))}

      {/* Extended Paved Approach Road Winding Out Across Outer Meadows */}
      {[
        { x: 0, z: 20.5, d: 9.8, ry: 0 },
        { x: -0.7, z: 29.2, d: 8.6, ry: -0.18 },
        { x: -2.4, z: 37.2, d: 8.4, ry: -0.26 },
      ].map((seg, idx) => (
        <mesh key={idx} receiveShadow position={[seg.x, 0.21, seg.z]} rotation={[0, seg.ry, 0]}>
          <boxGeometry args={[2.35, 0.04, seg.d]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.stoneBase}
            map={textures?.stoneMasonry}
            roughness={0.88}
          />
        </mesh>
      ))}

      {/* Rolling Gentle Outer Meadow Hills (SW, S, SE Fields) */}
      {[
        [-18, -0.35, 36, 12, 1.8, 10] as const,
        [18, -0.35, 32, 11, 1.7, 10] as const,
        [28, -0.3, 8, 10, 1.9, 14] as const,
        [26, -0.25, -16, 12, 2.4, 12] as const,
        [-12, -0.3, 52, 18, 2.2, 14] as const,
        [16, -0.3, 54, 18, 2.1, 14] as const,
      ].map(([hx, hy, hz, sx, sy, sz], idx) => (
        <mesh key={idx} receiveShadow position={[hx, hy, hz]} scale={[sx, sy, sz]}>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? palette.grassAlt : palette.grass}
            roughness={0.95}
          />
        </mesh>
      ))}

      {/* Multi-Layered Sculpted Northern & NE Rocky Mountain Cliffs + Mossy/Snow Summits */}
      {showProceduralCliffs &&
        [
          { pos: [-11.8, 2.7, -12.6] as const, s: [4.2, 3.6, 3.2] as const },
          { pos: [-7.1, 3.5, -13.6] as const, s: [4.6, 4.8, 3.6] as const },
          { pos: [-3.3, 4.4, -14.8] as const, s: [3.8, 5.8, 3.8] as const },
          { pos: [3.3, 4.4, -14.8] as const, s: [3.8, 5.8, 3.8] as const },
          { pos: [7.6, 3.8, -13.4] as const, s: [4.8, 5.0, 3.6] as const },
          { pos: [12.4, 3.4, -12.0] as const, s: [4.4, 4.4, 3.6] as const },
          { pos: [16.8, 3.0, -9.5] as const, s: [3.8, 3.9, 3.8] as const },
          { pos: [-9.2, 1.8, -10.8] as const, s: [3.2, 2.1, 2.2] as const },
          { pos: [5.4, 1.9, -10.8] as const, s: [3.4, 2.2, 2.2] as const },
        ].map((cliff, idx) => (
          <mesh
            key={idx}
            castShadow
            receiveShadow
            position={[cliff.pos[0], cliff.pos[1], cliff.pos[2]]}
            scale={[cliff.s[0], cliff.s[1], cliff.s[2]]}
          >
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={cliffRockColor} roughness={0.93} />
          </mesh>
        ))}

      {/* Tall Background Mountain Waterfall Directly Behind Thành Chính */}
      <group position={[0, 1.4, -12.6]}>
        {showProceduralCliffs && (
          <>
            <mesh castShadow receiveShadow position={[-2.35, 3.8, -0.5]} scale={[1.6, 4.4, 1.6]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={cliffRockColor} roughness={0.94} />
            </mesh>
            <mesh castShadow receiveShadow position={[2.35, 3.8, -0.5]} scale={[1.6, 4.4, 1.6]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={cliffRockColor} roughness={0.94} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 7.6, -1.2]} scale={[3.4, 1.9, 1.8]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={cliffRockColor} roughness={0.94} />
            </mesh>
          </>
        )}
        <mesh receiveShadow position={[0, 0.08, 0.4]}>
          <boxGeometry args={[3.6, 0.22, 2.2]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.water}
            map={textures?.waterRipple}
            roughness={0.24}
            metalness={0.1}
          />
        </mesh>
        <EnvironmentWaterfall
          position={[0, 0.14, 0.15]}
          width={2.55}
          height={7.6}
          tiltX={-0.11}
          waterColor={palette.water}
          foamColor={palette.waterfallFoam}
          waterMap={textures?.waterRipple}
          textureSize={lod.textureSize}
          ringSegments={lod.ringSegments}
          showMist={lod.showBuildingFineProps}
        />
      </group>

      {/* NE Stalactite Cave / Grotto Waterfall & Eastern Cascading Stream */}
      <group position={[14.3, 0, -7.8]}>
        {showProceduralCliffs && (
          <>
            {/* Cave arch & dark rocky grotto hollow */}
            <mesh castShadow receiveShadow position={[-0.95, 1.8, -0.2]} scale={[0.9, 1.8, 1.1]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={cragColor} roughness={0.94} />
            </mesh>
            <mesh castShadow receiveShadow position={[0.95, 1.8, -0.2]} scale={[0.9, 1.8, 1.1]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={cragColor} roughness={0.94} />
            </mesh>
            <mesh castShadow receiveShadow position={[0, 3.2, -0.3]} scale={[1.9, 0.9, 1.4]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={cliffRockColor} roughness={0.93} />
            </mesh>
            <mesh position={[0, 1.5, -0.5]}>
              <boxGeometry args={[1.5, 2.4, 0.8]} />
              <meshStandardMaterial color="#1f2321" roughness={0.98} />
            </mesh>
            {/* Hanging Cave Stalactites (High & Medium) */}
            {lod.showBuildingTrims &&
              [-0.45, -0.15, 0.18, 0.48].map((sx, idx) => (
                <mesh
                  key={idx}
                  castShadow={lod.castShadowsOnProps}
                  position={[sx, 2.38, 0.25]}
                  rotation={[Math.PI, 0, 0]}
                >
                  <coneGeometry args={[0.11, 0.48 + (idx % 2) * 0.2, 5]} />
                  <meshStandardMaterial color={cragColor} roughness={0.9} />
                </mesh>
              ))}
          </>
        )}
        <EnvironmentWaterfall
          position={[0, 0.22, 0.25]}
          width={1.15}
          height={2.35}
          tiltX={-0.14}
          waterColor={palette.water}
          foamColor={palette.waterfallFoam}
          waterMap={textures?.waterRipple}
          textureSize={lod.textureSize}
          ringSegments={lod.ringSegments}
          showMist={lod.showBuildingFineProps}
        />
      </group>

      {/* Eastern Cascading Stream & Dark Craggy SE Rock Ridges */}
      {[
        { z: -4.2, y: 0.72, d: 6.4 },
        { z: 2.2, y: 0.44, d: 7.2 },
        { z: 9.2, y: 0.22, d: 7.6 },
      ].map((seg, idx) => (
        <mesh key={idx} receiveShadow position={[14.3, seg.y, seg.z]}>
          <boxGeometry args={[1.75, 0.16, seg.d]} />
          <meshStandardMaterial
            key={texKey}
            color={palette.water}
            map={textures?.waterRipple}
            roughness={0.24}
            metalness={0.1}
          />
        </mesh>
      ))}
      {[-0.9, 5.7].map((cz, idx) => (
        <mesh
          key={idx}
          receiveShadow
          position={[14.3, idx === 0 ? 0.56 : 0.32, cz]}
          rotation={[0.45, 0, 0]}
        >
          <boxGeometry args={[1.7, 0.48, 0.28]} />
          <meshStandardMaterial color={palette.waterfallFoam} roughness={0.5} />
        </mesh>
      ))}

      {/* Distant Misty Layered Karst Mountain Silhouettes Along NW/N Horizon */}
      {showProceduralCliffs &&
        karstPeaks.map((peak, idx) => (
          <mesh key={idx} position={[peak.x, peak.height * 0.42, peak.z]}>
            <cylinderGeometry args={[peak.radius * 0.38, peak.radius, peak.height, 7]} />
            <meshStandardMaterial color={karstColor} roughness={0.98} />
          </mesh>
        ))}

      {/* Instanced Seasonal Outer Forests (High > Medium > Low Monotonic Budgets) */}
      <instancedMesh
        key={`forest-trunks-${forestTrees.length}`}
        ref={trunksRef}
        args={[undefined, undefined, forestTrees.length]}
      >
        <cylinderGeometry args={[0.08, 0.13, 0.72, trunkSegments]} />
        <meshStandardMaterial color="#5d3f26" roughness={0.92} />
      </instancedMesh>
      <instancedMesh
        key={`forest-primary-${forestTrees.length}-${lod.canopyDetail}`}
        ref={canopyPrimaryRef}
        castShadow={lod.castShadowsOnProps}
        args={[undefined, undefined, forestTrees.length]}
      >
        <dodecahedronGeometry args={[0.56, lod.canopyDetail]} />
        <meshStandardMaterial color="#ffffff" roughness={0.86} />
      </instancedMesh>
      {lod.showSecondaryCanopy && (
        <instancedMesh
          key={`forest-secondary-${forestTrees.length}-${lod.canopyDetail}`}
          ref={canopySecondaryRef}
          castShadow={lod.castShadowsOnProps}
          args={[undefined, undefined, forestTrees.length]}
        >
          <dodecahedronGeometry args={[0.36, lod.canopyDetail]} />
          <meshStandardMaterial color="#ffffff" roughness={0.86} />
        </instancedMesh>
      )}

      {/* Instanced Cliff Boulders & Craggy SE Ridge Outcrops (High > Medium > Low) */}
      {showProceduralCliffs && (
        <instancedMesh
          key={`cliff-rocks-${cliffRocks.length}`}
          ref={rocksRef}
          castShadow={lod.castShadowsOnProps}
          receiveShadow
          args={[undefined, undefined, cliffRocks.length]}
        >
          <dodecahedronGeometry args={[0.75, 0]} />
          <meshStandardMaterial color="#ffffff" roughness={0.94} />
        </instancedMesh>
      )}
    </group>
  )
}
