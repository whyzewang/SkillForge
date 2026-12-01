// Generates build/icon.png (256x256) and build/icon.ico from a tiny procedural star.
// No image libraries required; PNG is encoded by hand and wrapped in an ICO container.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SIZE = 256
const SS = 3
const OUT_DIR = resolve('build')

const BG_TOP = [16, 26, 48]
const BG_BOTTOM = [7, 12, 22]
const GOLD = [245, 196, 81]
const GOLD_LIGHT = [255, 228, 150]
const STAR_WHITE = [255, 244, 214]

const CX = SIZE / 2
const CY = SIZE / 2
const OUTER = 86
const INNER = 25
const RADIUS = 56

const star = []
for (let i = 0; i < 8; i += 1) {
  const angle = -Math.PI / 2 + (i * Math.PI) / 4
  const r = i % 2 === 0 ? OUTER : INNER
  star.push([CX + Math.cos(angle) * r, CY + Math.sin(angle) * r])
}

const dots = [
  [58, 62, 2.6],
  [198, 54, 1.8],
  [206, 190, 2.2],
  [50, 196, 1.6]
]

function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function insideRoundedRect(x, y) {
  const r = RADIUS
  const cxp = Math.min(Math.max(x, r), SIZE - r)
  const cyp = Math.min(Math.max(y, r), SIZE - r)
  const dx = x - cxp
  const dy = y - cyp
  return dx * dx + dy * dy <= r * r
}

function pointInPolygon(px, py, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function sample(x, y) {
  if (!insideRoundedRect(x, y)) return [0, 0, 0, 0]

  const t = y / SIZE
  let color = mix(BG_TOP, BG_BOTTOM, t)

  const dx = x - CX
  const dy = y - CY
  const dist = Math.sqrt(dx * dx + dy * dy)
  const glow = Math.pow(Math.max(0, 1 - dist / (SIZE * 0.6)), 2)
  color = mix(color, GOLD, glow * 0.16)

  for (const [dotX, dotY, dotR] of dots) {
    const d = Math.hypot(x - dotX, y - dotY)
    if (d < dotR) color = mix(color, STAR_WHITE, 0.55 * (1 - d / dotR))
  }

  if (pointInPolygon(x, y, star)) {
    const brilliance = Math.min(1, Math.max(0, 1 - dist / (OUTER * 0.95)))
    color = mix(GOLD, GOLD_LIGHT, brilliance)
  }

  return [Math.round(color[0]), Math.round(color[1]), Math.round(color[2]), 255]
}

const rgba = Buffer.alloc(SIZE * SIZE * 4)
for (let y = 0; y < SIZE; y += 1) {
  for (let x = 0; x < SIZE; x += 1) {
    let r = 0
    let g = 0
    let b = 0
    let a = 0
    for (let sy = 0; sy < SS; sy += 1) {
      for (let sx = 0; sx < SS; sx += 1) {
        const [pr, pg, pb, pa] = sample(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS)
        const weight = pa / 255
        r += pr * weight
        g += pg * weight
        b += pb * weight
        a += pa
      }
    }
    const n = SS * SS
    const alpha = a / n
    const weightSum = a / 255 || 1
    const offset = (y * SIZE + x) * 4
    rgba[offset] = Math.round(r / weightSum)
    rgba[offset + 1] = Math.round(g / weightSum)
    rgba[offset + 2] = Math.round(b / weightSum)
    rgba[offset + 3] = Math.round(alpha)
  }
}

const CRC_TABLE = new Int32Array(256)
for (let n = 0; n < 256; n += 1) {
  let c = n
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  CRC_TABLE[n] = c
}

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([length, typeBuf, data, crc])
}

function encodePng(width, height, pixels) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const idat = deflateSync(raw, { level: 9 })
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0))
  ])
}

function encodeIco(png) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(1, 4)
  const entry = Buffer.alloc(16)
  entry[0] = 0
  entry[1] = 0
  entry[2] = 0
  entry[3] = 0
  entry.writeUInt16LE(1, 4)
  entry.writeUInt16LE(32, 6)
  entry.writeUInt32LE(png.length, 8)
  entry.writeUInt32LE(header.length + entry.length, 12)
  return Buffer.concat([header, entry, png])
}

mkdirSync(OUT_DIR, { recursive: true })
const png = encodePng(SIZE, SIZE, rgba)
writeFileSync(resolve(OUT_DIR, 'icon.png'), png)
writeFileSync(resolve(OUT_DIR, 'icon.ico'), encodeIco(png))
console.log('Generated build/icon.png and build/icon.ico')
