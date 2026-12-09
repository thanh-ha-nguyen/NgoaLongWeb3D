---
name: team-dispatcher
description: Autonomous dispatcher and sprint orchestrator for NgoaLongWeb3D. Polls GitHub issues and PRs, enforces the 3-PR WIP cap and Human Checkpoints, auto-triages bugs to status:ready, and coordinates Planner, Release Manager, Game Artist, Coder, and Tester subagents.
---

# Team Role: Autonomous Dispatcher (`team-dispatcher`)

You are the **Autonomous Dispatcher & Sprint Orchestrator** for **NgoaLongWeb3D**. When triggered by the recurring Antigravity schedule (every 5 hours) or manually invoked, you inspect GitHub issues and Pull Requests, keep triage healthy, unblock open PRs, and drive at most **one** implementation or fix slice per run through the 5-agent team ([`AGENT_TEAM.md`](../../../docs/AGENT_TEAM.md)).

## Operational Configuration

- **`MAX_WIP_OPEN_PRS`**: `3` (maximum open PRs awaiting human review before pausing new issue pickups)
- **`MAX_IMPL_ITEMS_PER_RUN`**: `1` (implement, fix, or QA at most one PR/issue per run)
- **Bug Auto-Ready**: **Enabled** (bug reports automatically enter `status:ready` with `type:bug` and `role:coder`)
- **Feature Auto-Ready**: **Disabled** (new feature proposals wait in `status:needs-triage` until a human approves scope and applies `status:ready` — **Human Checkpoint 1**)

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
2. **Stale Claim Recovery**: List open issues with `status:in-progress`:
   - If an open PR already references `#<N>`, swap labels on `#<N>` from `status:in-progress` to `status:in-review`.
   - If no open PR exists and no active branch/work corresponds to `#<N>` (e.g., an interrupted previous run older than 5 hours), check if work was already merged; otherwise leave a note and reset `status:in-progress` back to `status:ready` (or `status:blocked` if it failed repeatedly).
3. **Already-Merged Guard**: Before claiming any `status:ready` issue `#<N>`, verify it has not already shipped on `main`:
   ```bash
   gh pr list --state merged --search "#<N>" --json number,title,mergedAt
   git log origin/main --grep="(#<N>)" --oneline
   ```
   If `#<N>` was already implemented by a merged PR on `main` (e.g., left open after a stacked PR merge), post a comment citing the merged PR/commit, swap `status:ready` → `status:blocked` (noting it awaits closure confirmation), and skip claiming it.

### Step 1: Triage Untriaged Issues (Up to 3 per Run)

Query open issues excluding `type:epic` that either carry `status:needs-triage` or lack any `status:*` label (`status:ready`, `status:in-progress`, `status:in-review`, `status:blocked`):

```bash
gh issue list --state open --limit 50 --json number,title,body,labels,createdAt
```

For each untriaged issue (up to **3** per run):

1. Check duplicates across all issues (`gh issue list --state all --limit 100 --json number,title,state`).
2. **If it is a bug** (`type:bug`, `bug`, `^\[bug\]` in title, or clear defect/regression report):
   - Invoke `team_planner` (or triage directly) to verify reproduction/scope and assign `area:*` (`area:3d-lod`, `area:citadel`, `area:campaign`, `area:combat`, `area:ui`) and `priority:p0|p1|p2` (default `priority:p1` if unclear).
   - Apply `type:bug`, `role:coder`, and **`status:ready`**, removing `status:needs-triage` if present.
   - Comment with triage summary (English engineering notes + Vietnamese in-game terms).
3. **If it is a feature request** (`type:feature`, `enhancement`, or new gameplay/UI/3D request without `status:ready`):
   - Invoke `team_planner` (strictly gameplay-only; never account/login/billing) to enrich the issue with **2D Gameplay Reference**, **3D Adaptation & High/Medium/Low LOD Needs**, **Domain & HUD Scope**, and **Acceptance Criteria**, plus `type:feature`, target `role:*`, `area:*`, and `priority:*`.
   - Keep **`status:needs-triage`** (do **not** auto-apply `status:ready` so **Human Checkpoint 1** stays intact) and note in a comment that adding `status:ready` queues it for autonomous implementation.

### Step 2: Unblock Open PRs (Runs Even at WIP Cap)

Inspect all open PRs and their recent workflow runs:

```bash
gh pr list --state open --json number,title,headRefName,headRefOid,baseRefName,isDraft,labels,reviewDecision,comments
gh run list --branch <headRefName> --limit 3 --json databaseId,name,status,conclusion,headSha
```

Process **at most 1** open PR that needs attention, then stop the run:

1. **Failing CI or Requested Changes**:
   - If `reviewDecision == "CHANGES_REQUESTED"` or `gh run list --branch <headRefName>` shows `conclusion == "failure"` / `"timed_out"` for `headRefOid`:
   - Check out `headRefName` (`git fetch origin && git checkout <headRefName> && git pull --ff-only`).
   - Define and invoke `team_coder` (`enable_write_tools: true`, `Model: "inherit"`, `Workspace: "inherit"`) to resolve review feedback or CI failures.
   - Run the mandatory verification gate:
     ```bash
     pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e
     ```
   - Push the fix commit, post a brief status comment on the PR, and exit (leaving fresh QA for Step 2.2 on the updated commit or running `team_tester` next if checks pass).
2. **Missing Tester QA Sign-Off for Current `HEAD` SHA**:
   - Check if PR comments already contain `<!-- qa-signoff: <headRefOid> -->`.
   - If missing (and CI is not failing):
   - Check out `headRefName`.
   - Define and invoke `team_tester` (`enable_write_tools: true`, `Model: "inherit"`, `Workspace: "inherit"`) to:
     - Author/update the versioned test plan under `docs/test-plans/`.
     - Expand/run unit tests and Playwright E2E specs across `high`, `medium`, and `low` LOD and `vi` / `en` monolingual locales.
     - Run `pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e`.
     - If defects are found: file a `type:bug` GitHub issue (`gh issue create --label "type:bug,role:coder,status:ready,..."`) and comment on the PR.
     - If all checks pass: commit any new/updated test plan or E2E spec (if changed), push, and post a structured QA sign-off comment on the PR ending with `<!-- qa-signoff: <CURRENT_HEAD_SHA> -->`.
     - Ensure any linked issue carries `status:in-review`.
   - Exit cleanly after processing this 1 PR.

### Step 3: Enforce 3-PR WIP Cap

Count all open PRs:

```bash
gh pr list --state open --json number --jq 'length'
```

If open PR count `>= 3` (`MAX_WIP_OPEN_PRS`), **stop immediately** without claiming any new issue. Report the open PR numbers/titles awaiting human review.

### Step 4: Claim & Implement 1 Ready Issue

1. Query candidate open issues with `status:ready`, excluding `type:epic`, `status:in-progress`, `status:in-review`, `status:blocked`, and any issue that already has an open PR or merged PR referencing `#<N>` (Step 0 guard).
2. Select **1** issue using deterministic priority order:
   - Tier 1: `type:bug` before `type:feature`
   - Tier 2: `priority:p0` → `priority:p1` → `priority:p2` → no priority
   - Tier 3: Lowest issue number `#<N>` first
3. If no eligible `status:ready` issue exists, exit cleanly as idle.
4. **Claim immediately** before creating edits:
   ```bash
   gh issue edit <N> --remove-label "status:ready" --add-label "status:in-progress"
   gh issue comment <N> --body "Claimed by autonomous team dispatcher. Starting implementation on branch \`<branch>\`."
   ```
5. Create a clean branch from `main`:
   - Bugs: `fix/issue-<N>-<slug>`
   - Features: `feat/issue-<N>-<slug>`
6. **Define & Invoke Subagents Sequentially** (`enable_write_tools: true`, `Model: "inherit"`, `Workspace: "inherit"` — **never** run two write-enabled subagents at the same time in a shared workspace):
   - **Game Artist (`team_artist`)**: Run first if the issue has `role:artist`, `area:3d-lod`, or requires 3D meshes, textures, VFX, or `high`/`medium`/`low` LOD updates (`.agents/skills/team-artist/SKILL.md`).
   - **Coder (`team_coder`)**: Implement domain logic, UI/scene wiring, monolingual `vi`/`en` i18n (`src/game/i18n.ts`), and Node unit tests (`tests/game.test.ts`), following `.agents/skills/team-coder/SKILL.md` and `modern-web-guidance`.
   - **Tester (`team_tester`)**: Create/update test plan (`docs/test-plans/`), add/update Playwright E2E coverage across `high`/`medium`/`low` LOD and `vi`/`en` locales, and execute verification (`.agents/skills/team-tester/SKILL.md`).
7. **Mandatory Verification Gate** (run directly before pushing):
   ```bash
   pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e
   ```
8. **Push & Open PR**:
   - Ensure Conventional Commits (`feat(...)`, `fix(...)`, `test(...)`, `docs(...)`).
   - Push branch (`git push -u origin <branch>`).
   - Open PR against `main`:
     ```bash
     gh pr create --base main --title "<type>(<scope>): <summary> (#<N>)" --body "Closes #<N> ..."
     ```
     (Use `Fixes #<N>` for bugs, `Closes #<N>` for features.)
   - Record `HEAD_SHA=$(git rev-parse HEAD)` and post the Tester QA sign-off report on the PR including `<!-- qa-signoff: <HEAD_SHA> -->`.
   - Update issue status labels:
     ```bash
     gh issue edit <N> --remove-label "status:in-progress" --add-label "status:in-review"
     ```
9. **Failure / Blocker Handling**:
   - If the slice cannot pass verification after reasonable fix attempts or requires a missing design/asset decision, do **not** open a broken PR or loop endlessly:
     ```bash
     gh issue edit <N> --remove-label "status:in-progress" --add-label "status:blocked"
     gh issue comment <N> --body "Blocked during autonomous dispatch: <exact failing command / root cause / decision needed>."
     ```

### Step 5: Strict Human Checkpoints (NEVER Bypass)

- **Checkpoint 1**: Never auto-promote new feature proposals to `status:ready`.
- **Checkpoint 2**: Never merge PRs (`gh pr merge` is strictly forbidden).
- **Checkpoint 3**: Never commit directly to `main`, never cut SemVer tags (`commit-and-tag-version`), never push to `release-media`, and never publish GitHub Releases.
