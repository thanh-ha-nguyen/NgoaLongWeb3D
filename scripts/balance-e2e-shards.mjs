import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_SPEC_DURATION_MS = 60_000

/**
 * Normalize a file path to `tests/e2e/<file>.spec.ts` when possible.
 *
 * @param {string} rawFile
 * @param {string} [rootDir]
 * @returns {string}
 */
function normalizeSpecPath(rawFile, rootDir = process.cwd()) {
  const cleaned = String(rawFile ?? '')
    .trim()
    .replace(/\\/g, '/')
  if (!cleaned) return ''
  const marker = 'tests/e2e/'
  const markerIdx = cleaned.indexOf(marker)
  if (markerIdx >= 0) {
    return cleaned.slice(markerIdx)
  }
  const rel = path.isAbsolute(cleaned) ? path.relative(rootDir, cleaned) : cleaned
  const normalizedRel = rel.replace(/\\/g, '/').replace(/^\.\//, '')
  if (normalizedRel.startsWith(marker)) return normalizedRel
  return `${marker}${path.basename(normalizedRel)}`
}

/**
 * Compute median duration from known positive finite values.
 *
 * @param {number[]} values
 * @returns {number}
 */
function computeMedian(values) {
  const sorted = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b)
  if (sorted.length === 0) return DEFAULT_SPEC_DURATION_MS
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

/**
 * Distribute E2E spec files across `shardCount` separate runners using
 * Longest-Processing-Time-first (LPT) greedy bin-packing.
 * Each runner keeps `--workers=1` for SwiftShader WebGL stability.
 *
 * @param {{ specs: string[], timings?: Record<string, number>, shardCount?: number }} input
 * @returns {Array<{ shard: string, specs: string[], estimatedMs: number }>}
 */
export function balanceE2eShards({ specs, timings = {}, shardCount = 4 } = {}) {
  const uniqueSpecs = [
    ...new Set((specs ?? []).map((s) => String(s).trim()).filter(Boolean)),
  ].sort()
  if (uniqueSpecs.length === 0) return []

  const effectiveCount = Math.max(1, Math.min(Math.floor(shardCount) || 1, uniqueSpecs.length))
  const knownValues = Object.values(timings ?? {}).filter((v) => typeof v === 'number' && v > 0)
  const fallbackMs = computeMedian(knownValues)

  const weighted = uniqueSpecs
    .map((spec) => {
      const raw = timings?.[spec]
      const durationMs =
        typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.round(raw) : fallbackMs
      return { spec, durationMs }
    })
    .sort((a, b) => b.durationMs - a.durationMs || a.spec.localeCompare(b.spec))

  const buckets = Array.from({ length: effectiveCount }, () => ({
    specs: /** @type {string[]} */ ([]),
    estimatedMs: 0,
  }))

  for (const item of weighted) {
    let minIdx = 0
    for (let i = 1; i < buckets.length; i += 1) {
      if (buckets[i].estimatedMs < buckets[minIdx].estimatedMs) {
        minIdx = i
      }
    }
    buckets[minIdx].specs.push(item.spec)
    buckets[minIdx].estimatedMs += item.durationMs
  }

  return buckets
    .filter((bucket) => bucket.specs.length > 0)
    .map((bucket, idx, arr) => ({
      shard: `${idx + 1}/${arr.length}`,
      specs: bucket.specs.sort(),
      estimatedMs: bucket.estimatedMs,
    }))
}

/**
 * Extract summed test durations per spec file from a Playwright JSON report.
 *
 * @param {unknown} report
 * @param {string} [rootDir]
 * @returns {{ specs: Record<string, number> }}
 */
export function extractTimingsFromPlaywrightJson(report, rootDir = process.cwd()) {
  /** @type {Record<string, number>} */
  const specs = {}

  /**
   * @param {any} suite
   * @param {string} inheritedFile
   */
  const visitSuite = (suite, inheritedFile) => {
    if (!suite || typeof suite !== 'object') return
    const suiteFile = typeof suite.file === 'string' && suite.file ? suite.file : inheritedFile

    if (Array.isArray(suite.specs)) {
      for (const spec of suite.specs) {
        if (!spec || typeof spec !== 'object') continue
        const specFile = typeof spec.file === 'string' && spec.file ? spec.file : suiteFile
        const normalized = normalizeSpecPath(specFile, rootDir)
        if (!normalized) continue

        let specTotal = 0
        if (Array.isArray(spec.tests)) {
          for (const testEntry of spec.tests) {
            if (!testEntry || !Array.isArray(testEntry.results)) continue
            for (const result of testEntry.results) {
              if (
                result &&
                typeof result.duration === 'number' &&
                Number.isFinite(result.duration)
              ) {
                specTotal += Math.max(0, result.duration)
              }
            }
          }
        }
        if (specTotal > 0) {
          specs[normalized] = Math.round((specs[normalized] ?? 0) + specTotal)
        }
      }
    }

    if (Array.isArray(suite.suites)) {
      for (const child of suite.suites) {
        visitSuite(child, suiteFile)
      }
    }
  }

  if (report && typeof report === 'object' && Array.isArray(/** @type {any} */ (report).suites)) {
    for (const rootSuite of /** @type {any} */ (report).suites) {
      visitSuite(rootSuite, '')
    }
  }

  return { specs }
}

/**
 * Merge multiple per-shard timing maps into a single timing manifest.
 *
 * @param {Array<{ specs?: Record<string, number> }>} maps
 * @returns {{ generatedAt: string, specs: Record<string, number> }}
 */
export function mergeTimingMaps(maps) {
  /** @type {Record<string, number>} */
  const merged = {}
  for (const map of maps ?? []) {
    if (!map || typeof map !== 'object' || !map.specs || typeof map.specs !== 'object') continue
    for (const [spec, duration] of Object.entries(map.specs)) {
      if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) continue
      merged[spec] = Math.round((merged[spec] ?? 0) + duration)
    }
  }

  /** @type {Record<string, number>} */
  const sorted = {}
  for (const key of Object.keys(merged).sort()) {
    sorted[key] = merged[key]
  }

  return {
    generatedAt: new Date().toISOString(),
    specs: sorted,
  }
}

function readJsonIfExists(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

function discoverSpecs(rootDir) {
  const e2eDir = path.join(rootDir, 'tests', 'e2e')
  if (!fs.existsSync(e2eDir)) return []
  return fs
    .readdirSync(e2eDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.spec.ts'))
    .map((entry) => `tests/e2e/${entry.name}`)
    .sort()
}

function main() {
  const args = process.argv.slice(2)
  const rootDir = process.cwd()

  if (args.includes('--extract')) {
    const inputIdx = args.indexOf('--input')
    const outputIdx = args.indexOf('--output')
    const inputPath = inputIdx >= 0 ? args[inputIdx + 1] : 'playwright-results.json'
    const outputPath = outputIdx >= 0 ? args[outputIdx + 1] : 'shard-timings.json'
    const raw = readJsonIfExists(inputPath)
    const extracted = extractTimingsFromPlaywrightJson(raw, rootDir)
    fs.writeFileSync(outputPath, `${JSON.stringify(extracted, null, 2)}\n`, 'utf8')
    process.stdout.write(`${JSON.stringify(extracted)}\n`)
    return
  }

  if (args.includes('--merge')) {
    const outputIdx = args.indexOf('--output')
    const outputPath = outputIdx >= 0 ? args[outputIdx + 1] : 'e2e-timings.json'
    const skip = new Set(['--merge'])
    if (outputIdx >= 0) {
      skip.add(args[outputIdx])
      skip.add(args[outputIdx + 1])
    }
    const files = args.filter(
      (arg, idx) => !skip.has(arg) && !(outputIdx >= 0 && idx === outputIdx + 1),
    )
    const maps = files.map((file) => readJsonIfExists(file)).filter(Boolean)
    const merged = mergeTimingMaps(maps)
    fs.writeFileSync(outputPath, `${JSON.stringify(merged, null, 2)}\n`, 'utf8')
    process.stdout.write(`${JSON.stringify(merged)}\n`)
    return
  }

  // Default: --plan
  const shardsIdx = args.indexOf('--shards')
  const timingsIdx = args.indexOf('--timings')
  const specIdx = args.indexOf('--spec')
  const ghOutputIdx = args.indexOf('--github-output')

  const shardCount = shardsIdx >= 0 ? Number(args[shardsIdx + 1]) || 4 : 4
  const timingsPath = timingsIdx >= 0 ? args[timingsIdx + 1] : ''
  const singleSpec = specIdx >= 0 ? String(args[specIdx + 1] ?? '').trim() : ''
  const githubOutputPath = ghOutputIdx >= 0 ? args[ghOutputIdx + 1] : ''

  const timingsData = readJsonIfExists(timingsPath)
  const timingsMap =
    timingsData && typeof timingsData === 'object' && timingsData.specs
      ? timingsData.specs
      : timingsData && typeof timingsData === 'object'
        ? timingsData
        : {}

  const specs = singleSpec ? [singleSpec] : discoverSpecs(rootDir)
  const include = balanceE2eShards({
    specs,
    timings: timingsMap,
    shardCount: singleSpec ? 1 : shardCount,
  }).map((entry) => ({
    shard: entry.shard,
    specs: entry.specs.join(' '),
    estimated_ms: entry.estimatedMs,
  }))

  const matrixJson = JSON.stringify(include)
  if (githubOutputPath) {
    fs.appendFileSync(githubOutputPath, `matrix=${matrixJson}\n`, 'utf8')
  }
  process.stdout.write(`${matrixJson}\n`)
}

const currentFile = fileURLToPath(import.meta.url)
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  main()
}
