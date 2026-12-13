import { Quaternion, Vector3 } from 'three'
import type { Object3D } from 'three'

export interface Vec3Like {
  x: number
  y: number
  z: number
}

export interface FlailVerletParams {
  lengths: readonly [number, number, number]
  scale: number
  floorY: number
  bodyCenterX: number
  bodyCenterZ: number
  bodyMinY: number
  bodyMaxY: number
  bodyRadius: number
  handleDir: Vec3Like | null
}

export interface FlailVerletState {
  pos: [Vec3Like, Vec3Like, Vec3Like, Vec3Like]
  prev: [Vec3Like, Vec3Like, Vec3Like, Vec3Like]
  swingDir: Vec3Like
  swingEnergy: number
}

const SUBSTEPS = 5
const CONSTRAINT_ITERS = 10
const GRAVITY_BASE = 17.5
const LINK_INV_MASS: readonly [number, number, number, number] = [0, 1.8, 1.35, 0.24]
const NODE_FLOOR_CLEARANCE_BASE: readonly [number, number, number, number] = [
  0, 0.055, 0.095, 0.145,
]
const MAX_BALL_RING_COS = Math.cos((32 * Math.PI) / 180)
const MAX_HANDLE_FOLD_COS = Math.cos((115 * Math.PI) / 180)

function copyVec(dst: Vec3Like, src: Vec3Like): void {
  dst.x = src.x
  dst.y = src.y
  dst.z = src.z
}

function distSq(a: Vec3Like, b: Vec3Like): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  const dz = a.z - b.z
  return dx * dx + dy * dy + dz * dz
}

export function createFlailVerletState(
  p0: Vec3Like,
  p1: Vec3Like,
  p2: Vec3Like,
  p3: Vec3Like,
): FlailVerletState {
  return {
    pos: [{ ...p0 }, { ...p1 }, { ...p2 }, { ...p3 }],
    prev: [{ ...p0 }, { ...p1 }, { ...p2 }, { ...p3 }],
    swingDir: { x: 0, y: 0, z: 0 },
    swingEnergy: 0,
  }
}

function solveDistanceConstraint(
  a: Vec3Like,
  b: Vec3Like,
  restLen: number,
  invMassA: number,
  invMassB: number,
): void {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dz = b.z - a.z
  const d = Math.hypot(dx, dy, dz)
  if (d < 1e-6) {
    if (invMassB > 0) {
      b.y -= restLen
    }
    return
  }
  const wSum = invMassA + invMassB
  if (wSum <= 0) return
  const diff = (d - restLen) / d
  const corrA = diff * (invMassA / wSum)
  const corrB = diff * (invMassB / wSum)
  a.x += dx * corrA
  a.y += dy * corrA
  a.z += dz * corrA
  b.x -= dx * corrB
  b.y -= dy * corrB
  b.z -= dz * corrB
}

function enforceConeConstraint(
  anchor: Vec3Like,
  target: Vec3Like,
  axisDir: Vec3Like,
  restLen: number,
  minDot: number,
  stiffness: number,
): void {
  const dx = target.x - anchor.x
  const dy = target.y - anchor.y
  const dz = target.z - anchor.z
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-6) return
  const ux = dx / len
  const uy = dy / len
  const uz = dz / len
  const dot = ux * axisDir.x + uy * axisDir.y + uz * axisDir.z
  if (dot >= minDot) return

  // Project vector onto the boundary of the allowed cone around axisDir
  const px = ux - dot * axisDir.x
  const py = uy - dot * axisDir.y
  const pz = uz - dot * axisDir.z
  const pLen = Math.hypot(px, py, pz)
  const sinMax = Math.sqrt(Math.max(0, 1 - minDot * minDot))

  let bx: number
  let by: number
  let bz: number
  if (pLen > 1e-5) {
    const invP = sinMax / pLen
    bx = axisDir.x * minDot + px * invP
    by = axisDir.y * minDot + py * invP
    bz = axisDir.z * minDot + pz * invP
  } else {
    bx = axisDir.x
    by = axisDir.y
    bz = axisDir.z
  }

  const goalX = anchor.x + bx * restLen
  const goalY = anchor.y + by * restLen
  const goalZ = anchor.z + bz * restLen
  target.x += (goalX - target.x) * stiffness
  target.y += (goalY - target.y) * stiffness
  target.z += (goalZ - target.z) * stiffness
}

function solveBodyCapsuleCollision(node: Vec3Like, params: FlailVerletParams, pad: number): void {
  const clampedY = Math.max(params.bodyMinY, Math.min(params.bodyMaxY, node.y))
  const dx = node.x - params.bodyCenterX
  const dy = node.y - clampedY
  const dz = node.z - params.bodyCenterZ
  const minR = params.bodyRadius + pad
  const d2 = dx * dx + dy * dy + dz * dz
  if (d2 >= minR * minR) return

  if (d2 > 1e-8) {
    const d = Math.sqrt(d2)
    const push = (minR - d) / d
    node.x += dx * push
    node.y += dy * push
    node.z += dz * push
  } else {
    node.x -= minR
  }
}

export function stepFlailVerletChain(
  state: FlailVerletState,
  targetAnchor: Vec3Like,
  deltaSeconds: number,
  params: FlailVerletParams,
): void {
  const clampedDt = Math.min(0.05, Math.max(0, deltaSeconds))
  if (clampedDt <= 1e-6) return

  const scale = Math.max(0.05, params.scale)
  const l0 = params.lengths[0] * scale
  const l1 = params.lengths[1] * scale
  const l2 = params.lengths[2] * scale
  const gravity = GRAVITY_BASE * scale
  const h = clampedDt / SUBSTEPS
  const h2 = h * h

  const startAnchorX = state.pos[0].x
  const startAnchorY = state.pos[0].y
  const startAnchorZ = state.pos[0].z

  const anchorDx = targetAnchor.x - startAnchorX
  const anchorDy = targetAnchor.y - startAnchorY
  const anchorDz = targetAnchor.z - startAnchorZ
  const anchorMoveLen = Math.hypot(anchorDx, anchorDy, anchorDz)
  const anchorSpeed = anchorMoveLen / (clampedDt * scale)

  // Track the active strike direction so the initial outward fling stays crisp & far-reaching,
  // while slow recovery pullbacks and bounce-backs are heavily damped to 1-2 progressively slower swings.
  const activeStrikeThreshold = 1.85
  if (anchorSpeed > activeStrikeThreshold && anchorMoveLen > 1e-5) {
    const ux = anchorDx / anchorMoveLen
    const uy = anchorDy / anchorMoveLen
    const uz = anchorDz / anchorMoveLen
    const blend = Math.min(1, clampedDt * 18)
    state.swingDir.x += (ux - state.swingDir.x) * blend
    state.swingDir.y += (uy - state.swingDir.y) * blend
    state.swingDir.z += (uz - state.swingDir.z) * blend
    const sdLen = Math.hypot(state.swingDir.x, state.swingDir.y, state.swingDir.z)
    if (sdLen > 1e-5) {
      state.swingDir.x /= sdLen
      state.swingDir.y /= sdLen
      state.swingDir.z /= sdLen
    }
    state.swingEnergy = Math.min(1, state.swingEnergy + clampedDt * 8.5)
  } else {
    state.swingEnergy = Math.max(0, state.swingEnergy - clampedDt * 2.4)
  }

  // Detect whether the heavy ball is currently flying OUTWARD along the strike (low drag)
  // vs swinging BACK on return/rebound (heavy progressive damping to settle in 1-2 swings).
  const ballVxEst = state.pos[3].x - state.prev[3].x
  const ballVyEst = state.pos[3].y - state.prev[3].y
  const ballVzEst = state.pos[3].z - state.prev[3].z
  const ballSpeedEst = Math.hypot(ballVxEst, ballVyEst, ballVzEst)
  const movingWithStrike =
    state.swingEnergy > 0.15 &&
    ballSpeedEst > 1e-6 &&
    (ballVxEst * state.swingDir.x + ballVyEst * state.swingDir.y + ballVzEst * state.swingDir.z) /
      ballSpeedEst >
      0.15

  const isOutwardFling = anchorSpeed > activeStrikeThreshold || movingWithStrike
  const ballDragRate = isOutwardFling ? 0.7 : 4.55
  const chainDragRate = isOutwardFling ? 1.3 : 6.1
  const dragChain = Math.exp(-chainDragRate * h)
  const dragBall = Math.exp(-ballDragRate * h)
  const maxStepDisp = (isOutwardFling ? 10.5 : 5.2) * scale * h
  // Gentle dry steel-link friction during rebound/settle slows each return swing cleanly to a stop
  const dryFrictionStep = isOutwardFling ? 0 : 0.55 * scale * h2

  for (let step = 0; step < SUBSTEPS; step++) {
    const frac = (step + 1) / SUBSTEPS
    const ax = startAnchorX + anchorDx * frac
    const ay = startAnchorY + anchorDy * frac
    const az = startAnchorZ + anchorDz * frac

    state.prev[0].x = state.pos[0].x
    state.prev[0].y = state.pos[0].y
    state.prev[0].z = state.pos[0].z
    state.pos[0].x = ax
    state.pos[0].y = ay
    state.pos[0].z = az

    // Framerate-independent Verlet integration: free outward fling on strike, heavy 1-2 swing settle on rebound
    for (let i = 1; i < 4; i++) {
      const p = state.pos[i]
      const prev = state.prev[i]
      const drag = i === 3 ? dragBall : dragChain

      let vx = (p.x - prev.x) * drag
      let vy = (p.y - prev.y) * drag
      let vz = (p.z - prev.z) * drag

      // On rebound/settle, prevent upward kick from looping 360° over the handle
      if (i === 3 && vy > 0 && !isOutwardFling) {
        vy *= Math.exp(-2.2 * h)
      }

      const speed = Math.hypot(vx, vy, vz)
      if (speed > maxStepDisp) {
        const inv = maxStepDisp / speed
        vx *= inv
        vy *= inv
        vz *= inv
      } else if (dryFrictionStep > 0 && speed > 1e-6) {
        const reduced = Math.max(0, speed - dryFrictionStep)
        const ratio = reduced / speed
        vx *= ratio
        vy *= ratio
        vz *= ratio
      }

      prev.x = p.x
      prev.y = p.y
      prev.z = p.z

      p.x += vx
      p.y += vy - gravity * h2
      p.z += vz
    }

    // Iterative distance, angular cone, body capsule, and floor constraints
    for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
      solveDistanceConstraint(state.pos[0], state.pos[1], l0, LINK_INV_MASS[0], LINK_INV_MASS[1])
      solveDistanceConstraint(state.pos[1], state.pos[2], l1, LINK_INV_MASS[1], LINK_INV_MASS[2])
      solveDistanceConstraint(state.pos[2], state.pos[3], l2, LINK_INV_MASS[2], LINK_INV_MASS[3])

      // Prevent Chain_1 from folding directly back inside the flail handle haft
      if (params.handleDir) {
        enforceConeConstraint(
          state.pos[0],
          state.pos[1],
          params.handleDir,
          l0,
          MAX_HANDLE_FOLD_COS,
          0.45,
        )
      }

      // Keep heavy spiked ball smoothly aligned with final chain link (realistic iron ring stop)
      const c2x = state.pos[2].x - state.pos[1].x
      const c2y = state.pos[2].y - state.pos[1].y
      const c2z = state.pos[2].z - state.pos[1].z
      const c2Len = Math.hypot(c2x, c2y, c2z)
      if (c2Len > 1e-5) {
        enforceConeConstraint(
          state.pos[2],
          state.pos[3],
          { x: c2x / c2Len, y: c2y / c2Len, z: c2z / c2Len },
          l2,
          MAX_BALL_RING_COS,
          0.6,
        )
      }

      // Collision with warrior's armored torso/legs and ground pedestal
      for (let i = 1; i < 4; i++) {
        const pad = NODE_FLOOR_CLEARANCE_BASE[i] * scale
        solveBodyCapsuleCollision(state.pos[i], params, pad * 0.72)

        const minY = params.floorY + pad
        if (state.pos[i].y < minY) {
          state.pos[i].y = minY
          // Ground friction damps horizontal sliding on stone pedestal
          state.prev[i].x = state.pos[i].x - (state.pos[i].x - state.prev[i].x) * 0.62
          state.prev[i].z = state.pos[i].z - (state.pos[i].z - state.prev[i].z) * 0.62
          if (state.prev[i].y < minY) {
            state.prev[i].y = minY
          }
        }
      }

      // Final exact length pass so steel links stay visually connected
      solveDistanceConstraint(state.pos[0], state.pos[1], l0, LINK_INV_MASS[0], LINK_INV_MASS[1])
      solveDistanceConstraint(state.pos[1], state.pos[2], l1, LINK_INV_MASS[1], LINK_INV_MASS[2])
      solveDistanceConstraint(state.pos[2], state.pos[3], l2, LINK_INV_MASS[2], LINK_INV_MASS[3])
    }
  }
}

// ============================================================================
// Three.js Skeleton Integration
// ============================================================================

interface FlailSkeletonPhysics {
  handleBone: Object3D | null
  chain1Bone: Object3D | null
  chain2Bone: Object3D | null
  headBone: Object3D | null
  pelvisBone: Object3D | null
  restDirs: [Vector3, Vector3, Vector3]
  lengths: [number, number, number]
  verlet: FlailVerletState | null
}

const _tmpScale = new Vector3()
const _tmpRootPos = new Vector3()
const _tmpPelvisPos = new Vector3()
const _tmpHandlePos = new Vector3()
const _tmpP0 = new Vector3()
const _tmpP1 = new Vector3()
const _tmpP2 = new Vector3()
const _tmpP3 = new Vector3()
const _tmpParentQuat = new Quaternion()
const _tmpCurWorldQuat = new Quaternion()
const _tmpDeltaWorldQuat = new Quaternion()
const _tmpNewWorldQuat = new Quaternion()
const _tmpCurDir = new Vector3()
const _tmpTargetDir = new Vector3()
const _tmpOrthoAxis = new Vector3()

function getOrInitFlailSkeleton(root: Object3D): FlailSkeletonPhysics {
  const existing = root.userData._flailPhysics as FlailSkeletonPhysics | undefined
  if (existing) return existing

  const handleBone = root.getObjectByName('FlailHandle') ?? null
  const chain1Bone = root.getObjectByName('Chain_1') ?? null
  const chain2Bone = root.getObjectByName('Chain_2') ?? null
  const headBone = root.getObjectByName('FlailHead') ?? null
  const pelvisBone = root.getObjectByName('Pelvis') ?? null

  const l0 = chain2Bone ? Math.max(0.05, chain2Bone.position.length()) : 0.165
  const l1 = headBone ? Math.max(0.05, headBone.position.length()) : 0.151
  const l2 = 0.19

  const dir0 =
    chain2Bone && chain2Bone.position.lengthSq() > 1e-6
      ? chain2Bone.position.clone().normalize()
      : new Vector3(0, 1, 0)
  const dir1 =
    headBone && headBone.position.lengthSq() > 1e-6
      ? headBone.position.clone().normalize()
      : new Vector3(0, 1, 0)
  const dir2 = new Vector3(0, 1, 0)

  const state: FlailSkeletonPhysics = {
    handleBone,
    chain1Bone,
    chain2Bone,
    headBone,
    pelvisBone,
    restDirs: [dir0, dir1, dir2],
    lengths: [l0, l1, l2],
    verlet: null,
  }
  root.userData._flailPhysics = state
  return state
}

function alignBoneAxisToWorldDir(
  bone: Object3D,
  restLocalDir: Vector3,
  targetWorldDir: Vector3,
): void {
  if (!bone.parent) return
  bone.parent.getWorldQuaternion(_tmpParentQuat)
  _tmpCurWorldQuat.copy(_tmpParentQuat).multiply(bone.quaternion)
  _tmpCurDir.copy(restLocalDir).applyQuaternion(_tmpCurWorldQuat).normalize()

  const dot = _tmpCurDir.dot(targetWorldDir)
  if (dot > 0.99999) {
    return
  }
  if (dot < -0.9999) {
    // 180-degree flip: pick a stable orthogonal axis
    _tmpOrthoAxis.set(1, 0, 0)
    if (Math.abs(_tmpCurDir.dot(_tmpOrthoAxis)) > 0.9) {
      _tmpOrthoAxis.set(0, 0, 1)
    }
    _tmpOrthoAxis.cross(_tmpCurDir).normalize()
    _tmpDeltaWorldQuat.setFromAxisAngle(_tmpOrthoAxis, Math.PI)
  } else {
    _tmpDeltaWorldQuat.setFromUnitVectors(_tmpCurDir, targetWorldDir)
  }

  _tmpNewWorldQuat.copy(_tmpDeltaWorldQuat).multiply(_tmpCurWorldQuat)
  bone.quaternion.copy(_tmpParentQuat).invert().multiply(_tmpNewWorldQuat)
  bone.updateMatrixWorld(true)
}

export function resetFlailChainPhysics(root: Object3D | null): void {
  if (!root) return
  const phys = root.userData._flailPhysics as FlailSkeletonPhysics | undefined
  if (phys) {
    phys.verlet = null
  }
}

export function updateFlailChainPhysics(root: Object3D | null, deltaSeconds: number): void {
  if (!root) return
  const phys = getOrInitFlailSkeleton(root)
  const { handleBone, chain1Bone, chain2Bone, headBone, pelvisBone } = phys
  if (!chain1Bone || !chain2Bone || !headBone) return

  // When paused / scrubbing (delta <= 0), clear runtime inertia so baked physics keyframes display cleanly
  if (deltaSeconds <= 1e-5) {
    phys.verlet = null
    return
  }

  root.updateMatrixWorld(true)
  root.getWorldPosition(_tmpRootPos)
  root.getWorldScale(_tmpScale)
  const scale = Math.max(0.05, _tmpScale.y)

  chain1Bone.getWorldPosition(_tmpP0)
  chain2Bone.getWorldPosition(_tmpP1)
  headBone.getWorldPosition(_tmpP2)
  headBone.getWorldQuaternion(_tmpCurWorldQuat)
  _tmpP3
    .copy(phys.restDirs[2])
    .applyQuaternion(_tmpCurWorldQuat)
    .multiplyScalar(phys.lengths[2] * scale)
    .add(_tmpP2)

  // Seed or re-seed if handle teleported dramatically (e.g., hard scene reset)
  const teleportThresholdSq = (0.9 * scale) ** 2
  if (!phys.verlet || distSq(phys.verlet.pos[0], _tmpP0) > teleportThresholdSq) {
    phys.verlet = createFlailVerletState(_tmpP0, _tmpP1, _tmpP2, _tmpP3)
    return
  }

  // Compute handle shaft direction (from wrist -> chain tip) for chain-fold clearance
  let handleDir: Vec3Like | null = null
  if (handleBone) {
    handleBone.getWorldPosition(_tmpHandlePos)
    const hx = _tmpP0.x - _tmpHandlePos.x
    const hy = _tmpP0.y - _tmpHandlePos.y
    const hz = _tmpP0.z - _tmpHandlePos.z
    const hLen = Math.hypot(hx, hy, hz)
    if (hLen > 1e-4) {
      handleDir = { x: hx / hLen, y: hy / hLen, z: hz / hLen }
    }
  }

  // Compute character body capsule center from Pelvis (or root fallback)
  if (pelvisBone) {
    pelvisBone.getWorldPosition(_tmpPelvisPos)
  } else {
    _tmpPelvisPos.copy(_tmpRootPos)
    _tmpPelvisPos.y += 0.95 * scale
  }

  stepFlailVerletChain(phys.verlet, _tmpP0, deltaSeconds, {
    lengths: phys.lengths,
    scale,
    floorY: _tmpRootPos.y,
    bodyCenterX: _tmpPelvisPos.x,
    bodyCenterZ: _tmpPelvisPos.z,
    bodyMinY: _tmpRootPos.y + 0.16 * scale,
    bodyMaxY: _tmpPelvisPos.y + 0.72 * scale,
    bodyRadius: 0.31 * scale,
    handleDir,
  })

  // Apply solved Verlet link directions to Chain_1 -> Chain_2 -> FlailHead
  const bones: readonly [Object3D, Object3D, Object3D] = [chain1Bone, chain2Bone, headBone]
  for (let i = 0; i < 3; i++) {
    const a = phys.verlet.pos[i]
    const b = phys.verlet.pos[i + 1]
    _tmpTargetDir.set(b.x - a.x, b.y - a.y, b.z - a.z)
    if (_tmpTargetDir.lengthSq() > 1e-8) {
      _tmpTargetDir.normalize()
      alignBoneAxisToWorldDir(bones[i], phys.restDirs[i], _tmpTargetDir)
    }
  }

  // Sync Verlet anchor cleanly in case scale changed
  copyVec(phys.verlet.pos[0], _tmpP0)
}
