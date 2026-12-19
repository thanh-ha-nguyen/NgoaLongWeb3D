import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(SCRIPTS_DIR, '..')
const OUT_DIR = path.join(ROOT_DIR, 'public', 'models')
const MANIFEST_OUT = path.join(OUT_DIR, 'manifest.json')

const DEFAULT_REPO = 'thanh-ha-nguyen/NgoaLongWeb3D-GameAssets'
const DEFAULT_REF = 'main'
const GLB_MAGIC = 0x46546c67

function parseArgs(argv) {
  let localDir = process.env.ASSETS_LOCAL_DIR || ''
  let repo = process.env.ASSETS_REPO || DEFAULT_REPO
  let ref = process.env.ASSETS_REF || DEFAULT_REF

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--local-dir' && argv[i + 1]) {
      localDir = argv[++i]
    } else if (arg === '--repo' && argv[i + 1]) {
      repo = argv[++i]
    } else if (arg === '--ref' && argv[i + 1]) {
      ref = argv[++i]
    }
  }
  return { localDir, repo, ref }
}

function validateGlbBuffer(buf, sourceLabel) {
  if (buf.byteLength < 20) {
    throw new Error(`Downloaded asset ${sourceLabel} is too small (${buf.byteLength} bytes).`)
  }
  const magic = buf.readUInt32LE(0)
  if (magic !== GLB_MAGIC) {
    const preview = buf.subarray(0, 64).toString('utf8').replace(/\s+/g, ' ').trim()
    throw new Error(
      `Asset ${sourceLabel} is not a valid glTF2 binary (header: "${preview}"). Check Git LFS / download URL.`,
    )
  }
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`)
  }
  return res.json()
}

async function fetchBinary(url, headers = undefined) {
  const res = await fetch(url, headers ? { headers } : undefined)
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`)
  }
  const arrayBuf = await res.arrayBuffer()
  return Buffer.from(arrayBuf)
}

function hasGdriveCli() {
  try {
    execFileSync('gdrive', ['--version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

function cleanStalePublicModels(dir) {
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'manifest.json' || entry.name.toLowerCase().endsWith('.glb')) {
      rmSync(path.join(dir, entry.name), { recursive: true, force: true })
    }
  }
}

function normalizeEntry(raw) {
  const id = String(raw.id || '').trim()
  if (!id) {
    throw new Error(`Manifest entry missing "id": ${JSON.stringify(raw)}`)
  }
  return {
    id,
    glbPath: `/models/${id}.glb`,
    nameVi: typeof raw.nameVi === 'string' && raw.nameVi.trim() ? raw.nameVi.trim() : id,
    nameEn: typeof raw.nameEn === 'string' && raw.nameEn.trim() ? raw.nameEn.trim() : id,
    titleVi: typeof raw.titleVi === 'string' && raw.titleVi.trim() ? raw.titleVi.trim() : 'GLB',
    titleEn: typeof raw.titleEn === 'string' && raw.titleEn.trim() ? raw.titleEn.trim() : 'GLB',
  }
}

async function main() {
  const { localDir, repo, ref } = parseArgs(process.argv.slice(2))
  mkdirSync(OUT_DIR, { recursive: true })
  cleanStalePublicModels(OUT_DIR)

  let rawEntries
  if (localDir) {
    const resolvedLocal = path.resolve(localDir)
    const localManifestPath = path.join(resolvedLocal, 'models', 'manifest.json')
    if (!existsSync(localManifestPath)) {
      throw new Error(`Missing local manifest at ${localManifestPath}`)
    }
    rawEntries = JSON.parse(readFileSync(localManifestPath, 'utf8'))
    console.log(`Pulling assets from local directory: ${resolvedLocal}`)
  } else {
    const manifestUrl = `https://raw.githubusercontent.com/${repo}/${ref}/models/manifest.json`
    console.log(`Pulling assets from ${repo}@${ref} (${manifestUrl})...`)
    rawEntries = await fetchJson(manifestUrl)
  }

  if (!Array.isArray(rawEntries)) {
    throw new Error('Asset manifest must be a JSON array.')
  }

  const accessToken = (process.env.GDRIVE_ACCESS_TOKEN || '').trim()
  const useGdriveCli = !localDir && !accessToken && hasGdriveCli()
  const normalized = []
  for (const raw of rawEntries) {
    const entry = normalizeEntry(raw)
    const relGlb =
      typeof raw.relativeGlbPath === 'string' && raw.relativeGlbPath.trim()
        ? raw.relativeGlbPath.replace(/^\/+/, '')
        : `models/${entry.id}/${entry.id}.glb`
    const glbDriveId = typeof raw.glbDriveId === 'string' ? raw.glbDriveId.trim() : ''
    const outGlbPath = path.join(OUT_DIR, `${entry.id}.glb`)

    if (localDir) {
      const srcGlbPath = path.join(path.resolve(localDir), relGlb)
      if (!existsSync(srcGlbPath)) {
        throw new Error(`Missing local GLB binary: ${srcGlbPath}`)
      }
      const buf = readFileSync(srcGlbPath)
      validateGlbBuffer(buf, srcGlbPath)
      copyFileSync(srcGlbPath, outGlbPath)
      console.log(`  Copied ${entry.id}.glb (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB)`)
    } else if (glbDriveId) {
      if (accessToken) {
        const driveUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(glbDriveId)}?alt=media`
        const buf = await fetchBinary(driveUrl, { Authorization: `Bearer ${accessToken}` })
        validateGlbBuffer(buf, driveUrl)
        writeFileSync(outGlbPath, buf)
        console.log(
          `  Downloaded ${entry.id}.glb (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB) via Google Drive API`,
        )
      } else if (useGdriveCli) {
        execFileSync('gdrive', ['readonly', 'download', glbDriveId, '--out', outGlbPath], {
          stdio: 'inherit',
        })
        const buf = readFileSync(outGlbPath)
        validateGlbBuffer(buf, outGlbPath)
        console.log(
          `  Downloaded ${entry.id}.glb (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB) via gdrive CLI`,
        )
      } else {
        throw new Error(
          `Model ${entry.id} is hosted on Google Drive (${glbDriveId}). Set GDRIVE_ACCESS_TOKEN (CI WIF), connect the gdrive CLI, or pass --local-dir.`,
        )
      }
    } else {
      const mediaUrl = `https://media.githubusercontent.com/media/${repo}/${ref}/${relGlb}`
      const buf = await fetchBinary(mediaUrl)
      validateGlbBuffer(buf, mediaUrl)
      writeFileSync(outGlbPath, buf)
      console.log(
        `  Downloaded ${entry.id}.glb (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB)`,
      )
    }

    normalized.push(entry)
  }

  writeFileSync(MANIFEST_OUT, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8')
  console.log(
    `Synced ${normalized.length} released GLB model(s) into ${path.relative(ROOT_DIR, OUT_DIR)}.`,
  )
}

main().catch((err) => {
  console.error('Failed to pull assets:', err)
  process.exit(1)
})
