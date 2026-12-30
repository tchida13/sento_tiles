export type GridPresetKey = 'coarse' | 'standard' | 'fine' | 'ultra'

export interface GridPreset {
  key: GridPresetKey
  label: string
  sublabel: string
  width: number
  height: number
}

export type TileShape = 'square' | 'round'
export type GroutColorKey = 'white' | 'gray' | 'dark'
export type TimeOfDay = 'day' | 'sunset' | 'night'
export type CameraPreset = 'bathing' | 'washing' | 'front'

export type ToolType =
  | 'pen'
  | 'eraser'
  | 'bucket'
  | 'line'
  | 'rect'
  | 'circle'
  | 'eyedropper'
  | 'stamp'

export interface TileColor {
  name: string
  hex: string
  category: 'blue' | 'white' | 'green' | 'warm' | 'earth' | 'custom'
}

export interface StampDef {
  id: string
  name: string
  emoji: string
  width: number
  height: number
  /** Palette index or -1 for transparent */
  pixels: number[]
}

export interface TemplateDef {
  id: string
  name: string
  subtitle: string
  generate: (width: number, height: number) => Uint8Array
}

export interface SavedWork {
  id: string
  sentoName: string
  artistName: string
  updatedAt: number
  gridPreset: GridPresetKey
  tileShape: TileShape
  groutColor: GroutColorKey
  timeOfDay: TimeOfDay
  customColors: string[]
  /** Base64 encoded raw Uint8Array */
  tilesBase64: string
  thumbnail: string
}

export interface SharePayload {
  v: 1
  g: GridPresetKey
  s: TileShape
  m: GroutColorKey
  t: TimeOfDay
  sn: string // sentoName
  an: string // artistName
  cc: string[] // customColors
  d: Uint8Array
}
