import type { GridPreset, GridPresetKey, GroutColorKey, TileColor } from '../types/sento'

export const GRID_PRESETS: Record<GridPresetKey, GridPreset> = {
  coarse: {
    key: 'coarse',
    label: '手描き向き (80×40・3,200枚)',
    sublabel: 'ドット打ちしやすい',
    width: 80,
    height: 40,
  },
  standard: {
    key: 'standard',
    label: '標準 (120×60・7,200枚)',
    sublabel: 'おすすめ',
    width: 120,
    height: 60,
  },
  fine: {
    key: 'fine',
    label: '緻密 (160×80・12,800枚)',
    sublabel: '本格モザイク',
    width: 160,
    height: 80,
  },
  ultra: {
    key: 'ultra',
    label: '超緻密 (240×120・28,800枚)',
    sublabel: '写真変換・実物風',
    width: 240,
    height: 120,
  },
}

export const GROUT_COLORS: Record<GroutColorKey, { label: string; hex: string }> = {
  white: { label: '白目地', hex: '#ece7de' },
  gray: { label: '浅灰目地', hex: '#b8b2a6' },
  dark: { label: '濃灰目地', hex: '#6f6b63' },
}

/**
 * 32 authentic Japanese ceramic mosaic tile glazes (美濃焼・昭和銭湯モザイクパレット)
 * Index 0 is 白磁 (default white wall / eraser color).
 */
export const SENTO_PALETTE: TileColor[] = [
  // White & Neutrals (0 - 5)
  { name: '白磁', hex: '#f4f2eb', category: 'white' },       // 0
  { name: '生成り', hex: '#e5dcc8', category: 'white' },     // 1
  { name: '銀鼠', hex: '#b6bcc2', category: 'white' },       // 2
  { name: '利休鼠', hex: '#7c8284', category: 'white' },     // 3
  { name: '鈍色', hex: '#494e52', category: 'white' },       // 4
  { name: '漆黒', hex: '#1e2124', category: 'white' },       // 5

  // Blues & Sky / Water / Fuji (6 - 13)
  { name: '水浅葱', hex: '#c7e8f0', category: 'blue' },      // 6
  { name: '空色', hex: '#7cc5e3', category: 'blue' },        // 7
  { name: '浅葱', hex: '#3da5c9', category: 'blue' },        // 8
  { name: '露草', hex: '#2b7ec2', category: 'blue' },        // 9
  { name: '瑠璃', hex: '#1e5aa8', category: 'blue' },        // 10
  { name: '群青', hex: '#183d7a', category: 'blue' },        // 11
  { name: '紺青', hex: '#12274d', category: 'blue' },        // 12
  { name: '納戸', hex: '#185e6b', category: 'blue' },        // 13

  // Greens & Pines / Mountains (14 - 19)
  { name: '青磁', hex: '#9dc4b2', category: 'green' },       // 14
  { name: '若竹', hex: '#5da67c', category: 'green' },       // 15
  { name: '緑青', hex: '#35805b', category: 'green' },       // 16
  { name: '常磐', hex: '#225e43', category: 'green' },       // 17
  { name: '松葉', hex: '#1a4230', category: 'green' },       // 18
  { name: '鴬色', hex: '#7e8c45', category: 'green' },       // 19

  // Warm Reds / Pinks / Sunsets / Koi (20 - 27)
  { name: '桜色', hex: '#f2c4cc', category: 'warm' },        // 20
  { name: '珊瑚', hex: '#eb8878', category: 'warm' },        // 21
  { name: '朱色', hex: '#de4c35', category: 'warm' },        // 22
  { name: '茜色', hex: '#b52e27', category: 'warm' },        // 23
  { name: '臙脂', hex: '#7d1e24', category: 'warm' },        // 24
  { name: '柿色', hex: '#e67c2e', category: 'warm' },        // 25
  { name: '山吹', hex: '#f0b62e', category: 'warm' },        // 26
  { name: '菜の花', hex: '#f5df76', category: 'warm' },      // 27

  // Earth / Wood / Purple (28 - 31)
  { name: '黄土', hex: '#c79658', category: 'earth' },       // 28
  { name: '煉瓦', hex: '#8f4d32', category: 'earth' },       // 29
  { name: '焦茶', hex: '#523220', category: 'earth' },       // 30
  { name: '藤紫', hex: '#7c659c', category: 'earth' },       // 31
]

export const BASE_PALETTE_COUNT = SENTO_PALETTE.length
export const MAX_CUSTOM_COLORS = 8

export function getFullPaletteHex(customColors: string[]): string[] {
  return [...SENTO_PALETTE.map((c) => c.hex), ...customColors]
}
