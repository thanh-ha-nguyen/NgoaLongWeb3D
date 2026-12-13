import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ASSETS_DIR = path.dirname(fileURLToPath(import.meta.url))
const MODELS_DIR = path.join(ASSETS_DIR, 'models')

if (!existsSync(MODELS_DIR)) {
  console.log('No assets/models directory found; 0 GLB models to generate.')
  process.exit(0)
}

const entries = readdirSync(MODELS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()

let generatedCount = 0

for (const slug of entries) {
  const scriptPath = path.join(MODELS_DIR, slug, 'generate.mjs')
  if (!existsSync(scriptPath)) {
    continue
  }

  console.log(`Generating 3D model for "${slug}"...`)
  const result = spawnSync(process.execPath, [scriptPath], {
    stdio: 'inherit',
  })

  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
  generatedCount++
}

console.log(`Generated ${generatedCount} GLB model(s).`)
