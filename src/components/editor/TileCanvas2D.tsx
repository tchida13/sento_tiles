import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react'
import { GROUT_COLORS, getFullPaletteHex } from '../../constants/palette'
import { SENTO_STAMPS } from '../../constants/stamps'
import { useSentoStore } from '../../store/useSentoStore'
import { applyKilnVariation, hexToRgb } from '../../utils/tilePbrGenerator'

interface Point {
  x: number
  y: number
}

function bresenhamLine(x0: number, y0: number, x1: number, y1: number): Point[] {
  const pts: Point[] = []
  let dx = Math.abs(x1 - x0)
  let dy = Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx - dy
  let cx = x0
  let cy = y0
  while (true) {
    pts.push({ x: cx, y: cy })
    if (cx === x1 && cy === y1) break
    const e2 = 2 * err
    if (e2 > -dy) {
      err -= dy
      cx += sx
    }
    if (e2 < dx) {
      err += dx
      cy += sy
    }
  }
  return pts
}

function getRectPoints(x0: number, y0: number, x1: number, y1: number): Point[] {
  const pts: Point[] = []
  const minX = Math.min(x0, x1)
  const maxX = Math.max(x0, x1)
  const minY = Math.min(y0, y1)
  const maxY = Math.max(y0, y1)
  for (let x = minX; x <= maxX; x++) {
    pts.push({ x, y: minY })
    pts.push({ x, y: maxY })
  }
  for (let y = minY + 1; y < maxY; y++) {
    pts.push({ x: minX, y })
    pts.push({ x: maxX, y })
  }
  return pts
}

function getCirclePoints(x0: number, y0: number, x1: number, y1: number): Point[] {
  const pts: Point[] = []
  const rx = Math.abs(x1 - x0)
  const ry = Math.abs(y1 - y0)
  const steps = Math.max(24, Math.ceil(Math.max(rx, ry) * 8))
  const seen = new Set<string>()
  for (let i = 0; i < steps; i++) {
    const ang = (i / steps) * Math.PI * 2
    const px = Math.round(x0 + Math.cos(ang) * rx)
    const py = Math.round(y0 + Math.sin(ang) * ry)
    const key = `${px},${py}`
    if (!seen.has(key)) {
      seen.add(key)
      pts.push({ x: px, y: py })
    }
  }
  return pts
}

function floodFill(
  tiles: Uint8Array,
  w: number,
  h: number,
  startX: number,
  startY: number,
  fillColor: number
): Uint8Array {
  const target = tiles[startY * w + startX]
  if (target === fillColor) return tiles
  const next = new Uint8Array(tiles)
  const stack: number[] = [startY * w + startX]
  while (stack.length > 0) {
    const idx = stack.pop()!
    if (next[idx] !== target) continue
    next[idx] = fillColor
    const x = idx % w
    const y = (idx - x) / w
    if (x > 0 && next[idx - 1] === target) stack.push(idx - 1)
    if (x < w - 1 && next[idx + 1] === target) stack.push(idx + 1)
    if (y > 0 && next[idx - w] === target) stack.push(idx - w)
    if (y < h - 1 && next[idx + w] === target) stack.push(idx + w)
  }
  return next
}

export const TileCanvas2D: React.FC = () => {
  const {
    gridWidth,
    gridHeight,
    tiles,
    tileVersion,
    tileShape,
    groutColor,
    customColors,
    activeTool,
    selectedColorIndex,
    brushSize,
    mirrorX,
    showGrid,
    selectedStampId,
    setTilesLive,
    pushHistorySnapshot,
    commitNewTiles,
    setSelectedColorIndex,
    setActiveTool,
  } = useSentoStore()

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [hoverCell, setHoverCell] = useState<Point | null>(null)
  const [shapePreview, setShapePreview] = useState<Point[] | null>(null)

  const isDrawingRef = useRef(false)
  const isPanningRef = useRef(false)
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 })
  const lastCellRef = useRef<Point | null>(null)
  const dragStartCellRef = useRef<Point | null>(null)
  const strokeBeforeRef = useRef<Uint8Array | null>(null)

  const paletteHex = useMemo(() => getFullPaletteHex(customColors), [customColors])
  const rgbPalette = useMemo(() => paletteHex.map(hexToRgb), [paletteHex])
  const activeStamp = useMemo(
    () => SENTO_STAMPS.find((s) => s.id === selectedStampId) ?? SENTO_STAMPS[0],
    [selectedStampId]
  )

  // Internal canvas pixel resolution per tile cell (scales cleanly up to 240x120 = 28,800 tiles)
  const cellPx = gridWidth <= 80 ? 14 : gridWidth <= 120 ? 10 : gridWidth <= 160 ? 8 : 6
  const stampScale = gridWidth >= 200 ? 2 : 1

  // Paint a brush dab at (cx, cy) into buffer
  const plotBrush = useCallback(
    (buf: Uint8Array, cx: number, cy: number, colorIdx: number) => {
      const half = Math.floor(brushSize / 2)
      const paint = (tx: number, ty: number) => {
        for (let dy = -half; dy <= brushSize - 1 - half; dy++) {
          for (let dx = -half; dx <= brushSize - 1 - half; dx++) {
            const nx = tx + dx
            const ny = ty + dy
            if (nx >= 0 && nx < gridWidth && ny >= 0 && ny < gridHeight) {
              buf[ny * gridWidth + nx] = colorIdx
            }
          }
        }
      }
      paint(cx, cy)
      if (mirrorX) {
        paint(gridWidth - 1 - cx, cy)
      }
    },
    [brushSize, gridWidth, gridHeight, mirrorX]
  )

  // Render mosaic canvas + hover/shape/stamp overlay
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const w = gridWidth * cellPx
    const h = gridHeight * cellPx
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = GROUT_COLORS[groutColor].hex
    ctx.fillRect(0, 0, w, h)

    const gap = showGrid ? 1 : 0
    const inner = Math.max(2, cellPx - gap)
    const offset = gap * 0.5
    const useFastSquare = tileShape === 'square' && cellPx <= 10
    const radius = tileShape === 'round' ? inner / 2 : Math.max(1, inner * 0.14)

    for (let y = 0; y < gridHeight; y++) {
      const py = y * cellPx + offset
      for (let x = 0; x < gridWidth; x++) {
        const idx = tiles[y * gridWidth + x]
        const base = rgbPalette[idx] ?? rgbPalette[0]
        const [r, g, b] = applyKilnVariation(base[0], base[1], base[2], x, y, 0.85)
        const px = x * cellPx + offset
        ctx.fillStyle = `rgb(${r},${g},${b})`

        if (tileShape === 'round') {
          ctx.beginPath()
          ctx.arc(px + inner / 2, py + inner / 2, Math.max(1, inner / 2), 0, Math.PI * 2)
          ctx.fill()
        } else if (useFastSquare) {
          ctx.fillRect(px, py, inner, inner)
        } else {
          ctx.beginPath()
          ctx.roundRect(px, py, inner, inner, radius)
          ctx.fill()
        }
      }
    }

    // Center symmetry axis guide when mirrorX is active
    if (mirrorX) {
      ctx.save()
      ctx.strokeStyle = 'rgba(184, 51, 42, 0.72)'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 4])
      ctx.beginPath()
      ctx.moveTo(w / 2, 0)
      ctx.lineTo(w / 2, h)
      ctx.stroke()
      ctx.restore()
    }

    // Live shape preview
    if (shapePreview && shapePreview.length > 0) {
      const color = paletteHex[selectedColorIndex] ?? '#1e5aa8'
      ctx.save()
      ctx.globalAlpha = 0.72
      ctx.fillStyle = color
      for (const p of shapePreview) {
        if (p.x >= 0 && p.x < gridWidth && p.y >= 0 && p.y < gridHeight) {
          ctx.fillRect(p.x * cellPx + gap, p.y * cellPx + gap, inner, inner)
        }
        if (mirrorX) {
          const mx = gridWidth - 1 - p.x
          if (mx >= 0 && mx < gridWidth && p.y >= 0 && p.y < gridHeight) {
            ctx.fillRect(mx * cellPx + gap, p.y * cellPx + gap, inner, inner)
          }
        }
      }
      ctx.restore()
    }

    // Hover preview (stamp or brush cursor)
    if (hoverCell) {
      if (activeTool === 'stamp') {
        const sw = activeStamp.width * stampScale
        const sh = activeStamp.height * stampScale
        const ox = hoverCell.x - Math.floor(sw / 2)
        const oy = hoverCell.y - Math.floor(sh / 2)
        ctx.save()
        ctx.globalAlpha = 0.75
        for (let sy = 0; sy < activeStamp.height; sy++) {
          for (let sx = 0; sx < activeStamp.width; sx++) {
            const pIdx = activeStamp.pixels[sy * activeStamp.width + sx]
            if (pIdx < 0) continue
            ctx.fillStyle = paletteHex[pIdx] ?? '#fff'
            for (let dy = 0; dy < stampScale; dy++) {
              for (let dx = 0; dx < stampScale; dx++) {
                const tx = ox + sx * stampScale + dx
                const ty = oy + sy * stampScale + dy
                if (tx >= 0 && tx < gridWidth && ty >= 0 && ty < gridHeight) {
                  ctx.fillRect(tx * cellPx + offset, ty * cellPx + offset, inner, inner)
                }
              }
            }
          }
        }
        ctx.restore()
      } else {
        const half = Math.floor(brushSize / 2)
        const drawCursor = (cx: number, cy: number) => {
          const x0 = (cx - half) * cellPx
          const y0 = (cy - half) * cellPx
          ctx.strokeStyle = '#1a3b5d'
          ctx.lineWidth = 2
          ctx.strokeRect(x0 + 1, y0 + 1, brushSize * cellPx - 2, brushSize * cellPx - 2)
          ctx.strokeStyle = '#fff9ec'
          ctx.lineWidth = 1
          ctx.strokeRect(x0 + 2.5, y0 + 2.5, brushSize * cellPx - 5, brushSize * cellPx - 5)
        }
        drawCursor(hoverCell.x, hoverCell.y)
        if (mirrorX && activeTool !== 'eyedropper') {
          drawCursor(gridWidth - 1 - hoverCell.x, hoverCell.y)
        }
      }
    }
  }, [
    tiles,
    tileVersion,
    gridWidth,
    gridHeight,
    cellPx,
    tileShape,
    groutColor,
    rgbPalette,
    paletteHex,
    showGrid,
    mirrorX,
    hoverCell,
    shapePreview,
    activeTool,
    activeStamp,
    brushSize,
    selectedColorIndex,
  ])

  const getCellFromPointer = (e: React.PointerEvent<HTMLCanvasElement>): Point | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * gridWidth)
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * gridHeight)
    if (x < 0 || x >= gridWidth || y < 0 || y >= gridHeight) return null
    return { x, y }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Middle click or alt+click to pan
    if (e.button === 1 || e.altKey) {
      e.preventDefault()
      isPanningRef.current = true
      panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
      e.currentTarget.setPointerCapture(e.pointerId)
      return
    }
    if (e.button !== 0) return

    const cell = getCellFromPointer(e)
    if (!cell) return
    e.currentTarget.setPointerCapture(e.pointerId)

    if (activeTool === 'eyedropper') {
      const picked = tiles[cell.y * gridWidth + cell.x]
      setSelectedColorIndex(picked)
      setActiveTool('pen')
      return
    }

    if (activeTool === 'bucket') {
      let filled = floodFill(tiles, gridWidth, gridHeight, cell.x, cell.y, selectedColorIndex)
      if (mirrorX) {
        filled = floodFill(
          filled,
          gridWidth,
          gridHeight,
          gridWidth - 1 - cell.x,
          cell.y,
          selectedColorIndex
        )
      }
      commitNewTiles(filled)
      return
    }

    if (activeTool === 'stamp') {
      const next = new Uint8Array(tiles)
      const sw = activeStamp.width * stampScale
      const sh = activeStamp.height * stampScale
      const ox = cell.x - Math.floor(sw / 2)
      const oy = cell.y - Math.floor(sh / 2)
      for (let sy = 0; sy < activeStamp.height; sy++) {
        for (let sx = 0; sx < activeStamp.width; sx++) {
          const pIdx = activeStamp.pixels[sy * activeStamp.width + sx]
          if (pIdx < 0) continue
          for (let dy = 0; dy < stampScale; dy++) {
            for (let dx = 0; dx < stampScale; dx++) {
              const tx = ox + sx * stampScale + dx
              const ty = oy + sy * stampScale + dy
              if (tx >= 0 && tx < gridWidth && ty >= 0 && ty < gridHeight) {
                next[ty * gridWidth + tx] = pIdx
              }
              if (mirrorX) {
                const mx = gridWidth - 1 - tx
                if (mx >= 0 && mx < gridWidth && ty >= 0 && ty < gridHeight) {
                  next[ty * gridWidth + mx] = pIdx
                }
              }
            }
          }
        }
      }
      commitNewTiles(next)
      return
    }

    if (activeTool === 'line' || activeTool === 'rect' || activeTool === 'circle') {
      isDrawingRef.current = true
      dragStartCellRef.current = cell
      setShapePreview([cell])
      return
    }

    // Pen or Eraser
    isDrawingRef.current = true
    lastCellRef.current = cell
    strokeBeforeRef.current = new Uint8Array(tiles)
    const next = new Uint8Array(tiles)
    plotBrush(next, cell.x, cell.y, activeTool === 'eraser' ? 0 : selectedColorIndex)
    setTilesLive(next)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPanningRef.current) {
      const dx = e.clientX - panStartRef.current.x
      const dy = e.clientY - panStartRef.current.y
      setPan({ x: panStartRef.current.panX + dx, y: panStartRef.current.panY + dy })
      return
    }

    const cell = getCellFromPointer(e)
    setHoverCell(cell)
    if (!isDrawingRef.current || !cell) return

    if (activeTool === 'line' || activeTool === 'rect' || activeTool === 'circle') {
      const start = dragStartCellRef.current
      if (!start) return
      if (activeTool === 'line') setShapePreview(bresenhamLine(start.x, start.y, cell.x, cell.y))
      else if (activeTool === 'rect') setShapePreview(getRectPoints(start.x, start.y, cell.x, cell.y))
      else setShapePreview(getCirclePoints(start.x, start.y, cell.x, cell.y))
      return
    }

    if (activeTool === 'pen' || activeTool === 'eraser') {
      const prev = lastCellRef.current ?? cell
      const linePts = bresenhamLine(prev.x, prev.y, cell.x, cell.y)
      const next = new Uint8Array(useSentoStore.getState().tiles)
      const color = activeTool === 'eraser' ? 0 : selectedColorIndex
      for (const p of linePts) {
        plotBrush(next, p.x, p.y, color)
      }
      lastCellRef.current = cell
      setTilesLive(next)
    }
  }

  const handlePointerUp = () => {
    if (isPanningRef.current) {
      isPanningRef.current = false
      return
    }
    if (!isDrawingRef.current) return
    isDrawingRef.current = false

    if (activeTool === 'line' || activeTool === 'rect' || activeTool === 'circle') {
      if (shapePreview && shapePreview.length > 0) {
        const next = new Uint8Array(useSentoStore.getState().tiles)
        for (const p of shapePreview) {
          plotBrush(next, p.x, p.y, selectedColorIndex)
        }
        commitNewTiles(next)
      }
      setShapePreview(null)
      dragStartCellRef.current = null
      return
    }

    if (strokeBeforeRef.current) {
      pushHistorySnapshot(strokeBeforeRef.current)
      strokeBeforeRef.current = null
    }
    lastCellRef.current = null
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.25 : -0.25
      setZoom((z) => Math.max(0.75, Math.min(4.5, +(z + delta).toFixed(2))))
    }
  }

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-[#ded5c5] p-3 select-none"
    >
      {/* Subtle vintage frame around the 2D wall canvas */}
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
        className="transition-transform duration-75 ease-out shadow-[0_8px_24px_rgba(40,25,10,0.22)] border-[6px] border-[#7d4e24] rounded-sm bg-[#ece7de]"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            setHoverCell(null)
            if (isDrawingRef.current) handlePointerUp()
          }}
          className="block max-w-full max-h-[52vh] lg:max-h-[58vh] w-auto h-auto cursor-crosshair touch-none"
          style={{ imageRendering: 'auto', aspectRatio: '2 / 1' }}
        />
      </div>

      {/* Bottom-right zoom & coordinates HUD */}
      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 bg-[#fffaf0]/95 border-2 border-[#7d4e24] rounded-md px-2 py-1 shadow-sm text-xs font-bold text-[#35210e]">
        {hoverCell && (
          <span className="pr-1.5 border-r border-[#c8b294] tabular-nums text-[#6d4c2a]">
            {hoverCell.x + 1}, {hoverCell.y + 1}
          </span>
        )}
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
          className="p-0.5 hover:bg-[#ecd3a9] rounded"
          title="縮小"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(4.5, +(z + 0.25).toFixed(2)))}
          className="p-0.5 hover:bg-[#ecd3a9] rounded"
          title="拡大"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
          <button
            type="button"
            onClick={() => {
              setZoom(1)
              setPan({ x: 0, y: 0 })
            }}
            className="p-0.5 hover:bg-[#ecd3a9] rounded text-[#b8332a]"
            title="表示リセット"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Subtle pan tip */}
      <div className="hidden sm:block absolute bottom-2.5 left-2.5 text-[11px] font-bold text-[#5d4630]/80 bg-[#f6efe2]/85 px-2 py-0.5 rounded border border-[#c7b396]">
        {gridWidth}×{gridHeight}枚 ({(gridWidth * gridHeight).toLocaleString()}タイル) ・ Alt+ドラッグで移動
      </div>
    </div>
  )
}
