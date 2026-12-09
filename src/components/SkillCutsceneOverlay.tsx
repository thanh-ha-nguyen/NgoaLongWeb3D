import { TROOP_CLASSES } from '../game/data.ts'
import { getCopy, pickLocalized } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'
import type { ActiveCutsceneState } from '../scene/skillCutscenes.ts'

interface SkillCutsceneOverlayProps {
  cutscene: ActiveCutsceneState | null
  language: Language
  onInterrupt: () => void
}

export function SkillCutsceneOverlay({
  cutscene,
  language,
  onInterrupt,
}: SkillCutsceneOverlayProps) {
  if (!cutscene) return null

  const copy = getCopy(language)
  const { style, actor, event } = cutscene
  const troopMeta = TROOP_CLASSES[actor.troopClass]
  const channelLabel = copy.cutscene.channelLabels[event.channel]
  const actorName = pickLocalized(language, actor.nameVi, actor.nameEn)
  const skillName = pickLocalized(language, event.skillNameVi ?? '', event.skillNameEn ?? '')
  const troopName = pickLocalized(language, troopMeta.nameVi, troopMeta.nameEn)
  const sideLabel = actor.side === 'player' ? copy.cutscene.sideAlly : copy.cutscene.sideEnemy

  const themeClass = `channel-${event.channel} side-${actor.side}`

  if (style.overlayMode === 'minimal-badge') {
    return (
      <div
        className={`cutscene-root is-minimal ${themeClass}`}
        role="button"
        tabIndex={0}
        aria-label={copy.cutscene.skillAria(skillName)}
        onClick={onInterrupt}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onInterrupt()
        }}
      >
        <div className="cutscene-letterbox is-top is-thin" />
        <div className="cutscene-letterbox is-bottom is-thin" />
        <div className="cutscene-scroll-banner">
          <div className="cutscene-crest-badge" style={{ borderColor: troopMeta.badgeColor }}>
            {troopName}
          </div>
          <div>
            <div className="cutscene-kicker">
              {actorName} · {channelLabel}
            </div>
            <div className="cutscene-skill-title">{skillName}</div>
          </div>
          <span className="cutscene-skip-hint">{copy.cutscene.skipHintShort}</span>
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
        aria-label={copy.cutscene.skillAria(skillName)}
        onClick={onInterrupt}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onInterrupt()
        }}
      >
        <div className="cutscene-vignette" />
        <div className="cutscene-slash-ribbon">
          <div className="cutscene-slash-inner">
            <div className="cutscene-crest-badge" style={{ borderColor: troopMeta.badgeColor }}>
              {sideLabel} · {troopName}
            </div>
            <h2 className="cutscene-slash-hero">
              {actorName} — <span className="cutscene-slash-skill">{skillName}</span>
            </h2>
            <p className="cutscene-skill-sub">{channelLabel}</p>
          </div>
        </div>
        <span className="cutscene-floating-hint">{copy.cutscene.skipHintFull}</span>
      </div>
    )
  }

  // Default: imperial-closeup (letterbox-crest)
  return (
    <div
      className={`cutscene-root is-imperial ${themeClass}`}
      role="button"
      tabIndex={0}
      aria-label={copy.cutscene.skillAria(skillName)}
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
          <span>{copy.cutscene.sealMorale100}</span>
        </div>
        <div className="cutscene-kicker">
          {actorName} · {troopName}
        </div>
        <h2 className="cutscene-imperial-title">{skillName}</h2>
        <p className="cutscene-imperial-sub">{channelLabel}</p>
        <span className="cutscene-skip-hint">{copy.cutscene.skipHintFull}</span>
      </div>
    </div>
  )
}
