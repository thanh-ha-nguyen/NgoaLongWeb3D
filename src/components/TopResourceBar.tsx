import { SEASONS, getMaxGrain, getMaxReserveTroops } from '../game/data.ts'
import { computeTotalSquadPower } from '../game/gameState.ts'
import type { BuildingId, GameAction, GameState } from '../game/types.ts'

interface TopResourceBarProps {
  state: GameState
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
  muted,
  onDispatch,
  onOpenBuilding,
  onOpenCampaign,
  onToggleMute,
  onOpenSettings,
  onOpenResetConfirm,
}: TopResourceBarProps) {
  const seasonInfo = SEASONS[state.season]
  const squadPower = computeTotalSquadPower(state)
  const maxReserve = getMaxReserveTroops(state.buildings.barracks)
  const maxGrain = getMaxGrain(state.buildings.market)

  return (
    <header className="top-bar" aria-label="Thanh tài nguyên và điều hướng chính">
      <div className="brand-cluster">
        <h1 className="brand-title">Ngọa Long 3D</h1>
        <div className="season-chip" title="Mùa hiện tại ảnh hưởng cảnh quan 3D và giá Lúa">
          <span>
            Năm {state.year} · <strong>{seasonInfo.nameVi}</strong> ({seasonInfo.nameEn})
          </span>
          <button
            id="advance-season-btn"
            type="button"
            className="game-btn is-compact"
            onClick={() => onDispatch({ type: 'ADVANCE_SEASON' })}
          >
            Sang Mùa
          </button>
        </div>
      </div>

      <div className="resource-strip" aria-label="Tài nguyên">
        <div className="resource-pill" title="Thành Chính Level · Main Keep">
          <span className="resource-label">Thành</span>
          <span className="resource-value">Lv.{state.buildings['main-hall']}</span>
        </div>
        <div className="resource-pill" title="Bạc · Silver (Nâng cấp kiến trúc & cường hóa)">
          <span className="resource-label">Bạc</span>
          <span className="resource-value">{state.silver.toLocaleString()}</span>
        </div>
        <div className="resource-pill" title={`Lúa · Grain (Tối đa ${maxGrain})`}>
          <span className="resource-label">Lúa</span>
          <span className="resource-value">{state.grain.toLocaleString()}</span>
        </div>
        <div
          className="resource-pill"
          title={`Binh Lực Dự Bị · Soldier Reserves (Tối đa ${maxReserve})`}
        >
          <span className="resource-label">Binh</span>
          <span className="resource-value">{state.reserveTroops.toLocaleString()}</span>
        </div>
        <div className="resource-pill" title="Chiến Công · Merit (Khoa kỹ & Trận pháp)">
          <span className="resource-label">Chiến Công</span>
          <span className="resource-value">{state.merit.toLocaleString()}</span>
        </div>
        <div className="resource-pill" title="Quân Lệnh · Command Orders">
          <span className="resource-label">Quân Lệnh</span>
          <span className="resource-value">
            {state.orders}/{state.maxOrders}
          </span>
        </div>
        <div className="resource-pill" title="Tổng Lực Chiến đội hình xuất trận">
          <span className="resource-label">Lực Chiến</span>
          <span className="resource-value">{squadPower.toLocaleString()}</span>
        </div>
      </div>

      <nav className="top-actions" aria-label="Lối tắt chiến thuật">
        <button
          id="open-campaign-btn"
          type="button"
          className="game-btn is-primary"
          onClick={onOpenCampaign}
        >
          ⚔ Phó Bản · Campaign
        </button>
        <button
          id="open-formation-btn"
          type="button"
          className="game-btn"
          onClick={() => onOpenBuilding('training-ground', 'formation')}
        >
          Trận Pháp
        </button>
        <button
          id="open-generals-btn"
          type="button"
          className="game-btn"
          onClick={() => onOpenBuilding('training-ground', 'generals')}
        >
          Võ Tướng
        </button>
        <button
          id="open-armory-btn"
          type="button"
          className="game-btn"
          onClick={() => onOpenBuilding('armory', 'gear')}
        >
          Cửa Hiệu
        </button>
        <button
          id="toggle-mute-btn"
          type="button"
          className="game-btn is-compact"
          title={muted ? 'Bật âm thanh · Unmute' : 'Tắt âm thanh · Mute'}
          aria-pressed={muted}
          onClick={onToggleMute}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <button
          id="open-settings-btn"
          type="button"
          className="game-btn is-compact"
          title="Cài đặt đồ họa, cắt cảnh & âm thanh"
          onClick={onOpenSettings}
        >
          ⚙ Cài Đặt
        </button>
        <button
          id="reset-save-btn"
          type="button"
          className="game-btn is-compact"
          title="Chơi lại từ đầu · Reset Save"
          onClick={onOpenResetConfirm}
        >
          Chơi Lại
        </button>
      </nav>
    </header>
  )
}
