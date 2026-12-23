---
trigger: glob
globs: '**/src/game/**/*.ts, **/src/scene/lod.ts, **/src/scene/skillCutscenes.ts'
description: Pure Node-22 domain module guardrails for NgoaLongWeb3D.
---

- Keep modules directly runnable by `node --test tests/game.test.ts` with zero import-time `window`/`document` side effects.
- Use explicit `.ts` relative import extensions (`allowImportingTsExtensions: true`).
- Obey `tsconfig.app.json`: `erasableSyntaxOnly: true` (no `enum`/parameter properties; use unions + `as const`), `verbatimModuleSyntax: true` (`import type`), `noUnusedLocals: true`, `noUnusedParameters: true`.
- Route all localized strings through `src/game/i18n.ts` (`vi` default or `en`). Never return dual-language `Vi · En` strings.
