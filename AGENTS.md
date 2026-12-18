---
description: Core architectural rules, coding guardrails, UI standards, git/media workflows, and skill pointers for NgoaLongWeb3D.
---

# NgoaLongWeb3D Workspace Rules

## 1. Product Identity & 2D-to-3D Familiarity

- **Reference Inspiration**: Built from the gameplay and aesthetic identity of _Ngọa Long VNG_ (`https://idngoalong.zing.vn/`).
- **2D-to-3D Visual Continuity**: New 3D buildings, palettes, seasonal ambience, terrain landmarks, and the forest battle clearing must remain immediately recognizable to players of the original 2D game (layered cobalt/ochre roofs, crimson lacquer walls, central octagonal pavilion, twin waterfalls, diagonal isometric Citadel layout, and 3×3 formation battle arena).
- **Monolingual Configurable UI**: All menus, 3D building tags, unit plates, and combat logs render strictly in one selected language (`vi` Vietnamese default, or `en` English), configurable in Settings (`SettingsModal`) via pure dictionaries in `src/game/i18n.ts`. Avoid dual-language `Vi · En` or `(English)` pairings.

## 2. Module Boundaries & Pure-Logic Constraints

- **`src/game/` (Pure Domain Logic)**: Game state reducer, combat engine, campaign/unit data, settings persistence, pure `i18n.ts` dictionaries, and procedural Web Audio synthesizer. Keep data/logic files (`data.ts`, `combatEngine.ts`, `gameState.ts`, `i18n.ts`, `settings.ts`, `types.ts`) runnable directly in Node (`node --test tests/game.test.ts`) with no unconditional `window`/`document` side effects on module import.
- **`src/scene/` (React Three Fiber / Three.js)**: 3D Citadel, procedural `CanvasTexture` generators, ambient weather/life, 3×3 squad meshes, channel VFX, and hero cut-scene camera directors. Keep `src/scene/skillCutscenes.ts` pure TypeScript so Node unit tests can import it directly.
- **`src/components/` (HUD & Native Dialogs)**: Overlay HUD, resource bar, native `<dialog>` modals, and cut-scene banners.
- **Explicit `.ts` Extensions**: Relative imports across TypeScript modules use explicit `.ts` / `.tsx` suffixes (`allowImportingTsExtensions: true`) so Node 22 native TypeScript test execution and Vite/tsc agree cleanly.

## 3. TypeScript 7, React 19, R3F & Oxlint Guardrails

- **TypeScript Strictness (`tsconfig.app.json`)**: `erasableSyntaxOnly: true` (do **not** use TypeScript `enum` or parameter properties; use union types and `as const` objects), `verbatimModuleSyntax: true` (`import type` required for types), `noUnusedLocals: true`, `noUnusedParameters: true`.
- **Oxlint (`oxlint --deny-warnings`)**: Zero warnings allowed.
  - **`react(immutability)`**: Never mutate values returned from hooks (e.g., do not write `camera.position.x += ...`; use `camera.position.add(vec)` or frame state) and never mutate memoized/local texture objects inside `useFrame` directly (delegate UV updates to helpers like `advanceWaterTextureOffset` in `src/scene/textures.ts`).
  - **`react/set-state-in-effect`**: Never call `setState` synchronously inside `useEffect` bodies; trigger state updates from event handlers or async callbacks (`window.setTimeout`).
- **World-Space Labels (`StrictMode`)**: Prefer HiDPI Three.js `CanvasTexture` `<sprite>` pills (as in `BuildingTag` inside `src/scene/CitadelBuildings.tsx`) over Drei `<Html>` for persistent Citadel building labels so initial render stays reliable under React 19 `<StrictMode>`.
- **Cloud Layering**: Keep drifting `CitadelAmbience` clouds behind the mountain backdrop (`z <= -9.8`) so they never pass between the camera and foreground buildings like `Chợ & Kho Lương`.

## 4. UI & Modern Web Guidance Standards

Follow **Modern Web Guidance** (`lookup_skill("modern-web-guidance")`) for HTML/CSS/DOM controls:

- **Modals**: Use native `<dialog>` via `ModalDialog` (`closedby="any"` plus pointer backdrop fallback).
- **Range Sliders (`.ng-range`)**: Keep `::-webkit-slider-*` and `::-moz-range-*` selectors in separate CSS rules (never group them in one selector block), sync `--attr-min`, `--attr-max`, and `--control-value` from React state, and keep `@supports not (opacity: progress(1, 0, 100))` fallback intact.
- **Checkboxes (`.ng-checkbox-row`)**: Native `<input type="checkbox">` inside `<label>` wrappers with `min-block-size: 44px` hit targets and clear `:focus-visible` outlines.
- **Motion Sensitivity**: Respect `@media (prefers-reduced-motion: reduce)` for CSS HUD/cut-scene animations.

## 5. Git, Media Hosting & Verification Gate

- **Git SHA-256 Object Format**: This repository uses `--object-format=sha256` (`.github/workflows/ci.yml` sets `GIT_DEFAULT_HASH: sha256`). Any temporary or orphan `git init` for this repo **must** pass `--object-format=sha256`.
- **Clean `main` History**: Never commit temporary scratch scripts, captured frames, `.mp4` videos, `.gif` files, or release `.png` screenshots to `main`. Store published release screenshot media (`<= 3` curated screenshots per release) on the isolated `release-media` orphan branch under `vX.Y.Z/` (see `.agents/skills/ngoalong-release-and-demo/SKILL.md`).
- **Branch Sync & PR Mergeability**: Run `git fetch origin` before starting work in a branch/worktree and before opening a PR so changes stay synced with the latest `origin/main`. When resolving conflicts on an open PR, merge `origin/main` (avoid rebasing/force-pushing), audit auto-merged files for semantic drift from upstream deletions or renames, re-run `pnpm install --frozen-lockfile` if `package.json`/lockfile changed plus the Quality Gate, and confirm `gh pr view <N> --json mergeable,mergeStateStatus` reports `MERGEABLE`.
- **Commits & SemVer**: Follow Conventional Commits (`commitlint` enforced via Husky `.husky/commit-msg` and PR CI). While under `0.x.y`, use `pnpm exec commit-and-tag-version --release-as X.Y.Z` for intentional minor bumps.
- **Mandatory Quality Gate**:
  - **PR / Feature Gate**: Run and pass `pnpm format && pnpm test && pnpm check && pnpm build`, plus targeted Playwright E2E for the PR's new/affected spec(s) (e.g. `pnpm exec playwright test tests/e2e/<spec>.spec.ts`) when modifying UI or 3D scenes; docs-only PRs (`*.md`, `docs/**`, `.github/ISSUE_TEMPLATE/**`) only require `pnpm format:check` + Conventional Commits. Verify `0` runtime/uncaught errors in a live browser when changing UI or 3D scenes.
  - **Release Gate**: Run and pass the full suite `pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e` locally and via `.github/workflows/e2e-release.yml` (`release/**` branches, `v*` tags, or `workflow_dispatch`) before tagging or publishing.

## 6. Workspace Skills & Engineering Team

Activate the project skills under `.agents/skills/` when relevant (see [Agent Team Charter](./docs/AGENT_TEAM.md) for orchestration rules and GitHub label conventions):

- **[`ngoalong-3d-feature`](./.agents/skills/ngoalong-3d-feature/SKILL.md)**: Implementing/modifying 3D scenes, combat/economy logic, Web Audio, or HUD controls.
- **[`ngoalong-release-and-demo`](./.agents/skills/ngoalong-release-and-demo/SKILL.md)**: Capturing up to 3 curated `1280×720` release screenshots (no video recording), running the Visual Quality Gate, pushing to `release-media`, cutting SemVer tags, and publishing GitHub Releases.
- **[`product-owner`](./.agents/skills/product-owner/SKILL.md)**: Taking requirements from users (Human Checkpoint 1 via brainstorm + `docs/ROADMAP.md`), filing approved GitHub Epic / Feature / Enhancement / Bug issues enriched with gameplay-only 2D _Ngọa Long VNG_ research, and auto-merging green `docs/<slug>` PRs (`docs/ROADMAP.md`, `docs/specs/`, README gameplay sections).
- **[`developer`](./.agents/skills/developer/SKILL.md)**: Reading the Project board, picking/resuming issues with dependency & parallelism analysis, maintaining resumable Draft PRs with frequent commits, wiring gameplay/3D LOD/i18n/tests, and handing off to Tester.
- **[`tester`](./.agents/skills/tester/SKILL.md)**: Board-driven, resumable QA: authoring test plans (`docs/test-plans/`), writing & running Playwright E2E and unit tests (`high`/`medium`/`low` LOD, `vi`/`en`), bouncing PR defects (`phase:developer`), and promoting verified Draft PRs (`gh pr ready` → `In review`).
- **[`team-lead`](./.agents/skills/team-lead/SKILL.md)**: Auditing `In review` PRs across code quality, test rigor, and PO requirement fidelity, discussing expectation gaps across agents, bouncing defects, and autonomously merging approved PRs to `main`.
- **[`release-manager`](./.agents/skills/release-manager/SKILL.md)**: Autonomous, resumable, board-driven Release Manager: planning GitHub Milestones (`docs/releases/`), auto-merging plan PRs, promoting active-milestone `Backlog` issues to `Todo`, preparing `release/vX.Y.Z` with full E2E + up to 3 curated screenshots, and finalizing releases after Human Checkpoint 2.
