import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import { FloatingToasts } from './components/FloatingToasts.tsx'
import type { ToastItem, ToastTone } from './components/FloatingToasts.tsx'
import { ModalDialog } from './components/ModalDialog.tsx'
import { SceneLoadingShell } from './components/SceneLoadingShell.tsx'
import { TopResourceBar } from './components/TopResourceBar.tsx'
import { soundEngine } from './game/audio.ts'
import {
  BUILDING_ORDER,
  BUILDINGS,
  GENERALS,
  SEASONS,
  getBuildingUpgradeCost,
  getMainHallCap,
  getTavernTalkCost,
} from './game/data.ts'
import { gameReducer, loadGameState, resolveStageBattle, saveGameState } from './game/gameState.ts'
import { formatLevel, getCopy, pickLocalized } from './game/i18n.ts'
import { loadSettings, saveSettings } from './game/settings.ts'
import type { CutsceneMode, GameSettings } from './game/settings.ts'
import type {
  BattleEvent,
  BattleResult,
  BuildingId,
  CombatUnitSnapshot,
  GameAction,
} from './game/types.ts'
import type { UpgradePulse } from './scene/CitadelAmbience.tsx'
import { pickNextCutsceneStyle, shouldPlayCutscene } from './scene/skillCutscenes.ts'
import type {
  ActiveCutsceneState,
  CutsceneStyleDef,
  CutsceneStyleId,
} from './scene/skillCutscenes.ts'

const GameViewport = lazy(() => import('./scene/GameViewport.tsx'))
const BattleHUD = lazy(() => import('./components/BattleHUD.tsx'))
const SkillCutsceneOverlay = lazy(() => import('./components/SkillCutsceneOverlay.tsx'))
const BuildingModal = lazy(() => import('./components/BuildingModal.tsx'))
const CampaignModal = lazy(() => import('./components/CampaignModal.tsx'))
const SettingsModal = lazy(() => import('./components/SettingsModal.tsx'))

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

const CUTSCENE_MODE_CYCLE: CutsceneMode[] = ['all', 'allies-boss', 'off']
const NEXT_SEASON_MAP = {
  spring: 'summer',
  summer: 'autumn',
  autumn: 'winter',
  winter: 'spring',
} as const

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, loadGameState)
  const [settings, setSettings] = useState<GameSettings>(loadSettings)
  const copy = getCopy(settings.language)

  const [openBuilding, setOpenBuilding] = useState<BuildingId | null>(null)
  const [buildingTab, setBuildingTab] = useState<string | undefined>(undefined)
  const [campaignOpen, setCampaignOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)
  const [autoRotate, setAutoRotate] = useState(false)
  const [resetTrigger, setResetTrigger] = useState(0)

  const [upgradePulse, setUpgradePulse] = useState<UpgradePulse | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastIdRef = useRef(1)

  const pushToast = useCallback((text: string, tone: ToastTone = 'info') => {
    const id = toastIdRef.current++
    setToasts((prev) => [...prev.slice(-5), { id, text, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, 2400)
  }, [])

  const [activeBattle, setActiveBattle] = useState<BattleResult | null>(null)
  const [battleSessionSeq, setBattleSessionSeq] = useState(0)
  const [eventIndex, setEventIndex] = useState(-1)
  const [battlePhase, setBattlePhase] = useState<'idle' | 'cutscene' | 'impact'>('idle')
  const [cutsceneStyle, setCutsceneStyle] = useState<CutsceneStyleDef | null>(null)
  const [battleSpeed, setBattleSpeed] = useState<1 | 2>(1)
  const [impactShakeSeq, setImpactShakeSeq] = useState(0)
  const [impactIntensity, setImpactIntensity] = useState(0)

  const appliedBattleRef = useRef<BattleResult | null>(null)
  const lastCutsceneStyleRef = useRef<CutsceneStyleId | null>(null)

  useEffect(() => {
    saveGameState(state)
  }, [state])

  useEffect(() => {
    saveSettings(settings)
    soundEngine.applySettings(settings)
  }, [settings])

  useEffect(() => {
    document.documentElement.lang = settings.language
    document.title = getCopy(settings.language).documentTitle
  }, [settings.language])

  useEffect(() => {
    soundEngine.setScene(activeBattle ? 'battle' : 'citadel')
  }, [activeBattle])

  useEffect(() => {
    const handleUnlock = () => {
      soundEngine.unlock()
    }
    window.addEventListener('pointerdown', handleUnlock, { passive: true })
    window.addEventListener('keydown', handleUnlock, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', handleUnlock)
      window.removeEventListener('keydown', handleUnlock)
    }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      dispatch({ type: 'REGEN_ORDERS' })
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const mainHallCap = getMainHallCap(state.clearedStageIds)

  const dispatchWithFeedback = useCallback(
    (action: GameAction) => {
      soundEngine.unlock()
      const langCopy = getCopy(settings.language)

      if (action.type === 'UPGRADE_BUILDING') {
        const lv = state.buildings[action.buildingId]
        const cap = action.buildingId === 'main-hall' ? mainHallCap : state.buildings['main-hall']
        const cost = getBuildingUpgradeCost(action.buildingId, lv)
        if (lv < cap && state.silver >= cost) {
          soundEngine.playUpgrade()
          setUpgradePulse((prev) => ({
            buildingId: action.buildingId,
            seq: (prev?.seq ?? 0) + 1,
          }))
          const bDef = BUILDINGS[action.buildingId]
          pushToast(
            langCopy.toasts.upgradeSuccess(
              pickLocalized(settings.language, bDef.nameVi, bDef.nameEn),
              formatLevel(settings.language, lv + 1),
            ),
            'gold',
          )
        } else {
          soundEngine.playUiClick()
        }
      } else if (action.type === 'COLLECT_TAX') {
        if (state.orders > 0) {
          soundEngine.playCoin()
          pushToast(langCopy.toasts.collectTaxSuccess, 'gold')
        } else {
          soundEngine.playUiClick()
          pushToast(langCopy.toasts.collectTaxNoOrders, 'crimson')
        }
      } else if (action.type === 'ADVANCE_SEASON') {
        soundEngine.playSeasonShift()
        const nextSeason = NEXT_SEASON_MAP[state.season]
        const sDef = SEASONS[nextSeason]
        pushToast(
          langCopy.toasts.seasonAdvanced(
            pickLocalized(settings.language, sDef.nameVi, sDef.nameEn),
          ),
          'green',
        )
      } else if (action.type === 'ENHANCE_EQUIPMENT') {
        soundEngine.playUpgrade()
        pushToast(langCopy.toasts.enhanceSuccess, 'gold')
      } else if (
        action.type === 'BUY_EQUIPMENT' ||
        action.type === 'SELL_EQUIPMENT' ||
        action.type === 'TRADE_GRAIN'
      ) {
        soundEngine.playCoin()
        pushToast(langCopy.toasts.tradeSuccess, 'gold')
      } else if (
        action.type === 'RECRUIT_GENERAL' ||
        action.type === 'TRAIN_GENERAL' ||
        action.type === 'RECRUIT_RESERVE_TROOPS' ||
        action.type === 'CLAIM_MILITIA' ||
        action.type === 'REPLENISH_ALL_GENERALS'
      ) {
        soundEngine.playUiClick()
        pushToast(langCopy.toasts.militaryUpdated, 'info')
      } else if (action.type === 'TAVERN_TALK') {
        const talkCost = getTavernTalkCost(state.buildings.tavern)
        if (state.silver >= talkCost) {
          soundEngine.playCoin()
          pushToast(langCopy.toasts.tavernTalkSuccess, 'gold')
        } else {
          soundEngine.playUiClick()
          pushToast(langCopy.toasts.tavernTalkNotEnoughSilver, 'crimson')
        }
      } else if (action.type === 'EXCHANGE_HERO_SOULS') {
        const template = GENERALS[action.generalId]
        const required = template?.requiredSouls ?? 0
        const have = state.heroSouls[action.generalId] ?? 0
        if (
          template &&
          template.recruitSource === 'tavern' &&
          required > 0 &&
          !state.generals[action.generalId] &&
          have >= required
        ) {
          soundEngine.playUpgrade()
          setUpgradePulse((prev) => ({
            buildingId: 'tavern',
            seq: (prev?.seq ?? 0) + 1,
          }))
          pushToast(
            langCopy.toasts.tavernRecruitSuccess(
              pickLocalized(settings.language, template.nameVi, template.nameEn),
            ),
            'green',
          )
        } else {
          soundEngine.playUiClick()
        }
      } else {
        soundEngine.playUiClick()
      }

      dispatch(action)
    },
    [
      mainHallCap,
      pushToast,
      settings.language,
      state.buildings,
      state.generals,
      state.heroSouls,
      state.orders,
      state.season,
      state.silver,
    ],
  )

  const isBattleFinished = activeBattle !== null && eventIndex >= activeBattle.events.length

  const currentBattleEvent: BattleEvent | null =
    activeBattle && eventIndex >= 0 && eventIndex < activeBattle.events.length
      ? activeBattle.events[eventIndex]
      : null

  const activeCutscene: ActiveCutsceneState | null = useMemo(() => {
    if (!activeBattle || battlePhase !== 'cutscene' || !currentBattleEvent || !cutsceneStyle) {
      return null
    }
    const preUnits = computePlaybackUnits(activeBattle, eventIndex - 1)
    const actor = preUnits.find((u) => u.uid === currentBattleEvent.actorUid)
    if (!actor) return null
    const primaryTargetUid = currentBattleEvent.outcomes[0]?.targetUid
    return {
      style: cutsceneStyle,
      actor,
      event: currentBattleEvent,
      primaryTargetUid,
    }
  }, [activeBattle, battlePhase, currentBattleEvent, cutsceneStyle, eventIndex])

  const triggerImpactFeedback = useCallback(
    (battle: BattleResult, idx: number, ev: BattleEvent) => {
      const units = computePlaybackUnits(battle, idx)
      const actor = units.find((u) => u.uid === ev.actorUid)
      const hasCrit = ev.outcomes.some((o) => o.isCrit)
      if (actor && ev.kind !== 'stunned') {
        soundEngine.playAttack(actor.troopClass)
      }
      if (hasCrit) {
        soundEngine.playCrit()
      }
      if (ev.kind === 'skill' || hasCrit) {
        setImpactIntensity(ev.kind === 'skill' ? (hasCrit ? 1.45 : 1.15) : 0.85)
        setImpactShakeSeq((prev) => prev + 1)
      }
    },
    [],
  )

  const handleInterruptCutscene = useCallback(() => {
    if (!activeBattle || battlePhase !== 'cutscene' || !currentBattleEvent) return
    setBattlePhase('impact')
    setCutsceneStyle(null)
    triggerImpactFeedback(activeBattle, eventIndex, currentBattleEvent)
  }, [activeBattle, battlePhase, currentBattleEvent, eventIndex, triggerImpactFeedback])

  useEffect(() => {
    if (!activeCutscene) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        event.preventDefault()
        handleInterruptCutscene()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeCutscene, handleInterruptCutscene])

  useEffect(() => {
    if (!activeBattle || !isBattleFinished) return
    if (appliedBattleRef.current === activeBattle) return
    appliedBattleRef.current = activeBattle
    dispatch({ type: 'APPLY_BATTLE_RESULT', result: activeBattle })
    if (activeBattle.victory) {
      soundEngine.playVictory()
    } else {
      soundEngine.playDefeat()
    }
  }, [activeBattle, isBattleFinished])

  useEffect(() => {
    if (!activeBattle || isBattleFinished) return

    if (battlePhase === 'cutscene' && cutsceneStyle && currentBattleEvent) {
      const durationMs =
        battleSpeed === 2
          ? Math.round(cutsceneStyle.baseDurationMs * 0.54)
          : cutsceneStyle.baseDurationMs
      const timer = window.setTimeout(() => {
        setBattlePhase('impact')
        setCutsceneStyle(null)
        triggerImpactFeedback(activeBattle, eventIndex, currentBattleEvent)
      }, durationMs)
      return () => window.clearTimeout(timer)
    }

    const delayMs = eventIndex < 0 ? 450 : battleSpeed === 2 ? 420 : 850
    const timer = window.setTimeout(() => {
      const nextIdx = eventIndex + 1
      if (nextIdx >= activeBattle.events.length) {
        setBattlePhase('idle')
        setCutsceneStyle(null)
        setEventIndex(nextIdx)
        return
      }

      const nextEv = activeBattle.events[nextIdx]
      const preUnits = computePlaybackUnits(activeBattle, nextIdx - 1)
      const preActor = preUnits.find((u) => u.uid === nextEv.actorUid)

      if (shouldPlayCutscene(nextEv, preActor, settings.cutsceneMode)) {
        const picked = pickNextCutsceneStyle(
          lastCutsceneStyleRef.current,
          nextIdx + (preActor?.slot ?? 0),
        )
        lastCutsceneStyleRef.current = picked.id
        soundEngine.playSkillCutscene(nextEv.channel)
        setEventIndex(nextIdx)
        setCutsceneStyle(picked)
        setBattlePhase('cutscene')
      } else {
        setEventIndex(nextIdx)
        setCutsceneStyle(null)
        setBattlePhase('impact')
        triggerImpactFeedback(activeBattle, nextIdx, nextEv)
      }
    }, delayMs)
    return () => window.clearTimeout(timer)
  }, [
    activeBattle,
    battlePhase,
    battleSpeed,
    currentBattleEvent,
    cutsceneStyle,
    eventIndex,
    isBattleFinished,
    settings.cutsceneMode,
    triggerImpactFeedback,
  ])

  const handleOpenBuilding = useCallback((id: BuildingId, tab?: string) => {
    soundEngine.playUiClick()
    setCampaignOpen(false)
    setSettingsOpen(false)
    setOpenBuilding(id)
    setBuildingTab(tab)
  }, [])

  const handleStartBattle = useCallback(
    (stageId: string) => {
      soundEngine.unlock()
      soundEngine.playUiClick()
      const seed = Date.now() & 0xfffffff
      const result = resolveStageBattle(state, stageId, seed)
      appliedBattleRef.current = null
      lastCutsceneStyleRef.current = null
      setCampaignOpen(false)
      setSettingsOpen(false)
      setOpenBuilding(null)
      setActiveBattle(result)
      setBattleSessionSeq((prev) => prev + 1)
      setEventIndex(-1)
      setBattlePhase('idle')
      setCutsceneStyle(null)
    },
    [state],
  )

  const handleSkipBattle = useCallback(() => {
    if (!activeBattle) return
    soundEngine.playUiClick()
    setBattlePhase('idle')
    setCutsceneStyle(null)
    setEventIndex(activeBattle.events.length)
  }, [activeBattle])

  const handleReturnToCitadel = useCallback(() => {
    soundEngine.playUiClick()
    if (activeBattle && appliedBattleRef.current !== activeBattle) {
      appliedBattleRef.current = activeBattle
      dispatch({ type: 'APPLY_BATTLE_RESULT', result: activeBattle })
    }
    setActiveBattle(null)
    setEventIndex(-1)
    setBattlePhase('idle')
    setCutsceneStyle(null)
    setResetTrigger((prev) => prev + 1)
  }, [activeBattle])

  const handleOpenCampaignAfterBattle = useCallback(() => {
    handleReturnToCitadel()
    setCampaignOpen(true)
  }, [handleReturnToCitadel])

  const handleCycleCutsceneMode = useCallback(() => {
    soundEngine.playUiClick()
    setSettings((prev) => {
      const idx = CUTSCENE_MODE_CYCLE.indexOf(prev.cutsceneMode)
      const nextMode = CUTSCENE_MODE_CYCLE[(idx + 1) % CUTSCENE_MODE_CYCLE.length]
      return { ...prev, cutsceneMode: nextMode }
    })
  }, [])

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock()
    setSettings((prev) => ({
      ...prev,
      muted: !prev.muted,
    }))
  }, [])

  const displayedEventIndex = battlePhase === 'cutscene' ? eventIndex - 1 : eventIndex

  const liveBattleUnits = useMemo(() => {
    if (!activeBattle) return []
    return computePlaybackUnits(activeBattle, displayedEventIndex)
  }, [activeBattle, displayedEventIndex])

  const latestActivity = state.activityLog[0]

  return (
    <main className="app-shell">
      <div className="scene-viewport">
        <Suspense
          fallback={
            <SceneLoadingShell
              label={activeBattle ? copy.scene.loadingBattleLabel : copy.scene.loadingSceneLabel}
            />
          }
        >
          <GameViewport
            activeBattle={activeBattle}
            graphics={settings.graphics}
            language={settings.language}
            season={state.season}
            buildings={state.buildings}
            selectedBuilding={openBuilding}
            focusBuilding={openBuilding}
            upgradePulse={upgradePulse}
            mainHallCap={mainHallCap}
            silver={state.silver}
            onSelectBuilding={(id) => handleOpenBuilding(id)}
            autoRotate={autoRotate}
            resetTrigger={resetTrigger}
            liveBattleUnits={liveBattleUnits}
            currentBattleEvent={currentBattleEvent}
            isBattleFinished={isBattleFinished}
            activeCutscene={activeCutscene}
            impactShakeSeq={impactShakeSeq}
            impactIntensity={impactIntensity}
          />
        </Suspense>
      </div>

      {activeBattle ? (
        <Suspense fallback={null}>
          <BattleHUD
            key={battleSessionSeq}
            result={activeBattle}
            liveUnits={liveBattleUnits}
            currentEvent={currentBattleEvent}
            speed={battleSpeed}
            cutsceneMode={settings.cutsceneMode}
            cutsceneActive={activeCutscene !== null}
            isFinished={isBattleFinished}
            language={settings.language}
            muted={settings.muted}
            onToggleMute={handleToggleMute}
            onToggleSpeed={() => {
              soundEngine.playUiClick()
              setBattleSpeed((s) => (s === 1 ? 2 : 1))
            }}
            onCycleCutsceneMode={handleCycleCutsceneMode}
            onSkip={handleSkipBattle}
            onReturnToCitadel={handleReturnToCitadel}
            onOpenCampaignAfter={handleOpenCampaignAfterBattle}
          />
          <SkillCutsceneOverlay
            cutscene={activeCutscene}
            language={settings.language}
            onInterrupt={handleInterruptCutscene}
          />
        </Suspense>
      ) : (
        <div className="hud-layer">
          <TopResourceBar
            state={state}
            language={settings.language}
            muted={settings.muted}
            onDispatch={dispatchWithFeedback}
            onOpenBuilding={handleOpenBuilding}
            onOpenCampaign={() => {
              soundEngine.playUiClick()
              setOpenBuilding(null)
              setSettingsOpen(false)
              setCampaignOpen(true)
            }}
            onToggleMute={handleToggleMute}
            onOpenSettings={() => {
              soundEngine.playUiClick()
              setOpenBuilding(null)
              setCampaignOpen(false)
              setSettingsOpen(true)
            }}
            onOpenResetConfirm={() => {
              soundEngine.playUiClick()
              setResetConfirmOpen(true)
            }}
          />

          <section className="bottom-bar" aria-label={copy.citadel.bottomAria}>
            <article className="activity-card" aria-live="polite">
              <p className="activity-title">{copy.citadel.activityTitle}</p>
              <p className="activity-line">
                {latestActivity
                  ? pickLocalized(settings.language, latestActivity.textVi, latestActivity.textEn)
                  : copy.citadel.activityWelcome}
              </p>
            </article>

            <div className="building-dock" aria-label={copy.citadel.dockLabel}>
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
                    <span>{pickLocalized(settings.language, bDef.nameVi, bDef.nameEn)}</span>
                    <span className="dock-lv">{formatLevel(settings.language, lv)}</span>
                    {upgradeable && (
                      <span className="upgrade-dot" title={copy.citadel.upgradeAvailableTag} />
                    )}
                  </button>
                )
              })}

              <button
                id="toggle-autorotate-btn"
                type="button"
                className="game-btn is-compact"
                aria-pressed={autoRotate}
                onClick={() => {
                  soundEngine.playUiClick()
                  setAutoRotate((prev) => !prev)
                }}
              >
                {autoRotate ? copy.citadel.autoRotateOn : copy.citadel.autoRotateOff}
              </button>
              <button
                id="reset-camera-btn"
                type="button"
                className="game-btn is-compact"
                title={copy.citadel.resetCameraTip}
                onClick={() => {
                  soundEngine.playUiClick()
                  setOpenBuilding(null)
                  setResetTrigger((prev) => prev + 1)
                }}
              >
                {copy.citadel.resetCameraBtn}
              </button>
            </div>
          </section>
        </div>
      )}

      <FloatingToasts toasts={toasts} language={settings.language} />

      {openBuilding !== null && (
        <Suspense fallback={null}>
          <BuildingModal
            openBuilding={openBuilding}
            activeTab={buildingTab}
            state={state}
            language={settings.language}
            onDispatch={dispatchWithFeedback}
            onSelectBuilding={handleOpenBuilding}
            onSelectTab={setBuildingTab}
            onClose={() => setOpenBuilding(null)}
          />
        </Suspense>
      )}

      {campaignOpen && (
        <Suspense fallback={null}>
          <CampaignModal
            open={campaignOpen}
            state={state}
            language={settings.language}
            onDispatch={dispatchWithFeedback}
            onStartBattle={handleStartBattle}
            onOpenFormation={() => handleOpenBuilding('training-ground', 'formation')}
            onClose={() => setCampaignOpen(false)}
          />
        </Suspense>
      )}

      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            open={settingsOpen}
            settings={settings}
            onChange={(next) => {
              if (next.language !== settings.language) {
                pushToast(getCopy(next.language).toasts.languageSwitched, 'info')
              }
              setSettings(next)
            }}
            onClose={() => setSettingsOpen(false)}
          />
        </Suspense>
      )}

      <ModalDialog
        open={resetConfirmOpen}
        compact
        kicker={copy.resetDialog.kicker}
        title={copy.resetDialog.title}
        subtitle={copy.resetDialog.subtitle}
        language={settings.language}
        onClose={() => setResetConfirmOpen(false)}
      >
        <div className="row-between" style={{ justifyContent: 'flex-end', gap: '0.5rem' }}>
          <button type="button" className="game-btn" onClick={() => setResetConfirmOpen(false)}>
            {copy.resetDialog.cancelBtn}
          </button>
          <button
            id="confirm-reset-save-btn"
            type="button"
            className="game-btn is-primary"
            onClick={() => {
              soundEngine.playUiClick()
              dispatch({ type: 'RESET_SAVE' })
              setResetConfirmOpen(false)
              setOpenBuilding(null)
              setCampaignOpen(false)
              pushToast(copy.toasts.saveReset, 'info')
            }}
          >
            {copy.resetDialog.confirmBtn}
          </button>
        </div>
      </ModalDialog>
    </main>
  )
}
