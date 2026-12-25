import { execFileSync } from 'node:child_process'
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(SCRIPTS_DIR, '..')
const OUT_DIR = path.join(ROOT_DIR, 'public', 'models')
const CACHE_PATH = path.join(ROOT_DIR, '.cache', 'pull-assets.json')
const LEGACY_MANIFEST_OUT = path.join(OUT_DIR, 'manifest.json')
const CHAR_OUT_DIR = path.join(OUT_DIR, 'characters')
const CHAR_MANIFEST_OUT = path.join(CHAR_OUT_DIR, 'manifest.json')
const BUILDING_OUT_DIR = path.join(OUT_DIR, 'buildings')
const BUILDING_MANIFEST_OUT = path.join(BUILDING_OUT_DIR, 'manifest.json')
const ENV_OUT_DIR = path.join(OUT_DIR, 'environment')
const ENV_MANIFEST_OUT = path.join(ENV_OUT_DIR, 'manifest.json')

const DEFAULT_REPO = 'thanh-ha-nguyen/NgoaLongWeb3D-GameAssets'
const DEFAULT_REF = 'main'
const DEFAULT_CONCURRENCY = 4
const MAX_CONCURRENCY = 16
const DEFAULT_MAX_ATTEMPTS = 5
const DEFAULT_BASE_DELAY_MS = 1_000
const DEFAULT_MAX_DELAY_MS = 30_000
const GLB_MAGIC = 0x46546c67
const TIERED_LODS = ['low', 'medium', 'high']
const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504])
const DRIVE_RATE_LIMIT_RE =
  /rateLimitExceeded|userRateLimitExceeded|RATE_LIMIT_EXCEEDED|defaultPerMinutePerProject/i

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function clampConcurrency(raw) {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_CONCURRENCY
  return Math.max(1, Math.min(Math.floor(parsed), MAX_CONCURRENCY))
}

function parseArgs(argv) {
  let localDir = process.env.ASSETS_LOCAL_DIR || ''
  let repo = process.env.ASSETS_REPO || DEFAULT_REPO
  let ref = process.env.ASSETS_REF || DEFAULT_REF
  let concurrency = clampConcurrency(process.env.ASSETS_CONCURRENCY ?? DEFAULT_CONCURRENCY)
  let force = process.env.ASSETS_FORCE === '1' || process.env.ASSETS_FORCE === 'true'

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--local-dir' && argv[i + 1]) {
      localDir = argv[++i]
    } else if (arg === '--repo' && argv[i + 1]) {
      repo = argv[++i]
    } else if (arg === '--ref' && argv[i + 1]) {
      ref = argv[++i]
    } else if (arg === '--concurrency' && argv[i + 1]) {
      concurrency = clampConcurrency(argv[++i])
    } else if (arg === '--force') {
      force = true
    }
  }
  return { localDir, repo, ref, concurrency, force }
}

/**
 * Parse an HTTP `Retry-After` header (seconds or HTTP-date) into clamped ms.
 *
 * @param {string | null | undefined} headerValue
 * @param {number} [nowMs]
 * @param {number} [maxDelayMs]
 * @returns {number | null}
 */
export function parseRetryAfterMs(
  headerValue,
  nowMs = Date.now(),
  maxDelayMs = DEFAULT_MAX_DELAY_MS,
) {
  if (typeof headerValue !== 'string') return null
  const trimmed = headerValue.trim()
  if (!trimmed) return null

  if (/^\d+$/.test(trimmed)) {
    const ms = Number(trimmed) * 1_000
    if (!Number.isFinite(ms) || ms < 0) return null
    return Math.min(ms, maxDelayMs)
  }

  const parsedDate = Date.parse(trimmed)
  if (!Number.isFinite(parsedDate)) return null
  return Math.max(0, Math.min(parsedDate - nowMs, maxDelayMs))
}

/**
 * Classify whether an HTTP response should be retried.
 * Retries standard transient statuses plus Google Drive 403 rate-limit errors.
 *
 * @param {number} status
 * @param {string} [bodyText]
 * @returns {boolean}
 */
export function isRetryableResponse(status, bodyText = '') {
  if (RETRYABLE_STATUSES.has(status)) return true
  if (status === 403 && DRIVE_RATE_LIMIT_RE.test(bodyText)) return true
  return false
}

/**
 * Shared cooldown coordinator so a rate-limit response pauses all workers in the pool.
 *
 * @param {{ now?: () => number, sleep?: (ms: number) => Promise<void> }} [options]
 */
export function createPoolCooldown({ now = Date.now, sleep = defaultSleep } = {}) {
  let cooldownUntil = 0
  return {
    async waitIfCoolingDown() {
      const remaining = cooldownUntil - now()
      if (remaining > 0) {
        await sleep(remaining)
      }
    },
    triggerCooldown(delayMs) {
      if (typeof delayMs === 'number' && Number.isFinite(delayMs) && delayMs > 0) {
        cooldownUntil = Math.max(cooldownUntil, now() + delayMs)
      }
    },
  }
}

/**
 * Execute async tasks with bounded worker concurrency while preserving input order.
 *
 * @template T, R
 * @param {readonly T[]} items
 * @param {number} concurrency
 * @param {(item: T, index: number) => Promise<R>} worker
 * @returns {Promise<R[]>}
 */
export async function runWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length)
  if (items.length === 0) return results

  const workerCount = Math.max(1, Math.min(Math.floor(concurrency) || 1, items.length))
  let nextIndex = 0
  const runners = Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const idx = nextIndex
      nextIndex += 1
      results[idx] = await worker(items[idx], idx)
    }
  })
  await Promise.all(runners)
  return results
}

function computeBackoffMs(attempt, baseDelayMs, maxDelayMs, random) {
  const exp = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs)
  const jitter = Math.round(exp * 0.2 * random())
  return Math.min(exp + jitter, maxDelayMs)
}

/**
 * Fetch wrapper with exponential backoff, jitter, `Retry-After` support,
 * Google Drive `403 RATE_LIMIT_EXCEEDED` detection, and shared pool cooldown.
 *
 * @param {string} url
 * @param {RequestInit} [init]
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   sleep?: (ms: number) => Promise<void>,
 *   now?: () => number,
 *   random?: () => number,
 *   maxAttempts?: number,
 *   baseDelayMs?: number,
 *   maxDelayMs?: number,
 *   allowNotFound?: boolean,
 *   cooldown?: ReturnType<typeof createPoolCooldown> | null,
 * }} [options]
 * @returns {Promise<Response>}
 */
export async function fetchWithRetry(
  url,
  init = undefined,
  {
    fetchImpl = fetch,
    sleep = defaultSleep,
    now = Date.now,
    random = Math.random,
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    baseDelayMs = DEFAULT_BASE_DELAY_MS,
    maxDelayMs = DEFAULT_MAX_DELAY_MS,
    allowNotFound = false,
    cooldown = null,
  } = {},
) {
  let lastError = null

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (cooldown) await cooldown.waitIfCoolingDown()

    let res
    try {
      res = await fetchImpl(url, init)
    } catch (err) {
      lastError = err
      if (attempt < maxAttempts) {
        await sleep(computeBackoffMs(attempt, baseDelayMs, maxDelayMs, random))
        continue
      }
      throw new Error(`Network error fetching ${url} after ${maxAttempts} attempt(s): ${err}`, {
        cause: err,
      })
    }

    if (res.ok || (allowNotFound && res.status === 404)) {
      return res
    }

    let bodyText = ''
    try {
      bodyText = await res.text()
    } catch {
      bodyText = ''
    }
    const preview = bodyText.replace(/\s+/g, ' ').trim().slice(0, 200)
    const retryable = isRetryableResponse(res.status, bodyText)
    const err = new Error(`HTTP ${res.status} fetching ${url}${preview ? ` (${preview})` : ''}`)

    if (!retryable || attempt >= maxAttempts) {
      throw err
    }

    const retryAfterMs = parseRetryAfterMs(res.headers?.get?.('retry-after'), now(), maxDelayMs)
    const delayMs = retryAfterMs ?? computeBackoffMs(attempt, baseDelayMs, maxDelayMs, random)
    const isRateLimit =
      res.status === 429 || (res.status === 403 && DRIVE_RATE_LIMIT_RE.test(bodyText))
    if (cooldown && isRateLimit) {
      cooldown.triggerCooldown(delayMs)
    }
    lastError = err
    await sleep(delayMs)
  }

  throw lastError ?? new Error(`Failed fetching ${url}`)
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

function readGlbMagicValid(filePath) {
  let fd = null
  try {
    const stat = statSync(filePath)
    if (stat.size < 20) return false
    const header = Buffer.alloc(4)
    fd = openSync(filePath, 'r')
    const bytesRead = readSync(fd, header, 0, 4, 0)
    return bytesRead === 4 && header.readUInt32LE(0) === GLB_MAGIC
  } catch {
    return false
  } finally {
    if (fd !== null) closeSync(fd)
  }
}

/**
 * Determine whether an on-disk GLB can be reused without re-downloading.
 *
 * @param {{
 *   outGlbPath: string,
 *   cachedEntry?: { glbDriveId?: string, fileSizeBytes?: number } | null,
 *   expectedDriveId?: string,
 *   expectedSize?: number,
 *   force?: boolean,
 * }} input
 * @returns {boolean}
 */
export function canReuseCachedGlb({
  outGlbPath,
  cachedEntry = null,
  expectedDriveId = '',
  expectedSize = 0,
  force = false,
}) {
  if (force || !outGlbPath || !existsSync(outGlbPath)) return false
  if (!cachedEntry || typeof cachedEntry !== 'object') return false

  if (expectedDriveId) {
    if (cachedEntry.glbDriveId !== expectedDriveId) return false
  } else if (cachedEntry.glbDriveId) {
    return false
  }

  let actualSize = 0
  try {
    actualSize = statSync(outGlbPath).size
  } catch {
    return false
  }
  if (actualSize < 20) return false

  if (typeof expectedSize === 'number' && expectedSize > 0 && actualSize !== expectedSize) {
    return false
  }
  if (
    typeof cachedEntry.fileSizeBytes === 'number' &&
    cachedEntry.fileSizeBytes > 0 &&
    actualSize !== cachedEntry.fileSizeBytes
  ) {
    return false
  }

  return readGlbMagicValid(outGlbPath)
}

/**
 * Remove stale `.glb` files and empty model directories not present in `activeRelPaths`.
 * Never removes manifest JSON files or active outputs.
 *
 * @param {string} outDir
 * @param {Set<string>} activeRelPaths
 * @returns {string[]}
 */
export function pruneStaleOutputs(outDir, activeRelPaths) {
  const removed = []
  if (!existsSync(outDir)) return removed

  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name)
      const relPath = path.relative(outDir, fullPath).replace(/\\/g, '/')
      if (entry.isDirectory()) {
        walk(fullPath)
        if (readdirSync(fullPath).length === 0) {
          rmSync(fullPath, { recursive: true, force: true })
          removed.push(relPath)
        }
      } else if (entry.name.toLowerCase().endsWith('.glb') && !activeRelPaths.has(relPath)) {
        rmSync(fullPath, { force: true })
        removed.push(relPath)
      }
    }
  }

  walk(outDir)
  return removed.sort()
}

function loadCacheFile(cachePath) {
  if (!existsSync(cachePath)) return {}
  try {
    const parsed = JSON.parse(readFileSync(cachePath, 'utf8'))
    if (parsed && typeof parsed === 'object' && parsed.files && typeof parsed.files === 'object') {
      return parsed.files
    }
  } catch {
    return {}
  }
  return {}
}

function saveCacheFile(cachePath, files) {
  mkdirSync(path.dirname(cachePath), { recursive: true })
  const sorted = {}
  for (const key of Object.keys(files).sort()) {
    sorted[key] = files[key]
  }
  writeFileSync(cachePath, `${JSON.stringify({ version: 1, files: sorted }, null, 2)}\n`, 'utf8')
}

async function fetchJsonOptional(url, headers = undefined, cooldown = null) {
  const res = await fetchWithRetry(
    url,
    { headers: { Accept: 'application/json', ...(headers ?? {}) } },
    { allowNotFound: true, cooldown },
  )
  if (res.status === 404) return null
  return res.json()
}

async function fetchRemoteManifestJson(repo, ref, relPath, cooldown) {
  const rawUrl = `https://raw.githubusercontent.com/${repo}/${ref}/models/${relPath}`
  try {
    return await fetchJsonOptional(rawUrl, undefined, cooldown)
  } catch (rawErr) {
    const apiUrl = `https://api.github.com/repos/${repo}/contents/models/${relPath}?ref=${encodeURIComponent(ref)}`
    const githubToken = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '').trim()
    const apiHeaders = {
      Accept: 'application/vnd.github.raw+json',
      ...(githubToken ? { Authorization: `Bearer ${githubToken}` } : {}),
    }
    console.warn(
      `  Manifest fetch via raw.githubusercontent.com failed (${rawErr.message}); falling back to GitHub Contents API...`,
    )
    return fetchJsonOptional(apiUrl, apiHeaders, cooldown)
  }
}

async function fetchBinary(url, headers = undefined, cooldown = null) {
  const res = await fetchWithRetry(url, headers ? { headers } : undefined, { cooldown })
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

async function downloadViaGdriveCliWithRetry(glbDriveId, outGlbPath, cooldown) {
  let lastError = null
  for (let attempt = 1; attempt <= DEFAULT_MAX_ATTEMPTS; attempt += 1) {
    if (cooldown) await cooldown.waitIfCoolingDown()
    try {
      execFileSync('gdrive', ['readonly', 'download', glbDriveId, '--out', outGlbPath], {
        stdio: 'pipe',
      })
      return
    } catch (err) {
      lastError = err
      const stderr = String(err?.stderr ?? '')
      const msg = `${err?.message ?? ''} ${stderr}`
      if (!DRIVE_RATE_LIMIT_RE.test(msg) || attempt >= DEFAULT_MAX_ATTEMPTS) {
        throw err
      }
      const delayMs = computeBackoffMs(
        attempt,
        DEFAULT_BASE_DELAY_MS,
        DEFAULT_MAX_DELAY_MS,
        Math.random,
      )
      if (cooldown) cooldown.triggerCooldown(delayMs)
      await defaultSleep(delayMs)
    }
  }
  throw lastError
}

async function downloadGlbFile({
  label,
  relGlb,
  glbDriveId,
  expectedSize,
  outGlbPath,
  cachedEntry,
  localDir,
  repo,
  ref,
  accessToken,
  useGdriveCli,
  force,
  cooldown,
}) {
  mkdirSync(path.dirname(outGlbPath), { recursive: true })

  if (
    !localDir &&
    canReuseCachedGlb({
      outGlbPath,
      cachedEntry,
      expectedDriveId: glbDriveId,
      expectedSize,
      force,
    })
  ) {
    const size = statSync(outGlbPath).size
    console.log(`  Cached ${label} (${(size / (1024 * 1024)).toFixed(2)} MB)`)
    return { byteLength: size, reused: true }
  }

  if (localDir) {
    const srcGlbPath = path.join(path.resolve(localDir), relGlb)
    if (!existsSync(srcGlbPath)) {
      throw new Error(`Missing local GLB binary: ${srcGlbPath}`)
    }
    const buf = readFileSync(srcGlbPath)
    validateGlbBuffer(buf, srcGlbPath)
    if (
      canReuseCachedGlb({
        outGlbPath,
        cachedEntry,
        expectedDriveId: glbDriveId,
        expectedSize: buf.byteLength,
        force,
      })
    ) {
      console.log(`  Cached ${label} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB)`)
      return { byteLength: buf.byteLength, reused: true }
    }
    copyFileSync(srcGlbPath, outGlbPath)
    console.log(`  Copied ${label} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB)`)
    return { byteLength: buf.byteLength, reused: false }
  }

  if (glbDriveId) {
    if (accessToken) {
      const driveUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(glbDriveId)}?alt=media`
      const buf = await fetchBinary(driveUrl, { Authorization: `Bearer ${accessToken}` }, cooldown)
      validateGlbBuffer(buf, driveUrl)
      writeFileSync(outGlbPath, buf)
      console.log(
        `  Downloaded ${label} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB) via Google Drive API`,
      )
      return { byteLength: buf.byteLength, reused: false }
    }
    if (useGdriveCli) {
      await downloadViaGdriveCliWithRetry(glbDriveId, outGlbPath, cooldown)
      const buf = readFileSync(outGlbPath)
      validateGlbBuffer(buf, outGlbPath)
      console.log(
        `  Downloaded ${label} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB) via gdrive CLI`,
      )
      return { byteLength: buf.byteLength, reused: false }
    }
    throw new Error(
      `Model ${label} is hosted on Google Drive (${glbDriveId}). Set GDRIVE_ACCESS_TOKEN (CI WIF), connect the gdrive CLI, or pass --local-dir.`,
    )
  }

  const mediaUrl = `https://media.githubusercontent.com/media/${repo}/${ref}/${relGlb}`
  const buf = await fetchBinary(mediaUrl, undefined, cooldown)
  validateGlbBuffer(buf, mediaUrl)
  writeFileSync(outGlbPath, buf)
  console.log(`  Downloaded ${label} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB)`)
  return { byteLength: buf.byteLength, reused: false }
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

async function loadRemoteManifests(repo, ref, cooldown) {
  let isLegacyCharacters = false
  let charEntries = await fetchRemoteManifestJson(repo, ref, 'characters/manifest.json', cooldown)
  if (charEntries === null) {
    charEntries = await fetchRemoteManifestJson(repo, ref, 'manifest.json', cooldown)
    isLegacyCharacters = true
  }
  if (charEntries === null) {
    throw new Error(
      `Missing remote character manifest at models/characters/manifest.json and models/manifest.json (${repo}@${ref})`,
    )
  }

  const buildingEntries =
    (await fetchRemoteManifestJson(repo, ref, 'buildings/manifest.json', cooldown)) ?? []
  const envEntries =
    (await fetchRemoteManifestJson(repo, ref, 'environment/manifest.json', cooldown)) ?? []
  return { charEntries, buildingEntries, envEntries, isLegacyCharacters }
}

async function main() {
  const { localDir, repo, ref, concurrency, force } = parseArgs(process.argv.slice(2))
  mkdirSync(OUT_DIR, { recursive: true })
  mkdirSync(CHAR_OUT_DIR, { recursive: true })
  mkdirSync(BUILDING_OUT_DIR, { recursive: true })
  mkdirSync(ENV_OUT_DIR, { recursive: true })

  const cooldown = createPoolCooldown()
  const cachedFiles = force ? {} : loadCacheFile(CACHE_PATH)

  let manifests
  if (localDir) {
    console.log(
      `Pulling 3-manifest assets from local directory: ${path.resolve(localDir)} (concurrency=${concurrency}${force ? ', force' : ''})`,
    )
    manifests = await loadLocalManifests(localDir)
  } else {
    console.log(
      `Pulling 3-manifest assets from ${repo}@${ref} (concurrency=${concurrency}${force ? ', force' : ''})...`,
    )
    manifests = await loadRemoteManifests(repo, ref, cooldown)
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
  const baseCtx = { localDir, repo, ref, accessToken, useGdriveCli, force, cooldown }

  const tasks = []
  const activeRelPaths = new Set()

  const normalizedCharacters = manifests.charEntries.map((raw) => {
    const entry = normalizeCharacterEntry(raw)
    const fallbackRel = manifests.isLegacyCharacters
      ? `models/${entry.id}/${entry.id}.glb`
      : `models/characters/${entry.id}/${entry.id}.glb`
    const relGlb =
      typeof raw.relativeGlbPath === 'string' && raw.relativeGlbPath.trim()
        ? raw.relativeGlbPath.replace(/^\/+/, '')
        : fallbackRel
    const glbDriveId = typeof raw.glbDriveId === 'string' ? raw.glbDriveId.trim() : ''
    const relOutPath = `characters/${entry.id}/${entry.id}.glb`
    const outGlbPath = path.join(OUT_DIR, relOutPath)
    const expectedSize =
      typeof raw.fileSizeBytes === 'number' && Number.isFinite(raw.fileSizeBytes)
        ? raw.fileSizeBytes
        : 0

    activeRelPaths.add(relOutPath)
    tasks.push({
      label: relOutPath,
      relOutPath,
      relGlb,
      glbDriveId,
      expectedSize,
      outGlbPath,
      lodEntry: null,
    })
    return entry
  })

  const buildTieredTasks = (rawEntries, category, secondaryKey) =>
    rawEntries.map((raw) => {
      const entry = normalizeTieredEntry(raw, category, secondaryKey)
      for (const tier of TIERED_LODS) {
        const lodEntry = entry.lods[tier]
        if (!lodEntry) continue
        const relOutPath = `${category}/${entry.id}/${entry.id}.${tier}.glb`
        const outGlbPath = path.join(OUT_DIR, relOutPath)
        activeRelPaths.add(relOutPath)
        tasks.push({
          label: relOutPath,
          relOutPath,
          relGlb: lodEntry.relativeGlbPath,
          glbDriveId: lodEntry.glbDriveId ?? '',
          expectedSize: lodEntry.fileSizeBytes ?? 0,
          outGlbPath,
          lodEntry,
        })
      }
      return entry
    })

  const normalizedBuildings = buildTieredTasks(manifests.buildingEntries, 'buildings', 'buildingId')
  const normalizedEnvironment = buildTieredTasks(manifests.envEntries, 'environment', 'kitId')

  const nextCacheFiles = {}
  let reusedCount = 0
  let downloadedCount = 0

  await runWithConcurrency(tasks, concurrency, async (task) => {
    const { byteLength, reused } = await downloadGlbFile({
      ...baseCtx,
      label: task.label,
      relGlb: task.relGlb,
      glbDriveId: task.glbDriveId,
      expectedSize: task.expectedSize,
      outGlbPath: task.outGlbPath,
      cachedEntry: cachedFiles[task.relOutPath] ?? null,
    })
    if (reused) reusedCount += 1
    else downloadedCount += 1
    if (task.lodEntry) {
      task.lodEntry.fileSizeBytes = byteLength
    }
    nextCacheFiles[task.relOutPath] = {
      glbDriveId: task.glbDriveId,
      fileSizeBytes: byteLength,
    }
  })

  const pruned = pruneStaleOutputs(OUT_DIR, activeRelPaths)
  if (pruned.length > 0) {
    console.log(`  Pruned ${pruned.length} stale output(s): ${pruned.join(', ')}`)
  }

  writeFileSync(CHAR_MANIFEST_OUT, `${JSON.stringify(normalizedCharacters, null, 2)}\n`, 'utf8')
  // Preserve backward-compatible character manifest path consumed by Showcase & E2E
  writeFileSync(LEGACY_MANIFEST_OUT, `${JSON.stringify(normalizedCharacters, null, 2)}\n`, 'utf8')
  writeFileSync(BUILDING_MANIFEST_OUT, `${JSON.stringify(normalizedBuildings, null, 2)}\n`, 'utf8')
  writeFileSync(ENV_MANIFEST_OUT, `${JSON.stringify(normalizedEnvironment, null, 2)}\n`, 'utf8')
  saveCacheFile(CACHE_PATH, nextCacheFiles)

  console.log(
    `Synced ${normalizedCharacters.length} character model(s), ${normalizedBuildings.length} building model(s), and ${normalizedEnvironment.length} environment kit(s) into ${path.relative(ROOT_DIR, OUT_DIR)} (cached=${reusedCount}, fetched=${downloadedCount}, concurrency=${concurrency}).`,
  )
}

const currentFile = fileURLToPath(import.meta.url)
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  main().catch((err) => {
    console.error('Failed to pull assets:', err)
    process.exit(1)
  })
}
