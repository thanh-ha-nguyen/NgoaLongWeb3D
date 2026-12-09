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
import type { EquipmentItem, GameAction, GameState, GridSlot } from '../game/types.ts'

interface FormationEditorProps {
  state: GameState
  onDispatch: (action: GameAction) => void
}

// Left side faces right toward enemy: back (col 2) -> mid (col 1) -> front (col 0)
const DISPLAY_SLOT_ROWS: Array<[GridSlot, GridSlot, GridSlot]> = [
  [2, 1, 0],
  [5, 4, 3],
  [8, 7, 6],
]

const COL_LABELS = ['Hậu (Back)', 'Trung (Mid)', 'Tiền (Front →)']

export function FormationEditor({ state, onDispatch }: FormationEditorProps) {
  const activeId = state.activeFormationId
  const activeDef = FORMATIONS[activeId]
  const activeLevel = state.formationLevels[activeId] ?? 1
  const unlockedSlots = activeDef.slotsByUnlockOrder.slice(0, getFormationSlotCount(activeLevel))
  const [selectedSlot, setSelectedSlot] = useState<GridSlot>(unlockedSlots[0])

  const assignments = state.formationAssignments[activeId] ?? {}
  const itemById = new Map(state.inventory.map((i) => [i.instanceId, i]))
  const currentSelectedSlot = unlockedSlots.includes(selectedSlot) ? selectedSlot : unlockedSlots[0]
  const squadPower = computeTotalSquadPower(state)

  return (
    <div>
      <div className="section-card">
        <div className="row-between">
          <div>
            <h3 className="section-heading">Chọn Trận Pháp · Active Formation</h3>
            <p className="muted-text" style={{ margin: 0 }}>
              Thăng cấp trận pháp tại Phủ Sách Lược để mở khóa vị trí thứ 4 (Lv.3) và thứ 5 (Lv.5).
            </p>
          </div>
          <div className="badge-pill">
            Tổng Lực Chiến: <strong style={{ color: 'var(--gold-bright)' }}>{squadPower}</strong>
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
                  <span>
                    {fDef.nameVi} <small>({fDef.nameEn})</small>
                  </span>
                  <span>Lv.{lv}</span>
                </div>
                <div className="muted-text" style={{ fontSize: '0.72rem', marginTop: '0.18rem' }}>
                  +{bonus}% {fDef.bonusStatLabelVi} · {slots} tướng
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
              Bàn Cờ 3×3 ({activeDef.nameVi})
            </h3>
            <span className="muted-text">
              +{getFormationBonusPct(activeId, activeLevel)}% {activeDef.bonusStatLabelVi}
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
            {COL_LABELS.map((label) => (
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
                  <span className="slot-coord">Ô #{slot + 1}</span>
                  {!isUnlocked ? (
                    <span className="muted-text">Khóa</span>
                  ) : template && owned ? (
                    <>
                      <strong style={{ color: 'var(--gold-bright)' }}>{template.nameVi}</strong>
                      <span
                        style={{
                          fontSize: '0.68rem',
                          color: troopMeta?.badgeColor,
                          marginTop: '2px',
                        }}
                      >
                        {troopMeta?.nameVi} · Lv.{owned.level}
                      </span>
                      <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                        {owned.currentTroops}/{getGeneralMaxTroops(owned.id, owned.level)}
                      </span>
                    </>
                  ) : (
                    <span className="muted-text">+ Trống</span>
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
              Gỡ tướng khỏi Ô #{currentSelectedSlot + 1}
            </button>
          )}
        </div>

        <div className="section-card" style={{ marginBottom: 0 }}>
          <h3 className="section-heading">Chọn Tướng vào Ô #{currentSelectedSlot + 1}</h3>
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
                      {template.nameVi}{' '}
                      <span style={{ color: troopMeta.badgeColor, fontSize: '0.74rem' }}>
                        ({troopMeta.nameVi})
                      </span>
                    </div>
                    <div className="muted-text" style={{ fontSize: '0.72rem' }}>
                      Lv.{owned.level} · LC {stats.powerScore} · Skill: {template.skill.nameVi}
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
                        ? 'Đang ở ô này'
                        : `Đổi (Ô #${Number(placedSlotEntry[0]) + 1})`
                      : 'Xếp vào ô'}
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
