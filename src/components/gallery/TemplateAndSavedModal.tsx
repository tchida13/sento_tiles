import React, { useMemo, useRef, useState } from 'react'
import { X, Save, Trash2, FolderOpen, Download, Upload, LayoutTemplate } from 'lucide-react'
import { SENTO_PALETTE } from '../../constants/palette'
import { SENTO_TEMPLATES } from '../../constants/templates'
import { useSentoStore } from '../../store/useSentoStore'
import { exportProjectJson, importProjectJson } from '../../utils/shareCodec'
import { renderMosaicAlbedoCanvas } from '../../utils/tilePbrGenerator'

interface TemplateAndSavedModalProps {
  open: boolean
  initialTab: 'templates' | 'saved'
  onClose: () => void
  onToast: (msg: string) => void
}

const TemplateThumb: React.FC<{ templateId: string }> = ({ templateId }) => {
  const dataUrl = useMemo(() => {
    const tpl = SENTO_TEMPLATES.find((t) => t.id === templateId)
    if (!tpl) return ''
    const tiles = tpl.generate(48, 24)
    const canvas = document.createElement('canvas')
    renderMosaicAlbedoCanvas(
      canvas,
      tiles,
      48,
      24,
      SENTO_PALETTE.map((c) => c.hex),
      'square',
      'white',
      5
    )
    return canvas.toDataURL('image/png')
  }, [templateId])

  return (
    <img
      src={dataUrl}
      alt={templateId}
      className="w-full aspect-2/1 object-cover rounded border-2 border-[#7d4e24] bg-[#ece7de]"
    />
  )
}

export const TemplateAndSavedModal: React.FC<TemplateAndSavedModalProps> = ({
  open,
  initialTab,
  onClose,
  onToast,
}) => {
  const [tab, setTab] = useState<'templates' | 'saved'>(initialTab)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const {
    savedWorks,
    saveCurrentWork,
    loadSavedWork,
    deleteSavedWork,
    applyTemplate,
    loadSharePayload,
    gridPreset,
    tileShape,
    groutColor,
    timeOfDay,
    sentoName,
    artistName,
    customColors,
    tiles,
  } = useSentoStore()

  React.useEffect(() => {
    if (open) setTab(initialTab)
  }, [open, initialTab])

  if (!open) return null

  const handleSave = () => {
    saveCurrentWork()
    onToast(`「${sentoName || '富士乃湯'}」をブラウザに保存しました！`)
  }

  const handleExportJson = () => {
    exportProjectJson({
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
    onToast('プロジェクトファイル (.json) を書き出しました')
  }

  const handleImportJson = async (file: File) => {
    const payload = await importProjectJson(file)
    if (!payload) {
      onToast('ファイルの読み込みに失敗しました')
      return
    }
    loadSharePayload(payload)
    onToast(`「${payload.sn}」を読み込みました！`)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div className="enamel-plaque w-full max-w-2xl rounded-lg overflow-hidden max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#1a3b5d] text-[#fff8eb] px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('templates')}
              className={`px-3 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer ${
                tab === 'templates'
                  ? 'bg-[#f7c924] text-[#2b1d00]'
                  : 'bg-white/10 text-[#fff8eb] hover:bg-white/20'
              }`}
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span>壁画の雛形</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`px-3 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer ${
                tab === 'saved'
                  ? 'bg-[#f7c924] text-[#2b1d00]'
                  : 'bg-white/10 text-[#fff8eb] hover:bg-white/20'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>マイ銭湯 ({savedWorks.length})</span>
            </button>
          </div>
          <button type="button" onClick={onClose} className="hover:text-[#f7c924] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1">
          {tab === 'templates' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SENTO_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    applyTemplate(tpl.id)
                    onToast(`雛形「${tpl.name}」を適用しました`)
                    onClose()
                  }}
                  className="text-left bg-[#fffaf0] hover:bg-[#f5ead4] border-2 border-[#b59467] rounded-lg p-2.5 transition-all cursor-pointer shadow-xs hover:shadow-md"
                >
                  <TemplateThumb templateId={tpl.id} />
                  <div className="mt-2 font-retro font-bold text-sm text-[#1a3b5d]">{tpl.name}</div>
                  <div className="text-xs text-[#6c5439]">{tpl.subtitle}</div>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Save / Import / Export action bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#fffaf0] border-2 border-[#c7ae89] rounded-lg p-3">
                <button
                  type="button"
                  onClick={handleSave}
                  className="enamel-badge-red px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>今の作品を保存する</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="kifuda-btn px-2.5 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON書き出し</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="kifuda-btn px-2.5 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>JSON読込</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handleImportJson(f)
                      e.target.value = ''
                    }}
                  />
                </div>
              </div>

              {savedWorks.length === 0 ? (
                <div className="text-center py-10 text-sm text-[#6e563c] font-bold">
                  まだ保存された銭湯がありません。<br />
                  上の「今の作品を保存する」からいつでも記録できます！
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedWorks.map((w) => (
                    <div
                      key={w.id}
                      className="bg-[#fffaf0] border-2 border-[#b59467] rounded-lg p-2.5 flex flex-col justify-between gap-2"
                    >
                      <img
                        src={w.thumbnail}
                        alt={w.sentoName}
                        className="w-full aspect-2/1 object-cover rounded border border-[#8c5a32]"
                      />
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-retro font-bold text-sm text-[#1a3b5d]">
                            {w.sentoName}
                          </div>
                          <div className="text-[11px] text-[#6d5438]">
                            絵師：{w.artistName} ・ {new Date(w.updatedAt).toLocaleDateString('ja-JP')}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              loadSavedWork(w.id)
                              onToast(`「${w.sentoName}」を開きました`)
                              onClose()
                            }}
                            className="kifuda-btn-active px-2.5 py-1 rounded text-xs font-bold cursor-pointer"
                          >
                            開く
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSavedWork(w.id)}
                            className="p-1.5 rounded text-[#b8332a] hover:bg-[#f5dedc] cursor-pointer"
                            title="削除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
