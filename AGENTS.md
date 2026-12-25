---
description: Core product identity, git/media workflows, and game-studio-team plugin pointers for NgoaLongWeb3D. Path-specific coding rules live in .agents/plugins/game-studio-team/rules/.
---

# NgoaLongWeb3D Workspace Rules

## 1. Product Identity

- Inspired by _Ngọa Long VNG_ (`https://idngoalong.zing.vn/`). Keep 3D Citadel buildings, palettes, landmarks, seasonal ambience, and the 3×3 forest battle clearing recognizable from the 2D game.
- **Monolingual UI**: Strictly `vi` (default) or `en` via `src/game/i18n.ts`. No `Vi · En` or `(English)` pairings.

## 2. Scoped Rules (`.agents/plugins/game-studio-team/rules/`)

- [`game-domain.md`](./.agents/plugins/game-studio-team/rules/game-domain.md) — Node-22 purity, TS7 strictness, and `i18n.ts` rules (`src/game/**`, `lod.ts`, `skillCutscenes.ts`).
- [`r3f-scene.md`](./.agents/plugins/game-studio-team/rules/r3f-scene.md) — Oxlint immutability, `LOD_PROFILES`, `<sprite>` labels, cloud bounds (`src/scene/**`).
- [`ui-a11y-i18n.md`](./.agents/plugins/game-studio-team/rules/ui-a11y-i18n.md) — `modern-web-guidance`, `ModalDialog`, `.ng-range`, `.ng-checkbox-row`, reduced motion (`src/components/**`, `src/index.css`).

## 3. Git, Media & Verification Gate

- **SHA-256 Git**: Always pass `--object-format=sha256` to any temp/orphan `git init`.
- **Clean `main`**: No scratch scripts, `.mp4`, `.gif`, or release `.png`s on `main`. Host ≤ 3 curated release PNGs on `release-media` under `vX.Y.Z/` ([`publish-release`](./.agents/plugins/game-studio-team/skills/publish-release/SKILL.md)).
- **Branch sync**: `git fetch origin` before starting/PRing. Merge `origin/main` to resolve conflicts (no rebase/force-push on open PRs), audit auto-merges, re-run `pnpm install --frozen-lockfile` if deps changed, verify `MERGEABLE`.
- **Commits & SemVer**: Conventional Commits (`commitlint` via Husky). Under `0.x.y`, use `pnpm exec commit-and-tag-version --release-as X.Y.Z` for minor bumps.
- **PR Gate (Tiered QA)**: Strict `1 issue = 1 PR`. Run `pnpm format && pnpm test && pnpm check && pnpm build`, plus targeted Playwright E2E (`pnpm exec playwright test tests/e2e/<spec>.spec.ts`) and `0` live browser errors. Routine **Fast-Track** PRs (GLB asset wiring, data/config/copy, bugfixes covered by existing E2E) promote directly to `In review` gated by `ci.yml` (`@smoke` + modified specs, `~1m`); **Full-QA** PRs (new UI/HUD flows, new gameplay mechanics, major 3D scene/camera/LOD architecture) hand off to `phase:tester`. Docs-only PRs need `pnpm format:check` + Conventional Commits.
- **Release Gate**: Full `pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e` locally and via duration-balanced `e2e-release.yml` (`e2e-timings.json` Release Asset), plus one holistic `tester` visual 3D sweep on `release/vX.Y.Z` before Human Checkpoint 2. `main` deploys to `/__dev__/`; `v*` tags deploy `prd` to `/`.

## 4. Team Plugin (`.agents/plugins/game-studio-team/`)

See [Agent Team Charter](./docs/AGENT_TEAM.md) for orchestration and label conventions. Run `pnpm validate:plugins` after editing plugin files.

- **Runbook skills**: [`implement-3d-feature`](./.agents/plugins/game-studio-team/skills/implement-3d-feature/SKILL.md) (3D/combat/audio/HUD) · [`publish-release`](./.agents/plugins/game-studio-team/skills/publish-release/SKILL.md) (≤ 3 screenshots, `release-media`, tag, release).
- **Custom agents & paired skills**:
  - [`product-owner`](./.agents/plugins/game-studio-team/agents/product-owner.md) / [`triage-requirements`](./.agents/plugins/game-studio-team/skills/triage-requirements/SKILL.md) — Checkpoint 1, approved issues, auto-merged docs PRs.
  - [`developer`](./.agents/plugins/game-studio-team/agents/developer.md) / [`deliver-issue`](./.agents/plugins/game-studio-team/skills/deliver-issue/SKILL.md) — board delivery, strict `1 issue = 1 PR` (WIP = 2), Fast-Track `In review` or Full-QA `phase:tester` handoff.
  - [`tester`](./.agents/plugins/game-studio-team/agents/tester.md) / [`verify-pr`](./.agents/plugins/game-studio-team/skills/verify-pr/SKILL.md) — Full-QA test plans & tagged E2E (LOD + `vi`/`en`), milestone holistic sweep on `release/vX.Y.Z`.
  - [`team-lead`](./.agents/plugins/game-studio-team/agents/team-lead.md) / [`audit-pr`](./.agents/plugins/game-studio-team/skills/audit-pr/SKILL.md) — 3-pillar audit, bounce, autonomous auto-merge.
  - [`release-manager`](./.agents/plugins/game-studio-team/agents/release-manager.md) / [`plan-milestone`](./.agents/plugins/game-studio-team/skills/plan-milestone/SKILL.md) — milestones, `Todo` promotion, `release/vX.Y.Z`, Checkpoint 2.
