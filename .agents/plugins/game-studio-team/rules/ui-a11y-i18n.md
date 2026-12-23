---
trigger: glob
globs: '**/src/components/**/*.tsx, **/src/index.css'
description: Monolingual i18n, accessibility, and Modern Web Guidance rules for HUD components and CSS.
---

- Call `lookup_skill("modern-web-guidance")` before authoring or modifying HTML/CSS/DOM controls.
- Render strictly in one language (`vi` default or `en`) via `src/game/i18n.ts` (`getCopy`, `pickLocalized`, `formatLevel`). No `Vi · En` or `(English)` pairings.
- Wrap modals in native `<dialog>` via `ModalDialog` (`closedby="any"` + backdrop fallback).
- `.ng-range`: keep `::-webkit-slider-*` and `::-moz-range-*` rules separate, sync `--attr-min`/`--attr-max`/`--control-value` from React, and retain the `@supports not (opacity: progress(1, 0, 100))` fallback.
- `.ng-checkbox-row`: native checkbox inside `<label>`, `min-block-size: 44px`, clear `:focus-visible`.
- Respect `@media (prefers-reduced-motion: reduce)`.
