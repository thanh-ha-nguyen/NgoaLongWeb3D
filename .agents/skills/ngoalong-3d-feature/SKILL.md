---
name: ngoalong-3d-feature
description: Use when adding or modifying 3D Citadel buildings, seasonal ambience, procedural textures, hero skill cut-scenes, combat logic, Web Audio, or HUD modals in NgoaLongWeb3D.
---

# NgoaLongWeb3D Feature & 3D Implementation Runbook

Use this workflow when implementing gameplay systems, 3D visuals, audio, or HUD updates in NgoaLongWeb3D.

## 1. Ground Rules Before Editing

1. **Preserve 2D-to-3D Recognizability**: Match the architecture, color palette, and battle clearing layout of _Ngọa Long VNG_ (`https://idngoalong.zing.vn/`) as documented in [`docs/ARCHITECTURE.md`](../../../docs/ARCHITECTURE.md).
2. **Consult Modern Web Guidance First**: For any HTML/CSS/DOM modal, form control, range slider, checkbox, focus, or motion styling task, call `lookup_skill("modern-web-guidance")` before authoring CSS/JSX.
3. **Keep Domain Code Node-Clean**: Modules under `src/game/` (including `src/game/i18n.ts`) and `src/scene/skillCutscenes.ts` must stay importable directly by `node --test tests/game.test.ts` (explicit `.ts` extensions, no `enum`, no `window`/`document` side effects at import time).
4. **Monolingual UI Localization**: Route all UI copy, 3D building sprites, battle plates, and notifications through `src/game/i18n.ts` (`getCopy`, `pickLocalized`, `formatLevel`) using the persisted `Language` setting (`vi` default, or `en`). Never render dual-language `Vi · En` or `(English)` text.

## 2. Implementation Patterns

- **3D Scene & Immutability (`oxlint --deny-warnings`)**:
  - Never mutate hook values directly inside `useFrame` (use `Vector3.add(scratchVec)` instead of `camera.position.x += ...`).
  - Delegate shared UV scrolling (waterfalls/moats) to `advanceWaterTextureOffset(...)` in `src/scene/textures.ts`.
  - Do not call React `setState` synchronously inside `useEffect` bodies (`react/set-state-in-effect`).
  - Use Three.js `CanvasTexture` `<sprite>` pills (`BuildingTag`) for persistent Citadel labels; keep drifting sky clouds behind the rear mountains (`z <= -9.8`).
- **Extensible Registries**:
  - **Skill Cut-scenes**: Add entries to `SKILL_CUTSCENE_STYLES` in `src/scene/skillCutscenes.ts`, then handle the matching `cameraMode` in `src/scene/BattleArenaScene.tsx` and `overlayMode` in `src/components/SkillCutsceneOverlay.tsx` + `src/index.css`. Keep click/`Space` interrupt intact.
  - **Graphics Presets & Textures**: Extend `GRAPHICS_PRESETS` in `src/game/settings.ts` and procedural texture builders in `src/scene/textures.ts`.
  - **Web Audio**: Add procedural SFX/ambience methods on `soundEngine` (`src/game/audio.ts`) without adding binary audio asset files.
- **UI Accessibility**:
  - Wrap dialogs in `ModalDialog` (native `<dialog>` with `closedby="any"` + pointer backdrop fallback).
  - Keep `::-webkit-slider-*` and `::-moz-range-*` CSS blocks separate, maintain `--attr-min`/`--attr-max`/`--control-value` inline vars with `@supports` fallback, and use `44px` minimum block-size for checkbox `<label>` rows plus `@media (prefers-reduced-motion: reduce)`.

## 3. Verification Gate (Mandatory)

1. Add or update unit tests in `tests/game.test.ts` for any pure domain, preset, or cut-scene logic change.
2. Run formatting, unit tests, static checks, and production build:
   ```bash
   pnpm format && pnpm test && pnpm check && pnpm build
   ```
   All 4 stages must pass with 0 errors and 0 warnings (`oxlint --deny-warnings`).
3. For any 3D scene or UI change, start/reuse Vite (`pnpm dev --host 127.0.0.1 --port 5173`) and verify live rendering and interactions in the browser (`0` JS/uncaught page errors).
