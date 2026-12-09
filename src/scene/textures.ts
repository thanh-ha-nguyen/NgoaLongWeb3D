import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import type { Season } from '../game/types.ts'

export interface ProceduralTextureSet {
  cobaltRoof: CanvasTexture
  ochreRoof: CanvasTexture
  stoneMasonry: CanvasTexture
  crimsonWood: CanvasTexture
  timberPlank: CanvasTexture
  waterRipple: CanvasTexture
  meadowNoise: CanvasTexture
}

let cachedTextures: ProceduralTextureSet | null = null
const cachedSkyTextures = new Map<string, CanvasTexture>()

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) {
    draw(ctx, width, height)
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.needsUpdate = true
  return tex
}

function drawTilePattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  base: string,
  ribLight: string,
  ribDark: string,
): void {
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const cols = 8
  const rows = 8
  const colW = w / cols
  const rowH = h / rows

  for (let y = 0; y < rows; y++) {
    ctx.fillStyle = ribDark
    ctx.fillRect(0, y * rowH, w, 3)
    for (let x = 0; x < cols; x++) {
      ctx.fillStyle = ribLight
      ctx.fillRect(x * colW + 2, y * rowH + 3, 4, rowH - 4)
    }
  }
}

export function getProceduralTextures(): ProceduralTextureSet | null {
  if (typeof document === 'undefined') return null
  if (cachedTextures) return cachedTextures

  const cobaltRoof = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => drawTilePattern(ctx, w, h, '#ffffff', '#e6effa', '#adc4e0'),
    2,
    2,
  )

  const ochreRoof = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => drawTilePattern(ctx, w, h, '#ffffff', '#f5ead2', '#cfb78c'),
    2,
    2,
  )

  const stoneMasonry = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#f2efe9'
      ctx.fillRect(0, 0, w, h)
      const rows = 4
      const rowH = h / rows
      for (let r = 0; r < rows; r++) {
        const y = r * rowH
        ctx.fillStyle = '#d3cdc2'
        ctx.fillRect(0, y, w, 3)
        const offset = (r % 2) * (w / 4)
        for (let c = 0; c < 3; c++) {
          const x = (c * (w / 2) + offset) % w
          ctx.fillRect(x, y, 3, rowH)
        }
      }
    },
    3,
    2,
  )

  const crimsonWood = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#f4ecea'
      ctx.fillRect(0, 0, w, h)
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = x % 32 === 0 ? '#dcc4be' : '#eadad6'
        ctx.fillRect(x, 0, 3, h)
      }
      ctx.fillStyle = '#d6bab4'
      ctx.fillRect(0, 0, w, 6)
      ctx.fillRect(0, h - 6, w, 6)
    },
    2,
    1,
  )

  const timberPlank = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#f0e7db'
      ctx.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 24) {
        ctx.fillStyle = '#cbb79f'
        ctx.fillRect(0, y, w, 3)
      }
    },
    2,
    2,
  )

  const waterRipple = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#e6fafd'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 3
      for (let y = 14; y < h; y += 28) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.quadraticCurveTo(w * 0.25, y - 6, w * 0.5, y)
        ctx.quadraticCurveTo(w * 0.75, y + 6, w, y)
        ctx.stroke()
      }
    },
    2,
    2,
  )

  const meadowNoise = makeCanvasTexture(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#f6f8f3'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 160; i++) {
        const x = (i * 53) % w
        const y = (i * 97) % h
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.4)' : 'rgba(205,215,195,0.45)'
        ctx.fillRect(x, y, 4, 4)
      }
    },
    6,
    6,
  )

  cachedTextures = {
    cobaltRoof,
    ochreRoof,
    stoneMasonry,
    crimsonWood,
    timberPlank,
    waterRipple,
    meadowNoise,
  }
  return cachedTextures
}

const SKY_STOPS: Record<Season | 'battle', [string, string, string]> = {
  spring: ['#3e6e8f', '#78a8c2', '#b9d5df'],
  summer: ['#2d6491', '#5a97be', '#a6d2e4'],
  autumn: ['#5d5460', '#9b836f', '#d9bfa0'],
  winter: ['#4c6178', '#8398ad', '#c5d3df'],
  battle: ['#13241c', '#1e392a', '#2c4d39'],
}

export function getSeasonSkyTexture(key: Season | 'battle'): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const existing = cachedSkyTextures.get(key)
  if (existing) return existing

  const stops = SKY_STOPS[key]
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256)
    grad.addColorStop(0, stops[0])
    grad.addColorStop(0.55, stops[1])
    grad.addColorStop(1, stops[2])
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 256)
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  cachedSkyTextures.set(key, tex)
  return tex
}

export function advanceWaterTextureOffset(deltaY: number, deltaX = 0): void {
  if (!cachedTextures) return
  const nextX = (cachedTextures.waterRipple.offset.x + deltaX) % 1
  const nextY = (cachedTextures.waterRipple.offset.y + deltaY) % 1
  cachedTextures.waterRipple.offset.set(nextX, nextY)
}
