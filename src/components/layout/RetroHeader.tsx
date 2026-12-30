import React from 'react'
import { FolderOpen, Share2, Paintbrush, Waves, Maximize2, Minimize2 } from 'lucide-react'
import { useSentoStore } from '../../store/useSentoStore'

interface RetroHeaderProps {
  mobileTab: 'edit' | 'view3d'
  setMobileTab: (tab: 'edit' | 'view3d') => void
  desktopFull3D: boolean
  setDesktopFull3D: (full: boolean) => void
  onOpenSavedModal: () => void
  onOpenShareModal: () => void
}

export const RetroHeader: React.FC<RetroHeaderProps> = ({
  mobileTab,
  setMobileTab,
  desktopFull3D,
  setDesktopFull3D,
  onOpenSavedModal,
  onOpenShareModal,
}) => {
  const { sentoName, setSentoName } = useSentoStore()

  return (
    <header className="bg-[#1a3b5d] text-[#fff8eb] border-b-4 border-[#7d4e24] shadow-md shrink-0">
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Brand Noren Crest + Editable Sento Name */}
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#b8332a] border-2 border-[#f7e7c8] flex items-center justify-center shadow-inner shrink-0">
            <span className="font-retro font-bold text-lg leading-none text-[#fff8eb]">ゆ</span>
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <h1 className="font-retro font-bold text-sm sm:text-base tracking-wide">
                銭湯タイル絵シミュレーター
              </h1>
              <span className="hidden md:inline-block text-[10px] font-bold bg-[#f7c924] text-[#2b1d00] px-1.5 py-0.5 rounded">
                昭和レトロ工房
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[11px] text-[#cfdceb]">屋号：</span>
              <input
                type="text"
                maxLength={14}
                value={sentoName}
                onChange={(e) => setSentoName(e.target.value)}
                aria-label="屋号"
                className="bg-[#102740] border border-[#5f83a8] focus:border-[#f7c924] outline-none rounded px-1.5 py-0 text-xs font-retro font-bold text-[#ffeaa3] w-28 sm:w-36"
              />
            </div>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5">
          {/* Desktop 3D fullscreen toggle */}
          <button
            type="button"
            onClick={() => setDesktopFull3D(!desktopFull3D)}
            className="hidden lg:flex items-center gap-1 kifuda-btn px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer"
            title={desktopFull3D ? '2画面分割に戻す' : '3D浴場を全画面で堪能'}
          >
            {desktopFull3D ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>分割表示</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>3D全画面</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSavedModal}
            className="kifuda-btn px-2.5 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">マイ銭湯・保存</span>
            <span className="sm:hidden">保存</span>
          </button>

          <button
            type="button"
            onClick={onOpenShareModal}
            className="enamel-badge-red px-2.5 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>撮影・シェア</span>
          </button>
        </div>
      </div>

      {/* Mobile Wooden Kifuda Tab Switcher */}
      <div className="lg:hidden grid grid-cols-2 gap-1.5 px-3 pb-2">
        <button
          type="button"
          onClick={() => setMobileTab('edit')}
          className={`py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            mobileTab === 'edit' ? 'enamel-badge-yellow' : 'bg-[#102740] text-[#d5e3f2] border border-[#3a618a]'
          }`}
        >
          <Paintbrush className="w-3.5 h-3.5" />
          <span>タイルを描く (2D)</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('view3d')}
          className={`py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
            mobileTab === 'view3d' ? 'enamel-badge-yellow' : 'bg-[#102740] text-[#d5e3f2] border border-[#3a618a]'
          }`}
        >
          <Waves className="w-3.5 h-3.5" />
          <span>お湯に浸かる (3D)</span>
        </button>
      </div>
    </header>
  )
}
