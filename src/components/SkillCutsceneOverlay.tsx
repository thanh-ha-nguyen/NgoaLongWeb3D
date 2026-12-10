import type { KeyboardEvent } from 'react'
import { TROOP_CLASSES } from '../game/data.ts'
import { getCopy, pickLocalized } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'
import { buildHeroCutsceneEmblem } from '../scene/skillCutscenes.ts'
import type {
  ActiveCutsceneState,
  CalligraphyVariant,
  HeroCrestId,
} from '../scene/skillCutscenes.ts'

interface SkillCutsceneOverlayProps {
  cutscene: ActiveCutsceneState | null
  language: Language
  onInterrupt: () => void
}

function FactionCrestGlyph({ crestId }: { crestId: HeroCrestId }) {
  if (crestId === 'shu-jade') {
    return (
      <svg className="cutscene-crest-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <polygon
          points="12,2 19,5 22,12 19,19 12,22 5,19 2,12 5,5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M12 5.5L15.8 12L12 18.5L8.2 12Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </svg>
    )
  }

  if (crestId === 'wei-cobalt') {
    return (
      <svg className="cutscene-crest-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          d="M5 4H19V12.5C19 16.8 15.8 19.9 12 21.5C8.2 19.9 5 16.8 5 12.5V4Z"
          fill="currentColor"
          fillOpacity="0.18"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M12 6.5V16.5M8.5 9.5L12 7.2L15.5 9.5M9.5 13H14.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  if (crestId === 'wu-crimson') {
    return (
      <svg className="cutscene-crest-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          d="M12 3C13.8 6.4 16.5 8.2 16.5 12.2C16.5 15.4 14.5 17.8 12 18.8C9.5 17.8 7.5 15.4 7.5 12.2C7.5 8.2 10.2 6.4 12 3Z"
          fill="currentColor"
          fillOpacity="0.24"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M5 14.5C6.8 18.4 9.2 20.5 12 21C14.8 20.5 17.2 18.4 19 14.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path d="M12 9.5V14.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    )
  }

  return (
    <svg className="cutscene-crest-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect
        x="4.5"
        y="4.5"
        width="15"
        height="15"
        rx="2.5"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M7.5 7.5L16.5 16.5M16.5 7.5L7.5 16.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <polygon points="12,8.2 15.8,12 12,15.8 8.2,12" fill="currentColor" />
    </svg>
  )
}

function BossCrownGlyph() {
  return (
    <svg className="cutscene-boss-crown" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M3.5 17.5L5.2 8.2L9.5 12.2L12 5.5L14.5 12.2L18.8 8.2L20.5 17.5H3.5Z"
        fill="currentColor"
        fillOpacity="0.32"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M4.5 20H19.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function CalligraphyBackdropMotif({ variant }: { variant: CalligraphyVariant }) {
  if (variant === 'imperial-seal') {
    return (
      <svg
        className="cutscene-calligraphy-motif"
        viewBox="0 0 120 120"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x="10"
          y="10"
          width="100"
          height="100"
          rx="10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <rect
          x="18"
          y="18"
          width="84"
          height="84"
          rx="6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="6 4"
        />
        <polygon
          points="60,24 88,60 60,96 32,60"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    )
  }

  if (variant === 'banner-crest') {
    return (
      <svg
        className="cutscene-calligraphy-motif"
        viewBox="0 0 120 120"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M22 14H98V86L60 108L22 86V14Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M34 30L60 48L86 30M34 56L60 74L86 56"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }

  return (
    <svg
      className="cutscene-calligraphy-motif"
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M20 74C22 36 52 16 86 24C108 30 112 64 90 88C68 108 32 102 24 82"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M26 96C48 84 78 78 104 82"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  )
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
  const emblem = buildHeroCutsceneEmblem(actor)

  const channelLabel = copy.cutscene.channelLabels[event.channel]
  const actorName = pickLocalized(language, actor.nameVi, actor.nameEn)
  const skillName = pickLocalized(language, event.skillNameVi ?? '', event.skillNameEn ?? '')
  const troopName = pickLocalized(language, troopMeta.nameVi, troopMeta.nameEn)
  const sideLabel = actor.side === 'player' ? copy.cutscene.sideAlly : copy.cutscene.sideEnemy
  const factionLabel = pickLocalized(language, emblem.factionLabelVi, emblem.factionLabelEn)
  const bossLabel = pickLocalized(language, emblem.bossLabelVi, emblem.bossLabelEn)

  const themeClass = [
    `channel-${event.channel}`,
    `side-${actor.side}`,
    emblem.cssClass,
    `variant-${emblem.calligraphyVariant}`,
    emblem.isBoss ? 'is-boss' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      e.stopPropagation()
      onInterrupt()
    }
  }

  if (style.overlayMode === 'minimal-badge') {
    return (
      <div
        className={`cutscene-root is-minimal ${themeClass}`}
        data-faction={emblem.faction}
        data-crest={emblem.crestId}
        data-calligraphy={emblem.calligraphyVariant}
        data-boss={emblem.isBoss ? 'true' : 'false'}
        role="button"
        tabIndex={0}
        aria-label={copy.cutscene.skillAria(skillName)}
        onClick={onInterrupt}
        onKeyDown={handleKeyDown}
      >
        <div className="cutscene-letterbox is-top is-thin" />
        <div className="cutscene-letterbox is-bottom is-thin" />
        <div className="cutscene-scroll-banner">
          <CalligraphyBackdropMotif variant={emblem.calligraphyVariant} />
          <div className="cutscene-crest-cluster">
            <div className="cutscene-crest-badge">
              <FactionCrestGlyph crestId={emblem.crestId} />
              <span>{factionLabel}</span>
            </div>
            <div className="cutscene-troop-chip" style={{ borderColor: troopMeta.badgeColor }}>
              {troopName}
            </div>
            {emblem.isBoss && (
              <div className="cutscene-boss-badge">
                <BossCrownGlyph />
                <span>{bossLabel}</span>
              </div>
            )}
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
        data-faction={emblem.faction}
        data-crest={emblem.crestId}
        data-calligraphy={emblem.calligraphyVariant}
        data-boss={emblem.isBoss ? 'true' : 'false'}
        role="button"
        tabIndex={0}
        aria-label={copy.cutscene.skillAria(skillName)}
        onClick={onInterrupt}
        onKeyDown={handleKeyDown}
      >
        <div className="cutscene-vignette" />
        <div className="cutscene-slash-ribbon">
          <CalligraphyBackdropMotif variant={emblem.calligraphyVariant} />
          <div className="cutscene-slash-inner">
            <div className="cutscene-crest-row">
              <div className="cutscene-crest-badge">
                <FactionCrestGlyph crestId={emblem.crestId} />
                <span>{factionLabel}</span>
              </div>
              <div className="cutscene-troop-chip" style={{ borderColor: troopMeta.badgeColor }}>
                {sideLabel} · {troopName}
              </div>
              {emblem.isBoss && (
                <div className="cutscene-boss-badge">
                  <BossCrownGlyph />
                  <span>{bossLabel}</span>
                </div>
              )}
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
      data-faction={emblem.faction}
      data-crest={emblem.crestId}
      data-calligraphy={emblem.calligraphyVariant}
      data-boss={emblem.isBoss ? 'true' : 'false'}
      role="button"
      tabIndex={0}
      aria-label={copy.cutscene.skillAria(skillName)}
      onClick={onInterrupt}
      onKeyDown={handleKeyDown}
    >
      <div className="cutscene-vignette" />
      <div className="cutscene-letterbox is-top" />
      <div className="cutscene-letterbox is-bottom" />

      <div className="cutscene-imperial-card">
        <CalligraphyBackdropMotif variant={emblem.calligraphyVariant} />
        <div className="cutscene-crest-row">
          <div className="cutscene-crest-badge">
            <FactionCrestGlyph crestId={emblem.crestId} />
            <span>{factionLabel}</span>
          </div>
          <div className="cutscene-seal-ring" aria-hidden="true">
            <span>{copy.cutscene.sealMorale100}</span>
          </div>
          {emblem.isBoss && (
            <div className="cutscene-boss-badge">
              <BossCrownGlyph />
              <span>{bossLabel}</span>
            </div>
          )}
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

export default SkillCutsceneOverlay
