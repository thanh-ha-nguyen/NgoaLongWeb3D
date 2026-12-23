# Development Roadmap

## Shipped Milestones

| Version                | Release Type | Highlights                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| :--------------------- | :----------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **v0.1.0** (`898287e`) | MVP          | 3D 4-season Citadel, 6 interactive buildings, 3×3 formations, 5 countering troop classes, deterministic battle simulator + 3D Forest Arena, 3 Campaign maps, browser `localStorage` save                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **v0.2.0** (`d0312b4`) | Pre-release  | Living Citadel ambience (clouds, lanterns, smoke, patrolling guards, focus glide, upgrade particle burst, toasts), 3 rotating Hero Skill Cut-scenes (`Sĩ Khí >= 100`), channel VFX & trauma shake, procedural 3D textures & sky dome, Graphics Settings (`Cao / Trung Bình / Thấp`), procedural Web Audio SFX/ambience, `pnpm test` CI gate, and `release-media` demo showcase                                                                                                                                                                                                                                                     |
| **v0.3.0** (`a983fe7`) | Pre-release  | Unified High/Medium/Low 3D LOD resource system (`docs/ART_LOD_SPEC.md`, `src/scene/lod.ts`, `256×256` / `128×128` / flat-shaded procedural textures, squad density scaling), Vite/Rolldown `< 500 kB` code-splitting & lazy scene/modal shells, Battle HUD quick-mute (`#battle-mute-btn`), Three Kingdoms faction cut-scene crests (`Thục / Ngụy / Ngô / Quần`), collapsible `Chiến Báo` battle log drawer, and Playwright WebGL E2E suite                                                                                                                                                                                        |
| **v0.4.0** (`07833f5`) | Pre-release  | Tavern (`Quán Rượu`) hero soul recruitment loop (`#8`, PR #24), plus the Canonical 3D `Thành Chính` World & Architectural Overhaul (`#36`): axial layout, SW curtain wall, centered `Thành Môn`, multi-winged white-marble Upper Terrace & typed building-pad registry (`#37`, PR #45); ceremonial spine, lotus canal bridges, 8-sided `Đình Bát Giác`, gilded bridge & twin waterfalls, `Ngự Đạo` stairs, `Đỉnh Đồng`, `Nhật Quỹ` sundial & east rockery pond (`#38`, PR #46); grounded 360° meadows, NW river/karst horizon, instanced seasonal forests & mountain/cave waterfalls under clamped `OrbitControls` (`#39`, PR #48) |

---

## Planned Post-MVP Milestones

> **Stretch note from `v0.3.0`**: _Responsive & Touch Controls_ (mobile/tablet HUD sizing, touch-pan thresholds, landscape guidance) remains available as a future polish item alongside `v0.5.0+`.

### Next Planned Strategic Content (Backlog — Unscheduled)

- **Expanded Campaigns & Factions (`#10`)**: Add Three Kingdoms faction allegiances (_Ngụy / Thục / Ngô_), faction-exclusive officers, Battle of Guandu (_Quan Độ_), and later iconic arcs (_Xích Bích_, _Trường Bản_).
- **Equipment Reforging & Set Bonuses (`#9`)**: Introduce `Phân Giải` / `Tẩy Luyện` reforging economy loops and 2-pc / 4-pc `Bộ Trang Bị` set bonuses in `Cửa Hiệu`.
- **PvE Side Modes (`#11`)**: Add Endless Trial Tower (_Tháp Thí Luyện_) and daily resource raids (_Thủ Thành_) reusing `combatEngine.ts`.

### `v0.5.0+` — Accounts, Cloud Save & Multiplayer

- **Authentication & Cloud Progression**: Replace local-only save persistence with user sign-in, backend save sync, and cross-device campaign state.
- **Competitive Arena & Legions**: Asynchronous PvP Arena (_Đấu Trường_) against opponent 3×3 formations and Legion (_Quân Đoàn_) territory wars.

---

## Starting a Subsequent Session

1. Read [`AGENTS.md`](../AGENTS.md) and [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md).
2. Run baseline checks to confirm environment health:
   ```bash
   pnpm test && pnpm check && pnpm build
   ```
3. Pick a target milestone item above, activate `.agents/skills/ngoalong-3d-feature/SKILL.md`, and run `.agents/skills/ngoalong-release-and-demo/SKILL.md` whenever cutting a new release.
