---
name: publish-release
description: Capture up to 3 curated 1280x720 release screenshots, run the Visual Quality Gate, cut a SemVer tag, push media to release-media, and publish a GitHub Release/Pre-release for NgoaLongWeb3D.
---

# Publish Release (`publish-release`)

**No `.mp4`/`.gif` video recording** — use at most **3 curated `1280×720` PNG screenshots** per release.

## 1. Prerequisites

- Clean `main` / `release/vX.Y.Z` passing `pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e`.
- Vite server running at `http://127.0.0.1:5173` (`pnpm dev` or `pnpm preview`), Playwright Chromium (`pnpm exec playwright --version`), `gh auth status`.
- Scratch dir **outside** the repo (e.g., `/tmp/ngoalong-release-vX.Y.Z`).

## 2. Capture ≤ 3 Curated Screenshots (`1280×720`)

Cover all shipped milestone items in ≤ 3 shots (e.g., `1-citadel.png`, `2-feature-or-modal.png`, `3-battle-or-cutscene.png`). Capture via a Playwright Chromium script in the scratch dir (`viewport: { width: 1280, height: 720 }`, WebGL enabled), wait for `<canvas>` frames + HUD, assert `consoleErrors.length === 0` and `pageErrors.length === 0`, and save as `ngoalong-web3d-vX.Y.Z-<n>-<slug>.png`.

## 3. Visual Quality Gate

Inspect **every** PNG via `read_file`: crisp `1280×720` `high`-LOD rendering, legible `<sprite>` labels, zero clipped/overlapping HUD, strictly monolingual UI (`vi` or `en`), all milestone highlights covered, and `consoleErrors: []` / `pageErrors: []`.

## 4. Cut SemVer Tag

Confirm clean `git status --short` (no PNGs/scratch in repo):

- **PR-protected `main`**: Branch `release/v0.X.0` with updated `README.md`, `docs/ROADMAP.md`, `docs/releases/v0.X.0-plan.md`, run `pnpm exec commit-and-tag-version --skip.tag --release-as 0.X.0`, push, open PR (`--label "role:release"`). After `CI` + `Release E2E` pass and **Human Checkpoint 2** is approved, merge, then:
  ```bash
  git switch main && git pull --ff-only origin main
  git tag -a v0.X.0 -m "chore(release): v0.X.0" && git push origin v0.X.0
  ```
- **Direct-push `main`**: `pnpm exec commit-and-tag-version --release-as 0.X.0 && git push --follow-tags origin main`.

Confirm `CI` (`ci.yml`) and `Release E2E` (`e2e-release.yml`) pass via `gh run list --limit 5`.

## 5. Push to `release-media` & Publish

Hosts binaries on the isolated `release-media` orphan branch (avoids `uploads.github.com` 401s and keeps `main` clean). Pass `--object-format=sha256` if creating `release-media` from scratch.

```bash
OUT_DIR=/tmp/ngoalong-release-v0.X.0; VER=v0.X.0; TMP_MEDIA=/tmp/ngoalong-release-media
rm -rf "$TMP_MEDIA"
gh repo clone thanh-ha-nguyen/NgoaLongWeb3D "$TMP_MEDIA" -- --branch release-media --single-branch --depth 1
mkdir -p "$TMP_MEDIA/$VER" && cp "$OUT_DIR"/ngoalong-web3d-"$VER"-*.png "$TMP_MEDIA/$VER/"
git -C "$TMP_MEDIA" add "$VER/" && git -C "$TMP_MEDIA" commit -m "chore(media): add $VER release screenshots" && git -C "$TMP_MEDIA" push origin release-media
rm -rf "$TMP_MEDIA"

gh release create "$VER" --prerelease --title "$VER — <Release Title>" --notes-file "$OUT_DIR/release-notes.md"
gh release view "$VER" --json tagName,name,isPrerelease,url
```

Embed links as `![<Caption>](https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/blob/release-media/<ver>/<filename>.png?raw=true)` and share the published URL.
