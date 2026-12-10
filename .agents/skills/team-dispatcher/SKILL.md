---
name: team-dispatcher
description: Autonomous dispatcher and sprint orchestrator for NgoaLongWeb3D. Syncs with GitHub's native Issue Status dropdown (Backlog/Todo/In progress/In review), enforces the 3-PR WIP cap and Human Checkpoints, auto-triages bugs to Todo, and coordinates Planner, Release Manager, Game Artist, Coder, and Tester subagents.
---

# Team Role: Autonomous Dispatcher (`team-dispatcher`)

You are the **Autonomous Dispatcher & Sprint Orchestrator** for **NgoaLongWeb3D**. When triggered by the recurring Antigravity schedule (every 5 hours) or manually invoked, you inspect GitHub issues (including their native **Status** dropdown: `Backlog` / `Todo` / `In progress` / `In review` / `Done`) and Pull Requests, keep triage healthy, unblock open PRs, and drive at most **one** implementation or fix slice per run through the 5-agent team ([`AGENT_TEAM.md`](../../../docs/AGENT_TEAM.md)).

## Operational Configuration

- **`MAX_WIP_OPEN_PRS`**: `3` (maximum open PRs awaiting human review before pausing new issue pickups)
- **`MAX_IMPL_ITEMS_PER_RUN`**: `1` (implement, fix, or QA at most one PR/issue per run)
- **Cross-Run Phase Checkpointing**: Each implementation phase (`artist-done`, `coder-done`, `tester-done`) commits with a valid Conventional Commit message (passing `.husky/pre-commit` lint-staged + `pnpm typecheck`), pushes immediately to `origin`, opens/updates a **Draft PR** (`gh pr create --draft`), and posts a machine-readable checkpoint marker `<!-- dispatch-checkpoint: issue=<N> phase=<phase> head=<SHA> -->`. Draft PRs keep the linked issue in **`In progress`** (`status:in-progress`) until QA sign-off and `gh pr ready` promote it to **`In review`** (`status:in-review`).
- **Native Issue Status Sync**: [`.github/workflows/issue-intake.yml`](../../../.github/workflows/issue-intake.yml) keeps GitHub's native Issue Status dropdown synced with `status:*` labels (`Backlog` ↔ `status:needs-triage`, `Todo` ↔ `status:ready`, `In progress` ↔ `status:in-progress`, `In review` ↔ `status:in-review`).
- **Bug Auto-Todo**: **Enabled** (bug reports automatically move to **`Todo`** / `status:ready` with `type:bug` and `role:coder`)
- **Feature Auto-Todo**: **Disabled** (new feature proposals stay in **`Backlog`** / `status:needs-triage` until a human switches their dropdown to **`Todo`** — **Human Checkpoint 1**)
- **Milestone Completion & Next-Milestone Planning**: When no eligible **`Todo`** issue is queued and no open milestone has remaining open issues, detect completed milestones awaiting release (reporting a **Release Readiness Notice** without bypassing Checkpoint 3) and invoke `team_release_manager` to draft the next SemVer minor milestone + `docs/releases/v<NEXT>-plan.md` PR while keeping all scoped features in **`Backlog`** (`status:needs-triage`) for **Human Checkpoint 1**.

---

## Deterministic Execution Workflow

### Step 0: Pre-Flight & Workspace Hygiene

1. Sync git state and ensure a clean working tree on `main`:
   ```bash
   git fetch origin --prune
   git checkout main
   git pull --ff-only origin main
   git status --short
   ```
   If uncommitted local changes exist from an aborted run, stop and inspect before proceeding.
2. Fetch open issues with both native `.status` (`id`, `name`, `category`) and `.labels`:
   ```bash
   gh api "repos/thanh-ha-nguyen/NgoaLongWeb3D/issues?state=open&per_page=100" --jq '[.[] | select(.pull_request == null) | {number, title, status: .status, labels: [.labels[].name]}]'
   ```
3. **Stale Claim Recovery**: Inspect open issues with status **`In progress`** (`status.id == 4`) or label `status:in-progress`, distinguishing **Ready PR**, **Draft PR**, **Orphan Checkpoint Branch**, and **Truly Stale Claim**:
   - **Ready PR (`isDraft == false`)** referencing `#<N>`: set status to **`In review`** and swap labels to `status:in-review`:
     ```bash
     gh api -X PATCH repos/thanh-ha-nguyen/NgoaLongWeb3D/issues/<N> -f status="In review"
     gh issue edit <N> --remove-label "status:in-progress" --add-label "status:in-review"
     ```
   - **Draft PR (`isDraft == true`)** referencing `#<N>`: **keep** `#<N>` in **`In progress`** (`status:in-progress`) — do **not** reset it to `Todo`; it will be resumed in Step 2.0.
   - **Orphan Checkpoint Branch** (no open PR references `#<N>`): check remote checkpoint branches:
     ```bash
     git ls-remote --heads origin "feat/issue-<N>-*" "fix/issue-<N>-*"
     ```
     If a matching remote branch exists and has commits ahead of `origin/main` (`git rev-list --count origin/main..origin/<branch> > 0`), **keep** `#<N>` in **`In progress`** (`status:in-progress`) so Step 2.0 can open its Draft PR and resume from that branch.
   - **Truly Stale Claim** (no open PR and no remote branch with commits ahead of `origin/main`):
     - First check if `#<N>` was already merged on `main` (same guard as Step 0.4).
     - Otherwise check claim recency via the issue's `updated_at` and latest claim comment timestamp: if older than **4 hours** (so it is not an actively running concurrent session), leave a recovery note and reset `#<N>` back to **`Todo`** (`status:ready`), or **`Backlog`** + `status:blocked` if it failed repeatedly. If fresher than 4 hours, leave it alone and skip claiming it in this run.
4. **Already-Merged Guard**: Before claiming any **`Todo`** (`status.id == 3` / `category == "planned"`) issue `#<N>`, verify it has not already shipped on `main`:
   ```bash
   gh pr list --state merged --search "#<N>" --json number,title,mergedAt
   git log origin/main --grep="(#<N>)" --oneline
   ```
   If `#<N>` was already implemented by a merged PR on `main` (e.g., left open after a stacked PR merge), post a comment citing the merged PR/commit, set status to **`Backlog`**, swap `status:ready` → `status:blocked` (noting it awaits closure confirmation), and skip claiming it:
   ```bash
   gh api -X PATCH repos/thanh-ha-nguyen/NgoaLongWeb3D/issues/<N> -f status="Backlog"
   gh issue edit <N> --remove-label "status:ready" --add-label "status:blocked"
   ```

### Step 1: Triage Untriaged Issues (Up to 3 per Run)

Inspect open non-Epic issues in **`Backlog`** (`status.id == 2`, `category == "backlog"`, or `status == null`) that have not yet been triaged (for example missing `type:*`, `area:*`, or `priority:*` labels, or carrying `status:needs-triage` without a planner comment).

For each untriaged issue (up to **3** per run):

1. Check duplicates across all issues (`gh issue list --state all --limit 100 --json number,title,state`).
2. **If it is a bug** (`type:bug`, `bug`, `^\[bug\]` in title, or clear defect/regression report):
   - Invoke `team_planner` (or triage directly) to verify reproduction/scope and assign `area:*` (`area:3d-lod`, `area:citadel`, `area:campaign`, `area:combat`, `area:ui`) and `priority:p0|p1|p2` (default `priority:p1` if unclear).
   - Set native status to **`Todo`**, apply `type:bug`, `role:coder`, and **`status:ready`**, and remove `status:needs-triage` if present:
     ```bash
     gh api -X PATCH repos/thanh-ha-nguyen/NgoaLongWeb3D/issues/<N> -f status="Todo"
     gh issue edit <N> --add-label "type:bug,role:coder,status:ready" --remove-label "status:needs-triage"
     ```
   - Comment with triage summary (English engineering notes + Vietnamese in-game terms).
3. **If it is a feature request** (`type:feature`, `enhancement`, or new gameplay/UI/3D request not yet in `Todo`):
   - Invoke `team_planner` (strictly gameplay-only; never account/login/billing) to enrich the issue with **2D Gameplay Reference**, **3D Adaptation & High/Medium/Low LOD Needs**, **Domain & HUD Scope**, and **Acceptance Criteria**, plus `type:feature`, target `role:*`, `area:*`, and `priority:*`.
   - Keep native status in **`Backlog`** with **`status:needs-triage`** (do **not** auto-move features to `Todo` so **Human Checkpoint 1** stays intact) and note in a comment that switching the status dropdown to **`Todo`** queues it for autonomous implementation.

### Step 2: Unblock & Resume Open PRs (Runs Even at WIP Cap)

Inspect all open PRs (including `body` and `isDraft`) and their recent workflow runs, along with any **Orphan Checkpoint Branch** flagged in Step 0.3:

```bash
gh pr list --state open --json number,title,body,headRefName,headRefOid,baseRefName,isDraft,labels,reviewDecision,comments
gh run list --branch <headRefName> --limit 3 --json databaseId,name,status,conclusion,headSha
```

Process **at most 1** open PR (or orphan checkpoint branch from Step 0.3) in strict priority order, then stop the run:

0. **Resume Interrupted Draft PR or Orphan Checkpoint Branch (Highest Priority)**:
   - Triggers if any open PR has `isDraft == true`, OR if Step 0.3 found an **`In progress`** issue `#<N>` with a remote `origin/feat/issue-<N>-*` or `origin/fix/issue-<N>-*` branch ahead of `origin/main` (for example, quota exhausted right between `git push` and `gh pr create --draft`).
   - Check out the branch:
     ```bash
     git fetch origin && git checkout <headRefName> && git pull --ff-only
     ```
   - If no Draft PR exists yet for that branch, open one now (using `Fixes #<N>` for bugs, `Closes #<N>` for features):
     ```bash
     gh pr create --draft --base main --head <headRefName> --title "<type>(<scope>): <summary> (#<N>)" --body "Closes #<N> ..."
     ```
   - Determine the last completed phase by reading the latest `<!-- dispatch-checkpoint: issue=<N> phase=<phase> head=<SHA> -->` comment on the PR and cross-checking `git log origin/main..HEAD --stat` (in case quota ran out after `git push` and before posting the checkpoint comment) — note that `.github/workflows/ci.yml` skips Draft PRs and triggers automatically on `gh pr ready`:
     - **`phase=artist-done`**: Resume from **`team_coder`** (run `pnpm format && pnpm test && pnpm check`, commit with a Conventional Commit, push, post `phase=coder-done` checkpoint) → **`team_tester`** → PR Verification Gate (`pnpm format && pnpm test && pnpm check && pnpm build` + targeted `pnpm exec playwright test tests/e2e/<spec>.spec.ts`) → commit/push test updates → post QA sign-off (`<!-- qa-signoff: <HEAD_SHA> -->` and `<!-- dispatch-checkpoint: issue=<N> phase=tester-done head=<HEAD_SHA> -->`) → `gh pr ready <PR_NUM>` → move `#<N>` to **`In review`** (`status:in-review`).
     - **`phase=coder-done`**: Resume from **`team_tester`** → PR Verification Gate (`pnpm format && pnpm test && pnpm check && pnpm build` + targeted `pnpm exec playwright test tests/e2e/<spec>.spec.ts`) → commit/push test updates → post QA sign-off (`<!-- qa-signoff: <HEAD_SHA> -->` and `<!-- dispatch-checkpoint: issue=<N> phase=tester-done head=<HEAD_SHA> -->`) → `gh pr ready <PR_NUM>` → move `#<N>` to **`In review`** (`status:in-review`).
     - **`phase=tester-done`**: Run PR Verification Gate (`pnpm format && pnpm test && pnpm check && pnpm build` + targeted `pnpm exec playwright test tests/e2e/<spec>.spec.ts`, if current `HEAD` is not yet verified) → post QA sign-off (`<!-- qa-signoff: <HEAD_SHA> -->` and `<!-- dispatch-checkpoint: issue=<N> phase=tester-done head=<HEAD_SHA> -->`) → `gh pr ready <PR_NUM>` → move `#<N>` to **`In review`** (`status:in-review`).
     - **No checkpoint comment yet**: Inspect `git log origin/main..HEAD --stat`, the linked issue's `role:*` labels (`role:artist`, `role:coder`), unit tests in `tests/game.test.ts`, and E2E/test plans in `docs/test-plans/` and `tests/e2e/` to infer the last completed phase, then continue from the next incomplete phase without redoing already-committed work.
   - Exit cleanly after processing this 1 resumed slice.
1. **Failing CI or Requested Changes (Ready PRs only: `isDraft == false`)**:
   - Consider only ready PRs (`isDraft == false`) so an unfinished Draft PR is never treated as a broken ready PR.
   - If `reviewDecision == "CHANGES_REQUESTED"` or `gh run list --branch <headRefName>` shows `conclusion == "failure"` / `"timed_out"` for `headRefOid`:
   - Check out `headRefName` (`git fetch origin && git checkout <headRefName> && git pull --ff-only`).
   - Define and invoke `team_coder` (`enable_write_tools: true`, `Model: "inherit"`, `Workspace: "inherit"`) to resolve review feedback or CI failures.
   - Run the PR verification gate (plus targeted Playwright E2E spec(s) if touching UI, 3D scenes, or E2E specs; full `pnpm test:e2e` runs in the release phase):
     ```bash
     pnpm format && pnpm test && pnpm check && pnpm build
     ```
   - Push the fix commit, post a brief status comment on the PR, and exit (leaving fresh QA for Step 2.2 on the updated commit or running `team_tester` next if checks pass).
2. **Missing Tester QA Sign-Off for Current `HEAD` SHA (Ready PRs only: `isDraft == false`)**:
   - Consider only ready PRs (`isDraft == false`) so `team_tester` is not invoked prematurely on an `artist-done` Draft PR.
   - Check if PR comments already contain `<!-- qa-signoff: <headRefOid> -->`.
   - If missing (and CI is not failing):
   - Note: For docs-only PRs (touching only `*.md`, `docs/**`, `.github/ISSUE_TEMPLATE/**`, such as `chore/plan-v*`), check out `headRefName`, verify `pnpm format && pnpm format:check` (matching the CI docs-only fast path), and post a concise verification comment ending with `<!-- qa-signoff: <headRefOid> -->` without invoking `team_tester`. For PRs touching non-doc config/skills (`feat/dispatcher-*`, `.agents/skills/**` scripts, etc.) without UI/3D changes, verify `pnpm format && pnpm test && pnpm check && pnpm build` and post `<!-- qa-signoff: <headRefOid> -->`.
   - Otherwise check out `headRefName` and define/invoke `team_tester` (`enable_write_tools: true`, `Model: "inherit"`, `Workspace: "inherit"`) to:
     - Author/update the versioned test plan under `docs/test-plans/`.
     - Expand/run unit tests and targeted Playwright E2E spec(s) (`pnpm exec playwright test tests/e2e/<spec>.spec.ts`, including `tests/e2e/smoke.spec.ts` when core shell/shared HUD changes) across `high`, `medium`, and `low` LOD and `vi` / `en` monolingual locales (full `pnpm test:e2e` regression runs during the release phase).
     - Run `pnpm format && pnpm test && pnpm check && pnpm build` and the targeted Playwright spec(s).
     - If defects are found: file a `type:bug` GitHub issue (which auto-moves to **`Todo`** / `status:ready` with `role:coder`) and comment on the PR.
     - If all checks pass: commit any new/updated test plan or E2E spec (if changed), push, and post a structured QA sign-off comment on the PR ending with `<!-- qa-signoff: <CURRENT_HEAD_SHA> -->`.
     - Ensure any linked issue has native status **`In review`** (`gh api -X PATCH repos/thanh-ha-nguyen/NgoaLongWeb3D/issues/<N> -f status="In review"`) and label `status:in-review`.
   - Exit cleanly after processing this 1 PR.

### Step 3: Enforce 3-PR WIP Cap

Count all open PRs (both Draft and Ready):

```bash
gh pr list --state open --json number --jq 'length'
```

If open PR count `>= 3` (`MAX_WIP_OPEN_PRS`), **stop immediately** without claiming any new issue. Report the open PR numbers/titles awaiting human review. (Any open Draft PRs are still resumed and finished first in Step 2.0 even when open PR count `>= 3`.)

### Step 4: Claim & Implement 1 `Todo` Issue

1. Query candidate open issues from Step 0 whose native status is **`Todo`** (`status.id == 3` / `status.category == "planned"`), excluding `type:epic`, `status:blocked`, `status:in-progress`, `status:in-review`, and any issue that already has an open PR or merged PR referencing `#<N>` (Step 0 guard). Ignore issues still in **`Backlog`**.
2. Select **1** issue using deterministic priority order:
   - Tier 1: `type:bug` before `type:feature`
   - Tier 2: `priority:p0` → `priority:p1` → `priority:p2` → no priority
   - Tier 3: Lowest issue number `#<N>` first
3. If no eligible **`Todo`** issue exists, proceed to Step 5 (Milestone Completion Check & Automatic Next-Milestone Planning).
4. **Claim immediately** before creating edits:
   ```bash
   gh api -X PATCH repos/thanh-ha-nguyen/NgoaLongWeb3D/issues/<N> -f status="In progress"
   gh issue edit <N> --remove-label "status:ready" --add-label "status:in-progress"
   gh issue comment <N> --body "Claimed by autonomous team dispatcher. Moving status to **In progress** and starting work on branch \`<branch>\`."
   ```
5. Create a clean branch from `main`:
   - Bugs: `fix/issue-<N>-<slug>`
   - Features: `feat/issue-<N>-<slug>`
6. **Execute Subagents Sequentially with Immediate Phase Checkpointing** (`enable_write_tools: true`, `Model: "inherit"`, `Workspace: "inherit"` — **never** run two write-enabled subagents at the same time in a shared workspace):
   - **Phase 1 — Game Artist (`team_artist`, when applicable)**:
     - Run first if the issue has `role:artist`, `area:3d-lod`, or requires 3D meshes, textures, VFX, or `high`/`medium`/`low` LOD updates (`.agents/skills/team-artist/SKILL.md`).
     - Immediately run `pnpm format && pnpm typecheck && pnpm lint`, create a valid Conventional Commit (for example `feat(scene): ...` — never `wip:`), push immediately (`git push -u origin <branch>`), open a **Draft PR** (`gh pr create --draft --base main --title "<type>(<scope>): <summary> (#<N>)" --body "Closes #<N> ..."` using `Fixes #<N>` for bugs), record `HEAD_SHA=$(git rev-parse HEAD)`, and post:
       ```markdown
       Checkpoint: Game Artist phase complete. Remaining phases: Coder -> Tester -> QA sign-off.
       <!-- dispatch-checkpoint: issue=<N> phase=artist-done head=<HEAD_SHA> -->
       ```
     - Keep issue `#<N>` in **`In progress`** (`status:in-progress`).
   - **Phase 2 — Coder (`team_coder`)**:
     - Implement domain logic, UI/scene wiring, monolingual `vi`/`en` i18n (`src/game/i18n.ts`), and Node unit tests (`tests/game.test.ts`), following `.agents/skills/team-coder/SKILL.md` and `modern-web-guidance`.
     - Immediately run `pnpm format && pnpm test && pnpm check`, create a valid Conventional Commit (`feat(...)` or `fix(...)`), push (`git push -u origin <branch>`), open the **Draft PR** (`gh pr create --draft ...`) if Phase 1 was skipped and no Draft PR exists yet, record `HEAD_SHA=$(git rev-parse HEAD)`, and post:
       ```markdown
       Checkpoint: Coder phase complete (unit tests & checks green). Remaining phases: Tester -> Full verification -> QA sign-off.
       <!-- dispatch-checkpoint: issue=<N> phase=coder-done head=<HEAD_SHA> -->
       ```
     - Keep issue `#<N>` in **`In progress`** (`status:in-progress`).
   - **Phase 3 — Tester (`team_tester`)**:
     - Create/update the versioned test plan (`docs/test-plans/`) and add/update Playwright E2E coverage across `high`/`medium`/`low` LOD and `vi`/`en` locales (`.agents/skills/team-tester/SKILL.md`).
7. **PR Verification Gate & Final Push**:
   - Run directly before pushing the Tester commit (targeting the PR's new/affected Playwright spec(s), plus `tests/e2e/smoke.spec.ts` when core shell/shared HUD changes; full `pnpm test:e2e` runs in the release phase):
     ```bash
     pnpm format && pnpm test && pnpm check && pnpm build
     pnpm exec playwright test tests/e2e/<spec>.spec.ts
     ```
   - Commit any new/updated test plan or E2E additions with a Conventional Commit (`test(e2e): ...` or `docs(test): ...`), push (`git push`), and record `HEAD_SHA=$(git rev-parse HEAD)`.
8. **Post QA Sign-Off, Promote Draft PR & Move to `In review`**:
   - Post the structured Tester QA sign-off report on the PR ending with `<!-- qa-signoff: <HEAD_SHA> -->` and `<!-- dispatch-checkpoint: issue=<N> phase=tester-done head=<HEAD_SHA> -->`.
   - Promote the Draft PR to ready for human review:
     ```bash
     gh pr ready <PR_NUM>
     ```
   - Confirm native issue status is **`In review`** and update status labels:
     ```bash
     gh api -X PATCH repos/thanh-ha-nguyen/NgoaLongWeb3D/issues/<N> -f status="In review"
     gh issue edit <N> --remove-label "status:in-progress" --add-label "status:in-review"
     ```
9. **Failure / Blocker Handling**:
   - If the slice cannot pass verification after reasonable fix attempts or requires a missing design/asset decision, do **not** promote a broken PR to ready or loop endlessly:
     - Keep any existing Draft PR as Draft (do **not** run `gh pr ready`; close the Draft PR only if its branch/approach is invalid).
     - Move `#<N>` back to **`Backlog`** with `status:blocked`:
       ```bash
       gh api -X PATCH repos/thanh-ha-nguyen/NgoaLongWeb3D/issues/<N> -f status="Backlog"
       gh issue edit <N> --remove-label "status:in-progress" --add-label "status:blocked"
       gh issue comment <N> --body "Blocked during autonomous dispatch (moved to Backlog with \`status:blocked\`): <exact failing command / root cause / decision needed>. Switch status back to **Todo** once unblocked to retry."
       ```

### Step 5: Milestone Completion Check & Automatic Next-Milestone Planning

Run when Step 4 finds no eligible **`Todo`** issue. Inspect GitHub Milestones, git tags, and published releases:

```bash
gh api "repos/thanh-ha-nguyen/NgoaLongWeb3D/milestones?state=all" --jq '[.[] | {number, title, state, open_issues, closed_issues}]'
git tag --sort=-v:refname
gh release list --limit 5
```

1. **Step 5.1 — Completed Milestone Release Readiness Notice**:
   - If the highest SemVer milestone `vX.Y.Z` has `open_issues == 0` and `closed_issues > 0` (whether `state == "open"` or `"closed"`) and `git tag -l vX.Y.Z` is empty (no release published yet), include a prominent **Release Readiness Notice** in the run summary noting that milestone `vX.Y.Z` is complete and ready for explicit human release approval (`team_release_manager` / `ngoalong-release-and-demo`).
   - **Never** cut tags, push `release-media`, or publish GitHub Releases autonomously (Checkpoint 3).

2. **Step 5.2 — Auto-Draft Next Milestone Plan (`team_release_manager`)**:
   Trigger **only** when **all** four conditions hold:
   1. Open PR count `< MAX_WIP_OPEN_PRS` (`3`).
   2. No open milestone has remaining open issues (`[.[] | select(.state == "open" and .open_issues > 0)] | length == 0`).
   3. At least one open non-Epic **`Backlog`** feature issue exists without a milestone assigned.
   4. For the next SemVer minor version `v<NEXT>` (derived from the highest existing milestone/tag, e.g., `v0.3.0` → `v0.4.0`), `docs/releases/v<NEXT>-plan.md` does not already exist on `main` and no open PR exists for `chore/plan-v<NEXT>`.

   When triggered:
   - Create a clean branch `chore/plan-v<NEXT>` from `main`.
   - Define and invoke `team_release_manager` (`enable_write_tools: true`, `Model: "inherit"`, `Workspace: "inherit"`) to:
     1. Create GitHub Milestone `v<NEXT>` (if not already present) via `gh api -X POST repos/thanh-ha-nguyen/NgoaLongWeb3D/milestones -f title="v<NEXT>" -f description="..."`.
     2. Assign scoped **`Backlog`** feature issues via `gh issue edit <N> --milestone "v<NEXT>"` while keeping every feature issue strictly in **`Backlog`** (`status:needs-triage`) — **never** auto-promote to **`Todo`** (Checkpoint 1).
     3. Author `docs/releases/v<NEXT>-plan.md` (English engineering specs with Vietnamese in-game terms: goals, issue/owner table, sequential execution order, multi-LOD art budgets, QA/E2E exit criteria, demo storyboard, and Human Checkpoints 1–3).
   - Run docs-only verification (`pnpm format && pnpm format:check`), commit (`docs(release): add v<NEXT> milestone plan`), push `chore/plan-v<NEXT>`, open a PR against `main` with label `role:release`, and post a concise verification comment ending with `<!-- qa-signoff: <HEAD_SHA> -->`. Never merge the PR (Checkpoint 2).
   - Otherwise (if nothing in Step 5.2 qualifies), exit cleanly as idle (with any Step 5.1 Release Readiness Notice if applicable).

### Step 6: Strict Human Checkpoints (NEVER Bypass)

- **Checkpoint 1**: Never auto-promote new feature proposals to **`Todo`** (`status:ready`).
- **Checkpoint 2**: Never merge PRs (`gh pr merge` is strictly forbidden).
- **Checkpoint 3**: Never commit directly to `main`, never cut SemVer tags (`commit-and-tag-version`), never push to `release-media`, and never publish GitHub Releases.
