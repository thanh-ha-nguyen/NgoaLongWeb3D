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
import type { GameAction, GameState } from '../game/types.ts'
import { ModalDialog } from './ModalDialog.tsx'

interface CampaignModalProps {
  open: boolean
  state: GameState
  onDispatch: (action: GameAction) => void
  onStartBattle: (stageId: string) => void
  onOpenFormation: () => void
  onClose: () => void
}

export function CampaignModal({
  open,
  state,
  onDispatch,
  onStartBattle,
  onOpenFormation,
  onClose,
}: CampaignModalProps) {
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
        return { unlocked: false, reason: `Cần thông ải ${prevMap?.nameVi}` }
      }
    }
    if (state.buildings['main-hall'] < map.requiredMainHallLevel) {
      return {
        unlocked: false,
        reason: `Cần Thành Chính Lv.${map.requiredMainHallLevel}`,
      }
    }
    return { unlocked: true }
  }

  const mapAccess = isMapUnlocked(selectedMap.id)

  return (
    <ModalDialog
      open={open}
      kicker="Phó Bản Cốt Truyện · Story Campaign"
      title="Chinh Phạt Phó Bản · Campaign Maps"
      subtitle="Đánh bại tuần tự các đạo quân NPC để nhận Bạc, Chiến Công, Trang Bị và chiêu mộ Danh Tướng."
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
              {map.order}. {map.nameVi} {cleared ? '✓' : !access.unlocked ? '🔒' : ''}
            </button>
          )
        })}
      </div>

      <div className="section-card">
        <div className="row-between">
          <div>
            <strong>
              Đội Hình Xuất Trận: {activeFormation.nameVi} ({playerUnits.length} tướng)
            </strong>
            <div className="muted-text" style={{ fontSize: '0.75rem' }}>
              Tổng Lực Chiến: <strong style={{ color: 'var(--gold-bright)' }}>{squadPower}</strong>{' '}
              · Chi phí mỗi trận:{' '}
              {orderCost === 0 ? 'Miễn phí (Thành Chính < Lv.10)' : `${orderCost} Quân Lệnh`}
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
                Bổ Sung Quân
              </button>
            )}
            <button type="button" className="game-btn is-compact" onClick={onOpenFormation}>
              Sắp Xếp Trận
            </button>
          </div>
        </div>
      </div>

      <div className="section-card">
        <div className="row-between">
          <div>
            <h3 className="section-heading" style={{ marginBottom: '0.15rem' }}>
              {selectedMap.nameVi} · <small>{selectedMap.nameEn}</small>
            </h3>
            <div className="muted-text" style={{ fontSize: '0.75rem' }}>
              {selectedMap.factionLabelVi} — {selectedMap.descriptionVi}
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
                      Ải {stage.order}: {stage.nameVi}
                    </strong>
                    <span className="badge-pill">{stage.difficultyLabelVi}</span>
                    {isCleared && (
                      <span className="badge-pill" style={{ color: '#6ee79c' }}>
                        ✓ Đã thông
                      </span>
                    )}
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.74rem', marginTop: '0.25rem' }}>
                    Địch ({stage.enemies.length} đội):{' '}
                    {stage.enemies
                      .map((e) => `${e.nameVi} (${TROOP_CLASSES[e.troopClass].nameVi})`)
                      .join(' · ')}
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.73rem', marginTop: '0.2rem' }}>
                    LC khuyến nghị: <strong>{stage.recommendedPower}</strong> · Thưởng: +
                    {stage.rewardSilver} Bạc
                    {!isCleared ? ` (+${stage.firstClearSilverBonus} lần đầu)` : ''}, +
                    {stage.rewardMerit} Chiến Công
                    {dropTemplate ? ` · Rơi: ${dropTemplate.nameVi}` : ''}
                    {unlockGen ? ` · Mở chiêu mộ: ${unlockGen.nameVi}` : ''}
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
                    ? 'Chưa mở'
                    : playerUnits.length === 0
                      ? 'Thiếu tướng'
                      : isCleared
                        ? '⚔ Đánh lại'
                        : '⚔ Xuất Chiến'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </ModalDialog>
  )
}
