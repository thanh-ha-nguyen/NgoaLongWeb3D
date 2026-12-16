import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { AnimationMixer, LoopOnce } from 'three'
import type { AnimationAction, Object3D } from 'three'
import type { GraphicsQuality } from '../game/settings.ts'
import { isLoopingAnimationCategory, pickAnimationClipName } from './characterModels.ts'
import type { CharacterAnimationClip, CharacterClipVariant } from './characterModels.ts'
import { resetFlailChainPhysics, updateFlailChainPhysics } from './flailPhysics.ts'
import {
  advanceAnimationMixer,
  applyLodToGlbRoot,
  cloneGlbSceneWithMaterials,
  disposeClonedGlbScene,
  loadGlbAsset,
  updateHellfireMaterials,
} from './glbLoader.ts'

export interface CharacterModelStats {
  visibleMeshes: number
  totalMeshes: number
  visibleTriangles: number
  totalTriangles: number
  clipNames: string[]
}

export interface CharacterPlaybackState {
  clipName: string
  time: number
  duration: number
}

export interface CharacterScrubRequest {
  time: number
  seq: number
}

export interface CharacterModelProps {
  glbPath?: string | null
  clip?: CharacterAnimationClip
  clipVariant?: CharacterClipVariant
  loop?: boolean
  paused?: boolean
  playbackSpeed?: number
  playSeq?: number | string
  scrubRequest?: CharacterScrubRequest | null
  graphics?: GraphicsQuality
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number
  onModelStats?: (stats: CharacterModelStats) => void
  onPlaybackState?: (state: CharacterPlaybackState) => void
}

export function CharacterModel({
  glbPath = null,
  clip = 'Idle',
  clipVariant = 'random',
  loop = true,
  paused = false,
  playbackSpeed = 1,
  playSeq = 0,
  scrubRequest = null,
  graphics = 'high',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  onModelStats,
  onPlaybackState,
}: CharacterModelProps) {
  const [loadedScene, setLoadedScene] = useState<{ path: string; root: Object3D } | null>(null)
  const sceneRoot = glbPath && loadedScene?.path === glbPath ? loadedScene.root : null
  const sceneRef = useRef<Object3D | null>(null)
  const mixerRef = useRef<AnimationMixer | null>(null)
  const actionsRef = useRef<Map<string, AnimationAction>>(new Map())
  const activeActionRef = useRef<AnimationAction | null>(null)
  const activeClipNameRef = useRef<string | null>(null)
  const clipCategoryRef = useRef<CharacterAnimationClip>(clip)
  const clipVariantRef = useRef<CharacterClipVariant>(clipVariant)
  const loopRef = useRef<boolean>(loop)
  const clipNamesRef = useRef<string[]>([])
  const onModelStatsRef = useRef(onModelStats)
  const onPlaybackStateRef = useRef(onPlaybackState)
  const lastReportedFrameRef = useRef<string>('')
  const hellfireTimeRef = useRef<number>(0)

  useEffect(() => {
    clipCategoryRef.current = clip
    clipVariantRef.current = clipVariant
    loopRef.current = loop
  }, [clip, clipVariant, loop])
  const graphicsRef = useRef(graphics)

  useEffect(() => {
    onModelStatsRef.current = onModelStats
  }, [onModelStats])

  useEffect(() => {
    onPlaybackStateRef.current = onPlaybackState
  }, [onPlaybackState])

  useEffect(() => {
    graphicsRef.current = graphics
  }, [graphics])

  useEffect(() => {
    if (!glbPath) {
      return
    }
    let cancelled = false

    loadGlbAsset(glbPath)
      .then((gltf) => {
        if (cancelled) return
        const cloned = cloneGlbSceneWithMaterials(gltf.scene)
        const mixer = new AnimationMixer(cloned)
        const actions = new Map<string, AnimationAction>()
        const names: string[] = []

        for (const animClip of gltf.animations) {
          actions.set(animClip.name, mixer.clipAction(animClip))
          names.push(animClip.name)
        }

        const lodStats = applyLodToGlbRoot(cloned, graphicsRef.current)
        sceneRef.current = cloned
        mixerRef.current = mixer
        actionsRef.current = actions
        clipNamesRef.current = names
        activeActionRef.current = null
        setLoadedScene({ path: glbPath, root: cloned })

        onModelStatsRef.current?.({
          ...lodStats,
          clipNames: names,
        })
      })
      .catch((err) => {
        if (!cancelled) {
          console.error(`Failed to load GLB model (${glbPath}):`, err)
        }
      })

    return () => {
      cancelled = true
      if (mixerRef.current) {
        mixerRef.current.stopAllAction()
        mixerRef.current = null
      }
      actionsRef.current.clear()
      activeActionRef.current = null
      if (sceneRef.current) {
        disposeClonedGlbScene(sceneRef.current)
        sceneRef.current = null
      }
    }
  }, [glbPath])

  useEffect(() => {
    const root = sceneRef.current
    if (!root) return
    const lodStats = applyLodToGlbRoot(root, graphics)
    onModelStatsRef.current?.({
      ...lodStats,
      clipNames: clipNamesRef.current,
    })
  }, [graphics, sceneRoot])

  useEffect(() => {
    const mixer = mixerRef.current
    if (!mixer || !sceneRoot) return

    const chosenName =
      pickAnimationClipName(clipNamesRef.current, clip, clipVariant, activeClipNameRef.current) ??
      pickAnimationClipName(clipNamesRef.current, 'Idle', clipVariant, activeClipNameRef.current)
    const targetAction = chosenName ? (actionsRef.current.get(chosenName) ?? null) : null
    if (!targetAction || !chosenName) return

    const prevAction = activeActionRef.current
    if (prevAction && prevAction !== targetAction) {
      prevAction.fadeOut(0.14)
    }

    targetAction.reset()
    targetAction.enabled = true
    targetAction.setLoop(LoopOnce, 1)
    targetAction.clampWhenFinished = true
    targetAction.setEffectiveWeight(1)
    if (prevAction && prevAction !== targetAction) {
      targetAction.fadeIn(0.14)
    }
    targetAction.play()
    activeActionRef.current = targetAction
    activeClipNameRef.current = chosenName

    // Immediately sample the first pose even if paused
    advanceAnimationMixer(mixer, 0.001, 1)
    updateHellfireMaterials(sceneRef.current, hellfireTimeRef.current, 0)
    const duration = targetAction.getClip().duration
    lastReportedFrameRef.current = `${chosenName}:0`
    onPlaybackStateRef.current?.({
      clipName: chosenName,
      time: targetAction.time,
      duration,
    })
  }, [clip, clipVariant, playSeq, sceneRoot])

  useEffect(() => {
    const mixer = mixerRef.current
    const action = activeActionRef.current
    const clipName = activeClipNameRef.current
    if (!mixer || !action || !clipName || !scrubRequest) return

    const duration = action.getClip().duration
    const clamped = Math.max(0, Math.min(duration, scrubRequest.time))
    action.enabled = true
    action.paused = false
    action.time = clamped
    mixer.update(0)
    hellfireTimeRef.current = clamped
    updateHellfireMaterials(sceneRef.current, clamped, 0)
    resetFlailChainPhysics(sceneRef.current)
    const frameKey = `${clipName}:${Math.round(clamped * 24)}`
    lastReportedFrameRef.current = frameKey
    onPlaybackStateRef.current?.({
      clipName,
      time: clamped,
      duration,
    })
  }, [scrubRequest])

  useEffect(() => {
    const mixer = mixerRef.current
    if (!mixer) return

    const handleFinished = (event: { action?: AnimationAction }) => {
      if (event.action && activeActionRef.current && event.action !== activeActionRef.current) {
        return
      }
      const currentCategory = clipCategoryRef.current
      if (currentCategory === 'Death') {
        return
      }

      const shouldContinueLooping = isLoopingAnimationCategory(currentCategory) || loopRef.current
      const nextCategory: CharacterAnimationClip = shouldContinueLooping ? currentCategory : 'Idle'
      const nextName =
        pickAnimationClipName(
          clipNamesRef.current,
          nextCategory,
          clipVariantRef.current,
          activeClipNameRef.current,
        ) ??
        pickAnimationClipName(
          clipNamesRef.current,
          'Idle',
          clipVariantRef.current,
          activeClipNameRef.current,
        )
      const nextAction = nextName ? (actionsRef.current.get(nextName) ?? null) : null
      const current = activeActionRef.current
      if (!nextAction || !nextName) return

      if (current && current !== nextAction) {
        current.fadeOut(0.18)
      }
      nextAction.reset()
      nextAction.enabled = true
      nextAction.setLoop(LoopOnce, 1)
      nextAction.clampWhenFinished = true
      nextAction.setEffectiveWeight(1)
      if (current && current !== nextAction) {
        nextAction.fadeIn(0.18)
      }
      nextAction.play()
      activeActionRef.current = nextAction
      activeClipNameRef.current = nextName
    }

    mixer.addEventListener('finished', handleFinished)
    return () => {
      mixer.removeEventListener('finished', handleFinished)
    }
  }, [sceneRoot])

  useFrame((_, delta) => {
    if (!paused) {
      const clampedDelta = Math.min(0.1, Math.max(0, delta))
      const stepDelta = clampedDelta * playbackSpeed
      advanceAnimationMixer(mixerRef.current, delta, playbackSpeed)
      hellfireTimeRef.current += stepDelta
      updateHellfireMaterials(sceneRef.current, hellfireTimeRef.current, stepDelta)
      updateFlailChainPhysics(sceneRef.current, stepDelta)
      const action = activeActionRef.current
      const clipName = activeClipNameRef.current
      if (action && clipName) {
        const duration = action.getClip().duration
        const frameKey = `${clipName}:${Math.round(action.time * 24)}`
        if (frameKey !== lastReportedFrameRef.current) {
          lastReportedFrameRef.current = frameKey
          onPlaybackStateRef.current?.({
            clipName,
            time: action.time,
            duration,
          })
        }
      }
    }
  })

  if (!sceneRoot) return null

  return (
    <group position={position} rotation={rotation} scale={[scale, scale, scale]}>
      <primitive object={sceneRoot} />
    </group>
  )
}
