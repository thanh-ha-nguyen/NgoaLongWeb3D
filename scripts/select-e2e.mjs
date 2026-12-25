import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Pure helper to build a fast Playwright PR Gate plan:
 * always runs `@smoke` plus any modified `tests/e2e/*.spec.ts` files.
 * Full suite E2E runs in `e2e-release.yml` before Human Checkpoint 2.
 *
 * @param {{ changedFiles?: string[], existingFiles?: Set<string> | null }} input
 * @returns {{ tags: string[], grepPattern: string, modifiedSpecs: string[], shards: string[] }}
 */
export function selectE2ePlan({ changedFiles = [], existingFiles = null } = {}) {
  const modifiedSpecSet = new Set()
  for (const rawFile of changedFiles) {
    const normalized = String(rawFile).trim().replace(/\\/g, '/').replace(/^\.\//, '')
    if (!/^tests\/e2e\/[^/]+\.spec\.ts$/.test(normalized)) continue
    if (existingFiles && !existingFiles.has(normalized)) continue
    modifiedSpecSet.add(normalized)
  }

  const tags = ['@smoke']
  const grepPattern = '@smoke'
  const modifiedSpecs = [...modifiedSpecSet].sort()
  const shards = modifiedSpecs.length > 1 ? ['1/4', '2/4', '3/4', '4/4'] : ['1/1']

  return { tags, grepPattern, modifiedSpecs, shards }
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
  let filesRaw = process.env.CHANGED_FILES ?? ''
  let githubOutputPath = ''

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '--changed-files' && i + 1 < args.length) {
      filesRaw = args[++i]
    } else if (arg === '--github-output' && i + 1 < args.length) {
      githubOutputPath = args[++i]
    }
  }

  const changedFiles = parseFilesArg(filesRaw)
  const rootDir = process.cwd()
  const existingFiles = new Set(
    changedFiles
      .map((f) => f.replace(/\\/g, '/').replace(/^\.\//, ''))
      .filter((f) => fs.existsSync(path.join(rootDir, f))),
  )

  const plan = selectE2ePlan({ changedFiles, existingFiles })

  if (githubOutputPath) {
    const lines = [
      `tags=${plan.tags.join(',')}`,
      `grep_pattern=${plan.grepPattern}`,
      `modified_specs=${plan.modifiedSpecs.join(' ')}`,
      `shards=${JSON.stringify(plan.shards)}`,
    ]
    fs.appendFileSync(githubOutputPath, `${lines.join('\n')}\n`, 'utf8')
  }

  process.stdout.write(`${JSON.stringify(plan)}\n`)
}

const currentFile = fileURLToPath(import.meta.url)
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  main()
}
