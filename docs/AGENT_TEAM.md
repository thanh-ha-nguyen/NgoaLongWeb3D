# NgoaLongWeb3D Multi-Agent Engineering Team

This repository operates with a structured **4-agent engineering team** (`product_owner`, `team_release_manager`, `developer`, `tester`) coordinated via Antigravity subagents, workspace skills, GitHub Issues/Milestones, feature branches, and Pull Requests.

---

## 1. Team Charter & Ownership Matrix

| Role                | Subagent / Skill       | Skill Path                                                                | Owned Directories & Artifacts                                                                                                              | Primary GitHub Labels                                                 | Hand-Off Inputs → Outputs                                                                                      |
| :------------------ | :--------------------- | :------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- |
| **Product Owner**   | `product_owner`        | [`product-owner`](../.agents/skills/product-owner/SKILL.md)               | GitHub Epic / Feature / Enhancement / user-reported Bug issues, `docs/ROADMAP.md`, `docs/specs/*.md`, README gameplay sections             | `type:epic`, `type:feature`, `type:enhancement`, `role:product-owner` | User requirements (+ gameplay-only 2D research & gap audit) → Approved issues & docs PRs                       |
| **Release Manager** | `team_release_manager` | [`team-release-manager`](../.agents/skills/team-release-manager/SKILL.md) | GitHub Milestones, `docs/releases/*.md`, `CHANGELOG.md`, `release-media`                                                                   | `role:release`                                                        | Triaged issues & `ROADMAP.md` → Milestone plan, demo MP4/GIF, release notes                                    |
| **Developer**       | `developer`            | [`developer`](../.agents/skills/developer/SKILL.md)                       | `src/game/*`, `src/scene/*`, `src/components/*`, `tests/game.test.ts`, `docs/ARCHITECTURE.md`, `docs/ART_LOD_SPEC.md`, resumable Draft PRs | `role:developer`                                                      | Project board (`In progress` > PRs > `Todo`) + Art LOD assets → Tested code, Draft PR & `phase:tester` handoff |
| **Tester / QA**     | `tester`               | [`tester`](../.agents/skills/tester/SKILL.md)                             | `docs/test-plans/*.md`, `tests/e2e/*.spec.ts`, PR QA comments, Bug issues                                                                  | `type:bug`, `role:tester`                                             | `phase:tester` Draft PR / Ready PR → Test plan, E2E, `gh pr ready` + `In review` or `phase:developer` bounce   |

---

## 2. End-to-End Sprint Workflow & Human Checkpoints

```mermaid
flowchart LR
  User(["User Requirements"]) --> PO["Product Owner<br/>(Clarify -> Epics, Features, Enhancements, Bugs & Docs)"]
  PO --> ReleaseMgr["Release Manager<br/>(Milestone Plan)"]
  PO -->|"User-reported Bug (auto-Todo)"| Developer["Developer<br/>(Board Pickup, Domain, UI, Wiring, Unit Tests)"]
  ReleaseMgr --> Gate1{"Human Checkpoint 1:<br/>Approve Milestone Scope"}
  Gate1 --> Developer
  Developer -->|"Draft PR + phase:tester"| Tester["Tester / QA<br/>(Test Plan, Unit + Targeted E2E)"]
  Tester -->|"Defect (phase:developer) / Unrelated Bug"| Developer
  Tester -->|"QA Sign-Off"| Gate2{"Human Checkpoint 2:<br/>Approve PR Merge"}
  Gate2 --> Demo["Release Manager<br/>(Full E2E, 1280x720 Demo & Release Notes)"]
  Demo --> Gate3{"Human Checkpoint 3:<br/>Approve Tag & GitHub Release"}
```

- **Live Playtest Checkpoint (GitHub Pages)**: Every non-docs merge to `main` automatically deploys the production build to [`https://thanh-ha-nguyen.github.io/NgoaLongWeb3D/`](https://thanh-ha-nguyen.github.io/NgoaLongWeb3D/) via [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml) (also triggerable manually via `workflow_dispatch`), providing a live browser checkpoint between **Checkpoint 2** (PR Merge) and **Checkpoint 3** (Tag & Release).

### Guardrails Across All Agents

1. **Requirements First, Gameplay-Only 2D Research**: The Product Owner files only user-requested and user-approved issues. When enriching them with 2D references, it investigates in-game mechanics only (buildings, resource loops, generals, formations, combat, campaigns, PvE modes like _Tháp Thí Luyện_, _Quán Rượu_, _Quốc Gia_). Account creation, ZingID login, account management, and billing/top-up are strictly out of scope.
   - **Local Session Mode**: Inspect live gameplay inside an already-authenticated test-account browser session.
   - **Remote / Fallback Mode**: Research public _Ngọa Long VNG_ gameplay wikis/guides, inspect uploaded screenshots, and audit gaps against `src/game/` and `docs/ROADMAP.md`.
2. **Documentation Language**: All GitHub Epics, Feature / Enhancement / Bug Issues, product specs, PRs, test plans, art specs, and release notes are authored in **English engineering specs with Vietnamese in-game terms** (e.g., `Thành Chính`, `Ngư Lân Trận`, `Tháp Thí Luyện`). In-game UI remains strictly monolingual configurable (`vi` default / `en`) via [`src/game/i18n.ts`](../src/game/i18n.ts).
3. **Git Hygiene & Conventional Commits**:
   - Never commit directly to `main`; always use branches: `chore/<slug>`, `docs/<slug>`, `feat/issue-<N>-<slug>`, or `fix/issue-<N>-<slug>`.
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
| **Type**     | `type:epic`, `type:feature`, `type:enhancement`, `type:bug`                                       |
| **Role**     | `role:product-owner`, `role:developer`, `role:tester`, `role:release`                             |
| **Area**     | `area:3d-lod`, `area:citadel`, `area:campaign`, `area:combat`, `area:ui`                          |
| **Priority** | `priority:p0`, `priority:p1`, `priority:p2`                                                       |
| **Status**   | `status:needs-triage`, `status:ready`, `status:in-progress`, `status:in-review`, `status:blocked` |
| **Phase**    | `phase:developer`, `phase:tester`                                                                 |

### Native GitHub Issue Status & Project Board Sync

[`.github/workflows/issue-intake.yml`](../.github/workflows/issue-intake.yml) and the **Ngoa Long Web 3D** Project board (`https://github.com/users/thanh-ha-nguyen/projects/1`) keep GitHub's native **Status** dropdown, Project board columns, `status:*` labels, and live `phase:*` labels in sync:

| GitHub Issue / Board Status | Category    | Synced Label          | Meaning                                                                                         |
| :-------------------------- | :---------- | :-------------------- | :---------------------------------------------------------------------------------------------- |
| **Backlog**                 | `backlog`   | `status:needs-triage` | Feature / enhancement parked awaiting human approval (Checkpoint 1), or paused Draft PR         |
| **Todo**                    | `planned`   | `status:ready`        | Queued for the agent team (moving to **Todo** also clears `status:blocked` and `phase:*`)       |
| **In progress**             | `started`   | `status:in-progress`  | Claimed by an agent on a branch or active **Draft PR** (`phase:developer` / `phase:tester`)     |
| **In review**               | `started`   | `status:in-review`    | Ready PR (`gh pr ready`) with QA sign-off awaiting human merge (Checkpoint 2); `phase:*` clear  |
| **Done**                    | `completed` | — (closed)            | PR merged / issue closed; `issue-intake.yml` strips all `status:*`, `status:blocked`, `phase:*` |

- **Board Auto-Add Scope**: The Project board uses GitHub's built-in `Auto-add to project` workflow filtered by `is:issue -label:type:epic`, keeping Features, Enhancements, and Bugs automatically tracked while linked PRs appear inside each issue card and Epics remain off the Kanban board.
- **Live Phase Badges**: While an issue is **`In progress`**, Developer (`developer`) picks/resumes board items autonomously with zero mid-flow human checkpoints and transitions `phase:developer` → `phase:tester` on completion, and Tester (`tester`) either verifies and promotes the Draft PR (`gh pr ready` → `In review`, stripping `phase:*`) or bounces PR defects back to `phase:developer` (always updating native status to `"In progress"` **before** adding `phase:*`). Moving an issue out of **`In progress`** (to `In review`, `Todo`, `Backlog`, or `Done`) automatically strips `phase:*` labels via `issue-intake.yml`.
- **Board Drag Controls**: Dragging a card from **`Backlog`** → **`Todo`** approves it for the agent team (**Human Checkpoint 1**). Dragging an active **`In progress`** card with a Draft PR back to **`Backlog`** clears its `phase:*` label and pauses work until you drag it back to **`Todo`** or **`In progress`**.

### Intake Classification ([`issue-intake.yml`](../.github/workflows/issue-intake.yml))

- **Bug issues** (`type:bug`, `bug`, or `[Bug]` titles) automatically move to **`Todo`** (`status:ready`) with `type:bug` and `role:developer` (defaulting to `priority:p1` if unset). User-reported bugs are filed by the Product Owner (`role:product-owner`); QA defects by the Tester (`role:tester`).
- **Features & Enhancements** start in **`Backlog`** (`status:needs-triage`) and wait until you switch the green dropdown or drag the board card to **`Todo`** (**Human Checkpoint 1**). Issues opened with GitHub's generic `enhancement` label and no `type:*` label are normalized to `type:enhancement` + `role:product-owner`.
- **Human checkpoints are mandatory**: agents **never** promote new scopes to **`Todo`** (Checkpoint 1), **never** merge PRs (Checkpoint 2), and **never** cut tags, push to `release-media`, or publish GitHub Releases (Checkpoint 3).

---

## 4. Operating the Team in Antigravity

To run the team in a new Antigravity conversation:

1. **Define the 4 team subagents** (using `define_subagent` with `enable_write_tools: true`) pointing each role to `AGENTS.md`, `docs/AGENT_TEAM.md`, and its respective skill file (`.agents/skills/product-owner/SKILL.md`, `.agents/skills/developer/SKILL.md`, `.agents/skills/tester/SKILL.md`, or `.agents/skills/team-release-manager/SKILL.md`).
2. **Run sequentially** via `invoke_subagent` (`Model: "inherit"`, `Workspace: "inherit"`):
   - **Planning phase**: invoke `product_owner` to take requirements from the user (clarifying one question at a time), file the approved Epics / Features / Enhancements / Bugs, and open a `docs/<slug>` PR for roadmap/spec updates, then invoke `team_release_manager` to triage into a Milestone (`vX.Y.Z`) and write `docs/releases/vX.Y.Z-plan.md`.
   - **Implementation phase** (on branch `feat/issue-<N>-<slug>`; keep features needing new 3D models in **`Backlog`** until their asset PR is merged in `NgoaLongWeb3D-GameAssets` `main`): invoke `developer` to read the board, prioritize `In progress` / PR fixes / `Todo` items, maintain resumable Draft PRs + unit tests (`pnpm pull:assets`), and hand off (`phase:developer` → `phase:tester`), then invoke `tester` to autonomously pick up `phase:tester` Draft PRs / unverified Ready PRs, author test plans & E2E checks, bounce PR defects to `phase:developer`, or promote verified PRs (`gh pr ready` → `In review`).
   - **Release phase** (after PR merges approved by the user): invoke `team_release_manager` to run the full E2E regression suite (`pnpm test:e2e` and `.github/workflows/e2e-release.yml`), record the `1280×720` demo onto `release-media`, cut the SemVer tag, and publish the release notes once approved.
