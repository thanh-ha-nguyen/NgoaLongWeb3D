import { useState } from 'react'
import {
  ALL_STAGES,
  BUILDING_ORDER,
  BUILDINGS,
  CAMPAIGN_MAPS,
  EQUIPMENT_TEMPLATES,
  FORMATION_ORDER,
  FORMATIONS,
  GENERALS,
  RARITY_META,
  SEASONS,
  SLOT_LABELS,
  TECH_ORDER,
  TECHS,
  TROOP_CLASSES,
  TROOP_COUNTER_MATRIX,
  getBuildingUpgradeCost,
  getEnhanceCost,
  getEquipmentStat,
  getExpForNextLevel,
  getFormationBonusPct,
  getFormationSlotCount,
  getFormationUpgradeCost,
  getMainHallCap,
  getMaxGrain,
  getMaxReserveTroops,
  getTaxYield,
  getTechUpgradeCost,
} from '../game/data.ts'
import { computeGeneralStats } from '../game/combatEngine.ts'
import { getEquippedItemOwnerMap, getGeneralMaxTroops } from '../game/gameState.ts'
import type {
  BuildingId,
  EquipmentItem,
  EquipmentSlot,
  GameAction,
  GameState,
  TroopClass,
} from '../game/types.ts'
import { FormationEditor } from './FormationEditor.tsx'
import { ModalDialog } from './ModalDialog.tsx'

interface BuildingModalProps {
  openBuilding: BuildingId | null
  activeTab?: string
  state: GameState
  onDispatch: (action: GameAction) => void
  onSelectBuilding: (id: BuildingId, tab?: string) => void
  onSelectTab: (tab: string) => void
  onClose: () => void
}

const TROOP_ORDER: TroopClass[] = ['infantry', 'spearman', 'cavalry', 'archer', 'strategist']
const EQUIP_SLOT_ORDER: EquipmentSlot[] = ['weapon', 'armor', 'horse', 'cloak', 'book', 'shield']

export function BuildingModal({
  openBuilding,
  activeTab,
  state,
  onDispatch,
  onSelectBuilding,
  onSelectTab,
  onClose,
}: BuildingModalProps) {
  const [selectedGeneralId, setSelectedGeneralId] = useState<string>('quan-binh')

  const tgTab: 'generals' | 'formation' | 'recruit' | 'matrix' =
    activeTab === 'formation' || activeTab === 'recruit' || activeTab === 'matrix'
      ? activeTab
      : 'generals'
  const armoryTab: 'gear' | 'shop' = activeTab === 'shop' ? 'shop' : 'gear'
  const strategyTab: 'tech' | 'formations' = activeTab === 'formations' ? 'formations' : 'tech'

  if (!openBuilding) {
    return (
      <ModalDialog open={false} title="" onClose={onClose}>
        <div />
      </ModalDialog>
    )
  }

  const def = BUILDINGS[openBuilding]
  const level = state.buildings[openBuilding]
  const mainHallCap = getMainHallCap(state.clearedStageIds)
  const cap =
    openBuilding === 'main-hall'
      ? Math.min(def.maxLevel, mainHallCap)
      : Math.min(def.maxLevel, state.buildings['main-hall'])
  const upgradeCost = getBuildingUpgradeCost(openBuilding, level)
  const canUpgrade = level < cap && state.silver >= upgradeCost

  const ownedGeneralIds = Object.keys(state.generals)
  const activeGeneralId = state.generals[selectedGeneralId] ? selectedGeneralId : ownedGeneralIds[0]
  const equippedOwnerMap = getEquippedItemOwnerMap(state)
  const itemById = new Map(state.inventory.map((i) => [i.instanceId, i]))

  const renderMainHall = () => {
    const taxYield = getTaxYield(state.buildings['main-hall'], state.buildings.market)
    return (
      <div>
        <div className="section-card">
          <div className="row-between">
            <div>
              <h3 className="section-heading">Trưng Thu Bạc · Collect Silver Tax</h3>
              <p className="muted-text" style={{ margin: 0 }}>
                Thu ngân lượng từ Thành Chính & Chợ để nâng cấp kiến trúc và cường hóa trang bị.
              </p>
            </div>
            <button
              id="collect-tax-btn"
              type="button"
              className="game-btn is-gold"
              onClick={() => onDispatch({ type: 'COLLECT_TAX' })}
            >
              Trưng Thu (+{taxYield} Bạc)
            </button>
          </div>
        </div>

        <div className="section-card">
          <h3 className="section-heading">Tổng Quan Kiến Trúc · Citadel Overview</h3>
          <div className="grid-3">
            {BUILDING_ORDER.map((bId) => {
              const bDef = BUILDINGS[bId]
              return (
                <button
                  key={bId}
                  type="button"
                  className="game-btn"
                  style={{ textAlign: 'left', padding: '0.55rem 0.7rem' }}
                  onClick={() => onSelectBuilding(bId)}
                >
                  <div className="row-between">
                    <strong>{bDef.nameVi}</strong>
                    <span style={{ color: 'var(--gold-bright)' }}>Lv.{state.buildings[bId]}</span>
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.72rem', marginTop: '0.15rem' }}>
                    {bDef.nameEn}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="section-card" style={{ marginBottom: 0 }}>
          <h3 className="section-heading">Mốc Mở Giới Hạn Thành Chính · Boss Unlocks</h3>
          <div className="grid-3">
            {CAMPAIGN_MAPS.map((map) => {
              const boss = map.stages[map.stages.length - 1]
              const cleared = boss ? state.clearedStageIds.includes(boss.id) : false
              return (
                <div
                  key={map.id}
                  style={{
                    padding: '0.5rem 0.65rem',
                    borderRadius: '7px',
                    background: 'rgba(15, 22, 21, 0.7)',
                    border: '1px solid rgba(216, 174, 92, 0.2)',
                  }}
                >
                  <div className="row-between">
                    <strong style={{ fontSize: '0.82rem' }}>{map.nameVi}</strong>
                    <span className="badge-pill">
                      {cleared ? '✓ Đã thông' : `Mở Lv.${map.unlocksMainHallCap}`}
                    </span>
                  </div>
                  <p className="muted-text" style={{ margin: '0.25rem 0 0', fontSize: '0.72rem' }}>
                    Boss: {boss?.nameVi}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  const renderTrainingGround = () => {
    const owned = activeGeneralId ? state.generals[activeGeneralId] : undefined
    const template = activeGeneralId ? GENERALS[activeGeneralId] : undefined
    const equippedItems: EquipmentItem[] = owned
      ? Object.values(owned.equipment)
          .map((id) => (id ? itemById.get(id) : undefined))
          .filter((x): x is EquipmentItem => Boolean(x))
      : []

    const stats =
      owned && template
        ? computeGeneralStats(
            owned,
            template,
            equippedItems,
            state.activeFormationId,
            state.formationLevels[state.activeFormationId] ?? 1,
            state.techLevels,
          )
        : null

    return (
      <div>
        <div className="panel-tabs">
          <button
            type="button"
            className={`game-btn${tgTab === 'generals' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('generals')}
          >
            Võ Tướng & Huấn Luyện
          </button>
          <button
            type="button"
            className={`game-btn${tgTab === 'formation' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('formation')}
          >
            Trận Pháp 3×3
          </button>
          <button
            type="button"
            className={`game-btn${tgTab === 'recruit' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('recruit')}
          >
            Chiêu Mộ Tướng ({state.unlockedGeneralIds.length - ownedGeneralIds.length} chờ)
          </button>
          <button
            type="button"
            className={`game-btn${tgTab === 'matrix' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('matrix')}
          >
            Khắc Chế Binh Chủng
          </button>
        </div>

        {tgTab === 'generals' && owned && template && stats && (
          <div className="grid-2">
            <div className="section-card" style={{ marginBottom: 0 }}>
              <h3 className="section-heading">Danh Sách Võ Tướng Sở Hữu</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {ownedGeneralIds.map((gId) => {
                  const gTemp = GENERALS[gId]
                  const gOwn = state.generals[gId]
                  const troopMeta = TROOP_CLASSES[gTemp.troopClass]
                  return (
                    <button
                      key={gId}
                      type="button"
                      className={`game-btn${gId === activeGeneralId ? ' is-primary' : ''}`}
                      style={{ textAlign: 'left' }}
                      onClick={() => setSelectedGeneralId(gId)}
                    >
                      <div className="row-between">
                        <span>
                          {gTemp.nameVi} <small>({troopMeta.nameVi})</small>
                        </span>
                        <span>Lv.{gOwn.level}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="section-card" style={{ marginBottom: 0 }}>
              <div className="row-between">
                <div>
                  <h3 className="section-heading" style={{ marginBottom: '0.1rem' }}>
                    {template.nameVi} ({template.nameEn})
                  </h3>
                  <div className="muted-text" style={{ fontSize: '0.74rem' }}>
                    {template.titleVi} ·{' '}
                    <span style={{ color: TROOP_CLASSES[template.troopClass].badgeColor }}>
                      {TROOP_CLASSES[template.troopClass].nameVi}
                    </span>
                  </div>
                </div>
                <div className="badge-pill">LC {stats.powerScore}</div>
              </div>

              <div className="muted-text" style={{ margin: '0.5rem 0', fontSize: '0.76rem' }}>
                Cấp {owned.level}/{state.buildings['main-hall']} · EXP {owned.exp}/
                {getExpForNextLevel(owned.level)} · Binh lực {owned.currentTroops}/{stats.maxTroops}
              </div>

              <div className="row-between" style={{ gap: '0.4rem', marginBottom: '0.65rem' }}>
                <button
                  type="button"
                  className="game-btn is-gold is-compact"
                  disabled={owned.level >= state.buildings['main-hall'] || state.merit < 60}
                  onClick={() =>
                    onDispatch({ type: 'TRAIN_GENERAL', generalId: owned.id, mode: 'merit' })
                  }
                >
                  Huấn Luyện (-60 Chiến Công)
                </button>
                <button
                  type="button"
                  className="game-btn is-compact"
                  disabled={owned.level >= state.buildings['main-hall'] || state.silver < 120}
                  onClick={() =>
                    onDispatch({ type: 'TRAIN_GENERAL', generalId: owned.id, mode: 'silver' })
                  }
                >
                  Huấn Luyện (-120 Bạc)
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '0.35rem',
                  fontSize: '0.74rem',
                  marginBottom: '0.65rem',
                }}
              >
                <div className="badge-pill">Vật Công: {stats.physicalAtk}</div>
                <div className="badge-pill">Vật Phòng: {stats.physicalDef}</div>
                <div className="badge-pill">Chiến Công: {stats.tacticAtk}</div>
                <div className="badge-pill">Chiến Phòng: {stats.tacticDef}</div>
                <div className="badge-pill">Mưu Công: {stats.strategyAtk}</div>
                <div className="badge-pill">Mưu Phòng: {stats.strategyDef}</div>
              </div>

              <div
                style={{
                  padding: '0.5rem 0.6rem',
                  borderRadius: '7px',
                  background: 'rgba(15, 22, 21, 0.72)',
                  marginBottom: '0.65rem',
                }}
              >
                <strong style={{ fontSize: '0.78rem', color: 'var(--gold-bright)' }}>
                  Kỹ Năng Sĩ Khí 100: {template.skill.nameVi} ({template.skill.nameEn})
                </strong>
                <p className="muted-text" style={{ margin: '0.2rem 0 0', fontSize: '0.74rem' }}>
                  {template.skill.descriptionVi}
                </p>
              </div>

              <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.8rem', color: 'var(--gold)' }}>
                Trang Bị Đang Đeo (6 ô)
              </h4>
              <div className="grid-2" style={{ gap: '0.35rem' }}>
                {EQUIP_SLOT_ORDER.map((slot) => {
                  const slotMeta = SLOT_LABELS[slot]
                  const eqId = owned.equipment[slot]
                  const item = eqId ? itemById.get(eqId) : undefined
                  const itemTemplate = item ? EQUIPMENT_TEMPLATES[item.templateId] : undefined
                  return (
                    <div
                      key={slot}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.35rem',
                        padding: '0.35rem 0.45rem',
                        borderRadius: '6px',
                        background: 'rgba(15, 22, 21, 0.7)',
                        fontSize: '0.73rem',
                      }}
                    >
                      <div>
                        <span className="muted-text">{slotMeta.nameVi}: </span>
                        {item && itemTemplate ? (
                          <strong style={{ color: RARITY_META[itemTemplate.rarity].color }}>
                            {itemTemplate.nameVi} +{item.level}
                          </strong>
                        ) : (
                          <span className="muted-text">Trống</span>
                        )}
                      </div>
                      {item && (
                        <button
                          type="button"
                          className="game-btn is-compact"
                          onClick={() =>
                            onDispatch({ type: 'UNEQUIP_ITEM', generalId: owned.id, slot })
                          }
                        >
                          Tháo
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {tgTab === 'formation' && <FormationEditor state={state} onDispatch={onDispatch} />}

        {tgTab === 'recruit' && (
          <div className="grid-2">
            {Object.values(GENERALS).map((gTemp) => {
              const isOwned = Boolean(state.generals[gTemp.id])
              const isUnlocked = state.unlockedGeneralIds.includes(gTemp.id)
              const troopMeta = TROOP_CLASSES[gTemp.troopClass]
              const unlockStage = gTemp.unlockStageId ? ALL_STAGES[gTemp.unlockStageId] : undefined
              return (
                <div key={gTemp.id} className="section-card" style={{ marginBottom: 0 }}>
                  <div className="row-between">
                    <div>
                      <strong>{gTemp.nameVi}</strong>{' '}
                      <small className="muted-text">({gTemp.nameEn})</small>
                      <div style={{ fontSize: '0.73rem', color: troopMeta.badgeColor }}>
                        {troopMeta.nameVi} · Thống {gTemp.leadership} / Võ {gTemp.might} / Trí{' '}
                        {gTemp.intellect}
                      </div>
                    </div>
                    {isOwned ? (
                      <span className="badge-pill" style={{ color: '#6ee79c' }}>
                        ✓ Đã chiêu mộ
                      </span>
                    ) : isUnlocked ? (
                      <button
                        type="button"
                        className="game-btn is-gold is-compact"
                        disabled={state.silver < gTemp.recruitCostSilver}
                        onClick={() => onDispatch({ type: 'RECRUIT_GENERAL', generalId: gTemp.id })}
                      >
                        Chiêu Mộ ({gTemp.recruitCostSilver} Bạc)
                      </button>
                    ) : (
                      <span className="badge-pill">
                        Thắng ải: {unlockStage?.nameVi ?? gTemp.unlockStageId}
                      </span>
                    )}
                  </div>
                  <p className="muted-text" style={{ margin: '0.35rem 0 0', fontSize: '0.74rem' }}>
                    <strong>{gTemp.skill.nameVi}:</strong> {gTemp.skill.descriptionVi}
                  </p>
                </div>
              )
            })}
          </div>
        )}

        {tgTab === 'matrix' && (
          <div className="section-card" style={{ marginBottom: 0 }}>
            <h3 className="section-heading">Bảng Khắc Chế Binh Chủng · Troop Counter Matrix</h3>
            <p className="muted-text">
              Bộ Binh khắc Thương Binh (125%) · Thương Binh khắc Kỵ Binh (125%) & Cung (150%) · Kỵ
              Binh khắc Bộ Binh (125%).
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '0.8rem',
                  textAlign: 'center',
                }}
              >
                <thead>
                  <tr>
                    <th style={{ padding: '0.45rem', textAlign: 'left' }}>Công \ Thủ</th>
                    {TROOP_ORDER.map((t) => (
                      <th
                        key={t}
                        style={{ padding: '0.45rem', color: TROOP_CLASSES[t].badgeColor }}
                      >
                        {TROOP_CLASSES[t].nameVi}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TROOP_ORDER.map((atk) => (
                    <tr key={atk} style={{ borderTop: '1px solid rgba(216, 174, 92, 0.16)' }}>
                      <td
                        style={{
                          padding: '0.45rem',
                          textAlign: 'left',
                          fontWeight: 600,
                          color: TROOP_CLASSES[atk].badgeColor,
                        }}
                      >
                        {TROOP_CLASSES[atk].nameVi}
                      </td>
                      {TROOP_ORDER.map((defT) => {
                        const mult = TROOP_COUNTER_MATRIX[atk][defT]
                        const color =
                          mult > 1 ? '#6ee79c' : mult < 1 ? '#e87a6b' : 'var(--text-muted)'
                        return (
                          <td key={defT} style={{ padding: '0.45rem', color, fontWeight: 600 }}>
                            {Math.round(mult * 100)}%
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    )
  }

  const renderBarracks = () => {
    const maxReserve = getMaxReserveTroops(level)
    const space = Math.max(0, maxReserve - state.reserveTroops)

    return (
      <div>
        <div className="section-card">
          <div className="row-between">
            <div>
              <h3 className="section-heading">Binh Lực Dự Bị · Reserve Troops</h3>
              <p className="muted-text" style={{ margin: 0 }}>
                Hiện có <strong>{state.reserveTroops.toLocaleString()}</strong> /{' '}
                {maxReserve.toLocaleString()} binh sĩ (1 Lúa = 1 Lính).
              </p>
            </div>
            <div className="row-between" style={{ gap: '0.4rem' }}>
              <button
                type="button"
                className="game-btn is-primary"
                disabled={state.reserveTroops <= 0}
                onClick={() => onDispatch({ type: 'REPLENISH_ALL_GENERALS' })}
              >
                Bổ Sung Đầy Tướng
              </button>
              <button
                type="button"
                className="game-btn is-gold"
                disabled={space <= 0}
                onClick={() => onDispatch({ type: 'CLAIM_MILITIA' })}
              >
                Nghĩa Binh (+Miễn Phí)
              </button>
            </div>
          </div>

          <div className="row-between" style={{ gap: '0.45rem', marginTop: '0.75rem' }}>
            {[200, 500, 1000].map((amt) => (
              <button
                key={amt}
                type="button"
                className="game-btn"
                disabled={space <= 0 || state.grain <= 0}
                onClick={() => onDispatch({ type: 'RECRUIT_RESERVE_TROOPS', amount: amt })}
              >
                Chiêu +{amt} Lính (-{Math.min(amt, space, state.grain)} Lúa)
              </button>
            ))}
          </div>
        </div>

        <div className="section-card" style={{ marginBottom: 0 }}>
          <h3 className="section-heading">Quân Số Các Tướng · General Troop Status</h3>
          <div className="grid-2">
            {ownedGeneralIds.map((gId) => {
              const own = state.generals[gId]
              const temp = GENERALS[gId]
              const max = getGeneralMaxTroops(gId, own.level)
              return (
                <div
                  key={gId}
                  style={{
                    padding: '0.5rem 0.65rem',
                    borderRadius: '7px',
                    background: 'rgba(15, 22, 21, 0.7)',
                  }}
                >
                  <div className="row-between" style={{ marginBottom: '0.25rem' }}>
                    <strong style={{ fontSize: '0.82rem' }}>{temp.nameVi}</strong>
                    <span className="muted-text">
                      {own.currentTroops} / {max}
                    </span>
                  </div>
                  <progress className="army-progress" value={own.currentTroops} max={max} />
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  const renderArmory = () => {
    const shopTemplates = Object.values(EQUIPMENT_TEMPLATES).filter(
      (t) => t.buyCostSilver !== undefined,
    )

    return (
      <div>
        <div className="panel-tabs">
          <button
            type="button"
            className={`game-btn${armoryTab === 'gear' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('gear')}
          >
            Kho Trang Bị & Cường Hóa ({state.inventory.length})
          </button>
          <button
            type="button"
            className={`game-btn${armoryTab === 'shop' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('shop')}
          >
            Mua Trang Bị Cơ Bản
          </button>
        </div>

        {armoryTab === 'gear' && (
          <div>
            <div className="section-card">
              <div className="row-between">
                <span className="muted-text">
                  Trang bị nhanh cho tướng (giới hạn cường hóa tối đa bằng cấp Cửa Hiệu Lv.{level}):
                </span>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  {ownedGeneralIds.map((gId) => (
                    <button
                      key={gId}
                      type="button"
                      className={`game-btn is-compact${gId === activeGeneralId ? ' is-primary' : ''}`}
                      onClick={() => setSelectedGeneralId(gId)}
                    >
                      {GENERALS[gId].nameVi}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid-2">
              {state.inventory.map((item) => {
                const temp = EQUIPMENT_TEMPLATES[item.templateId]
                if (!temp) return null
                const slotMeta = SLOT_LABELS[temp.slot]
                const statVal = getEquipmentStat(temp, item.level)
                const enhCost = getEnhanceCost(temp, item.level)
                const ownerId = equippedOwnerMap.get(item.instanceId)
                const ownerName = ownerId ? GENERALS[ownerId]?.nameVi : null

                return (
                  <div key={item.instanceId} className="section-card" style={{ marginBottom: 0 }}>
                    <div className="row-between">
                      <div>
                        <strong style={{ color: RARITY_META[temp.rarity].color }}>
                          {temp.nameVi} +{item.level}
                        </strong>
                        <div className="muted-text" style={{ fontSize: '0.73rem' }}>
                          {slotMeta.nameVi} · +{statVal} {slotMeta.statVi}
                        </div>
                      </div>
                      {ownerName && (
                        <span className="badge-pill" style={{ color: 'var(--gold-bright)' }}>
                          Đang đeo: {ownerName}
                        </span>
                      )}
                    </div>

                    <div className="row-between" style={{ marginTop: '0.55rem', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className="game-btn is-gold is-compact"
                        disabled={item.level >= level || state.silver < enhCost}
                        onClick={() =>
                          onDispatch({ type: 'ENHANCE_EQUIPMENT', instanceId: item.instanceId })
                        }
                      >
                        {item.level >= level
                          ? `Đạt trần Lv.${level}`
                          : `Cường Hóa (${enhCost} Bạc)`}
                      </button>

                      {activeGeneralId && (
                        <button
                          type="button"
                          className="game-btn is-compact"
                          disabled={ownerId === activeGeneralId}
                          onClick={() =>
                            onDispatch({
                              type: 'EQUIP_ITEM',
                              generalId: activeGeneralId,
                              instanceId: item.instanceId,
                            })
                          }
                        >
                          {ownerId === activeGeneralId
                            ? 'Đã trang bị'
                            : `Đeo cho ${GENERALS[activeGeneralId].nameVi}`}
                        </button>
                      )}

                      <button
                        type="button"
                        className="game-btn is-compact"
                        onClick={() =>
                          onDispatch({ type: 'SELL_EQUIPMENT', instanceId: item.instanceId })
                        }
                      >
                        Bán
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {armoryTab === 'shop' && (
          <div className="grid-2">
            {shopTemplates.map((temp) => {
              const slotMeta = SLOT_LABELS[temp.slot]
              const cost = temp.buyCostSilver ?? 0
              return (
                <div key={temp.id} className="section-card" style={{ marginBottom: 0 }}>
                  <div className="row-between">
                    <div>
                      <strong>{temp.nameVi}</strong>{' '}
                      <small className="muted-text">({temp.nameEn})</small>
                      <div className="muted-text" style={{ fontSize: '0.74rem' }}>
                        {slotMeta.nameVi} · +{temp.baseStat} {slotMeta.statVi} (+{temp.statPerLevel}
                        /cấp)
                      </div>
                    </div>
                    <button
                      type="button"
                      className="game-btn is-gold is-compact"
                      disabled={state.silver < cost}
                      onClick={() => onDispatch({ type: 'BUY_EQUIPMENT', templateId: temp.id })}
                    >
                      Mua ({cost} Bạc)
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const renderStrategyHall = () => (
    <div>
      <div className="panel-tabs">
        <button
          type="button"
          className={`game-btn${strategyTab === 'tech' ? ' is-primary' : ''}`}
          onClick={() => onSelectTab('tech')}
        >
          Khoa Kỹ Toàn Quân (6 nhánh)
        </button>
        <button
          type="button"
          className={`game-btn${strategyTab === 'formations' ? ' is-primary' : ''}`}
          onClick={() => onSelectTab('formations')}
        >
          Thăng Cấp Trận Pháp
        </button>
      </div>

      {strategyTab === 'tech' && (
        <div className="grid-2">
          {TECH_ORDER.map((tId) => {
            const tDef = TECHS[tId]
            const tLv = state.techLevels[tId] ?? 1
            const cost = getTechUpgradeCost(tLv)
            return (
              <div key={tId} className="section-card" style={{ marginBottom: 0 }}>
                <div className="row-between">
                  <div>
                    <strong>{tDef.nameVi}</strong>
                    <div className="muted-text" style={{ fontSize: '0.73rem' }}>
                      Lv.{tLv}/{level} · +{(tLv - 1) * tDef.bonusPerLevel} chỉ số
                    </div>
                  </div>
                  <button
                    type="button"
                    className="game-btn is-gold is-compact"
                    disabled={tLv >= level || state.merit < cost}
                    onClick={() => onDispatch({ type: 'UPGRADE_TECH', techId: tId })}
                  >
                    {tLv >= level ? 'Đạt trần' : `Nâng (${cost} C.Công)`}
                  </button>
                </div>
                <p className="muted-text" style={{ margin: '0.3rem 0 0', fontSize: '0.74rem' }}>
                  {tDef.descriptionVi}
                </p>
              </div>
            )
          })}
        </div>
      )}

      {strategyTab === 'formations' && (
        <div className="grid-2">
          {FORMATION_ORDER.map((fId) => {
            const fDef = FORMATIONS[fId]
            const fLv = state.formationLevels[fId] ?? 1
            const cost = getFormationUpgradeCost(fLv)
            const slots = getFormationSlotCount(fLv)
            return (
              <div key={fId} className="section-card" style={{ marginBottom: 0 }}>
                <div className="row-between">
                  <div>
                    <strong>
                      {fDef.nameVi} <small className="muted-text">({fDef.nameEn})</small>
                    </strong>
                    <div className="muted-text" style={{ fontSize: '0.73rem' }}>
                      Lv.{fLv}/{level} · {slots} vị trí · +{getFormationBonusPct(fId, fLv)}%{' '}
                      {fDef.bonusStatLabelVi}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="game-btn is-gold is-compact"
                    disabled={fLv >= level || state.merit < cost}
                    onClick={() => onDispatch({ type: 'UPGRADE_FORMATION', formationId: fId })}
                  >
                    {fLv >= level ? 'Đạt trần' : `Nâng (${cost} C.Công)`}
                  </button>
                </div>
                <p className="muted-text" style={{ margin: '0.3rem 0 0', fontSize: '0.73rem' }}>
                  Lv.3 mở 4 tướng · Lv.5 mở tối đa 5 tướng ra trận.
                </p>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  const renderMarket = () => {
    const seasonInfo = SEASONS[state.season]
    const maxGrain = getMaxGrain(level)
    const space = Math.max(0, maxGrain - state.grain)

    return (
      <div>
        <div className="section-card">
          <div className="row-between">
            <div>
              <h3 className="section-heading">
                Giá Lương Thảo Mùa {seasonInfo.nameVi} ({seasonInfo.nameEn})
              </h3>
              <p className="muted-text" style={{ margin: 0 }}>
                Giá hiện tại: <strong>{state.marketGrainPrice} Bạc / 1 Lúa</strong> · Kho chứa:{' '}
                {state.grain.toLocaleString()} / {maxGrain.toLocaleString()} Lúa.
              </p>
            </div>
            <button
              type="button"
              className="game-btn"
              onClick={() => onDispatch({ type: 'ADVANCE_SEASON' })}
            >
              Sang Mùa (Đổi Giá & Thu Hoạch)
            </button>
          </div>
        </div>

        <div className="grid-2">
          <div className="section-card" style={{ marginBottom: 0 }}>
            <h3 className="section-heading">Mua Lúa · Buy Grain</h3>
            <p className="muted-text">Mua vào khi mùa Hạ / Thu giá rẻ để tích trữ chiêu binh.</p>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              {[100, 300, 600].map((amt) => {
                const actual = Math.min(amt, space)
                const cost = Math.round(actual * state.marketGrainPrice)
                return (
                  <button
                    key={amt}
                    type="button"
                    className="game-btn is-gold"
                    disabled={actual <= 0 || state.silver < cost}
                    onClick={() =>
                      onDispatch({ type: 'TRADE_GRAIN', direction: 'buy', amount: amt })
                    }
                  >
                    +{actual} Lúa (-{cost} Bạc)
                  </button>
                )
              })}
            </div>
          </div>

          <div className="section-card" style={{ marginBottom: 0 }}>
            <h3 className="section-heading">Bán Lúa · Sell Grain</h3>
            <p className="muted-text">Bán ra vào mùa Đông / Xuân giá cao để thu thêm Bạc.</p>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              {[100, 300, 600].map((amt) => {
                const actual = Math.min(amt, state.grain)
                const gain = Math.round(actual * state.marketGrainPrice)
                return (
                  <button
                    key={amt}
                    type="button"
                    className="game-btn is-primary"
                    disabled={actual <= 0}
                    onClick={() =>
                      onDispatch({ type: 'TRADE_GRAIN', direction: 'sell', amount: amt })
                    }
                  >
                    -{actual} Lúa (+{gain} Bạc)
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <ModalDialog
      open
      kicker={`${def.categoryVi} · ${def.categoryEn}`}
      title={`${def.nameVi} (${def.nameEn}) — Lv.${level}`}
      subtitle={def.descriptionVi}
      onClose={onClose}
    >
      <div className="section-card">
        <div className="row-between">
          <div>
            <strong>Nâng Cấp Kiến Trúc · Upgrade Structure</strong>
            <div className="muted-text" style={{ fontSize: '0.76rem' }}>
              {openBuilding === 'main-hall'
                ? `Giới hạn hiện tại: Lv.${cap} (đánh thắng Boss Phó Bản để mở thêm)`
                : `Giới hạn theo Thành Chính hiện tại: Lv.${cap}`}
            </div>
          </div>
          <button
            id="upgrade-building-btn"
            type="button"
            className="game-btn is-gold"
            disabled={!canUpgrade}
            onClick={() => onDispatch({ type: 'UPGRADE_BUILDING', buildingId: openBuilding })}
          >
            {level >= cap ? `Đạt trần Lv.${cap}` : `Nâng lên Lv.${level + 1} (-${upgradeCost} Bạc)`}
          </button>
        </div>
      </div>

      {openBuilding === 'main-hall' && renderMainHall()}
      {openBuilding === 'training-ground' && renderTrainingGround()}
      {openBuilding === 'barracks' && renderBarracks()}
      {openBuilding === 'armory' && renderArmory()}
      {openBuilding === 'strategy-hall' && renderStrategyHall()}
      {openBuilding === 'market' && renderMarket()}
    </ModalDialog>
  )
}
