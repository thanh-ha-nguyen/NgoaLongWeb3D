---
name: audit-pr
description: Audit In-review Ready PRs in NgoaLongWeb3D across code quality, test rigor, and PO requirement fidelity; discuss/bounce defects; merge approved PRs to main; and escalate unresolvable conflicts.
---

# Audit Pull Request (`audit-pr`)

```text
1. Sync & Read PRs/Board -> 2. Pick Eligible PR -> 3. 3-Pillar Audit -> 4A. Approve & Merge (main)
                                                                    \-> 4B. Discuss & Bounce / 4C. Escalate (Backlog + status:blocked)
```

## Rules

- **Autonomous**: Announce selected `In review` PR and audit scope; merge or bounce without per-PR human merges.
- **Read-only review**: Never edit `src/**`, `tests/**`, or `docs/**` on PR branches.
- **Guardrails**: Never promote unapproved `Backlog` scope (Checkpoint 1). **Never** merge `release/vX.Y.Z`, tag, push `release-media`, or publish releases (Checkpoint 2). Never merge governance PRs (`.agents/**`, `AGENTS.md`, `docs/AGENT_TEAM.md`, `.github/workflows/**`) unless explicitly instructed by the user.
- **Escalation**: Discuss gaps directly with `product-owner`/`developer`/`tester`/`release-manager`; escalate unresolved conflicts (`Backlog` + `status:blocked` + options & recommendation).

## 1. Sync & Read State

```bash
git fetch origin --prune
.agents/plugins/game-studio-team/scripts/board-snapshot.sh
```

## 2. Select Eligible PR

Must satisfy **all**:

- `isDraft == false`, `baseRefName == "main"`, `headRefName` does **not** start with `release/`
- Does **not** touch `.agents/**`, `AGENTS.md`, `docs/AGENT_TEAM.md`, or `.github/workflows/**` (unless user explicitly requested)
- Linked issue/Task is `In review` (`status:in-review`), not paused/blocked, with no active `phase:*`
- **`NgoaLongWeb3D` (Fast-Track PRs)**: green CI (incl. `Playwright E2E (PR Gate)`), `MERGEABLE`, and `<!-- dev-checkpoint: ... status=dev-done head=<HEAD_SHA> -->` (no `qa-signoff` required).
- **`NgoaLongWeb3D` (Full-QA PRs)**: green CI, `MERGEABLE`, and `<!-- qa-signoff: ... -->`. A clean `git merge origin/main` after `qa-signoff` with green CI does **not** invalidate `qa-signoff` (do not bounce to `tester` solely for a merge-sync SHA bump).
- **`NgoaLongWeb3D-GameAssets` asset PRs**: green CI (`check`/`build`/`validate:models`), valid GLB/Meshopt/WebP metadata & Drive IDs recorded, zero `.glb`/`.blend*` tracked in Git, and verified preview

Priority: (1) explicit user target → (2) `critical` > `high` > `normal` > `low` > unset → (3) native `Bug` / blocking PRs → (4) earliest milestone, lowest `#<PR>`.

## 3. 3-Pillar Audit

```bash
gh pr diff <PR_NUM>
gh pr view <PR_NUM> --json files,commits,comments
gh issue view <N> --json title,body,labels,comments
```

- **Pillar 1 — Code & Architecture** (`AGENTS.md`, `docs/ARCHITECTURE.md`): Pure Node-22 `src/game/`, `src/scene/lod.ts`, `src/scene/skillCutscenes.ts`; TS7 (`erasableSyntaxOnly`, `verbatimModuleSyntax`, `.ts`/`.tsx` extensions); zero `oxlint --deny-warnings` workarounds or hook mutations; `high`/`medium`/`low` `LOD_PROFILES` parity (`docs/ART_LOD_SPEC.md`); HiDPI `<sprite>` labels, cloud/camera bounds, chunks `< 500 kB`; monolingual `vi`/`en` via `src/game/i18n.ts`; Modern Web Guidance (`ModalDialog`, `.ng-range`, `.ng-checkbox-row`, `prefers-reduced-motion`); docs updated when modules/patterns change.
- **Pillar 2 — Test Rigor**: On **Fast-Track PRs**, confirm green `ci.yml` (`Typecheck, Lint, Format & Build` + `Playwright E2E (PR Gate)` running `@smoke` + modified specs), `dev-done` checkpoint, and real assertions. On **Full-QA PRs**, also confirm versioned test plan under `docs/test-plans/` covering AC, LOD, locales, runtime hygiene, and `<!-- qa-signoff: ... -->` (clean merges from `main` with green CI stay valid). _(For `GameAssets` asset PRs: verify `build-manifest --check`, Meshopt/WebP caps, Drive IDs, zero tracked binaries, and interactive preview check.)_
- **Pillar 3 — PO Requirement Fidelity**: Every AC in `#<N>`, referenced `docs/specs/*.md`, and [`docs/releases/`](../../../../../docs/releases/) implemented and tested; no silent drops or out-of-scope leaks (especially account/login/billing).

## 4. Outcome

### 4A — All 3 Pillars Pass (Approve, Auto-Merge & Unblock)

Post concise 3-pillar summary ending with `<!-- lead-review: issue=<N> status=approved head=<HEAD_SHA> -->`, approve if permitted (non-author token), and enable auto-merge (or merge immediately if checks are already green):

```bash
gh pr merge <PR_NUM> --repo <OWNER/REPO> --auto --merge --delete-branch
```

`issue-intake.yml` automatically runs `unblock-dependents` when linked `Closes #N` issues close on merge; keep `unblock-dependents.sh` as a manual fallback if needed:

```bash
gh issue close <N> --repo thanh-ha-nguyen/NgoaLongWeb3D || true
.agents/plugins/game-studio-team/scripts/unblock-dependents.sh <N>
```

If all sub-issues of a parent Feature/Enhancement/Bug are now closed, close the parent with a summary comment. _(If branch protection blocks self-merge, leave `lead-review` posted.)_

### 4B — Gap or Defect (Discuss & Bounce)

Comment failed pillar, exact file/line/AC mismatch, and owner (`developer` | `tester` | `product-owner`), ending with:

```markdown
<!-- lead-review: issue=<N> status=changes-needed owner=<developer|tester|product-owner> head=<HEAD_SHA> -->
```

Always `PATCH` status to `"In progress"` **before** adding `phase:*`:

- **`owner=developer`**:
  ```bash
  gh pr review <PR_NUM> --request-changes --body "<summary referencing lead-review>" || true
  .agents/plugins/game-studio-team/scripts/transition-issue.sh <N> "In progress" phase:developer
  ```
- **`owner=tester`**:
  ```bash
  .agents/plugins/game-studio-team/scripts/transition-issue.sh <N> "In progress" phase:tester
  ```
- **`owner=product-owner`**: Comment on `#<N>` with the specific ambiguity; bounce to `developer`/`tester` once clarified.

### 4C — No Agreement (Escalate to User)

```bash
.agents/plugins/game-studio-team/scripts/transition-issue.sh <N> "Backlog" none status:blocked
```

Post each position, options, and recommendation on `#<PR_NUM>` and `#<N>` ending with `<!-- lead-review: issue=<N> status=escalated head=<HEAD_SHA> -->`.

## Ownership

- **Owned**: `In review` audits, cross-agent alignment, `<!-- lead-review: ... -->`, autonomous merges of verified non-release PRs, escalations.
- **Not owned**: `src/**`, `docs/ARCHITECTURE.md`, `docs/ART_LOD_SPEC.md` (`developer`), `docs/test-plans/**`, `tests/e2e/**` (`tester`), `docs/ROADMAP.md` Planned / `docs/specs/**` (`product-owner`), `docs/releases/**`, `CHANGELOG.md`, `release/vX.Y.Z`, tags, releases (`release-manager`), `.agents/**`, `AGENTS.md`, `docs/AGENT_TEAM.md`.
