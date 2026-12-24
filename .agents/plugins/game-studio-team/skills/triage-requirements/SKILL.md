---
name: triage-requirements
description: Clarify user requirements for NgoaLongWeb3D, enrich with gameplay-only 2D Ngọa Long VNG research and codebase gap audit, file approved GitHub issues, and maintain product docs via auto-merged PRs.
---

# Triage Requirements (`triage-requirements`)

```text
1. Clarify -> 2. Research & Audit -> 3. Draft [Gate 1: Approve] -> 4. File Issues -> 5. Docs PR (auto-merge) -> 6. Hand Off (release-manager)
```

## 1. Clarify Requirements

- User requirements are primary — never file unrequested/unapproved issues.
- Restate the request briefly, then ask **one question at a time** (`ask_question`, recommended option first) until clear:
  - **Goal**, **type** (`epic` | `feature` | `enhancement` | `bug`), **scope boundaries**, **acceptance criteria**, **priority** (`critical` | `high` | `normal` | `low`).
  - **Bugs**: repro steps, expected vs actual, LOD (`high` | `medium` | `low`), language (`vi` | `en`).
- Look up answers in the codebase/docs/issues instead of asking.

## 2. Research & Gap Audit

1. **Dedup**: `gh issue list --state all --search "<keywords>"` — update/comment on matches instead of duplicating.
2. **Codebase audit**: Check [`AGENTS.md`](../../../../../AGENTS.md), [`docs/ARCHITECTURE.md`](../../../../../docs/ARCHITECTURE.md), [`docs/ROADMAP.md`](../../../../../docs/ROADMAP.md), and relevant `src/game/`, `src/scene/`, `src/components/` files.
3. **2D _Ngọa Long VNG_ gameplay only**: Mechanics, loops, buildings, economy, generals, troops, 3×3 formations, morale/skills, campaigns, PvE (_Tháp Thí Luyện_, _Quốc Gia_, _Quán Rượu_), equipment, UI readability. Inspect live gameplay only in an already-authenticated session, or use public wikis/guides + user screenshots. **Never** research/automate/propose signup, ZingID/VNG login, OTP/CAPTCHA, account management, or billing/top-up. Research enriches; never expands scope without approval.

## 3. Draft & Approve (Human Checkpoint 1)

Present every issue to file/update (type, title, labels, parent epic, body summary). File **only after explicit user approval**.

## 4. File Issues

Write **English specs with Vietnamese in-game terms** (e.g., `Thành Chính`, `Tháp Thí Luyện`, `Ngư Lân Trận`), matching [`.github/ISSUE_TEMPLATE/`](../../../../../.github/ISSUE_TEMPLATE/):

| Type        | Prefix                     | Labels                                                                             | Required Sections                                                                                                           |
| :---------- | :------------------------- | :--------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- |
| Epic        | `[Epic] `                  | `type:epic`, `role:product-owner`, `area:*`                                        | User Requirement/Problem, Gameplay Pillar Goal & 2D Ref, Child Vertical-Slice Issues, Exit Criteria                         |
| Feature     | _(none; `--type Feature`)_ | `role:product-owner`, `role:developer`, `area:*`, `priority:*`                     | Parent Epic, Requirement, 2D Ref (opt), 3D/LOD, Domain & Monolingual HUD Scope, Acceptance Criteria                         |
| Enhancement | `[Enhancement] `           | `type:enhancement`, `role:product-owner`, `role:developer`, `area:*`, `priority:*` | Parent Epic (opt), Requirement, Current Behavior, 2D Ref (opt), 3D/LOD, Domain & Monolingual HUD Scope, Acceptance Criteria |
| Bug         | `[Bug] `                   | `type:bug`, `role:product-owner`, `area:*`, `priority:*`                           | Graphics/LOD Mode, UI Language, Repro Steps, Expected vs Actual, Console/Build Logs                                         |

- New animated character GLBs come from `thanh-ha-nguyen/NgoaLongWeb3D-GameAssets` (`artist` agent, pulled via `pnpm pull:assets`). Name the needed troop code/slug and keep the issue in **`Backlog`** until its asset PR merges to `GameAssets` `main`.
- Use `N/A — new 3D-only mechanic` when no 2D ref applies; `N/A` when no art is needed.

```bash
# Features use native --type Feature with clean titles (no [Feature] prefix or type:feature label)
# Features/enhancements start in Backlog (status:needs-triage) — never set status:ready
gh issue create --type Feature --title "<title>" --body-file <body.md> \
  --label "role:product-owner,role:developer,area:<area>,priority:normal,status:needs-triage"

# Link child to parent epic (also keep "Parent Epic: #<EPIC>" in body & update epic checklist)
CHILD_ID=$(gh api repos/thanh-ha-nguyen/NgoaLongWeb3D/issues/<CHILD> --jq .id)
gh api -X POST repos/thanh-ha-nguyen/NgoaLongWeb3D/issues/<EPIC>/sub_issues -F sub_issue_id="$CHILD_ID"
```

- **Board status**: Epics stay off the board (`status:needs-triage`). Features/enhancements stay in **`Backlog`** until `release-manager` scopes and promotes them to **`Todo`**. User bugs auto-move to **`Todo`** (`status:ready`, `role:developer`, default `priority:high`) via [`issue-intake.yml`](../../../../../.github/workflows/issue-intake.yml).

## 5. Docs PR (Auto-Merge)

- **Owned**: [`docs/ROADMAP.md`](../../../../../docs/ROADMAP.md) (Planned sections with `#issue` links), `docs/specs/<epic-slug>.md`, [`README.md`](../../../../../README.md) (gameplay/features).
- **Not owned**: `docs/test-plans/**` (`tester`), `docs/releases/**` / `CHANGELOG.md` / Shipped table (`release-manager`), `docs/ARCHITECTURE.md` / `docs/ART_LOD_SPEC.md` (`developer`), `AGENTS.md` / `docs/AGENT_TEAM.md` / `.agents/**`.
- Workflow:
  1. `git fetch origin && git switch -c docs/<slug> origin/main` (never commit to `main`).
  2. Edit owned docs; run `pnpm format && pnpm format:check`.
  3. Conventional Commit (e.g., `docs(roadmap): add Tháp Thí Luyện epic #<N>`).
  4. Push, `gh pr create` with `Refs #<N>` (never `Closes` a feature/enhancement from a docs PR).
  5. Wait for CI (`gh pr checks <PR_NUM> --watch`), then `gh pr merge <PR_NUM> --merge --delete-branch` (leave Ready only if branch protection blocks).

## 6. Hand Off & Boundaries

Summarize filed issues and merged docs PR for the user, then hand off to `release-manager`. Discuss ambiguities in PR/issue comments; escalate unresolved gaps (`Backlog` + `status:blocked`). Never edit `src/`/`tests/`, merge code PRs, move features to `Todo`, create milestones/tags/releases, or touch account/login/billing flows.
