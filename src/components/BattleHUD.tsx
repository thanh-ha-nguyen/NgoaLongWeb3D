import { ALL_STAGES, EQUIPMENT_TEMPLATES, GENERALS } from '../game/data.ts'
import type { CutsceneMode } from '../game/settings.ts'
import type { BattleEvent, BattleResult, CombatUnitSnapshot } from '../game/types.ts'

interface BattleHUDProps {
  result: BattleResult
  liveUnits: CombatUnitSnapshot[]
  currentEvent: BattleEvent | null
  speed: 1 | 2
  cutsceneMode: CutsceneMode
  cutsceneActive: boolean
  isFinished: boolean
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
  onToggleSpeed,
  onCycleCutsceneMode,
  onSkip,
  onReturnToCitadel,
  onOpenCampaignAfter,
}: BattleHUDProps) {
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

  return (
    <div className="hud-layer">
      {/* Classic Golden VS Top Banner */}
      <header className="battle-vs-banner" aria-label="Tiến trình trận chiến">
        <div>
          <div className="row-between" style={{ marginBottom: '0.28rem' }}>
            <strong style={{ color: '#ff9c92', fontSize: '0.88rem' }}>
              Quân Ta · Allied Forces
            </strong>
            <span className="muted-text" style={{ fontSize: '0.76rem' }}>
              {playerCur.toLocaleString()} / {playerMax.toLocaleString()}
            </span>
          </div>
          <progress className="army-progress" value={playerCur} max={playerMax} />
        </div>

        <div className="vs-emblem">
          <div>VS</div>
          <div className="vs-round">
            {isFinished ? 'Kết Thúc' : currentEvent ? `Lượt ${currentEvent.round}` : 'Khai Chiến'}
          </div>
        </div>

        <div>
          <div className="row-between" style={{ marginBottom: '0.28rem' }}>
            <strong style={{ color: '#8ac0ff', fontSize: '0.88rem' }}>
              {stage?.nameVi ?? 'Địch Quân'}
            </strong>
            <span className="muted-text" style={{ fontSize: '0.76rem' }}>
              {enemyCur.toLocaleString()} / {enemyMax.toLocaleString()}
            </span>
          </div>
          <progress className="army-progress is-enemy" value={enemyCur} max={enemyMax} />
        </div>
      </header>

      {/* Skill Banner Announcement */}
      {!isFinished && !cutsceneActive && currentEvent?.kind === 'skill' && (
        <div className="battle-skill-toast" role="status" aria-live="polite">
          ⚡ {liveUnits.find((u) => u.uid === currentEvent.actorUid)?.nameVi} —{' '}
          {currentEvent.skillNameVi} ({currentEvent.skillNameEn})
        </div>
      )}

      {/* Victory / Defeat Report Card */}
      {isFinished && (
        <section className="battle-report-overlay" aria-label="Chiến báo kết quả" role="region">
          <p className="dialog-kicker" style={{ textAlign: 'center' }}>
            Chiến Báo Phó Bản · Battle Report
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
            {result.victory ? 'CHIẾN THẮNG! · VICTORY' : 'THẤT BẠI · DEFEAT'}
          </h2>
          <p className="muted-text" style={{ textAlign: 'center', margin: '0 0 0.9rem' }}>
            Ải {stage?.nameVi} · Tổng {result.roundsPlayed} lượt giao chiến
          </p>

          <div className="section-card">
            <h3 className="section-heading">Chiến Lợi Phẩm · Rewards</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              <span className="badge-pill">
                +{(result.rewards.silver + result.rewards.firstClearBonus).toLocaleString()} Bạc
              </span>
              <span className="badge-pill">
                +{result.rewards.merit.toLocaleString()} Chiến Công
              </span>
              <span className="badge-pill">+{result.rewards.exp} EXP / Tướng</span>
              {droppedItem && (
                <span className="badge-pill" style={{ color: 'var(--gold-bright)' }}>
                  🎁 Rơi đồ: {droppedItem.nameVi}
                </span>
              )}
              {unlockedGen && (
                <span className="badge-pill" style={{ color: '#7ee8a3' }}>
                  ★ Mở chiêu mộ: {unlockedGen.nameVi}
                </span>
              )}
              {result.rewards.newMainHallCap && (
                <span className="badge-pill" style={{ color: '#7ee8a3' }}>
                  🏰 Mở giới hạn Thành Chính Lv.{result.rewards.newMainHallCap}!
                </span>
              )}
            </div>
          </div>

          <div className="row-between" style={{ gap: '0.6rem', justifyContent: 'center' }}>
            <button
              id="battle-return-citadel-btn"
              type="button"
              className="game-btn is-primary"
              onClick={onReturnToCitadel}
            >
              Về Thành Chính · Citadel
            </button>
            <button
              id="battle-next-campaign-btn"
              type="button"
              className="game-btn is-gold"
              onClick={onOpenCampaignAfter}
            >
              Phó Bản Tiếp Theo · Campaign
            </button>
          </div>
        </section>
      )}

      {/* Bottom Playback Controls & Log */}
      <footer className="battle-bottom-bar" aria-label="Điều khiển trận đấu">
        <div className="battle-log-box" aria-live="polite">
          {currentEvent ? currentEvent.logTextVi : 'Đội hình sẵn sàng khai chiến...'}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {!isFinished && (
            <>
              <button
                id="battle-cutscene-mode-btn"
                type="button"
                className="game-btn"
                onClick={onCycleCutsceneMode}
              >
                Cắt cảnh:{' '}
                {cutsceneMode === 'all'
                  ? 'Tất cả'
                  : cutsceneMode === 'allies-boss'
                    ? 'Phe ta/Boss'
                    : 'Tắt'}
              </button>
              <button
                id="battle-speed-btn"
                type="button"
                className="game-btn"
                onClick={onToggleSpeed}
              >
                Tốc độ: {speed}×
              </button>
              <button
                id="battle-skip-btn"
                type="button"
                className="game-btn is-gold"
                onClick={onSkip}
              >
                Bỏ Qua · Skip
              </button>
            </>
          )}
          {isFinished && (
            <button type="button" className="game-btn" onClick={onReturnToCitadel}>
              Về Thành Chính
            </button>
          )}
        </div>
      </footer>
    </div>
  )
}
