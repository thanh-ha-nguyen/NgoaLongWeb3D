---
name: ngoalong-release-and-demo
description: Use when recording a 1280×720 3D gameplay demo MP4 and highlight GIF, cutting a semantic version release, pushing demo media to the release-media orphan branch, or publishing a GitHub Release/Pre-release for NgoaLongWeb3D.
---

# NgoaLongWeb3D Demo Recording & Release Workflow

Follow this runbook to record a verified `1280×720` demo showcase, cut a clean semantic version release, host media on the isolated `release-media` branch, and publish a GitHub Release / Pre-release.

## 1. Prerequisites

1. Clean `main` working tree passing the full release gate: `pnpm format && pnpm test && pnpm check && pnpm build && pnpm test:e2e` (the full E2E regression suite runs in the release phase).
2. Running Vite dev server on `http://127.0.0.1:5173` (e.g., `pnpm dev --host 127.0.0.1 --port 5173`).
3. Tools on PATH: `ffmpeg` (`x11grab` support), `Xvfb`, `/usr/bin/google-chrome`, and `gh` (`gh auth status` active).
4. Choose a scratch output directory **outside** the git repository (for example `/tmp/ngoalong-demo` or `<Artifact Directory Path>/scratch`).

## 2. Record the `1280×720` Showcase MP4 & Highlight GIF

Run the bundled recorder [`scripts/record-demo.mjs`](./scripts/record-demo.mjs):

```bash
node .agents/skills/ngoalong-release-and-demo/scripts/record-demo.mjs \
  --version vX.Y.Z \
  --out-dir /path/to/scratch
```

Options:

- `--version` (required): Release tag prefix for output filenames (e.g., `v0.3.0`).
- `--out-dir` (required): External directory for `.mp4`, `.gif`, `verify_frames/`, and `demo-meta.json`.
- `--url` (optional): Game URL (default `http://127.0.0.1:5173/`).
- `--display` (optional): Dedicated Xvfb display (default `:97` — never touch `:99`).
- `--port` (optional): Chrome DevTools port (default `9223`).

Why the script works reliably on headless VMs:

- Pre-seeds Chrome `Default/Preferences` and `--disable-features=Translate,TranslateSubFrames,LanguageDetection` so Chrome's Translate bubble never covers the top-right HUD.
- Uses `Xvfb` + `ffmpeg -f x11grab` (`-fflags nobuffer -use_wallclock_as_timestamps 1 -tune zerolatency`) synchronized by `waitPaint()` (`requestAnimationFrame`) so WebGL never stalls CDP screenshot queues.
- Captures a 1:1 `5.6s` animated preview GIF (`720px`, 12fps, 2-pass `palettegen`/`paletteuse`), then time-compresses the full capture to `30fps` H.264 `+faststart` (`~45–50s`, ending cleanly on the Victory report).

## 3. Mandatory Visual Quality Gate

Inspect the generated verification images inside `<out-dir>/verify_frames/` with `view_file` before committing or uploading:

1. `contact_sheet.png` — Full timeline montage showing 4-season Citadel, Main Keep upgrade burst, Settings, Formation, Campaign, Hero Skill Cut-scenes, and Victory.
2. `sample_4_cutscene1.png` / `sample_5_cutscene2.png` — Crisp Hero Skill Cut-scene overlay and channel VFX with no HUD overlap.
3. `final_30fps_victory.png` — Clean `CHIẾN THẮNG! · VICTORY` report card at the end of the `30fps` MP4.
4. `gif_sample_1.png` & `gif_sample_2.png` — Confirm the `.gif` splices both the Citadel and a Hero Skill Cut-scene.
5. Verify `consoleErrors: []` and dimensions `1280x720` (`h264`, `30/1`) in `<out-dir>/demo-meta.json`.

## 4. Cut SemVer Tag & Push `main`

Confirm `git status --short` is clean (zero media/scratch files in the repo).

- **If `main` requires Pull Requests (GitHub Ruleset active)**:
  1. Branch `release/v0.X.0` from `main` (alongside any updated `README.md`, `docs/ROADMAP.md`, or release-plan status docs).
  2. Bump `package.json` and `CHANGELOG.md` without tagging yet:
     ```bash
     pnpm exec commit-and-tag-version --skip.tag --release-as 0.X.0
     git push -u origin release/v0.X.0
     gh pr create --base main --head release/v0.X.0 --title "chore(release): prepare v0.X.0 pre-release" --label "role:release" --body "..."
     ```
  3. After both `CI` (`.github/workflows/ci.yml`) and `Release E2E` (`.github/workflows/e2e-release.yml`) pass and the human merges `release/v0.X.0` into `main`, pull `main` and create + push the annotated tag on the merged `main` commit before running `gh release create`:
     ```bash
     git checkout main && git pull --ff-only origin main
     git tag -a v0.X.0 -m "chore(release): 0.X.0"
     git push origin v0.X.0
     ```
- **If `main` allows direct release pushes**:
  ```bash
  # Under 0.x.y, pass --release-as 0.X.0 for intentional minor releases
  pnpm exec commit-and-tag-version --release-as 0.X.0
  git push --follow-tags origin main
  ```

Verify both `CI` (`ci.yml`) and `Release E2E` (`e2e-release.yml`, triggered automatically on `release/v0.X.0` branch push and `v0.X.0` tag push) pass via `gh run list --limit 5`.

## 5. Host Media on `release-media` & Publish Release

> **Remote VM Proxy Note**: In sandboxed remote environments where binary uploads to `uploads.github.com` fail with `HTTP 401: Bad credentials`, host release media on the isolated `release-media` orphan branch (keeping `main` binary-free) and publish release notes via `api.github.com` (`gh release create` without binary file arguments).

Update `release-media` in `/tmp` while preserving previous versions' folders:

```bash
OUT_DIR=/path/to/scratch
VER=v0.X.0
TMP_MEDIA=/tmp/ngoalong-release-media
rm -rf "$TMP_MEDIA"

gh repo clone thanh-ha-nguyen/NgoaLongWeb3D "$TMP_MEDIA" -- --branch release-media --single-branch --depth 1
mkdir -p "$TMP_MEDIA/$VER"
cp "$OUT_DIR/ngoalong-web3d-$VER-demo.mp4" "$TMP_MEDIA/$VER/"
cp "$OUT_DIR/ngoalong-web3d-$VER-preview.gif" "$TMP_MEDIA/$VER/"

git -C "$TMP_MEDIA" add "$VER/"
git -C "$TMP_MEDIA" commit -m "chore(media): add $VER demo video and preview gif"
git -C "$TMP_MEDIA" push origin release-media
rm -rf "$TMP_MEDIA"
```

Note: If creating `release-media` from scratch, pass `--object-format=sha256` to `git init` to match this repository's SHA-256 object store.

Create the GitHub Release / Pre-release embedding the `release-media` GIF & MP4 links (`https://github.com/thanh-ha-nguyen/NgoaLongWeb3D/blob/release-media/<ver>/ngoalong-web3d-<ver>-preview.gif?raw=true` linking to `.../ngoalong-web3d-<ver>-demo.mp4`):

```bash
gh release create "$VER" --prerelease \
  --title "$VER — <Release Title>" \
  --notes-file "$OUT_DIR/release-notes.md"

gh release view "$VER" --json tagName,name,isPrerelease,url
```

Finally, attach the `.gif` to project resources if desired and create a user-facing `.url.json` artifact pointing to the published release URL.
