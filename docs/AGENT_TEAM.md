# NgoaLongWeb3D Multi-Agent Engineering Team

A **5-agent engineering team** packaged in `.agents/plugins/game-studio-team/` (custom agents + verb-named skills), coordinated via GitHub Issues, Milestones, branches, and PRs.

## 1. Ownership Matrix

| Role                | Agent & Skill                                                                                                                                                                     | Owned Artifacts                                                                                        | Labels                                                                        | Output                                                       |
| :------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------- | :----------------------------------------------------------- |
| **Product Owner**   | [`product-owner`](../.agents/plugins/game-studio-team/agents/product-owner.md) / [`triage-requirements`](../.agents/plugins/game-studio-team/skills/triage-requirements/SKILL.md) | Epics/Features/Enhancements/user Bugs, `docs/ROADMAP.md` (Planned), `docs/specs/*.md`, `README.md`     | `type:epic`, `type:enhancement`, `role:product-owner` (native `Feature` type) | Approved issues & auto-merged docs PRs                       |
| **Release Manager** | [`release-manager`](../.agents/plugins/game-studio-team/agents/release-manager.md) / [`plan-milestone`](../.agents/plugins/game-studio-team/skills/plan-milestone/SKILL.md)       | Milestones, `docs/releases/*.md`, `CHANGELOG.md`, `ROADMAP.md` (Shipped), `release/*`, `release-media` | `role:release`                                                                | Plan PR, `Backlog → Todo`, full E2E, ≤ 3 PNGs, tag & release |
| **Developer**       | [`developer`](../.agents/plugins/game-studio-team/agents/developer.md) / [`deliver-issue`](../.agents/plugins/game-studio-team/skills/deliver-issue/SKILL.md)                     | `src/*`, `tests/game.test.ts`, `docs/ARCHITECTURE.md`, `docs/ART_LOD_SPEC.md`, Draft PRs               | `role:developer`                                                              | Tested code, Draft PR & `phase:tester` handoff               |
| **Tester / QA**     | [`tester`](../.agents/plugins/game-studio-team/agents/tester.md) / [`verify-pr`](../.agents/plugins/game-studio-team/skills/verify-pr/SKILL.md)                                   | `docs/test-plans/*.md`, `tests/e2e/*.spec.ts`, QA comments, unrelated `Bug` issues                     | `role:tester` (native `Bug` type)                                             | Test plan, E2E, `qa-signoff`, `gh pr ready` → `In review`    |
| **Team Lead**       | [`team-lead`](../.agents/plugins/game-studio-team/agents/team-lead.md) / [`audit-pr`](../.agents/plugins/game-studio-team/skills/audit-pr/SKILL.md)                               | `In review` audits, cross-agent discussions, autonomous PR merges, user escalations                    | `role:team-lead`                                                              | 3-pillar audit, bounce OR `gh pr merge` to `main`            |

## 2. Workflow & Human Checkpoints

```text
User ("Let's complete milestone vX.Y.Z")
  -> RM (Decompose into native sub-issues + blocked_by DAG + Plan PR; promote unblocked Tasks -> Todo)
  -> Artist (deliver-asset: budget gate -> Meshy/Blender/Pack -> Drive -> GameAssets Ready PR -> In review)
  -> Team Lead (audit-pr: merge GameAssets PR -> close Artist Task -> unblock-dependents.sh -> Dev Task Todo)
  -> Dev (Draft PR + phase:tester) -> Tester (E2E + qa-signoff -> In review) -> Team Lead (merge + unblock)
  -> RM (release/vX.Y.Z + Full E2E + <=3 PNGs) [Gate 2: Approve] -> Tag, release-media & Publish
```

1. **Human Checkpoint 1 (Scope & Roadmap)**: User approves issues and `docs/ROADMAP.md` with `product-owner`, who files Features with the **native `Feature` issue type** (`--type Feature`, clean titles without `[Feature]` prefix, no `type:feature` label). `release-manager` decomposes milestone issues into **native `Task` sub-issues** (`--type Task`, clean titles without `[Task]`/`[Artist]`/`[Developer]` prefixes; tracked via `role:artist`/`role:developer`), wires native `blocked_by` edges, and promotes **only unblocked root Tasks** `Backlog → Todo`.
2. **Human Checkpoint 2 (Release Approval)**: Non-docs merges deploy automatically via [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml). Before merging/tagging/publishing `release/vX.Y.Z`, require one of: merged PR, `APPROVED` review, go-ahead PR comment, or chat approval.
3. **Meshy Budget Guard**: `artist` checks live Meshy balance + optional Task `Budget: <N> cr` (defaults: `20` cr/building, `101` cr/char); over budget → `Backlog` + `status:blocked`.

## 3. Shared Guardrails

- **Gameplay-only 2D research**: Never research/automate/propose signup, ZingID login, account management, or billing/top-up. Use an authenticated session or public wikis/screenshots.
- **Discussion & escalation**: Resolve gaps in PR/issue comments (or agent messages); any agent may escalate (`Backlog` + `status:blocked` + options).
- **Language**: Docs/issues/PRs in English with Vietnamese in-game terms; game UI strictly monolingual (`vi`/`en`) via [`src/game/i18n.ts`](../src/game/i18n.ts).
- **Git**: Never commit to `main`; use `chore/*`, `docs/*`, `feat/issue-<N>-*`, `fix/issue-<N>-*`, `release/vX.Y.Z`; stacked PRs for unmerged deps; Conventional Commits; SHA-256 objects (`--object-format=sha256`).
- **Sequential writes**: One write-enabled subagent at a time on shared workspace (`Workspace: 'inherit'`).
- **Gates**: Code PR = `pnpm format && pnpm test && pnpm check && pnpm build` + targeted E2E. Docs PR = `pnpm format && pnpm format:check`. Release = full `pnpm test:e2e` ([`e2e-release.yml`](../.github/workflows/e2e-release.yml)) + ≤ 3 `1280×720` PNGs.

## 4. Labels & Board Sync

- **Type**: native GitHub issue types `Feature`, `Task` & `Bug` (clean titles without `[Feature]` / `[Task]` / `[Bug]` prefixes); labels `type:epic`, `type:enhancement`
- **Role**: `role:product-owner`, `role:artist`, `role:developer`, `role:tester`, `role:team-lead`, `role:release`
- **Area**: `area:3d-lod`, `area:citadel`, `area:campaign`, `area:combat`, `area:ui`
- **Priority**: `priority:critical` → `high` → `normal` → `low` (drives pickup order before issue type)
- **Status / Phase**: `status:needs-triage`, `status:ready`, `status:in-progress`, `status:in-review`, `status:blocked` · `phase:artist`, `phase:developer`, `phase:tester`

[`.github/workflows/issue-intake.yml`](../.github/workflows/issue-intake.yml) syncs the **Ngoa Long Web 3D** board (`https://github.com/users/thanh-ha-nguyen/projects/1`, auto-adds `is:issue -label:type:epic`):

| Status          | Label                 | Meaning                                                                          |
| :-------------- | :-------------------- | :------------------------------------------------------------------------------- |
| **Backlog**     | `status:needs-triage` | Unscheduled, has open `blocked_by`, `status:blocked`, or paused WIP              |
| **Todo**        | `status:ready`        | Unblocked Task ready for pickup (`role:artist` or `role:developer`)              |
| **In progress** | `status:in-progress`  | Active branch / Draft PR (`phase:artist`, `phase:developer`, or `phase:tester`)  |
| **In review**   | `status:in-review`    | Ready PR awaiting `team-lead` audit & merge (`phase:*` cleared)                  |
| **Done**        | — (closed)            | Merged/closed; intake strips `status:*`/`phase:*`; triggers `unblock-dependents` |

- Always `PATCH` native status to `"In progress"` **before** adding `phase:*`. Leaving `In progress` strips `phase:*`. Users may drag cards to `Backlog` to pause or `Todo` to override.
- Bugs auto-move to `Todo` (`role:developer`, default `priority:high`). Features/enhancements start in `Backlog`.

## 5. Running in Antigravity

Invoke agents sequentially (`Model: "inherit"`, `Workspace: "inherit"`):

1. **Plan**: `product-owner` (`triage-requirements`, Gate 1 + docs PR) → `release-manager` (`plan-milestone`, sub-issues + `blocked_by` DAG + plan PR + unblocked `Todo` promotion).
2. **Build & Merge**: `artist` (`deliver-asset` → `GameAssets` Ready PR) → `team-lead` (`audit-pr` → merge + close + `unblock-dependents.sh`) → `developer` (`deliver-issue` + `implement-3d-feature`) → `tester` (`verify-pr`) → `team-lead` (`audit-pr` → merge + close + `unblock-dependents.sh`).
3. **Release**: `release-manager` (`plan-milestone` + `publish-release` → `release/vX.Y.Z`, full E2E, ≤ 3 PNGs) → Gate 2 → tag, `release-media`, publish, close milestone.
