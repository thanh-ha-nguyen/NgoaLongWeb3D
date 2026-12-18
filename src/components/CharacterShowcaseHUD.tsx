import type { CSSProperties } from 'react'
import { GRAPHICS_PRESETS } from '../game/settings.ts'
import type { GraphicsQuality, Language } from '../game/settings.ts'
import { getCopy, pickLocalized } from '../game/i18n.ts'
import { CHARACTER_ANIMATION_CLIPS, resolveShowcaseModelMeta } from '../scene/characterModels.ts'
import type {
  CharacterAnimationClip,
  CharacterClipVariant,
  PublicGlbModelEntry,
} from '../scene/characterModels.ts'
import type { CharacterModelStats, CharacterPlaybackState } from '../scene/CharacterModel.tsx'

export interface CharacterShowcaseHUDProps {
  language: Language
  graphics: GraphicsQuality
  availableModels: ReadonlyArray<PublicGlbModelEntry>
  selectedModelId: string
  clip: CharacterAnimationClip
  randomClips: boolean
  clipVariant: CharacterClipVariant
  loop: boolean
  paused: boolean
  playbackSpeed: number
  autoRotate: boolean
  hudHidden: boolean
  modelStats: CharacterModelStats
  playbackState: CharacterPlaybackState
  onSelectModel: (modelId: string) => void
  onSelectClip: (clip: CharacterAnimationClip) => void
  onSelectRandomClips: () => void
  onSelectClipVariant: (variant: CharacterClipVariant) => void
  onTogglePaused: () => void
  onToggleLoop: () => void
  onCycleSpeed: () => void
  onScrubFrame: (frame: number, totalFrames: number) => void
  onChangeGraphics: (quality: GraphicsQuality) => void
  onToggleAutoRotate: () => void
  onResetCamera: () => void
  onToggleHudHidden: () => void
  onLaunchBattleDemo: () => void
  onClose: () => void
}

const LOD_TIERS: ReadonlyArray<GraphicsQuality> = ['high', 'medium', 'low']
const CLIP_VARIANTS: ReadonlyArray<CharacterClipVariant> = ['random', 1, 2, 3]

export function CharacterShowcaseHUD({
  language,
  graphics,
  availableModels,
  selectedModelId,
  clip,
  randomClips,
  clipVariant,
  loop,
  paused,
  playbackSpeed,
  autoRotate,
  hudHidden,
  modelStats,
  playbackState,
  onSelectModel,
  onSelectClip,
  onSelectRandomClips,
  onSelectClipVariant,
  onTogglePaused,
  onToggleLoop,
  onCycleSpeed,
  onScrubFrame,
  onChangeGraphics,
  onToggleAutoRotate,
  onResetCamera,
  onToggleHudHidden,
  onLaunchBattleDemo,
  onClose,
}: CharacterShowcaseHUDProps) {
  const copy = getCopy(language)
  const selectedEntry =
    availableModels.find((m) => m.id === selectedModelId) ?? availableModels[0] ?? null
  const modelDef = selectedEntry ? resolveShowcaseModelMeta(selectedEntry) : null
  const totalFrames = Math.max(1, Math.round(playbackState.duration * 24))
  const currentFrame = Math.max(0, Math.min(totalFrames, Math.round(playbackState.time * 24)))
  const frameSliderStyle = {
    '--attr-min': 0,
    '--attr-max': totalFrames,
    '--control-value': currentFrame,
  } as CSSProperties

  const renderClipToggleButtons = () => (
    <>
      <button
        id="showcase-clip-random"
        type="button"
        className="game-btn is-compact"
        title={copy.showcase.clipRandomTip}
        aria-pressed={randomClips}
        onClick={onSelectRandomClips}
      >
        {copy.showcase.clipRandom}
      </button>
      {CHARACTER_ANIMATION_CLIPS.map((c) => (
        <button
          key={c}
          id={`showcase-clip-${c.toLowerCase()}`}
          type="button"
          className="game-btn is-compact"
          aria-pressed={!randomClips && clip === c}
          data-playing-clip={randomClips && clip === c ? 'true' : undefined}
          onClick={() => onSelectClip(c)}
        >
          {copy.showcase.clipLabels[c]}
        </button>
      ))}
    </>
  )

  if (hudHidden) {
    return (
      <div className="hud-layer">
        <div className="showcase-hud-minimal-top">
          <button
            id="showcase-autorotate-btn"
            type="button"
            className="game-btn is-compact showcase-hud-restore"
            aria-pressed={autoRotate}
            onClick={onToggleAutoRotate}
          >
            {autoRotate ? copy.showcase.autoRotateOn : copy.showcase.autoRotateOff}
          </button>
          <button
            id="showcase-toggle-hud-btn"
            type="button"
            className="game-btn is-compact showcase-hud-restore"
            aria-label={copy.showcase.toggleHudAria}
            aria-pressed={true}
            onClick={onToggleHudHidden}
          >
            {copy.showcase.showHudBtn}
          </button>
        </div>

        <div
          className="showcase-hud-minimal-clips"
          role="group"
          aria-label={copy.showcase.clipsAria}
        >
          {renderClipToggleButtons()}
        </div>
      </div>
    )
  }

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
                modelStats.visibleTriangles,
              )}
            </span>
          </div>
        </div>

        <div className="showcase-top-actions">
          <button
            id="showcase-toggle-hud-btn"
            type="button"
            className="game-btn"
            aria-label={copy.showcase.toggleHudAria}
            aria-pressed={false}
            onClick={onToggleHudHidden}
          >
            {copy.showcase.hideHudBtn}
          </button>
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
          <div className="showcase-btn-row">{renderClipToggleButtons()}</div>
        </div>

        <div className="showcase-control-group" role="group" aria-label={copy.showcase.variantAria}>
          <span className="showcase-group-label">{copy.showcase.variantLabel}</span>
          <div className="showcase-btn-row">
            {CLIP_VARIANTS.map((variant) => (
              <button
                key={String(variant)}
                id={`showcase-variant-${variant}`}
                type="button"
                className="game-btn is-compact"
                aria-pressed={clipVariant === variant}
                onClick={() => onSelectClipVariant(variant)}
              >
                {variant === 'random' ? copy.showcase.variantRandom : String(variant)}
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

        <div className="showcase-control-group" role="group" aria-label={copy.showcase.frameAria}>
          <span className="showcase-group-label">{copy.showcase.frameLabel}</span>
          <div className="showcase-btn-row">
            <button
              id="showcase-prev-frame-btn"
              type="button"
              className="game-btn is-compact"
              onClick={() => onScrubFrame(Math.max(0, currentFrame - 1), totalFrames)}
            >
              {copy.showcase.prevFrameBtn}
            </button>
            <button
              id="showcase-next-frame-btn"
              type="button"
              className="game-btn is-compact"
              onClick={() => onScrubFrame(Math.min(totalFrames, currentFrame + 1), totalFrames)}
            >
              {copy.showcase.nextFrameBtn}
            </button>
            <span className="showcase-chip" data-testid="showcase-frame-status">
              {copy.showcase.frameStatus(playbackState.clipName, currentFrame, totalFrames)}
            </span>
          </div>
          <input
            id="showcase-frame-slider"
            type="range"
            className="ng-range showcase-frame-slider"
            aria-label={copy.showcase.frameScrubAria}
            min={0}
            max={totalFrames}
            step={1}
            value={currentFrame}
            style={frameSliderStyle}
            onChange={(e) => onScrubFrame(Number(e.target.value), totalFrames)}
          />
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
