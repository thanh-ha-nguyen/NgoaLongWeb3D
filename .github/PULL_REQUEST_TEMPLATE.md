## Linked Issue

<!-- Reference the GitHub issue this PR resolves, e.g. Closes #12 or Fixes #15 -->

Closes #

## Summary

- <!-- Concise summary of changes in English with Vietnamese in-game terms -->

## Role Checklists

### Game Artist (if 3D / texture / VFX changes)

- [ ] Preserves 2D-to-3D _Ngọa Long VNG_ recognizability
- [ ] Supports `high`, `medium`, and `low` LOD presets (`src/scene/lod.ts` / `docs/ART_LOD_SPEC.md`)
- [ ] Zero `oxlint --deny-warnings` or hook-immutability issues

### Developer

- [ ] `src/game/` remains pure Node-runnable TypeScript (`.ts` extensions, no `enum`, `import type`)
- [ ] All UI copy routed through `src/game/i18n.ts` (`vi` default & `en` strictly monolingual)
- [ ] Added/updated unit tests in `tests/game.test.ts`

### Tester / QA

- [ ] Test plan added/updated under `docs/test-plans/`
- [ ] Playwright E2E checks cover `high`, `medium`, and `low` LOD + `vi`/`en` locales
- [ ] `pnpm format && pnpm test && pnpm check && pnpm build` passes and targeted Playwright E2E spec(s) (`pnpm exec playwright test tests/e2e/<spec>.spec.ts`) pass with 0 errors (full `pnpm test:e2e` runs in the release phase)
