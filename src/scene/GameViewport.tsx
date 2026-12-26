import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, lazy, useMemo, useRef } from 'react'
import { GRAPHICS_PRESETS } from '../game/settings.ts'
import type { GraphicsQuality, Language } from '../game/settings.ts'
import type {
  BattleEvent,
  BattleResult,
  BuildingId,
  CombatUnitSnapshot,
  Season,
} from '../game/types.ts'
import type { UpgradePulse } from './CitadelAmbience.tsx'
import type { CharacterAnimationClip, CharacterClipVariant } from './characterModels.ts'
import type {
  CharacterModelStats,
  CharacterPlaybackState,
  CharacterScrubRequest,
} from './CharacterModel.tsx'
import {
  citadelGlbLoadQueue,
  computeAdaptiveRenderCooldownMs,
  isSoftwareWebGlRendererName,
} from './glbLoadQueue.ts'
import type { ActiveCutsceneState } from './skillCutscenes.ts'
import { DEFAULT_CITADEL_CAMERA } from './citadelLayout.ts'

const CitadelScene = lazy(() => import('./CitadelScene.tsx'))
const BattleArenaScene = lazy(() => import('./BattleArenaScene.tsx'))
const CharacterShowcaseScene = lazy(() => import('./CharacterShowcaseScene.tsx'))

function SoftwareRendererPacerInner({
  isHeavyScene,
  sceneKey,
}: {
  isHeavyScene: boolean
  sceneKey: string
}) {
  const hasRenderedRef = useRef(false)
  const dirtyRef = useRef(true)
  const lastSceneKeyRef = useRef(sceneKey)
  const lastCameraSigRef = useRef('')
  const lastRenderAtRef = useRef(-Infinity)
  const lastRafAtRef = useRef(-Infinity)
  const wasQueueBusyRef = useRef(false)

  useFrame((state) => {
    const now = performance.now()
    const rafDelta = lastRafAtRef.current === -Infinity ? 0 : now - lastRafAtRef.current
    lastRafAtRef.current = now

    if (lastSceneKeyRef.current !== sceneKey) {
      lastSceneKeyRef.current = sceneKey
      dirtyRef.current = true
    }

    if (!isHeavyScene) {
      const cooldown = rafDelta > 120 ? computeAdaptiveRenderCooldownMs(rafDelta, 250, 1000) : 250
      if (hasRenderedRef.current && now - lastRenderAtRef.current < cooldown) {
        return
      }
      hasRenderedRef.current = true
      lastRenderAtRef.current = now
      state.gl.render(state.scene, state.camera)
      return
    }

    const pos = state.camera.position
    const quat = state.camera.quaternion
    const cameraSig = `${Math.round(pos.x * 100)},${Math.round(pos.y * 100)},${Math.round(pos.z * 100)},${Math.round(quat.x * 100)},${Math.round(quat.y * 100)},${Math.round(quat.z * 100)}`
    if (lastCameraSigRef.current !== '' && lastCameraSigRef.current !== cameraSig) {
      dirtyRef.current = true
    }
    lastCameraSigRef.current = cameraSig

    const snap = citadelGlbLoadQueue.getSnapshot()
    const queueBusy =
      snap.activeLow + snap.activeUpgrade + snap.pendingLow + snap.pendingUpgrade > 0
    if (wasQueueBusyRef.current && !queueBusy) {
      dirtyRef.current = true
    }
    wasQueueBusyRef.current = queueBusy

    if (!hasRenderedRef.current) {
      hasRenderedRef.current = true
      dirtyRef.current = false
      lastRenderAtRef.current = now
      state.gl.render(state.scene, state.camera)
      return
    }

    if (!dirtyRef.current || queueBusy) {
      state.scene.updateMatrixWorld()
      state.camera.updateMatrixWorld()
      return
    }

    const cooldown = rafDelta > 120 ? computeAdaptiveRenderCooldownMs(rafDelta, 1000, 3000) : 1000
    if (now - lastRenderAtRef.current < cooldown) {
      state.scene.updateMatrixWorld()
      state.camera.updateMatrixWorld()
      return
    }

    dirtyRef.current = false
    lastRenderAtRef.current = now
    state.gl.render(state.scene, state.camera)
  }, 1)

  return null
}

function SoftwareRendererPacer({
  isHeavyScene,
  sceneKey,
}: {
  isHeavyScene: boolean
  sceneKey: string
}) {
  const gl = useThree((state) => state.gl)
  const isSoftware = useMemo(() => {
    try {
      const rawGl = gl.getContext()
      const debugExt = rawGl.getExtension('WEBGL_debug_renderer_info')
      const renderer = debugExt
        ? String(rawGl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '')
        : String(rawGl.getParameter(rawGl.RENDERER) ?? '')
      return isSoftwareWebGlRendererName(renderer)
    } catch {
      return false
    }
  }, [gl])
  if (!isSoftware) return null
  return <SoftwareRendererPacerInner isHeavyScene={isHeavyScene} sceneKey={sceneKey} />
}

export interface GameViewportProps {
  activeBattle: BattleResult | null
  graphics: GraphicsQuality
  language: Language
  season: Season
  buildings: Record<BuildingId, number>
  selectedBuilding: BuildingId | null
  focusBuilding: BuildingId | null
  upgradePulse: UpgradePulse | null
  mainHallCap: number
  silver: number
  onSelectBuilding: (id: BuildingId) => void
  autoRotate: boolean
  resetTrigger: number
  liveBattleUnits: CombatUnitSnapshot[]
  currentBattleEvent: BattleEvent | null
  isBattleFinished: boolean
  activeCutscene: ActiveCutsceneState | null
  impactShakeSeq: number
  impactIntensity: number
  showcaseOpen: boolean
  showcaseGlbPath: string | null
  showcaseClip: CharacterAnimationClip
  showcaseClipVariant: CharacterClipVariant
  showcaseLoop: boolean
  showcasePaused: boolean
  showcaseSpeed: number
  showcasePlaySeq: number
  showcaseScrubRequest: CharacterScrubRequest | null
  showcaseAutoRotate: boolean
  showcaseResetTrigger: number
  onShowcaseModelStats: (stats: CharacterModelStats) => void
  onShowcasePlaybackState: (state: CharacterPlaybackState) => void
}

export function GameViewport({
  activeBattle,
  graphics,
  language,
  season,
  buildings,
  selectedBuilding,
  focusBuilding,
  upgradePulse,
  mainHallCap,
  silver,
  onSelectBuilding,
  autoRotate,
  resetTrigger,
  liveBattleUnits,
  currentBattleEvent,
  isBattleFinished,
  activeCutscene,
  impactShakeSeq,
  impactIntensity,
  showcaseOpen,
  showcaseGlbPath,
  showcaseClip,
  showcaseClipVariant,
  showcaseLoop,
  showcasePaused,
  showcaseSpeed,
  showcasePlaySeq,
  showcaseScrubRequest,
  showcaseAutoRotate,
  showcaseResetTrigger,
  onShowcaseModelStats,
  onShowcasePlaybackState,
}: GameViewportProps) {
  const graphicsPreset = GRAPHICS_PRESETS[graphics]
  const sceneKey = `${activeBattle ? 'battle' : showcaseOpen ? 'showcase' : 'citadel'}|${season}|${graphics}|${selectedBuilding ?? ''}|${focusBuilding ?? ''}|${upgradePulse?.seq ?? 0}|${resetTrigger}`

  return (
    <Canvas
      shadows
      dpr={graphicsPreset.dpr}
      camera={{ position: DEFAULT_CITADEL_CAMERA, fov: 42, near: 0.2, far: 240 }}
    >
      <SoftwareRendererPacer isHeavyScene={!activeBattle && !showcaseOpen} sceneKey={sceneKey} />
      <Suspense fallback={null}>
        {activeBattle ? (
          <BattleArenaScene
            units={liveBattleUnits}
            currentEvent={currentBattleEvent}
            showPlates={!isBattleFinished}
            graphics={graphics}
            language={language}
            activeCutscene={activeCutscene}
            impactShakeSeq={impactShakeSeq}
            impactIntensity={impactIntensity}
          />
        ) : showcaseOpen ? (
          <CharacterShowcaseScene
            glbPath={showcaseGlbPath}
            clip={showcaseClip}
            clipVariant={showcaseClipVariant}
            loop={showcaseLoop}
            paused={showcasePaused}
            playbackSpeed={showcaseSpeed}
            playSeq={showcasePlaySeq}
            scrubRequest={showcaseScrubRequest}
            graphics={graphics}
            autoRotate={showcaseAutoRotate}
            resetTrigger={showcaseResetTrigger}
            onModelStats={onShowcaseModelStats}
            onPlaybackState={onShowcasePlaybackState}
          />
        ) : (
          <CitadelScene
            season={season}
            graphics={graphics}
            language={language}
            buildings={buildings}
            selectedBuilding={selectedBuilding}
            focusBuilding={focusBuilding}
            upgradePulse={upgradePulse}
            mainHallCap={mainHallCap}
            silver={silver}
            onSelectBuilding={onSelectBuilding}
            autoRotate={autoRotate}
            resetTrigger={resetTrigger}
          />
        )}
      </Suspense>
    </Canvas>
  )
}

export default GameViewport
