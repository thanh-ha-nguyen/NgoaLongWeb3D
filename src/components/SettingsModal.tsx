import type { CSSProperties } from 'react'
import {
  DEFAULT_SETTINGS,
  GRAPHICS_PRESETS,
  type CutsceneMode,
  type GameSettings,
  type GraphicsQuality,
} from '../game/settings.ts'
import { SKILL_CUTSCENE_STYLES } from '../scene/skillCutscenes.ts'
import { ModalDialog } from './ModalDialog.tsx'

interface SettingsModalProps {
  open: boolean
  settings: GameSettings
  onChange: (next: GameSettings) => void
  onClose: () => void
}

const GRAPHICS_ORDER: GraphicsQuality[] = ['high', 'medium', 'low']

const CUTSCENE_MODES: { id: CutsceneMode; label: string; desc: string }[] = [
  {
    id: 'all',
    label: 'Tất cả · All',
    desc: 'Phát cắt cảnh mỗi khi bất kỳ võ tướng nào đủ 100 Sĩ Khí tung tuyệt kỹ.',
  },
  {
    id: 'allies-boss',
    label: 'Phe ta & Boss',
    desc: 'Chỉ phát cắt cảnh cho tướng phe ta và Thủ Lĩnh (Boss) để trận đấu gọn hơn.',
  },
  {
    id: 'off',
    label: 'Tắt · Off',
    desc: 'Bỏ qua cắt cảnh, giữ nguyên góc nhìn toàn trận 3D.',
  },
]

export function SettingsModal({ open, settings, onChange, onClose }: SettingsModalProps) {
  const activePreset = GRAPHICS_PRESETS[settings.graphics]
  const activeCutsceneMeta =
    CUTSCENE_MODES.find((item) => item.id === settings.cutsceneMode) ?? CUTSCENE_MODES[0]

  const volumeStyle = {
    '--attr-min': 0,
    '--attr-max': 100,
    '--control-value': settings.masterVolume,
  } as CSSProperties

  return (
    <ModalDialog
      open={open}
      title="Cài Đặt Hệ Thống · Settings"
      kicker="HỆ THỐNG & TRẢI NGHIỆM"
      subtitle="Điều chỉnh đồ họa 3D, hiệu ứng cắt cảnh tuyệt kỹ và âm thanh."
      compact
      onClose={onClose}
    >
      {/* Graphics Quality */}
      <section className="section-card">
        <div className="row-between" style={{ marginBottom: '0.45rem' }}>
          <h3 className="section-heading" style={{ margin: 0 }}>
            Chất Lượng Đồ Họa 3D · Graphics
          </h3>
          <span className="badge-pill">{activePreset.labelVi}</span>
        </div>

        <div className="grid-3" role="group" aria-label="Chọn chất lượng đồ họa">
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
                {preset.labelVi}
              </button>
            )
          })}
        </div>

        <p className="muted-text" style={{ margin: '0.5rem 0 0.45rem', fontSize: '0.8rem' }}>
          {activePreset.descriptionVi}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          <span className="badge-pill">Bóng: {activePreset.shadowMapSize}px</span>
          <span className="badge-pill">Hạt thời tiết: {activePreset.particleCount}</span>
          <span className="badge-pill">
            Chất liệu 3D: {activePreset.useProceduralTextures ? 'Bật' : 'Đơn sắc'}
          </span>
          <span className="badge-pill">
            Sinh hoạt thành: {activePreset.showPatrolGuards ? 'Đầy đủ' : 'Nhẹ'}
          </span>
        </div>
      </section>

      {/* Hero Skill Cutscenes */}
      <section className="section-card">
        <div className="row-between" style={{ marginBottom: '0.45rem' }}>
          <h3 className="section-heading" style={{ margin: 0 }}>
            Cắt Cảnh Tuyệt Kỹ · Hero Cut-scenes
          </h3>
          <span className="badge-pill">3 Phong Cách Xoay Vòng</span>
        </div>

        <div className="grid-3" role="group" aria-label="Chế độ cắt cảnh tuyệt kỹ">
          {CUTSCENE_MODES.map((mode) => {
            const active = settings.cutsceneMode === mode.id
            return (
              <button
                key={mode.id}
                id={`settings-cutscene-${mode.id}`}
                type="button"
                aria-pressed={active}
                className={`game-btn${active ? ' is-gold' : ''}`}
                onClick={() => onChange({ ...settings, cutsceneMode: mode.id })}
              >
                {mode.label}
              </button>
            )
          })}
        </div>

        <p className="muted-text" style={{ margin: '0.45rem 0 0.4rem', fontSize: '0.8rem' }}>
          {activeCutsceneMeta.desc} (Nhấn chuột hoặc Space để bỏ qua tức thì)
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          {SKILL_CUTSCENE_STYLES.map((style) => (
            <span key={style.id} className="badge-pill" title={style.nameEn}>
              🎬 {style.nameVi}
            </span>
          ))}
        </div>
      </section>

      {/* Audio */}
      <section className="section-card" style={{ marginBottom: '0.75rem' }}>
        <div className="row-between" style={{ marginBottom: '0.45rem' }}>
          <h3 className="section-heading" style={{ margin: 0 }}>
            Âm Thanh · Procedural Web Audio
          </h3>
          <span className="badge-pill">
            {settings.muted ? 'Đang tắt tiếng' : `${settings.masterVolume}%`}
          </span>
        </div>

        <div className="settings-slider-row">
          <label htmlFor="settings-master-volume" className="settings-slider-label">
            Âm lượng tổng · Master Volume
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
            <span>Hiệu ứng chiến đấu & nâng cấp (SFX)</span>
          </label>

          <label className="ng-checkbox-row" htmlFor="settings-ambience-toggle">
            <input
              id="settings-ambience-toggle"
              className="ng-checkbox"
              type="checkbox"
              checked={settings.ambienceEnabled}
              onChange={(event) => onChange({ ...settings, ambienceEnabled: event.target.checked })}
            />
            <span>Nhạc nền cổ phong & tiếng suối / trống trận (Ambience)</span>
          </label>

          <label className="ng-checkbox-row" htmlFor="settings-mute-toggle">
            <input
              id="settings-mute-toggle"
              className="ng-checkbox"
              type="checkbox"
              checked={settings.muted}
              onChange={(event) => onChange({ ...settings, muted: event.target.checked })}
            />
            <span>Tạm tắt toàn bộ âm thanh (Mute All)</span>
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
          Khôi Phục Mặc Định
        </button>
        <button
          id="settings-close-btn"
          type="button"
          className="game-btn is-primary"
          onClick={onClose}
        >
          Xong · Close
        </button>
      </div>
    </ModalDialog>
  )
}
