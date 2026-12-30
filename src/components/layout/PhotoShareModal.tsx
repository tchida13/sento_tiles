import React, { useEffect, useState } from 'react'
import { X, Download, Link2, Check, Image as ImageIcon, Share2 } from 'lucide-react'
import { getFullPaletteHex } from '../../constants/palette'
import { useSentoStore } from '../../store/useSentoStore'
import {
  buildRetroCommemorativePhoto,
  downloadDataUrl,
  exportStandaloneTilePng,
} from '../../utils/photoExporter'
import { encodeShareUrl } from '../../utils/shareCodec'

interface PhotoShareModalProps {
  open: boolean
  webglCanvas: HTMLCanvasElement | null
  onClose: () => void
  onToast: (msg: string) => void
}

export const PhotoShareModal: React.FC<PhotoShareModalProps> = ({
  open,
  webglCanvas,
  onClose,
  onToast,
}) => {
  const {
    sentoName,
    artistName,
    setSentoName,
    setArtistName,
    tiles,
    gridWidth,
    gridHeight,
    gridPreset,
    tileShape,
    groutColor,
    timeOfDay,
    customColors,
  } = useSentoStore()

  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null)
  const [copiedUrl, setCopiedUrl] = useState(false)

  useEffect(() => {
    if (!open || !webglCanvas) return
    try {
      const url = buildRetroCommemorativePhoto(webglCanvas, sentoName, artistName)
      setPhotoDataUrl(url)
    } catch (err) {
      console.warn('Failed to capture 3D photo:', err)
      setPhotoDataUrl(null)
    }
  }, [open, webglCanvas, sentoName, artistName])

  if (!open) return null

  const handleCopyShareUrl = async () => {
    try {
      const url = await encodeShareUrl({
        v: 1,
        g: gridPreset,
        s: tileShape,
        m: groutColor,
        t: timeOfDay,
        sn: sentoName,
        an: artistName,
        cc: customColors,
        d: tiles,
      })
      await navigator.clipboard.writeText(url)
      setCopiedUrl(true)
      onToast('3D浴場の招待URLをコピーしました！')
      setTimeout(() => setCopiedUrl(false), 2400)
    } catch {
      onToast('URLのコピーに失敗しました')
    }
  }

  const handleShareX = async () => {
    const shareUrl = await encodeShareUrl({
      v: 1,
      g: gridPreset,
      s: tileShape,
      m: groutColor,
      t: timeOfDay,
      sn: sentoName,
      an: artistName,
      cc: customColors,
      d: tiles,
    })
    const text = `♨️ 銭湯タイル絵シミュレーターで「${sentoName || '富士乃湯'}」を竣工しました！（絵師：${artistName || '名無しの絵師'}） #銭湯タイル絵シミュレーター`
    const intent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`
    window.open(intent, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div className="enamel-plaque w-full max-w-2xl rounded-lg overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#1a3b5d] text-[#fff8eb] px-4 py-2.5 flex items-center justify-between">
          <h2 className="font-retro font-bold text-base">♨️ 竣工記念写真・SNSシェア</h2>
          <button type="button" onClick={onClose} className="hover:text-[#f7c924] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4">
          {/* Sento Name & Artist Name inputs (updates plaque & frame live!) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#fffaf0] p-3 rounded border-2 border-[#c7ae89]">
            <label className="block text-xs font-bold text-[#5d4329]">
              屋号（銭湯の名前）
              <input
                type="text"
                maxLength={14}
                value={sentoName}
                onChange={(e) => setSentoName(e.target.value)}
                placeholder="例：富士乃湯"
                className="mt-1 w-full bg-white border-2 border-[#8c5a32] rounded px-2.5 py-1.5 text-sm font-retro font-bold text-[#1a3b5d]"
              />
            </label>
            <label className="block text-xs font-bold text-[#5d4329]">
              絵師名（作者名）
              <input
                type="text"
                maxLength={16}
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                placeholder="例：名無しの絵師"
                className="mt-1 w-full bg-white border-2 border-[#8c5a32] rounded px-2.5 py-1.5 text-sm font-bold text-[#2b2118]"
              />
            </label>
          </div>

          {/* Preview of Framed Retro Photo */}
          {photoDataUrl ? (
            <div className="bg-[#d6cbb8] p-2 rounded-md border border-[#b09c7d] flex justify-center">
              <img
                src={photoDataUrl}
                alt="竣工記念写真"
                className="max-h-[46vh] w-auto rounded shadow-md"
              />
            </div>
          ) : (
            <div className="text-center py-8 text-xs font-bold text-[#6c5439] bg-[#fffaf0] rounded border border-[#c7ae89]">
              3D浴場タブを一度表示してから「記念撮影」を押すと、現在のアングルで記念写真を作成できます。
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!photoDataUrl}
              onClick={() => {
                if (!photoDataUrl) return
                downloadDataUrl(photoDataUrl, `${sentoName || 'sento'}_kinen_photo.png`)
                onToast('記念写真 (PNG) をダウンロードしました！')
              }}
              className="enamel-badge-red px-3 py-2.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>記念写真を保存 (PNG)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                exportStandaloneTilePng(
                  tiles,
                  gridWidth,
                  gridHeight,
                  getFullPaletteHex(customColors),
                  tileShape,
                  groutColor,
                  sentoName
                )
                onToast('2Dタイル絵単体 (PNG) を保存しました！')
              }}
              className="kifuda-btn px-3 py-2.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              <span>2Dタイル絵のみ保存 (PNG)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="kifuda-btn-active px-3 py-2.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedUrl ? <Check className="w-4 h-4 text-[#f7c924]" /> : <Link2 className="w-4 h-4" />}
              <span>{copiedUrl ? '招待URLをコピーしました！' : '3D浴場の招待URLをコピー'}</span>
            </button>

            <button
              type="button"
              onClick={handleShareX}
              className="enamel-badge-yellow px-3 py-2.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>X (Twitter) で自慢する</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
