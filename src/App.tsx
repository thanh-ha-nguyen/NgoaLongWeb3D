import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { BattleHUD } from './components/BattleHUD.tsx'
import { BuildingModal } from './components/BuildingModal.tsx'
import { CampaignModal } from './components/CampaignModal.tsx'
import { ModalDialog } from './components/ModalDialog.tsx'
import { TopResourceBar } from './components/TopResourceBar.tsx'
import { BUILDING_ORDER, BUILDINGS, getBuildingUpgradeCost, getMainHallCap } from './game/data.ts'
import { gameReducer, loadGameState, resolveStageBattle, saveGameState } from './game/gameState.ts'
import type { BattleResult, BuildingId, CombatUnitSnapshot } from './game/types.ts'
import { BattleArenaScene } from './scene/BattleArenaScene.tsx'
import { CitadelScene } from './scene/CitadelScene.tsx'

function computePlaybackUnits(result: BattleResult, eventIndex: number): CombatUnitSnapshot[] {
  if (eventIndex >= result.events.length) {
    return result.finalUnits
  }
  const units = result.initialUnits.map((u) => ({ ...u }))
  if (eventIndex < 0) return units

  const byUid = new Map(units.map((u) => [u.uid, u]))
  for (let i = 0; i <= eventIndex; i++) {
    const ev = result.events[i]
    const actor = byUid.get(ev.actorUid)
    if (actor) {
      actor.morale = ev.actorMoraleAfter
      if (ev.kind === 'stunned' && actor.stunTurns > 0) {
        actor.stunTurns -= 1
      }
      if (actor.atkUpTurns > 0) actor.atkUpTurns -= 1
      if (actor.defDownTurns > 0) actor.defDownTurns -= 1
    }
    for (const out of ev.outcomes) {
      const target = byUid.get(out.targetUid)
      if (!target) continue
      target.troops = out.remainingTroops
      target.morale = out.remainingMorale
      if (out.statusApplied === 'stun') target.stunTurns = 1
      if (out.statusApplied === 'def-down') target.defDownTurns = 2
      if (out.statusApplied === 'atk-up') target.atkUpTurns = 2
    }
  }
  return units
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, loadGameState)

  const [openBuilding, setOpenBuilding] = useState<BuildingId | null>(null)
  const [buildingTab, setBuildingTab] = useState<string | undefined>(undefined)
  const [campaignOpen, setCampaignOpen] = useState(false)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [autoRotate, setAutoRotate] = useState(false)
  const [resetTrigger, setResetTrigger] = useState(0)

  const [activeBattle, setActiveBattle] = useState<BattleResult | null>(null)
  const [eventIndex, setEventIndex] = useState(-1)
  const [battleSpeed, setBattleSpeed] = useState<1 | 2>(1)
  const appliedBattleRef = useRef<BattleResult | null>(null)

  useEffect(() => {
    saveGameState(state)
  }, [state])

  useEffect(() => {
    const timer = window.setInterval(() => {
      dispatch({ type: 'REGEN_ORDERS' })
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const isBattleFinished = activeBattle !== null && eventIndex >= activeBattle.events.length

  useEffect(() => {
    if (!activeBattle || !isBattleFinished) return
    if (appliedBattleRef.current === activeBattle) return
    appliedBattleRef.current = activeBattle
    dispatch({ type: 'APPLY_BATTLE_RESULT', result: activeBattle })
  }, [activeBattle, isBattleFinished])

  useEffect(() => {
    if (!activeBattle || isBattleFinished) return
    const delayMs = eventIndex < 0 ? 450 : battleSpeed === 2 ? 420 : 850
    const timer = window.setTimeout(() => {
      setEventIndex((prev) => prev + 1)
    }, delayMs)
    return () => window.clearTimeout(timer)
  }, [activeBattle, eventIndex, battleSpeed, isBattleFinished])

  const handleOpenBuilding = useCallback((id: BuildingId, tab?: string) => {
    setCampaignOpen(false)
    setOpenBuilding(id)
    setBuildingTab(tab)
  }, [])

  const handleStartBattle = useCallback(
    (stageId: string) => {
      const seed = Date.now() & 0xfffffff
      const result = resolveStageBattle(state, stageId, seed)
      appliedBattleRef.current = null
      setCampaignOpen(false)
      setOpenBuilding(null)
      setActiveBattle(result)
      setEventIndex(-1)
    },
    [state],
  )

  const handleSkipBattle = useCallback(() => {
    if (!activeBattle) return
    setEventIndex(activeBattle.events.length)
  }, [activeBattle])

  const handleReturnToCitadel = useCallback(() => {
    if (activeBattle && appliedBattleRef.current !== activeBattle) {
      appliedBattleRef.current = activeBattle
      dispatch({ type: 'APPLY_BATTLE_RESULT', result: activeBattle })
    }
    setActiveBattle(null)
    setEventIndex(-1)
    setResetTrigger((prev) => prev + 1)
  }, [activeBattle])

  const handleOpenCampaignAfterBattle = useCallback(() => {
    handleReturnToCitadel()
    setCampaignOpen(true)
  }, [handleReturnToCitadel])

  const liveBattleUnits = useMemo(() => {
    if (!activeBattle) return []
    return computePlaybackUnits(activeBattle, eventIndex)
  }, [activeBattle, eventIndex])

  const currentBattleEvent =
    activeBattle && eventIndex >= 0 && eventIndex < activeBattle.events.length
      ? activeBattle.events[eventIndex]
      : null

  const mainHallCap = getMainHallCap(state.clearedStageIds)
  const latestActivity = state.activityLog[0]

  return (
    <main className="app-shell">
      <div className="scene-viewport">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [-14.6, 13.6, 15.6], fov: 42, near: 0.1, far: 120 }}
        >
          {activeBattle ? (
            <BattleArenaScene
              units={liveBattleUnits}
              currentEvent={currentBattleEvent}
              showPlates={!isBattleFinished}
            />
          ) : (
            <CitadelScene
              season={state.season}
              buildings={state.buildings}
              selectedBuilding={openBuilding}
              mainHallCap={mainHallCap}
              silver={state.silver}
              onSelectBuilding={(id) => handleOpenBuilding(id)}
              autoRotate={autoRotate}
              resetTrigger={resetTrigger}
            />
          )}
        </Canvas>
      </div>

      {activeBattle ? (
        <BattleHUD
          result={activeBattle}
          liveUnits={liveBattleUnits}
          currentEvent={currentBattleEvent}
          speed={battleSpeed}
          isFinished={isBattleFinished}
          onToggleSpeed={() => setBattleSpeed((s) => (s === 1 ? 2 : 1))}
          onSkip={handleSkipBattle}
          onReturnToCitadel={handleReturnToCitadel}
          onOpenCampaignAfter={handleOpenCampaignAfterBattle}
        />
      ) : (
        <div className="hud-layer">
          <TopResourceBar
            state={state}
            onDispatch={dispatch}
            onOpenBuilding={handleOpenBuilding}
            onOpenCampaign={() => {
              setOpenBuilding(null)
              setCampaignOpen(true)
            }}
            onOpenResetConfirm={() => setResetConfirmOpen(true)}
          />

          <section className="bottom-bar" aria-label="Công trình và nhật ký thành trì">
            <article className="activity-card" aria-live="polite">
              <p className="activity-title">Chiến Báo & Nội Chính</p>
              <p className="activity-line">
                {latestActivity?.textVi ?? 'Chào mừng Chúa Công đến với Thành Chính 3D!'}
              </p>
              {latestActivity?.textEn && <p className="activity-sub">{latestActivity.textEn}</p>}
            </article>

            <div className="building-dock" aria-label="Lối tắt 6 công trình trong thành">
              {BUILDING_ORDER.map((bId) => {
                const bDef = BUILDINGS[bId]
                const lv = state.buildings[bId]
                const cap = bId === 'main-hall' ? mainHallCap : state.buildings['main-hall']
                const upgradeable = lv < cap && state.silver >= getBuildingUpgradeCost(bId, lv)
                return (
                  <button
                    key={bId}
                    id={`dock-${bId}`}
                    type="button"
                    className="game-btn dock-btn"
                    onClick={() => handleOpenBuilding(bId)}
                  >
                    <span>{bDef.nameVi}</span>
                    <span className="dock-lv">Lv.{lv}</span>
                    {upgradeable && <span className="upgrade-dot" title="Có thể nâng cấp" />}
                  </button>
                )
              })}

              <button
                id="toggle-autorotate-btn"
                type="button"
                className="game-btn is-compact"
                aria-pressed={autoRotate}
                onClick={() => setAutoRotate((prev) => !prev)}
              >
                {autoRotate ? 'Xoay: Bật' : 'Xoay: Tắt'}
              </button>
              <button
                id="reset-camera-btn"
                type="button"
                className="game-btn is-compact"
                onClick={() => setResetTrigger((prev) => prev + 1)}
              >
                Góc Gốc
              </button>
            </div>
          </section>
        </div>
      )}

      <BuildingModal
        openBuilding={openBuilding}
        activeTab={buildingTab}
        state={state}
        onDispatch={dispatch}
        onSelectBuilding={handleOpenBuilding}
        onSelectTab={setBuildingTab}
        onClose={() => setOpenBuilding(null)}
      />

      <CampaignModal
        open={campaignOpen}
        state={state}
        onDispatch={dispatch}
        onStartBattle={handleStartBattle}
        onOpenFormation={() => handleOpenBuilding('training-ground', 'formation')}
        onClose={() => setCampaignOpen(false)}
      />

      <ModalDialog
        open={resetConfirmOpen}
        compact
        kicker="Xác Nhận · Confirm"
        title="Chơi Lại Từ Đầu?"
        subtitle="Tiến trình thành trì và phó bản đã lưu trên trình duyệt sẽ được đặt lại về Năm 184 Xuân."
        onClose={() => setResetConfirmOpen(false)}
      >
        <div className="row-between" style={{ justifyContent: 'flex-end', gap: '0.5rem' }}>
          <button type="button" className="game-btn" onClick={() => setResetConfirmOpen(false)}>
            Hủy · Cancel
          </button>
          <button
            id="confirm-reset-save-btn"
            type="button"
            className="game-btn is-primary"
            onClick={() => {
              dispatch({ type: 'RESET_SAVE' })
              setResetConfirmOpen(false)
              setOpenBuilding(null)
              setCampaignOpen(false)
            }}
          >
            Đặt Lại · Reset
          </button>
        </div>
      </ModalDialog>
    </main>
  )
}
