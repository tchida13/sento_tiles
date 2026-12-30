import React, { useEffect, useMemo, useRef, useState } from 'react'
import { X, Upload, Check, SlidersHorizontal } from 'lucide-react'
import { getFullPaletteHex } from '../../constants/palette'
import { useSentoStore } from '../../store/useSentoStore'
import { convertImageToTiles, type DitherMode } from '../../utils/imageConverter'
import { renderMosaicAlbedoCanvas } from '../../utils/tilePbrGenerator'

interface ImageImportModalProps {
  open: boolean
  onClose: () => void
}

export const ImageImportModal: React.FC<ImageImportModalProps> = ({ open, onClose }) => {
  const {
    gridWidth,
    gridHeight,
    tileShape,
    groutColor,
    customColors,
    commitNewTiles,
  } = useSentoStore()

  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [brightness, setBrightness] = useState(0)
  const [contrast, setContrast] = useState(10)
  const [ditherMode, setDitherMode] = useState<DitherMode>('floyd')
  const [ditherStrength, setDitherStrength] = useState(0.65)

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const draggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 })

  const paletteHex = useMemo(() => getFullPaletteHex(customColors), [customColors])

  const convertedTiles = useMemo(() => {
    if (!sourceImg) return null
    return convertImageToTiles(sourceImg, {
      targetWidth: gridWidth,
      targetHeight: gridHeight,
      paletteHex,
      offsetX,
      offsetY,
      zoom,
      brightness,
      contrast,
      ditherMode,
      ditherStrength,
    })
  }, [
    sourceImg,
    gridWidth,
    gridHeight,
    paletteHex,
    offsetX,
    offsetY,
    zoom,
    brightness,
    contrast,
    ditherMode,
    ditherStrength,
  ])

  useEffect(() => {
    if (!convertedTiles || !previewCanvasRef.current) return
    const cellPx = gridWidth <= 80 ? 10 : gridWidth <= 120 ? 8 : gridWidth <= 160 ? 6 : 5
    renderMosaicAlbedoCanvas(
      previewCanvasRef.current,
      convertedTiles,
      gridWidth,
      gridHeight,
      paletteHex,
      tileShape,
      groutColor,
      cellPx
    )
  }, [convertedTiles, gridWidth, gridHeight, paletteHex, tileShape, groutColor])

  if (!open) return null

  const loadFile = (file: File) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setSourceImg(img)
      setZoom(1)
      setOffsetX(0)
      setOffsetY(0)
      URL.revokeObjectURL(url)
    }
    img.src = url
  }

  const handleApply = () => {
    if (!convertedTiles) return
    commitNewTiles(convertedTiles)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div className="enamel-plaque w-full max-w-2xl rounded-lg overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#1a3b5d] text-[#fff8eb] px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#f7c924]" />
            <h2 className="font-retro font-bold text-base">写真のモザイクタイル変換</h2>
          </div>
          <button type="button" onClick={onClose} className="hover:text-[#f7c924] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4">
          {!sourceImg ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const f = e.dataTransfer.files[0]
                if (f) loadFile(f)
              }}
              className="border-2 border-dashed border-[#8c5a32] bg-[#fffaf0] rounded-lg p-10 text-center cursor-pointer hover:bg-[#f7edd9] transition-colors"
            >
              <Upload className="w-10 h-10 mx-auto text-[#1a3b5d] mb-2" />
              <p className="font-bold text-[#2b2118]">写真やイラストを選択（またはドロップ）</p>
              <p className="text-xs text-[#6e573e] mt-1">
                横長 2:1 の銭湯壁画サイズ（{gridWidth}×{gridHeight}枚）と和色パレットに自動変換します
              </p>
            </div>
          ) : (
            <>
              {/* Interactive crop/preview canvas */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#5d4329]">
                  <span>タイル変換プレビュー（ドラッグで切り抜き位置を調整）</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="underline text-[#1a3b5d] cursor-pointer"
                  >
                    別の画像を選ぶ
                  </button>
                </div>
                <div
                  className="border-4 border-[#7d4e24] rounded bg-[#e8dfd0] overflow-hidden cursor-grab active:cursor-grabbing select-none"
                  onPointerDown={(e) => {
                    draggingRef.current = true
                    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY }
                    e.currentTarget.setPointerCapture(e.pointerId)
                  }}
                  onPointerMove={(e) => {
                    if (!draggingRef.current) return
                    const dx = (e.clientX - dragStartRef.current.x) / 300
                    const dy = (e.clientY - dragStartRef.current.y) / 150
                    setOffsetX(Math.max(-0.5, Math.min(0.5, dragStartRef.current.ox + dx)))
                    setOffsetY(Math.max(-0.5, Math.min(0.5, dragStartRef.current.oy + dy)))
                  }}
                  onPointerUp={() => {
                    draggingRef.current = false
                  }}
                >
                  <canvas ref={previewCanvasRef} className="w-full h-auto block" />
                </div>
              </div>

              {/* Adjustment sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#fffaf0] p-3 rounded border border-[#ccb799] text-xs font-bold text-[#35210e]">
                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>拡大（トリミング）</span>
                    <span>{zoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                    className="w-full accent-[#1a3b5d]"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>明るさ</span>
                    <span>{brightness > 0 ? `+${brightness}` : brightness}</span>
                  </div>
                  <input
                    type="range"
                    min={-60}
                    max={60}
                    step={2}
                    value={brightness}
                    onChange={(e) => setBrightness(parseInt(e.target.value, 10))}
                    className="w-full accent-[#1a3b5d]"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between">
                    <span>コントラスト</span>
                    <span>{contrast > 0 ? `+${contrast}` : contrast}</span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={80}
                    step={2}
                    value={contrast}
                    onChange={(e) => setContrast(parseInt(e.target.value, 10))}
                    className="w-full accent-[#1a3b5d]"
                  />
                </label>

                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span>粒状感（ディザリング）</span>
                    <span>{Math.round(ditherStrength * 100)}%</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={ditherMode}
                      onChange={(e) => setDitherMode(e.target.value as DitherMode)}
                      className="bg-white border border-[#8c5a32] rounded px-1.5 py-0.5 text-xs"
                    >
                      <option value="floyd">自然（誤差拡散）</option>
                      <option value="bayer">レトロ市松</option>
                      <option value="none">くっきり（なし）</option>
                    </select>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      disabled={ditherMode === 'none'}
                      value={ditherStrength}
                      onChange={(e) => setDitherStrength(parseFloat(e.target.value))}
                      className="flex-1 accent-[#1a3b5d] disabled:opacity-40"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) loadFile(f)
              e.target.value = ''
            }}
          />
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[#ede3d2] border-t border-[#c9b496] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="kifuda-btn px-4 py-1.5 rounded text-xs font-bold cursor-pointer"
          >
            キャンセル
          </button>
          <button
            type="button"
            disabled={!convertedTiles}
            onClick={handleApply}
            className="kifuda-btn-active px-4 py-1.5 rounded text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>このタイル絵を取り込む</span>
          </button>
        </div>
      </div>
    </div>
  )
}
