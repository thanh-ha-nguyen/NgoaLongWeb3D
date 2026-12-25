import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

interface PublicGlbEntry {
  id: string
  glbPath: string
  nameVi?: string
  nameEn?: string
  titleVi?: string
  titleEn?: string
}

interface TieredLodEntry {
  glbPath: string
  relativeGlbPath?: string
  glbDriveId?: string
  fileSizeBytes?: number
  vertices?: number
  triangles?: number
}

interface TieredManifestEntry {
  id: string
  buildingId?: string
  kitId?: string
  nameVi?: string
  nameEn?: string
  titleVi?: string
  titleEn?: string
  footprint?: [number, number]
  hasSnow?: boolean
  hasCourtyard?: boolean
  parts?: string[]
  blendDriveId?: string
  lods?: Partial<Record<'low' | 'medium' | 'high', TieredLodEntry>>
}

const TIERED_LODS = ['low', 'medium', 'high'] as const

function readJsonArray<T>(filePath: string): T[] {
  if (!existsSync(filePath)) return []
  try {
    const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'))
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function readCharacterManifestMap(publicModelsDir: string): Map<string, PublicGlbEntry> {
  const map = new Map<string, PublicGlbEntry>()
  const splitEntries = readJsonArray<PublicGlbEntry>(
    path.join(publicModelsDir, 'characters', 'manifest.json'),
  )
  const legacyEntries =
    splitEntries.length > 0
      ? splitEntries
      : readJsonArray<PublicGlbEntry>(path.join(publicModelsDir, 'manifest.json'))
  for (const item of legacyEntries) {
    if (item && typeof item === 'object' && typeof item.id === 'string') {
      map.set(item.id, item)
    }
  }
  return map
}

function scanCharacterModels(publicModelsDir: string): PublicGlbEntry[] {
  if (!existsSync(publicModelsDir)) return []
  const generatedMap = readCharacterManifestMap(publicModelsDir)
  const entries: PublicGlbEntry[] = []

  const charsDir = path.join(publicModelsDir, 'characters')
  if (existsSync(charsDir)) {
    for (const item of readdirSync(charsDir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      if (item.isDirectory()) {
        const expected = path.join(charsDir, item.name, `${item.name}.glb`)
        if (!existsSync(expected)) continue
        const fromManifest = generatedMap.get(item.name)
        const entry: PublicGlbEntry = {
          id: item.name,
          glbPath: `/models/characters/${item.name}/${item.name}.glb`,
        }
        if (fromManifest?.nameVi) entry.nameVi = fromManifest.nameVi
        if (fromManifest?.nameEn) entry.nameEn = fromManifest.nameEn
        if (fromManifest?.titleVi) entry.titleVi = fromManifest.titleVi
        if (fromManifest?.titleEn) entry.titleEn = fromManifest.titleEn
        entries.push(entry)
      } else if (item.isFile() && item.name.toLowerCase().endsWith('.glb')) {
        const stem = item.name.slice(0, -4)
        const fromManifest = generatedMap.get(stem)
        const entry: PublicGlbEntry = {
          id: stem,
          glbPath: `/models/characters/${item.name}`,
        }
        if (fromManifest?.nameVi) entry.nameVi = fromManifest.nameVi
        if (fromManifest?.nameEn) entry.nameEn = fromManifest.nameEn
        if (fromManifest?.titleVi) entry.titleVi = fromManifest.titleVi
        if (fromManifest?.titleEn) entry.titleEn = fromManifest.titleEn
        entries.push(entry)
      }
    }
    return entries
  }

  // Legacy fallback: scan top-level /models/*.glb excluding buildings/ and environment/
  for (const item of readdirSync(publicModelsDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    if (item.isDirectory()) {
      if (item.name === 'buildings' || item.name === 'environment') continue
      const nestedGlb = path.join(publicModelsDir, item.name, `${item.name}.glb`)
      if (!existsSync(nestedGlb)) continue
      const fromManifest = generatedMap.get(item.name)
      const entry: PublicGlbEntry = {
        id: item.name,
        glbPath: `/models/${item.name}/${item.name}.glb`,
      }
      if (fromManifest?.nameVi) entry.nameVi = fromManifest.nameVi
      if (fromManifest?.nameEn) entry.nameEn = fromManifest.nameEn
      if (fromManifest?.titleVi) entry.titleVi = fromManifest.titleVi
      if (fromManifest?.titleEn) entry.titleEn = fromManifest.titleEn
      entries.push(entry)
    } else if (item.isFile() && item.name.toLowerCase().endsWith('.glb')) {
      const stem = item.name.slice(0, -4)
      const fromManifest = generatedMap.get(stem)
      const entry: PublicGlbEntry = {
        id: stem,
        glbPath: `/models/${stem}.glb`,
      }
      if (fromManifest?.nameVi) entry.nameVi = fromManifest.nameVi
      if (fromManifest?.nameEn) entry.nameEn = fromManifest.nameEn
      if (fromManifest?.titleVi) entry.titleVi = fromManifest.titleVi
      if (fromManifest?.titleEn) entry.titleEn = fromManifest.titleEn
      entries.push(entry)
    }
  }

  return entries
}

function scanTieredModels(
  publicModelsDir: string,
  category: 'buildings' | 'environment',
  secondaryKey: 'buildingId' | 'kitId',
): TieredManifestEntry[] {
  const catDir = path.join(publicModelsDir, category)
  if (!existsSync(catDir)) return []

  const manifestEntries = readJsonArray<TieredManifestEntry>(path.join(catDir, 'manifest.json'))
  const manifestMap = new Map<string, TieredManifestEntry>()
  for (const item of manifestEntries) {
    if (item && typeof item === 'object' && typeof item.id === 'string' && item.id.trim()) {
      manifestMap.set(item.id.trim(), item)
    }
  }

  const result: TieredManifestEntry[] = []
  for (const item of readdirSync(catDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    if (!item.isDirectory()) continue
    const slug = item.name
    const lods: Partial<Record<'low' | 'medium' | 'high', TieredLodEntry>> = {}
    const fromManifest = manifestMap.get(slug)
    for (const tier of TIERED_LODS) {
      const glbFile = path.join(catDir, slug, `${slug}.${tier}.glb`)
      if (!existsSync(glbFile)) continue
      const tierMeta = fromManifest?.lods?.[tier]
      lods[tier] = {
        ...tierMeta,
        glbPath: `/models/${category}/${slug}/${slug}.${tier}.glb`,
      }
    }
    if (Object.keys(lods).length === 0) continue
    result.push({
      ...fromManifest,
      id: slug,
      [secondaryKey]: fromManifest?.[secondaryKey] ?? slug,
      lods,
    })
  }
  return result
}

function publicModelsManifestPlugin(): Plugin {
  let publicModelsDir = path.resolve(process.cwd(), 'public', 'models')

  return {
    name: 'ngoalong-public-models-manifest',
    configResolved(config) {
      publicModelsDir = path.resolve(config.root, 'public', 'models')
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url ?? ''
        const pathname = rawUrl.split('?')[0]
        if (req.method !== 'GET') {
          next()
          return
        }
        if (
          pathname.endsWith('/models/manifest.json') ||
          pathname.endsWith('/models/characters/manifest.json')
        ) {
          const payload = JSON.stringify(scanCharacterModels(publicModelsDir))
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(payload)
          return
        }
        if (pathname.endsWith('/models/buildings/manifest.json')) {
          const payload = JSON.stringify(
            scanTieredModels(publicModelsDir, 'buildings', 'buildingId'),
          )
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(payload)
          return
        }
        if (pathname.endsWith('/models/environment/manifest.json')) {
          const payload = JSON.stringify(scanTieredModels(publicModelsDir, 'environment', 'kitId'))
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(payload)
          return
        }
        next()
      })
    },
    generateBundle() {
      const characters = JSON.stringify(scanCharacterModels(publicModelsDir), null, 2)
      const buildings = JSON.stringify(
        scanTieredModels(publicModelsDir, 'buildings', 'buildingId'),
        null,
        2,
      )
      const environment = JSON.stringify(
        scanTieredModels(publicModelsDir, 'environment', 'kitId'),
        null,
        2,
      )
      this.emitFile({
        type: 'asset',
        fileName: 'models/manifest.json',
        source: characters,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'models/characters/manifest.json',
        source: characters,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'models/buildings/manifest.json',
        source: buildings,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'models/environment/manifest.json',
        source: environment,
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [react(), publicModelsManifestPlugin()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?(?:react|react-dom|scheduler)[\\/]/,
              priority: 30,
            },
            {
              name: 'three-core',
              test: /node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?three[\\/]build[\\/]three\.core\.js$/,
              priority: 25,
            },
            {
              name: 'three-gltf',
              test: /node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?three[\\/]examples[\\/]/,
              priority: 22,
              includeDependenciesRecursively: false,
            },
            {
              name: 'three-render',
              test: /node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?three[\\/]/,
              priority: 20,
            },
            {
              name: 'r3f-ecosystem',
              test: /node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?(?:@react-three|three-stdlib|its-fine|react-use-measure|suspend-react|use-sync-external-store|zustand|@babel[\\/]runtime)[\\/]/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
})
