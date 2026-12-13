import { Canvas } from '@react-three/fiber'
import { Suspense, lazy } from 'react'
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
import type { CharacterAnimationClip } from './characterModels.ts'
import type { CharacterModelStats } from './ShadowReaperModel.tsx'
import type { ActiveCutsceneState } from './skillCutscenes.ts'

const CitadelScene = lazy(() => import('./CitadelScene.tsx'))
const BattleArenaScene = lazy(() => import('./BattleArenaScene.tsx'))
const CharacterShowcaseScene = lazy(() => import('./CharacterShowcaseScene.tsx'))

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
  showcaseLoop: boolean
  showcasePaused: boolean
  showcaseSpeed: number
  showcasePlaySeq: number
  showcaseAutoRotate: boolean
  showcaseResetTrigger: number
  onShowcaseModelStats: (stats: CharacterModelStats) => void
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
  showcaseLoop,
  showcasePaused,
  showcaseSpeed,
  showcasePlaySeq,
  showcaseAutoRotate,
  showcaseResetTrigger,
  onShowcaseModelStats,
}: GameViewportProps) {
  const graphicsPreset = GRAPHICS_PRESETS[graphics]

  return (
    <Canvas
      shadows
      dpr={graphicsPreset.dpr}
      camera={{ position: [-14.6, 13.6, 15.6], fov: 42, near: 0.1, far: 120 }}
    >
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
            loop={showcaseLoop}
            paused={showcasePaused}
            playbackSpeed={showcaseSpeed}
            playSeq={showcasePlaySeq}
            graphics={graphics}
            autoRotate={showcaseAutoRotate}
            resetTrigger={showcaseResetTrigger}
            onModelStats={onShowcaseModelStats}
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
