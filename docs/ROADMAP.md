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

### `v0.5.0` — Complete 3D Citadel Scene & Building Assets (Planned — Backlog)

> All `v0.5.0` issues stay in **Backlog** (`status:needs-triage`, `priority:high`) under Epic [`#36`](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/36) until their multi-LOD assets merge in `thanh-ha-nguyen/NgoaLongWeb3D-GameAssets` and `release-manager` promotes them. Every asset follows the **3-file progressive LOD streaming contract** (`low.glb` → `medium.glb` / `high.glb`, Meshopt-compressed WebP PBR, toggleable `*_Snow*` winter sub-meshes, quad `.blend` on private Google Drive) with **test-only procedural fallbacks** and real GLBs pulled in Release E2E via keyless GCP WIF.

- **Background Environment & 3-Manifest Pipeline**:
  - **Citadel Background & 4-Sided Fortress Environment (`#57`)**: Modular Hybrid reconstruction (`models/environment/*`) of the 6-tile `3141×1504` map across 6 kits (`wall-kit-4sided` Concept B freestanding 4-sided curtain wall, `ceremonial-spine`, `upper-terrace`, `courtyard-landmarks`, `cliffs-and-karst`, `seasonal-trees-kit`), live R3F water/waterfall shaders & ambience, canonical 20-building pad registry (`src/scene/citadelLayout.ts`), and WIF `pnpm pull:assets` in `e2e-release.yml`.
- **7 Core Interactive Buildings (Replace Procedural Meshes)**:
  - `Thành Chính` / Main Keep (`#56`, `main-hall` — establishes `models/buildings/*` dual-manifest sync)
  - `Cửa Hiệu` / Armory & Shop (`#58`, `armory` — cross-link `#9`)
  - `Tửu Quán` / Tavern (`#59`, `tavern` — renames `Quán Rượu` → `Tửu Quán` in `vi`)
  - `Chợ` / Market (`#60`, `market` — renames `Chợ & Kho Lương` → `Chợ` in `vi`, `Market` in `en`)
  - `Phủ Sách Lược` / Strategy Hall (`#61`, `strategy-hall`)
  - `Doanh Trại` / Barracks (`#62`, `barracks` — relocated to canonical Upper SE terrace pad)
  - `Thao Trường` / Training Ground (`#63`, `training-ground`)
- **13 Citadel Expansion Buildings (Visual Placement Only — No New Gameplay Modals)**:
  - _Upper Imperial Terrace_: `Tài Vụ` (`#64`), `Quân Sự Phủ` (`#65`)
  - _Ceremonial Spine_: `Tháp Thí Luyện` (`#66`, Central Circular Dais replacing procedural `Đình Bát Giác`; cross-link `#11`), `Tướng Đài` (`#67`, Cruciform Bridge center)
  - _Lower NW Courtyard_: `Đấu Trường` (`#68`), `Cư Dân` (`#69`)
  - _Lower SE Courtyard_: `Tiền Trang` (`#70`), `Xưởng` (`#71`), `Thương Xá` (`#72`, distinct from `Chợ` `#60`)
  - _Outer / Shoreline Compounds_: `Hải Cảng` (`#73`), `Ruộng` (`#74`), `Rừng Săn Bắn` (`#75`), `Dinh Phủ` (`#76`)

### Next Planned Strategic Content (Backlog — Unscheduled)

- **Expanded Campaigns & Factions (`#10`)**: Add Three Kingdoms faction allegiances (_Ngụy / Thục / Ngô_), faction-exclusive officers, Battle of Guandu (_Quan Độ_), and later iconic arcs (_Xích Bích_, _Trường Bản_).
- **Equipment Reforging & Set Bonuses (`#9`)**: Introduce `Phân Giải` / `Tẩy Luyện` reforging economy loops and 2-pc / 4-pc `Bộ Trang Bị` set bonuses in `Cửa Hiệu` (reuses `armory` GLB from `#58`).
- **PvE Side Modes (`#11`)**: Add Endless Trial Tower (_Tháp Thí Luyện_) and daily resource raids (_Thủ Thành_) reusing `combatEngine.ts` (reuses `trial-tower` GLB from `#66`).

### Post-`v0.5.0` — Accounts, Cloud Save & Multiplayer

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
