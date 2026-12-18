# Development Roadmap

## Shipped Milestones

| Version                | Release Type | Highlights                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| :--------------------- | :----------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **v0.1.0** (`898287e`) | MVP          | 3D 4-season Citadel, 6 interactive buildings, 3×3 formations, 5 countering troop classes, deterministic battle simulator + 3D Forest Arena, 3 Campaign maps, browser `localStorage` save                                                                                                                                                                                                                                                    |
| **v0.2.0** (`d0312b4`) | Pre-release  | Living Citadel ambience (clouds, lanterns, smoke, patrolling guards, focus glide, upgrade particle burst, toasts), 3 rotating Hero Skill Cut-scenes (`Sĩ Khí >= 100`), channel VFX & trauma shake, procedural 3D textures & sky dome, Graphics Settings (`Cao / Trung Bình / Thấp`), procedural Web Audio SFX/ambience, `pnpm test` CI gate, and `release-media` demo showcase                                                              |
| **v0.3.0** (`a983fe7`) | Pre-release  | Unified High/Medium/Low 3D LOD resource system (`docs/ART_LOD_SPEC.md`, `src/scene/lod.ts`, `256×256` / `128×128` / flat-shaded procedural textures, squad density scaling), Vite/Rolldown `< 500 kB` code-splitting & lazy scene/modal shells, Battle HUD quick-mute (`#battle-mute-btn`), Three Kingdoms faction cut-scene crests (`Thục / Ngụy / Ngô / Quần`), collapsible `Chiến Báo` battle log drawer, and Playwright WebGL E2E suite |

---

## Planned Post-MVP Milestones

> **Stretch note from `v0.3.0`**: _Responsive & Touch Controls_ (mobile/tablet HUD sizing, touch-pan thresholds, landscape guidance) remains available as a future polish item alongside `v0.4.0+`.

### `v0.4.0` — Strategic Content & End-Game Depth

- **Expanded Campaigns & Factions**: Add iconic Three Kingdoms arcs (_Quan Độ_, _Xích Bích_, _Trường Bản_) plus faction allegiances (_Ngụy / Thục / Ngô_) and faction-exclusive officers.
- **Equipment Sets & Tavern Recruitment**: Introduce set-bonus affixes, dismantle/reforge economy loops, and Tavern soul/hero shard recruitment.
- **PvE Side Modes**: Add Endless Tower (_Tháp Thí Luyện_) and daily resource raids (_Thủ Thành_) reusing `combatEngine.ts`.
- **Canonical 3D `Thành Chính` World & Architectural Overhaul** ([#36](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/36), [spec](./specs/canonical-citadel-overhaul.md)):
  - [#37](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/37) — Rebuild `Thành Chính` axial layout, SW curtain wall & centered `Thành Môn`, unified multi-winged marble Upper Terrace, and typed building-pad registry.
  - [#38](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/38) — Build ceremonial spine (Qilin plaza, cruciform & arched lotus canal bridges, gilded bridge splitting twin waterfalls, crimson `Ngự Đạo` stairs + war drums) and canonical landmarks (`Đỉnh Đồng`, `Nhật Quỹ` sundial, SE Lakeside Pavilion, east rockery pond).
  - [#39](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/39) — Ground `Thành Chính` into continuous NW river/estuary & misty karst horizon, outer meadows, instanced seasonal forests, layered north/east cliffs, and mountain/cave waterfalls under clamped 360° `OrbitControls`.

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
