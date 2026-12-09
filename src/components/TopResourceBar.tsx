import { SEASONS, getMaxGrain, getMaxReserveTroops } from '../game/data.ts'
import { computeTotalSquadPower } from '../game/gameState.ts'
import { formatLevel, getCopy, pickLocalized } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'
import type { BuildingId, GameAction, GameState } from '../game/types.ts'

interface TopResourceBarProps {
  state: GameState
  language: Language
  muted: boolean
  onDispatch: (action: GameAction) => void
  onOpenBuilding: (id: BuildingId, tab?: string) => void
  onOpenCampaign: () => void
  onToggleMute: () => void
  onOpenSettings: () => void
  onOpenResetConfirm: () => void
}

export function TopResourceBar({
  state,
  language,
  muted,
  onDispatch,
  onOpenBuilding,
  onOpenCampaign,
  onToggleMute,
  onOpenSettings,
  onOpenResetConfirm,
}: TopResourceBarProps) {
  const copy = getCopy(language)
  const seasonInfo = SEASONS[state.season]
  const squadPower = computeTotalSquadPower(state)
  const maxReserve = getMaxReserveTroops(state.buildings.barracks)
  const maxGrain = getMaxGrain(state.buildings.market)
  const locale = language === 'vi' ? 'vi-VN' : 'en-US'
  const keepLevelText = formatLevel(language, state.buildings['main-hall'])

  return (
    <header className="top-bar" aria-label={copy.topBar.navAria}>
      <div className="brand-cluster">
        <h1 className="brand-title">{copy.topBar.brandTitle}</h1>
        <div className="season-chip" title={copy.topBar.seasonTooltip}>
          <span>
            {copy.topBar.yearLabel(state.year)} ·{' '}
            <strong>{pickLocalized(language, seasonInfo.nameVi, seasonInfo.nameEn)}</strong>
          </span>
          <button
            id="advance-season-btn"
            type="button"
            className="game-btn is-compact"
            onClick={() => onDispatch({ type: 'ADVANCE_SEASON' })}
          >
            {copy.topBar.seasonAdvanceBtn}
          </button>
        </div>
      </div>

      <div className="resource-strip" aria-label={copy.topBar.resourcesAria}>
        <div className="resource-pill" title={copy.topBar.keepTip}>
          <span className="resource-label">{copy.topBar.keepLabel}</span>
          <span className="resource-value">{keepLevelText}</span>
        </div>
        <div className="resource-pill" title={copy.topBar.silverTip}>
          <span className="resource-label">{copy.topBar.silverLabel}</span>
          <span className="resource-value">{state.silver.toLocaleString(locale)}</span>
        </div>
        <div
          className="resource-pill"
          title={copy.topBar.grainTip(maxGrain.toLocaleString(locale))}
        >
          <span className="resource-label">{copy.topBar.grainLabel}</span>
          <span className="resource-value">{state.grain.toLocaleString(locale)}</span>
        </div>
        <div
          className="resource-pill"
          title={copy.topBar.reservesTip(maxReserve.toLocaleString(locale))}
        >
          <span className="resource-label">{copy.topBar.reservesLabel}</span>
          <span className="resource-value">{state.reserveTroops.toLocaleString(locale)}</span>
        </div>
        <div className="resource-pill" title={copy.topBar.meritTip}>
          <span className="resource-label">{copy.topBar.meritLabel}</span>
          <span className="resource-value">{state.merit.toLocaleString(locale)}</span>
        </div>
        <div className="resource-pill" title={copy.topBar.ordersTip}>
          <span className="resource-label">{copy.topBar.ordersLabel}</span>
          <span className="resource-value">
            {state.orders}/{state.maxOrders}
          </span>
        </div>
        <div className="resource-pill" title={copy.topBar.powerTip}>
          <span className="resource-label">{copy.topBar.powerLabel}</span>
          <span className="resource-value">{squadPower.toLocaleString(locale)}</span>
        </div>
      </div>

      <nav className="top-actions" aria-label={copy.topBar.actionsAria}>
        <button
          id="open-campaign-btn"
          type="button"
          className="game-btn is-primary"
          onClick={onOpenCampaign}
        >
          {copy.topBar.campaignBtn}
        </button>
        <button
          id="open-formation-btn"
          type="button"
          className="game-btn"
          onClick={() => onOpenBuilding('training-ground', 'formation')}
        >
          {copy.topBar.formationBtn}
        </button>
        <button
          id="open-generals-btn"
          type="button"
          className="game-btn"
          onClick={() => onOpenBuilding('training-ground', 'generals')}
        >
          {copy.topBar.generalsBtn}
        </button>
        <button
          id="open-armory-btn"
          type="button"
          className="game-btn"
          onClick={() => onOpenBuilding('armory', 'gear')}
        >
          {copy.topBar.armoryBtn}
        </button>
        <button
          id="toggle-mute-btn"
          type="button"
          className="game-btn is-compact"
          title={muted ? copy.topBar.unmuteTip : copy.topBar.muteTip}
          aria-pressed={muted}
          onClick={onToggleMute}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <button
          id="open-settings-btn"
          type="button"
          className="game-btn is-compact"
          title={copy.topBar.settingsTip}
          onClick={onOpenSettings}
        >
          {copy.topBar.settingsBtn}
        </button>
        <button
          id="reset-save-btn"
          type="button"
          className="game-btn is-compact"
          title={copy.topBar.resetTip}
          onClick={onOpenResetConfirm}
        >
          {copy.topBar.resetBtn}
        </button>
      </nav>
    </header>
  )
}
