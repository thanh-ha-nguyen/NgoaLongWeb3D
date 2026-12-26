import type { BuildingLodTier } from './buildingModels.ts'

export type GlbStreamPhase = 'low' | 'upgrade'

export type GlbStreamAssetKind = 'hero' | 'env-kit' | 'core-building' | 'expansion-building'

export class GlbLoadCancelledError extends Error {
  readonly code = 'GLB_LOAD_CANCELLED'

  constructor(message = 'GLB load cancelled') {
    super(message)
    this.name = 'GlbLoadCancelledError'
  }
}

export function isGlbLoadCancelledError(err: unknown): err is GlbLoadCancelledError {
  return (
    err instanceof GlbLoadCancelledError ||
    (typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: unknown }).code === 'GLB_LOAD_CANCELLED')
  )
}

export function resolveGlbStreamPhase(tier: BuildingLodTier): GlbStreamPhase {
  return tier === 'low' ? 'low' : 'upgrade'
}

const ASSET_KIND_BASE_PRIORITY: Record<GlbStreamAssetKind, number> = {
  hero: 0,
  'env-kit': 100,
  'core-building': 200,
  'expansion-building': 300,
}

export function computeGlbStreamPriority(kind: GlbStreamAssetKind, order = 0): number {
  const safeOrder = Number.isFinite(order) ? Math.max(0, Math.floor(order)) : 0
  return ASSET_KIND_BASE_PRIORITY[kind] + safeOrder
}

export interface GlbLoadQueueOptions {
  maxLowConcurrency?: number
  maxUpgradeConcurrency?: number
  lowYieldMs?: number
  upgradeYieldMs?: number
  yieldFn?: (delayMs: number) => Promise<void>
}

export interface GlbScheduleTaskOptions<T> {
  phase: GlbStreamPhase
  priority: number
  run: () => Promise<T>
}

export interface GlbScheduledHandle<T> {
  promise: Promise<T>
  cancel: () => void
}

export interface GlbLoadQueueSnapshot {
  activeLow: number
  activeUpgrade: number
  pendingLow: number
  pendingUpgrade: number
}

const SOFTWARE_WEBGL_RENDERER_PATTERN =
  /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i

export function isSoftwareWebGlRendererName(renderer: string | null | undefined): boolean {
  if (typeof renderer !== 'string' || renderer.trim() === '') return false
  return SOFTWARE_WEBGL_RENDERER_PATTERN.test(renderer)
}

export function computeAdaptiveRenderCooldownMs(
  lastRafDeltaMs: number,
  minCooldownMs = 450,
  maxCooldownMs = 2000,
): number {
  const safeDelta = Number.isFinite(lastRafDeltaMs) ? Math.max(0, lastRafDeltaMs) : 0
  return Math.min(maxCooldownMs, Math.max(minCooldownMs, Math.round(safeDelta * 1.5)))
}

export interface GlbLoadQueue {
  schedule: <T>(options: GlbScheduleTaskOptions<T>) => GlbScheduledHandle<T>
  getSnapshot: () => GlbLoadQueueSnapshot
  clearPending: () => void
  subscribe: (listener: () => void) => () => void
}

interface InternalQueueEntry {
  seq: number
  phase: GlbStreamPhase
  priority: number
  cancelled: boolean
  started: boolean
  run: () => Promise<unknown>
  resolve: (value: unknown) => void
  reject: (reason: unknown) => void
}

function defaultYield(delayMs: number): Promise<void> {
  if (delayMs <= 0) return Promise.resolve()
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs)
  })
}

function insertSorted(queue: InternalQueueEntry[], entry: InternalQueueEntry): void {
  let idx = queue.length
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i]
    if (entry.priority < cur.priority || (entry.priority === cur.priority && entry.seq < cur.seq)) {
      idx = i
      break
    }
  }
  queue.splice(idx, 0, entry)
}

export function createGlbLoadQueue(options: GlbLoadQueueOptions = {}): GlbLoadQueue {
  const maxLowConcurrency = Math.max(1, Math.floor(options.maxLowConcurrency ?? 3))
  const maxUpgradeConcurrency = Math.max(1, Math.floor(options.maxUpgradeConcurrency ?? 1))
  const lowYieldMs = Math.max(0, options.lowYieldMs ?? 0)
  const upgradeYieldMs = Math.max(0, options.upgradeYieldMs ?? 48)
  const yieldFn = options.yieldFn ?? defaultYield

  const lowQueue: InternalQueueEntry[] = []
  const upgradeQueue: InternalQueueEntry[] = []
  const listeners = new Set<() => void>()
  let activeLow = 0
  let activeUpgrade = 0
  let lowYielding = false
  let upgradeYielding = false
  let nextSeq = 0

  const notifyListeners = () => {
    for (const listener of listeners) {
      listener()
    }
  }

  const startEntry = (entry: InternalQueueEntry) => {
    entry.started = true
    if (entry.phase === 'low') {
      activeLow += 1
    } else {
      activeUpgrade += 1
    }

    let taskPromise: Promise<unknown>
    try {
      taskPromise = entry.run()
    } catch (err) {
      taskPromise = Promise.reject(err)
    }

    const onDone = (succeeded: boolean) => {
      if (succeeded && !entry.cancelled) {
        notifyListeners()
      }
      if (entry.phase === 'low') {
        activeLow = Math.max(0, activeLow - 1)
        if (lowYieldMs > 0 && lowQueue.length > 0 && !lowYielding) {
          lowYielding = true
          void yieldFn(lowYieldMs).finally(() => {
            lowYielding = false
            pump()
          })
          return
        }
      } else {
        activeUpgrade = Math.max(0, activeUpgrade - 1)
        if (
          upgradeYieldMs > 0 &&
          upgradeQueue.length > 0 &&
          lowQueue.length === 0 &&
          activeLow === 0 &&
          !upgradeYielding
        ) {
          upgradeYielding = true
          void yieldFn(upgradeYieldMs).finally(() => {
            upgradeYielding = false
            pump()
          })
          return
        }
      }
      pump()
    }

    void taskPromise.then(
      (value) => {
        if (entry.cancelled) {
          entry.reject(new GlbLoadCancelledError())
        } else {
          entry.resolve(value)
        }
        onDone(true)
      },
      (err) => {
        if (entry.cancelled) {
          entry.reject(new GlbLoadCancelledError())
        } else {
          entry.reject(err)
        }
        onDone(false)
      },
    )
  }

  const pump = () => {
    while (!lowYielding && activeLow < maxLowConcurrency && lowQueue.length > 0) {
      const next = lowQueue.shift()
      if (!next || next.cancelled) continue
      startEntry(next)
    }

    if (activeLow > 0 || lowQueue.length > 0 || upgradeYielding) {
      return
    }

    while (activeUpgrade < maxUpgradeConcurrency && upgradeQueue.length > 0) {
      const next = upgradeQueue.shift()
      if (!next || next.cancelled) continue
      startEntry(next)
    }
  }

  const schedule = <T>(taskOptions: GlbScheduleTaskOptions<T>): GlbScheduledHandle<T> => {
    let resolveFn!: (value: unknown) => void
    let rejectFn!: (reason: unknown) => void

    const promise = new Promise<T>((resolve, reject) => {
      resolveFn = resolve as (value: unknown) => void
      rejectFn = reject
    })

    const entry: InternalQueueEntry = {
      seq: nextSeq++,
      phase: taskOptions.phase,
      priority: taskOptions.priority,
      cancelled: false,
      started: false,
      run: taskOptions.run,
      resolve: resolveFn,
      reject: rejectFn,
    }

    const targetQueue = entry.phase === 'low' ? lowQueue : upgradeQueue
    insertSorted(targetQueue, entry)
    pump()

    const cancel = () => {
      if (entry.cancelled) return
      entry.cancelled = true
      if (!entry.started) {
        const idx = targetQueue.indexOf(entry)
        if (idx !== -1) {
          targetQueue.splice(idx, 1)
        }
        entry.reject(new GlbLoadCancelledError())
        pump()
      }
    }

    return { promise, cancel }
  }

  const clearPending = () => {
    while (lowQueue.length > 0) {
      const entry = lowQueue.shift()
      if (!entry || entry.cancelled) continue
      entry.cancelled = true
      entry.reject(new GlbLoadCancelledError())
    }
    while (upgradeQueue.length > 0) {
      const entry = upgradeQueue.shift()
      if (!entry || entry.cancelled) continue
      entry.cancelled = true
      entry.reject(new GlbLoadCancelledError())
    }
  }

  const getSnapshot = (): GlbLoadQueueSnapshot => ({
    activeLow,
    activeUpgrade,
    pendingLow: lowQueue.length,
    pendingUpgrade: upgradeQueue.length,
  })

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  return { schedule, getSnapshot, clearPending, subscribe }
}

export const citadelGlbLoadQueue = createGlbLoadQueue({
  maxLowConcurrency: 3,
  maxUpgradeConcurrency: 1,
  lowYieldMs: 12,
  upgradeYieldMs: 120,
})
