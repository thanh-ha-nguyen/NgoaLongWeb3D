---
name: verify-pr
description: Verify NgoaLongWeb3D PRs: triage interrupted QA, Ready PRs, and phase:tester Draft PRs; author test plans and Playwright E2E specs (LOD + vi/en); bounce defects; and promote verified PRs to In review.
---

# Verify Pull Request (`verify-pr`)

```text
1. Sync & Board/PRs -> 2. Pick PR & Track -> 3. Claim & Sync -> 4. Test Plan & Specs -> 5. Verify Gate -> 6A. Sign Off (In review)
                                                                                                      \-> 6B. Bounce (phase:developer) / 7. Block
```

## Rules

- **Scope (Tiered QA)**: Verify **Full-QA** PRs (`phase:tester` or explicitly requested by `team-lead`) plus a once-per-milestone holistic visual 3D + full E2E sweep on `release/vX.Y.Z` before Human Checkpoint 2 (filing native `Bug` issues for regressions). Do **not** gate routine **Fast-Track** PRs that already pass `ci.yml` tag-based E2E.
- **Autonomous**: Announce selected PR/issue and QA plan, then execute end-to-end unless blocked.
- **Parallel safety**: 1 PR/run. Post `<!-- qa-checkpoint: issue=<N> status=in-progress head=<HEAD_SHA> -->` **before** editing; never touch Draft PRs still carrying `phase:developer`.
- **Strict `src/` boundary**: Edit only `docs/test-plans/**`, `tests/e2e/**`, and unit-test gaps in `tests/game.test.ts` — **never** `src/**`.
- **Checkpoints**: Never promote `Backlog` → `Todo`, commit to `main`, run `gh pr merge`, tag, push `release-media`, or publish releases. Discuss gaps in comments; escalate unresolved blockers (`Backlog` + `status:blocked`).

## 1. Sync & Read State

1. `git status --short --branch` and `git fetch origin --prune`.
2. Read open issues and PRs: run [`board-snapshot.sh`](../../scripts/board-snapshot.sh).
3. **Pause/blocked guard**: Skip any PR whose linked issue sits in `Backlog` or carries `status:blocked`.

## 2. Pick PR & Verification Track

Priority order:

1. **Explicit user target**.
2. **Interrupted QA / `team-lead` test bounces** (`In progress` + `phase:tester` with active `qa-checkpoint` `in-progress`, `lead-review` `changes-needed owner=tester`, or partial test commits).
3. **Ready PRs (`isDraft == false`)** missing `<!-- qa-signoff: <headRefOid> -->` (skip if CI is failing).
4. **New `In progress` + `phase:tester` Draft PRs**: Priority (`critical` > `high` > `normal` > `low` > unset) → Type (native `Bug` first) → earliest milestone → lowest `#<N>`.

Check `gh pr diff <PR_NUM> --name-only` to pick track:

- **Docs-only** (`*.md`, `docs/**`, `.github/ISSUE_TEMPLATE/**`): fast path — `pnpm format:check` + Conventional Commits, then `<!-- qa-signoff: <HEAD_SHA> -->` (+ `qa-checkpoint` `qa-done` if issue-linked). No test plan/E2E.
- **Config / workflow / agent-bundle** (`.agents/**`, `.github/workflows/**`, templates, scripts; zero `src/` UI/3D changes): fast path — `pnpm format && pnpm test && pnpm check && pnpm build`, confirm `MERGEABLE`, post `<!-- qa-signoff: <HEAD_SHA> -->`.
- **Code / gameplay / UI / 3D**: full QA track (Steps 3–6).

## 3. Claim, Sync & Conflict Check

```bash
gh pr comment <PR_NUM> --body "Claimed for QA by Tester (\`tester\`).

<!-- qa-checkpoint: issue=<N> status=in-progress head=<HEAD_SHA> -->"
git fetch origin && git switch <headRefName> && git pull --ff-only origin <headRefName>
```

Read Acceptance Criteria, PR checklist, latest `dev-checkpoint`/`qa-checkpoint`, and `git log origin/<baseRefName>..HEAD --stat`. If `origin/<baseRefName>` advanced, `git merge origin/<baseRefName>` (never rebase/force-push open PRs); re-run `pnpm install --frozen-lockfile` if dependencies changed. If conflicts occur in `src/**`, `git merge --abort` and **bounce to `developer`** (6B).

## 4. Author Test Plan & Automated Tests

1. **Test plan** (`docs/test-plans/vX.Y.Z-<feature>.md`, `QA Owner: tester`, English + Vietnamese in-game terms): cover all Acceptance Criteria, `high`/`medium`/`low` LOD (`#settings-graphics-high|medium|low`), monolingual `vi`/`en` (zero mixed `Vi · En`), and runtime hygiene (`0` console/page/network errors, healthy `<canvas>`, persisted `localStorage`).
2. **Automated tests**: Playwright specs under `tests/e2e/<spec>.spec.ts` (strict `tsconfig.node.json` + `oxlint --deny-warnings`), tagging every new `test(...)` with `{ tag: ['@<area>', ...] }` matching the issue's `area:*` labels for local targeted runs (never add hardcoded spec/path maps in CI YAML or scripts; see [`docs/ARCHITECTURE.md`](../../../../../docs/ARCHITECTURE.md#automated-tests-tests)). Under SwiftShader CI, use `timeout: 30_000` on cold `<canvas>` mount/boundingBox checks. Add missing unit tests in [`tests/game.test.ts`](../../../../../tests/game.test.ts).
3. Commit/push milestones separately (`docs(test): ...`, `test(e2e): ...`, `test(game): ...`; never `--no-verify`). Update PR `Tester / QA` checkboxes and post `<!-- qa-checkpoint: issue=<N> status=in-progress head=<HEAD_SHA> -->` if pausing.

## 5. Run Verification Gate

```bash
pnpm format && pnpm test && pnpm check && pnpm build
pnpm exec playwright test tests/e2e/<spec>.spec.ts   # include smoke.spec.ts for shell/HUD changes
git push
gh pr view <PR_NUM> --json mergeable,mergeStateStatus  # confirm MERGEABLE
```

## 6. Sign Off & Promote, OR Bounce

### 6A — Pass (Sign Off & Promote)

1. Check off `Tester / QA` items in PR body (`gh pr edit`).
2. Post QA sign-off comment (commands, E2E specs, test plan path, LOD + locale coverage, pass/fail) ending with:
   ```markdown
   <!-- qa-signoff: <HEAD_SHA> -->
   <!-- qa-checkpoint: issue=<N> status=qa-done head=<HEAD_SHA> -->
   ```
3. **Standard Draft PR (`baseRefName == "main"`, `isDraft == true`)**:
   ```bash
   gh pr ready <PR_NUM>
   .agents/plugins/game-studio-team/scripts/transition-issue.sh <N> "In review"
   ```
   - **Stacked Draft PR (`baseRefName != "main"`)**: Post sign-off; keep Draft until base PR merges.
   - **Already-Ready PR**: Confirm issue is `In review` (`status:in-review`) with no `phase:*`.

### 6B — Defect Found (Bounce, Zero Duplicate Issues)

- **Test-only defect**: Fix `tests/e2e/` directly and re-run Step 5.
- **App/code/AC defect or `src/` conflict**: Never edit `src/**` or run `gh pr ready`. Post defect report (repro steps, expected vs actual, LOD, language, logs) ending with `<!-- qa-checkpoint: issue=<N> status=changes-needed head=<HEAD_SHA> -->`.
  - Draft PR: `gh issue edit <N> --remove-label "phase:tester" --add-label "phase:developer"`.
  - Ready PR: also run `gh pr review <PR_NUM> --request-changes --body "..."`.
- **Unrelated pre-existing `main` bug**: File a native `Bug` (`gh issue create --type Bug --title "<summary>" --label "role:tester,area:<area>,priority:<level>"`); `issue-intake.yml` moves it to `Todo` with `role:developer`.

## 7. Blocker Escalation & Ownership

If blocked by Playwright infra, missing GLB, or ambiguous AC: push clean test WIP, keep PR Draft, move issue to `Backlog` + `status:blocked`, clear `phase:*`, comment details + `<!-- qa-checkpoint: issue=<N> status=blocked head=<HEAD_SHA> -->`:

```bash
.agents/plugins/game-studio-team/scripts/transition-issue.sh <N> "Backlog" none status:blocked
```

- **Owned**: `docs/test-plans/**`, `tests/e2e/**`, unit-test gaps in `tests/game.test.ts`, QA reports, unrelated native `Bug` issues.
- **Not owned**: `src/**`, `docs/ARCHITECTURE.md`, `docs/ART_LOD_SPEC.md` (`developer`), `docs/ROADMAP.md` / `docs/specs/**` (`product-owner`), `docs/releases/**` / `CHANGELOG.md` (`release-manager`), `In review` merges (`team-lead`), `AGENTS.md` / `docs/AGENT_TEAM.md` / `.agents/**`.
