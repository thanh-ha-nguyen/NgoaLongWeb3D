# NgoaLongWeb3D

[![CI](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/actions/workflows/ci.yml)
[![Plugin CI](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/actions/workflows/plugin-ci.yml/badge.svg?branch=main)](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/actions/workflows/plugin-ci.yml)

A 3D Three Kingdoms strategy web game inspired by **Ngọa Long VNG** (`https://idngoalong.zing.vn/`), built with Vite, React 19, TypeScript 7, and React Three Fiber (Three.js).

[![NgoaLongWeb3D v0.3.0 Demo](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/blob/release-media/v0.3.0/ngoalong-web3d-v0.3.0-preview.gif?raw=true)](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/releases/tag/v0.3.0)

> **[Play Live on GitHub Pages](https://thanh-ha-nguyen.github.io/NgoaLongWeb3D/)** · **[v0.3.0 Pre-release](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/releases/tag/v0.3.0)** · **[Watch Full 1280×720 H.264 Showcase (`ngoalong-web3d-v0.3.0-demo.mp4`)](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/blob/release-media/v0.3.0/ngoalong-web3d-v0.3.0-demo.mp4)**

## Gameplay & Features (`v0.3.0`)

- **4-Season Living 3D Citadel & Multi-LOD Resource System**: Spring cherry blossoms, Summer pollen, Autumn maple leaves, and Winter snowfall with procedural surface textures (`256×256` High / `128×128` Medium / flat-shaded Low via `src/scene/lod.ts` & `docs/ART_LOD_SPEC.md`), scaled geometry segments, flanker squad density (`4` / `2` / `1`), drifting sky clouds, lanterns, chimney smoke, patrolling guards, smooth focus camera glide, and construction upgrade bursts.
- **6 Interactive Citadel Buildings**:
  - **Thành Chính (Main Keep)**: Silver tax collection (`Trưng Thu`) and global level-cap hub (`Lv.10 → 20 → 30 → 40` via boss clears).
  - **Thao Trường (Training Ground)**: Recruit & train generals, manage gear/troop replenishment, and configure 3×3 formations (`8` classic formations).
  - **Doanh Trại (Barracks)**: Soldier reserves (`Lính Dự Bị`), seasonal militia claims, and squad replenishment.
  - **Cửa Hiệu (Armory & Shop)**: Buy, enhance (`Cường Hóa`), equip (`6` slots), and sell rarity-tiered gear.
  - **Phủ Sách Lược (Strategy Hall)**: Upgrade passive battle technologies (`Khoa Kỹ`) and formation tiers.
  - **Chợ & Kho Lương (Market & Granary)**: Seasonal grain trading across fluctuating market prices.
- **Turn-Based 3×3 Combat, Battle HUD Polish & Faction Cut-Scenes**: 5 countering troop classes (`Bộ > Thương > Kỵ > Bộ`, `Thương > Cung 1.5×`, `Quan Văn`), 3 damage channels (`Vật Công`, `Chiến Pháp`, `Mưu Công`) with channel-specific 3D VFX & damped camera shake, 3 rotating Hero Skill Cut-scene styles at `Sĩ Khí ≥ 100` (`Imperial Close-up`, `Dynamic Orbit Strike`, `Calligraphy Slash`, interruptible via click/`Space`) featuring Three Kingdoms faction crests (`Thục / Ngụy / Ngô / Quần` + Boss seals), an in-battle quick-mute button (`#battle-mute-btn`), and a collapsible round-by-round **Chiến Báo** battle log drawer.
- **Bundle Code-Splitting & Fast Boot**: Vite/Rolldown manual chunking (`react-vendor`, `three-core`, `three-render`, `r3f-ecosystem`) and `React.lazy()` scene/modal boundaries keeping every chunk strictly under `500 kB` alongside a non-blocking `jade-ink` WebGL loading shell.
- **Language, Graphics Presets & Procedural Web Audio (`Cài Đặt` / `Settings`)**: Monolingual UI supporting **Tiếng Việt** (default) and **English**, persisted `Cao / Trung Bình / Thấp` (`High / Medium / Low`) graphics quality tiers, configurable cut-scene modes, and a zero-asset synthesized Web Audio SFX & ambience engine with master volume + independent mute controls.

## Tech Stack

- **Runtime & Build**: Vite 8 + React 19 + TypeScript 7 (`erasableSyntaxOnly`, `verbatimModuleSyntax`)
- **3D Engine**: Three.js + `@react-three/fiber` + `@react-three/drei`
- **Audio & Storage**: Native Web Audio API synthesizer (`src/game/audio.ts`) + browser `localStorage`
- **Package Manager & Testing**: `pnpm` + Node native test runner (`21` unit tests in `tests/game.test.ts`) + Playwright E2E (`14` WebGL/UI specs in `tests/e2e/`)
- **Code Quality**: Oxlint (`--deny-warnings`) + Prettier + EditorConfig + Husky + lint-staged
- **Commits & Releases**: Conventional Commits (`commitlint`) + Semantic Versioning (`commit-and-tag-version`)

## Getting Started

```bash
pnpm install
pnpm dev
```

## Available Scripts

- `pnpm dev` — Start the Vite development server
- `pnpm build` — Run TypeScript build (`tsc -b`) and bundle production assets into `dist/`
- `pnpm test` — Run unit tests (`node --test tests/game.test.ts`)
- `pnpm test:e2e` — Run Playwright end-to-end browser tests across 3D scenes & UI (`tests/e2e/`)
- `pnpm typecheck` — Type-check without emitting files (`tsc -b --noEmit`)
- `pnpm lint` — Lint the codebase with Oxlint (`--deny-warnings`)
- `pnpm format` — Format all files with Prettier
- `pnpm format:check` — Verify formatting without modifying files
- `pnpm check` — Run `typecheck`, `lint`, and `format:check` together
- `pnpm preview` — Preview the production build locally
- `pnpm release` — Bump SemVer version, update `CHANGELOG.md`, and create a git tag (under `0.x.y`, use `pnpm exec commit-and-tag-version --release-as X.Y.Z` for minor releases)
- `pnpm release:dry` — Preview the next semantic version bump without writing changes
- `pnpm release:first` — Bootstrap initial SemVer changelog/tag

## Workflow Conventions & Notes

- **Quality Gate**: GitHub Actions CI (`.github/workflows/ci.yml`) runs fast verification on Ready PRs and `main` (skipping Draft PRs until `ready_for_review`, taking a docs-only fast path of `commitlint` + `pnpm format:check` when only `*.md`, `docs/**`, or `.github/ISSUE_TEMPLATE/**` change, and running `pnpm test`, `pnpm check`, `pnpm build` for code changes). The full Playwright E2E regression suite runs in `.github/workflows/e2e-release.yml` on `release/**` branches, `v*` tags, and manual `workflow_dispatch`. Local `.husky/pre-commit` runs `lint-staged` (`oxlint --deny-warnings` + `prettier --write`) and `pnpm typecheck`.
- **GitHub Pages Deployment**: `.github/workflows/deploy-pages.yml` automatically deploys `main` (excluding docs-only pushes) to [`https://thanh-ha-nguyen.github.io/NgoaLongWeb3D/`](https://thanh-ha-nguyen.github.io/NgoaLongWeb3D/) as a live playtest checkpoint, and can also be triggered manually via `workflow_dispatch`.
- **SHA-256 Git Repository**: This repository uses SHA-256 Git objects (`GIT_DEFAULT_HASH: sha256` in CI; pass `--object-format=sha256` when initializing local worktrees/orphan branches).
- **Release Media Hosting**: Curated `1280×720` release screenshots (`<= 3` per release) live on the isolated [`release-media`](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/tree/release-media) orphan branch so `main` stays lightweight.

## Documentation & Agent Workflows

- **[Agent Team Charter](./docs/AGENT_TEAM.md)** — 5-agent workflow (`product_owner`, `release_manager`, `developer`, `tester`, `team_lead`), issue/PR templates, and streamlined 2-checkpoint approval flow
- **[Architecture Guide](./docs/ARCHITECTURE.md)** — Module breakdown, data flow, combat/progression invariants, and extension registries
- **[Post-MVP Roadmap](./docs/ROADMAP.md)** — Shipped milestones (`v0.1.0`, `v0.2.0`) and planned `v0.3.0+` enhancements
- **[Workspace Rules](./AGENTS.md)** — Always-on conventions for contributors and AI agents
- **[Game Studio Team Plugin](./.agents/plugins/game-studio-team/)** — 5 custom role agents (`product-owner`, `release-manager`, `developer`, `tester`, `team-lead`), 7 verb-named workflow skills, glob-scoped rules, shared board scripts, and git safety hooks (`pnpm validate:plugins`)
