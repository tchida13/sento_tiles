import type { TemplateDef } from '../types/sento'

/**
 * Helper to create a clean mosaic buffer and plot safely
 */
function createCanvas(w: number, h: number, fill = 0) {
  const data = new Uint8Array(w * h)
  data.fill(fill)
  const set = (x: number, y: number, c: number) => {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
      data[iy * w + ix] = c
    }
  }
  const fillEllipse = (cx: number, cy: number, rx: number, ry: number, c: number) => {
    const x0 = Math.max(0, Math.floor(cx - rx))
    const x1 = Math.min(w - 1, Math.ceil(cx + rx))
    const y0 = Math.max(0, Math.floor(cy - ry))
    const y1 = Math.min(h - 1, Math.ceil(cy + ry))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / Math.max(0.5, rx)
        const dy = (y - cy) / Math.max(0.5, ry)
        if (dx * dx + dy * dy <= 1) data[y * w + x] = c
      }
    }
  }
  return { data, set, fillEllipse }
}

/**
 * 1. 王道の青富士と松原 (Classic Blue Mt. Fuji with Pines & Sea)
 */
function generateBlueFuji(w: number, h: number): Uint8Array {
  const { data, set, fillEllipse } = createCanvas(w, h, 7)

  const horizonY = Math.floor(h * 0.66)

  // Sky gradient (top to horizon)
  for (let y = 0; y < horizonY; y++) {
    const t = y / horizonY
    let sky = 7 // 空色
    if (t < 0.28) sky = 8 // 浅葱
    else if (t < 0.68) sky = 7 // 空色
    else sky = 6 // 水浅葱
    for (let x = 0; x < w; x++) data[y * w + x] = sky
  }

  // Drifting clouds (白磁)
  fillEllipse(w * 0.17, h * 0.22, w * 0.09, h * 0.055, 0)
  fillEllipse(w * 0.23, h * 0.24, w * 0.06, h * 0.04, 0)
  fillEllipse(w * 0.82, h * 0.19, w * 0.08, h * 0.05, 0)
  fillEllipse(w * 0.76, h * 0.22, w * 0.05, h * 0.035, 0)

  // Sun (朱色 / 山吹)
  fillEllipse(w * 0.84, h * 0.26, h * 0.09, h * 0.09, 26)
  fillEllipse(w * 0.84, h * 0.26, h * 0.06, h * 0.06, 22)

  // Distant green hills left & right
  for (let x = 0; x < w; x++) {
    const nx = x / w
    const hillH =
      Math.sin(nx * Math.PI * 2.5 + 0.5) * h * 0.08 +
      Math.cos(nx * Math.PI * 5) * h * 0.03 +
      h * 0.1
    const topY = Math.floor(horizonY - hillH)
    for (let y = Math.max(0, topY); y < horizonY; y++) {
      data[y * w + x] = y < topY + 2 ? 15 : 16
    }
  }

  // Iconic Mt. Fuji silhouette (centered slightly right like classic sento murals)
  const fx = w * 0.52
  const peakY = h * 0.14
  const baseY = horizonY
  const fujiH = baseY - peakY

  for (let y = Math.floor(peakY); y < baseY; y++) {
    const progress = (y - peakY) / fujiH // 0 at peak, 1 at base
    // Graceful concave catenary slope
    const halfWidth = w * (0.045 + Math.pow(progress, 1.48) * 0.36)
    const xStart = Math.max(0, Math.floor(fx - halfWidth))
    const xEnd = Math.min(w - 1, Math.ceil(fx + halfWidth))

    for (let x = xStart; x <= xEnd; x++) {
      const relX = (x - fx) / Math.max(1, halfWidth)
      // Jagged snow cap edge
      const snowLine = 0.29 + Math.sin(relX * 9.5) * 0.045 + Math.cos(relX * 5.2) * 0.025
      if (progress < snowLine) {
        data[y * w + x] = relX > 0.35 ? 6 : 0 // Snow with cool shadow on right
      } else if (progress < 0.56) {
        data[y * w + x] = relX > 0.28 ? 11 : 10 // 瑠璃 / 群青
      } else if (progress < 0.82) {
        data[y * w + x] = relX > 0.25 ? 11 : 9 // 露草 / 群青
      } else {
        data[y * w + x] = 10 // Base 瑠璃
      }
    }
  }

  // Sea / Lake with shimmering ripples
  for (let y = horizonY; y < h; y++) {
    const depth = (y - horizonY) / Math.max(1, h - horizonY)
    for (let x = 0; x < w; x++) {
      let c = depth < 0.28 ? 8 : depth < 0.65 ? 9 : 10
      // Shimmering white wave glints
      const wave = Math.sin(x * 0.55 + y * 1.9) * Math.cos(x * 0.22 - y * 0.8)
      if (wave > 0.72 && (x + y) % 2 === 0) c = 6
      if (wave > 0.88) c = 0
      data[y * w + x] = c
    }
  }

  // Sandy shore on bottom-left (生成り / 黄土)
  for (let y = Math.floor(h * 0.74); y < h; y++) {
    const t = (y - h * 0.74) / (h * 0.26)
    const shoreW = w * (0.14 + t * 0.22)
    for (let x = 0; x < shoreW; x++) {
      data[y * w + x] = x > shoreW - 2 ? 0 : (x + y) % 3 === 0 ? 28 : 1
    }
  }

  // Pine trees (松原) framing left & right foreground
  const drawPine = (px: number, basePy: number, scale: number) => {
    const trunkH = Math.max(3, Math.round(h * 0.24 * scale))
    for (let i = 0; i < trunkH; i++) {
      set(px + Math.sin(i * 0.3) * 0.8, basePy - i, 30)
      if (scale > 0.85) set(px + 1 + Math.sin(i * 0.3) * 0.8, basePy - i, 29)
    }
    const topY = basePy - trunkH
    fillEllipse(px, topY, w * 0.055 * scale, h * 0.055 * scale, 18)
    fillEllipse(px - w * 0.025 * scale, topY + h * 0.03 * scale, w * 0.045 * scale, h * 0.04 * scale, 17)
    fillEllipse(px + w * 0.025 * scale, topY + h * 0.025 * scale, w * 0.045 * scale, h * 0.04 * scale, 17)
    fillEllipse(px, topY - h * 0.02 * scale, w * 0.035 * scale, h * 0.03 * scale, 16)
  }

  drawPine(w * 0.08, h * 0.88, 1.1)
  drawPine(w * 0.16, h * 0.92, 0.85)
  drawPine(w * 0.91, h * 0.9, 1.05)

  // Sailboat in center-left sea
  const bx = Math.floor(w * 0.48)
  const by = Math.floor(h * 0.76)
  for (let i = -2; i <= 2; i++) set(bx + i, by, 30)
  for (let i = 1; i <= Math.max(3, Math.round(h * 0.1)); i++) {
    set(bx, by - i, 0)
    if (i > 1) set(bx + 1, by - i, 0)
    if (i > 2 && i < Math.round(h * 0.08)) set(bx + 2, by - i, 1)
  }

  return data
}

/**
 * 2. 夕映えの赤富士 (Crimson Aka-Fuji at Sunset)
 */
function generateRedFuji(w: number, h: number): Uint8Array {
  const { data, fillEllipse } = createCanvas(w, h, 26)
  const horizonY = Math.floor(h * 0.68)

  // Sunset sky bands
  for (let y = 0; y < horizonY; y++) {
    const t = y / horizonY
    let sky = 27
    if (t < 0.22) sky = 31 // 藤紫
    else if (t < 0.44) sky = 21 // 珊瑚
    else if (t < 0.7) sky = 25 // 柿色
    else sky = 26 // 山吹
    for (let x = 0; x < w; x++) data[y * w + x] = sky
  }

  // Golden sun low on left
  fillEllipse(w * 0.2, h * 0.42, h * 0.14, h * 0.14, 27)
  fillEllipse(w * 0.2, h * 0.42, h * 0.09, h * 0.09, 0)

  // Ukiyo-e striped sunset clouds
  for (let y = Math.floor(h * 0.15); y < Math.floor(h * 0.45); y += Math.max(3, Math.floor(h * 0.08))) {
    fillEllipse(w * 0.75, y, w * 0.14, Math.max(1, h * 0.025), 27)
    fillEllipse(w * 0.32, y + 2, w * 0.11, Math.max(1, h * 0.02), 20)
  }

  // Aka-Fuji (Red Mt. Fuji)
  const fx = w * 0.56
  const peakY = h * 0.15
  const fujiH = horizonY - peakY
  for (let y = Math.floor(peakY); y < horizonY; y++) {
    const p = (y - peakY) / fujiH
    const hw = w * (0.045 + Math.pow(p, 1.45) * 0.37)
    const x0 = Math.max(0, Math.floor(fx - hw))
    const x1 = Math.min(w - 1, Math.ceil(fx + hw))
    for (let x = x0; x <= x1; x++) {
      const relX = (x - fx) / Math.max(1, hw)
      const snowLine = 0.26 + Math.sin(relX * 10) * 0.04
      if (p < snowLine) {
        data[y * w + x] = relX < -0.1 ? 27 : 0
      } else if (p < 0.58) {
        data[y * w + x] = relX > 0.25 ? 24 : 22 // 朱色 / 臙脂
      } else if (p < 0.84) {
        data[y * w + x] = relX > 0.2 ? 24 : 23 // 茜色
      } else {
        data[y * w + x] = 18 // Dark pine foothills
      }
    }
  }

  // Deep sunset lake with reflection
  for (let y = horizonY; y < h; y++) {
    const d = (y - horizonY) / Math.max(1, h - horizonY)
    for (let x = 0; x < w; x++) {
      let c = d < 0.35 ? 11 : 12
      // Sun reflection column
      if (Math.abs(x - w * 0.2) < w * (0.04 + d * 0.05) && (x + y) % 2 === 0) {
        c = d < 0.5 ? 27 : 26
      } else if (Math.abs(x - fx) < w * 0.18 && (x + y) % 3 === 0) {
        c = 23 // Red Fuji reflection
      }
      data[y * w + x] = c
    }
  }

  return data
}

/**
 * 3. 錦鯉と清流 (Swimming Nishikigoi Carp in Pond)
 */
function generateKoiPond(w: number, h: number): Uint8Array {
  const { data, fillEllipse } = createCanvas(w, h, 13)

  // Deep emerald/blue pond gradient & water ripples
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dist = Math.hypot((x - w * 0.5) / (w * 0.6), (y - h * 0.5) / (h * 0.6))
      let c = dist < 0.45 ? 8 : dist < 0.8 ? 13 : 12
      // Concentric ripple rings
      const r1 = Math.hypot((x - w * 0.32) / 1.1, y - h * 0.45)
      if (Math.abs((r1 % 7) - 3.5) < 0.45 && r1 < h * 0.45) c = 6
      data[y * w + x] = c
    }
  }

  // Lily pads (蓮の葉)
  const drawLilyPad = (cx: number, cy: number, r: number, hasFlower: boolean) => {
    fillEllipse(cx, cy, r, r * 0.82, 16)
    fillEllipse(cx - r * 0.15, cy - r * 0.1, r * 0.6, r * 0.45, 15)
    // Notch
    fillEllipse(cx + r * 0.7, cy, r * 0.35, r * 0.22, 13)
    if (hasFlower) {
      fillEllipse(cx, cy - r * 0.15, r * 0.36, r * 0.32, 20)
      fillEllipse(cx, cy - r * 0.15, r * 0.16, r * 0.15, 27)
    }
  }
  drawLilyPad(w * 0.14, h * 0.26, h * 0.18, true)
  drawLilyPad(w * 0.85, h * 0.74, h * 0.2, true)
  drawLilyPad(w * 0.82, h * 0.22, h * 0.13, false)
  drawLilyPad(w * 0.18, h * 0.78, h * 0.14, false)

  // Draw two graceful Koi fish
  const drawKoi = (cx: number, cy: number, dir: 1 | -1, bodyColor: number, spotColor: number, scale: number) => {
    const len = w * 0.18 * scale
    const rad = h * 0.11 * scale
    // Tail fin
    fillEllipse(cx - dir * len * 0.85, cy - rad * 0.35, len * 0.28, rad * 0.55, bodyColor)
    fillEllipse(cx - dir * len * 0.85, cy + rad * 0.35, len * 0.28, rad * 0.55, bodyColor)
    // Side fins
    fillEllipse(cx + dir * len * 0.1, cy - rad * 1.05, len * 0.22, rad * 0.45, 0)
    fillEllipse(cx + dir * len * 0.1, cy + rad * 1.05, len * 0.22, rad * 0.45, 0)
    // Main torso
    fillEllipse(cx, cy, len * 0.75, rad, bodyColor)
    // Head
    fillEllipse(cx + dir * len * 0.55, cy, len * 0.32, rad * 0.78, bodyColor)
    // Koi markings (紅白・大正三色)
    fillEllipse(cx + dir * len * 0.25, cy - rad * 0.1, len * 0.28, rad * 0.65, spotColor)
    fillEllipse(cx - dir * len * 0.25, cy + rad * 0.15, len * 0.22, rad * 0.5, spotColor)
    fillEllipse(cx - dir * len * 0.05, cy - rad * 0.25, len * 0.12, rad * 0.3, 5)
    // Eyes
    fillEllipse(cx + dir * len * 0.65, cy - rad * 0.35, Math.max(0.8, h * 0.025), Math.max(0.8, h * 0.025), 5)
    fillEllipse(cx + dir * len * 0.65, cy + rad * 0.35, Math.max(0.8, h * 0.025), Math.max(0.8, h * 0.025), 5)
  }

  drawKoi(w * 0.42, h * 0.42, 1, 0, 22, 1.05) // Kohaku (Red & White)
  drawKoi(w * 0.6, h * 0.64, -1, 26, 22, 0.9) // Yamabuki / Gold Koi

  return data
}

/**
 * 4. 荒波と富士 (Great Wave & Mt. Fuji)
 */
function generateGreatWave(w: number, h: number): Uint8Array {
  const { data, fillEllipse } = createCanvas(w, h, 1)

  // Warm parchment / woodblock sky
  for (let y = 0; y < h; y++) {
    const t = y / h
    const c = t < 0.22 ? 6 : t < 0.5 ? 1 : 27
    for (let x = 0; x < w; x++) data[y * w + x] = c
  }

  // Distant small Fuji on the right
  const fx = w * 0.68
  const peakY = h * 0.46
  const baseY = h * 0.78
  for (let y = Math.floor(peakY); y < baseY; y++) {
    const p = (y - peakY) / (baseY - peakY)
    const hw = w * (0.02 + Math.pow(p, 1.35) * 0.14)
    for (let x = Math.floor(fx - hw); x <= Math.ceil(fx + hw); x++) {
      if (x >= 0 && x < w) {
        data[y * w + x] = p < 0.35 ? 0 : 12
      }
    }
  }

  // Sweeping Prussian Blue Great Wave from the left
  for (let x = 0; x < w; x++) {
    const nx = x / w
    const waveCrest =
      h * 0.72 -
      Math.exp(-Math.pow((nx - 0.28) / 0.22, 2)) * h * 0.56 -
      Math.sin(nx * Math.PI * 3.5) * h * 0.08
    for (let y = Math.max(0, Math.floor(waveCrest)); y < h; y++) {
      const d = (y - waveCrest) / h
      let c = 11
      if (d < 0.065) c = 0 // White foam crest
      else if (d < 0.16) c = 8 // 浅葱
      else if (d < 0.32) c = 10 // 瑠璃
      else c = 12 // 紺青
      // Striped wave motion
      if (d > 0.12 && (Math.floor(x * 0.4 + y * 0.6) % 5 === 0)) c = 9
      data[y * w + x] = c
    }
  }

  // Curling wave claw & sea spray
  fillEllipse(w * 0.44, h * 0.27, w * 0.06, h * 0.08, 10)
  fillEllipse(w * 0.47, h * 0.26, w * 0.05, h * 0.06, 0)
  fillEllipse(w * 0.52, h * 0.34, w * 0.02, h * 0.03, 0)
  fillEllipse(w * 0.56, h * 0.28, w * 0.015, h * 0.025, 0)

  return data
}

/**
 * 5. 白紙のタイル壁 (Blank White Wall)
 */
function generateBlankWall(w: number, h: number): Uint8Array {
  const data = new Uint8Array(w * h)
  data.fill(0)
  return data
}

export const SENTO_TEMPLATES: TemplateDef[] = [
  {
    id: 'blue-fuji',
    name: '王道の青富士と松原',
    subtitle: 'これぞ東京銭湯の定番壁画',
    generate: generateBlueFuji,
  },
  {
    id: 'red-fuji',
    name: '夕映えの赤富士',
    subtitle: '縁起の良い茜色の富士と湖',
    generate: generateRedFuji,
  },
  {
    id: 'koi-pond',
    name: '錦鯉と清流',
    subtitle: '悠々と泳ぐ紅白の鯉と蓮',
    generate: generateKoiPond,
  },
  {
    id: 'great-wave',
    name: '浮世絵・荒波と富士',
    subtitle: '力強い藍色の波しぶき',
    generate: generateGreatWave,
  },
  {
    id: 'blank',
    name: '白紙のタイル壁',
    subtitle: 'ゼロから自由に描く',
    generate: generateBlankWall,
  },
]
