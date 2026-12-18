# Canonical 3D Thành Chính World & Architectural Overhaul

- **Parent Epic**: [#36](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/36)
- **Child Vertical Slices**:
  - [#37](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/37) — Rebuild `Thành Chính` Axial Layout, Curtain Wall, Upper Terrace & Building-Pad Registry (`priority:high`)
  - [#38](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/38) — Build Ceremonial Spine, Lotus Canal Bridges & Iconic 2D `Thành Chính` Landmarks (`priority:high`)
  - [#39](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/39) — Ground `Thành Chính` Into Surrounding River, Fields, Forests & Waterfall Cliffs (`priority:high`)
- **Cross-Cutting Dependency**: [#5](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/issues/5) (`docs/ART_LOD_SPEC.md`, `src/scene/lod.ts`)

---

## 1. Goals & 2D-to-3D Continuity

Reconstruct the 3D `Thành Chính` Citadel from the canonical 6-tile 2D _Ngọa Long VNG_ H5 map (`3141×1504`, 3×2 grid) so that:

1. **Immediate 2D Familiarity**: Every architectural zone, bridge, moat, staircase, and landmark follows the iconic SW → NE imperial axis rather than the legacy L-shaped wall and off-center layout.
2. **Grounded World (Zero Floating Slab)**: Replace the isolated `20×20` square earth slab and 5 bare cones with continuous surrounding rivers, meadows, instanced forests, layered waterfall cliffs, and distant misty karst silhouettes extending past seasonal fog across 360°.
3. **Future-Ready Expansion**: Provide a typed building-pad slot registry (`src/scene/citadelLayout.ts`) for all 7 currently active interactive buildings plus clean reserved plots for future buildings (`>7`) and future building GLB pipelines in `NgoaLongWeb3D-GameAssets`.

---

## 2. Canonical Spatial Architecture (SW → NE Axis)

```mermaid
flowchart TD
  Outer["Outer Fields, Forests & Approach Road"] --> OuterMoat["Outer Moat & Inner Moat"]
  OuterMoat --> Gate["SW Curtain Wall & Centered Thành Môn"]
  Gate --> GatePlaza["Gate Plaza (Twin Qilin Statues)"]
  GatePlaza --> LotusCanal["Lotus Canal & Cruciform + Arched Bridges"]
  GatePlaza --> LowerNW["Lower NW Courtyard (Cửa Hiệu, Quán Rượu, Reserved Pads)"]
  GatePlaza --> LowerSE["Lower SE Courtyard (Chợ & Kho Lương, Doanh Trại, Nhật Quỹ Sundial, Lakeside Pavilion)"]
  LotusCanal --> Dais["Central Circular Dais (Đình Bát Giác)"]
  Dais --> GildedBridge["Gilded Bridge & Twin Terrace Waterfalls"]
  GildedBridge --> Forecourt["Sunken Forecourt & Crimson Ngự Đạo Stairs (Twin War Drums)"]
  Forecourt --> UpperCenter["Upper Terrace Center (Thành Chính)"]
  UpperCenter --> UpperNW["Upper NW Wing (Phủ Sách Lược, Đỉnh Đồng & Twin Jade Pools)"]
  UpperCenter --> UpperSE["Upper SE Wing (Thao Trường, SE Staircase, East Rockery Pond)"]
  UpperNW --> Cliffs["North/East Cliffs, Mountain Waterfall & Cave Waterfall"]
  UpperSE --> Cliffs
  LowerNW --> Estuary["NW River / Estuary & Misty Karst Horizon"]
```

---

## 3. Zone Breakdown & Building-Pad Registry

All 7 active interactive buildings map onto inlaid marble/turf pads defined by a typed slot registry in `src/scene/citadelLayout.ts` (pure Node-importable TypeScript, explicit `.ts` imports, zero DOM globals):

| Zone                                  | Pad / Slot Role           | Assigned Building (`BuildingId`) | Vietnamese Name   | Notes                                                         |
| :------------------------------------ | :------------------------ | :------------------------------- | :---------------- | :------------------------------------------------------------ |
| **Upper Imperial Terrace — Center**   | Imperial Summit Pad       | `main-hall`                      | `Thành Chính`     | Anchored directly behind crimson `Ngự Đạo` staircase          |
| **Upper Imperial Terrace — NW Wing**  | Inner Strategy Pad        | `strategy-hall`                  | `Phủ Sách Lược`   | Positioned between `Thành Chính` and NW `Đỉnh Đồng` sanctuary |
| **Upper Imperial Terrace — SE Wing**  | Inner Military Pad        | `training-ground`                | `Thao Trường`     | Replaces separate blocky SE terrace; overlooks SE side stairs |
| **Upper Imperial Terrace — Reserved** | Future Expansion Pad(s)   | _Reserved_                       | —                 | Clean inlaid marble border plot for future buildings (`>7`)   |
| **Lower NW Courtyard**                | Commercial / Social Pad A | `armory`                         | `Cửa Hiệu`        | Inlaid stone-bordered plot along NW courtyard walkway         |
| **Lower NW Courtyard**                | Commercial / Social Pad B | `tavern`                         | `Quán Rượu`       | Inlaid stone-bordered plot adjacent to NW courtyard & canal   |
| **Lower NW Courtyard — Reserved**     | Future Expansion Pad(s)   | _Reserved_                       | —                 | Clean open plot(s) framed by paved stone walkways             |
| **Lower SE Courtyard**                | Logistics Pad A           | `market`                         | `Chợ & Kho Lương` | Inlaid plot near SE courtyard & `Nhật Quỹ` sundial plaza      |
| **Lower SE Courtyard**                | Military Logistics Pad B  | `barracks`                       | `Doanh Trại`      | Inlaid plot bordering SE courtyard & meadow ridge             |
| **Lower SE Courtyard — Reserved**     | Future Expansion Pad(s)   | _Reserved_                       | —                 | Clean open plot(s) for future Citadel buildings               |

---

## 4. Landmark Continuity Decisions

| Landmark                                           | Decision                  | Reference & Notes                                                                                                                                                                                                                         |
| :------------------------------------------------- | :------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`Đình Bát Giác`** (`CentralOctagonalPavilion`)   | **Keep on Circular Dais** | Retains fixed `8`-sided octagonal roof silhouette atop the central circular stone dais in the lotus canal across all LOD tiers (`docs/ART_LOD_SPEC.md`).                                                                                  |
| **`WorkshopLandmark` & `ChimneySmoke`**            | **Remove & Replace**      | Replaced on the NW upper terrace by the canonical **Bronze Tripod Cauldron (`Đỉnh Đồng`)**, dual jade reflection pools, and miniature stone bridge.                                                                                       |
| **Far-West Stepped Rice Paddies**                  | **Remove & Replace**      | Replaced by the canonical NW grassy riverbank, stone path, weeping willow, and wide turquoise river/estuary.                                                                                                                              |
| **Ceremonial Spine (`Thành Môn` → `Thành Chính`)** | **New / Rebuilt**         | Continuous SW curtain wall, centered `Thành Môn`, inner/outer moats, twin Qilin statues, cruciform + side arched bridges, lotus pond, gilded bridge splitting twin waterfalls, sunken forecourt, war drums, and crimson `Ngự Đạo` stairs. |
| **SE Sundial, Lakeside Pavilion & East Rockery**   | **New**                   | 4-stepped `Nhật Quỹ` stone sundial plaza with stone lanterns, SE turquoise pond with lakeside pavilion + pier below SE stairs, and far-east terrace jade rockery pond (`hòn non bộ`).                                                     |

---

## 5. Grounded World, Seasons & Camera Bounds

- **Continuous Outer Environment**:
  - **NW River / Estuary & Horizon**: Wide shimmering river plane extending past `<fog>` into layered misty karst mountain silhouettes.
  - **Outer Fields & Instanced Forests**: Rolling green fields outside the SW curtain wall and moats populated with instanced multi-variant trees (broad canopies, NW weeping willow, seasonal blossoms/maples/snow).
  - **Cliffs & Mountain Waterfalls**: Multi-layered moss/snow-tinted cliffs behind the north/east perimeter (replacing the 5 bare 6-sided cones), a tall background mountain waterfall behind `Thành Chính`, and a NE stalactite cave waterfall feeding an eastern cascading stream.
  - **Cloud Layering**: `DriftingClouds` remain strictly behind the northern cliff backdrop so clouds never occlude foreground buildings.
- **360° Clamped `OrbitControls`**:
  - Keep free 360° orbital inspection with default SW → NE isometric framing (`DEFAULT_CITADEL_CAMERA`, `DEFAULT_CITADEL_TARGET`).
  - Clamp `maxDistance`, `maxPolarAngle`, and `controls.target` pan bounds so players never see slab edges or empty void underneath.

---

## 6. Technical & Multi-LOD Strategy

- **Procedural First**: All rebuilt Citadel structures, textures, water scrolls, cliffs, and instanced forests use procedural Three.js geometry and procedural `CanvasTexture`s (`src/scene/textures.ts`) for instant 4-season recoloring (`spring`, `summer`, `autumn`, `winter`) and zero external asset blocker.
- **LOD Compliance (`src/scene/lod.ts`, `docs/ART_LOD_SPEC.md`)**:
  - `high` (`Cao`): `256×256` textures, full balustrades, bas-relief wall panels, lotus blossoms, war drums, Qilin details, mist puffs, full instanced forest density, and `castShadow`.
  - `medium` (`Trung Bình`): `128×128` textures, core bridges/staircases/landmarks, moderate instanced forest density; omits fine props and prop shadow casting.
  - `low` (`Thấp`): Flat-shaded seasonal colors (`textureSize: 0`), single-tier silhouettes + 8-sided `Đình Bát Giác`, low-count static instanced trees/rocks, zero fine props/mist, and intact HiDPI `<sprite>` `BuildingTag` pills in strictly monolingual `vi` or `en`.
- **Bundle & Code Guardrails**: Keep Vite/Rolldown emitted JS chunks `< 500 kB`, zero `oxlint --deny-warnings` issues (`react(immutability)`, `react/set-state-in-effect`), and SHA-256 Git compatibility.

---

## 7. Acceptance & Verification Gate

Each slice (`#37`, `#38`, `#39`) must pass:

1. `pnpm format && pnpm test && pnpm check && pnpm build` (including Node unit tests for `citadelLayout.ts` and any pure `lod.ts` additions).
2. Targeted Playwright E2E verifying 360° orbit bounds, 4-season switching, `high`/`medium`/`low` LOD rendering, `vi`/`en` monolingual tags, interactive click selection of all 7 buildings, and `0` console/page errors.
