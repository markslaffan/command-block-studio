import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'

const SIZES = [16, 32, 48, 128]
const GRID = 16

const C = {
  bg: [18, 12, 30, 255],
  face: [107, 70, 163, 255],
  light: [139, 92, 246, 255],
  shadow: [59, 37, 96, 255],
  screen: [10, 15, 30, 255],
  text: [34, 211, 238, 255],
  chain: [245, 158, 11, 255],
}

function buildGrid() {
  const grid = Array.from({ length: GRID }, () => Array.from({ length: GRID }, () => C.bg))

  for (let y = 1; y <= 14; y += 1) {
    for (let x = 1; x <= 14; x += 1) grid[y][x] = C.face
  }
  for (let x = 2; x <= 13; x += 1) {
    grid[1][x] = C.light
    grid[14][x] = C.shadow
  }
  for (let y = 2; y <= 13; y += 1) {
    grid[y][1] = C.light
    grid[y][14] = C.shadow
  }

  for (let y = 4; y <= 10; y += 1) {
    for (let x = 3; x <= 12; x += 1) grid[y][x] = C.screen
  }

  const arrow = [
    [4, 5],
    [5, 6],
    [6, 7],
    [5, 8],
    [4, 9],
    [9, 9],
    [10, 9],
  ]
  for (const [x, y] of arrow) grid[y][x] = C.text
  for (const x of [4, 7, 10]) grid[12][x] = C.chain

  return grid
}

function crc32(buffer) {
  let table = crc32.table
  if (!table) {
    table = new Uint32Array(256)
    for (let n = 0; n < 256; n += 1) {
      let c = n
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      table[n] = c >>> 0
    }
    crc32.table = table
  }
  let crc = 0xffffffff
  for (const byte of buffer) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const typeBuffer = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0)
  return Buffer.concat([length, typeBuffer, data, crc])
}

function encodePng(size, grid) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const stride = 1 + size * 4
  const raw = Buffer.alloc(size * stride)

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * stride
    raw[rowStart] = 0 // no filter
    const sourceY = Math.floor((y * GRID) / size)
    for (let x = 0; x < size; x += 1) {
      const sourceX = Math.floor((x * GRID) / size)
      const [r, g, b, a] = grid[sourceY][sourceX]
      const offset = rowStart + 1 + x * 4
      raw[offset] = r
      raw[offset + 1] = g
      raw[offset + 2] = b
      raw[offset + 3] = a
    }
  }

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const grid = buildGrid()
const outputDir = join(process.cwd(), 'public', 'icons')
mkdirSync(outputDir, { recursive: true })

for (const size of SIZES) {
  const path = join(outputDir, `icon-${size}.png`)
  writeFileSync(path, encodePng(size, grid))
  console.log(`wrote ${path}`)
}
