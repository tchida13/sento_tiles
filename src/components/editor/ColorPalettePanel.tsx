import React, { useRef } from 'react'
import { Plus } from 'lucide-react'
import {
  BASE_PALETTE_COUNT,
  MAX_CUSTOM_COLORS,
  SENTO_PALETTE,
  getFullPaletteHex,
} from '../../constants/palette'
import { useSentoStore } from '../../store/useSentoStore'

export const ColorPalettePanel: React.FC = () => {
  const {
    selectedColorIndex,
    setSelectedColorIndex,
    customColors,
    addCustomColor,
    activeTool,
    setActiveTool,
  } = useSentoStore()

  const colorInputRef = useRef<HTMLInputElement | null>(null)
  const fullHex = getFullPaletteHex(customColors)
  const currentHex = fullHex[selectedColorIndex] ?? SENTO_PALETTE[0].hex
  const currentName =
    selectedColorIndex < BASE_PALETTE_COUNT
      ? SENTO_PALETTE[selectedColorIndex].name
      : `特注色 ${selectedColorIndex - BASE_PALETTE_COUNT + 1}`

  const handleSelectColor = (idx: number) => {
    setSelectedColorIndex(idx)
    if (activeTool === 'eraser' || activeTool === 'eyedropper' || activeTool === 'stamp') {
      setActiveTool('pen')
    }
  }

  return (
    <div className="bg-[#f7f0e3] border-t-2 border-[#b79a74] px-3 py-2">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <span
            className="w-5 h-5 rounded-sm border-2 border-[#35210e] shadow-inner inline-block"
            style={{ backgroundColor: currentHex }}
          />
          <span className="text-xs font-bold text-[#2b2118]">
            釉薬パレット：<span className="text-[#1a3b5d]">{currentName}</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-[#6d5438] hidden sm:inline">
            美濃焼32色＋特注色({customColors.length}/{MAX_CUSTOM_COLORS})
          </span>
          <button
            type="button"
            onClick={() => colorInputRef.current?.click()}
            className="kifuda-btn px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-0.5 cursor-pointer"
            title="カスタム色を追加"
          >
            <Plus className="w-3 h-3" />
            <span>特注色</span>
          </button>
          <input
            ref={colorInputRef}
            type="color"
            className="sr-only"
            defaultValue="#d45c8a"
            onChange={(e) => addCustomColor(e.target.value)}
          />
        </div>
      </div>

      {/* Swatches styled like glossy ceramic tiles */}
      <div className="flex flex-wrap gap-1">
        {SENTO_PALETTE.map((c, idx) => {
          const selected = selectedColorIndex === idx
          return (
            <button
              key={c.name}
              type="button"
              onClick={() => handleSelectColor(idx)}
              title={`${c.name} (${c.hex})`}
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-[4px] transition-transform cursor-pointer relative ${
                selected
                  ? 'ring-2 ring-offset-1 ring-[#b8332a] scale-110 z-10 shadow-md'
                  : 'border border-black/25 hover:scale-105'
              }`}
              style={{
                backgroundColor: c.hex,
                boxShadow: selected
                  ? 'inset 0 2px 3px rgba(255,255,255,0.45), 0 2px 6px rgba(0,0,0,0.28)'
                  : 'inset 0 2px 2px rgba(255,255,255,0.35), inset 0 -1px 2px rgba(0,0,0,0.18)',
              }}
            />
          )
        })}

        {customColors.map((hex, i) => {
          const idx = BASE_PALETTE_COUNT + i
          const selected = selectedColorIndex === idx
          return (
            <button
              key={`${hex}-${i}`}
              type="button"
              onClick={() => handleSelectColor(idx)}
              title={`特注色 ${i + 1} (${hex})`}
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full transition-transform cursor-pointer ${
                selected
                  ? 'ring-2 ring-offset-1 ring-[#b8332a] scale-110 z-10'
                  : 'border-2 border-[#7d4e24] hover:scale-105'
              }`}
              style={{ backgroundColor: hex }}
            />
          )
        })}
      </div>
    </div>
  )
}
