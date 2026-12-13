import { GRAPHICS_PRESETS } from '../game/settings.ts'
import type { GraphicsQuality, Language } from '../game/settings.ts'
import { getCopy, pickLocalized } from '../game/i18n.ts'
import { CHARACTER_ANIMATION_CLIPS, resolveShowcaseModelMeta } from '../scene/characterModels.ts'
import type { CharacterAnimationClip, PublicGlbModelEntry } from '../scene/characterModels.ts'
import type { CharacterModelStats } from '../scene/ShadowReaperModel.tsx'

export interface CharacterShowcaseHUDProps {
  language: Language
  graphics: GraphicsQuality
  availableModels: ReadonlyArray<PublicGlbModelEntry>
  selectedModelId: string
  clip: CharacterAnimationClip
  loop: boolean
  paused: boolean
  playbackSpeed: number
  autoRotate: boolean
  modelStats: CharacterModelStats
  onSelectModel: (modelId: string) => void
  onSelectClip: (clip: CharacterAnimationClip) => void
  onTogglePaused: () => void
  onToggleLoop: () => void
  onCycleSpeed: () => void
  onChangeGraphics: (quality: GraphicsQuality) => void
  onToggleAutoRotate: () => void
  onResetCamera: () => void
  onLaunchBattleDemo: () => void
  onClose: () => void
}

const LOD_TIERS: ReadonlyArray<GraphicsQuality> = ['high', 'medium', 'low']

export function CharacterShowcaseHUD({
  language,
  graphics,
  availableModels,
  selectedModelId,
  clip,
  loop,
  paused,
  playbackSpeed,
  autoRotate,
  modelStats,
  onSelectModel,
  onSelectClip,
  onTogglePaused,
  onToggleLoop,
  onCycleSpeed,
  onChangeGraphics,
  onToggleAutoRotate,
  onResetCamera,
  onLaunchBattleDemo,
  onClose,
}: CharacterShowcaseHUDProps) {
  const copy = getCopy(language)
  const selectedEntry =
    availableModels.find((m) => m.id === selectedModelId) ?? availableModels[0] ?? null
  const modelDef = selectedEntry ? resolveShowcaseModelMeta(selectedEntry) : null

  return (
    <div className="hud-layer">
      <header className="showcase-top-bar" aria-label={copy.showcase.headerAria}>
        <div className="showcase-title-cluster">
          <span className="showcase-kicker">{copy.showcase.kicker}</span>
          <div className="showcase-name-row">
            <h1 className="showcase-title">
              {modelDef
                ? pickLocalized(language, modelDef.nameVi, modelDef.nameEn)
                : copy.showcase.noModelsAvailable}
            </h1>
            {modelDef && (
              <span className="showcase-chip is-accent">
                {pickLocalized(language, modelDef.titleVi, modelDef.titleEn)}
              </span>
            )}
            <label className="showcase-model-picker">
              <span className="showcase-group-label">{copy.showcase.modelSelectLabel}</span>
              <select
                id="showcase-model-select"
                className="showcase-select"
                aria-label={copy.showcase.modelSelectAria}
                value={selectedEntry?.id ?? ''}
                disabled={availableModels.length === 0}
                onChange={(e) => onSelectModel(e.target.value)}
              >
                {availableModels.length === 0 ? (
                  <option value="">{copy.showcase.noModelsAvailable}</option>
                ) : (
                  availableModels.map((entry) => {
                    const meta = resolveShowcaseModelMeta(entry)
                    return (
                      <option key={entry.id} value={entry.id}>
                        {pickLocalized(language, meta.nameVi, meta.nameEn)}
                      </option>
                    )
                  })
                )}
              </select>
            </label>
          </div>
          <div className="showcase-meta-row">
            {modelDef && <span className="showcase-chip">{modelDef.glbPath}</span>}
            <span className="showcase-chip" data-testid="showcase-mesh-stats">
              {copy.showcase.meshStats(
                modelStats.visibleMeshes,
                modelStats.totalMeshes,
                modelStats.clipNames.length,
              )}
            </span>
          </div>
        </div>

        <div className="showcase-top-actions">
          <button
            id="showcase-battle-demo-btn"
            type="button"
            className="game-btn is-primary"
            onClick={onLaunchBattleDemo}
          >
            {copy.showcase.battleDemoBtn}
          </button>
          <button
            id="showcase-close-btn"
            type="button"
            className="game-btn is-gold"
            onClick={onClose}
          >
            {copy.showcase.backToCitadelBtn}
          </button>
        </div>
      </header>

      <footer className="showcase-dock" aria-label={copy.showcase.controlsAria}>
        <div className="showcase-control-group" role="group" aria-label={copy.showcase.clipsAria}>
          <span className="showcase-group-label">{copy.showcase.clipsLabel}</span>
          <div className="showcase-btn-row">
            {CHARACTER_ANIMATION_CLIPS.map((c) => (
              <button
                key={c}
                id={`showcase-clip-${c.toLowerCase()}`}
                type="button"
                className="game-btn is-compact"
                aria-pressed={clip === c}
                onClick={() => onSelectClip(c)}
              >
                {copy.showcase.clipLabels[c]}
              </button>
            ))}
          </div>
        </div>

        <div
          className="showcase-control-group"
          role="group"
          aria-label={copy.showcase.playbackAria}
        >
          <span className="showcase-group-label">{copy.showcase.playbackLabel}</span>
          <div className="showcase-btn-row">
            <button
              id="showcase-play-pause-btn"
              type="button"
              className="game-btn is-compact"
              aria-pressed={paused}
              onClick={onTogglePaused}
            >
              {paused ? copy.showcase.playBtn : copy.showcase.pauseBtn}
            </button>
            <button
              id="showcase-loop-btn"
              type="button"
              className="game-btn is-compact"
              aria-pressed={loop}
              onClick={onToggleLoop}
            >
              {loop ? copy.showcase.loopOn : copy.showcase.loopOff}
            </button>
            <button
              id="showcase-speed-btn"
              type="button"
              className="game-btn is-compact"
              onClick={onCycleSpeed}
            >
              {copy.showcase.speedLabel(playbackSpeed)}
            </button>
          </div>
        </div>

        <div className="showcase-control-group" role="group" aria-label={copy.showcase.lodAria}>
          <span className="showcase-group-label">{copy.showcase.lodLabel}</span>
          <div className="showcase-btn-row">
            {LOD_TIERS.map((tier) => {
              const preset = GRAPHICS_PRESETS[tier]
              return (
                <button
                  key={tier}
                  id={`showcase-lod-${tier}`}
                  type="button"
                  className="game-btn is-compact"
                  aria-pressed={graphics === tier}
                  onClick={() => onChangeGraphics(tier)}
                >
                  {pickLocalized(language, preset.labelVi, preset.labelEn)}
                </button>
              )
            })}
          </div>
        </div>

        <div className="showcase-control-group" role="group" aria-label={copy.showcase.cameraAria}>
          <span className="showcase-group-label">{copy.showcase.cameraLabel}</span>
          <div className="showcase-btn-row">
            <button
              id="showcase-autorotate-btn"
              type="button"
              className="game-btn is-compact"
              aria-pressed={autoRotate}
              onClick={onToggleAutoRotate}
            >
              {autoRotate ? copy.showcase.autoRotateOn : copy.showcase.autoRotateOff}
            </button>
            <button
              id="showcase-reset-camera-btn"
              type="button"
              className="game-btn is-compact"
              onClick={onResetCamera}
            >
              {copy.showcase.resetCameraBtn}
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default CharacterShowcaseHUD
