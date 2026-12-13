import { useState } from 'react'
import { soundEngine } from '../game/audio.ts'
import { ALL_STAGES, EQUIPMENT_TEMPLATES, GENERALS } from '../game/data.ts'
import { formatLevel, getCopy, pickLocalized } from '../game/i18n.ts'
import type { CutsceneMode, Language } from '../game/settings.ts'
import type { BattleEvent, BattleResult, CombatUnitSnapshot } from '../game/types.ts'
import { CHARACTER_MODELS, SHOWCASE_BATTLE_STAGE_ID } from '../scene/characterModels.ts'

interface BattleHUDProps {
  result: BattleResult
  liveUnits: CombatUnitSnapshot[]
  currentEvent: BattleEvent | null
  speed: 1 | 2
  cutsceneMode: CutsceneMode
  cutsceneActive: boolean
  isFinished: boolean
  language: Language
  muted: boolean
  onToggleMute: () => void
  onToggleSpeed: () => void
  onCycleCutsceneMode: () => void
  onSkip: () => void
  onReturnToCitadel: () => void
  onOpenCampaignAfter: () => void
}

export function BattleHUD({
  result,
  liveUnits,
  currentEvent,
  speed,
  cutsceneMode,
  cutsceneActive,
  isFinished,
  language,
  muted,
  onToggleMute,
  onToggleSpeed,
  onCycleCutsceneMode,
  onSkip,
  onReturnToCitadel,
  onOpenCampaignAfter,
}: BattleHUDProps) {
  const [battleLogOpen, setBattleLogOpen] = useState(false)
  const copy = getCopy(language)
  const locale = language === 'vi' ? 'vi-VN' : 'en-US'
  const stage = ALL_STAGES[result.stageId]

  const playerUnits = liveUnits.filter((u) => u.side === 'player')
  const enemyUnits = liveUnits.filter((u) => u.side === 'enemy')

  const playerCur = playerUnits.reduce((acc, u) => acc + u.troops, 0)
  const playerMax = Math.max(
    1,
    playerUnits.reduce((acc, u) => acc + u.maxTroops, 0),
  )
  const enemyCur = enemyUnits.reduce((acc, u) => acc + u.troops, 0)
  const enemyMax = Math.max(
    1,
    enemyUnits.reduce((acc, u) => acc + u.maxTroops, 0),
  )

  const droppedItem = result.rewards.droppedItemTemplateId
    ? EQUIPMENT_TEMPLATES[result.rewards.droppedItemTemplateId]
    : undefined
  const unlockedGen = result.rewards.unlockedGeneralId
    ? GENERALS[result.rewards.unlockedGeneralId]
    : undefined

  const stageTitle =
    result.stageId === SHOWCASE_BATTLE_STAGE_ID
      ? pickLocalized(
          language,
          CHARACTER_MODELS['shadow-reaper'].nameVi,
          CHARACTER_MODELS['shadow-reaper'].nameEn,
        )
      : stage
        ? pickLocalized(language, stage.nameVi, stage.nameEn)
        : copy.battle.enemyFallbackLabel

  const currentActor = currentEvent
    ? liveUnits.find((u) => u.uid === currentEvent.actorUid)
    : undefined

  return (
    <div className="hud-layer">
      {/* Classic Golden VS Top Banner */}
      <header className="battle-vs-banner" aria-label={copy.battle.bannerAria}>
        <div>
          <div className="row-between" style={{ marginBottom: '0.28rem' }}>
            <strong style={{ color: '#ff9c92', fontSize: '0.88rem' }}>
              {copy.battle.alliesLabel}
            </strong>
            <span className="muted-text" style={{ fontSize: '0.76rem' }}>
              {playerCur.toLocaleString(locale)} / {playerMax.toLocaleString(locale)}
            </span>
          </div>
          <progress className="army-progress" value={playerCur} max={playerMax} />
        </div>

        <div className="vs-emblem">
          <div>VS</div>
          <div className="vs-round">
            {isFinished
              ? copy.battle.finishedLabel
              : currentEvent
                ? copy.battle.roundLabel(currentEvent.round)
                : copy.battle.startLabel}
          </div>
        </div>

        <div>
          <div className="row-between" style={{ marginBottom: '0.28rem' }}>
            <strong style={{ color: '#8ac0ff', fontSize: '0.88rem' }}>{stageTitle}</strong>
            <span className="muted-text" style={{ fontSize: '0.76rem' }}>
              {enemyCur.toLocaleString(locale)} / {enemyMax.toLocaleString(locale)}
            </span>
          </div>
          <progress className="army-progress is-enemy" value={enemyCur} max={enemyMax} />
        </div>
      </header>

      {/* Skill Banner Announcement */}
      {!isFinished && !cutsceneActive && currentEvent?.kind === 'skill' && (
        <div className="battle-skill-toast" role="status" aria-live="polite">
          ⚡ {currentActor ? pickLocalized(language, currentActor.nameVi, currentActor.nameEn) : ''}{' '}
          —{' '}
          {pickLocalized(language, currentEvent.skillNameVi ?? '', currentEvent.skillNameEn ?? '')}
        </div>
      )}

      {/* Victory / Defeat Report Card */}
      {isFinished && (
        <section
          className="battle-report-overlay"
          aria-label={copy.battle.reportAria}
          role="region"
        >
          <p className="dialog-kicker" style={{ textAlign: 'center' }}>
            {copy.battle.reportKicker}
          </p>
          <h2
            className="dialog-title"
            style={{
              textAlign: 'center',
              fontSize: '1.55rem',
              color: result.victory ? '#7ee8a3' : '#f28478',
              marginBottom: '0.35rem',
            }}
          >
            {result.victory ? copy.battle.victoryHeading : copy.battle.defeatHeading}
          </h2>
          <p className="muted-text" style={{ textAlign: 'center', margin: '0 0 0.9rem' }}>
            {copy.battle.stageRoundsSummary(stageTitle, result.roundsPlayed)}
          </p>

          <div className="section-card">
            <h3 className="section-heading">{copy.battle.rewardsTitle}</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              <span className="badge-pill">
                {copy.battle.rewardSilver(
                  (result.rewards.silver + result.rewards.firstClearBonus).toLocaleString(locale),
                )}
              </span>
              <span className="badge-pill">
                {copy.battle.rewardMerit(result.rewards.merit.toLocaleString(locale))}
              </span>
              <span className="badge-pill">{copy.battle.rewardExp(result.rewards.exp)}</span>
              {droppedItem && (
                <span className="badge-pill" style={{ color: 'var(--gold-bright)' }}>
                  {copy.battle.droppedItem(
                    pickLocalized(language, droppedItem.nameVi, droppedItem.nameEn),
                  )}
                </span>
              )}
              {unlockedGen && (
                <span className="badge-pill" style={{ color: '#7ee8a3' }}>
                  {copy.battle.unlockedGeneral(
                    pickLocalized(language, unlockedGen.nameVi, unlockedGen.nameEn),
                  )}
                </span>
              )}
              {result.rewards.newMainHallCap && (
                <span className="badge-pill" style={{ color: '#7ee8a3' }}>
                  {copy.battle.unlockedCap(formatLevel(language, result.rewards.newMainHallCap))}
                </span>
              )}
            </div>
          </div>

          <div className="section-card battle-log-report-card">
            <div className="row-between" style={{ gap: '0.5rem' }}>
              <h3 id="battle-log-heading" className="section-heading" style={{ margin: 0 }}>
                {copy.battle.detailedLogTitle}
              </h3>
              <button
                id="battle-log-toggle-btn"
                type="button"
                className="game-btn is-compact battle-log-toggle-btn"
                aria-expanded={battleLogOpen}
                aria-controls="battle-log-drawer"
                onClick={() => {
                  soundEngine.playUiClick()
                  setBattleLogOpen((prev) => !prev)
                }}
              >
                <span className="disclosure-chevron" aria-hidden="true">
                  ▾
                </span>
                <span>
                  {battleLogOpen
                    ? copy.battle.hideLogBtn(result.events.length)
                    : copy.battle.showLogBtn(result.events.length)}
                </span>
              </button>
            </div>

            {battleLogOpen && (
              <div
                id="battle-log-drawer"
                className="battle-log-drawer modal-scroll"
                role="region"
                aria-labelledby="battle-log-heading"
                tabIndex={0}
              >
                {result.events.length === 0 ? (
                  <p className="muted-text" style={{ margin: 0 }}>
                    {copy.battle.emptyLogText}
                  </p>
                ) : (
                  <ol className="battle-log-list" role="list">
                    {result.events.map((ev, idx) => {
                      const isSkill = ev.kind === 'skill'
                      const isCrit = ev.outcomes.some((o) => o.isCrit)
                      const isStun =
                        ev.kind === 'stunned' || ev.outcomes.some((o) => o.statusApplied === 'stun')
                      const entryClass = [
                        'battle-log-entry',
                        ev.actorSide === 'player' ? 'is-ally' : 'is-enemy',
                        isSkill ? 'is-skill' : '',
                        isCrit ? 'is-crit' : '',
                        isStun ? 'is-stun' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')

                      return (
                        <li
                          key={`${ev.round}-${ev.actorUid}-${idx}`}
                          className={entryClass}
                          data-side={ev.actorSide}
                          data-kind={ev.kind}
                        >
                          <div className="battle-log-entry-meta">
                            <span className="battle-log-tag is-round">
                              {copy.battle.eventRoundLabel(ev.round)}
                            </span>
                            {isSkill && (
                              <span className="battle-log-tag is-skill">
                                {copy.battle.eventSkillTag}
                              </span>
                            )}
                            {isCrit && (
                              <span className="battle-log-tag is-crit">
                                {copy.battle.eventCritTag}
                              </span>
                            )}
                            {isStun && (
                              <span className="battle-log-tag is-stun">
                                {copy.battle.eventStunTag}
                              </span>
                            )}
                          </div>
                          <p className="battle-log-entry-text">
                            {pickLocalized(language, ev.logTextVi, ev.logTextEn)}
                          </p>
                        </li>
                      )
                    })}
                  </ol>
                )}
              </div>
            )}
          </div>

          <div className="row-between" style={{ gap: '0.6rem', justifyContent: 'center' }}>
            <button
              id="battle-return-citadel-btn"
              type="button"
              className="game-btn is-primary"
              onClick={onReturnToCitadel}
            >
              {copy.battle.returnCitadelBtn}
            </button>
            <button
              id="battle-next-campaign-btn"
              type="button"
              className="game-btn is-gold"
              onClick={onOpenCampaignAfter}
            >
              {copy.battle.nextCampaignBtn}
            </button>
          </div>
        </section>
      )}

      {/* Bottom Playback Controls & Log */}
      <footer className="battle-bottom-bar" aria-label={copy.battle.controlsAria}>
        <div className="battle-log-box" aria-live="polite">
          {currentEvent
            ? pickLocalized(language, currentEvent.logTextVi, currentEvent.logTextEn)
            : copy.battle.waitingLog}
        </div>
        <div className="battle-controls-group">
          <button
            id="battle-mute-btn"
            type="button"
            className="game-btn"
            aria-pressed={muted}
            title={muted ? copy.battle.unmuteTip : copy.battle.muteTip}
            onClick={onToggleMute}
          >
            <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span> {copy.battle.muteBtn}
          </button>
          {!isFinished && (
            <>
              <button
                id="battle-cutscene-mode-btn"
                type="button"
                className="game-btn"
                onClick={onCycleCutsceneMode}
              >
                {copy.battle.cutsceneBtn(copy.settings.cutsceneOptions[cutsceneMode].label)}
              </button>
              <button
                id="battle-speed-btn"
                type="button"
                className="game-btn"
                onClick={onToggleSpeed}
              >
                {copy.battle.speedBtn(speed)}
              </button>
              <button
                id="battle-skip-btn"
                type="button"
                className="game-btn is-gold"
                onClick={onSkip}
              >
                {copy.battle.skipBtn}
              </button>
            </>
          )}
          {isFinished && (
            <button type="button" className="game-btn" onClick={onReturnToCitadel}>
              {copy.battle.returnCitadelBtn}
            </button>
          )}
        </div>
      </footer>
    </div>
  )
}

export default BattleHUD
