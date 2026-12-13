import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

interface PublicGlbEntry {
  id: string
  glbPath: string
}

function scanPublicModels(publicModelsDir: string): PublicGlbEntry[] {
  if (!existsSync(publicModelsDir)) return []
  const entries: PublicGlbEntry[] = []

  function walk(currentDir: string, prefix: string) {
    const items = readdirSync(currentDir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )
    for (const item of items) {
      if (item.isDirectory()) {
        walk(path.join(currentDir, item.name), prefix ? `${prefix}/${item.name}` : item.name)
      } else if (item.isFile() && item.name.toLowerCase().endsWith('.glb')) {
        const stem = item.name.slice(0, -4)
        const id = prefix ? `${prefix}/${stem}` : stem
        entries.push({
          id,
          glbPath: `/models/${id}.glb`,
        })
      }
    }
  }

  walk(publicModelsDir, '')
  return entries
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
        if (req.method === 'GET' && pathname.endsWith('/models/manifest.json')) {
          const payload = JSON.stringify(scanPublicModels(publicModelsDir))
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
      this.emitFile({
        type: 'asset',
        fileName: 'models/manifest.json',
        source: JSON.stringify(scanPublicModels(publicModelsDir), null, 2),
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
