import { useEffect, useMemo, useRef, useState } from 'react'
import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three'
import type { Material, Object3D } from 'three'
import type { GraphicsQuality } from '../game/settings.ts'
import type { Season } from '../game/types.ts'
import {
  ENVIRONMENT_KIT_IDS,
  ENVIRONMENT_KIT_TRANSFORMS,
  SEASONAL_TREE_ARCHETYPE_BANDS,
  detectHeadlessTestRuntime,
  resolveAvailableLodPlan,
  resolveBuildingTierUrl,
  resolveTreeArchetypeForSeason,
  shouldUseProceduralBuildingFallback,
} from './buildingModels.ts'
import type {
  BuildingLodTier,
  EnvironmentKitId,
  NormalizedEnvironmentKitMeta,
  SeasonalTreeArchetype,
} from './buildingModels.ts'
import { CITADEL_AXIS_ROTATION_Y, TREE_PLACEMENTS } from './citadelLayout.ts'
import {
  computeGlbStreamPriority,
  isGlbLoadCancelledError,
  resolveGlbStreamPhase,
} from './glbLoadQueue.ts'
import {
  acquireBuildingGlbAsset,
  applyBuildingGlbState,
  citadelGlbLoadQueue,
  cloneBuildingGlbScene,
  disposeClonedGlbScene,
  loadEnvironmentManifest,
  releaseBuildingGlbAsset,
} from './glbLoader.ts'
import type { GlbLodStats } from './glbLoader.ts'

export interface EnvironmentKitTelemetry {
  kitId: EnvironmentKitId
  status: 'loading' | 'ready' | 'fallback' | 'missing' | 'error'
  activeTier: BuildingLodTier | null
  loadedTiers: BuildingLodTier[]
  disposedCount: number
  visibleMeshes: number
  totalMeshes: number
  visibleTriangles: number
  totalTriangles: number
  season: Season
  graphics: GraphicsQuality
  showSnow: boolean
  fallback: boolean
}

declare global {
  interface Window {
    __NGOALONG_ENV__?: Partial<Record<EnvironmentKitId, EnvironmentKitTelemetry>>
  }
}

function recordEnvTelemetry(entry: EnvironmentKitTelemetry): void {
  if (typeof window === 'undefined') return
  if (!window.__NGOALONG_ENV__) {
    window.__NGOALONG_ENV__ = {}
  }
  window.__NGOALONG_ENV__[entry.kitId] = entry
}

const NW_WILLOW_PLACEMENTS: ReadonlyArray<{
  localPos: readonly [number, number, number]
  scale: number
}> = [
  { localPos: [-14.1, 0.2, -3.6], scale: 1.05 },
  { localPos: [-14.0, 0.2, 4.5], scale: 0.98 },
  { localPos: [-14.2, 0.2, 11.4], scale: 1.08 },
]

function buildSubMeshByXBand(mesh: Mesh, minX: number, maxX: number, centerX: number): Mesh | null {
  mesh.updateMatrixWorld(true)
  const srcGeo = mesh.geometry
  const posAttr = srcGeo.getAttribute('position')
  if (!posAttr) return null
  const normAttr = srcGeo.getAttribute('normal')
  const uvAttr = srcGeo.getAttribute('uv')
  const indexAttr = srcGeo.index
  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3)

  const mat = mesh.matrixWorld
  const e = mat.elements
  const tx = (ix: number, iy: number, iz: number) => e[0] * ix + e[4] * iy + e[8] * iz + e[12]
  const ty = (ix: number, iy: number, iz: number) => e[1] * ix + e[5] * iy + e[9] * iz + e[13]
  const tz = (ix: number, iy: number, iz: number) => e[2] * ix + e[6] * iy + e[10] * iz + e[14]

  const outPos: number[] = []
  const outNorm: number[] = []
  const outUv: number[] = []

  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2

    const wx0 = tx(posAttr.getX(i0), posAttr.getY(i0), posAttr.getZ(i0))
    const wx1 = tx(posAttr.getX(i1), posAttr.getY(i1), posAttr.getZ(i1))
    const wx2 = tx(posAttr.getX(i2), posAttr.getY(i2), posAttr.getZ(i2))
    const cx = (wx0 + wx1 + wx2) / 3
    if (cx < minX || cx >= maxX) continue

    const indices = [i0, i1, i2]
    const wx = [wx0, wx1, wx2]
    for (let k = 0; k < 3; k++) {
      const idx = indices[k]
      const lx = posAttr.getX(idx)
      const ly = posAttr.getY(idx)
      const lz = posAttr.getZ(idx)
      outPos.push(wx[k] - centerX, ty(lx, ly, lz), tz(lx, ly, lz))
      if (normAttr) {
        outNorm.push(normAttr.getX(idx), normAttr.getY(idx), normAttr.getZ(idx))
      }
      if (uvAttr) {
        outUv.push(uvAttr.getX(idx), uvAttr.getY(idx))
      }
    }
  }

  if (outPos.length === 0) return null
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(outPos), 3))
  if (outNorm.length === outPos.length) {
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(outNorm), 3))
  } else {
    geo.computeVertexNormals()
  }
  if (outUv.length === (outPos.length / 3) * 2) {
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(outUv), 2))
  }

  const outMesh = new Mesh(geo, mesh.material)
  outMesh.name = mesh.name
  outMesh.castShadow = mesh.castShadow
  outMesh.receiveShadow = mesh.receiveShadow
  return outMesh
}

interface TreeArchetypeGroups {
  archetypes: Record<SeasonalTreeArchetype, Group>
  disposeGeos: () => void
}

function buildSeasonalTreeArchetypes(root: Object3D): TreeArchetypeGroups {
  root.updateMatrixWorld(true)
  const ownedGeos: BufferGeometry[] = []
  const archetypes = {
    cherry: new Group(),
    summer: new Group(),
    maple: new Group(),
    willow: new Group(),
  }

  const sourceMeshes: Mesh[] = []
  root.traverse((obj) => {
    if (obj instanceof Mesh) sourceMeshes.push(obj)
  })

  for (const band of SEASONAL_TREE_ARCHETYPE_BANDS) {
    for (const src of sourceMeshes) {
      const sub = buildSubMeshByXBand(src, band.minX, band.maxX, band.centerX)
      if (!sub) continue
      ownedGeos.push(sub.geometry)
      archetypes[band.archetype].add(sub)
    }
  }

  return {
    archetypes,
    disposeGeos: () => {
      for (const geo of ownedGeos) geo.dispose()
    },
  }
}

function populateOrchardGroup(
  target: Group,
  archetypes: Record<SeasonalTreeArchetype, Group>,
  season: Season,
  graphics: GraphicsQuality,
): void {
  while (target.children.length > 0) {
    target.remove(target.children[0])
  }

  const addTreeClone = (
    archetype: SeasonalTreeArchetype,
    pos: readonly [number, number, number],
    scale: number,
    rotY: number,
    isWorldCoords: boolean,
  ) => {
    const template = archetypes[archetype]
    if (template.children.length === 0) return
    const holder = new Group()
    if (isWorldCoords) {
      holder.position.set(pos[0], pos[1], pos[2])
    } else {
      holder.position.set(pos[0], pos[1], pos[2])
    }
    holder.rotation.set(0, rotY, 0)
    const s = scale * 0.62
    holder.scale.set(s, s, s)
    const cloned = template.clone(true)
    applyBuildingGlbState(cloned, {
      quality: graphics,
      season,
      showCourtyard: false,
      highlighted: false,
      selected: false,
    })
    holder.add(cloned)
    target.add(holder)
  }

  TREE_PLACEMENTS.forEach((tree, idx) => {
    const archetype = resolveTreeArchetypeForSeason(season, tree.variant)
    // Convert world coords back to Citadel axial frame by undoing -PI/4 rotation around +Y
    const cos = Math.cos(-CITADEL_AXIS_ROTATION_Y)
    const sin = Math.sin(-CITADEL_AXIS_ROTATION_Y)
    const lx = tree.pos[0] * cos + tree.pos[2] * sin
    const lz = -tree.pos[0] * sin + tree.pos[2] * cos
    addTreeClone(archetype, [lx, tree.pos[1], lz], tree.scale, (idx * 1.17) % (Math.PI * 2), false)
  })

  NW_WILLOW_PLACEMENTS.forEach((w, idx) => {
    addTreeClone('willow', w.localPos, w.scale, (idx * 1.7 + 0.4) % (Math.PI * 2), false)
  })
}

function disposeOwnedTreeMaterials(root: Object3D): void {
  const mats = new Set<Material>()
  root.traverse((obj) => {
    if (obj instanceof Mesh) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of list) mats.add(m)
    }
  })
  // Source materials belong to cloned kit root; orchard clone only reuses references
  void mats
}

export interface EnvironmentKitLoadReport {
  manifestResolved: boolean
  hasEnvManifest: boolean
  useFallback: boolean
  loadedKits: Readonly<Partial<Record<EnvironmentKitId, boolean>>>
}

interface MountedKitState {
  kitId: EnvironmentKitId
  url: string
  tier: BuildingLodTier
  root: Object3D
  stats: GlbLodStats
  treeArchetypes?: TreeArchetypeGroups
  orchardGroup?: Group
}

export function CitadelEnvironmentGlb({
  season,
  graphics,
  onStatusChange,
}: {
  season: Season
  graphics: GraphicsQuality
  onStatusChange?: (report: EnvironmentKitLoadReport) => void
}) {
  const [manifestState, setManifestState] = useState<{
    resolved: boolean
    kits: Partial<Record<EnvironmentKitId, NormalizedEnvironmentKitMeta>>
  }>({ resolved: false, kits: {} })
  const [mountedKits, setMountedKits] = useState<
    Partial<Record<EnvironmentKitId, MountedKitState>>
  >({})

  const mountedRefs = useRef<Partial<Record<EnvironmentKitId, MountedKitState>>>({})
  const loadedTiersRef = useRef<Partial<Record<EnvironmentKitId, BuildingLodTier[]>>>({})
  const disposedCountsRef = useRef<Partial<Record<EnvironmentKitId, number>>>({})
  const warnedMissingRef = useRef(false)
  const isHeadlessTest = useMemo(() => detectHeadlessTestRuntime(), [])

  const stateRef = useRef({ season, graphics })
  useEffect(() => {
    stateRef.current = { season, graphics }
  }, [season, graphics])

  // 1. Load /models/environment/manifest.json once
  useEffect(() => {
    let cancelled = false
    loadEnvironmentManifest()
      .then((entries) => {
        if (cancelled) return
        const map: Partial<Record<EnvironmentKitId, NormalizedEnvironmentKitMeta>> = {}
        for (const item of entries) {
          if (ENVIRONMENT_KIT_IDS.includes(item.id as EnvironmentKitId)) {
            map[item.id as EnvironmentKitId] = item
          }
        }
        setManifestState({ resolved: true, kits: map })
      })
      .catch(() => {
        if (cancelled) return
        setManifestState({ resolved: true, kits: {} })
      })
    return () => {
      cancelled = true
    }
  }, [])

  const presentKitIds = useMemo(
    () => ENVIRONMENT_KIT_IDS.filter((id) => Boolean(manifestState.kits[id])),
    [manifestState.kits],
  )
  const hasEnvManifest = presentKitIds.length > 0
  const useFallback =
    manifestState.resolved &&
    shouldUseProceduralBuildingFallback({
      hasManifestEntry: hasEnvManifest,
      loadFailed: false,
      isHeadlessTest,
    })

  // Notify parent so procedural duplicates are hidden when GLBs are present
  useEffect(() => {
    if (!onStatusChange) return
    const loadedMap: Partial<Record<EnvironmentKitId, boolean>> = {}
    for (const id of ENVIRONMENT_KIT_IDS) {
      loadedMap[id] = Boolean(mountedKits[id] || manifestState.kits[id])
    }
    onStatusChange({
      manifestResolved: manifestState.resolved,
      hasEnvManifest,
      useFallback,
      loadedKits: loadedMap,
    })
  }, [manifestState, mountedKits, hasEnvManifest, useFallback, onStatusChange])

  // Record missing/fallback status when manifest resolves without kits
  useEffect(() => {
    if (!manifestState.resolved || hasEnvManifest) return
    if (!useFallback && !warnedMissingRef.current) {
      warnedMissingRef.current = true
      console.warn(
        '[CitadelEnvironmentGlb] Missing environment GLB manifest kits. Run "pnpm pull:assets" to download environment assets.',
      )
    }
    for (const kitId of ENVIRONMENT_KIT_IDS) {
      recordEnvTelemetry({
        kitId,
        status: useFallback ? 'fallback' : 'missing',
        activeTier: null,
        loadedTiers: [],
        disposedCount: disposedCountsRef.current[kitId] ?? 0,
        visibleMeshes: 0,
        totalMeshes: 0,
        visibleTriangles: 0,
        totalTriangles: 0,
        season,
        graphics,
        showSnow: season === 'winter',
        fallback: useFallback,
      })
    }
  }, [manifestState.resolved, hasEnvManifest, useFallback, season, graphics])

  // 2. Progressive two-phase streaming across all 6 kits via shared bounded queue:
  //    Phase A: paint ALL kit low.glb assets first for instant Citadel frame.
  //    Phase B: halt in low mode; otherwise stream medium.glb / high.glb in priority order.
  useEffect(() => {
    if (!manifestState.resolved || presentKitIds.length === 0) return
    let cancelled = false
    const activeCancels = new Set<() => void>()

    const swapKitTier = async (
      kitId: EnvironmentKitId,
      tier: BuildingLodTier,
      kitIndex: number,
    ): Promise<void> => {
      const meta = manifestState.kits[kitId]
      if (!meta) return
      const url = resolveBuildingTierUrl(meta, tier)
      if (!url) return

      const existing = mountedRefs.current[kitId]
      if (existing && existing.url === url) {
        if (existing.orchardGroup && existing.treeArchetypes) {
          populateOrchardGroup(
            existing.orchardGroup,
            existing.treeArchetypes.archetypes,
            stateRef.current.season,
            stateRef.current.graphics,
          )
        } else {
          existing.stats = applyBuildingGlbState(existing.root, {
            quality: stateRef.current.graphics,
            season: stateRef.current.season,
            showCourtyard: false,
            highlighted: false,
            selected: false,
          })
        }
        recordEnvTelemetry({
          kitId,
          status: 'ready',
          activeTier: tier,
          loadedTiers: [...(loadedTiersRef.current[kitId] ?? [tier])],
          disposedCount: disposedCountsRef.current[kitId] ?? 0,
          ...existing.stats,
          season: stateRef.current.season,
          graphics: stateRef.current.graphics,
          showSnow: stateRef.current.season === 'winter',
          fallback: false,
        })
        return
      }

      const handle = citadelGlbLoadQueue.schedule({
        phase: resolveGlbStreamPhase(tier),
        priority: computeGlbStreamPriority('env-kit', kitIndex),
        run: async () => {
          if (cancelled) return
          const gltf = await acquireBuildingGlbAsset(url)
          if (cancelled) {
            releaseBuildingGlbAsset(url, true)
            return
          }

          const cloned = cloneBuildingGlbScene(gltf.scene)
          const stats = applyBuildingGlbState(cloned, {
            quality: stateRef.current.graphics,
            season: stateRef.current.season,
            showCourtyard: false,
            highlighted: false,
            selected: false,
          })

          let treeArchetypes: TreeArchetypeGroups | undefined
          let orchardGroup: Group | undefined
          if (kitId === 'seasonal-trees-kit') {
            treeArchetypes = buildSeasonalTreeArchetypes(cloned)
            orchardGroup = new Group()
            populateOrchardGroup(
              orchardGroup,
              treeArchetypes.archetypes,
              stateRef.current.season,
              stateRef.current.graphics,
            )
          }

          const latestExisting = mountedRefs.current[kitId]
          if (latestExisting) {
            if (latestExisting.orchardGroup) disposeOwnedTreeMaterials(latestExisting.orchardGroup)
            latestExisting.treeArchetypes?.disposeGeos()
            disposeClonedGlbScene(latestExisting.root)
            releaseBuildingGlbAsset(latestExisting.url, latestExisting.url !== url)
            disposedCountsRef.current[kitId] = (disposedCountsRef.current[kitId] ?? 0) + 1
          }

          const prevTiers = loadedTiersRef.current[kitId] ?? []
          if (!prevTiers.includes(tier)) {
            loadedTiersRef.current[kitId] = [...prevTiers, tier]
          }

          const next: MountedKitState = {
            kitId,
            url,
            tier,
            root: cloned,
            stats,
            treeArchetypes,
            orchardGroup,
          }
          mountedRefs.current[kitId] = next
          setMountedKits((prev) => ({ ...prev, [kitId]: next }))

          recordEnvTelemetry({
            kitId,
            status: 'ready',
            activeTier: tier,
            loadedTiers: [...(loadedTiersRef.current[kitId] ?? [tier])],
            disposedCount: disposedCountsRef.current[kitId] ?? 0,
            ...stats,
            season: stateRef.current.season,
            graphics: stateRef.current.graphics,
            showSnow: stateRef.current.season === 'winter',
            fallback: false,
          })
        },
      })

      activeCancels.add(handle.cancel)
      try {
        await handle.promise
      } finally {
        activeCancels.delete(handle.cancel)
      }
    }

    const run = async () => {
      // Phase A: Instant first paint — enqueue low.glb (plan[0]) for all kits
      await Promise.all(
        presentKitIds.map(async (kitId, idx) => {
          if (cancelled) return
          const meta = manifestState.kits[kitId]
          if (!meta) return
          const plan = resolveAvailableLodPlan(meta, graphics)
          if (!plan[0]) return
          try {
            await swapKitTier(kitId, plan[0], idx)
          } catch (err) {
            if (cancelled || isGlbLoadCancelledError(err)) return
            console.error(`[CitadelEnvironmentGlb] Failed loading ${kitId} (${plan[0]}):`, err)
            recordEnvTelemetry({
              kitId,
              status: 'error',
              activeTier: mountedRefs.current[kitId]?.tier ?? null,
              loadedTiers: [...(loadedTiersRef.current[kitId] ?? [])],
              disposedCount: disposedCountsRef.current[kitId] ?? 0,
              visibleMeshes: 0,
              totalMeshes: 0,
              visibleTriangles: 0,
              totalTriangles: 0,
              season: stateRef.current.season,
              graphics: stateRef.current.graphics,
              showSnow: stateRef.current.season === 'winter',
              fallback: false,
            })
          }
        }),
      )

      // Phase B: Halt in low mode; stream upgrades sequentially in priority order otherwise
      if (cancelled || graphics === 'low') return
      await Promise.all(
        presentKitIds.map(async (kitId, idx) => {
          if (cancelled) return
          const meta = manifestState.kits[kitId]
          if (!meta) return
          const plan = resolveAvailableLodPlan(meta, graphics)
          if (!plan[1]) return
          try {
            await swapKitTier(kitId, plan[1], idx)
          } catch (err) {
            if (cancelled || isGlbLoadCancelledError(err)) return
            console.error(`[CitadelEnvironmentGlb] Failed upgrading ${kitId} (${plan[1]}):`, err)
          }
        }),
      )
    }

    void run()
    return () => {
      cancelled = true
      for (const cancel of activeCancels) {
        cancel()
      }
      activeCancels.clear()
    }
  }, [manifestState, presentKitIds, graphics])

  // Final cleanup on unmount
  useEffect(() => {
    const refs = mountedRefs.current
    return () => {
      for (const kitId of ENVIRONMENT_KIT_IDS) {
        const current = refs[kitId]
        if (!current) continue
        if (current.orchardGroup) disposeOwnedTreeMaterials(current.orchardGroup)
        current.treeArchetypes?.disposeGeos()
        disposeClonedGlbScene(current.root)
        releaseBuildingGlbAsset(current.url, true)
        delete refs[kitId]
      }
    }
  }, [])

  // 3. Dynamically apply season/snow/tint updates to all mounted kits without reloading GLBs
  useEffect(() => {
    for (const kitId of ENVIRONMENT_KIT_IDS) {
      const current = mountedRefs.current[kitId]
      if (!current) continue
      if (current.orchardGroup && current.treeArchetypes) {
        populateOrchardGroup(
          current.orchardGroup,
          current.treeArchetypes.archetypes,
          season,
          graphics,
        )
      } else {
        current.stats = applyBuildingGlbState(current.root, {
          quality: graphics,
          season,
          showCourtyard: false,
          highlighted: false,
          selected: false,
        })
      }
      recordEnvTelemetry({
        kitId,
        status: 'ready',
        activeTier: current.tier,
        loadedTiers: [...(loadedTiersRef.current[kitId] ?? [current.tier])],
        disposedCount: disposedCountsRef.current[kitId] ?? 0,
        ...current.stats,
        season,
        graphics,
        showSnow: season === 'winter',
        fallback: false,
      })
    }
  }, [mountedKits, season, graphics])

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      {ENVIRONMENT_KIT_IDS.map((kitId) => {
        const kit = mountedKits[kitId]
        if (!kit) return null
        const transform = ENVIRONMENT_KIT_TRANSFORMS[kitId]
        const s = transform.scale ?? 1
        const objectToRender = kit.orchardGroup ?? kit.root
        return (
          <primitive
            key={kitId}
            object={objectToRender}
            position={[transform.position[0], transform.position[1], transform.position[2]]}
            rotation={[0, transform.rotationY ?? 0, 0]}
            scale={[s, s, s]}
          />
        )
      })}
    </group>
  )
}
