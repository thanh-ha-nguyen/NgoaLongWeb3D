---
name: plan-milestone
description: Triage ROADMAP-approved Backlog issues into GitHub Milestones, auto-merge release-plan PRs, promote active issues to Todo, prepare release/vX.Y.Z PRs, and finalize releases after Human Checkpoint 2.
---

# Plan Milestone & Release (`plan-milestone`)

```text
1. Sync -> 2. 5-Tier Queue -> Mode A: Milestone Plan PR & Backlog->Todo
                           -> Mode B: release/vX.Y.Z (Full E2E + <=3 PNGs) -> [Gate 2] -> Mode C: Merge, Tag, release-media, Publish
```

## Rules

- **Autonomous until Human Checkpoint 2**: Announce tier and plan, execute end-to-end unless blocked or at Gate 2.
- **Checkpoint 1 (Scope)**: Never add scope outside [`docs/ROADMAP.md`](../../../../../docs/ROADMAP.md) / approved issues, or un-pause `status:blocked` / user-paused Draft PRs.
- **Checkpoint 2 (Release)**: **Never** merge `release/vX.Y.Z`, tag, push `release-media`, or publish without approval via (1) merged PR, (2) `APPROVED` review, (3) positive/go-ahead PR comment, or (4) chat approval.
- **Auto-merge docs**: Green `docs/vX.Y.Z-plan` PRs (`role:release`) merge via `gh pr merge <PR_NUM> --merge --delete-branch` (leave Ready only if branch protection blocks).
- **Strict code boundary**: Never edit `src/**` or `tests/**`; file milestone native `Bug` issues for regressions.

## 1. Sync & Read State

```bash
git status --short --branch
git fetch origin --prune --tags
.agents/plugins/game-studio-team/scripts/board-snapshot.sh
gh pr list --state merged --search "head:release/" --limit 5 --json number,title,headRefName,mergeCommit,mergedAt
gh release list --limit 5
```

Read [`docs/ROADMAP.md`](../../../../../docs/ROADMAP.md) for active, shipped, and deferred items.

## 2. 5-Tier Priority Queue

1. **Explicit user target** (milestone, Release PR, or triage).
2. **Mode C — Finalize approved/merged release**: `release/vX.Y.Z` PR with Gate 2 satisfied, or merged `release/vX.Y.Z` missing tag / GitHub Release / `status=released`.
3. **Mode B — Resume in-flight `release/vX.Y.Z` PR**: Check `<!-- release-checkpoint: version=vX.Y.Z status=<in-progress|blocked|awaiting-approval|released> head=<HEAD_SHA> -->`. If `status=blocked` with `blocker=#<BUG>`, resume once `#<BUG>` closes (else skip to Tier 5). Address human feedback on Ready PRs.
4. **Mode B — Start new release prep**: Open milestone `vX.Y.Z` with `closed_issues > 0`, `open_issues == 0`, zero open non-release PRs for that milestone, and no `release/vX.Y.Z` PR/tag/release.
5. **Mode A — Triage Backlog & sync plan**: Un-milestoned non-epic issues, active-milestone `Backlog` issues ready for `Todo`, or missing/stale `docs/releases/vX.Y.Z-plan.md`.

## 3. Mode A — Milestone Plan, Sub-Issues & `Todo` Promotion

1. **Assign milestones** (create if missing; skip `type:epic` and unapproved future scope):
   ```bash
   gh api repos/thanh-ha-nguyen/NgoaLongWeb3D/milestones -f title="vX.Y.Z" -f description="<theme from ROADMAP.md>"
   gh issue edit <N> --milestone "vX.Y.Z"
   ```
2. **Decompose into native `Task` sub-issues & wire `blocked_by` DAG** (when a Feature/Enhancement/Bug has no children yet):
   - Use `gh issue create --type Task --parent <PARENT> [--blocked-by <BLOCKER>]` with clean titles **without** `[Task]` / `[Artist]` / `[Developer]` prefixes; track ownership via `role:artist` / `role:developer` labels and same milestone.
   - Include optional `Budget: <N> cr` in Artist Tasks (defaults: `20` cr/building, `101` cr/char).
   - Link Developer Task `blocked_by` Artist Task and any cross-feature infra blocker (REST fallback: `POST .../issues/<PARENT>/sub_issues`, `POST .../issues/<BLOCKED>/dependencies/blocked_by`). Keep sibling Tasks atomic (**strict `1 issue = 1 PR`**).
3. **Sync `docs/releases/vX.Y.Z-plan.md`** on `docs/vX.Y.Z-plan` (from `origin/main`): goals, parent/child Task & dependency DAG, owners, art/LOD deliverables, E2E exit criteria, ≤ 3 PNG plan, deferred items. Run `pnpm format && pnpm format:check`, commit, push, open PR (`--label "role:release"`), watch CI, then `gh pr merge <PR_NUM> --merge --delete-branch`.
4. **Promote ONLY unblocked root Tasks `Backlog` → `Todo`** (`blocked_by_count == 0`, not `status:blocked`, not `type:epic`, not paused):
   ```bash
   .agents/plugins/game-studio-team/scripts/transition-issue.sh <N> "Todo"
   gh issue comment <N> --body "Unblocked in milestone \`vX.Y.Z\`; promoted to **Todo** (\`status:ready\`) by \`release-manager\`."
   ```

## 4. Mode B — Release Prep (`release/vX.Y.Z`)

1. **Branch/resume**: `git switch -c release/vX.Y.Z origin/main` (or pull existing and `git merge origin/main`; never rebase open PRs). Run `pnpm install --frozen-lockfile` / `pnpm pull:assets` if needed. Check `release-checkpoint` and `git log origin/main..HEAD --stat`.
2. **Full local gate**: `pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e`.
   - On failure: never edit `src/**`/`tests/**`. File critical bug:
     ```bash
     gh issue create --type Bug --title "Release vX.Y.Z E2E gate failure: <summary>" \
       --milestone "vX.Y.Z" --label "priority:critical,role:release,area:<area>" --body-file <bug-body.md>
     ```
     Keep `release/vX.Y.Z` Draft and post `<!-- release-checkpoint: version=vX.Y.Z status=blocked head=<HEAD_SHA> blocker=#<BUG_NUM> -->`, then exit.
3. **Bump & update metadata**: Move shipped highlights in [`docs/ROADMAP.md`](../../../../../docs/ROADMAP.md), update `docs/releases/vX.Y.Z-plan.md`, run `pnpm exec commit-and-tag-version --skip.tag --release-as X.Y.Z`, format, commit (Conventional Commits), push.
4. **Draft PR & remote checks**: `gh pr create --draft --base main --head release/vX.Y.Z --title "chore(release): prepare vX.Y.Z" --label "role:release"`. Confirm `CI` and `Release E2E` (`e2e-release.yml`, duration-balanced across 4 shards) pass (`gh pr checks <PR_NUM> --watch`).
5. **Screenshots (≤ 3, `1280×720`, no video)**: Follow [`publish-release`](../publish-release/SKILL.md) — save outside repo, inspect every PNG via `read_file`, confirm `0` console/page errors and clean `git status --short`.
6. **Holistic QA sweep & Gate 2**: Ensure `tester` runs the once-per-milestone holistic visual 3D + full E2E sweep on `release/vX.Y.Z` (filing native `Bug` issues for regressions). Embed `https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/blob/release-media/vX.Y.Z/<file>.png?raw=true` URLs, promote `gh pr ready <PR_NUM>`, verify `MERGEABLE`, post `<!-- release-checkpoint: version=vX.Y.Z status=awaiting-approval head=<HEAD_SHA> -->`, and present readiness summary (checks, screenshots, notes, PR link, `https://thanh-ha-nguyen.github.io/NgoaLongWeb3D/`).
7. **Human feedback**: Wording/notes/screenshot edits → update on `release/vX.Y.Z`, re-verify, re-post `awaiting-approval`. Code/gameplay/UI requests → file a native `Bug` or `type:enhancement` in `vX.Y.Z`, mark `status=blocked` (`blocker=#<ISSUE_NUM>`), pause.

## 5. Mode C — Finalize (After Gate 2)

1. Merge if open (with green `CI` + `Release E2E`): `gh pr merge <PR_NUM> --merge --delete-branch`.
2. Tag merged `main` (deploys `prd` to `/NgoaLongWeb3D/`; `main` pushes deploy to `/__dev__/`) and confirm `Release E2E` passes on the tag:
   ```bash
   git switch main && git pull --ff-only origin main
   git tag -a vX.Y.Z -m "chore(release): vX.Y.Z" && git push origin vX.Y.Z
   ```
3. Push ≤ 3 PNGs to `release-media` and run `gh release create "vX.Y.Z" --prerelease` (while `0.x.y`) per [`publish-release`](../publish-release/SKILL.md) §5 (`e2e-release.yml` automatically attaches `e2e-timings.json` as a permanent Release Asset on `release: [published]`).
4. Close milestone and record final checkpoint:
   ```bash
   MILESTONE_NUM=$(gh api "repos/thanh-ha-nguyen/NgoaLongWeb3D/milestones?state=open" --jq '.[] | select(.title=="vX.Y.Z") | .number')
   gh api -X PATCH "repos/thanh-ha-nguyen/NgoaLongWeb3D/milestones/${MILESTONE_NUM}" -f state="closed"
   gh pr comment <PR_NUM> --body "Release \`vX.Y.Z\` tagged, published, and milestone closed.

   <!-- release-checkpoint: version=vX.Y.Z status=released head=<MAIN_SHA> -->"
   ```

## Ownership

- **Owned**: Milestones, `docs/releases/*.md`, `CHANGELOG.md`, `docs/ROADMAP.md` (Shipped), `release/vX.Y.Z` PRs, `release-media`, tags, GitHub Releases.
- **Not owned**: `src/**` (`developer`), `tests/**` / `docs/test-plans/**` (`tester`/`developer`), `docs/specs/**` / `docs/ROADMAP.md` Planned (`product-owner`), `AGENTS.md` / `docs/AGENT_TEAM.md` / `.agents/**`.
