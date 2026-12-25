---
name: deliver-issue
description: Deliver NgoaLongWeb3D GitHub issues autonomously via Project board triage, dependency analysis, atomic claims, resumable Draft PRs, PR verification gate, and phase:tester handoff.
---

# Deliver Issue (`deliver-issue`)

```text
1. Sync & Board -> 2. Pick & Dep Check -> 3. Atomic Claim -> 4. Implement & Draft PR -> 5. Verify -> 6. Hand Off (phase:tester)
                                                                                     \-> Blocked (Backlog + status:blocked)
```

## Rules

- **Autonomous**: Announce chosen issue/PR and plan, then execute with zero mid-flow checkpoints unless blocked or spec is ambiguous.
- **WIP cap (per-dev)**: Up to **2 open PRs per dev** (start Batch `N+1` while Batch `N` waits on CI or `team-lead`). The old global `open PRs >= 5` cap is removed because Fast-Track CI, GitHub auto-merge, and modular per-building files eliminate the serial queue bottleneck.
- **Batching**: For repetitive sibling Tasks (e.g., building integrations), claim **3–5 unblocked sibling Tasks** into one branch/PR (`Closes #A, Closes #B, ...`). Always copy `area:*` labels from the linked issue(s) onto the PR (`gh pr create --label ...`) so `ci.yml`'s generic tag-based E2E selector runs matching `@<area>` specs.
- **Parallel safety**: Claim on GitHub **before** editing; avoid overlapping modules/unmerged deps.
- **Checkpoints**: Never promote `Backlog` → `Todo` (Checkpoint 1), commit to `main`, run `gh pr merge`, tag, push `release-media`, or publish releases (Checkpoint 2).
- **Escalation**: Discuss gaps with `team-lead`/`product-owner`/`tester` in comments; escalate unresolved blockers (`Backlog` + `status:blocked` + options).

## 1. Sync & Read Board

1. `git status --short --branch` (check local WIP) and `git fetch origin --prune`.
2. Read state: run [`.agents/plugins/game-studio-team/scripts/board-snapshot.sh`](../../scripts/board-snapshot.sh) (open milestones, non-PR issues, open PRs).
3. **Pause/blocked guard**: Skip any Draft PR/branch whose linked issue is in `Backlog` or carries `status:blocked`.
4. **Orphan branch recovery**: Check `git ls-remote --heads origin "feat/issue-*" "fix/issue-*"`; treat un-PR'd `In progress` branches ahead of `origin/main` as resumable.
5. **Already-merged guard**: Before claiming `Todo`/stale `In progress` `#<N>`, run:
   ```bash
   gh pr list --state merged --search "#<N>" --json number,title,mergedAt
   git log origin/main --grep="(#<N>)" --oneline
   ```
   If already merged: comment with PR/commit, set `Backlog` + `status:blocked`, drop `status:ready`/`phase:*`, and skip.

## 2. Pick Work & Dependency Check

Priority order:

1. **Explicit user target** (skip only if paused/blocked unless told to unblock).
2. **`In progress` Developer work**: `phase:developer`, or active Draft PR / orphan branch not handed off to `phase:tester`. Prioritize `changes-needed` bounces (`lead-review` / `qa-checkpoint`) and native `Bug` issues.
3. **Open Ready PR fixes** (`isDraft == false`): failing/timed-out CI (`gh run list --branch <headRefName> --limit 3 --json databaseId,name,status,conclusion,headSha`), `CHANGES_REQUESTED`, `<!-- lead-review: ... status=changes-needed -->`, or unaddressed comments.
4. **New `Todo` issue/sub-issue or 3–5 sibling Task batch** (only if this dev has `< 2` open PRs, `blocked_by_count == 0`; exclude `type:epic`, `status:blocked`, already-PR'd/merged):
   - Priority: `critical` → `high` → `normal` → `low` → unset
   - Type: native `Bug` before native `Feature` / `Task` / `type:enhancement`
   - Earliest/active milestone, then lowest `#<N>`.

Before claiming a `Todo` issue, check body (`Parent Epic`, `Depends on`, `Blocked by`, `3D Adaptation`), milestone plan, and open PRs:

- **Missing GLB**: If a required `NgoaLongWeb3D-GameAssets` GLB is not merged in `GameAssets` `main` (`pnpm pull:assets`), block (Step 6B) and pick next.
- **Unmerged prereq PR**: Branch from `origin/<prereq-branch>` and open a stacked Draft PR (`--base <prereq-branch>`).
- **Unstarted blocker**: Skip and pick next independent issue.
- **Module overlap**: Avoid touching modules already modified by active `In progress` Draft PRs.

## 3. Atomic Claim / Resume

**New `Todo` issue** (`fix/issue-<N>-<slug>` or `feat/issue-<N>-<slug>`). Always `PATCH` status to `"In progress"` **before** adding `phase:developer`:

```bash
.agents/plugins/game-studio-team/scripts/transition-issue.sh <N> "In progress" phase:developer
gh issue comment <N> --body "Claimed by Developer (\`developer\`). Moving to **In progress** (\`phase:developer\`) on branch \`<branch>\`."
git switch -c <branch> origin/main   # or origin/<prereq-branch> for stacked PRs
```

**Resuming `In progress` / Ready PR**: Keep Draft in `In progress` + `phase:developer` (leave Ready in `In review`). Sync with `git fetch origin && git switch <headRefName> && git pull --ff-only origin <headRefName>`. Read PR checklist, latest `<!-- dev-checkpoint: ... -->`, review/CI logs, and `git log origin/main..HEAD --stat`. If `origin/main` advanced, `git merge origin/main` (never rebase open PRs), audit auto-merges, and re-run `pnpm install --frozen-lockfile` if dependencies changed.

## 4. Implement, Commit Often & Living Draft PR

- Read [`AGENTS.md`](../../../../../AGENTS.md), [`docs/ARCHITECTURE.md`](../../../../../docs/ARCHITECTURE.md), and [`implement-3d-feature`](../implement-3d-feature/SKILL.md). Call `lookup_skill("modern-web-guidance")` before editing HTML/CSS/DOM controls.
- Keep `src/game/` and `src/scene/skillCutscenes.ts` / `src/scene/lod.ts` pure Node-22 TS (no `window`/`document` import side effects); wire `high`/`medium`/`low` `LOD_PROFILES`; route all copy through `src/game/i18n.ts` (monolingual `vi`/`en`); obey TS7 strictness (`erasableSyntaxOnly`, `verbatimModuleSyntax`, `.ts`/`.tsx` extensions) and `oxlint --deny-warnings`.
- Update `docs/ARCHITECTURE.md` / `docs/ART_LOD_SPEC.md` when architecture or LOD profiles change, and add unit tests in [`tests/game.test.ts`](../../../../../tests/game.test.ts).
- Commit and push every compiling milestone with Conventional Commits (never `--no-verify`).
- Open Draft PR after the **1st compiling commit** (`Closes #<N>` / `Closes #A, Closes #B` for batches, living checklist):
  ```bash
  git push -u origin <branch>
  gh pr create --draft --base <base-branch> --head <branch> \
    --title "<type>(<scope>): <summary> (#<N>)" --body-file <pr-body.md> --label "role:developer,<area-labels>"
  ```
- Update checklist (`gh pr edit`) and post checkpoint comment when pausing/advancing:
  ```markdown
  Checkpoint: <summary>. Next: <remaining>.

  <!-- dev-checkpoint: issue=<N> status=in-progress head=<HEAD_SHA> -->
  ```

## 5. Self-Review & Verification Gate

1. Review `git diff origin/<base-branch>...HEAD` against `AGENTS.md`.
2. Run `pnpm format && pnpm test && pnpm check && pnpm build`.
3. For UI/HUD/3D changes, run targeted Playwright E2E (`pnpm exec playwright test tests/e2e/<spec>.spec.ts`) and verify `0` console/WebGL errors in a live browser.
4. Push any format fixes and confirm `MERGEABLE` via `gh pr view <PR_NUM> --json mergeable,mergeStateStatus`.

## 6. Hand Off (Tiered QA) or Escalate Blocker

- **Fast-Track PR (default for GLB asset wiring, data/config/copy, bugfixes covered by existing E2E, docs)**: Check off Developer items (`gh pr edit`), verify `area:*` labels are on the PR, promote Ready, and move linked issue(s) directly to **`In review`** (skipping `phase:tester`):
  ```bash
  gh pr ready <PR_NUM>
  .agents/plugins/game-studio-team/scripts/transition-issue.sh <N> "In review"
  ```
  Post verified commands, changed modules, and E2E results ending with `<!-- dev-checkpoint: issue=<N> status=dev-done head=<HEAD_SHA> -->` (or comma-separated issues for batch PRs).
- **Full-QA PR (new UI/HUD flows, new gameplay mechanics, major 3D scene/camera/LOD architecture, or explicitly flagged)**: Check off Developer items (`gh pr edit`), keep PR Draft & issue `In progress`, swap `phase:developer` → `phase:tester`, and comment verified commands, changed modules, and suggested E2E specs:
  ```bash
  gh issue edit <N> --remove-label "phase:developer" --add-label "phase:tester"
  ```
  End comment with `<!-- dev-checkpoint: issue=<N> status=dev-done head=<HEAD_SHA> -->`.
- **Ready PR fix (`isDraft == false`)**: Keep Ready, verify green CI + mergeable, comment fix summary ending with `<!-- dev-checkpoint: issue=<N> status=fixes-pushed head=<HEAD_SHA> -->`.
- **Blocker**: Push clean compiling WIP, keep PR Draft, move issue to `Backlog` + `status:blocked`, clear `phase:*`, comment root cause + `<!-- dev-checkpoint: issue=<N> status=blocked head=<HEAD_SHA> -->`:
  ```bash
  .agents/plugins/game-studio-team/scripts/transition-issue.sh <N> "Backlog" none status:blocked
  ```

## Ownership

- **Owned**: `src/game/*`, `src/scene/*`, `src/components/*`, `tests/game.test.ts`, `docs/ARCHITECTURE.md`, `docs/ART_LOD_SPEC.md`, Developer PRs.
- **Not owned**: `docs/ROADMAP.md` / `docs/specs/**` (`product-owner`), `docs/test-plans/**` (`tester`), `docs/releases/**` / `CHANGELOG.md` (`release-manager`), `In review` merges (`team-lead`), `AGENTS.md` / `docs/AGENT_TEAM.md` / `.agents/**`.
