import { GROUT_COLORS } from '../constants/palette'
import type { GroutColorKey, TileShape } from '../types/sento'

/**
 * Deterministic fast hash for per-tile kiln firing variation (焼きムラ)
 */
export function tileHash(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635
  n = (n ^ (n >> 13)) * 1274126177
  return ((n ^ (n >> 16)) >>> 0) / 4294967295
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

export function applyKilnVariation(
  r: number,
  g: number,
  b: number,
  x: number,
  y: number,
  strength = 1
): [number, number, number] {
  const h1 = tileHash(x, y) - 0.5 // -0.5..0.5
  const h2 = tileHash(x + 19, y + 73) - 0.5
  const lShift = h1 * 18 * strength
  const warmShift = h2 * 7 * strength
  return [
    Math.max(0, Math.min(255, Math.round(r + lShift + warmShift))),
    Math.max(0, Math.min(255, Math.round(g + lShift))),
    Math.max(0, Math.min(255, Math.round(b + lShift - warmShift * 0.7))),
  ]
}

/**
 * Renders the 2D albedo canvas of the mosaic tile wall (used both for 3D albedo texture
 * and for standalone 2D tile PNG export).
 */
export function renderMosaicAlbedoCanvas(
  canvas: HTMLCanvasElement,
  tiles: Uint8Array,
  gridW: number,
  gridH: number,
  paletteHex: string[],
  tileShape: TileShape,
  groutColor: GroutColorKey,
  cellPx: number
): void {
  const w = gridW * cellPx
  const h = gridH * cellPx
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Fill grout background
  ctx.fillStyle = GROUT_COLORS[groutColor].hex
  ctx.fillRect(0, 0, w, h)

  // Pre-parse palette RGB
  const rgbPalette = paletteHex.map(hexToRgb)
  // Authentic thin mosaic grout (1px hairline between tightly packed ceramic tiles)
  const groutPx = cellPx >= 14 ? 1.5 : 1
  const inner = Math.max(2, cellPx - groutPx)
  const offset = groutPx * 0.5
  const useFastSquare = tileShape === 'square' && cellPx <= 10
  const radius = tileShape === 'round' ? inner / 2 : Math.max(1, inner * 0.14)

  for (let y = 0; y < gridH; y++) {
    const py = y * cellPx + offset
    for (let x = 0; x < gridW; x++) {
      const idx = tiles[y * gridW + x]
      const base = rgbPalette[idx] ?? rgbPalette[0]
      const [r, g, b] = applyKilnVariation(base[0], base[1], base[2], x, y, 1)
      const px = x * cellPx + offset

      ctx.fillStyle = `rgb(${r},${g},${b})`
      if (tileShape === 'round') {
        ctx.beginPath()
        ctx.arc(px + inner / 2, py + inner / 2, inner / 2, 0, Math.PI * 2)
        ctx.fill()

        if (cellPx >= 10) {
          ctx.fillStyle = 'rgba(255,255,255,0.22)'
          ctx.beginPath()
          ctx.arc(px + inner * 0.34, py + inner * 0.32, Math.max(1, inner * 0.16), 0, Math.PI * 2)
          ctx.fill()
        }
      } else if (useFastSquare) {
        ctx.fillRect(px, py, inner, inner)
      } else {
        ctx.beginPath()
        ctx.roundRect(px, py, inner, inner, radius)
        ctx.fill()

        // Subtle top-left ceramic sheen & bottom-right edge pooling
        if (cellPx >= 12) {
          ctx.fillStyle = 'rgba(255,255,255,0.14)'
          ctx.fillRect(px + 1, py + 1, inner - 2, Math.max(1, inner * 0.15))
          ctx.fillStyle = 'rgba(0,0,0,0.08)'
          ctx.fillRect(
            px + 1,
            py + inner - Math.max(1, inner * 0.12) - 1,
            inner - 2,
            Math.max(1, inner * 0.12)
          )
        }
      }
    }
  }
}

/**
 * Generates a tileable single-cell Normal Map and Roughness Map for Three.js.
 * Because every tile has the exact same pillow/dome geometry, repeating a crisp 64x64
 * normal+roughness cell (gridW x gridH times) gives razor-sharp 3D specular glaze highlights
 * at zero memory overhead!
 */
export function createSingleTileNormalAndRoughness(tileShape: TileShape): {
  normalCanvas: HTMLCanvasElement
  roughnessCanvas: HTMLCanvasElement
} {
  const size = 64
  const normalCanvas = document.createElement('canvas')
  normalCanvas.width = size
  normalCanvas.height = size
  const nCtx = normalCanvas.getContext('2d')!
  const nImg = nCtx.createImageData(size, size)

  const roughnessCanvas = document.createElement('canvas')
  roughnessCanvas.width = size
  roughnessCanvas.height = size
  const rCtx = roughnessCanvas.getContext('2d')!
  const rImg = rCtx.createImageData(size, size)

  const margin = 0.065 // tight realistic mosaic grout border fraction

  for (let py = 0; py < size; py++) {
    const v = (py + 0.5) / size // 0..1
    for (let px = 0; px < size; px++) {
      const u = (px + 0.5) / size // 0..1
      const offset = (py * size + px) * 4

      let nx = 0
      let ny = 0
      let nz = 1
      let rough = 232 // matte cement grout (~0.91)

      if (tileShape === 'round') {
        const dx = (u - 0.5) * 2
        const dy = (v - 0.5) * 2
        const maxR = 1 - margin * 2
        const dist = Math.hypot(dx, dy) / maxR
        if (dist < 1) {
          // Dome pillow curvature
          const slope = Math.pow(dist, 1.8) * 0.65
          const ang = Math.atan2(dy, dx)
          nx = Math.cos(ang) * slope
          ny = -Math.sin(ang) * slope
          nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny))
          rough = 36 // glossy ceramic glaze (~0.14)
        }
      } else {
        // Rounded square pillow bevel
        const innerHalf = 0.5 - margin
        const ax = Math.abs(u - 0.5)
        const ay = Math.abs(v - 0.5)
        const cornerR = innerHalf * 0.24
        const qx = Math.max(0, ax - (innerHalf - cornerR))
        const qy = Math.max(0, ay - (innerHalf - cornerR))
        const outsideDist = Math.hypot(qx, qy) - cornerR

        if (outsideDist < 0) {
          // Inside tile: compute distance from edge for smooth pillow bevel
          const edgeDist = Math.min(innerHalf - ax, innerHalf - ay, -outsideDist)
          const bevelWidth = innerHalf * 0.32
          if (edgeDist < bevelWidth) {
            const t = 1 - edgeDist / bevelWidth // 0 flat -> 1 at rim
            const bx = (u - 0.5) / innerHalf
            const by = (v - 0.5) / innerHalf
            const mag = Math.hypot(bx, by) || 1
            nx = (bx / mag) * t * 0.58
            ny = -(by / mag) * t * 0.58
            nz = Math.sqrt(Math.max(0.08, 1 - nx * nx - ny * ny))
          }
          rough = 34 // glossy glazed ceramic (~0.13)
        }
      }

      nImg.data[offset] = Math.round((nx * 0.5 + 0.5) * 255)
      nImg.data[offset + 1] = Math.round((ny * 0.5 + 0.5) * 255)
      nImg.data[offset + 2] = Math.round((nz * 0.5 + 0.5) * 255)
      nImg.data[offset + 3] = 255

      rImg.data[offset] = rough
      rImg.data[offset + 1] = rough
      rImg.data[offset + 2] = rough
      rImg.data[offset + 3] = 255
    }
  }

  nCtx.putImageData(nImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)
  return { normalCanvas, roughnessCanvas }
}
