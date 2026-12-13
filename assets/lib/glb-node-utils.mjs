import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { deflateSync } from 'node:zlib'
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const crcInput = Buffer.concat([typeBytes, data])
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(crcInput), 0)
  return Buffer.concat([len, typeBytes, data, crcBuf])
}

export function encodeRgbaPng(width, height, rgba) {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1)
    raw[rowStart] = 0
    const srcStart = y * stride
    raw.set(rgba.subarray(srcStart, srcStart + stride), rowStart + 1)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const idatData = deflateSync(raw, { level: 6 })
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idatData),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

export function installNodeGlbShims() {
  if (typeof globalThis.ImageData === 'undefined') {
    globalThis.ImageData = class NodeImageData {
      constructor(data, width, height) {
        this.data = data
        this.width = width
        this.height = height
      }
    }
  }

  if (typeof globalThis.OffscreenCanvas === 'undefined') {
    globalThis.OffscreenCanvas = class NodeOffscreenCanvas {
      constructor(width, height) {
        this.width = width
        this.height = height
        this._rgba = new Uint8Array(width * height * 4)
      }

      getContext() {
        const canvas = this
        return {
          translate() {},
          scale() {},
          putImageData(imageData) {
            canvas._rgba = new Uint8Array(imageData.data)
            canvas.width = imageData.width
            canvas.height = imageData.height
          },
          getImageData(_sx, _sy, sw, sh) {
            const out = new Uint8ClampedArray(sw * sh * 4)
            const srcLen = Math.min(out.length, canvas._rgba.length)
            out.set(canvas._rgba.subarray(0, srcLen))
            return new globalThis.ImageData(out, sw, sh)
          },
          drawImage(image) {
            if (image && image._rgba) {
              canvas._rgba = new Uint8Array(image._rgba)
              canvas.width = image.width
              canvas.height = image.height
            } else if (image && image.data) {
              canvas._rgba = new Uint8Array(image.data)
              canvas.width = image.width
              canvas.height = image.height
            }
          },
        }
      }

      convertToBlob({ type = 'image/png' } = {}) {
        const pngBytes = encodeRgbaPng(this.width, this.height, this._rgba)
        return Promise.resolve(new Blob([pngBytes], { type }))
      }
    }
  }

  if (typeof globalThis.FileReader === 'undefined') {
    globalThis.FileReader = class NodeFileReader {
      result = null
      onloadend = null
      onerror = null

      readAsArrayBuffer(blob) {
        blob
          .arrayBuffer()
          .then((buf) => {
            this.result = buf
            this.onloadend?.({ target: this })
          })
          .catch((err) => {
            this.onerror?.(err)
          })
      }

      readAsDataURL(blob) {
        blob
          .arrayBuffer()
          .then((buf) => {
            const base64 = Buffer.from(buf).toString('base64')
            const mime = blob.type || 'application/octet-stream'
            this.result = `data:${mime};base64,${base64}`
            this.onloadend?.({ target: this })
          })
          .catch((err) => {
            this.onerror?.(err)
          })
      }
    }
  }
}

export function hash2D(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)
  n = (n ^ (n >>> 13)) >>> 0
  n = Math.imul(n, 1274126177) >>> 0
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

export function smoothNoise2D(u, v, freq, seed) {
  const gx = u * freq
  const gy = v * freq
  const ix = Math.floor(gx)
  const iy = Math.floor(gy)
  const fx = gx - ix
  const fy = gy - iy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const x0 = ((ix % freq) + freq) % freq
  const x1 = (x0 + 1) % freq
  const y0 = ((iy % freq) + freq) % freq
  const y1 = (y0 + 1) % freq
  const n00 = hash2D(x0, y0, seed)
  const n10 = hash2D(x1, y0, seed)
  const n01 = hash2D(x0, y1, seed)
  const n11 = hash2D(x1, y1, seed)
  const nx0 = n00 + (n10 - n00) * sx
  const nx1 = n01 + (n11 - n01) * sx
  return nx0 + (nx1 - nx0) * sy
}

export function makeNormalMapFromHeight(width, height, heightFn, strength, repeat = 1) {
  const heights = new Float32Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      heights[y * width + x] = heightFn(x / width, y / height, x, y)
    }
  }

  const rgba = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    const ym = (y - 1 + height) % height
    const yp = (y + 1) % height
    for (let x = 0; x < width; x++) {
      const xm = (x - 1 + width) % width
      const xp = (x + 1) % width
      const dx = (heights[y * width + xp] - heights[y * width + xm]) * strength
      const dy = (heights[yp * width + x] - heights[ym * width + x]) * strength
      const nx = -dx
      const ny = -dy
      const nz = 1.0
      const invLen = 1 / Math.hypot(nx, ny, nz)
      const idx = (y * width + x) * 4
      rgba[idx + 0] = Math.round((nx * invLen * 0.5 + 0.5) * 255)
      rgba[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255)
      rgba[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255)
      rgba[idx + 3] = 255
    }
  }

  const tex = new THREE.DataTexture(rgba, width, height, THREE.RGBAFormat)
  tex.flipY = false
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat, repeat)
  tex.needsUpdate = true
  return tex
}

export function makeRgbaTexture(width, height, pixelFn, clamp = true) {
  const rgba = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    const v = y / Math.max(1, height - 1)
    for (let x = 0; x < width; x++) {
      const u = x / Math.max(1, width - 1)
      const [r, g, b, a] = pixelFn(u, v, x, y)
      const idx = (y * width + x) * 4
      rgba[idx + 0] = Math.max(0, Math.min(255, Math.round(r * 255)))
      rgba[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)))
      rgba[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)))
      rgba[idx + 3] = Math.max(0, Math.min(255, Math.round(a * 255)))
    }
  }

  const tex = new THREE.DataTexture(rgba, width, height, THREE.RGBAFormat)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.flipY = false
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  tex.needsUpdate = true
  return tex
}

export async function exportGlbToFile(scene, animations, outputPath) {
  installNodeGlbShims()
  const exporter = new GLTFExporter()
  const glbBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      scene,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(Buffer.from(result))
        } else {
          reject(new Error('Expected binary ArrayBuffer from GLTFExporter'))
        }
      },
      reject,
      {
        binary: true,
        animations,
      },
    )
  })

  mkdirSync(path.dirname(outputPath), { recursive: true })
  writeFileSync(outputPath, glbBuffer)
  return glbBuffer.byteLength
}
