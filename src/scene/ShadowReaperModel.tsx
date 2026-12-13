import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { AnimationMixer, LoopOnce } from 'three'
import type { AnimationAction, Object3D } from 'three'
import type { GraphicsQuality } from '../game/settings.ts'
import {
  CHARACTER_MODELS,
  isLoopingAnimationCategory,
  pickRandomAnimationClipName,
} from './characterModels.ts'
import type { CharacterAnimationClip } from './characterModels.ts'
import {
  advanceAnimationMixer,
  applyLodToGlbRoot,
  cloneGlbSceneWithMaterials,
  disposeClonedGlbScene,
  loadGlbAsset,
} from './glbLoader.ts'

export interface CharacterModelStats {
  visibleMeshes: number
  totalMeshes: number
  clipNames: string[]
}

export interface ShadowReaperModelProps {
  glbPath?: string
  clip?: CharacterAnimationClip
  loop?: boolean
  paused?: boolean
  playbackSpeed?: number
  playSeq?: number | string
  graphics?: GraphicsQuality
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number
  onModelStats?: (stats: CharacterModelStats) => void
}

export function ShadowReaperModel({
  glbPath = CHARACTER_MODELS['shadow-reaper'].glbPath,
  clip = 'Idle',
  loop = true,
  paused = false,
  playbackSpeed = 1,
  playSeq = 0,
  graphics = 'high',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  onModelStats,
}: ShadowReaperModelProps) {
  const [sceneRoot, setSceneRoot] = useState<Object3D | null>(null)
  const sceneRef = useRef<Object3D | null>(null)
  const mixerRef = useRef<AnimationMixer | null>(null)
  const actionsRef = useRef<Map<string, AnimationAction>>(new Map())
  const activeActionRef = useRef<AnimationAction | null>(null)
  const activeClipNameRef = useRef<string | null>(null)
  const clipCategoryRef = useRef<CharacterAnimationClip>(clip)
  const loopRef = useRef<boolean>(loop)
  const clipNamesRef = useRef<string[]>([])
  const onModelStatsRef = useRef(onModelStats)

  useEffect(() => {
    clipCategoryRef.current = clip
    loopRef.current = loop
  }, [clip, loop])
  const graphicsRef = useRef(graphics)

  useEffect(() => {
    onModelStatsRef.current = onModelStats
  }, [onModelStats])

  useEffect(() => {
    graphicsRef.current = graphics
  }, [graphics])

  useEffect(() => {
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
        setSceneRoot(cloned)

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
      pickRandomAnimationClipName(clipNamesRef.current, clip, activeClipNameRef.current) ??
      pickRandomAnimationClipName(clipNamesRef.current, 'Idle', activeClipNameRef.current)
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
    targetAction.fadeIn(prevAction && prevAction !== targetAction ? 0.14 : 0.04)
    targetAction.play()
    activeActionRef.current = targetAction
    activeClipNameRef.current = chosenName

    // Immediately sample the first pose even if paused
    advanceAnimationMixer(mixer, 0.001, 1)
  }, [clip, loop, playSeq, sceneRoot])

  useEffect(() => {
    const mixer = mixerRef.current
    if (!mixer) return

    const handleFinished = () => {
      const currentCategory = clipCategoryRef.current
      if (currentCategory === 'Death') {
        return
      }

      const shouldContinueLooping = isLoopingAnimationCategory(currentCategory) || loopRef.current
      const nextCategory: CharacterAnimationClip = shouldContinueLooping ? currentCategory : 'Idle'
      const nextName =
        pickRandomAnimationClipName(
          clipNamesRef.current,
          nextCategory,
          activeClipNameRef.current,
        ) ?? pickRandomAnimationClipName(clipNamesRef.current, 'Idle', activeClipNameRef.current)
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
      nextAction.fadeIn(current && current !== nextAction ? 0.18 : 0.02)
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
      advanceAnimationMixer(mixerRef.current, delta, playbackSpeed)
    }
  })

  if (!sceneRoot) return null

  return (
    <group position={position} rotation={rotation} scale={[scale, scale, scale]}>
      <primitive object={sceneRoot} />
    </group>
  )
}
