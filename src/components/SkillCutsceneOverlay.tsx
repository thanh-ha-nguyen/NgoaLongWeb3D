import { TROOP_CLASSES } from '../game/data.ts'
import type { ActiveCutsceneState } from '../scene/skillCutscenes.ts'

interface SkillCutsceneOverlayProps {
  cutscene: ActiveCutsceneState | null
  onInterrupt: () => void
}

export function SkillCutsceneOverlay({ cutscene, onInterrupt }: SkillCutsceneOverlayProps) {
  if (!cutscene) return null

  const { style, actor, event } = cutscene
  const troopMeta = TROOP_CLASSES[actor.troopClass]
  const channelLabel =
    event.channel === 'strategy'
      ? 'MƯU CÔNG · STRATEGY'
      : event.channel === 'tactic'
        ? 'CHIẾN PHÁP · TACTIC'
        : 'VẬT CÔNG · PHYSICAL'

  const themeClass = `channel-${event.channel} side-${actor.side}`

  if (style.overlayMode === 'minimal-badge') {
    return (
      <div
        className={`cutscene-root is-minimal ${themeClass}`}
        role="button"
        tabIndex={0}
        aria-label={`Kỹ năng ${event.skillNameVi}. Bấm để bỏ qua`}
        onClick={onInterrupt}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onInterrupt()
        }}
      >
        <div className="cutscene-letterbox is-top is-thin" />
        <div className="cutscene-letterbox is-bottom is-thin" />
        <div className="cutscene-scroll-banner">
          <div className="cutscene-crest-badge" style={{ borderColor: troopMeta.badgeColor }}>
            {troopMeta.nameVi}
          </div>
          <div>
            <div className="cutscene-kicker">
              {actor.nameVi} · {channelLabel}
            </div>
            <div className="cutscene-skill-title">{event.skillNameVi}</div>
            <div className="cutscene-skill-sub">{event.skillNameEn}</div>
          </div>
          <span className="cutscene-skip-hint">Space / Click</span>
        </div>
      </div>
    )
  }

  if (style.overlayMode === 'diagonal-slash') {
    return (
      <div
        className={`cutscene-root is-slash ${themeClass}`}
        role="button"
        tabIndex={0}
        aria-label={`Kỹ năng ${event.skillNameVi}. Bấm để bỏ qua`}
        onClick={onInterrupt}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onInterrupt()
        }}
      >
        <div className="cutscene-vignette" />
        <div className="cutscene-slash-ribbon">
          <div className="cutscene-slash-inner">
            <div className="cutscene-crest-badge" style={{ borderColor: troopMeta.badgeColor }}>
              {actor.side === 'player' ? 'PHE TA' : 'ĐỊCH'} · {troopMeta.nameVi}
            </div>
            <h2 className="cutscene-slash-hero">
              {actor.nameVi} — <span className="cutscene-slash-skill">{event.skillNameVi}</span>
            </h2>
            <p className="cutscene-skill-sub">
              {event.skillNameEn} · {channelLabel}
            </p>
          </div>
        </div>
        <span className="cutscene-floating-hint">Space / Click để bỏ qua</span>
      </div>
    )
  }

  // Default: imperial-closeup (letterbox-crest)
  return (
    <div
      className={`cutscene-root is-imperial ${themeClass}`}
      role="button"
      tabIndex={0}
      aria-label={`Kỹ năng ${event.skillNameVi}. Bấm để bỏ qua`}
      onClick={onInterrupt}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onInterrupt()
      }}
    >
      <div className="cutscene-vignette" />
      <div className="cutscene-letterbox is-top" />
      <div className="cutscene-letterbox is-bottom" />

      <div className="cutscene-imperial-card">
        <div className="cutscene-seal-ring" aria-hidden="true">
          <span>SĨ KHÍ 100</span>
        </div>
        <div className="cutscene-kicker">
          {actor.nameVi} ({actor.nameEn}) · {troopMeta.nameVi}
        </div>
        <h2 className="cutscene-imperial-title">{event.skillNameVi}</h2>
        <p className="cutscene-imperial-sub">
          {event.skillNameEn} · {channelLabel}
        </p>
        <span className="cutscene-skip-hint">Space / Click để bỏ qua</span>
      </div>
    </div>
  )
}
