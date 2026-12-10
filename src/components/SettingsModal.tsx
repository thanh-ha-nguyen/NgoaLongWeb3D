import type { CSSProperties } from 'react'
import { SUPPORTED_LANGUAGES, getCopy, pickLocalized } from '../game/i18n.ts'
import {
  DEFAULT_SETTINGS,
  GRAPHICS_PRESETS,
  type CutsceneMode,
  type GameSettings,
  type GraphicsQuality,
} from '../game/settings.ts'
import { getLodProfile } from '../scene/lod.ts'
import { SKILL_CUTSCENE_STYLES } from '../scene/skillCutscenes.ts'
import { ModalDialog } from './ModalDialog.tsx'

interface SettingsModalProps {
  open: boolean
  settings: GameSettings
  onChange: (next: GameSettings) => void
  onClose: () => void
}

const GRAPHICS_ORDER: GraphicsQuality[] = ['high', 'medium', 'low']
const CUTSCENE_ORDER: CutsceneMode[] = ['all', 'allies-boss', 'off']

export function SettingsModal({ open, settings, onChange, onClose }: SettingsModalProps) {
  const copy = getCopy(settings.language)
  const activePreset = GRAPHICS_PRESETS[settings.graphics]
  const activeLod = getLodProfile(settings.graphics)
  const activeCutsceneMeta = copy.settings.cutsceneOptions[settings.cutsceneMode]

  const volumeStyle = {
    '--attr-min': 0,
    '--attr-max': 100,
    '--control-value': settings.masterVolume,
  } as CSSProperties

  return (
    <ModalDialog
      open={open}
      title={copy.settings.title}
      kicker={copy.settings.kicker}
      subtitle={copy.settings.subtitle}
      compact
      language={settings.language}
      onClose={onClose}
    >
      {/* Language */}
      <section className="section-card">
        <div className="row-between" style={{ marginBottom: '0.45rem' }}>
          <h3 className="section-heading" style={{ margin: 0 }}>
            {copy.settings.languageSectionTitle}
          </h3>
          <span className="badge-pill">{copy.settings.languageSectionBadge}</span>
        </div>

        <div
          role="group"
          aria-label={copy.settings.languageGroupAria}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '0.55rem',
          }}
        >
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = settings.language === lang.id
            return (
              <button
                key={lang.id}
                id={`settings-language-${lang.id}`}
                type="button"
                aria-pressed={active}
                className={`game-btn${active ? ' is-primary' : ''}`}
                onClick={() => onChange({ ...settings, language: lang.id })}
              >
                {lang.nativeLabel}
              </button>
            )
          })}
        </div>

        <p className="muted-text" style={{ margin: '0.45rem 0 0', fontSize: '0.8rem' }}>
          {copy.settings.languageHint}
        </p>
      </section>

      {/* Graphics Quality */}
      <section className="section-card">
        <div className="row-between" style={{ marginBottom: '0.45rem' }}>
          <h3 className="section-heading" style={{ margin: 0 }}>
            {copy.settings.graphicsSectionTitle}
          </h3>
          <span className="badge-pill">
            {pickLocalized(settings.language, activePreset.labelVi, activePreset.labelEn)}
          </span>
        </div>

        <div className="grid-3" role="group" aria-label={copy.settings.graphicsGroupAria}>
          {GRAPHICS_ORDER.map((quality) => {
            const preset = GRAPHICS_PRESETS[quality]
            const active = settings.graphics === quality
            return (
              <button
                key={quality}
                id={`settings-graphics-${quality}`}
                type="button"
                aria-pressed={active}
                className={`game-btn${active ? ' is-primary' : ''}`}
                onClick={() => onChange({ ...settings, graphics: quality })}
              >
                {pickLocalized(settings.language, preset.labelVi, preset.labelEn)}
              </button>
            )
          })}
        </div>

        <p className="muted-text" style={{ margin: '0.5rem 0 0.45rem', fontSize: '0.8rem' }}>
          {pickLocalized(settings.language, activePreset.descriptionVi, activePreset.descriptionEn)}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          <span className="badge-pill">
            {copy.settings.shadowBadge(activePreset.shadowMapSize)}
          </span>
          <span className="badge-pill">
            {copy.settings.particlesBadge(activePreset.particleCount)}
          </span>
          <span className="badge-pill">
            {copy.settings.texturesBadge(activePreset.useProceduralTextures)}
          </span>
          <span className="badge-pill">
            {copy.settings.citadelLifeBadge(activePreset.showPatrolGuards)}
          </span>
          <span className="badge-pill" data-testid="settings-lod-badge">
            {copy.settings.lodBadge(activeLod.textureSize, activeLod.maxFlankerSoldiers)}
          </span>
        </div>
      </section>

      {/* Hero Skill Cutscenes */}
      <section className="section-card">
        <div className="row-between" style={{ marginBottom: '0.45rem' }}>
          <h3 className="section-heading" style={{ margin: 0 }}>
            {copy.settings.cutsceneSectionTitle}
          </h3>
          <span className="badge-pill">{copy.settings.cutsceneSectionBadge}</span>
        </div>

        <div className="grid-3" role="group" aria-label={copy.settings.cutsceneGroupAria}>
          {CUTSCENE_ORDER.map((modeId) => {
            const active = settings.cutsceneMode === modeId
            const optionMeta = copy.settings.cutsceneOptions[modeId]
            return (
              <button
                key={modeId}
                id={`settings-cutscene-${modeId}`}
                type="button"
                aria-pressed={active}
                className={`game-btn${active ? ' is-gold' : ''}`}
                onClick={() => onChange({ ...settings, cutsceneMode: modeId })}
              >
                {optionMeta.label}
              </button>
            )
          })}
        </div>

        <p className="muted-text" style={{ margin: '0.45rem 0 0.4rem', fontSize: '0.8rem' }}>
          {activeCutsceneMeta.description} ({copy.settings.cutsceneSkipHint})
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          {SKILL_CUTSCENE_STYLES.map((style) => (
            <span key={style.id} className="badge-pill">
              🎬 {pickLocalized(settings.language, style.nameVi, style.nameEn)}
            </span>
          ))}
        </div>
      </section>

      {/* Audio */}
      <section className="section-card" style={{ marginBottom: '0.75rem' }}>
        <div className="row-between" style={{ marginBottom: '0.45rem' }}>
          <h3 className="section-heading" style={{ margin: 0 }}>
            {copy.settings.audioSectionTitle}
          </h3>
          <span className="badge-pill">
            {settings.muted ? copy.settings.audioMutedBadge : `${settings.masterVolume}%`}
          </span>
        </div>

        <div className="settings-slider-row">
          <label htmlFor="settings-master-volume" className="settings-slider-label">
            {copy.settings.masterVolumeLabel}
          </label>
          <input
            id="settings-master-volume"
            className="ng-range"
            type="range"
            min={0}
            max={100}
            step={1}
            value={settings.masterVolume}
            style={volumeStyle}
            onChange={(event) => {
              const masterVolume = Number(event.target.value)
              onChange({
                ...settings,
                masterVolume,
                muted:
                  masterVolume === 0
                    ? true
                    : settings.muted && masterVolume > 0
                      ? false
                      : settings.muted,
              })
            }}
          />
        </div>

        <div className="settings-toggle-list">
          <label className="ng-checkbox-row" htmlFor="settings-sfx-toggle">
            <input
              id="settings-sfx-toggle"
              className="ng-checkbox"
              type="checkbox"
              checked={settings.sfxEnabled}
              onChange={(event) => onChange({ ...settings, sfxEnabled: event.target.checked })}
            />
            <span>{copy.settings.sfxLabel}</span>
          </label>

          <label className="ng-checkbox-row" htmlFor="settings-ambience-toggle">
            <input
              id="settings-ambience-toggle"
              className="ng-checkbox"
              type="checkbox"
              checked={settings.ambienceEnabled}
              onChange={(event) => onChange({ ...settings, ambienceEnabled: event.target.checked })}
            />
            <span>{copy.settings.ambienceLabel}</span>
          </label>

          <label className="ng-checkbox-row" htmlFor="settings-mute-toggle">
            <input
              id="settings-mute-toggle"
              className="ng-checkbox"
              type="checkbox"
              checked={settings.muted}
              onChange={(event) => onChange({ ...settings, muted: event.target.checked })}
            />
            <span>{copy.settings.muteLabel}</span>
          </label>
        </div>
      </section>

      <div className="row-between" style={{ gap: '0.6rem' }}>
        <button
          id="settings-reset-btn"
          type="button"
          className="game-btn"
          onClick={() => onChange({ ...DEFAULT_SETTINGS })}
        >
          {copy.settings.resetDefaultsBtn}
        </button>
        <button
          id="settings-close-btn"
          type="button"
          className="game-btn is-primary"
          onClick={onClose}
        >
          {copy.settings.closeBtn}
        </button>
      </div>
    </ModalDialog>
  )
}

export default SettingsModal
