# 3D Multi-LOD Art & Resource Specification

Canonical 3D resource budgets for **NgoaLongWeb3D** across **`high`** (`Cao`), **`medium`** (`Trung Bình`), and **`low`** (`Thấp`) display tiers, preserving immediate 2D-to-3D recognizability with _Ngọa Long VNG_.

Single source of truth in code:

- **Pure LOD Registry**: [`src/scene/lod.ts`](../src/scene/lod.ts) (`LOD_PROFILES`, `getLodProfile`, `computeLodFlankerCount`)
- **Graphics Presets**: [`src/game/settings.ts`](../src/game/settings.ts) (`GRAPHICS_PRESETS`)
- **Procedural Textures**: [`src/scene/textures.ts`](../src/scene/textures.ts) (`getProceduralTextures`, `advanceWaterTextureOffset`)

---

## 1. Procedural Texture Tiers (`src/scene/textures.ts`)

All procedural surface textures (`cobaltRoof`, `ochreRoof`, `stoneMasonry`, `crimsonWood`, `timberPlank`, `waterRipple`, `meadowNoise`, `dragonRelief`) multiply against base Three.js material colors so `low` flat-shaded geometry retains identical faction, roof, and seasonal hues.

| Tier     | Settings Label | `textureSize` | Caching Strategy                                      | Surface Detail Budget                                                                                                                                                                                               |
| :------- | :------------- | :------------ | :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `high`   | `Cao`          | `256×256`     | Cached per quality in `Map<GraphicsQuality, Set>`     | Glazed barrel-tile rib highlights & row bevels, dressed ashlar mortar bevels, vertical lacquer grain, wood plank joints, double water wave veins, rich multi-scale meadow stippling, dragon/cloud bas-relief panels |
| `medium` | `Trung Bình`   | `128×128`     | Cached independently in `Map<GraphicsQuality, Set>`   | Balanced crisp tile ribs, mortar grid, panel seams, plank lines, water waves, meadow noise, and simplified relief panels                                                                                            |
| `low`    | `Thấp`         | `0` (`null`)  | Zero `CanvasTexture` allocation or GPU texture upload | Clean flat-shaded `meshStandardMaterial` colors matching _Ngọa Long_ seasonal and architectural palettes                                                                                                            |

### Shared Texture Rules

- **Water UV Animation**: `advanceWaterTextureOffset(deltaY, deltaX)` iterates over all cached `ProceduralTextureSet` entries in the cache `Map` so waterfalls, moats, and canals scroll cleanly without mutating hook values inside `useFrame` (`oxlint` `react(immutability)` compliant).
- **Atmospheric Sky Dome**: `getSeasonSkyTexture(season | 'battle')` uses a lightweight `64×256` gradient cached per season across all tiers to preserve horizon atmosphere.
- **`useTextures` Override**: Components respect `useTextures && lod.textureSize > 0`, ensuring explicit `useTextures={false}` overrides stay backward-compatible.

---

## 2. Geometry Segment & Detail Budgets (`src/scene/lod.ts`)

| `LodProfile` Field      | `high` (`Cao`) | `medium` (`Trung Bình`) | `low` (`Thấp`) | Primary Mesh Consumers                                                                               |
| :---------------------- | :------------- | :---------------------- | :------------- | :--------------------------------------------------------------------------------------------------- |
| `textureSize`           | `256`          | `128`                   | `0`            | `getProceduralTextures(graphics)` (`cobaltRoof`, `ochreRoof`, `stoneMasonry`, `waterRipple`, etc.)   |
| `cylinderSegments`      | `12`           | `8`                     | `6`            | Building colonnades, war drum, umbrella canopies, smokestacks, soldier torsos/shields, aura pillars  |
| `sphereSegments`        | `12`           | `8`                     | `6`            | Roof golden finials, urn orbs, grain sacks, soldier heads, imperial lanterns, guard heads            |
| `ringSegments`          | `40`           | `24`                    | `12`           | Citadel `SelectionRing`, active-turn ring, skill charge ring, `ChannelImpactVfx` shockwaves          |
| `canopyDetail`          | `1`            | `0`                     | `0`            | `SeasonalTree` (`CitadelScene.tsx`) and `ForestTree` (`BattleArenaScene.tsx`) dodecahedrons          |
| `maxFlankerSoldiers`    | `4`            | `2`                     | `1`            | `TroopSquad3D` flanking soldiers per 3×3 formation slot                                              |
| `showBuildingTrims`     | `true`         | `true`                  | `false`        | Eave skirts, ridge beams, tier-2 upper roofs, colonnades, war drum, bridge rails, wall crenellations |
| `showBuildingFineProps` | `true`         | `false`                 | `false`        | `RedBanner` flags, golden finials/spires, urn pillars, grain sacks, barricades, bas-reliefs, mist    |
| `showSoldierAccents`    | `true`         | `true`                  | `false`        | Armor sashes, commander plumes, cavalry saddle blankets, 4 individual horse legs, archer quivers     |
| `showSecondaryCanopy`   | `true`         | `true`                  | `false`        | Secondary lateral canopy cluster on `SeasonalTree` and `ForestTree`                                  |
| `castShadowsOnProps`    | `true`         | `false`                 | `false`        | Secondary trims, umbrellas, banners, smokestacks, flanker soldiers, soldier weapons & limbs          |

### Derived Segment Rules

- **Thin Poles, Spear Shafts & Fans**: `Math.max(4, Math.floor(lod.cylinderSegments * 0.55))` → `6` (`high`), `4` (`medium`), `4` (`low`).
- **Octagonal Landmark Core (`Đình Bát Giác`)**: The pavilion body, upper octagon, and Tier 1/2 roofs remain fixed at `8` segments across all tiers so `Đình Bát Giác` never loses its octagonal identity; only the circular island plinth scales (`16` High / `12` Medium / `8` Low).
- **Circular Plaza Medallion (`Phủ Sách Lược`)**: `Math.max(10, Math.round(lod.ringSegments * 0.6))` → `24` (`high`), `14` (`medium`), omitted on `low` (`showBuildingTrims === false`).

---

## 3. Citadel Architecture & Landmark Tiers (`CitadelBuildings.tsx`, `CitadelScene.tsx`)

Citadel structures decompose into three strict visual strata so even `low` preserves every silhouette from the 2D isometric Citadel:

1. **Primary Structural Hull** (always visible, `castShadow={true}`): Stone plinths, core crimson/timber walls, primary cobalt/ochre sloped roof cone, iconic building footprints, and HiDPI `512×112` `<sprite>` `BuildingTag` pills.
2. **Architectural Trims & Tier-2 Roofs** (`lod.showBuildingTrims`): `CobaltHipRoof` cream eave skirts & ridge beams, Tier-2 upper stories/roofs, colonnade columns, war drum, umbrella rim bands, bridge railings, curtain wall crenellations, terrace balustrade posts.
3. **Fine Ornaments & Animated Props** (`lod.showBuildingFineProps`): Golden spire/sphere finials, waving `RedBanner` poles, wooden siege barricades, procedural dragon/cloud bas-relief panels, `Phủ Sách Lược` flanking urn pillars, `Chợ & Kho Lương` grain sacks, waterfall mist puffs.

| Structure / Landmark                             | `high` (`Cao`)                                                                                                                                                                                                                                                                                                     | `medium` (`Trung Bình`)                                                                                                                                                                                                                      | `low` (`Thấp`)                                                                                                                                                                                                                                |
| :----------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`Thành Chính`** (`MainHallBuilding`)           | 2-tier palace + dual cobalt roofs, 4 colonnade pillars, golden finials + spire, Tier-3 banners, carpet stairs                                                                                                                                                                                                      | 2-tier palace + dual cobalt roofs, 4 colonnade pillars, red-carpeted stairs                                                                                                                                                                  | Plinth + crimson palace body + single primary cobalt roof + red-carpeted ceremonial staircase                                                                                                                                                 |
| **`Phủ Sách Lược`** (`StrategyHallBuilding`)     | 2-tier crimson hall + dual cobalt roofs, plaza medallion, flanking urn pillars, golden finial, Tier-3 banner                                                                                                                                                                                                       | 2-tier crimson hall + dual cobalt roofs, plaza medallion, carpet stairs                                                                                                                                                                      | Stone terrace + crimson hall + single primary cobalt roof + carpet stairs                                                                                                                                                                     |
| **`Thao Trường`** (`TrainingGroundBuilding`)     | Palisade pit, Tier-2 ochre command stand, twin watchtowers + banners, `12`-seg red war drum                                                                                                                                                                                                                        | Palisade pit, Tier-2 ochre command stand, twin watchtowers, `8`-seg war drum                                                                                                                                                                 | Palisade pit, single-tier ochre command stand, twin watchtower silhouettes                                                                                                                                                                    |
| **`Doanh Trại`** (`BarracksBuilding`)            | Camp ground, timber palisades, 4 cobalt huts, 4 front spear banners + Tier-2/3 banner & finial                                                                                                                                                                                                                     | Camp ground, timber palisades, 4 cobalt huts                                                                                                                                                                                                 | Camp ground, timber palisades, 4 clustered cobalt huts                                                                                                                                                                                        |
| **`Cửa Hiệu`** (`ArmoryBuilding`)                | L-shaped crimson/timber wings + Tier-2 cobalt roof, counter + `12`-seg red/gold umbrella, carpet, Tier-3 banner                                                                                                                                                                                                    | L-shaped wings + Tier-2 cobalt roof, counter + `8`-seg red/gold umbrella                                                                                                                                                                     | L-shaped crimson/timber wings + single-tier cobalt roofs, counter + `6`-seg red umbrella cone                                                                                                                                                 |
| **`Chợ & Kho Lương`** (`MarketBuilding`)         | Cobble yard, Tier-2 ochre hall, `12`-seg blue/white umbrella, green & red stalls, grain sacks, banner                                                                                                                                                                                                              | Cobble yard, Tier-2 ochre hall, `8`-seg blue/white umbrella, green & red stalls                                                                                                                                                              | Cobble yard, single-tier ochre hall, `6`-seg blue umbrella cone, green & red stalls                                                                                                                                                           |
| **`Quán Rượu`** (`TavernBuilding`)               | `2.45×2.05` SW stone plinth, 2-tier crimson-and-timber inn (`256×256` maps), ochre roofs + cobalt awning, 4 veranda posts, `256×128` `Tửu` plaque, `12`-seg wine barrels/jars, courtyard table/stools, hanging/post red lanterns, `RedBanner` poles + gold finial (`castShadowsOnProps`), `<sprite>` `BuildingTag` | `2.45×2.05` SW stone plinth, 2-tier crimson-and-timber inn (`128×128` maps), ochre roofs + cobalt awning, 4 (`4`-seg) veranda posts, `128×64` `Tửu` plaque; omits `RedBanner` poles, wine barrels/jars, table, finials, and glowing lanterns | `2.45×2.05` flat-shaded stone plinth, single-tier crimson inn hall (`castShadow={true}` on primary hull only), single ochre `CobaltHipRoof` silhouette, `<sprite>` `BuildingTag`; omits Tier-2 loft, trims, `Tửu` plaque, and courtyard props |
| **`Đình Bát Giác`** (`CentralOctagonalPavilion`) | `16`-seg stone island + red deck trim, 8 pillars, 2-tier ochre octagonal roofs, golden spire, axial arched bridges + rails                                                                                                                                                                                         | `12`-seg stone island + red deck trim, 8 pillars, 2-tier ochre roofs, axial bridges + rails                                                                                                                                                  | `8`-seg stone island, 8 simplified pillars, single-tier octagonal ochre roof, axial bridge spans                                                                                                                                              |
| **`Thành Môn`** (`CityGateWall`)                 | Continuous SW curtain wall + `256×256` masonry, crenellations, centered 2-tier `Thành Môn`, 4 cobalt watchtowers, waving `RedBanner` poles, wooden siege barricades                                                                                                                                                | Continuous SW curtain wall + `128×128` masonry, crenellations, centered 2-tier `Thành Môn`, 4 watchtowers                                                                                                                                    | Flat-shaded SW curtain wall ridge, single-tier `Thành Môn` & 4 watchtower silhouettes                                                                                                                                                         |
| **`Công Xưởng`** (`WorkshopLandmark`)            | Timber workshop on Upper NW wing + slate roof, `12`-seg twin smokestacks (`castShadow`), chimney smoke (from `CitadelAmbience`)                                                                                                                                                                                    | Timber workshop on Upper NW wing + slate roof, `8`-seg twin smokestacks (no smoke particles)                                                                                                                                                 | Timber workshop on Upper NW wing + slate roof, `6`-seg twin smokestacks                                                                                                                                                                       |
| **Terrace, Trees & Waterfalls** (`CitadelScene`) | Multi-winged white-marble Upper Terrace + balustrades + `256×256` dragon/cloud bas-reliefs + SE stairs, `canopyDetail=1` dual canopy + sway, twin waterfalls + foam + mist puff                                                                                                                                    | Multi-winged white-marble Upper Terrace + balustrades + SE stairs, `canopyDetail=0` dual canopy + sway, twin waterfalls (`128×128` scroll) + foam                                                                                            | Flat-shaded Upper Terrace + simplified rim curb + SE stair ramp, `canopyDetail=0` single canopy, no sway, flat-shaded twin waterfalls + foam                                                                                                  |

---

## 4. Battle Arena Squad Density & VFX (`TroopSquad3D.tsx`, `BattleArenaScene.tsx`)

### Squad Soldier Density Formula

`computeLodFlankerCount(troopRatio, isAlive, quality)`:

- Returns `0` when `!isAlive`.
- Otherwise returns `Math.min(profile.maxFlankerSoldiers, Math.max(0, Math.ceil(Math.max(0, troopRatio) * profile.maxFlankerSoldiers)))`.
- The **Lead Commander** (scaled `1.38` for Boss, `1.14` for regular generals) is always rendered while `isAlive` is true, preserving formation readability across `Ngư Lân Trận` and all 3×3 slots.

### Troop Class & VFX Scaling

| Arena Element                         | `high` (`Cao`)                                                                                                                                    | `medium` (`Trung Bình`)                                                                                                 | `low` (`Thấp`)                                                                                                        |
| :------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| **Squad Density**                     | Commander + up to `4` flankers + waving faction pennant                                                                                           | Commander + up to `2` flankers (no pennant)                                                                             | Commander + `0–1` flanker (`1` while alive, `0` when defeated; no pennant)                                            |
| **`Bộ Binh`** (Infantry)              | `12`-seg torso, sash trim, `12`-seg head & helmet, plume (cmdr), broadsword + `12`-seg crimson shield                                             | `8`-seg torso, sash trim, `8`-seg head & helmet, plume (cmdr), sword + `8`-seg shield                                   | `6`-seg torso, `6`-seg head & helmet, broadsword + `6`-seg crimson shield (no sash/plume)                             |
| **`Thương Binh`** (Spearman)          | `12`-seg torso, sash trim, `12`-seg head & helmet, plume (cmdr), long polearm + spearhead                                                         | `8`-seg torso, sash trim, `8`-seg head & helmet, plume (cmdr), polearm + spearhead                                      | `6`-seg torso, `6`-seg head & helmet, polearm + spearhead (no sash/plume)                                             |
| **`Kỵ Binh`** (Cavalry)               | Warhorse + 4 legs + saddle blanket, `12`-seg bronze rider + sabre                                                                                 | Warhorse + 4 legs + saddle blanket, `8`-seg bronze rider + sabre                                                        | Warhorse + 2 consolidated leg blocks (no saddle blanket), `6`-seg bronze rider + sabre                                |
| **`Cung Binh`** (Archer)              | `12`-seg torso, sash trim, `12`-seg head & hood, `12`-seg curved bow + quiver                                                                     | `8`-seg torso, sash trim, `8`-seg head & hood, `8`-seg curved bow + quiver                                              | `6`-seg torso, `6`-seg head & hood, `6`-seg curved bow (no sash/plume/quiver)                                         |
| **`Quan Văn`** (Strategist)           | `12`-seg white robe, teal sash, `12`-seg head + scholar cap, `6`-seg feather fan                                                                  | `8`-seg white robe, teal sash, `8`-seg head + scholar cap, `4`-seg feather fan                                          | `6`-seg white robe, `6`-seg head + scholar cap, `4`-seg feather fan (no sash)                                         |
| **Squad Rings & Skill Aura**          | `40`-seg turn/charge rings, `12`-seg skill aura cylinder                                                                                          | `24`-seg turn/charge rings, `8`-seg skill aura cylinder                                                                 | `12`-seg turn/charge rings, `6`-seg skill aura cylinder                                                               |
| **`ChannelImpactVfx` & Forest Arena** | Beams/sky pillars, `24–40`-seg rings, `tactic` double shockwave ring, physical slash torus, `canopyDetail=1` dual-canopy `ForestTree`, ~50 spores | Beams/pillars, `24`-seg single impact ring, physical slash torus, `canopyDetail=0` dual-canopy `ForestTree`, ~25 spores | Beams/pillars, `12`-seg single impact ring, simplified slash, `canopyDetail=0` single-canopy `ForestTree`, ~10 spores |

### Hero Skill Cut-Scenes & Faction Heraldry (`skillCutscenes.ts`, `SkillCutsceneOverlay.tsx`, `BattleArenaScene.tsx`)

- **Three Kingdoms Faction Themes (`FACTION_CUTSCENE_THEMES`, `buildHeroCutsceneEmblem`)**:
  - `shu` (`Thục` / `Shu`): Jade-Emerald (`#44d18c`, `shu-jade` octagonal jade crest)
  - `wei` (`Ngụy` / `Wei`): Imperial Cobalt (`#5b9dff`, `wei-cobalt` pointed escutcheon crest)
  - `wu` (`Ngô` / `Wu`): Crimson-Flame (`#ff6a4d`, `wu-crimson` tiger-flame crest)
  - `qun` (`Quần` / `Warlords`): Amber-Bronze (`#f2b34c`, `qun-bronze` bronze tally crest)
- **Calligraphy Variants & Boss Flourish**: Deterministic `calligraphyVariant` (`imperial-seal` | `banner-crest` | `ink-brush`) with vector SVG seal geometry (`aria-hidden="true"`), Imperial Crown Boss badge (`isBoss`), and `@media (prefers-reduced-motion: reduce)` / `@media (forced-colors: active)` support across all 3 rotating styles (`imperial-closeup`, `orbit-strike`, `calligraphy-slash`).
- **3D Cut-Scene Camera Director**: `BattleArenaScene` drives `closeup`, `orbit-track`, and `steady-punch` camera lerps directly via `camera.lookAt` without `OrbitControls` distance/azimuth clamping during cut-scenes and smoothly recovers back to the tactical overview before re-enabling arena bounds.

---

## 5. Shadow Casting Rules

Combining `GRAPHICS_PRESETS.shadowMapSize` (`2048` / `1024` / `512`) with `lod.castShadowsOnProps`:

- **Always `castShadow={true}` (Primary Silhouettes)**:
  - Main building stone plinths, palace/hall walls, primary roofs, watchtower hulls, central `Đình Bát Giác` island & roofs, `Thành Môn` gate piers/towers, mountain cliff cones, and **Lead Commanders** in `TroopSquad3D`.
- **`castShadow={lod.castShadowsOnProps}` (`true` on `high` only, `false` on `medium` & `low`)**:
  - Roof eave skirts & ridge beams, colonnade columns, `RedBanner` flags/poles, urn pillars, war drums, market umbrellas & stalls, grain sacks, bridge rails, `WorkshopLandmark` smokestacks, **Flanker Soldiers**, soldier weapons, horse legs, and secondary foliage/props.

---

## 6. 2D-to-3D Visual Continuity Checklist

Before signing off on any LOD asset change or future addition, verify in live WebGL across **`high`**, **`medium`**, and **`low`**:

1. **Color & Material Continuity**: Cobalt (`#1f4f8c`) and ochre (`#b88435` / `#b8843f`) roofs, crimson lacquer walls (`#962b23`), warm stone plinths (`#d8d2c6`), and turquoise water (`#2ca2b3`) remain immediately recognizable even when `low` disables procedural `CanvasTexture` maps.
2. **No Floating Sub-Meshes**: Hiding `showBuildingTrims` or `showBuildingFineProps` never leaves an upper roof, finial, or banner floating without its supporting base (e.g., upper plinth steps and `Thành Môn` watchtower mid-stories stay anchored whenever their supported roof is mounted).
3. **World-Space Labels**: All 7 interactive Citadel buildings keep crisp HiDPI `<sprite>` `BuildingTag` pills (`Cấp N` / `Lv.N`, `▲` upgrade indicator) at all tiers without React 19 `<StrictMode>` flicker.
4. **Class & Faction Legibility**: All 5 troop classes remain identifiable at `low` via primary weapons (sword+shield, spear, curved bow, feather fan, warhorse+sabre) and player crimson vs enemy cobalt coloring.
5. **Cloud & Sky Layering**: Drifting clouds (`CitadelAmbience`, `z <= -9.8`) stay strictly behind the northern mountain backdrop.

---

## 7. Animated `.glb` Character Assets & Multi-LOD Contract

Released animated character `.glb` assets live in `thanh-ha-nguyen/NgoaLongWeb3D-GameAssets` (named `<TT><LL><NNNN>`, e.g. `05070001`) and are synced into git-ignored `public/models/` via `pnpm pull:assets` (run locally or in `.github/workflows/deploy-pages.yml`), loaded on demand via `src/scene/glbLoader.ts` (`three-gltf` lazy Vite chunk):

1. **Pure Registry & LOD Rules (`src/scene/characterModels.ts`)**: Keep `src/scene/characterModels.ts` and `src/scene/lod.ts` pure Node-importable TypeScript (zero Three.js or DOM imports).
2. **Exclusive Skinned LOD Meshes (Primary) & Additive Suffixes (Fallback)**:
   - **Exclusive Skinned LODs**: `LOD0_High` (`~20,000` tris on `high`), `LOD1_Medium` (`~9,000` tris on `medium`), and `LOD2_Low` (`~3,600` tris on `low`) share a single `Armature` skeleton and embedded `EXT_texture_webp` PBR material; `applyLodToGlbRoot` toggles the active LOD mesh exclusively.
   - **Additive Suffix Fallback**: Legacy `*_Core` (always visible), `*_LOD1` (`medium` + `high`), and `*_LOD0` (`high` only) node suffixes remain supported deterministically via `classifyGlbNodeLod`.
3. **Embedded PBR Textures & PascalCase Animation Convention**: Packed character `.glb` models embed WebP PBR textures alongside **6 animation categories** (`Idle_1..3`, `Move_1..2`, `Attack_1..3`, `Skill_1..3`, `Hit_1..3`, `Death_1..3`); runtime cloning uses `SkeletonUtils.clone` so skinned rigs animate cleanly, randomly selecting variants per category and clamping `Death` on its final frame.
4. **Material, IBL & Shadow Scaling (`applyLodToGlbRoot`)**: Clones materials per mounted instance, enables studio IBL (`installStudioEnvironment`), enforces `flatShading = (lod.textureSize === 0)` while stripping `normalMap` on `low`, and scales shadow casting across LOD tiers.
