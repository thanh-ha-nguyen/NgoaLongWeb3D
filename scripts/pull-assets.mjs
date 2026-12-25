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
const LEGACY_MANIFEST_OUT = path.join(OUT_DIR, 'manifest.json')
const CHAR_OUT_DIR = path.join(OUT_DIR, 'characters')
const CHAR_MANIFEST_OUT = path.join(CHAR_OUT_DIR, 'manifest.json')
const BUILDING_OUT_DIR = path.join(OUT_DIR, 'buildings')
const BUILDING_MANIFEST_OUT = path.join(BUILDING_OUT_DIR, 'manifest.json')
const ENV_OUT_DIR = path.join(OUT_DIR, 'environment')
const ENV_MANIFEST_OUT = path.join(ENV_OUT_DIR, 'manifest.json')

const DEFAULT_REPO = 'thanh-ha-nguyen/NgoaLongWeb3D-GameAssets'
const DEFAULT_REF = 'main'
const GLB_MAGIC = 0x46546c67
const TIERED_LODS = ['low', 'medium', 'high']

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

async function fetchJsonOptional(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (res.status === 404) return null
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
    if (
      entry.name === 'manifest.json' ||
      entry.name === 'characters' ||
      entry.name === 'buildings' ||
      entry.name === 'environment' ||
      entry.name.toLowerCase().endsWith('.glb')
    ) {
      rmSync(path.join(dir, entry.name), { recursive: true, force: true })
    }
  }
}

async function downloadGlbFile({
  label,
  relGlb,
  glbDriveId,
  outGlbPath,
  localDir,
  repo,
  ref,
  accessToken,
  useGdriveCli,
}) {
  mkdirSync(path.dirname(outGlbPath), { recursive: true })

  if (localDir) {
    const srcGlbPath = path.join(path.resolve(localDir), relGlb)
    if (!existsSync(srcGlbPath)) {
      throw new Error(`Missing local GLB binary: ${srcGlbPath}`)
    }
    const buf = readFileSync(srcGlbPath)
    validateGlbBuffer(buf, srcGlbPath)
    copyFileSync(srcGlbPath, outGlbPath)
    console.log(`  Copied ${label} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB)`)
    return buf.byteLength
  }

  if (glbDriveId) {
    if (accessToken) {
      const driveUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(glbDriveId)}?alt=media`
      const buf = await fetchBinary(driveUrl, { Authorization: `Bearer ${accessToken}` })
      validateGlbBuffer(buf, driveUrl)
      writeFileSync(outGlbPath, buf)
      console.log(
        `  Downloaded ${label} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB) via Google Drive API`,
      )
      return buf.byteLength
    }
    if (useGdriveCli) {
      execFileSync('gdrive', ['readonly', 'download', glbDriveId, '--out', outGlbPath], {
        stdio: 'inherit',
      })
      const buf = readFileSync(outGlbPath)
      validateGlbBuffer(buf, outGlbPath)
      console.log(
        `  Downloaded ${label} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB) via gdrive CLI`,
      )
      return buf.byteLength
    }
    throw new Error(
      `Model ${label} is hosted on Google Drive (${glbDriveId}). Set GDRIVE_ACCESS_TOKEN (CI WIF), connect the gdrive CLI, or pass --local-dir.`,
    )
  }

  const mediaUrl = `https://media.githubusercontent.com/media/${repo}/${ref}/${relGlb}`
  const buf = await fetchBinary(mediaUrl)
  validateGlbBuffer(buf, mediaUrl)
  writeFileSync(outGlbPath, buf)
  console.log(`  Downloaded ${label} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB)`)
  return buf.byteLength
}

function normalizeCharacterEntry(raw) {
  const id = String(raw.id || '').trim()
  if (!id) {
    throw new Error(`Character manifest entry missing "id": ${JSON.stringify(raw)}`)
  }
  const entry = {
    id,
    glbPath: `/models/characters/${id}/${id}.glb`,
    nameVi: typeof raw.nameVi === 'string' && raw.nameVi.trim() ? raw.nameVi.trim() : id,
    nameEn: typeof raw.nameEn === 'string' && raw.nameEn.trim() ? raw.nameEn.trim() : id,
    titleVi: typeof raw.titleVi === 'string' && raw.titleVi.trim() ? raw.titleVi.trim() : 'GLB',
    titleEn: typeof raw.titleEn === 'string' && raw.titleEn.trim() ? raw.titleEn.trim() : 'GLB',
  }
  if (typeof raw.troopType === 'string' && raw.troopType.trim()) {
    entry.troopType = raw.troopType.trim()
  }
  if (typeof raw.troopLevel === 'number' && Number.isFinite(raw.troopLevel)) {
    entry.troopLevel = raw.troopLevel
  }
  if (Array.isArray(raw.clips)) {
    entry.clips = raw.clips.filter((c) => typeof c === 'string')
  }
  return entry
}

function normalizeTieredEntry(raw, category, secondaryKey) {
  const id = String(raw.id || '').trim()
  if (!id) {
    throw new Error(`${category} manifest entry missing "id": ${JSON.stringify(raw)}`)
  }
  const lods = {}
  const rawLods = raw.lods && typeof raw.lods === 'object' ? raw.lods : {}
  for (const tier of TIERED_LODS) {
    const rawTier = rawLods[tier]
    if (!rawTier || typeof rawTier !== 'object') continue
    const relGlb =
      typeof rawTier.relativeGlbPath === 'string' && rawTier.relativeGlbPath.trim()
        ? rawTier.relativeGlbPath.replace(/^\/+/, '')
        : `models/${category}/${id}/${id}.${tier}.glb`
    lods[tier] = {
      glbPath: `/models/${category}/${id}/${id}.${tier}.glb`,
      relativeGlbPath: relGlb,
      ...(typeof rawTier.glbDriveId === 'string' && rawTier.glbDriveId.trim()
        ? { glbDriveId: rawTier.glbDriveId.trim() }
        : {}),
      ...(typeof rawTier.fileSizeBytes === 'number' && Number.isFinite(rawTier.fileSizeBytes)
        ? { fileSizeBytes: rawTier.fileSizeBytes }
        : {}),
      ...(typeof rawTier.vertices === 'number' && Number.isFinite(rawTier.vertices)
        ? { vertices: rawTier.vertices }
        : {}),
      ...(typeof rawTier.triangles === 'number' && Number.isFinite(rawTier.triangles)
        ? { triangles: rawTier.triangles }
        : {}),
    }
  }
  const footprint =
    Array.isArray(raw.footprint) &&
    raw.footprint.length === 2 &&
    raw.footprint.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0)
      ? [raw.footprint[0], raw.footprint[1]]
      : undefined
  return {
    id,
    [secondaryKey]:
      typeof raw[secondaryKey] === 'string' && raw[secondaryKey].trim()
        ? raw[secondaryKey].trim()
        : id,
    nameVi: typeof raw.nameVi === 'string' && raw.nameVi.trim() ? raw.nameVi.trim() : id,
    nameEn: typeof raw.nameEn === 'string' && raw.nameEn.trim() ? raw.nameEn.trim() : id,
    titleVi: typeof raw.titleVi === 'string' && raw.titleVi.trim() ? raw.titleVi.trim() : 'GLB',
    titleEn: typeof raw.titleEn === 'string' && raw.titleEn.trim() ? raw.titleEn.trim() : 'GLB',
    ...(footprint ? { footprint } : {}),
    hasSnow: Boolean(raw.hasSnow),
    hasCourtyard: Boolean(raw.hasCourtyard),
    ...(Array.isArray(raw.parts) ? { parts: raw.parts.filter((p) => typeof p === 'string') } : {}),
    ...(typeof raw.blendDriveId === 'string' && raw.blendDriveId.trim()
      ? { blendDriveId: raw.blendDriveId.trim() }
      : {}),
    lods,
  }
}

async function loadLocalManifests(localDir) {
  const resolvedLocal = path.resolve(localDir)
  const splitCharPath = path.join(resolvedLocal, 'models', 'characters', 'manifest.json')
  const legacyCharPath = path.join(resolvedLocal, 'models', 'manifest.json')
  const buildingPath = path.join(resolvedLocal, 'models', 'buildings', 'manifest.json')
  const envPath = path.join(resolvedLocal, 'models', 'environment', 'manifest.json')

  let charEntries = null
  let isLegacyCharacters = false
  if (existsSync(splitCharPath)) {
    charEntries = JSON.parse(readFileSync(splitCharPath, 'utf8'))
  } else if (existsSync(legacyCharPath)) {
    charEntries = JSON.parse(readFileSync(legacyCharPath, 'utf8'))
    isLegacyCharacters = true
  } else {
    throw new Error(`Missing local character manifest at ${splitCharPath} or ${legacyCharPath}`)
  }

  const buildingEntries = existsSync(buildingPath)
    ? JSON.parse(readFileSync(buildingPath, 'utf8'))
    : []
  const envEntries = existsSync(envPath) ? JSON.parse(readFileSync(envPath, 'utf8')) : []

  return { charEntries, buildingEntries, envEntries, isLegacyCharacters }
}

async function loadRemoteManifests(repo, ref) {
  const baseRaw = `https://raw.githubusercontent.com/${repo}/${ref}/models`
  let isLegacyCharacters = false
  let charEntries = await fetchJsonOptional(`${baseRaw}/characters/manifest.json`)
  if (charEntries === null) {
    charEntries = await fetchJsonOptional(`${baseRaw}/manifest.json`)
    isLegacyCharacters = true
  }
  if (charEntries === null) {
    throw new Error(
      `Missing remote character manifest at ${baseRaw}/characters/manifest.json and ${baseRaw}/manifest.json`,
    )
  }

  const buildingEntries = (await fetchJsonOptional(`${baseRaw}/buildings/manifest.json`)) ?? []
  const envEntries = (await fetchJsonOptional(`${baseRaw}/environment/manifest.json`)) ?? []
  return { charEntries, buildingEntries, envEntries, isLegacyCharacters }
}

async function syncTieredCategory(rawEntries, category, secondaryKey, outDir, ctx) {
  const normalized = []
  for (const raw of rawEntries) {
    const entry = normalizeTieredEntry(raw, category, secondaryKey)
    for (const tier of TIERED_LODS) {
      const lodEntry = entry.lods[tier]
      if (!lodEntry) continue
      const outGlbPath = path.join(outDir, entry.id, `${entry.id}.${tier}.glb`)
      const byteLength = await downloadGlbFile({
        ...ctx,
        label: `${category}/${entry.id}/${entry.id}.${tier}.glb`,
        relGlb: lodEntry.relativeGlbPath,
        glbDriveId: lodEntry.glbDriveId ?? '',
        outGlbPath,
      })
      lodEntry.fileSizeBytes = byteLength
    }
    normalized.push(entry)
  }
  return normalized
}

async function main() {
  const { localDir, repo, ref } = parseArgs(process.argv.slice(2))
  mkdirSync(OUT_DIR, { recursive: true })
  cleanStalePublicModels(OUT_DIR)
  mkdirSync(CHAR_OUT_DIR, { recursive: true })
  mkdirSync(BUILDING_OUT_DIR, { recursive: true })
  mkdirSync(ENV_OUT_DIR, { recursive: true })

  let manifests
  if (localDir) {
    console.log(`Pulling 3-manifest assets from local directory: ${path.resolve(localDir)}`)
    manifests = await loadLocalManifests(localDir)
  } else {
    console.log(`Pulling 3-manifest assets from ${repo}@${ref}...`)
    manifests = await loadRemoteManifests(repo, ref)
  }

  if (!Array.isArray(manifests.charEntries)) {
    throw new Error('Character asset manifest must be a JSON array.')
  }
  if (!Array.isArray(manifests.buildingEntries)) {
    throw new Error('Building asset manifest must be a JSON array.')
  }
  if (!Array.isArray(manifests.envEntries)) {
    throw new Error('Environment asset manifest must be a JSON array.')
  }

  const accessToken = (process.env.GDRIVE_ACCESS_TOKEN || '').trim()
  const useGdriveCli = !localDir && !accessToken && hasGdriveCli()
  const ctx = { localDir, repo, ref, accessToken, useGdriveCli }

  const normalizedCharacters = []
  for (const raw of manifests.charEntries) {
    const entry = normalizeCharacterEntry(raw)
    const fallbackRel = manifests.isLegacyCharacters
      ? `models/${entry.id}/${entry.id}.glb`
      : `models/characters/${entry.id}/${entry.id}.glb`
    const relGlb =
      typeof raw.relativeGlbPath === 'string' && raw.relativeGlbPath.trim()
        ? raw.relativeGlbPath.replace(/^\/+/, '')
        : fallbackRel
    const glbDriveId = typeof raw.glbDriveId === 'string' ? raw.glbDriveId.trim() : ''
    const outGlbPath = path.join(CHAR_OUT_DIR, entry.id, `${entry.id}.glb`)

    await downloadGlbFile({
      ...ctx,
      label: `characters/${entry.id}/${entry.id}.glb`,
      relGlb,
      glbDriveId,
      outGlbPath,
    })

    normalizedCharacters.push(entry)
  }

  const normalizedBuildings = await syncTieredCategory(
    manifests.buildingEntries,
    'buildings',
    'buildingId',
    BUILDING_OUT_DIR,
    ctx,
  )
  const normalizedEnvironment = await syncTieredCategory(
    manifests.envEntries,
    'environment',
    'kitId',
    ENV_OUT_DIR,
    ctx,
  )

  writeFileSync(CHAR_MANIFEST_OUT, `${JSON.stringify(normalizedCharacters, null, 2)}\n`, 'utf8')
  // Preserve backward-compatible character manifest path consumed by Showcase & E2E
  writeFileSync(LEGACY_MANIFEST_OUT, `${JSON.stringify(normalizedCharacters, null, 2)}\n`, 'utf8')
  writeFileSync(BUILDING_MANIFEST_OUT, `${JSON.stringify(normalizedBuildings, null, 2)}\n`, 'utf8')
  writeFileSync(ENV_MANIFEST_OUT, `${JSON.stringify(normalizedEnvironment, null, 2)}\n`, 'utf8')

  console.log(
    `Synced ${normalizedCharacters.length} character model(s), ${normalizedBuildings.length} building model(s), and ${normalizedEnvironment.length} environment kit(s) into ${path.relative(ROOT_DIR, OUT_DIR)}.`,
  )
}

main().catch((err) => {
  console.error('Failed to pull assets:', err)
  process.exit(1)
})
