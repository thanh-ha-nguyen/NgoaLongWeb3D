# Architecture Overview

NgoaLongWeb3D is structured as a pure TypeScript strategy/combat core (`src/game/`) decoupled from a React Three Fiber 3D renderer (`src/scene/`) and a monolingual Vietnamese (default) / English HUD (`src/components/`, configurable in Settings).

## High-Level Data Flow

```mermaid
flowchart LR
  User["Player Input (Canvas Click / HUD / Keyboard)"] --> App["App.tsx (State & Battle Director)"]
  App --> Reducer["src/game/gameState.ts (gameReducer)"]
  Reducer --> Data["src/game/data.ts & types.ts"]
  Reducer --> Storage["localStorage (Save & Settings)"]
  App --> Combat["src/game/combatEngine.ts (resolveStageBattle)"]
  Combat --> App
  App --> Audio["src/game/audio.ts (ProceduralSoundEngine)"]
  App --> Viewport["src/scene/GameViewport.tsx (Persistent Canvas)"]
  Viewport --> Citadel["src/scene/CitadelScene.tsx (Lazy)"]
  Viewport --> Arena["src/scene/BattleArenaScene.tsx (Lazy)"]
  Citadel --> Textures["src/scene/textures.ts & CitadelAmbience.tsx"]
  Arena --> Cutscenes["src/scene/skillCutscenes.ts & TroopSquad3D.tsx"]
  App --> HUD["src/components/* (HUD & Lazy Native Dialogs)"]
```

## Repository Source Map

### Entry & Styling

- [`src/main.tsx`](../src/main.tsx) — React 19 `<StrictMode>` root mount.
- [`src/App.tsx`](../src/App.tsx) — Top-level state (`gameReducer`, `settings`), `<html lang>` / `<title>` synchronization, audio unlock & scene switching, `dispatchWithFeedback` (SFX, upgrade burst pulses, toasts), lazy `GameViewport`/modal `<Suspense>` boundaries, and two-phase battle playback (`cutscene` → `impact`, `computePlaybackUnits`, click/`Space` interrupt).
- [`src/index.css`](../src/index.css) — Jade/bronze/crimson design system, non-blocking `jade-ink` WebGL loading shell & indeterminate `<progress>` spinner, responsive HUD/modal styles, native slider (`--attr-min`/`--attr-max`/`--control-value` with `@supports` fallback) and 44px checkbox rows, floating toasts, and all 3 cut-scene overlay styles + `prefers-reduced-motion`.

### Pure Domain Layer (`src/game/`)

- [`src/game/types.ts`](../src/game/types.ts) — Core types for seasons, buildings, generals, equipment, formations, technologies, campaigns, battle events/results, and `GameAction` unions.
- [`src/game/data.ts`](../src/game/data.ts) — Static registries (`SEASONS`, `BUILDINGS`, `TROOP_CLASSES`, `TROOP_COUNTER_MATRIX`, `GENERALS`, `EQUIPMENT_TEMPLATES`, `FORMATIONS`, `TECHS`, `CAMPAIGN_MAPS`) and progression/cost formulas (`getMainHallCap`, `getBuildingUpgradeCost`, `getTaxYield`, `getFormationSlotCount`).
- [`src/game/i18n.ts`](../src/game/i18n.ts) — Pure UI copy dictionaries (`UI_COPY`, `SUPPORTED_LANGUAGES`, `pickLocalized`, `formatLevel`, `getCopy`) powering strictly monolingual Vietnamese (`vi`, default) and English (`en`) modes across HUD, modals, toasts, and 3D labels.
- [`src/game/combatEngine.ts`](../src/game/combatEngine.ts) — Seeded PRNG (`createSeededRng`), general stat calculation (`computeGeneralStats`), unit builder (`buildPlayerCombatUnits`), and deterministic turn-based battle resolver (`simulateBattle`).
- [`src/game/gameState.ts`](../src/game/gameState.ts) — Initial starter state (`createInitialState`), `localStorage` persistence (`loadGameState`, `saveGameState`), pure `gameReducer`, and stage battle runner (`resolveStageBattle`).
- [`src/game/settings.ts`](../src/game/settings.ts) — `Language` (`vi` | `en`), `GraphicsQuality` (`high` | `medium` | `low`), `CutsceneMode` (`all` | `allies-boss` | `off`), `GRAPHICS_PRESETS`, and `loadSettings` / `saveSettings`.
- [`src/game/audio.ts`](../src/game/audio.ts) — Zero-asset procedural Web Audio engine (`soundEngine`): water hush noise, pentatonic guzheng Citadel notes, Battle war-drum pulses, attack/crit/cut-scene/UI/victory SFX.

### 3D Scene Layer (`src/scene/`)

- [`src/scene/citadelLayout.ts`](../src/scene/citadelLayout.ts) — Pure Node-importable SW → NE imperial axial coordinate system (`CITADEL_AXIS_ROTATION_Y`, `citadelLocalToWorld`), canonical **20-building pad registry** (`CITADEL_BUILDING_PADS`: 7 active + 13 expansion anchors across 6 Upper Terrace, 2 Ceremonial Spine, 4 Lower NW, 4 Lower SE, 4 Outer/Shoreline), `CITADEL_LANDMARK_ANCHORS` (`central-dais` replacing procedural `Đình Bát Giác`), derived `BUILDING_POSITIONS`, 4-season `SEASON_PALETTES`, camera defaults (`DEFAULT_CITADEL_CAMERA`, `DEFAULT_CITADEL_TARGET`, `CITADEL_FOCUS_CAMERA_OFFSET`), guard/lantern routes, and tree coordinates.
- [`src/scene/buildingModels.ts`](../src/scene/buildingModels.ts) — Pure Node-importable 3-manifest normalizers (`normalizeCharacterManifest`, `normalizeBuildingManifest`, `normalizeEnvironmentManifest`), `ENVIRONMENT_KIT_IDS` & local axial transforms, seasonal tree X-band archetypes, 3-tier progressive LOD plans (`low` → `[low]`; `medium` → `[low, medium]`; `high` → `[low, high]`), building sub-mesh part classification (`Core`/`Courtyard`/`SnowCore`/`SnowCourtyard`), seasonal tint/shadow rules, and headless-test-only procedural fallback gate.
- [`src/scene/glbLoader.ts`](../src/scene/glbLoader.ts) — Shared `GLTFLoader` with `MeshoptDecoder` (`EXT_meshopt_compression`), cached character/building/environment manifest loaders, ref-counted tier acquisition/eviction with GPU resource disposal (`disposeGlbResources`), building/environment seasonal/highlight state applier, seasonal daylight PMREM IBL (`installCitadelEnvironment`), and studio IBL/shader VFX utilities.
- [`src/scene/CitadelBuildingParts.tsx`](../src/scene/CitadelBuildingParts.tsx) — Shared `BuildingBounceGroup`, `SelectionRing`, and HiDPI `<sprite>` `BuildingTag` pills (extracted to eliminate circular imports between `CitadelBuildings.tsx` and `CitadelBuildingGlb.tsx`).
- [`src/scene/CitadelBuildingGlb.tsx`](../src/scene/CitadelBuildingGlb.tsx) — Reusable `<ProgressiveBuildingGlb>` component painting `low.glb` first, halting in `low` mode, asynchronously hot-swapping `medium.glb`/`high.glb` with GPU disposal, toggling snow (`winter`) and courtyard sub-meshes, and preserving hover/selection highlight, click raycasting, upgrade bounce, and `BuildingTag` pills.
- [`src/scene/CitadelEnvironmentGlb.tsx`](../src/scene/CitadelEnvironmentGlb.tsx) — Two-phase progressive loader for the 6 Meshopt environment kits (`wall-kit-4sided`, `upper-terrace`, `ceremonial-spine`, `courtyard-landmarks`, `cliffs-and-karst`, `seasonal-trees-kit`), splitting the seasonal tree orchard kit into 4 centered archetypes placed per `Season` with `*_SnowCore` toggling and GPU disposal.
- [`src/scene/lod.ts`](../src/scene/lod.ts) — Pure Node-importable `LOD_PROFILES` (`high`/`medium`/`low`) scaling geometry segments, texture resolutions, and monotonic outer-world `InstancedMesh` budgets (`outerForestCount`, `cliffRockCount`, `karstPeakCount`).
- [`src/scene/textures.ts`](../src/scene/textures.ts) — Lazy procedural `CanvasTexture` generators (`cobaltRoof`, `ochreRoof`, `stoneMasonry`, `crimsonWood`, `timberPlank`, `waterRipple`, `riverRipple`, `meadowNoise`, `outerMeadow`, `dragonRelief`, `crimsonCarpet`, `gildedRunner`, `bronzePatina`), `resolveBuildingTextures`, `getSeasonSkyTexture`, and `advanceWaterTextureOffset`.
- [`src/scene/CitadelBuildings.tsx`](../src/scene/CitadelBuildings.tsx) — 7 axial-aligned interactive structures (`MainHallBuilding` backed by `<ProgressiveBuildingGlb modelId="main-hall" />` with test-only procedural fallback, plus `TrainingGroundBuilding`, `BarracksBuilding`, `ArmoryBuilding`, `StrategyHallBuilding`, `MarketBuilding`, `TavernBuilding`), empty circular dais fallback `CentralOctagonalPavilion` (procedural `Đình Bát Giác` removed for `Tháp Thí Luyện`), and continuous SW curtain wall fallback `CityGateWall`.
- [`src/scene/CitadelLandmarks.tsx`](../src/scene/CitadelLandmarks.tsx) — Canonical 2D-to-3D ceremonial spine & courtyard landmark fallbacks (`QilinGatePlaza`, `LotusCanalFloraAndBridges`, `CeremonialForecourtAndNguDao`, `DinhDongSanctuary`, `NhatQuySundialPlaza`, `SELakesidePavilion`, `EastRockeryPond`), deferred when environment GLB kits are active.
- [`src/scene/CitadelEnvironment.tsx`](../src/scene/CitadelEnvironment.tsx) — Continuous 360° grounded world skirt (no floating slab), wide NW river/estuary, extended approach road & rolling meadow hills, tall background mountain waterfall, NE cave waterfall + eastern stream, and monotonic `InstancedMesh` outer forests; procedural cliffs/karst/willows defer cleanly to GLB kits.
- [`src/scene/CitadelAmbience.tsx`](../src/scene/CitadelAmbience.tsx) — `SeasonalParticles`, axial `DriftingClouds` (kept behind northern cliffs at `z <= -22.4`), `ImperialLanterns`, `PatrollingGuards`, and `UpgradeBurstEffect`.
- [`src/scene/CitadelScene.tsx`](../src/scene/CitadelScene.tsx) — Canonical SW → NE axial 3D Citadel composition uniting `<CitadelEnvironment />`, `<CitadelEnvironmentGlb />`, live scrolling moats/canals/waterfalls, directional shadow map (`512`/`1024`/`2048px`), seasonal PMREM IBL, sky dome & `42..108` fog, clamped 360° `OrbitControls` (`maxDistance=46`) + expanded target pan bounds, smooth focus glide, and `<CitadelAmbience />`.
- [`src/scene/skillCutscenes.ts`](../src/scene/skillCutscenes.ts) — Extensible `SKILL_CUTSCENE_STYLES` registry (`imperial-closeup`, `orbit-strike`, `calligraphy-slash`), `pickNextCutsceneStyle`, and `shouldPlayCutscene`.
- [`src/scene/TroopSquad3D.tsx`](../src/scene/TroopSquad3D.tsx) — Mini 3D squad formations with troop-class meshes, waving flags, idle breathing, skill charge rings, and battle plates/damage popups.
- [`src/scene/GameViewport.tsx`](../src/scene/GameViewport.tsx) — Persistent React Three Fiber `<Canvas>` shell keeping a single WebGL context alive across Citadel ↔ Battle transitions while lazy-loading `CitadelScene` and `BattleArenaScene`.
- [`src/scene/BattleArenaScene.tsx`](../src/scene/BattleArenaScene.tsx) — 3D Forest Battle clearing, misty waterfall cliff, floating forest spores, 3-mode cut-scene camera director, channel-specific `ChannelImpactVfx` (`physical` slash, `tactic` beam + double shockwave, `strategy` sky/heal pillars), and damped trauma camera shake.

### HUD & Dialog Layer (`src/components/`)

- [`src/components/ModalDialog.tsx`](../src/components/ModalDialog.tsx) — Accessible native `<dialog>` wrapper with `closedby="any"` + pointer backdrop fallback.
- [`src/components/TopResourceBar.tsx`](../src/components/TopResourceBar.tsx) — Season ticker, resources (`Thành`, `Bạc`, `Lúa`, `Binh`, `Chiến Công`, `Quân Lệnh`, `Lực Chiến`), navigation shortcuts, mute toggle (`#toggle-mute-btn`), settings (`#open-settings-btn`), and reset save (`#reset-save-btn`).
- [`src/components/BuildingModal.tsx`](../src/components/BuildingModal.tsx) — Per-building management views, upgrades, general training/recruitment, barracks replenishment, armory shop/enhancement, strategy tech, and grain market.
- [`src/components/FormationEditor.tsx`](../src/components/FormationEditor.tsx) — 3×3 formation slot assignment (`Ngư Lân Trận`, etc.) and formation upgrade/activation controls.
- [`src/components/CampaignModal.tsx`](../src/components/CampaignModal.tsx) — 3 Campaign maps (`Khúc Dương`, `Quảng Tông`, `Hổ Lao Quan`), pre-battle power comparison, and battle launcher (`#attack-stage-<id>`).
- [`src/components/BattleHUD.tsx`](../src/components/BattleHUD.tsx) — Army HP bars, event log, cut-scene mode cycle (`#battle-cutscene-mode-btn`), speed (`1×`/`2×`), skip (`#battle-skip-btn`), and Victory/Defeat report overlay.
- [`src/components/SkillCutsceneOverlay.tsx`](../src/components/SkillCutsceneOverlay.tsx) — 3 visual overlay modes matching `SKILL_CUTSCENE_STYLES` with click/`Space` interrupt.
- [`src/components/SettingsModal.tsx`](../src/components/SettingsModal.tsx) — Graphics preset selector, cut-scene mode selector, and native range/checkbox audio controls.
- [`src/components/SceneLoadingShell.tsx`](../src/components/SceneLoadingShell.tsx) — Non-blocking `jade-ink` (`#0f1615`) WebGL loading shell rendered via `<Suspense>` while the lazy `GameViewport` bundle initializes.
- [`src/components/FloatingToasts.tsx`](../src/components/FloatingToasts.tsx) — Non-blocking corner toast stack.

### Automated Tests (`tests/`)

- [`tests/game.test.ts`](../tests/game.test.ts) — 8 Node test cases covering troop counters, morale skills, Stage `kd-1` win vs `Lữ Bố` boss loss, reducer progression & caps, `GRAPHICS_PRESETS`, `pickNextCutsceneStyle`, and `shouldPlayCutscene`.
- **Playwright E2E Strategy & Label-to-Tag Mapping (`tests/e2e/`)**:
  - **PR Gate ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml) + [`scripts/select-e2e.mjs`](../scripts/select-e2e.mjs))**: Runs `@smoke` plus every Playwright `{ tag: ['@<slug>'] }` matching the PR's `area:<slug>` labels (`area:citadel` → `@citadel`, `area:3d-lod` → `@3d-lod`, `area:combat` → `@combat`, `area:ui` → `@ui`, `area:campaign` → `@campaign`) plus any modified `tests/e2e/*.spec.ts` files. Docs-only PRs skip E2E cleanly.
  - **Release Gate ([`.github/workflows/e2e-release.yml`](../.github/workflows/e2e-release.yml))**: Runs the full 4-shard suite on `release/**`, `v*` tags, and manual dispatch.
  - **Authoring contract**: Every new `test(...)` in `tests/e2e/*.spec.ts` must declare `{ tag: [...] }` matching its `area:*` label(s) so PR CI picks it up automatically with zero hardcoded path mappings.

## Core Invariants

1. **Troop Counters**: `Bộ > Thương > Kỵ > Bộ` and `Thương > Cung (1.5×)`.
2. **Morale & Skills**: Reaching `Sĩ Khí >= 100` triggers the general's signature skill, consumes `100` morale, and scales damage with excess morale.
3. **Two-Phase Skill Playback**: When `shouldPlayCutscene(event, actor, mode)` is true, `App.tsx` enters `battlePhase = 'cutscene'` holding HP/troop bars at `eventIndex - 1` until duration elapses or user interrupts, then switches to `'impact'` to apply damage popups, `ChannelImpactVfx`, SFX, and trauma camera shake.
4. **Progression Gating**: Non-Keep buildings and equipment enhancement cap at `Main Keep` level; clearing Campaign Map Bosses raises `Main Keep` cap (`Lv.10 → 20 → 30 → 40`).

## Extension Guides

- **Add a New Hero Skill Cut-scene Style**:
  1. Append an entry to `SKILL_CUTSCENE_STYLES` in [`src/scene/skillCutscenes.ts`](../src/scene/skillCutscenes.ts).
  2. Handle its `cameraMode` in [`BattleArenaScene.tsx`](../src/scene/BattleArenaScene.tsx) and `overlayMode` in [`SkillCutsceneOverlay.tsx`](../src/components/SkillCutsceneOverlay.tsx) + [`src/index.css`](../src/index.css).
- **Add Campaigns, Generals, Gear, or Techs**: Add templates in [`src/game/data.ts`](../src/game/data.ts) and add matching unit assertions in [`tests/game.test.ts`](../tests/game.test.ts).
- **Add or Wire a Citadel Building**: Add a `src/scene/buildings/<slug>.tsx` module exporting `buildingRegistration: BuildingRegistration`. [`src/scene/buildings/registry.ts`](../src/scene/buildings/registry.ts) auto-discovers every `*.tsx` file via `import.meta.glob`, so parallel 3–5 building batch PRs do not collide on `CitadelScene.tsx` or a central registry list.
- **Add a Graphics Preset Tier or Texture**: Extend `GraphicsQuality` / `GRAPHICS_PRESETS` in [`src/game/settings.ts`](../src/game/settings.ts) and surface material generators in [`src/scene/textures.ts`](../src/scene/textures.ts).

## Known Constraints

- **Bundle Splitting**: [`vite.config.ts`](../vite.config.ts) uses Vite 8 / Rolldown `build.rolldownOptions.output.codeSplitting` (`react-vendor`, `three-core`, `three-render`, `r3f-ecosystem`) alongside `React.lazy()` scene/modal boundaries so every emitted JS chunk stays strictly below `500 kB`.
- **SHA-256 Git**: Remote and CI expect SHA-256 Git objects.
