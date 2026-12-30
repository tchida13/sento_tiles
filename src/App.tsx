import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ColorPalettePanel } from './components/editor/ColorPalettePanel'
import { EditorToolbar } from './components/editor/EditorToolbar'
import { ImageImportModal } from './components/editor/ImageImportModal'
import { TileCanvas2D } from './components/editor/TileCanvas2D'
import { TemplateAndSavedModal } from './components/gallery/TemplateAndSavedModal'
import { PhotoShareModal } from './components/layout/PhotoShareModal'
import { RetroHeader } from './components/layout/RetroHeader'
import { SimulatorPanel } from './components/simulator/SimulatorPanel'
import { useSentoStore } from './store/useSentoStore'
import { decodeShareHash } from './utils/shareCodec'

export const App: React.FC = () => {
  const { undo, redo, loadSharePayload } = useSentoStore()

  const [mobileTab, setMobileTab] = useState<'edit' | 'view3d'>('edit')
  const [desktopFull3D, setDesktopFull3D] = useState(false)
  const [imageModalOpen, setImageModalOpen] = useState(false)
  const [galleryModal, setGalleryModal] = useState<{ open: boolean; tab: 'templates' | 'saved' }>({
    open: false,
    tab: 'templates',
  })
  const [shareModalOpen, setShareModalOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800)
  }, [])

  // Load shared Sento from URL hash (#sento=...) on startup
  useEffect(() => {
    if (!window.location.hash.includes('sento=')) return
    decodeShareHash(window.location.hash).then((payload) => {
      if (payload) {
        loadSharePayload(payload)
        showToast(`招待された銭湯「${payload.sn}」に入場しました ♨️`)
      }
    })
  }, [loadSharePayload, showToast])

  // Keyboard shortcuts: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [undo, redo])

  const handleCanvasReady = useCallback((canvas: HTMLCanvasElement) => {
    webglCanvasRef.current = canvas
  }, [])

  return (
    <div className="h-dvh w-screen flex flex-col bg-sento-tile overflow-hidden">
      <RetroHeader
        mobileTab={mobileTab}
        setMobileTab={setMobileTab}
        desktopFull3D={desktopFull3D}
        setDesktopFull3D={setDesktopFull3D}
        onOpenSavedModal={() => setGalleryModal({ open: true, tab: 'saved' })}
        onOpenShareModal={() => setShareModalOpen(true)}
      />

      {/* Main Workspace: PC Split View / Mobile Tabbed View */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left: 2D Mosaic Tile Editor */}
        <section
          className={`${
            mobileTab === 'edit' ? 'flex' : 'hidden'
          } ${
            desktopFull3D ? 'lg:hidden' : 'lg:flex'
          } flex-1 lg:w-[50%] xl:w-[48%] min-h-0 flex-col border-r-0 lg:border-r-4 border-[#7d4e24]`}
        >
          <EditorToolbar
            onOpenImageModal={() => setImageModalOpen(true)}
            onOpenTemplateModal={() => setGalleryModal({ open: true, tab: 'templates' })}
          />
          <TileCanvas2D />
          <ColorPalettePanel />
        </section>

        {/* Right: Real-time 3D Showa-Retro Sento Bathhouse Simulator */}
        <section
          className={`${
            mobileTab === 'view3d' ? 'flex' : 'hidden'
          } lg:flex flex-1 min-h-0 flex-col`}
        >
          <SimulatorPanel
            onCanvasReady={handleCanvasReady}
            onCapturePhoto={() => setShareModalOpen(true)}
          />
        </section>
      </main>

      {/* Modals */}
      <ImageImportModal open={imageModalOpen} onClose={() => setImageModalOpen(false)} />

      <TemplateAndSavedModal
        open={galleryModal.open}
        initialTab={galleryModal.tab}
        onClose={() => setGalleryModal((g) => ({ ...g, open: false }))}
        onToast={showToast}
      />

      <PhotoShareModal
        open={shareModalOpen}
        webglCanvas={webglCanvasRef.current}
        onClose={() => setShareModalOpen(false)}
        onToast={showToast}
      />

      {/* Retro Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-[#1a3b5d] text-[#fff8eb] border-2 border-[#f7c924] px-4 py-2 rounded-full shadow-lg text-xs font-bold tracking-wide animate-bounce">
          {toast}
        </div>
      )}
    </div>
  )
}

export default App
