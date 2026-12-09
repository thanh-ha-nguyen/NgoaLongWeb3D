# NgoaLongWeb3D

[![CI](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/actions/workflows/ci.yml)

A 3D Three Kingdoms strategy web game inspired by Ngọa Long VNG, built with Vite, React, TypeScript, and React Three Fiber (Three.js).

## Tech Stack

- **Runtime & Build**: Vite + React 19 + TypeScript
- **3D Engine**: Three.js + `@react-three/fiber` + `@react-three/drei`
- **Package Manager**: `pnpm`
- **Code Quality**: Oxlint + Prettier + EditorConfig + Husky + lint-staged
- **Commits & Releases**: Conventional Commits (`commitlint`) + Semantic Versioning (`commit-and-tag-version`)

## Getting Started

```bash
pnpm install
pnpm dev
```

## Available Scripts

- `pnpm dev` — Start the Vite development server
- `pnpm build` — Run TypeScript project build and bundle production assets
- `pnpm typecheck` — Type-check without emitting files
- `pnpm lint` — Lint the codebase with Oxlint (`--deny-warnings`)
- `pnpm format` — Format all files with Prettier
- `pnpm format:check` — Verify formatting without modifying files
- `pnpm check` — Run typecheck, lint, and format checks together
- `pnpm preview` — Preview the production build locally
- `pnpm release` — Bump SemVer version, update `CHANGELOG.md`, and create a git tag
- `pnpm release:dry` — Preview the next semantic version bump without writing changes

## Workflow Conventions

### Conventional Commits

All commit messages are validated by `commitlint` via the `.husky/commit-msg` hook (and in GitHub Actions CI on pull requests):

- `feat(scene): add barracks upgrade tier` → bumps **minor** (`0.X.0`)
- `fix(camera): clamp orbit polar angle` → bumps **patch** (`0.0.X`)
- `feat!: overhaul combat state schema` (or `BREAKING CHANGE:` footer) → bumps **major** (`X.0.0`)
- `chore`, `docs`, `refactor`, `style`, `test`, `perf`, `build`, `ci`

### Semantic Versioning & Releases

The project starts at `0.1.0` following [SemVer 2.0.0](https://semver.org/). To cut a release:

```bash
pnpm release:dry   # Preview version bump and changelog
pnpm release       # Bump package.json, update CHANGELOG.md, commit & tag
git push --follow-tags origin main
```

### Code Styling Enforcement

- `.husky/pre-commit` automatically runs `lint-staged` (`oxlint --deny-warnings` + `prettier --write`) and `pnpm typecheck` before every commit.
- `.editorconfig` and `.prettierrc` define consistent indentation, quotes, line endings, and formatting across editors.
