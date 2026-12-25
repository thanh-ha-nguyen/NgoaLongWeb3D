---
trigger: glob
globs: '**/src/scene/**/*.tsx, **/src/scene/textures.ts'
description: React Three Fiber, LOD, and Oxlint immutability guardrails for 3D scenes.
---

- Obey `oxlint --deny-warnings`: never mutate hook returns in `useFrame` (e.g., use `camera.position.add(vec)` or `advanceWaterTextureOffset` in `src/scene/textures.ts`), and never call `setState` synchronously inside `useEffect`.
- Maintain `high`/`medium`/`low` `LOD_PROFILES` parity (`docs/ART_LOD_SPEC.md`) and keep 3D Citadel buildings, palettes, landmarks, and the 3×3 forest battle clearing recognizable from _Ngọa Long VNG_.
- Use HiDPI `CanvasTexture` `<sprite>` pills (`BuildingTag`) for Citadel labels under `<StrictMode>`.
- Keep `CitadelAmbience` clouds behind the mountain backdrop (`z <= -9.8`).
- Use explicit `.ts`/`.tsx` relative import extensions.
- Place each Citadel building in its own self-contained `src/scene/buildings/<slug>.tsx` file whose **only** export is `export default function <Name>Building(...)` (filename slug auto-registers in `registry.ts` via `import.meta.glob`, satisfying `oxlint` `react(only-export-components)` with zero suppressions). Put shared building primitives in `CitadelBuildingParts.tsx`.
