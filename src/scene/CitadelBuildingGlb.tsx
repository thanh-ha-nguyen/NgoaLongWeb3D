import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Object3D } from 'three'
import type { GraphicsQuality, Language } from '../game/settings.ts'
import type { BuildingId, Season } from '../game/types.ts'
import {
  detectHeadlessTestRuntime,
  resolveAvailableLodPlan,
  resolveBuildingTierUrl,
  shouldUseProceduralBuildingFallback,
} from './buildingModels.ts'
import type { BuildingLodTier, NormalizedBuildingModelMeta } from './buildingModels.ts'
import { BuildingBounceGroup, BuildingTag, SelectionRing } from './CitadelBuildingParts.tsx'
import { CITADEL_AXIS_ROTATION_Y } from './citadelLayout.ts'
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
  loadBuildingManifest,
  releaseBuildingGlbAsset,
} from './glbLoader.ts'
import type { GlbLodStats } from './glbLoader.ts'

export interface BuildingGlbTelemetry {
  modelId: string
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
  showCourtyard: boolean
  fallback: boolean
}

declare global {
  interface Window {
    __NGOALONG_BUILDINGS__?: Record<string, BuildingGlbTelemetry>
  }
}

function recordBuildingTelemetry(entry: BuildingGlbTelemetry): void {
  if (typeof window === 'undefined') return
  if (!window.__NGOALONG_BUILDINGS__) {
    window.__NGOALONG_BUILDINGS__ = {}
  }
  window.__NGOALONG_BUILDINGS__[entry.modelId] = entry
}

export interface ProgressiveBuildingGlbProps {
  modelId: string
  buildingId?: BuildingId
  level?: number
  position: readonly [number, number, number]
  rotationY?: number
  scale?: number | readonly [number, number, number]
  modelOffset?: readonly [number, number, number]
  season: Season
  graphics: GraphicsQuality
  showCourtyard?: boolean
  showSnow?: boolean
  selected?: boolean
  canUpgrade?: boolean
  upgradeSeq?: number
  language?: Language
  selectionRadius?: number
  ringSegments?: number
  tagHeight?: number
  onSelect?: () => void
  children?: ReactNode
  fallback?: ReactNode
}

interface MountedBuildingTier {
  modelId: string
  url: string
  tier: BuildingLodTier
  root: Object3D
  stats: GlbLodStats
}

export function ProgressiveBuildingGlb({
  modelId,
  buildingId,
  level,
  position,
  rotationY = CITADEL_AXIS_ROTATION_Y,
  scale = 1,
  modelOffset = [0, 0, 0],
  season,
  graphics,
  showCourtyard = false,
  showSnow,
  selected = false,
  canUpgrade = false,
  upgradeSeq = 0,
  language = 'vi',
  selectionRadius = 2.6,
  ringSegments = 40,
  tagHeight = 4.25,
  onSelect,
  children,
  fallback = null,
}: ProgressiveBuildingGlbProps) {
  const [hovered, setHovered] = useState(false)
  const [manifestState, setManifestState] = useState<{
    resolved: boolean
    entry: NormalizedBuildingModelMeta | null
  }>({ resolved: false, entry: null })
  const [mountedTier, setMountedTier] = useState<MountedBuildingTier | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)

  const activeTierRef = useRef<MountedBuildingTier | null>(null)
  const loadedTiersRef = useRef<BuildingLodTier[]>([])
  const disposedCountRef = useRef(0)
  const warnedMissingRef = useRef(false)

  const effectiveShowSnow = showSnow ?? season === 'winter'
  const highlighted = selected || hovered
  const isHeadlessTest = useMemo(() => detectHeadlessTestRuntime(), [])

  const scaleTuple = useMemo<readonly [number, number, number]>(
    () => (typeof scale === 'number' ? [scale, scale, scale] : scale),
    [scale],
  )

  const visualOptionsRef = useRef({
    quality: graphics,
    season,
    showCourtyard,
    showSnow: effectiveShowSnow,
    highlighted,
    selected,
  })

  useEffect(() => {
    visualOptionsRef.current = {
      quality: graphics,
      season,
      showCourtyard,
      showSnow: effectiveShowSnow,
      highlighted,
      selected,
    }
  }, [graphics, season, showCourtyard, effectiveShowSnow, highlighted, selected])

  // 1. Resolve building entry from /models/buildings/manifest.json
  useEffect(() => {
    let cancelled = false
    loadBuildingManifest()
      .then((entries) => {
        if (cancelled) return
        const found = entries.find((item) => item.id === modelId) ?? null
        setManifestState({ resolved: true, entry: found })
      })
      .catch(() => {
        if (cancelled) return
        setManifestState({ resolved: true, entry: null })
      })
    return () => {
      cancelled = true
    }
  }, [modelId])

  const manifestEntry = manifestState.entry
  const useFallback =
    manifestState.resolved &&
    shouldUseProceduralBuildingFallback({
      hasManifestEntry: manifestEntry !== null,
      loadFailed,
      isHeadlessTest,
    })

  // Record missing/fallback status once manifest resolves without entry
  useEffect(() => {
    if (!manifestState.resolved || manifestEntry !== null) return
    if (useFallback) {
      recordBuildingTelemetry({
        modelId,
        status: 'fallback',
        activeTier: null,
        loadedTiers: [],
        disposedCount: disposedCountRef.current,
        visibleMeshes: 0,
        totalMeshes: 0,
        visibleTriangles: 0,
        totalTriangles: 0,
        season,
        graphics,
        showSnow: effectiveShowSnow,
        showCourtyard,
        fallback: true,
      })
    } else {
      if (!warnedMissingRef.current) {
        warnedMissingRef.current = true
        console.warn(
          `[ProgressiveBuildingGlb] No local GLB manifest entry for "${modelId}". Run "pnpm pull:assets" to download building assets.`,
        )
      }
      recordBuildingTelemetry({
        modelId,
        status: 'missing',
        activeTier: null,
        loadedTiers: [],
        disposedCount: disposedCountRef.current,
        visibleMeshes: 0,
        totalMeshes: 0,
        visibleTriangles: 0,
        totalTriangles: 0,
        season,
        graphics,
        showSnow: effectiveShowSnow,
        showCourtyard,
        fallback: false,
      })
    }
  }, [
    manifestState.resolved,
    manifestEntry,
    useFallback,
    modelId,
    season,
    graphics,
    effectiveShowSnow,
    showCourtyard,
  ])

  // 2. Progressive streaming: paint low.glb immediately, halt in low mode, or hot-swap medium/high
  useEffect(() => {
    if (!manifestEntry) return
    const plan = resolveAvailableLodPlan(manifestEntry, graphics)
    if (plan.length === 0) return

    let cancelled = false
    let cancelActiveTask: (() => void) | null = null
    const streamPriority =
      modelId === 'main-hall'
        ? computeGlbStreamPriority('hero', 0)
        : buildingId !== undefined
          ? computeGlbStreamPriority('core-building', 0)
          : computeGlbStreamPriority('expansion-building', 0)

    const swapInTier = async (tier: BuildingLodTier): Promise<boolean> => {
      const url = resolveBuildingTierUrl(manifestEntry, tier)
      if (!url) return false

      // Skip reload if the exact same tier & model are already mounted
      if (activeTierRef.current?.modelId === modelId && activeTierRef.current.url === url) {
        const stats = applyBuildingGlbState(activeTierRef.current.root, visualOptionsRef.current)
        activeTierRef.current.stats = stats
        recordBuildingTelemetry({
          modelId,
          status: 'ready',
          activeTier: tier,
          loadedTiers: [...loadedTiersRef.current],
          disposedCount: disposedCountRef.current,
          ...stats,
          season: visualOptionsRef.current.season,
          graphics: visualOptionsRef.current.quality,
          showSnow: visualOptionsRef.current.showSnow,
          showCourtyard: visualOptionsRef.current.showCourtyard,
          fallback: false,
        })
        return true
      }

      const handle = citadelGlbLoadQueue.schedule({
        phase: resolveGlbStreamPhase(tier),
        priority: streamPriority,
        run: async () => {
          if (cancelled) return false
          const gltf = await acquireBuildingGlbAsset(url)
          if (cancelled) {
            releaseBuildingGlbAsset(url, true)
            return false
          }

          const cloned = cloneBuildingGlbScene(gltf.scene)
          const stats = applyBuildingGlbState(cloned, visualOptionsRef.current)

          // Dispose superseded tier instance materials & evict superseded tier GPU buffers
          const prev = activeTierRef.current
          if (prev) {
            disposeClonedGlbScene(prev.root)
            releaseBuildingGlbAsset(prev.url, prev.url !== url)
            disposedCountRef.current += 1
          }

          if (!loadedTiersRef.current.includes(tier)) {
            loadedTiersRef.current = [...loadedTiersRef.current, tier]
          }

          const next: MountedBuildingTier = { modelId, url, tier, root: cloned, stats }
          activeTierRef.current = next
          setLoadFailed(false)
          setMountedTier(next)

          recordBuildingTelemetry({
            modelId,
            status: 'ready',
            activeTier: tier,
            loadedTiers: [...loadedTiersRef.current],
            disposedCount: disposedCountRef.current,
            ...stats,
            season: visualOptionsRef.current.season,
            graphics: visualOptionsRef.current.quality,
            showSnow: visualOptionsRef.current.showSnow,
            showCourtyard: visualOptionsRef.current.showCourtyard,
            fallback: false,
          })
          return true
        },
      })

      cancelActiveTask = handle.cancel
      try {
        return await handle.promise
      } finally {
        if (cancelActiveTask === handle.cancel) {
          cancelActiveTask = null
        }
      }
    }

    const run = async () => {
      try {
        const firstTier = plan[0]
        if (firstTier) {
          const ok = await swapInTier(firstTier)
          if (!ok || cancelled) return
        }
        const upgradeTier = plan[1]
        if (upgradeTier && !cancelled) {
          await swapInTier(upgradeTier)
        }
      } catch (err) {
        if (cancelled || isGlbLoadCancelledError(err)) return
        console.error(`[ProgressiveBuildingGlb] Failed to load building GLB "${modelId}":`, err)
        setLoadFailed(true)
        recordBuildingTelemetry({
          modelId,
          status: 'error',
          activeTier: activeTierRef.current?.tier ?? null,
          loadedTiers: [...loadedTiersRef.current],
          disposedCount: disposedCountRef.current,
          visibleMeshes: 0,
          totalMeshes: 0,
          visibleTriangles: 0,
          totalTriangles: 0,
          season: visualOptionsRef.current.season,
          graphics: visualOptionsRef.current.quality,
          showSnow: visualOptionsRef.current.showSnow,
          showCourtyard: visualOptionsRef.current.showCourtyard,
          fallback: false,
        })
      }
    }

    void run()

    return () => {
      cancelled = true
      cancelActiveTask?.()
      cancelActiveTask = null
    }
  }, [manifestEntry, modelId, buildingId, graphics])

  // Re-apply visual state (season tint, snow, courtyard) when visual options change without re-fetching GLB
  useEffect(() => {
    const cur = activeTierRef.current
    if (!cur) return
    const stats = applyBuildingGlbState(cur.root, visualOptionsRef.current)
    cur.stats = stats
    recordBuildingTelemetry({
      modelId,
      status: 'ready',
      activeTier: cur.tier,
      loadedTiers: [...loadedTiersRef.current],
      disposedCount: disposedCountRef.current,
      ...stats,
      season: visualOptionsRef.current.season,
      graphics: visualOptionsRef.current.quality,
      showSnow: visualOptionsRef.current.showSnow,
      showCourtyard: visualOptionsRef.current.showCourtyard,
      fallback: false,
    })
  }, [season, effectiveShowSnow, showCourtyard, highlighted, modelId])

  // Final cleanup on unmount (and safe under React 19 StrictMode via delayed ref eviction)
  useEffect(() => {
    return () => {
      const current = activeTierRef.current
      if (current) {
        disposeClonedGlbScene(current.root)
        releaseBuildingGlbAsset(current.url, true)
        activeTierRef.current = null
      }
    }
  }, [])

  // 3. Dynamically sync season/snow/courtyard/hover/selection changes onto mounted GLB
  useEffect(() => {
    const current = activeTierRef.current
    if (!current || current.modelId !== modelId) return
    const stats = applyBuildingGlbState(current.root, {
      quality: graphics,
      season,
      showCourtyard,
      showSnow: effectiveShowSnow,
      highlighted,
      selected,
    })
    current.stats = stats
    recordBuildingTelemetry({
      modelId,
      status: 'ready',
      activeTier: current.tier,
      loadedTiers: [...loadedTiersRef.current],
      disposedCount: disposedCountRef.current,
      ...stats,
      season,
      graphics,
      showSnow: effectiveShowSnow,
      showCourtyard,
      fallback: false,
    })
  }, [
    mountedTier,
    modelId,
    graphics,
    season,
    showCourtyard,
    effectiveShowSnow,
    highlighted,
    selected,
  ])

  const activeRoot = mountedTier && mountedTier.modelId === modelId ? mountedTier.root : null

  return (
    <group
      position={[position[0], position[1], position[2]]}
      rotation={[0, rotationY, 0]}
      onClick={
        onSelect
          ? (e) => {
              e.stopPropagation()
              onSelect()
            }
          : undefined
      }
      onPointerOver={
        onSelect
          ? (e) => {
              e.stopPropagation()
              setHovered(true)
              document.body.style.cursor = 'pointer'
            }
          : undefined
      }
      onPointerOut={
        onSelect
          ? () => {
              setHovered(false)
              document.body.style.cursor = 'auto'
            }
          : undefined
      }
    >
      {onSelect && (
        <SelectionRing
          radius={selectionRadius}
          active={selected}
          hovered={hovered}
          ringSegments={ringSegments}
        />
      )}

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {activeRoot ? (
          <>
            <primitive
              object={activeRoot}
              position={[modelOffset[0], modelOffset[1], modelOffset[2]]}
              scale={[scaleTuple[0], scaleTuple[1], scaleTuple[2]]}
            />
            {children}
          </>
        ) : useFallback ? (
          fallback
        ) : null}
      </BuildingBounceGroup>

      {buildingId !== undefined && level !== undefined && (
        <BuildingTag
          id={buildingId}
          level={level}
          selected={selected}
          canUpgrade={canUpgrade}
          height={tagHeight}
          language={language}
        />
      )}
    </group>
  )
}
