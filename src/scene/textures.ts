import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import type { GraphicsQuality } from '../game/settings.ts'
import type { Season } from '../game/types.ts'
import { getLodProfile } from './lod.ts'

export interface ProceduralTextureSet {
  cobaltRoof: CanvasTexture
  ochreRoof: CanvasTexture
  stoneMasonry: CanvasTexture
  crimsonWood: CanvasTexture
  timberPlank: CanvasTexture
  waterRipple: CanvasTexture
  riverRipple: CanvasTexture
  meadowNoise: CanvasTexture
  outerMeadow: CanvasTexture
  dragonRelief: CanvasTexture
  crimsonCarpet: CanvasTexture
  gildedRunner: CanvasTexture
  bronzePatina: CanvasTexture
}

const cachedTexturesByQuality = new Map<GraphicsQuality, ProceduralTextureSet>()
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
  ridgeHighlight: string,
): void {
  const isHigh = w >= 256
  const scale = w / 128
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const cols = 8
  const rows = 8
  const colW = w / cols
  const rowH = h / rows
  const seamH = Math.round(3 * scale)

  for (let y = 0; y < rows; y++) {
    const rowY = y * rowH
    ctx.fillStyle = ribDark
    ctx.fillRect(0, rowY, w, seamH)

    if (isHigh) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
      ctx.fillRect(0, rowY + seamH, w, 2)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.06)'
      ctx.fillRect(0, rowY + rowH - 2, w, 2)
    }

    for (let x = 0; x < cols; x++) {
      const ribX = x * colW + 2 * scale
      const ribY = rowY + seamH
      const ribW = 4 * scale
      const ribH = rowH - 4 * scale
      ctx.fillStyle = ribLight
      ctx.fillRect(ribX, ribY, ribW, ribH)

      if (isHigh) {
        ctx.fillStyle = ridgeHighlight
        ctx.fillRect(ribX + 2, ribY + 2, 3, Math.max(2, ribH - 4))
        ctx.fillStyle = 'rgba(0, 0, 0, 0.06)'
        ctx.fillRect(ribX + ribW, ribY, 2, ribH)
      }
    }
  }
}

export function getProceduralTextures(
  quality: GraphicsQuality = 'high',
): ProceduralTextureSet | null {
  if (typeof document === 'undefined') return null
  const lod = getLodProfile(quality)
  if (lod.textureSize === 0) return null

  const cached = cachedTexturesByQuality.get(quality)
  if (cached) return cached

  const size = lod.textureSize
  const isHigh = size >= 256
  const scale = size / 128

  const cobaltRoof = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => drawTilePattern(ctx, w, h, '#ffffff', '#e6effa', '#adc4e0', '#ffffff'),
    2,
    2,
  )

  const ochreRoof = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => drawTilePattern(ctx, w, h, '#ffffff', '#f5ead2', '#cfb78c', '#fffaf0'),
    2,
    2,
  )

  const stoneMasonry = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      ctx.fillStyle = '#f2efe9'
      ctx.fillRect(0, 0, w, h)
      const rows = 4
      const rowH = h / rows
      const mortarW = Math.round(3 * scale)
      for (let r = 0; r < rows; r++) {
        const y = r * rowH
        const offset = (r % 2) * (w / 4)

        if (isHigh) {
          for (let c = 0; c < 2; c++) {
            const bx = (c * (w / 2) + offset) % w
            ctx.fillStyle = (r + c) % 2 === 0 ? '#f6f3ee' : '#ebe6dc'
            ctx.fillRect(bx + mortarW, y + mortarW, w / 2 - mortarW * 2, rowH - mortarW * 2)
            ctx.fillStyle = '#fcfbf8'
            ctx.fillRect(bx + mortarW, y + mortarW, w / 2 - mortarW * 2, 2)
            ctx.fillRect(bx + mortarW, y + mortarW, 2, rowH - mortarW * 2)
          }
          for (let g = 0; g < 14; g++) {
            const gx = ((r * 73 + g * 43) % (w - 8)) + 4
            const gy = y + ((g * 29) % Math.max(4, Math.floor(rowH - 8))) + 4
            ctx.fillStyle = 'rgba(176, 168, 155, 0.28)'
            ctx.fillRect(gx, gy, 3, 2)
          }
        }

        ctx.fillStyle = isHigh ? '#c8c0b3' : '#d3cdc2'
        ctx.fillRect(0, y, w, mortarW)
        for (let c = 0; c < 3; c++) {
          const x = (c * (w / 2) + offset) % w
          ctx.fillRect(x, y, mortarW, rowH)
        }
      }
    },
    3,
    2,
  )

  const crimsonWood = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      ctx.fillStyle = '#f4ecea'
      ctx.fillRect(0, 0, w, h)
      const step = 16 * scale
      const seamW = Math.round(3 * scale)

      if (isHigh) {
        for (let gx = 4; gx < w; gx += 7) {
          ctx.fillStyle = gx % 2 === 0 ? 'rgba(206, 178, 172, 0.3)' : 'rgba(255, 250, 248, 0.35)'
          ctx.fillRect(gx, 12, 2, h - 24)
        }
      }

      for (let x = 0; x < w; x += step) {
        ctx.fillStyle = x % (step * 2) === 0 ? '#dcc4be' : '#eadad6'
        ctx.fillRect(x, 0, seamW, h)
        if (isHigh && x % (step * 2) === 0) {
          ctx.fillStyle = '#fdf9f8'
          ctx.fillRect(x + seamW, 0, 2, h)
        }
      }

      const trimH = Math.round(6 * scale)
      ctx.fillStyle = '#d6bab4'
      ctx.fillRect(0, 0, w, trimH)
      ctx.fillRect(0, h - trimH, w, trimH)
      if (isHigh) {
        ctx.fillStyle = '#ebdfd3'
        ctx.fillRect(0, trimH, w, 2)
        ctx.fillRect(0, h - trimH - 2, w, 2)
      }
    },
    2,
    1,
  )

  const timberPlank = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      ctx.fillStyle = '#f0e7db'
      ctx.fillRect(0, 0, w, h)
      const stepY = 24 * scale
      const seamH = Math.round(3 * scale)

      if (isHigh) {
        for (let gy = 5; gy < h; gy += 6) {
          ctx.fillStyle = gy % 12 === 5 ? 'rgba(186, 163, 134, 0.25)' : 'rgba(252, 248, 241, 0.35)'
          ctx.fillRect(0, gy, w, 2)
        }
      }

      let rowIdx = 0
      for (let y = 0; y < h; y += stepY) {
        ctx.fillStyle = '#cbb79f'
        ctx.fillRect(0, y, w, seamH)
        if (isHigh) {
          ctx.fillStyle = '#faf5ed'
          ctx.fillRect(0, y + seamH, w, 2)
          const buttX = ((rowIdx * 97 + 44) % (w - 16)) + 8
          ctx.fillStyle = '#d4c1aa'
          ctx.fillRect(buttX, y, 2, stepY)
        }
        rowIdx += 1
      }
    },
    2,
    2,
  )

  const drawWaterRipple = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#e6fafd'
    ctx.fillRect(0, 0, w, h)
    const waveCount = 4
    const stepY = h / waveCount

    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = Math.round(3 * scale)
    for (let i = 0; i < waveCount; i++) {
      const y = stepY * 0.5 + i * stepY
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.quadraticCurveTo(w * 0.25, y - 6 * scale, w * 0.5, y)
      ctx.quadraticCurveTo(w * 0.75, y + 6 * scale, w, y)
      ctx.stroke()
    }

    if (isHigh) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)'
      ctx.lineWidth = 2
      for (let i = 0; i < waveCount; i++) {
        const y = i * stepY + 6
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.quadraticCurveTo(w * 0.25, y + 7, w * 0.5, y)
        ctx.quadraticCurveTo(w * 0.75, y - 7, w, y)
        ctx.stroke()
      }
      for (let s = 0; s < 24; s++) {
        const sx = (s * 59) % w
        const sy = (s * 83) % h
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'
        ctx.fillRect(sx, sy, 4, 2)
      }
    }
  }

  const waterRipple = makeCanvasTexture(size, size, drawWaterRipple, 2, 2)
  const riverRipple = makeCanvasTexture(size, size, drawWaterRipple, 18, 18)

  const drawMeadowNoise = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#f6f8f3'
    ctx.fillRect(0, 0, w, h)
    const dotCount = isHigh ? 460 : 160
    for (let i = 0; i < dotCount; i++) {
      const x = (i * 53) % w
      const y = (i * 97) % h
      if (isHigh) {
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(255, 255, 255, 0.48)'
            : i % 3 === 1
              ? 'rgba(202, 214, 190, 0.48)'
              : 'rgba(222, 232, 210, 0.42)'
        const bw = i % 4 === 0 ? 2 : 4
        const bh = i % 4 === 0 ? 6 : 4
        ctx.fillRect(x, y, bw, bh)
      } else {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.4)' : 'rgba(205,215,195,0.45)'
        ctx.fillRect(x, y, 4, 4)
      }
    }
  }

  const meadowNoise = makeCanvasTexture(size, size, drawMeadowNoise, 6, 6)
  const outerMeadow = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      ctx.fillStyle = '#f6f8f3'
      ctx.fillRect(0, 0, w, h)
      const dotCount = isHigh ? 380 : 140
      for (let i = 0; i < dotCount; i++) {
        const x = (i * 61) % w
        const y = (i * 109) % h
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(255, 255, 255, 0.36)'
            : i % 3 === 1
              ? 'rgba(198, 212, 186, 0.36)'
              : 'rgba(218, 228, 206, 0.32)'
        ctx.fillRect(x, y, 4, 4)
      }
    },
    36,
    36,
  )

  const dragonRelief = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      ctx.fillStyle = '#4f4a43'
      ctx.fillRect(0, 0, w, h)

      // Outer carved recess frame
      const border = Math.round(10 * scale)
      ctx.strokeStyle = '#756d61'
      ctx.lineWidth = Math.max(2, Math.round(4 * scale))
      ctx.strokeRect(border, border, w - border * 2, h - border * 2)

      ctx.strokeStyle = '#36322d'
      ctx.lineWidth = Math.max(1, Math.round(2 * scale))
      ctx.strokeRect(border * 1.6, border * 1.6, w - border * 3.2, h - border * 3.2)

      // Auspicious swirling clouds
      ctx.strokeStyle = isHigh ? '#8d8373' : '#7f7667'
      ctx.lineWidth = Math.max(2, Math.round(4 * scale))
      ctx.lineCap = 'round'
      for (const [cx, cy, r] of [
        [w * 0.24, h * 0.3, w * 0.08],
        [w * 0.76, h * 0.7, w * 0.08],
        [w * 0.26, h * 0.72, w * 0.06],
        [w * 0.74, h * 0.28, w * 0.06],
      ]) {
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0.2, Math.PI * 1.65)
        ctx.stroke()
      }

      // Coiled imperial dragon spine + highlight ridge
      ctx.strokeStyle = '#312c27'
      ctx.lineWidth = Math.max(4, Math.round(11 * scale))
      ctx.beginPath()
      ctx.moveTo(w * 0.2, h * 0.65)
      ctx.bezierCurveTo(w * 0.32, h * 0.25, w * 0.5, h * 0.8, w * 0.64, h * 0.32)
      ctx.quadraticCurveTo(w * 0.74, h * 0.2, w * 0.82, h * 0.36)
      ctx.stroke()

      ctx.strokeStyle = isHigh ? '#b5a484' : '#9c8d71'
      ctx.lineWidth = Math.max(2, Math.round(6 * scale))
      ctx.beginPath()
      ctx.moveTo(w * 0.2, h * 0.64)
      ctx.bezierCurveTo(w * 0.32, h * 0.24, w * 0.5, h * 0.79, w * 0.64, h * 0.31)
      ctx.quadraticCurveTo(w * 0.74, h * 0.19, w * 0.82, h * 0.35)
      ctx.stroke()

      // Imperial pearl & dragon crest
      ctx.fillStyle = '#c8af74'
      ctx.beginPath()
      ctx.arc(w * 0.5, h * 0.48, Math.max(3, 7 * scale), 0, Math.PI * 2)
      ctx.fill()

      if (isHigh) {
        ctx.fillStyle = '#dfd0a8'
        ctx.beginPath()
        ctx.arc(w * 0.82, h * 0.35, 5, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    1,
    1,
  )

  const crimsonCarpet = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      ctx.fillStyle = '#991f1a'
      ctx.fillRect(0, 0, w, h)

      // Gold imperial border trim along left & right edges
      const trimW = Math.round(14 * scale)
      ctx.fillStyle = '#dfb152'
      ctx.fillRect(0, 0, trimW, h)
      ctx.fillRect(w - trimW, 0, trimW, h)

      ctx.fillStyle = '#681410'
      ctx.fillRect(trimW, 0, Math.round(3 * scale), h)
      ctx.fillRect(w - trimW - Math.round(3 * scale), 0, Math.round(3 * scale), h)

      // Coiled imperial gold dragon medallion & step weave
      if (isHigh) {
        for (let y = 0; y < h; y += 16) {
          ctx.fillStyle = 'rgba(255, 224, 150, 0.1)'
          ctx.fillRect(trimW + 4, y, w - trimW * 2 - 8, 2)
        }
      }
      ctx.strokeStyle = '#f2cc6c'
      ctx.lineWidth = Math.max(2, Math.round(4 * scale))
      ctx.beginPath()
      ctx.arc(w * 0.5, h * 0.5, w * 0.18, 0, Math.PI * 2)
      ctx.stroke()

      ctx.strokeStyle = '#ffd97e'
      ctx.lineWidth = Math.max(1, Math.round(2.5 * scale))
      ctx.beginPath()
      ctx.arc(w * 0.5, h * 0.5, w * 0.1, 0.25, Math.PI * 1.8)
      ctx.stroke()
    },
    1,
    2,
  )

  const gildedRunner = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      ctx.fillStyle = '#e5cf9d'
      ctx.fillRect(0, 0, w, h)

      // Golden imperial dragon runner down the center
      const runnerW = Math.round(w * 0.44)
      const runnerX = Math.round((w - runnerW) * 0.5)
      ctx.fillStyle = '#d99e32'
      ctx.fillRect(runnerX, 0, runnerW, h)

      ctx.fillStyle = '#f6da7c'
      ctx.fillRect(runnerX + Math.round(4 * scale), 0, runnerW - Math.round(8 * scale), h)

      // Carved stone stair lines & dragon motif
      const stepY = 20 * scale
      for (let y = 0; y < h; y += stepY) {
        ctx.fillStyle = 'rgba(130, 102, 56, 0.28)'
        ctx.fillRect(0, y, w, Math.round(2 * scale))
      }

      ctx.strokeStyle = '#a86716'
      ctx.lineWidth = Math.max(2, Math.round(4 * scale))
      ctx.beginPath()
      ctx.moveTo(w * 0.5, h * 0.12)
      ctx.bezierCurveTo(w * 0.38, h * 0.35, w * 0.62, h * 0.65, w * 0.5, h * 0.88)
      ctx.stroke()
    },
    1,
    2,
  )

  const bronzePatina = makeCanvasTexture(
    size,
    size,
    (ctx, w, h) => {
      ctx.fillStyle = '#6f653d'
      ctx.fillRect(0, 0, w, h)

      const bandCount = 6
      for (let i = 0; i < bandCount; i++) {
        const y = (i * h) / bandCount
        ctx.fillStyle = i % 2 === 0 ? 'rgba(104, 138, 114, 0.28)' : 'rgba(176, 148, 82, 0.24)'
        ctx.fillRect(0, y, w, h / bandCount)
      }

      // Archaic bronze Taotie key-fret band
      ctx.strokeStyle = '#b99d55'
      ctx.lineWidth = Math.max(1.5, Math.round(3 * scale))
      const step = 16 * scale
      for (let x = 0; x < w; x += step) {
        ctx.strokeRect(x + 2 * scale, h * 0.35, step - 4 * scale, h * 0.3)
      }

      if (isHigh) {
        for (let i = 0; i < 140; i++) {
          const px = (i * 67) % w
          const py = (i * 101) % h
          ctx.fillStyle = i % 2 === 0 ? 'rgba(84, 142, 122, 0.35)' : 'rgba(220, 194, 116, 0.22)'
          ctx.fillRect(px, py, 3, 2)
        }
      }
    },
    2,
    1,
  )

  const textureSet: ProceduralTextureSet = {
    cobaltRoof,
    ochreRoof,
    stoneMasonry,
    crimsonWood,
    timberPlank,
    waterRipple,
    riverRipple,
    meadowNoise,
    outerMeadow,
    dragonRelief,
    crimsonCarpet,
    gildedRunner,
    bronzePatina,
  }
  cachedTexturesByQuality.set(quality, textureSet)
  return textureSet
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
  for (const texSet of cachedTexturesByQuality.values()) {
    const nextX = (texSet.waterRipple.offset.x + deltaX) % 1
    const nextY = (texSet.waterRipple.offset.y + deltaY) % 1
    texSet.waterRipple.offset.set(nextX, nextY)

    const rNextX = (texSet.riverRipple.offset.x + deltaX * 1.4) % 1
    const rNextY = (texSet.riverRipple.offset.y + deltaY * 0.75) % 1
    texSet.riverRipple.offset.set(rNextX, rNextY)
  }
}

export function resolveBuildingTextures(graphics: GraphicsQuality, useTextures: boolean) {
  const lod = getLodProfile(graphics)
  const textures = useTextures && lod.textureSize > 0 ? getProceduralTextures(graphics) : null
  const texKey = textures ? `tex-${lod.textureSize}` : 'flat'
  return { lod, textures, texKey }
}
