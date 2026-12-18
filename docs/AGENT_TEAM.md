# NgoaLongWeb3D Multi-Agent Engineering Team

This repository operates with a structured **5-agent engineering team** (`product_owner`, `release_manager`, `developer`, `team_tester`, `team_lead`) coordinated via Antigravity subagents, workspace skills, GitHub Issues/Milestones, feature branches, and Pull Requests.

---

## 1. Team Charter & Ownership Matrix

| Role                | Subagent / Skill  | Skill Path                                                      | Owned Directories & Artifacts                                                                                                              | Primary GitHub Labels                                                 | Hand-Off Inputs → Outputs                                                                                          |
| :------------------ | :---------------- | :-------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- |
| **Product Owner**   | `product_owner`   | [`product-owner`](../.agents/skills/product-owner/SKILL.md)     | GitHub Epic / Feature / Enhancement / user-reported Bug issues, `docs/ROADMAP.md`, `docs/specs/*.md`, README gameplay sections             | `type:epic`, `type:feature`, `type:enhancement`, `role:product-owner` | User requirements (+ gameplay-only 2D research & gap audit) → Approved issues, `ROADMAP.md` & auto-merged docs PRs |
| **Release Manager** | `release_manager` | [`release-manager`](../.agents/skills/release-manager/SKILL.md) | GitHub Milestones, `docs/releases/*.md`, `CHANGELOG.md`, `docs/ROADMAP.md` (Shipped table), `release/vX.Y.Z` PRs, `release-media`          | `role:release`                                                        | `ROADMAP.md` & Board → Milestone plan PR, `Backlog → Todo` promotion, full E2E, `<= 3` screenshots, tag & release  |
| **Developer**       | `developer`       | [`developer`](../.agents/skills/developer/SKILL.md)             | `src/game/*`, `src/scene/*`, `src/components/*`, `tests/game.test.ts`, `docs/ARCHITECTURE.md`, `docs/ART_LOD_SPEC.md`, resumable Draft PRs | `role:developer`                                                      | Project board (`In progress` > PRs > `Todo`) + Art LOD assets → Tested code, Draft PR & `phase:tester` handoff     |
| **Tester / QA**     | `team_tester`     | [`team-tester`](../.agents/skills/team-tester/SKILL.md)         | `docs/test-plans/*.md`, `tests/e2e/*.spec.ts`, PR QA comments, Bug issues                                                                  | `type:bug`, `role:tester`                                             | `phase:tester` Draft PR / Ready PR → Test plan, E2E suite, `<!-- qa-signoff: ... -->`, `gh pr ready` → `In review` |
| **Team Lead**       | `team_lead`       | [`team-lead`](../.agents/skills/team-lead/SKILL.md)             | `In review` PR code/test/requirement audits, cross-agent discussions, autonomous PR merges to `main`, user escalations                     | `role:team-lead`                                                      | `In review` PR + QA sign-off → Code/Test/PO audit, gap discussion/bounce OR `gh pr merge` to `main`                |

---

## 2. End-to-End Sprint Workflow & Streamlined Human Checkpoints

```mermaid
flowchart LR
  User(["User Requirements"]) --> PO["Product Owner<br/>(Brainstorm -> Issues & ROADMAP)"]
  PO --> Gate1{"Human Checkpoint 1:<br/>Approve Issues & ROADMAP"}
  Gate1 -->|"Auto-Merge Docs PR"| RMPlan["Release Manager<br/>(Milestone Plan & Promote Todo)"]
  PO -->|"User Bug (auto-Todo)"| Developer["Developer<br/>(Code, Unit Tests, Draft PR)"]
  RMPlan --> Developer
  Developer -->|"Draft PR + phase:tester"| Tester["Tester / QA<br/>(Test Plan, E2E & Sign-Off)"]
  Tester -->|"Defect (phase:developer)"| Developer
  Tester -->|"gh pr ready -> In review"| Lead["Team Lead<br/>(Code, Test & PO Audit -> Merge)"]
  Lead -->|"Gap / Defect"| Developer
  Lead -->|"Merge to main -> Pages"| ReleasePrep["Release Manager<br/>(Full E2E + <=3 Screenshots)"]
  ReleasePrep --> Gate2{"Human Checkpoint 2:<br/>Playtest & Approve Release"}
  Gate2 -->|"Approved"| Publish["Release Manager<br/>(Tag, release-media & Publish)"]
```

### The 2 Mandatory Human Checkpoints

1. **Human Checkpoint 1 (Upstream — Scope & `ROADMAP.md`)**: Happens during brainstorm sessions between the user and `product-owner` (approving draft issues and `docs/ROADMAP.md` placement) — **not** via manual board drags (`Backlog → Todo`).
   - `product-owner` auto-merges its own green docs-only `docs/<slug>` PR (`commitlint` + `pnpm format:check`), and `release-manager` reads `docs/ROADMAP.md` to scope milestones, auto-merge `docs/releases/vX.Y.Z-plan.md` PRs, and autonomously promote active-milestone issues from **`Backlog`** → **`Todo`**.
2. **Human Checkpoint 2 (Downstream — Live Playtest & Release Approval)**: Every non-docs merge to `main` (merged autonomously by `team-lead` after `team-tester` QA sign-off and 3-pillar audit) deploys automatically to [`https://thanh-ha-nguyen.github.io/NgoaLongWeb3D/`](https://thanh-ha-nguyen.github.io/NgoaLongWeb3D/) via [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml). Once a milestone's issues are done, `release-manager` prepares `release/vX.Y.Z` (full E2E, version/CHANGELOG/ROADMAP bump, up to **3 curated `1280×720` screenshots**, draft release notes) and waits for **Human Checkpoint 2**, satisfied by ANY of:
   - Merging the `release/vX.Y.Z` PR,
   - Posting an `APPROVED` review or explicit positive/go-ahead feedback comment on the `release/vX.Y.Z` PR, or
   - Explicitly approving in chat.

_(Note: In `NgoaLongWeb3D-GameAssets`, the on-demand `artist` skill retains its separate Meshy credit-spend and live 3D preview gates.)_

### Guardrails Across All Agents

1. **Requirements First, Gameplay-Only 2D Research**: The Product Owner files only user-requested and user-approved issues. When enriching them with 2D references, it investigates in-game mechanics only (buildings, resource loops, generals, formations, combat, campaigns, PvE modes like _Tháp Thí Luyện_, _Quán Rượu_, _Quốc Gia_). Account creation, ZingID login, account management, and billing/top-up are strictly out of scope.
   - **Local Session Mode**: Inspect live gameplay inside an already-authenticated test-account browser session.
   - **Remote / Fallback Mode**: Research public _Ngọa Long VNG_ gameplay wikis/guides, inspect uploaded screenshots, and audit gaps against `src/game/` and `docs/ROADMAP.md`.
2. **Cross-Agent Discussion & Universal Escalation**: `team-lead`, `product-owner`, `developer`, `team-tester`, and `release-manager` discuss expectation or specification gaps directly in PR/issue comments (or agent messages in team sessions). **Any agent** may escalate to the user (`Backlog` + `status:blocked` + concise options and recommendation) whenever agents cannot reach agreement or hit an external blocker.
3. **Documentation Language**: All GitHub Epics, Feature / Enhancement / Bug Issues, product specs, PRs, test plans, art specs, and release notes are authored in **English engineering specs with Vietnamese in-game terms** (e.g., `Thành Chính`, `Ngư Lân Trận`, `Tháp Thí Luyện`). In-game UI remains strictly monolingual configurable (`vi` default / `en`) via [`src/game/i18n.ts`](../src/game/i18n.ts).
4. **Git Hygiene & Conventional Commits**:
   - Never commit directly to `main`; always use branches: `chore/<slug>`, `docs/<slug>`, `feat/issue-<N>-<slug>`, `fix/issue-<N>-<slug>`, or `release/vX.Y.Z`.
   - Use stacked PRs when building sequentially on an unmerged prerequisite branch so each PR diff remains clean.
   - All commits follow Conventional Commits (`feat(...)`, `fix(...)`, `chore(...)`, `docs(...)`, `test(...)`).
   - Repository uses **SHA-256 Git objects** (`--object-format=sha256`).
5. **Sequential Workspace Edits**: Only run one write-enabled subagent at a time when sharing the workspace (`Workspace: 'inherit'`).
6. **Mandatory Verification Gate**:
   - **PR Gate (code/scene/UI changes)**: `pnpm format && pnpm test && pnpm check && pnpm build`, plus targeted Playwright E2E for the PR's new/affected spec(s) (`pnpm exec playwright test tests/e2e/<spec>.spec.ts`).
   - **Docs-Only PR Gate** (`*.md`, `docs/**`, `.github/ISSUE_TEMPLATE/**`): `pnpm format && pnpm format:check`.
   - **Release Gate**: Full `pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e` locally and via [`.github/workflows/e2e-release.yml`](../.github/workflows/e2e-release.yml), plus up to **3 curated `1280×720` screenshots** (no video recording).

---

## 3. GitHub Label Taxonomy

| Category     | Labels                                                                                            |
| :----------- | :------------------------------------------------------------------------------------------------ |
| **Type**     | `type:epic`, `type:feature`, `type:enhancement`, `type:bug`                                       |
| **Role**     | `role:product-owner`, `role:developer`, `role:tester`, `role:team-lead`, `role:release`           |
| **Area**     | `area:3d-lod`, `area:citadel`, `area:campaign`, `area:combat`, `area:ui`                          |
| **Priority** | `priority:critical`, `priority:high`, `priority:normal`, `priority:low`                           |
| **Status**   | `status:needs-triage`, `status:ready`, `status:in-progress`, `status:in-review`, `status:blocked` |
| **Phase**    | `phase:developer`, `phase:tester`                                                                 |

> **Priority Queue Rule**: Across the autonomous board-driven workflow, `priority:critical` → `priority:high` → `priority:normal` → `priority:low` drives pickup order before issue type — `priority:critical` is always picked up first, ahead of lower-priority bugs or features.

### Native GitHub Issue Status & Project Board Sync

[`.github/workflows/issue-intake.yml`](../.github/workflows/issue-intake.yml) and the **Ngoa Long Web 3D** Project board (`https://github.com/users/thanh-ha-nguyen/projects/1`) keep GitHub's native **Status** dropdown, Project board columns, `status:*` labels, and live `phase:*` labels in sync:

| GitHub Issue / Board Status | Category    | Synced Label          | Meaning                                                                                                               |
| :-------------------------- | :---------- | :-------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| **Backlog**                 | `backlog`   | `status:needs-triage` | Unscheduled / future-milestone issue, missing 3D GLB dependency, blocked escalation (`status:blocked`), or paused WIP |
| **Todo**                    | `planned`   | `status:ready`        | Queued for the agent team (promoted by `release-manager` from active `ROADMAP.md` milestone; clears `status:blocked`) |
| **In progress**             | `started`   | `status:in-progress`  | Claimed by an agent on a branch or active **Draft PR** (`phase:developer` / `phase:tester`)                           |
| **In review**               | `started`   | `status:in-review`    | Ready PR (`gh pr ready`) with `team-tester` QA sign-off awaiting `team-lead` 3-pillar audit & merge; `phase:*` clear  |
| **Done**                    | `completed` | — (closed)            | PR merged / issue closed; `issue-intake.yml` strips all `status:*`, `status:blocked`, `phase:*`                       |

- **Board Auto-Add Scope**: The Project board uses GitHub's built-in `Auto-add to project` workflow filtered by `is:issue -label:type:epic`, keeping Features, Enhancements, and Bugs automatically tracked while linked PRs appear inside each issue card and Epics remain off the Kanban board.
- **Live Phase Badges**: While an issue is **`In progress`**, Developer (`developer`) transitions `phase:developer` → `phase:tester` on completion, Tester (`team-tester`) promotes verified PRs (`gh pr ready` → `In review`, stripping `phase:*`) or bounces defects to `phase:developer`, and `team-lead` either merges **`In review`** PRs to `main` or bounces gaps back to **`In progress`** (`phase:developer` / `phase:tester`, always updating native status to `"In progress"` **before** adding `phase:*`). Moving an issue out of **`In progress`** automatically strips `phase:*` labels via `issue-intake.yml`.
- **Board Drag Controls**: Users can still drag any **`In progress`** card back to **`Backlog`** to pause work (clearing `phase:*` until moved back to **`Todo`** or **`In progress`**), or manually promote a card to **`Todo`** anytime as an override.

### Intake Classification ([`issue-intake.yml`](../.github/workflows/issue-intake.yml))

- **Bug issues** (`type:bug`, `bug`, or `[Bug]` titles) automatically move to **`Todo`** (`status:ready`) with `type:bug` and `role:developer` (defaulting to `priority:high` if unset). User-reported bugs are filed by the Product Owner (`role:product-owner`); QA defects by `team-tester` (`role:tester`); release-gate regressions by `release-manager` (`role:release`).
- **Features & Enhancements** start in **`Backlog`** (`status:needs-triage`) and are promoted to **`Todo`** by `release-manager` once approved in `docs/ROADMAP.md` and scoped into the active milestone (**Human Checkpoint 1**). Issues opened with GitHub's generic `enhancement` label and no `type:*` label are normalized to `type:enhancement` + `role:product-owner`.
- **Checkpoint Boundaries**: `product-owner` and `release-manager` may auto-merge green inter-agent docs/plan PRs (`docs/**`), and `team-lead` autonomously merges QA-verified code PRs, but agents **never** add unapproved scope (**Checkpoint 1**) and **never** merge `release/vX.Y.Z`, cut tags, push `release-media`, or publish GitHub Releases without **Checkpoint 2** approval.

---

## 4. Operating the Team in Antigravity

To run the team in a new Antigravity conversation:

1. **Define the 5 team subagents** (using `define_subagent` with `enable_write_tools: true`) pointing each role to `AGENTS.md`, `docs/AGENT_TEAM.md`, and its respective skill file (`.agents/skills/product-owner/SKILL.md`, `.agents/skills/release-manager/SKILL.md`, `.agents/skills/developer/SKILL.md`, `.agents/skills/team-tester/SKILL.md`, or `.agents/skills/team-lead/SKILL.md`).
2. **Run sequentially** via `invoke_subagent` (`Model: "inherit"`, `Workspace: "inherit"`):
   - **Planning phase**: invoke `product_owner` to brainstorm requirements with the user (**Human Checkpoint 1**), file approved issues, and auto-merge its green `docs/<slug>` PR (`docs/ROADMAP.md` / `docs/specs/*.md`), then invoke `release_manager` to scope Milestones, auto-merge `docs/releases/vX.Y.Z-plan.md`, and promote active-milestone issues to **`Todo`**.
   - **Implementation, QA & Lead Review phase** (zero human checkpoints; keep features needing new 3D models in **`Backlog`** until their asset PR is merged in `NgoaLongWeb3D-GameAssets` `main`): invoke `developer` (implements + unit tests + Draft PR → `phase:tester`), `team_tester` (test plan + E2E + QA sign-off → `gh pr ready` + `In review`), and `team_lead` (audits code quality, test rigor, and PO requirement fidelity; discusses/bounces gaps or autonomously merges to `main`, deploying GitHub Pages).
   - **Release phase**: invoke `release_manager` to prepare `release/vX.Y.Z` (full `pnpm test:e2e` + `e2e-release.yml`, version/CHANGELOG/ROADMAP bump, and up to `3` curated `1280×720` screenshots), pause for **Human Checkpoint 2** (Playtest & PR Merge / `APPROVED` review / positive feedback comment / chat approval), and then tag `vX.Y.Z`, push screenshots to `release-media`, publish the GitHub Release, and close the Milestone.
