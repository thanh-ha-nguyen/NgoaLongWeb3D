import { useState } from 'react'
import {
  FORMATION_ORDER,
  FORMATIONS,
  GENERALS,
  TROOP_CLASSES,
  getFormationBonusPct,
  getFormationSlotCount,
} from '../game/data.ts'
import { computeGeneralStats } from '../game/combatEngine.ts'
import { computeTotalSquadPower, getGeneralMaxTroops } from '../game/gameState.ts'
import { formatLevel, getCopy, pickLocalized } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'
import type { EquipmentItem, GameAction, GameState, GridSlot } from '../game/types.ts'

interface FormationEditorProps {
  state: GameState
  language: Language
  onDispatch: (action: GameAction) => void
}

// Left side faces right toward enemy: back (col 2) -> mid (col 1) -> front (col 0)
const DISPLAY_SLOT_ROWS: Array<[GridSlot, GridSlot, GridSlot]> = [
  [2, 1, 0],
  [5, 4, 3],
  [8, 7, 6],
]

export function FormationEditor({ state, language, onDispatch }: FormationEditorProps) {
  const copy = getCopy(language)
  const activeId = state.activeFormationId
  const activeDef = FORMATIONS[activeId]
  const activeLevel = state.formationLevels[activeId] ?? 1
  const unlockedSlots = activeDef.slotsByUnlockOrder.slice(0, getFormationSlotCount(activeLevel))
  const [selectedSlot, setSelectedSlot] = useState<GridSlot>(unlockedSlots[0])

  const assignments = state.formationAssignments[activeId] ?? {}
  const itemById = new Map(state.inventory.map((i) => [i.instanceId, i]))
  const currentSelectedSlot = unlockedSlots.includes(selectedSlot) ? selectedSlot : unlockedSlots[0]
  const squadPower = computeTotalSquadPower(state)
  const locale = language === 'vi' ? 'vi-VN' : 'en-US'

  return (
    <div>
      <div className="section-card">
        <div className="row-between">
          <div>
            <h3 className="section-heading">{copy.formation.selectTitle}</h3>
            <p className="muted-text" style={{ margin: 0 }}>
              {copy.formation.selectSubtitle}
            </p>
          </div>
          <div className="badge-pill">
            {copy.formation.totalPowerLabel}{' '}
            <strong style={{ color: 'var(--gold-bright)' }}>
              {squadPower.toLocaleString(locale)}
            </strong>
          </div>
        </div>

        <div className="grid-3" style={{ marginTop: '0.65rem' }}>
          {FORMATION_ORDER.map((fId) => {
            const fDef = FORMATIONS[fId]
            const lv = state.formationLevels[fId] ?? 1
            const slots = getFormationSlotCount(lv)
            const bonus = getFormationBonusPct(fId, lv)
            const isActive = fId === activeId
            return (
              <button
                key={fId}
                type="button"
                className={`game-btn${isActive ? ' is-primary' : ''}`}
                style={{ textAlign: 'left', padding: '0.5rem 0.65rem' }}
                onClick={() => {
                  onDispatch({ type: 'SET_ACTIVE_FORMATION', formationId: fId })
                  setSelectedSlot(fDef.slotsByUnlockOrder[0])
                }}
              >
                <div className="row-between">
                  <span>{pickLocalized(language, fDef.nameVi, fDef.nameEn)}</span>
                  <span>{formatLevel(language, lv)}</span>
                </div>
                <div className="muted-text" style={{ fontSize: '0.72rem', marginTop: '0.18rem' }}>
                  +{bonus}% {pickLocalized(language, fDef.bonusStatLabelVi, fDef.bonusStatLabelEn)}{' '}
                  · {copy.formation.slotsShort(slots)}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      <div className="formation-layout">
        <div className="section-card" style={{ marginBottom: 0 }}>
          <div className="row-between" style={{ marginBottom: '0.5rem' }}>
            <h3 className="section-heading" style={{ margin: 0 }}>
              {copy.formation.boardTitle(
                pickLocalized(language, activeDef.nameVi, activeDef.nameEn),
              )}
            </h3>
            <span className="muted-text">
              +{getFormationBonusPct(activeId, activeLevel)}%{' '}
              {pickLocalized(language, activeDef.bonusStatLabelVi, activeDef.bonusStatLabelEn)}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '0.45rem',
              marginBottom: '0.3rem',
              textAlign: 'center',
              fontSize: '0.7rem',
              color: 'var(--text-muted)',
            }}
          >
            {copy.formation.colLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>

          <div className="grid-3x3">
            {DISPLAY_SLOT_ROWS.flat().map((slot) => {
              const isUnlocked = unlockedSlots.includes(slot)
              const assignedId = assignments[slot]
              const template = assignedId ? GENERALS[assignedId] : undefined
              const owned = assignedId ? state.generals[assignedId] : undefined
              const troopMeta = template ? TROOP_CLASSES[template.troopClass] : undefined

              return (
                <button
                  key={slot}
                  type="button"
                  disabled={!isUnlocked}
                  className={`grid-slot-btn${currentSelectedSlot === slot ? ' is-selected' : ''}${!isUnlocked ? ' is-locked' : ''}`}
                  onClick={() => setSelectedSlot(slot)}
                >
                  <span className="slot-coord">{copy.formation.slotCoord(slot + 1)}</span>
                  {!isUnlocked ? (
                    <span className="muted-text">{copy.formation.lockedSlot}</span>
                  ) : template && owned && troopMeta ? (
                    <>
                      <strong style={{ color: 'var(--gold-bright)' }}>
                        {pickLocalized(language, template.nameVi, template.nameEn)}
                      </strong>
                      <span
                        style={{
                          fontSize: '0.68rem',
                          color: troopMeta.badgeColor,
                          marginTop: '2px',
                        }}
                      >
                        {pickLocalized(language, troopMeta.nameVi, troopMeta.nameEn)} ·{' '}
                        {formatLevel(language, owned.level)}
                      </span>
                      <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                        {owned.currentTroops}/{getGeneralMaxTroops(owned.id, owned.level)}
                      </span>
                    </>
                  ) : (
                    <span className="muted-text">{copy.formation.emptySlot}</span>
                  )}
                </button>
              )
            })}
          </div>

          {assignments[currentSelectedSlot] && (
            <button
              type="button"
              className="game-btn is-compact"
              style={{ marginTop: '0.6rem' }}
              onClick={() =>
                onDispatch({
                  type: 'ASSIGN_FORMATION_SLOT',
                  formationId: activeId,
                  slot: currentSelectedSlot,
                  generalId: null,
                })
              }
            >
              {copy.formation.removeFromSlotBtn(currentSelectedSlot + 1)}
            </button>
          )}
        </div>

        <div className="section-card" style={{ marginBottom: 0 }}>
          <h3 className="section-heading">
            {copy.formation.assignToSlotTitle(currentSelectedSlot + 1)}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {Object.values(state.generals).map((owned) => {
              const template = GENERALS[owned.id]
              if (!template) return null
              const troopMeta = TROOP_CLASSES[template.troopClass]
              const equipped: EquipmentItem[] = Object.values(owned.equipment)
                .map((id) => (id ? itemById.get(id) : undefined))
                .filter((x): x is EquipmentItem => Boolean(x))

              const stats = computeGeneralStats(
                owned,
                template,
                equipped,
                activeId,
                activeLevel,
                state.techLevels,
              )

              const placedSlotEntry = Object.entries(assignments).find(
                ([, gId]) => gId === owned.id,
              )

              return (
                <div
                  key={owned.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    padding: '0.45rem 0.55rem',
                    borderRadius: '7px',
                    background: 'rgba(15, 22, 21, 0.72)',
                    border: '1px solid rgba(216, 174, 92, 0.2)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                      {pickLocalized(language, template.nameVi, template.nameEn)}{' '}
                      <span style={{ color: troopMeta.badgeColor, fontSize: '0.74rem' }}>
                        ({pickLocalized(language, troopMeta.nameVi, troopMeta.nameEn)})
                      </span>
                    </div>
                    <div className="muted-text" style={{ fontSize: '0.72rem' }}>
                      {copy.formation.officerSummary(
                        formatLevel(language, owned.level),
                        stats.powerScore,
                        pickLocalized(language, template.skill.nameVi, template.skill.nameEn),
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`game-btn is-compact${placedSlotEntry && Number(placedSlotEntry[0]) === currentSelectedSlot ? ' is-gold' : ''}`}
                    onClick={() =>
                      onDispatch({
                        type: 'ASSIGN_FORMATION_SLOT',
                        formationId: activeId,
                        slot: currentSelectedSlot,
                        generalId: owned.id,
                      })
                    }
                  >
                    {placedSlotEntry
                      ? Number(placedSlotEntry[0]) === currentSelectedSlot
                        ? copy.formation.assignedHereBtn
                        : copy.formation.swapSlotBtn(Number(placedSlotEntry[0]) + 1)
                      : copy.formation.deployHereBtn}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
