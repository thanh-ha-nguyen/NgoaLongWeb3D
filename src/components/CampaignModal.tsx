import { useState } from 'react'
import {
  CAMPAIGN_MAPS,
  EQUIPMENT_TEMPLATES,
  FORMATIONS,
  GENERALS,
  TROOP_CLASSES,
} from '../game/data.ts'
import { buildPlayerCombatUnits } from '../game/combatEngine.ts'
import {
  computeStageOrderCost,
  computeTotalSquadPower,
  getGeneralMaxTroops,
} from '../game/gameState.ts'
import { formatLevel, getCopy, pickLocalized } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'
import type { GameAction, GameState } from '../game/types.ts'
import { ModalDialog } from './ModalDialog.tsx'

interface CampaignModalProps {
  open: boolean
  state: GameState
  language: Language
  onDispatch: (action: GameAction) => void
  onStartBattle: (stageId: string) => void
  onOpenFormation: () => void
  onClose: () => void
}

export function CampaignModal({
  open,
  state,
  language,
  onDispatch,
  onStartBattle,
  onOpenFormation,
  onClose,
}: CampaignModalProps) {
  const copy = getCopy(language)
  const locale = language === 'vi' ? 'vi-VN' : 'en-US'
  const [selectedMapId, setSelectedMapId] = useState<string>('khuc-duong')
  const selectedMap = CAMPAIGN_MAPS.find((m) => m.id === selectedMapId) ?? CAMPAIGN_MAPS[0]

  const playerUnits = buildPlayerCombatUnits(state)
  const squadPower = computeTotalSquadPower(state)
  const orderCost = computeStageOrderCost(state.buildings['main-hall'])
  const activeFormation = FORMATIONS[state.activeFormationId]

  const needsReplenish = Object.values(state.generals).some(
    (g) => g.currentTroops < getGeneralMaxTroops(g.id, g.level),
  )

  const isMapUnlocked = (mapId: string): { unlocked: boolean; reason?: string } => {
    const map = CAMPAIGN_MAPS.find((m) => m.id === mapId)
    if (!map) return { unlocked: false }
    if (map.requiredPrevMapId) {
      const prevMap = CAMPAIGN_MAPS.find((m) => m.id === map.requiredPrevMapId)
      const prevBoss = prevMap?.stages[prevMap.stages.length - 1]
      if (prevBoss && !state.clearedStageIds.includes(prevBoss.id)) {
        return {
          unlocked: false,
          reason: copy.campaign.needPrevMap(
            prevMap ? pickLocalized(language, prevMap.nameVi, prevMap.nameEn) : '',
          ),
        }
      }
    }
    if (state.buildings['main-hall'] < map.requiredMainHallLevel) {
      return {
        unlocked: false,
        reason: copy.campaign.needMainHall(formatLevel(language, map.requiredMainHallLevel)),
      }
    }
    return { unlocked: true }
  }

  const mapAccess = isMapUnlocked(selectedMap.id)

  return (
    <ModalDialog
      open={open}
      kicker={copy.campaign.kicker}
      title={copy.campaign.title}
      subtitle={copy.campaign.subtitle}
      language={language}
      onClose={onClose}
    >
      <div className="panel-tabs">
        {CAMPAIGN_MAPS.map((map) => {
          const access = isMapUnlocked(map.id)
          const boss = map.stages[map.stages.length - 1]
          const cleared = boss ? state.clearedStageIds.includes(boss.id) : false
          return (
            <button
              key={map.id}
              type="button"
              className={`game-btn${map.id === selectedMap.id ? ' is-primary' : ''}`}
              onClick={() => setSelectedMapId(map.id)}
            >
              {map.order}. {pickLocalized(language, map.nameVi, map.nameEn)}{' '}
              {cleared ? '✓' : !access.unlocked ? '🔒' : ''}
            </button>
          )
        })}
      </div>

      <div className="section-card">
        <div className="row-between">
          <div>
            <strong>
              {copy.campaign.deployedHeader(
                pickLocalized(language, activeFormation.nameVi, activeFormation.nameEn),
                playerUnits.length,
              )}
            </strong>
            <div className="muted-text" style={{ fontSize: '0.75rem' }}>
              {copy.campaign.totalPowerLabel}{' '}
              <strong style={{ color: 'var(--gold-bright)' }}>
                {squadPower.toLocaleString(locale)}
              </strong>{' '}
              · {copy.campaign.battleCostLabel}{' '}
              {orderCost === 0
                ? copy.campaign.battleCostFree
                : copy.campaign.battleCostOrders(orderCost)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {needsReplenish && (
              <button
                type="button"
                className="game-btn is-gold is-compact"
                disabled={state.reserveTroops <= 0}
                onClick={() => onDispatch({ type: 'REPLENISH_ALL_GENERALS' })}
              >
                {copy.campaign.replenishBtn}
              </button>
            )}
            <button type="button" className="game-btn is-compact" onClick={onOpenFormation}>
              {copy.campaign.editFormationBtn}
            </button>
          </div>
        </div>
      </div>

      <div className="section-card">
        <div className="row-between">
          <div>
            <h3 className="section-heading" style={{ marginBottom: '0.15rem' }}>
              {pickLocalized(language, selectedMap.nameVi, selectedMap.nameEn)}
            </h3>
            <div className="muted-text" style={{ fontSize: '0.75rem' }}>
              {pickLocalized(language, selectedMap.factionLabelVi, selectedMap.factionLabelEn)} —{' '}
              {pickLocalized(language, selectedMap.descriptionVi, selectedMap.descriptionEn)}
            </div>
          </div>
          {!mapAccess.unlocked && (
            <span className="badge-pill" style={{ color: '#f0b86e' }}>
              🔒 {mapAccess.reason}
            </span>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        {selectedMap.stages.map((stage, idx) => {
          const prevStage = idx > 0 ? selectedMap.stages[idx - 1] : null
          const isStageUnlocked =
            mapAccess.unlocked && (!prevStage || state.clearedStageIds.includes(prevStage.id))
          const isCleared = state.clearedStageIds.includes(stage.id)
          const dropTemplate = stage.dropTemplateId
            ? EQUIPMENT_TEMPLATES[stage.dropTemplateId]
            : undefined
          const unlockGen = stage.unlockGeneralId ? GENERALS[stage.unlockGeneralId] : undefined
          const canAttack = isStageUnlocked && playerUnits.length > 0 && state.orders >= orderCost

          return (
            <div
              key={stage.id}
              className="section-card"
              style={{
                marginBottom: 0,
                opacity: isStageUnlocked ? 1 : 0.62,
                borderColor: stage.isBoss ? 'var(--bronze-strong)' : undefined,
              }}
            >
              <div className="row-between">
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <strong
                      style={{ color: stage.isBoss ? 'var(--gold-bright)' : 'var(--text-primary)' }}
                    >
                      {copy.campaign.stageTitle(
                        stage.order,
                        pickLocalized(language, stage.nameVi, stage.nameEn),
                      )}
                    </strong>
                    <span className="badge-pill">
                      {pickLocalized(language, stage.difficultyLabelVi, stage.difficultyLabelEn)}
                    </span>
                    {isCleared && (
                      <span className="badge-pill" style={{ color: '#6ee79c' }}>
                        {copy.campaign.clearedBadge}
                      </span>
                    )}
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.74rem', marginTop: '0.25rem' }}>
                    {copy.campaign.enemiesHeader(stage.enemies.length)}{' '}
                    {stage.enemies
                      .map(
                        (e) =>
                          `${pickLocalized(language, e.nameVi, e.nameEn)} (${pickLocalized(language, TROOP_CLASSES[e.troopClass].nameVi, TROOP_CLASSES[e.troopClass].nameEn)})`,
                      )
                      .join(' · ')}
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.73rem', marginTop: '0.2rem' }}>
                    {copy.campaign.recPowerLabel}{' '}
                    <strong>{stage.recommendedPower.toLocaleString(locale)}</strong> ·{' '}
                    {copy.campaign.rewardPrefix}{' '}
                    {copy.campaign.rewardSilverText(stage.rewardSilver)}
                    {!isCleared
                      ? ` ${copy.campaign.firstClearText(stage.firstClearSilverBonus)}`
                      : ''}
                    , {copy.campaign.rewardMeritText(stage.rewardMerit)}
                    {dropTemplate
                      ? ` · ${copy.campaign.dropText(pickLocalized(language, dropTemplate.nameVi, dropTemplate.nameEn))}`
                      : ''}
                    {unlockGen
                      ? ` · ${copy.campaign.unlockText(pickLocalized(language, unlockGen.nameVi, unlockGen.nameEn))}`
                      : ''}
                  </div>
                </div>

                <button
                  id={`attack-stage-${stage.id}`}
                  type="button"
                  className={`game-btn${stage.isBoss ? ' is-primary' : ' is-gold'}`}
                  disabled={!canAttack}
                  onClick={() => onStartBattle(stage.id)}
                >
                  {!isStageUnlocked
                    ? copy.campaign.lockedBtn
                    : playerUnits.length === 0
                      ? copy.campaign.noOfficersBtn
                      : isCleared
                        ? copy.campaign.replayBtn
                        : copy.campaign.attackBtn}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </ModalDialog>
  )
}

export default CampaignModal
