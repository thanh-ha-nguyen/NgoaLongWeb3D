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
  TAVERN_HERO_IDS,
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
  getTavernTalkCost,
  getTaxYield,
  getTechUpgradeCost,
} from '../game/data.ts'
import { computeGeneralStats } from '../game/combatEngine.ts'
import { getEquippedItemOwnerMap, getGeneralMaxTroops } from '../game/gameState.ts'
import { formatLevel, getCopy, pickLocalized } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'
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
  language: Language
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
  language,
  onDispatch,
  onSelectBuilding,
  onSelectTab,
  onClose,
}: BuildingModalProps) {
  const [selectedGeneralId, setSelectedGeneralId] = useState<string>('quan-binh')
  const copy = getCopy(language)
  const locale = language === 'vi' ? 'vi-VN' : 'en-US'

  const tgTab: 'generals' | 'formation' | 'recruit' | 'matrix' =
    activeTab === 'formation' || activeTab === 'recruit' || activeTab === 'matrix'
      ? activeTab
      : 'generals'
  const armoryTab: 'gear' | 'shop' = activeTab === 'shop' ? 'shop' : 'gear'
  const strategyTab: 'tech' | 'formations' = activeTab === 'formations' ? 'formations' : 'tech'

  if (!openBuilding) {
    return (
      <ModalDialog open={false} title="" language={language} onClose={onClose}>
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
              <h3 className="section-heading">{copy.buildingModal.mainHall.taxTitle}</h3>
              <p className="muted-text" style={{ margin: 0 }}>
                {copy.buildingModal.mainHall.taxDesc}
              </p>
            </div>
            <button
              id="collect-tax-btn"
              type="button"
              className="game-btn is-gold"
              onClick={() => onDispatch({ type: 'COLLECT_TAX' })}
            >
              {copy.buildingModal.mainHall.collectTaxBtn(taxYield.toLocaleString(locale))}
            </button>
          </div>
        </div>

        <div className="section-card">
          <h3 className="section-heading">{copy.buildingModal.mainHall.overviewTitle}</h3>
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
                    <strong>{pickLocalized(language, bDef.nameVi, bDef.nameEn)}</strong>
                    <span style={{ color: 'var(--gold-bright)' }}>
                      {formatLevel(language, state.buildings[bId])}
                    </span>
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.72rem', marginTop: '0.15rem' }}>
                    {pickLocalized(language, bDef.categoryVi, bDef.categoryEn)}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="section-card" style={{ marginBottom: 0 }}>
          <h3 className="section-heading">{copy.buildingModal.mainHall.bossUnlocksTitle}</h3>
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
                    <strong style={{ fontSize: '0.82rem' }}>
                      {pickLocalized(language, map.nameVi, map.nameEn)}
                    </strong>
                    <span className="badge-pill">
                      {cleared
                        ? copy.buildingModal.mainHall.bossCleared
                        : copy.buildingModal.mainHall.bossUnlockCap(
                            formatLevel(language, map.unlocksMainHallCap),
                          )}
                    </span>
                  </div>
                  <p className="muted-text" style={{ margin: '0.25rem 0 0', fontSize: '0.72rem' }}>
                    {copy.buildingModal.mainHall.bossPrefix}{' '}
                    {boss ? pickLocalized(language, boss.nameVi, boss.nameEn) : ''}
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

    const tgCopy = copy.buildingModal.trainingGround

    return (
      <div>
        <div className="panel-tabs">
          <button
            type="button"
            className={`game-btn${tgTab === 'generals' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('generals')}
          >
            {tgCopy.tabGenerals}
          </button>
          <button
            type="button"
            className={`game-btn${tgTab === 'formation' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('formation')}
          >
            {tgCopy.tabFormation}
          </button>
          <button
            type="button"
            className={`game-btn${tgTab === 'recruit' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('recruit')}
          >
            {tgCopy.tabRecruit(state.unlockedGeneralIds.length - ownedGeneralIds.length)}
          </button>
          <button
            type="button"
            className={`game-btn${tgTab === 'matrix' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('matrix')}
          >
            {tgCopy.tabMatrix}
          </button>
        </div>

        {tgTab === 'generals' && owned && template && stats && (
          <div className="grid-2">
            <div className="section-card" style={{ marginBottom: 0 }}>
              <h3 className="section-heading">{tgCopy.ownedListTitle}</h3>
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
                          {pickLocalized(language, gTemp.nameVi, gTemp.nameEn)}{' '}
                          <small>
                            ({pickLocalized(language, troopMeta.nameVi, troopMeta.nameEn)})
                          </small>
                        </span>
                        <span>{formatLevel(language, gOwn.level)}</span>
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
                    {pickLocalized(language, template.nameVi, template.nameEn)}
                  </h3>
                  <div className="muted-text" style={{ fontSize: '0.74rem' }}>
                    {pickLocalized(language, template.titleVi, template.titleEn)} ·{' '}
                    <span style={{ color: TROOP_CLASSES[template.troopClass].badgeColor }}>
                      {pickLocalized(
                        language,
                        TROOP_CLASSES[template.troopClass].nameVi,
                        TROOP_CLASSES[template.troopClass].nameEn,
                      )}
                    </span>
                  </div>
                </div>
                <div className="badge-pill">
                  {tgCopy.powerShort} {stats.powerScore}
                </div>
              </div>

              <div className="muted-text" style={{ margin: '0.5rem 0', fontSize: '0.76rem' }}>
                {tgCopy.officerMeta(
                  owned.level,
                  state.buildings['main-hall'],
                  owned.exp,
                  getExpForNextLevel(owned.level),
                  owned.currentTroops,
                  stats.maxTroops,
                )}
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
                  {tgCopy.trainMeritBtn}
                </button>
                <button
                  type="button"
                  className="game-btn is-compact"
                  disabled={owned.level >= state.buildings['main-hall'] || state.silver < 120}
                  onClick={() =>
                    onDispatch({ type: 'TRAIN_GENERAL', generalId: owned.id, mode: 'silver' })
                  }
                >
                  {tgCopy.trainSilverBtn}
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
                <div className="badge-pill">
                  {tgCopy.statLabels.physicalAtk}: {stats.physicalAtk}
                </div>
                <div className="badge-pill">
                  {tgCopy.statLabels.physicalDef}: {stats.physicalDef}
                </div>
                <div className="badge-pill">
                  {tgCopy.statLabels.tacticAtk}: {stats.tacticAtk}
                </div>
                <div className="badge-pill">
                  {tgCopy.statLabels.tacticDef}: {stats.tacticDef}
                </div>
                <div className="badge-pill">
                  {tgCopy.statLabels.strategyAtk}: {stats.strategyAtk}
                </div>
                <div className="badge-pill">
                  {tgCopy.statLabels.strategyDef}: {stats.strategyDef}
                </div>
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
                  {tgCopy.skillHeader(
                    pickLocalized(language, template.skill.nameVi, template.skill.nameEn),
                  )}
                </strong>
                <p className="muted-text" style={{ margin: '0.2rem 0 0', fontSize: '0.74rem' }}>
                  {pickLocalized(
                    language,
                    template.skill.descriptionVi,
                    template.skill.descriptionEn,
                  )}
                </p>
              </div>

              <h4 style={{ margin: '0 0 0.35rem', fontSize: '0.8rem', color: 'var(--gold)' }}>
                {tgCopy.equippedTitle}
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
                        <span className="muted-text">
                          {pickLocalized(language, slotMeta.nameVi, slotMeta.nameEn)}:{' '}
                        </span>
                        {item && itemTemplate ? (
                          <strong style={{ color: RARITY_META[itemTemplate.rarity].color }}>
                            {pickLocalized(language, itemTemplate.nameVi, itemTemplate.nameEn)} +
                            {item.level}
                          </strong>
                        ) : (
                          <span className="muted-text">{tgCopy.emptySlot}</span>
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
                          {tgCopy.unequipBtn}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {tgTab === 'formation' && (
          <FormationEditor state={state} language={language} onDispatch={onDispatch} />
        )}

        {tgTab === 'recruit' && (
          <div className="grid-2">
            {Object.values(GENERALS).map((gTemp) => {
              const isOwned = Boolean(state.generals[gTemp.id])
              const isUnlocked = state.unlockedGeneralIds.includes(gTemp.id)
              const troopMeta = TROOP_CLASSES[gTemp.troopClass]
              const unlockStage = gTemp.unlockStageId ? ALL_STAGES[gTemp.unlockStageId] : undefined
              const unlockStageName = unlockStage
                ? pickLocalized(language, unlockStage.nameVi, unlockStage.nameEn)
                : (gTemp.unlockStageId ?? '')
              return (
                <div key={gTemp.id} className="section-card" style={{ marginBottom: 0 }}>
                  <div className="row-between">
                    <div>
                      <strong>{pickLocalized(language, gTemp.nameVi, gTemp.nameEn)}</strong>
                      <div style={{ fontSize: '0.73rem', color: troopMeta.badgeColor }}>
                        {tgCopy.traitLine(
                          pickLocalized(language, troopMeta.nameVi, troopMeta.nameEn),
                          gTemp.leadership,
                          gTemp.might,
                          gTemp.intellect,
                        )}
                      </div>
                    </div>
                    {isOwned ? (
                      <span className="badge-pill" style={{ color: '#6ee79c' }}>
                        {tgCopy.recruitedBadge}
                      </span>
                    ) : gTemp.recruitSource === 'tavern' ? (
                      <button
                        type="button"
                        className="game-btn is-compact"
                        onClick={() => onSelectBuilding('tavern')}
                      >
                        {tgCopy.tavernSourceBadge}
                      </button>
                    ) : isUnlocked ? (
                      <button
                        type="button"
                        className="game-btn is-gold is-compact"
                        disabled={state.silver < gTemp.recruitCostSilver}
                        onClick={() => onDispatch({ type: 'RECRUIT_GENERAL', generalId: gTemp.id })}
                      >
                        {tgCopy.recruitCostBtn(gTemp.recruitCostSilver.toLocaleString(locale))}
                      </button>
                    ) : (
                      <span className="badge-pill">{tgCopy.unlockStageBadge(unlockStageName)}</span>
                    )}
                  </div>
                  <p className="muted-text" style={{ margin: '0.35rem 0 0', fontSize: '0.74rem' }}>
                    <strong>
                      {pickLocalized(language, gTemp.skill.nameVi, gTemp.skill.nameEn)}:
                    </strong>{' '}
                    {pickLocalized(language, gTemp.skill.descriptionVi, gTemp.skill.descriptionEn)}
                  </p>
                </div>
              )
            })}
          </div>
        )}

        {tgTab === 'matrix' && (
          <div className="section-card" style={{ marginBottom: 0 }}>
            <h3 className="section-heading">{tgCopy.matrixTitle}</h3>
            <p className="muted-text">{tgCopy.matrixDesc}</p>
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
                    <th style={{ padding: '0.45rem', textAlign: 'left' }}>{tgCopy.matrixCorner}</th>
                    {TROOP_ORDER.map((t) => (
                      <th
                        key={t}
                        style={{ padding: '0.45rem', color: TROOP_CLASSES[t].badgeColor }}
                      >
                        {pickLocalized(language, TROOP_CLASSES[t].nameVi, TROOP_CLASSES[t].nameEn)}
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
                        {pickLocalized(
                          language,
                          TROOP_CLASSES[atk].nameVi,
                          TROOP_CLASSES[atk].nameEn,
                        )}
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
    const brCopy = copy.buildingModal.barracks

    return (
      <div>
        <div className="section-card">
          <div className="row-between">
            <div>
              <h3 className="section-heading">{brCopy.reserveTitle}</h3>
              <p className="muted-text" style={{ margin: 0 }}>
                {brCopy.reserveDescPrefix}{' '}
                <strong>{state.reserveTroops.toLocaleString(locale)}</strong> /{' '}
                {maxReserve.toLocaleString(locale)} {brCopy.reserveDescSuffix}
              </p>
            </div>
            <div className="row-between" style={{ gap: '0.4rem' }}>
              <button
                type="button"
                className="game-btn is-primary"
                disabled={state.reserveTroops <= 0}
                onClick={() => onDispatch({ type: 'REPLENISH_ALL_GENERALS' })}
              >
                {brCopy.replenishAllBtn}
              </button>
              <button
                type="button"
                className="game-btn is-gold"
                disabled={space <= 0}
                onClick={() => onDispatch({ type: 'CLAIM_MILITIA' })}
              >
                {brCopy.militiaBtn}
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
                {brCopy.recruitReserveBtn(amt, Math.min(amt, space, state.grain))}
              </button>
            ))}
          </div>
        </div>

        <div className="section-card" style={{ marginBottom: 0 }}>
          <h3 className="section-heading">{brCopy.troopStatusTitle}</h3>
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
                    <strong style={{ fontSize: '0.82rem' }}>
                      {pickLocalized(language, temp.nameVi, temp.nameEn)}
                    </strong>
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
    const arCopy = copy.buildingModal.armory

    return (
      <div>
        <div className="panel-tabs">
          <button
            type="button"
            className={`game-btn${armoryTab === 'gear' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('gear')}
          >
            {arCopy.tabGear(state.inventory.length)}
          </button>
          <button
            type="button"
            className={`game-btn${armoryTab === 'shop' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('shop')}
          >
            {arCopy.tabShop}
          </button>
        </div>

        {armoryTab === 'gear' && (
          <div>
            <div className="section-card">
              <div className="row-between">
                <span className="muted-text">
                  {arCopy.quickEquipHint(formatLevel(language, level))}
                </span>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  {ownedGeneralIds.map((gId) => (
                    <button
                      key={gId}
                      type="button"
                      className={`game-btn is-compact${gId === activeGeneralId ? ' is-primary' : ''}`}
                      onClick={() => setSelectedGeneralId(gId)}
                    >
                      {pickLocalized(language, GENERALS[gId].nameVi, GENERALS[gId].nameEn)}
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
                const ownerTemplate = ownerId ? GENERALS[ownerId] : undefined
                const ownerName = ownerTemplate
                  ? pickLocalized(language, ownerTemplate.nameVi, ownerTemplate.nameEn)
                  : null
                const targetTemplate = activeGeneralId ? GENERALS[activeGeneralId] : undefined

                return (
                  <div key={item.instanceId} className="section-card" style={{ marginBottom: 0 }}>
                    <div className="row-between">
                      <div>
                        <strong style={{ color: RARITY_META[temp.rarity].color }}>
                          {pickLocalized(language, temp.nameVi, temp.nameEn)} +{item.level}
                        </strong>
                        <div className="muted-text" style={{ fontSize: '0.73rem' }}>
                          {pickLocalized(language, slotMeta.nameVi, slotMeta.nameEn)} · +{statVal}{' '}
                          {pickLocalized(language, slotMeta.statVi, slotMeta.statEn)}
                        </div>
                      </div>
                      {ownerName && (
                        <span className="badge-pill" style={{ color: 'var(--gold-bright)' }}>
                          {arCopy.equippedByBadge(ownerName)}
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
                          ? arCopy.atCapBtn(formatLevel(language, level))
                          : arCopy.enhanceBtn(enhCost.toLocaleString(locale))}
                      </button>

                      {activeGeneralId && targetTemplate && (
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
                            ? arCopy.alreadyEquippedBtn
                            : arCopy.equipForBtn(
                                pickLocalized(
                                  language,
                                  targetTemplate.nameVi,
                                  targetTemplate.nameEn,
                                ),
                              )}
                        </button>
                      )}

                      <button
                        type="button"
                        className="game-btn is-compact"
                        onClick={() =>
                          onDispatch({ type: 'SELL_EQUIPMENT', instanceId: item.instanceId })
                        }
                      >
                        {arCopy.sellBtn}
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
                      <strong>{pickLocalized(language, temp.nameVi, temp.nameEn)}</strong>
                      <div className="muted-text" style={{ fontSize: '0.74rem' }}>
                        {arCopy.shopStatLine(
                          pickLocalized(language, slotMeta.nameVi, slotMeta.nameEn),
                          temp.baseStat,
                          pickLocalized(language, slotMeta.statVi, slotMeta.statEn),
                          temp.statPerLevel,
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="game-btn is-gold is-compact"
                      disabled={state.silver < cost}
                      onClick={() => onDispatch({ type: 'BUY_EQUIPMENT', templateId: temp.id })}
                    >
                      {arCopy.buyBtn(cost.toLocaleString(locale))}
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

  const renderStrategyHall = () => {
    const shCopy = copy.buildingModal.strategyHall

    return (
      <div>
        <div className="panel-tabs">
          <button
            type="button"
            className={`game-btn${strategyTab === 'tech' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('tech')}
          >
            {shCopy.tabTech}
          </button>
          <button
            type="button"
            className={`game-btn${strategyTab === 'formations' ? ' is-primary' : ''}`}
            onClick={() => onSelectTab('formations')}
          >
            {shCopy.tabFormations}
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
                      <strong>{pickLocalized(language, tDef.nameVi, tDef.nameEn)}</strong>
                      <div className="muted-text" style={{ fontSize: '0.73rem' }}>
                        {shCopy.techProgress(tLv, level, (tLv - 1) * tDef.bonusPerLevel)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="game-btn is-gold is-compact"
                      disabled={tLv >= level || state.merit < cost}
                      onClick={() => onDispatch({ type: 'UPGRADE_TECH', techId: tId })}
                    >
                      {tLv >= level
                        ? shCopy.atCapShort
                        : shCopy.upgradeMeritBtn(cost.toLocaleString(locale))}
                    </button>
                  </div>
                  <p className="muted-text" style={{ margin: '0.3rem 0 0', fontSize: '0.74rem' }}>
                    {pickLocalized(language, tDef.descriptionVi, tDef.descriptionEn)}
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
                      <strong>{pickLocalized(language, fDef.nameVi, fDef.nameEn)}</strong>
                      <div className="muted-text" style={{ fontSize: '0.73rem' }}>
                        {shCopy.formationProgress(
                          fLv,
                          level,
                          slots,
                          getFormationBonusPct(fId, fLv),
                          pickLocalized(language, fDef.bonusStatLabelVi, fDef.bonusStatLabelEn),
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="game-btn is-gold is-compact"
                      disabled={fLv >= level || state.merit < cost}
                      onClick={() => onDispatch({ type: 'UPGRADE_FORMATION', formationId: fId })}
                    >
                      {fLv >= level
                        ? shCopy.atCapShort
                        : shCopy.upgradeMeritBtn(cost.toLocaleString(locale))}
                    </button>
                  </div>
                  <p className="muted-text" style={{ margin: '0.3rem 0 0', fontSize: '0.73rem' }}>
                    {shCopy.formationUnlockHint}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const renderMarket = () => {
    const seasonInfo = SEASONS[state.season]
    const maxGrain = getMaxGrain(level)
    const space = Math.max(0, maxGrain - state.grain)
    const mkCopy = copy.buildingModal.market

    return (
      <div>
        <div className="section-card">
          <div className="row-between">
            <div>
              <h3 className="section-heading">
                {mkCopy.grainPriceTitle(
                  pickLocalized(language, seasonInfo.nameVi, seasonInfo.nameEn),
                )}
              </h3>
              <p className="muted-text" style={{ margin: 0 }}>
                <strong>{mkCopy.grainPriceUnit(state.marketGrainPrice)}</strong> ·{' '}
                {mkCopy.grainStorageSummary(
                  state.grain.toLocaleString(locale),
                  maxGrain.toLocaleString(locale),
                )}
              </p>
            </div>
            <button
              type="button"
              className="game-btn"
              onClick={() => onDispatch({ type: 'ADVANCE_SEASON' })}
            >
              {mkCopy.advanceSeasonBtn}
            </button>
          </div>
        </div>

        <div className="grid-2">
          <div className="section-card" style={{ marginBottom: 0 }}>
            <h3 className="section-heading">{mkCopy.buyTitle}</h3>
            <p className="muted-text">{mkCopy.buyDesc}</p>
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
                    {mkCopy.buyBtn(actual, cost.toLocaleString(locale))}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="section-card" style={{ marginBottom: 0 }}>
            <h3 className="section-heading">{mkCopy.sellTitle}</h3>
            <p className="muted-text">{mkCopy.sellDesc}</p>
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
                    {mkCopy.sellBtn(actual, gain.toLocaleString(locale))}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    )
  }

  const renderTavern = () => {
    const tvCopy = copy.buildingModal.tavern
    const talkCost = getTavernTalkCost(level)

    return (
      <div>
        <div className="section-card">
          <div className="row-between">
            <div style={{ flex: '1 1 280px' }}>
              <h3 className="section-heading">{tvCopy.parleyTitle}</h3>
              <p className="muted-text" style={{ margin: 0 }}>
                {tvCopy.parleyDesc(state.silver.toLocaleString(locale), state.tavernTalkCount)}
              </p>
              <p className="muted-text" style={{ margin: '0.28rem 0 0', fontSize: '0.74rem' }}>
                {tvCopy.parleyHint(level)}
              </p>
            </div>
            <button
              id="tavern-talk-btn"
              type="button"
              className="game-btn is-gold"
              disabled={state.silver < talkCost}
              onClick={() => onDispatch({ type: 'TAVERN_TALK' })}
            >
              {tvCopy.talkBtn(talkCost.toLocaleString(locale))}
            </button>
          </div>
        </div>

        <div className="section-card" style={{ marginBottom: 0 }}>
          <h3 className="section-heading">{tvCopy.rosterTitle}</h3>
          <div className="tavern-roster-grid">
            {TAVERN_HERO_IDS.map((heroId) => {
              const hero = GENERALS[heroId]
              if (!hero) return null
              const isOwned = Boolean(state.generals[hero.id])
              const requiredSouls = hero.requiredSouls ?? 10
              const soulsHave = state.heroSouls[hero.id] ?? 0
              const canExchange = !isOwned && soulsHave >= requiredSouls
              const troopMeta = TROOP_CLASSES[hero.troopClass]
              const heroName = pickLocalized(language, hero.nameVi, hero.nameEn)
              const heroTitle = pickLocalized(language, hero.titleVi, hero.titleEn)

              return (
                <div
                  key={hero.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.45rem',
                    padding: '0.62rem 0.75rem',
                    borderRadius: '8px',
                    background: 'rgba(15, 22, 21, 0.72)',
                    border: '1px solid rgba(216, 174, 92, 0.22)',
                  }}
                >
                  <div>
                    <div className="row-between" style={{ alignItems: 'flex-start' }}>
                      <div>
                        <strong style={{ color: 'var(--gold-bright)' }}>{heroName}</strong>
                        <div className="muted-text" style={{ fontSize: '0.73rem' }}>
                          {heroTitle}
                        </div>
                        <div style={{ fontSize: '0.73rem', color: troopMeta.badgeColor }}>
                          {tvCopy.statsLine(
                            pickLocalized(language, troopMeta.nameVi, troopMeta.nameEn),
                            hero.leadership,
                            hero.might,
                            hero.intellect,
                          )}
                        </div>
                      </div>
                      {isOwned ? (
                        <span className="badge-pill" style={{ color: '#6ee79c' }}>
                          {tvCopy.recruitedBadge}
                        </span>
                      ) : (
                        <button
                          id={`tavern-exchange-${hero.id}`}
                          type="button"
                          className={`game-btn is-compact${canExchange ? ' is-primary' : ''}`}
                          disabled={!canExchange}
                          onClick={() =>
                            onDispatch({ type: 'EXCHANGE_HERO_SOULS', generalId: hero.id })
                          }
                        >
                          {tvCopy.exchangeBtn(requiredSouls)}
                        </button>
                      )}
                    </div>

                    <p
                      className="muted-text"
                      style={{ margin: '0.38rem 0 0', fontSize: '0.74rem' }}
                    >
                      <strong>
                        {tvCopy.skillPrefix}{' '}
                        {pickLocalized(language, hero.skill.nameVi, hero.skill.nameEn)}
                      </strong>{' '}
                      —{' '}
                      {pickLocalized(language, hero.skill.descriptionVi, hero.skill.descriptionEn)}
                    </p>
                  </div>

                  <div>
                    <div className="row-between" style={{ marginBottom: '0.24rem' }}>
                      <span className="muted-text" style={{ fontSize: '0.74rem' }}>
                        {tvCopy.soulsLabel(soulsHave, requiredSouls)}
                      </span>
                    </div>
                    <progress
                      className={`army-progress is-souls${canExchange || isOwned ? ' is-ready' : ''}`}
                      value={Math.min(soulsHave, requiredSouls)}
                      max={requiredSouls}
                      aria-label={tvCopy.progressAria(heroName, soulsHave, requiredSouls)}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  const capLabel = formatLevel(language, cap)
  const nextLvLabel = formatLevel(language, level + 1)

  return (
    <ModalDialog
      open
      kicker={pickLocalized(language, def.categoryVi, def.categoryEn)}
      title={`${pickLocalized(language, def.nameVi, def.nameEn)} — ${formatLevel(language, level)}`}
      subtitle={pickLocalized(language, def.descriptionVi, def.descriptionEn)}
      language={language}
      onClose={onClose}
    >
      <div className="section-card">
        <div className="row-between">
          <div>
            <strong>{copy.buildingModal.upgradeHeader}</strong>
            <div className="muted-text" style={{ fontSize: '0.76rem' }}>
              {openBuilding === 'main-hall'
                ? copy.buildingModal.mainHallCapHint(capLabel)
                : copy.buildingModal.subCapHint(capLabel)}
            </div>
          </div>
          <button
            id="upgrade-building-btn"
            type="button"
            className="game-btn is-gold"
            disabled={!canUpgrade}
            onClick={() => onDispatch({ type: 'UPGRADE_BUILDING', buildingId: openBuilding })}
          >
            {level >= cap
              ? copy.buildingModal.capReachedBtn(capLabel)
              : copy.buildingModal.upgradeToBtn(nextLvLabel, upgradeCost.toLocaleString(locale))}
          </button>
        </div>
      </div>

      {openBuilding === 'main-hall' && renderMainHall()}
      {openBuilding === 'training-ground' && renderTrainingGround()}
      {openBuilding === 'barracks' && renderBarracks()}
      {openBuilding === 'armory' && renderArmory()}
      {openBuilding === 'strategy-hall' && renderStrategyHall()}
      {openBuilding === 'market' && renderMarket()}
      {openBuilding === 'tavern' && renderTavern()}
    </ModalDialog>
  )
}

export default BuildingModal
