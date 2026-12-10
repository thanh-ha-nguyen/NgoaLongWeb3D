# NgoaLongWeb3D Multi-Agent Engineering Team

This repository operates with a structured **5-agent engineering team** coordinated via Antigravity subagents, workspace skills, GitHub Issues/Milestones, feature branches, and Pull Requests.

---

## 1. Team Charter & Ownership Matrix

| Role                      | Subagent / Skill       | Skill Path                                                                | Owned Directories & Artifacts                                                        | Primary GitHub Labels                       | Hand-Off Inputs → Outputs                                                              |
| :------------------------ | :--------------------- | :------------------------------------------------------------------------ | :----------------------------------------------------------------------------------- | :------------------------------------------ | :------------------------------------------------------------------------------------- |
| **Autonomous Dispatcher** | `team_dispatcher`      | [`team-dispatcher`](../.agents/skills/team-dispatcher/SKILL.md)           | Sprint queue polling, WIP cap (`3` PRs), bug triage promotion, sequential dispatch   | `status:in-progress`, `status:blocked`      | Open issues & PRs → Claimed slice, QA-signed-off PR, `status:in-review`                |
| **Planner / Coordinator** | `team_planner`         | [`team-planner`](../.agents/skills/team-planner/SKILL.md)                 | GitHub Epics & Feature Issues (strictly gameplay-only discovery)                     | `type:epic`, `type:feature`, `role:planner` | 2D _Ngọa Long VNG_ gameplay + codebase gap audit → Parent Epics & child Feature Issues |
| **Release Manager**       | `team_release_manager` | [`team-release-manager`](../.agents/skills/team-release-manager/SKILL.md) | GitHub Milestones, `docs/releases/*.md`, `CHANGELOG.md`, `release-media`             | `role:release`                              | Triaged issues & `ROADMAP.md` → Milestone plan, demo MP4/GIF, release notes            |
| **Game Artist**           | `team_artist`          | [`team-artist`](../.agents/skills/team-artist/SKILL.md)                   | `docs/ART_LOD_SPEC.md`, `src/scene/lod.ts`, `src/scene/textures.ts`, 3D meshes & VFX | `role:artist`, `area:3d-lod`                | Feature 3D requirements → High/Medium/Low LOD 3D resources                             |
| **Coder**                 | `team_coder`           | [`team-coder`](../.agents/skills/team-coder/SKILL.md)                     | `src/game/*`, `src/components/*`, scene wiring, `tests/game.test.ts`, PRs            | `role:coder`                                | Feature issue + Art LOD assets (or Bug issue) → Tested code & PR                       |
| **Tester / QA**           | `team_tester`          | [`team-tester`](../.agents/skills/team-tester/SKILL.md)                   | `docs/test-plans/*.md`, `tests/e2e/*.spec.ts`, PR QA comments, Bug issues            | `type:bug`, `role:tester`                   | Feature PR + Acceptance criteria → Test plan, E2E suite, QA sign-off / Bug issues      |

---

## 2. End-to-End Sprint Workflow & Human Checkpoints

```mermaid
flowchart LR
  Planner["Planner / Coordinator<br/>(2D Gameplay -> Epics & Features)"] --> ReleaseMgr["Release Manager<br/>(Milestone Plan)"]
  ReleaseMgr --> Gate1{"Human Checkpoint 1:<br/>Approve Milestone Scope"}
  Gate1 --> Artist["Game Artist<br/>(3D Assets & High/Med/Low LOD)"]
  Artist --> Coder["Coder<br/>(Domain Logic, UI, Wiring, Unit Tests)"]
  Coder --> Tester["Tester / QA<br/>(Test Plan, Unit + Targeted E2E)"]
  Tester -->|"Bug Found (type:bug)"| Coder
  Tester -->|"QA Sign-Off"| Gate2{"Human Checkpoint 2:<br/>Approve PR Merge"}
  Gate2 --> Demo["Release Manager<br/>(Full E2E, 1280x720 Demo & Release Notes)"]
  Demo --> Gate3{"Human Checkpoint 3:<br/>Approve Tag & GitHub Release"}
```

### Guardrails Across All Agents

1. **Gameplay-Only 2D Exploration**: The Planner investigates in-game mechanics only (buildings, resource loops, generals, formations, combat, campaigns, PvE modes like _Tháp Thí Luyện_, _Quán Rượu_, _Quốc Gia_). Account creation, ZingID login, account management, and billing/top-up are strictly out of scope.
   - **Local Session Mode**: Inspect live gameplay inside an already-authenticated test-account browser session.
   - **Remote / Fallback Mode**: Research public _Ngọa Long VNG_ gameplay wikis/guides, inspect uploaded screenshots, and audit gaps against `src/game/` and `docs/ROADMAP.md`.
2. **Documentation Language**: All GitHub Epics, Feature Issues, Bug Issues, PRs, test plans, art specs, and release notes are authored in **English engineering specs with Vietnamese in-game terms** (e.g., `Thành Chính`, `Ngư Lân Trận`, `Tháp Thí Luyện`). In-game UI remains strictly monolingual configurable (`vi` default / `en`) via [`src/game/i18n.ts`](../src/game/i18n.ts).
3. **Git Hygiene & Conventional Commits**:
   - Never commit directly to `main`; always use branches: `chore/<slug>`, `feat/issue-<N>-<slug>`, or `fix/issue-<N>-<slug>`.
   - Use stacked PRs when building sequentially on an unmerged prerequisite branch so each PR diff remains clean.
   - All commits follow Conventional Commits (`feat(...)`, `fix(...)`, `chore(...)`, `docs(...)`, `test(...)`).
   - Repository uses **SHA-256 Git objects** (`--object-format=sha256`).
4. **Sequential Workspace Edits**: Only run one write-enabled subagent at a time when sharing the workspace (`Workspace: 'inherit'`).
5. **Mandatory Verification Gate**:
   - **PR Gate (code/scene/UI changes)**: `pnpm format && pnpm test && pnpm check && pnpm build`, plus targeted Playwright E2E for the PR's new/affected spec(s) (`pnpm exec playwright test tests/e2e/<spec>.spec.ts`).
   - **Docs-Only PR Gate** (`*.md`, `docs/**`, `.github/ISSUE_TEMPLATE/**`): `pnpm format && pnpm format:check`.
   - **Release Gate**: Full `pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e` locally and via [`.github/workflows/e2e-release.yml`](../.github/workflows/e2e-release.yml).

---

## 3. GitHub Label Taxonomy

| Category     | Labels                                                                                            |
| :----------- | :------------------------------------------------------------------------------------------------ |
| **Type**     | `type:epic`, `type:feature`, `type:bug`                                                           |
| **Role**     | `role:planner`, `role:artist`, `role:coder`, `role:tester`, `role:release`                        |
| **Area**     | `area:3d-lod`, `area:citadel`, `area:campaign`, `area:combat`, `area:ui`                          |
| **Priority** | `priority:p0`, `priority:p1`, `priority:p2`                                                       |
| **Status**   | `status:needs-triage`, `status:ready`, `status:in-progress`, `status:in-review`, `status:blocked` |

### Native GitHub Issue Status Sync

[`.github/workflows/issue-intake.yml`](../.github/workflows/issue-intake.yml) and [`team-dispatcher`](../.agents/skills/team-dispatcher/SKILL.md) keep GitHub's native **Status** dropdown in sync with `status:*` labels:

| GitHub Issue Status | Category    | Synced Label          | Meaning                                                                                        |
| :------------------ | :---------- | :-------------------- | :--------------------------------------------------------------------------------------------- |
| **Backlog**         | `backlog`   | `status:needs-triage` | Feature idea parked awaiting human approval (Human Checkpoint 1)                               |
| **Todo**            | `planned`   | `status:ready`        | Queued for the agent team (setting **Todo** also clears blocked)                               |
| **In progress**     | `started`   | `status:in-progress`  | Claimed by an agent on a branch or open **Draft PR** (`artist-done` / `coder-done` checkpoint) |
| **In review**       | `started`   | `status:in-review`    | Ready PR (`gh pr ready`) with QA sign-off awaiting human merge (Checkpoint 2)                  |
| **Done**            | `completed` | — (closed)            | PR merged and issue completed                                                                  |

---

## 4. Operating the Team in Antigravity

To run the team in a new Antigravity conversation:

1. **Define the 5 subagents** (using `define_subagent` with `enable_write_tools: true`) pointing each role to `AGENTS.md`, `docs/AGENT_TEAM.md`, and its respective `.agents/skills/team-*/SKILL.md` file.
2. **Run sequentially** via `invoke_subagent` (`Model: "inherit"`, `Workspace: "inherit"`):
   - **Planning phase**: invoke `team_planner` to audit/explore 2D gameplay and file Epics/Features, then invoke `team_release_manager` to triage into a Milestone (`vX.Y.Z`) and write `docs/releases/vX.Y.Z-plan.md`.
   - **Implementation phase** (on branch `feat/issue-<N>-<slug>`): invoke `team_artist` for 3D High/Medium/Low LOD assets, then `team_coder` for domain/UI/scene wiring & unit tests, then `team_tester` for test plans, targeted Playwright E2E checks, PR QA sign-off, or GitHub Bug filing.
   - **Release phase** (after PR merges approved by the user): invoke `team_release_manager` to run the full E2E regression suite (`pnpm test:e2e` and `.github/workflows/e2e-release.yml`), record the `1280×720` demo onto `release-media`, cut the SemVer tag, and publish the release notes once approved.

---

## 5. Autonomous Dispatch & Automation Guardrails

When unattended scheduling is enabled via Antigravity cloud triggers (`0 */5 * * *` with `skip_if_still_running: true`) and [`issue-intake.yml`](../.github/workflows/issue-intake.yml), follow [`team-dispatcher`](../.agents/skills/team-dispatcher/SKILL.md):

1. **Status Dropdown & Intake Classification ([`issue-intake.yml`](../.github/workflows/issue-intake.yml))**:
   - **Bug issues** (`type:bug`, `bug`, or `[Bug]` titles) automatically move to **`Todo`** (`status:ready`) with `type:bug` and `role:coder` (defaulting to `priority:p1` if unset).
   - **Feature requests** start in **`Backlog`** (`status:needs-triage`) and wait until you switch the green dropdown to **`Todo`** (**Human Checkpoint 1**), which automatically syncs `status:ready` and queues the issue.
   - Claiming an issue moves it to **`In progress`** (`status:in-progress`), opening a **Draft PR** keeps it **`In progress`** across phase checkpoints until `gh pr ready` and QA sign-off move it to **`In review`** (`status:in-review`), and merging closes it as **`Done`** (switching a `status:blocked` issue back to **`Todo`** clears `status:blocked` and retries).
2. **Cross-Run Phase Checkpointing & Quota-Interruption Resume**:
   - Each scheduled run starts in a fresh conversation and isolated remote VM, so the dispatcher commits and pushes after every subagent phase (`artist-done` → `coder-done` → `tester-done`) to a **Draft PR** using valid Conventional Commits and `<!-- dispatch-checkpoint: issue=<N> phase=<phase> head=<SHA> -->` markers.
   - If AI quota runs out mid-run (or an earlier run aborts after pushing a phase checkpoint), the next scheduled run automatically checks out the open Draft PR (or pushed remote branch) in Step 2.0 and resumes only the remaining phase(s) — even when the 3-PR WIP cap is reached — instead of resetting the issue and starting over.
3. **WIP Cap & One-Slice-Per-Run Rule**:
   - Maximum **3 open PRs** (`MAX_WIP_OPEN_PRS = 3`, counting both Draft and Ready PRs) may await human attention at once. When `open PRs >= 3`, no new issues are claimed, while existing Draft PRs are still resumed and completed first.
   - Each scheduled run implements, resumes, fixes, or QA-verifies at most **1** PR or issue (`type:bug` before `type:feature`, ordered `priority:p0 → p1 → p2`).
4. **Milestone Completion Detection & Auto-Drafting Next Milestone Plans**:
   - When no eligible **`Todo`** issue is queued and no open milestone has remaining open issues, `team_dispatcher` detects completed milestones without a published SemVer tag (emitting a **Release Readiness Notice** for human Checkpoint 3 approval) and invokes `team_release_manager` (if open PRs `< 3` and unmilestoned Backlog features exist) to create the next GitHub Milestone, attach Backlog features without leaving **`Backlog`** (`status:needs-triage`), and open a `chore/plan-v<NEXT>` PR with `docs/releases/v<NEXT>-plan.md` awaiting Checkpoint 1 & 2.
5. **Human Checkpoints Remain Mandatory**:
   - Autonomous runs **never** promote new feature scopes to **`Todo`** (`status:ready`, Checkpoint 1), **never** merge PRs (Checkpoint 2), and **never** cut tags, push to `release-media`, or publish GitHub Releases (Checkpoint 3).
