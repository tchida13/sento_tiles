import { hexToRgb } from './tilePbrGenerator'

export type DitherMode = 'none' | 'floyd' | 'bayer'

export interface ConvertOptions {
  targetWidth: number
  targetHeight: number
  paletteHex: string[]
  /** Crop normalized center offset (-0.5..0.5) */
  offsetX: number
  offsetY: number
  /** Zoom >= 1 */
  zoom: number
  /** Brightness -100..100 */
  brightness: number
  /** Contrast -100..100 */
  contrast: number
  ditherMode: DitherMode
  /** 0..1 */
  ditherStrength: number
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

function findNearestPaletteIndex(
  r: number,
  g: number,
  b: number,
  paletteRgb: [number, number, number][]
): number {
  let bestIdx = 0
  let bestDist = Infinity
  for (let i = 0; i < paletteRgb.length; i++) {
    const [pr, pg, pb] = paletteRgb[i]
    // Redmean perceptual color distance (great for matching sky blues & warm tones)
    const rmean = (r + pr) * 0.5
    const dr = r - pr
    const dg = g - pg
    const db = b - pb
    const dist =
      ((512 + rmean) * dr * dr) / 256 +
      4 * dg * dg +
      ((767 - rmean) * db * db) / 256
    if (dist < bestDist) {
      bestDist = dist
      bestIdx = i
    }
  }
  return bestIdx
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v
}

/**
 * Converts an HTMLImageElement into a mosaic tile index buffer matching the 2:1 Sento wall.
 */
export function convertImageToTiles(
  img: HTMLImageElement,
  opts: ConvertOptions
): Uint8Array {
  const {
    targetWidth: w,
    targetHeight: h,
    paletteHex,
    offsetX,
    offsetY,
    zoom,
    brightness,
    contrast,
    ditherMode,
    ditherStrength,
  } = opts

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!

  // Compute 2:1 crop rectangle inside source image
  const targetAspect = w / h
  const srcAspect = img.naturalWidth / img.naturalHeight

  let baseCropW = img.naturalWidth
  let baseCropH = img.naturalHeight
  if (srcAspect > targetAspect) {
    baseCropW = img.naturalHeight * targetAspect
  } else {
    baseCropH = img.naturalWidth / targetAspect
  }

  const cropW = baseCropW / Math.max(1, zoom)
  const cropH = baseCropH / Math.max(1, zoom)

  const maxPanX = (img.naturalWidth - cropW) / 2
  const maxPanY = (img.naturalHeight - cropH) / 2

  const sx = (img.naturalWidth - cropW) / 2 - offsetX * maxPanX * 2
  const sy = (img.naturalHeight - cropH) / 2 - offsetY * maxPanY * 2

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = '#f4f2eb'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, w, h)

  const imgData = ctx.getImageData(0, 0, w, h)
  const pixels = new Float32Array(w * h * 3)

  const contrastFactor = (259 * (contrast + 255)) / (255 * (259 - contrast))
  const brightOffset = brightness * 1.4

  for (let i = 0; i < w * h; i++) {
    const r = clamp255(contrastFactor * (imgData.data[i * 4] - 128) + 128 + brightOffset)
    const g = clamp255(contrastFactor * (imgData.data[i * 4 + 1] - 128) + 128 + brightOffset)
    const b = clamp255(contrastFactor * (imgData.data[i * 4 + 2] - 128) + 128 + brightOffset)
    pixels[i * 3] = r
    pixels[i * 3 + 1] = g
    pixels[i * 3 + 2] = b
  }

  const paletteRgb = paletteHex.map(hexToRgb)
  const result = new Uint8Array(w * h)

  if (ditherMode === 'bayer') {
    const spread = 52 * ditherStrength
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const threshold = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * spread
        const r = clamp255(pixels[i * 3] + threshold)
        const g = clamp255(pixels[i * 3 + 1] + threshold)
        const b = clamp255(pixels[i * 3 + 2] + threshold)
        result[i] = findNearestPaletteIndex(r, g, b, paletteRgb)
      }
    }
  } else if (ditherMode === 'floyd') {
    const errScale = ditherStrength
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const r = clamp255(pixels[i * 3])
        const g = clamp255(pixels[i * 3 + 1])
        const b = clamp255(pixels[i * 3 + 2])
        const best = findNearestPaletteIndex(r, g, b, paletteRgb)
        result[i] = best

        const [pr, pg, pb] = paletteRgb[best]
        const er = (r - pr) * errScale
        const eg = (g - pg) * errScale
        const eb = (b - pb) * errScale

        const addErr = (nx: number, ny: number, factor: number) => {
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
            const ni = (ny * w + nx) * 3
            pixels[ni] += er * factor
            pixels[ni + 1] += eg * factor
            pixels[ni + 2] += eb * factor
          }
        }
        addErr(x + 1, y, 7 / 16)
        addErr(x - 1, y + 1, 3 / 16)
        addErr(x, y + 1, 5 / 16)
        addErr(x + 1, y + 1, 1 / 16)
      }
    }
  } else {
    for (let i = 0; i < w * h; i++) {
      result[i] = findNearestPaletteIndex(
        pixels[i * 3],
        pixels[i * 3 + 1],
        pixels[i * 3 + 2],
        paletteRgb
      )
    }
  }

  return result
}
