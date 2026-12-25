# NgoaLongWeb3D Multi-Agent Engineering Team

A **5-agent engineering team** packaged in `.agents/plugins/game-studio-team/` (custom agents + verb-named skills), coordinated via GitHub Issues, Milestones, branches, and PRs.

## 1. Ownership Matrix

| Role                | Agent & Skill                                                                                                                                                                     | Owned Artifacts                                                                                        | Labels                                                                        | Output                                                                    |
| :------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------- | :------------------------------------------------------------------------ |
| **Product Owner**   | [`product-owner`](../.agents/plugins/game-studio-team/agents/product-owner.md) / [`triage-requirements`](../.agents/plugins/game-studio-team/skills/triage-requirements/SKILL.md) | Epics/Features/Enhancements/user Bugs, `docs/ROADMAP.md` (Planned), `docs/specs/*.md`, `README.md`     | `type:epic`, `type:enhancement`, `role:product-owner` (native `Feature` type) | Approved issues & auto-merged docs PRs                                    |
| **Release Manager** | [`release-manager`](../.agents/plugins/game-studio-team/agents/release-manager.md) / [`plan-milestone`](../.agents/plugins/game-studio-team/skills/plan-milestone/SKILL.md)       | Milestones, `docs/releases/*.md`, `CHANGELOG.md`, `ROADMAP.md` (Shipped), `release/*`, `release-media` | `role:release`                                                                | Plan PR, `Backlog → Todo`, full E2E, ≤ 3 PNGs, tag & release              |
| **Developer**       | [`developer`](../.agents/plugins/game-studio-team/agents/developer.md) / [`deliver-issue`](../.agents/plugins/game-studio-team/skills/deliver-issue/SKILL.md)                     | `src/*`, `tests/game.test.ts`, `docs/ARCHITECTURE.md`, `docs/ART_LOD_SPEC.md`, Draft/batch PRs         | `role:developer`                                                              | Tested code, 3–5 Task batch PRs, Fast-Track `In review` or `phase:tester` |
| **Tester / QA**     | [`tester`](../.agents/plugins/game-studio-team/agents/tester.md) / [`verify-pr`](../.agents/plugins/game-studio-team/skills/verify-pr/SKILL.md)                                   | `docs/test-plans/*.md`, `tests/e2e/*.spec.ts`, QA comments, unrelated `Bug` issues                     | `role:tester` (native `Bug` type)                                             | Full-QA `qa-signoff`, milestone visual 3D sweep on `release/vX.Y.Z`       |
| **Team Lead**       | [`team-lead`](../.agents/plugins/game-studio-team/agents/team-lead.md) / [`audit-pr`](../.agents/plugins/game-studio-team/skills/audit-pr/SKILL.md)                               | `In review` audits, cross-agent discussions, autonomous PR auto-merges, user escalations               | `role:team-lead`                                                              | 3-pillar audit, bounce OR `gh pr merge --auto` to `main`                  |

## 2. Workflow & Human Checkpoints

```text
User ("Let's complete milestone vX.Y.Z")
  -> RM (Decompose into native sub-issues + blocked_by DAG + Plan PR; promote unblocked Tasks -> Todo)
  -> Artist (deliver-asset: budget gate -> Meshy/Blender/Pack -> Drive -> GameAssets Ready PR -> In review)
  -> Team Lead (audit-pr: auto-merge GameAssets PR -> close Artist Task -> auto-unblock -> Dev Task Todo)
  -> Dev (Fast-Track: self-verify + E2E -> Ready + In review; batch 3-5 sibling Tasks)
     \-> Dev (Full-QA: new UI/mechanics/3D arch -> Draft + phase:tester) -> Tester (verify-pr + qa-signoff -> In review)
  -> Team Lead (audit-pr -> gh pr merge --auto) -> GitHub Actions (issue-intake.yml auto-unblocks dependents)
  -> RM (release/vX.Y.Z + Full E2E + <=3 PNGs) -> Tester (holistic visual 3D sweep) [Gate 2: Approve] -> Tag, release-media & Publish
```

1. **Human Checkpoint 1 (Scope & Roadmap)**: User approves issues and `docs/ROADMAP.md` with `product-owner`, who files Features with the **native `Feature` issue type** (`--type Feature`, clean titles without `[Feature]` prefix, no `type:feature` label). `release-manager` decomposes milestone issues into **native `Task` sub-issues** (`--type Task`, clean titles without `[Task]`/`[Artist]`/`[Developer]` prefixes; tracked via `role:artist`/`role:developer`), wires native `blocked_by` edges, and promotes **only unblocked root Tasks** `Backlog → Todo`.
2. **Human Checkpoint 2 (Release Approval)**: Non-docs merges deploy automatically via [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml). Before merging/tagging/publishing `release/vX.Y.Z`, require `tester`'s holistic visual 3D + full E2E sweep and one of: merged PR, `APPROVED` review, go-ahead PR comment, or chat approval.
3. **Meshy Budget Guard**: `artist` checks live Meshy balance + optional Task `Budget: <N> cr` (defaults: `20` cr/building, `101` cr/char); over budget → `Backlog` + `status:blocked`.

## 3. Shared Guardrails

- **Gameplay-only 2D research**: Never research/automate/propose signup, ZingID login, account management, or billing/top-up. Use an authenticated session or public wikis/screenshots.
- **Discussion & escalation**: Resolve gaps in PR/issue comments (or agent messages); any agent may escalate (`Backlog` + `status:blocked` + options).
- **Language**: Docs/issues/PRs in English with Vietnamese in-game terms; game UI strictly monolingual (`vi`/`en`) via [`src/game/i18n.ts`](../src/game/i18n.ts).
- **Git**: Never commit to `main`; use `chore/*`, `docs/*`, `feat/issue-<N>-*`, `fix/issue-<N>-*`, `release/vX.Y.Z`; stacked PRs for unmerged deps; Conventional Commits; SHA-256 objects (`--object-format=sha256`).
- **Parallelism & WIP limits**: Multiple devs may work in parallel on disjoint **3–5 sibling Task batches** (`Closes #A, Closes #B, ...`) using conflict-free per-building modules (`src/scene/buildings/<slug>.tsx`). Each dev is capped at **2 open PRs**; the old global `open PRs >= 5` cap is removed because Fast-Track CI, GitHub auto-merge, modular files, and per-dev WIP=2 eliminate the serial single-tester/single-lead queue bottleneck.
- **Gates**: **Fast-Track PR** (GLB asset wiring, data/config/copy, bugfixes covered by existing E2E, docs) = `pnpm format && pnpm test && pnpm check && pnpm build` + targeted E2E + green `ci.yml` tag-based E2E. **Full-QA PR** (new UI/HUD flows, new gameplay mechanics, major 3D scene/camera/LOD architecture) = same + `tester` `qa-signoff` (clean `git merge origin/main` with green CI does not invalidate `qa-signoff`). Docs PR = `pnpm format && pnpm format:check`. Release = full `pnpm test:e2e` ([`e2e-release.yml`](../.github/workflows/e2e-release.yml)) + `tester` holistic sweep + ≤ 3 `1280×720` PNGs.

## 4. Labels & Board Sync

- **Type**: native GitHub issue types `Feature`, `Task` & `Bug` (clean titles without `[Feature]` / `[Task]` / `[Bug]` prefixes); labels `type:epic`, `type:enhancement`
- **Role**: `role:product-owner`, `role:artist`, `role:developer`, `role:tester`, `role:team-lead`, `role:release`
- **Area**: `area:3d-lod`, `area:citadel`, `area:campaign`, `area:combat`, `area:ui` (copied onto PRs so `ci.yml` selects matching `@<area>` Playwright E2E tags via `scripts/select-e2e.mjs`; see [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md#automated-tests-tests))
- **Priority**: `priority:critical` → `high` → `normal` → `low` (drives pickup order before issue type)
- **Status / Phase**: `status:needs-triage`, `status:ready`, `status:in-progress`, `status:in-review`, `status:blocked` · `phase:artist`, `phase:developer`, `phase:tester`

[`.github/workflows/issue-intake.yml`](../.github/workflows/issue-intake.yml) syncs the **Ngoa Long Web 3D** board (`https://github.com/users/thanh-ha-nguyen/projects/1`, auto-adds `is:issue -label:type:epic`) and automatically runs `unblock-dependents` on `issues: [closed]` so auto-merged batch PRs promote newly unblocked Tasks `Backlog → Todo`:

| Status          | Label                 | Meaning                                                                         |
| :-------------- | :-------------------- | :------------------------------------------------------------------------------ |
| **Backlog**     | `status:needs-triage` | Unscheduled, has open `blocked_by`, `status:blocked`, or paused WIP             |
| **Todo**        | `status:ready`        | Unblocked Task ready for pickup (`role:artist` or `role:developer`)             |
| **In progress** | `status:in-progress`  | Active branch / Draft PR (`phase:artist`, `phase:developer`, or `phase:tester`) |
| **In review**   | `status:in-review`    | Ready PR awaiting `team-lead` audit & auto-merge (`phase:*` cleared)            |
| **Done**        | — (closed)            | Merged/closed; intake strips `status:*`/`phase:*` and auto-unblocks dependents  |

- Always `PATCH` native status to `"In progress"` **before** adding `phase:*`. Leaving `In progress` strips `phase:*`. Users may drag cards to `Backlog` to pause or `Todo` to override.
- Bugs auto-move to `Todo` (`role:developer`, default `priority:high`). Features/enhancements start in `Backlog`.

## 5. Running in Antigravity

Invoke agents sequentially on shared workspaces (or in parallel on isolated worktrees for disjoint batches):

1. **Plan**: `product-owner` (`triage-requirements`, Gate 1 + docs PR) → `release-manager` (`plan-milestone`, sub-issues + `blocked_by` DAG + plan PR + unblocked `Todo` promotion).
2. **Build & Merge**: `artist` (`deliver-asset` → `GameAssets` Ready PR) → `team-lead` (`audit-pr` → auto-merge) → `developer` (`deliver-issue` + `implement-3d-feature`, 3–5 Task batch PRs; Fast-Track directly to `In review` or Full-QA to `phase:tester`) → `tester` (`verify-pr`, Full-QA only) → `team-lead` (`audit-pr` → `gh pr merge --auto`). `issue-intake.yml` auto-unblocks dependents on close.
3. **Release**: `release-manager` (`plan-milestone` + `publish-release` → `release/vX.Y.Z`, full E2E, ≤ 3 PNGs) → `tester` (holistic visual 3D sweep) → Gate 2 → tag, `release-media`, publish, close milestone.
