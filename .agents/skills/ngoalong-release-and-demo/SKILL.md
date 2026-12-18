---
name: ngoalong-release-and-demo
description: Use when capturing up to 3 curated 1280x720 release screenshots, cutting a semantic version release, pushing screenshot media to the release-media orphan branch, or publishing a GitHub Release/Pre-release for NgoaLongWeb3D.
---

# NgoaLongWeb3D Release Screenshots & Publishing Workflow

Follow this runbook to capture up to **3 curated `1280×720` screenshots** showcasing a release, cut a clean semantic version release, host screenshots on the isolated `release-media` orphan branch, and publish a GitHub Release / Pre-release. **Do not record videos (`.mp4` / `.gif`)** — screenshots keep release verification lightweight, portable across macOS/Linux, and credit-efficient.

## 1. Prerequisites

1. Clean `main` (or `release/vX.Y.Z`) working tree passing the full release gate: `pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e`.
2. Running Vite dev or preview server on `http://127.0.0.1:5173` (e.g., `pnpm dev --host 127.0.0.1 --port 5173`, or `pnpm preview --host 127.0.0.1 --port 5173`).
3. Playwright Chromium installed (`pnpm exec playwright --version`) and `gh` CLI authenticated (`gh auth status`).
4. Choose a scratch output directory **outside** the git repository (for example `/tmp/ngoalong-release-vX.Y.Z` or `<Artifact Directory Path>/scratch`). Never write scratch scripts or PNGs inside the workspace.

## 2. Capture Up to 3 Curated `1280×720` Release Screenshots

Choose **at most 3 screenshots** per release so every image pulls maximum weight and together the set covers **all shipped milestone items**:

1. **Plan the 3 Shots Deliberately** (example allocation — adapt to the release's shipped features):
   - **Shot 1 (`ngoalong-web3d-vX.Y.Z-1-citadel.png`)**: `1280×720` High-LOD 3D `Thành Chính` Citadel overview showing new buildings, seasonal landmarks, or UI/HUD additions clearly framed with zero clipped labels.
   - **Shot 2 (`ngoalong-web3d-vX.Y.Z-2-feature-or-modal.png`)**: `1280×720` showcase of the milestone's flagship progression/economy/PvE screen (e.g., `Quán Rượu`, `Tẩy Luyện`, `Tháp Thí Luyện`, or Faction allegiance) in crisp monolingual `vi` (default) or `en`.
   - **Shot 3 (`ngoalong-web3d-vX.Y.Z-3-battle-or-cutscene.png`)**: `1280×720` 3D Battle Arena / Hero Skill Cut-scene / Victory screen highlighting new squads, banners, VFX, or Battle HUD updates.
2. **Capture With Playwright at `1280×720`**:
   - Launch Playwright Chromium (`viewport: { width: 1280, height: 720 }`, WebGL enabled) against `http://127.0.0.1:5173/` using a one-off script in `/tmp` or `<Artifact Directory Path>/scratch/` (never inside the git repo).
   - Attach `page.on('console', ...)` and `page.on('pageerror', ...)` listeners and assert `consoleErrors.length === 0` and `pageErrors.length === 0`.
   - Wait for `<canvas>` render stabilization (`requestAnimationFrame` frames + visible HUD), drive the 1–3 curated scenarios, and save at most 3 PNGs into `<out-dir>`:
     - `<out-dir>/ngoalong-web3d-vX.Y.Z-1-<slug>.png`
     - `<out-dir>/ngoalong-web3d-vX.Y.Z-2-<slug>.png`
     - `<out-dir>/ngoalong-web3d-vX.Y.Z-3-<slug>.png`
   - Do **not** capture `.mp4` videos, `.gif` animations, or more than `3` release screenshots.

## 3. Mandatory Visual Quality Gate

Inspect **every** generated screenshot (up to `3` PNGs) in `<out-dir>/` via `read_file` before uploading or referencing it:

1. Verify `1280×720` crisp 3D rendering (`high` LOD), legible HiDPI `<sprite>` labels, and zero overlapping or clipped HUD overlays.
2. Confirm strictly monolingual UI (`vi` default or `en`, zero mixed `Vi · En` pairings).
3. Confirm all shipped milestone highlights are visibly represented across the ≤ 3 chosen screenshots.
4. Confirm `consoleErrors: []` and `pageErrors: []` during capture.

## 4. Cut SemVer Tag & Push `main`

Confirm `git status --short` is clean (zero `.png` or scratch files in the repository).

- **If `main` requires Pull Requests (GitHub Ruleset active)**:
  1. Branch `release/v0.X.0` from `origin/main` (alongside updated `README.md`, `docs/ROADMAP.md`, and `docs/releases/v0.X.0-plan.md`).
  2. Bump `package.json` and `CHANGELOG.md` without tagging yet:
     ```bash
     pnpm exec commit-and-tag-version --skip.tag --release-as 0.X.0
     git push -u origin release/v0.X.0
     gh pr create --base main --head release/v0.X.0 --title "chore(release): prepare v0.X.0 pre-release" --label "role:release" --body "..."
     ```
  3. After both `CI` (`.github/workflows/ci.yml`) and `Release E2E` (`.github/workflows/e2e-release.yml`) pass and **Human Checkpoint 2** is approved, merge `release/v0.X.0` into `main`, pull `main`, and create + push the annotated tag on the merged `main` commit before running `gh release create`:
     ```bash
     git switch main && git pull --ff-only origin main
     git tag -a v0.X.0 -m "chore(release): v0.X.0"
     git push origin v0.X.0
     ```
- **If `main` allows direct release pushes**:
  ```bash
  # Under 0.x.y, pass --release-as 0.X.0 for intentional minor releases
  pnpm exec commit-and-tag-version --release-as 0.X.0
  git push --follow-tags origin main
  ```

Verify both `CI` (`ci.yml`) and `Release E2E` (`e2e-release.yml`, triggered automatically on `release/v0.X.0` branch push and `v0.X.0` tag push) pass via `gh run list --limit 5`.

## 5. Host Screenshots on `release-media` & Publish Release

> **Remote VM Proxy Note**: In sandboxed remote environments where binary uploads to `uploads.github.com` fail with `HTTP 401: Bad credentials`, host release screenshots on the isolated `release-media` orphan branch (keeping `main` binary-free) and publish release notes via `api.github.com` (`gh release create` without binary file arguments).

Update `release-media` in `/tmp` while preserving previous versions' folders (copying at most 3 PNG files for `$VER`):

```bash
OUT_DIR=/tmp/ngoalong-release-v0.X.0
VER=v0.X.0
TMP_MEDIA=/tmp/ngoalong-release-media
rm -rf "$TMP_MEDIA"

gh repo clone thanh-ha-nguyen/NgoaLongWeb3D "$TMP_MEDIA" -- --branch release-media --single-branch --depth 1
mkdir -p "$TMP_MEDIA/$VER"
cp "$OUT_DIR"/ngoalong-web3d-"$VER"-*.png "$TMP_MEDIA/$VER/"

git -C "$TMP_MEDIA" add "$VER/"
git -C "$TMP_MEDIA" commit -m "chore(media): add $VER release screenshots"
git -C "$TMP_MEDIA" push origin release-media
rm -rf "$TMP_MEDIA"
```

Note: If creating `release-media` from scratch, pass `--object-format=sha256` to `git init` to match this repository's SHA-256 object store.

Create the GitHub Release / Pre-release embedding the ≤ 3 `release-media` screenshot links (`![<Caption>](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/blob/release-media/<ver>/<filename>.png?raw=true)`):

```bash
gh release create "$VER" --prerelease \
  --title "$VER — <Release Title>" \
  --notes-file "$OUT_DIR/release-notes.md"

gh release view "$VER" --json tagName,name,isPrerelease,url
```

Finally, share the published release URL with the user.
