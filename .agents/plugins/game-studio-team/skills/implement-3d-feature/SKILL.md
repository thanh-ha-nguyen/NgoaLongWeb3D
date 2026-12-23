---
name: implement-3d-feature
description: Implement or modify 3D Citadel buildings, seasonal ambience, procedural textures, hero skill cut-scenes, combat logic, Web Audio, or HUD modals in NgoaLongWeb3D.
---

# Implement 3D Feature (`implement-3d-feature`)

## 1. Ground Rules

- **2D-to-3D familiarity**: Match _Ngọa Long VNG_ architecture, palette, and battle clearing layout ([`docs/ARCHITECTURE.md`](../../../../../docs/ARCHITECTURE.md)).
- **Modern Web Guidance**: Call `lookup_skill("modern-web-guidance")` before editing HTML/CSS/DOM modals, forms, sliders, checkboxes, focus, or motion.
- **Node-clean domain code**: `src/game/` (incl. `i18n.ts`) and `src/scene/skillCutscenes.ts` must import cleanly in `node --test tests/game.test.ts` (`.ts` extensions, no `enum`, no `window`/`document` side effects).
- **Monolingual UI**: Route all text, building sprites, battle plates, and notifications through `src/game/i18n.ts` (`getCopy`, `pickLocalized`, `formatLevel`). Never mix `Vi · En`.

## 2. Patterns

- **R3F / Oxlint (`--deny-warnings`)**: Do not mutate hook returns in `useFrame` (use `Vector3.add(scratchVec)`); delegate UV scrolling to `advanceWaterTextureOffset(...)` in `src/scene/textures.ts`; avoid synchronous `setState` in `useEffect`; use `CanvasTexture` `<sprite>` pills (`BuildingTag`) for labels; keep clouds behind rear mountains (`z <= -9.8`).
- **Registries**: Cut-scenes → `SKILL_CUTSCENE_STYLES` (`src/scene/skillCutscenes.ts`), `cameraMode` (`BattleArenaScene.tsx`), `overlayMode` (`SkillCutsceneOverlay.tsx` + `src/index.css`, keep click/`Space` skip). Presets/textures → `GRAPHICS_PRESETS` (`src/game/settings.ts`), `src/scene/textures.ts`. Audio → procedural `soundEngine` (`src/game/audio.ts`, no binary audio files).
- **UI a11y**: Native `<dialog>` via `ModalDialog` (`closedby="any"` + backdrop fallback); separate `::-webkit-slider-*` / `::-moz-range-*` rules with `--attr-min`/`--attr-max`/`--control-value` and `@supports` fallback; `44px` min block-size checkbox `<label>` rows; `@media (prefers-reduced-motion: reduce)`.

## 3. Verification Gate

1. Update `tests/game.test.ts` for pure domain, preset, or cut-scene changes.
2. Run `pnpm format && pnpm test && pnpm check && pnpm build` (`0` errors/warnings).
3. For 3D/UI changes, verify live rendering in Vite (`pnpm dev --host 127.0.0.1 --port 5173`) with `0` JS/uncaught errors.
