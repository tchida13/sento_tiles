import { renderMosaicAlbedoCanvas } from './tilePbrGenerator'
import type { GroutColorKey, TileShape } from '../types/sento'

function formatJapaneseDate(date: Date): string {
  const y = date.getFullYear()
  const m = date.getMonth() + 1
  const d = date.getDate()
  return `${y}年${m}月${d}日`
}

/**
 * Composites a captured 3D WebGL canvas into a Showa-retro framed commemorative postcard PNG
 * complete with wooden border, enamel nameplate ("〇〇湯"), artist credit, and date.
 */
export function buildRetroCommemorativePhoto(
  sourceCanvas: HTMLCanvasElement,
  sentoName: string,
  artistName: string
): string {
  const srcW = sourceCanvas.width
  const srcH = sourceCanvas.height
  const padX = Math.round(srcW * 0.045)
  const padTop = Math.round(srcW * 0.045)
  const footerH = Math.round(Math.max(96, srcW * 0.115))

  const outW = srcW + padX * 2
  const outH = srcH + padTop + footerH

  const out = document.createElement('canvas')
  out.width = outW
  out.height = outH
  const ctx = out.getContext('2d')!

  // Cream vintage paper / tile card background
  ctx.fillStyle = '#f6efe2'
  ctx.fillRect(0, 0, outW, outH)

  // Subtle tile border lines
  ctx.strokeStyle = '#1a3b5d'
  ctx.lineWidth = Math.max(4, Math.round(outW * 0.004))
  ctx.strokeRect(12, 12, outW - 24, outH - 24)
  ctx.lineWidth = Math.max(1.5, Math.round(outW * 0.0015))
  ctx.strokeRect(20, 20, outW - 40, outH - 40)

  // Photo frame shadow
  ctx.fillStyle = 'rgba(26, 59, 93, 0.18)'
  ctx.fillRect(padX + 5, padTop + 5, srcW, srcH)

  // Draw 3D scene capture
  ctx.drawImage(sourceCanvas, padX, padTop, srcW, srcH)

  // Thin wooden inner border around photo
  ctx.strokeStyle = '#7d4e24'
  ctx.lineWidth = Math.max(3, Math.round(outW * 0.0025))
  ctx.strokeRect(padX, padTop, srcW, srcH)

  // Footer area: Left = Retro Enamel Badge "ゆ" + Sento Name, Right = Artist & Date
  const footerCenterY = padTop + srcH + footerH * 0.52

  // Red "ゆ" seal circle
  const sealR = Math.round(footerH * 0.3)
  const sealX = padX + sealR + 8
  ctx.fillStyle = '#b8332a'
  ctx.beginPath()
  ctx.arc(sealX, footerCenterY, sealR, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#f6efe2'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(sealX, footerCenterY, sealR - 4, 0, Math.PI * 2)
  ctx.stroke()

  ctx.fillStyle = '#fff9ec'
  ctx.font = `700 ${Math.round(sealR * 1.15)}px "Kaisei Opti", "YuMincho", serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('ゆ', sealX, footerCenterY + 2)

  // Sento Name (屋号)
  const titleSize = Math.round(footerH * 0.38)
  ctx.fillStyle = '#1a3b5d'
  ctx.font = `700 ${titleSize}px "Kaisei Opti", "YuMincho", serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(sentoName || '富士乃湯', sealX + sealR + 18, footerCenterY - footerH * 0.08)

  // Subtitle
  const subSize = Math.round(footerH * 0.16)
  ctx.fillStyle = '#7d4e24'
  ctx.font = `700 ${subSize}px "Zen Maru Gothic", sans-serif`
  ctx.fillText('昭和レトロ 銭湯モザイクタイル絵', sealX + sealR + 18, footerCenterY + footerH * 0.23)

  // Right side: Artist name & date
  ctx.textAlign = 'right'
  ctx.fillStyle = '#2b2118'
  ctx.font = `700 ${Math.round(footerH * 0.22)}px "Kaisei Opti", "YuMincho", serif`
  ctx.fillText(`絵師：${artistName || '名無しの絵師'}`, padX + srcW - 6, footerCenterY - footerH * 0.11)

  ctx.fillStyle = '#6c5a47'
  ctx.font = `500 ${Math.round(footerH * 0.17)}px "Zen Maru Gothic", sans-serif`
  ctx.fillText(`${formatJapaneseDate(new Date())} 竣工`, padX + srcW - 6, footerCenterY + footerH * 0.19)

  return out.toDataURL('image/png')
}

export function exportStandaloneTilePng(
  tiles: Uint8Array,
  gridW: number,
  gridH: number,
  paletteHex: string[],
  tileShape: TileShape,
  groutColor: GroutColorKey,
  sentoName: string
): void {
  const canvas = document.createElement('canvas')
  const cellPx = gridW <= 80 ? 20 : gridW <= 120 ? 14 : gridW <= 160 ? 12 : 8
  renderMosaicAlbedoCanvas(canvas, tiles, gridW, gridH, paletteHex, tileShape, groutColor, cellPx)
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = `${sentoName || 'sento'}_mosaic_tile.png`
  a.click()
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  a.click()
}
