import React from 'react'
import {
  Pencil,
  Eraser,
  PaintBucket,
  Minus,
  Square,
  Circle,
  Pipette,
  Stamp,
  Undo2,
  Redo2,
  FlipHorizontal2,
  Grid3X3,
  ImagePlus,
  LayoutTemplate,
} from 'lucide-react'
import { GRID_PRESETS, GROUT_COLORS } from '../../constants/palette'
import { SENTO_STAMPS } from '../../constants/stamps'
import { useSentoStore } from '../../store/useSentoStore'
import type { GridPresetKey, GroutColorKey, ToolType } from '../../types/sento'

interface EditorToolbarProps {
  onOpenImageModal: () => void
  onOpenTemplateModal: () => void
}

const TOOLS: { id: ToolType; label: string; icon: React.ReactNode }[] = [
  { id: 'pen', label: 'ペン', icon: <Pencil className="w-4 h-4" /> },
  { id: 'eraser', label: '白磁消し', icon: <Eraser className="w-4 h-4" /> },
  { id: 'bucket', label: '塗りつぶし', icon: <PaintBucket className="w-4 h-4" /> },
  { id: 'line', label: '直線', icon: <Minus className="w-4 h-4" /> },
  { id: 'rect', label: '四角', icon: <Square className="w-4 h-4" /> },
  { id: 'circle', label: '円', icon: <Circle className="w-4 h-4" /> },
  { id: 'eyedropper', label: 'スポイト', icon: <Pipette className="w-4 h-4" /> },
  { id: 'stamp', label: 'スタンプ', icon: <Stamp className="w-4 h-4" /> },
]

export const EditorToolbar: React.FC<EditorToolbarProps> = ({
  onOpenImageModal,
  onOpenTemplateModal,
}) => {
  const {
    activeTool,
    setActiveTool,
    brushSize,
    setBrushSize,
    mirrorX,
    setMirrorX,
    showGrid,
    setShowGrid,
    selectedStampId,
    setSelectedStampId,
    history,
    future,
    undo,
    redo,
    gridPreset,
    setGridPreset,
    tileShape,
    setTileShape,
    groutColor,
    setGroutColor,
  } = useSentoStore()

  return (
    <div className="bg-[#f7f0e3] border-b-2 border-[#b79a74] px-2.5 py-2 space-y-2">
      {/* Row 1: Drawing Tools + Undo/Redo + Quick Actions */}
      <div className="flex flex-wrap items-center gap-1.5 justify-between">
        <div className="flex flex-wrap items-center gap-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTool(t.id)}
              title={t.label}
              className={`px-2 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer ${
                activeTool === t.id ? 'kifuda-btn-active' : 'kifuda-btn'
              }`}
            >
              {t.icon}
              <span className="hidden xl:inline">{t.label}</span>
            </button>
          ))}

          <div className="h-5 w-px bg-[#c6ae8d] mx-0.5" />

          {/* Brush size */}
          <div className="flex items-center gap-0.5 bg-[#e9dec9] rounded p-0.5 border border-[#bda481]">
            {([1, 2, 4, 8] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setBrushSize(sz)}
                title={`太さ ${sz}×${sz}`}
                className={`w-6 h-6 rounded text-[11px] font-bold cursor-pointer ${
                  brushSize === sz
                    ? 'bg-[#1a3b5d] text-[#fff8eb]'
                    : 'text-[#4a3219] hover:bg-[#dcc8a8]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          {/* Mirror & Grid */}
          <button
            type="button"
            onClick={() => setMirrorX(!mirrorX)}
            title="左右対称ミラー描画（富士山などに便利）"
            className={`px-2 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer ${
              mirrorX ? 'enamel-badge-red' : 'kifuda-btn'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">対称</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGrid(!showGrid)}
            title="目地グリッド表示"
            className={`px-2 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer ${
              showGrid ? 'kifuda-btn-active' : 'kifuda-btn'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>

          <div className="h-5 w-px bg-[#c6ae8d] mx-0.5" />

          <button
            type="button"
            onClick={undo}
            disabled={history.length === 0}
            title="元に戻す (Ctrl+Z)"
            className="kifuda-btn px-2 py-1.5 rounded disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            title="やり直す (Ctrl+Y)"
            className="kifuda-btn px-2 py-1.5 rounded disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Templates & Image Import */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenTemplateModal}
            className="kifuda-btn px-2.5 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>雛形</span>
          </button>
          <button
            type="button"
            onClick={onOpenImageModal}
            className="enamel-badge-yellow px-2.5 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>写真変換</span>
          </button>
        </div>
      </div>

      {/* Row 2: Tile physicality (Grid resolution, Shape, Grout) */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div className="flex items-center gap-1">
          <span className="font-bold text-[#6c4f31]">細かさ:</span>
          <select
            value={gridPreset}
            onChange={(e) => setGridPreset(e.target.value as GridPresetKey)}
            className="bg-[#fffaf0] border-2 border-[#8c5a32] rounded px-1.5 py-0.5 font-bold text-[#2b2118] cursor-pointer"
          >
            {(Object.keys(GRID_PRESETS) as GridPresetKey[]).map((key) => (
              <option key={key} value={key}>
                {GRID_PRESETS[key].label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1">
          <span className="font-bold text-[#6c4f31]">形状:</span>
          <div className="flex rounded overflow-hidden border-2 border-[#8c5a32]">
            <button
              type="button"
              onClick={() => setTileShape('square')}
              className={`px-2 py-0.5 font-bold cursor-pointer ${
                tileShape === 'square'
                  ? 'bg-[#1a3b5d] text-[#fff8eb]'
                  : 'bg-[#fffaf0] text-[#3d2914]'
              }`}
            >
              角タイル
            </button>
            <button
              type="button"
              onClick={() => setTileShape('round')}
              className={`px-2 py-0.5 font-bold cursor-pointer ${
                tileShape === 'round'
                  ? 'bg-[#1a3b5d] text-[#fff8eb]'
                  : 'bg-[#fffaf0] text-[#3d2914]'
              }`}
            >
              丸タイル
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <span className="font-bold text-[#6c4f31]">目地:</span>
          <div className="flex rounded overflow-hidden border-2 border-[#8c5a32]">
            {(Object.keys(GROUT_COLORS) as GroutColorKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setGroutColor(key)}
                className={`px-2 py-0.5 font-bold cursor-pointer ${
                  groutColor === key
                    ? 'bg-[#1a3b5d] text-[#fff8eb]'
                    : 'bg-[#fffaf0] text-[#3d2914]'
                }`}
              >
                {GROUT_COLORS[key].label.replace('目地', '')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Conditional Row 3: Stamp selector bar when Stamp tool is active */}
      {activeTool === 'stamp' && (
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 border-t border-[#d8c7ae]">
          <span className="text-xs font-bold text-[#7d4e24] shrink-0">スタンプ:</span>
          {SENTO_STAMPS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStampId(st.id)}
              className={`shrink-0 px-2 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer ${
                selectedStampId === st.id ? 'kifuda-btn-active' : 'kifuda-btn'
              }`}
            >
              <span>{st.emoji}</span>
              <span>{st.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
