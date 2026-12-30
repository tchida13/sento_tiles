import { create } from 'zustand'
import {
  BASE_PALETTE_COUNT,
  GRID_PRESETS,
  MAX_CUSTOM_COLORS,
  getFullPaletteHex,
} from '../constants/palette'
import { SENTO_STAMPS } from '../constants/stamps'
import { SENTO_TEMPLATES } from '../constants/templates'
import type {
  CameraPreset,
  GridPresetKey,
  GroutColorKey,
  SavedWork,
  SharePayload,
  TileShape,
  TimeOfDay,
  ToolType,
} from '../types/sento'
import { base64ToUint8, uint8ToBase64 } from '../utils/shareCodec'
import { renderMosaicAlbedoCanvas } from '../utils/tilePbrGenerator'

const STORAGE_KEY = 'sento_tiles_saved_works_v1'
const MAX_HISTORY = 50

function loadSavedWorksFromStorage(): SavedWork[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function persistSavedWorks(works: SavedWork[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(works))
  } catch (err) {
    console.warn('Could not persist saved works:', err)
  }
}

function resampleTilesNearest(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8Array {
  const dst = new Uint8Array(dstW * dstH)
  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y / dstH) * srcH))
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x / dstW) * srcW))
      dst[y * dstW + x] = src[sy * srcW + sx]
    }
  }
  return dst
}

function generateThumbnail(
  tiles: Uint8Array,
  w: number,
  h: number,
  customColors: string[],
  tileShape: TileShape,
  groutColor: GroutColorKey
): string {
  const canvas = document.createElement('canvas')
  renderMosaicAlbedoCanvas(
    canvas,
    tiles,
    w,
    h,
    getFullPaletteHex(customColors),
    tileShape,
    groutColor,
    Math.max(3, Math.round(240 / w))
  )
  return canvas.toDataURL('image/png')
}

interface SentoState {
  // Canvas data
  gridPreset: GridPresetKey
  gridWidth: number
  gridHeight: number
  tiles: Uint8Array
  tileVersion: number

  // History
  history: Uint8Array[]
  future: Uint8Array[]

  // Tile appearance
  tileShape: TileShape
  groutColor: GroutColorKey
  customColors: string[]

  // 2D Editor state
  activeTool: ToolType
  selectedColorIndex: number
  brushSize: 1 | 2 | 4 | 8
  mirrorX: boolean
  showGrid: boolean
  selectedStampId: string

  // 3D Simulator state
  timeOfDay: TimeOfDay
  steamEnabled: boolean
  cameraPreset: CameraPreset
  cameraPresetNonce: number

  // Identity
  sentoName: string
  artistName: string

  // Saved works
  savedWorks: SavedWork[]

  // Actions
  setTilesLive: (next: Uint8Array) => void
  pushHistorySnapshot: (beforeSnapshot: Uint8Array) => void
  commitNewTiles: (next: Uint8Array) => void
  undo: () => void
  redo: () => void

  setGridPreset: (preset: GridPresetKey) => void
  setTileShape: (shape: TileShape) => void
  setGroutColor: (grout: GroutColorKey) => void

  setActiveTool: (tool: ToolType) => void
  setSelectedColorIndex: (idx: number) => void
  setBrushSize: (size: 1 | 2 | 4 | 8) => void
  setMirrorX: (mirror: boolean) => void
  setShowGrid: (show: boolean) => void
  setSelectedStampId: (id: string) => void
  addCustomColor: (hex: string) => void

  setTimeOfDay: (tod: TimeOfDay) => void
  setSteamEnabled: (enabled: boolean) => void
  setCameraPreset: (preset: CameraPreset) => void

  setSentoName: (name: string) => void
  setArtistName: (name: string) => void

  applyTemplate: (templateId: string) => void
  loadSharePayload: (payload: SharePayload) => void

  saveCurrentWork: () => SavedWork
  loadSavedWork: (id: string) => void
  deleteSavedWork: (id: string) => void
}

const initialPreset = GRID_PRESETS.standard
const initialTiles = SENTO_TEMPLATES[0].generate(initialPreset.width, initialPreset.height)

export const useSentoStore = create<SentoState>((set, get) => ({
  gridPreset: 'standard',
  gridWidth: initialPreset.width,
  gridHeight: initialPreset.height,
  tiles: initialTiles,
  tileVersion: 1,

  history: [],
  future: [],

  tileShape: 'square',
  groutColor: 'white',
  customColors: [],

  activeTool: 'pen',
  selectedColorIndex: 10, // 瑠璃
  brushSize: 2,
  mirrorX: false,
  showGrid: true,
  selectedStampId: SENTO_STAMPS[0].id,

  timeOfDay: 'day',
  steamEnabled: true,
  cameraPreset: 'bathing',
  cameraPresetNonce: 0,

  sentoName: '富士乃湯',
  artistName: '名無しの絵師',

  savedWorks: loadSavedWorksFromStorage(),

  setTilesLive: (next) =>
    set((s) => ({
      tiles: next,
      tileVersion: s.tileVersion + 1,
    })),

  pushHistorySnapshot: (beforeSnapshot) =>
    set((s) => ({
      history: [...s.history.slice(-(MAX_HISTORY - 1)), beforeSnapshot],
      future: [],
    })),

  commitNewTiles: (next) =>
    set((s) => ({
      history: [...s.history.slice(-(MAX_HISTORY - 1)), new Uint8Array(s.tiles)],
      future: [],
      tiles: next,
      tileVersion: s.tileVersion + 1,
    })),

  undo: () =>
    set((s) => {
      if (s.history.length === 0) return s
      const previous = s.history[s.history.length - 1]
      return {
        tiles: previous,
        tileVersion: s.tileVersion + 1,
        history: s.history.slice(0, -1),
        future: [new Uint8Array(s.tiles), ...s.future.slice(0, MAX_HISTORY - 1)],
      }
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return s
      const next = s.future[0]
      return {
        tiles: next,
        tileVersion: s.tileVersion + 1,
        history: [...s.history, new Uint8Array(s.tiles)],
        future: s.future.slice(1),
      }
    }),

  setGridPreset: (presetKey) => {
    const s = get()
    if (s.gridPreset === presetKey) return
    const nextPreset = GRID_PRESETS[presetKey]
    const resampled = resampleTilesNearest(
      s.tiles,
      s.gridWidth,
      s.gridHeight,
      nextPreset.width,
      nextPreset.height
    )
    set({
      gridPreset: presetKey,
      gridWidth: nextPreset.width,
      gridHeight: nextPreset.height,
      tiles: resampled,
      tileVersion: s.tileVersion + 1,
      history: [],
      future: [],
    })
  },

  setTileShape: (tileShape) => set({ tileShape }),
  setGroutColor: (groutColor) => set({ groutColor }),

  setActiveTool: (activeTool) => set({ activeTool }),
  setSelectedColorIndex: (selectedColorIndex) => set({ selectedColorIndex }),
  setBrushSize: (brushSize) => set({ brushSize }),
  setMirrorX: (mirrorX) => set({ mirrorX }),
  setShowGrid: (showGrid) => set({ showGrid }),
  setSelectedStampId: (selectedStampId) => set({ selectedStampId, activeTool: 'stamp' }),

  addCustomColor: (hex) =>
    set((s) => {
      const normalized = hex.toLowerCase()
      const existing = s.customColors.findIndex((c) => c.toLowerCase() === normalized)
      if (existing >= 0) {
        return { selectedColorIndex: BASE_PALETTE_COUNT + existing }
      }
      const nextCustom =
        s.customColors.length >= MAX_CUSTOM_COLORS
          ? [...s.customColors.slice(0, MAX_CUSTOM_COLORS - 1), normalized]
          : [...s.customColors, normalized]
      return {
        customColors: nextCustom,
        selectedColorIndex: BASE_PALETTE_COUNT + nextCustom.length - 1,
      }
    }),

  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  setSteamEnabled: (steamEnabled) => set({ steamEnabled }),
  setCameraPreset: (cameraPreset) =>
    set((s) => ({
      cameraPreset,
      cameraPresetNonce: s.cameraPresetNonce + 1,
    })),

  setSentoName: (sentoName) => set({ sentoName }),
  setArtistName: (artistName) => set({ artistName }),

  applyTemplate: (templateId) => {
    const s = get()
    const tpl = SENTO_TEMPLATES.find((t) => t.id === templateId)
    if (!tpl) return
    const next = tpl.generate(s.gridWidth, s.gridHeight)
    s.commitNewTiles(next)
  },

  loadSharePayload: (payload) => {
    const preset = GRID_PRESETS[payload.g]
    set((s) => ({
      gridPreset: payload.g,
      gridWidth: preset.width,
      gridHeight: preset.height,
      tiles: new Uint8Array(payload.d),
      tileVersion: s.tileVersion + 1,
      tileShape: payload.s,
      groutColor: payload.m,
      timeOfDay: payload.t,
      sentoName: payload.sn,
      artistName: payload.an,
      customColors: payload.cc,
      history: [],
      future: [],
    }))
  },

  saveCurrentWork: () => {
    const s = get()
    const thumb = generateThumbnail(
      s.tiles,
      s.gridWidth,
      s.gridHeight,
      s.customColors,
      s.tileShape,
      s.groutColor
    )
    const work: SavedWork = {
      id: `sento_${Date.now()}`,
      sentoName: s.sentoName.trim() || '富士乃湯',
      artistName: s.artistName.trim() || '名無しの絵師',
      updatedAt: Date.now(),
      gridPreset: s.gridPreset,
      tileShape: s.tileShape,
      groutColor: s.groutColor,
      timeOfDay: s.timeOfDay,
      customColors: [...s.customColors],
      tilesBase64: uint8ToBase64(s.tiles),
      thumbnail: thumb,
    }
    const nextWorks = [work, ...s.savedWorks].slice(0, 24)
    persistSavedWorks(nextWorks)
    set({ savedWorks: nextWorks })
    return work
  },

  loadSavedWork: (id) => {
    const s = get()
    const found = s.savedWorks.find((w) => w.id === id)
    if (!found) return
    const preset = GRID_PRESETS[found.gridPreset]
    const raw = base64ToUint8(found.tilesBase64)
    const tiles = new Uint8Array(preset.width * preset.height)
    tiles.set(raw.subarray(0, tiles.length))
    set({
      gridPreset: found.gridPreset,
      gridWidth: preset.width,
      gridHeight: preset.height,
      tiles,
      tileVersion: s.tileVersion + 1,
      tileShape: found.tileShape,
      groutColor: found.groutColor,
      timeOfDay: found.timeOfDay,
      sentoName: found.sentoName,
      artistName: found.artistName,
      customColors: found.customColors || [],
      history: [],
      future: [],
    })
  },

  deleteSavedWork: (id) => {
    const s = get()
    const nextWorks = s.savedWorks.filter((w) => w.id !== id)
    persistSavedWorks(nextWorks)
    set({ savedWorks: nextWorks })
  },
}))
