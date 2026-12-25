import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SPEC_TAG_MAP = {
  'smoke.spec.ts': ['@smoke'],
  'citadel-building-glb.spec.ts': ['@citadel', '@3d-lod'],
  'citadel-axial-layout.spec.ts': ['@citadel'],
  'citadel-ceremonial-landmarks.spec.ts': ['@citadel'],
  'citadel-grounded-world.spec.ts': ['@citadel', '@3d-lod'],
  'lod-and-settings.spec.ts': ['@3d-lod', '@ui'],
  'battle-hud.spec.ts': ['@combat', '@ui'],
  'tavern.spec.ts': ['@citadel', '@ui'],
  'character-showcase.spec.ts': ['@3d-lod', '@combat'],
  'bundle-splitting.spec.ts': ['@ui', '@3d-lod'],
}

/**
 * Pure helper to build a generic Playwright E2E execution plan from PR labels
 * and changed file paths (zero hardcoded `src/` paths).
 *
 * @param {{ labels?: string[], changedFiles?: string[], existingFiles?: Set<string> }} input
 * @returns {{ tags: string[], grepPattern: string, modifiedSpecs: string[] }}
 */
export function selectE2ePlan({ labels = [], changedFiles = [], existingFiles = null } = {}) {
  const tagSet = new Set(['@smoke'])

  for (const label of labels) {
    const trimmed = String(label).trim()
    const match = /^area:([a-z0-9-]+)$/.exec(trimmed)
    if (match) {
      tagSet.add(`@${match[1]}`)
    }
  }

  const modifiedSpecSet = new Set()
  for (const rawFile of changedFiles) {
    const normalized = String(rawFile).trim().replace(/\\/g, '/').replace(/^\.\//, '')
    if (!/^tests\/e2e\/[^/]+\.spec\.ts$/.test(normalized)) continue
    if (existingFiles && !existingFiles.has(normalized)) continue
    modifiedSpecSet.add(normalized)
  }

  const tags = [...tagSet].sort((a, b) => {
    if (a === '@smoke') return -1
    if (b === '@smoke') return 1
    return a.localeCompare(b)
  })
  const escaped = tags.map((tag) => tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const grepPattern = escaped.join('|')
  const modifiedSpecs = [...modifiedSpecSet].sort()

  return { tags, grepPattern, modifiedSpecs }
}

function parseLabelsArg(raw) {
  if (!raw) return []
  const trimmed = raw.trim()
  if (!trimmed) return []
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed)
    return Array.isArray(parsed)
      ? parsed.map((item) => (typeof item === 'string' ? item : item?.name)).filter(Boolean)
      : []
  }
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

function parseFilesArg(raw) {
  if (!raw) return []
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function main() {
  const args = process.argv.slice(2)
  let labelsRaw = process.env.PR_LABELS_JSON ?? process.env.PR_LABELS ?? ''
  let filesRaw = process.env.CHANGED_FILES ?? ''
  let githubOutputPath = ''

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '--labels' && i + 1 < args.length) {
      labelsRaw = args[++i]
    } else if (arg === '--changed-files' && i + 1 < args.length) {
      filesRaw = args[++i]
    } else if (arg === '--github-output' && i + 1 < args.length) {
      githubOutputPath = args[++i]
    }
  }

  const labels = parseLabelsArg(labelsRaw)
  const changedFiles = parseFilesArg(filesRaw)
  const rootDir = process.cwd()
  const existingFiles = new Set(
    changedFiles
      .map((f) => f.replace(/\\/g, '/').replace(/^\.\//, ''))
      .filter((f) => fs.existsSync(path.join(rootDir, f))),
  )

  const plan = selectE2ePlan({ labels, changedFiles, existingFiles })

  if (githubOutputPath) {
    const lines = [
      `tags=${plan.tags.join(',')}`,
      `grep_pattern=${plan.grepPattern}`,
      `modified_specs=${plan.modifiedSpecs.join(' ')}`,
    ]
    fs.appendFileSync(githubOutputPath, `${lines.join('\n')}\n`, 'utf8')
  }

  process.stdout.write(`${JSON.stringify(plan)}\n`)
}

export { SPEC_TAG_MAP }

const currentFile = fileURLToPath(import.meta.url)
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  main()
}
