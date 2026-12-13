import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ASSETS_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(ASSETS_DIR, '..')
const MODELS_DIR = path.join(ASSETS_DIR, 'models')
const OUT_DIR = path.join(ROOT_DIR, 'public', 'models')
const EXPORT_SCRIPT = path.join(ASSETS_DIR, 'lib', 'export-glb.py')

if (!existsSync(MODELS_DIR)) {
  console.log('No assets/models directory found; 0 GLB models to export.')
  process.exit(0)
}

const entries = readdirSync(MODELS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()

const blendTargets = []
for (const slug of entries) {
  const blendPath = path.join(MODELS_DIR, slug, `${slug}.blend`)
  if (existsSync(blendPath)) {
    blendTargets.push({ slug, blendPath })
  }
}

if (blendTargets.length === 0) {
  console.log('No .blend models found under assets/models/; 0 GLB models to export.')
  process.exit(0)
}

function resolveBlenderBin() {
  if (process.env.BLENDER_BIN) {
    return process.env.BLENDER_BIN
  }
  const macAppBin = '/Applications/Blender.app/Contents/MacOS/Blender'
  if (process.platform === 'darwin' && existsSync(macAppBin)) {
    return macAppBin
  }
  return 'blender'
}

const blenderBin = resolveBlenderBin()
mkdirSync(OUT_DIR, { recursive: true })

let exportedCount = 0
for (const { slug, blendPath } of blendTargets) {
  const outGlbPath = path.join(OUT_DIR, `${slug}.glb`)
  console.log(`Exporting 3D model "${slug}" from ${path.relative(ROOT_DIR, blendPath)}...`)

  const result = spawnSync(
    blenderBin,
    ['--background', blendPath, '--python', EXPORT_SCRIPT, '--', outGlbPath],
    { stdio: 'inherit' },
  )

  if (result.error) {
    console.error(`Failed to launch Blender (${blenderBin}): ${result.error.message}`)
    process.exit(1)
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
  exportedCount++
}

console.log(`Exported ${exportedCount} GLB model(s).`)
