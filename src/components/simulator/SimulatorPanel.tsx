import React from 'react'
import { Sun, Sunset, Moon, CloudFog, Camera, Eye } from 'lucide-react'
import { useSentoStore } from '../../store/useSentoStore'
import type { CameraPreset, TimeOfDay } from '../../types/sento'
import { SentoScene3D } from './SentoScene3D'

interface SimulatorPanelProps {
  onCanvasReady: (canvas: HTMLCanvasElement) => void
  onCapturePhoto: () => void
}

const TIME_OPTIONS: { id: TimeOfDay; label: string; icon: React.ReactNode }[] = [
  { id: 'day', label: '昼', icon: <Sun className="w-3.5 h-3.5" /> },
  { id: 'sunset', label: '夕暮れ', icon: <Sunset className="w-3.5 h-3.5" /> },
  { id: 'night', label: '夜', icon: <Moon className="w-3.5 h-3.5" /> },
]

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'bathing', label: '♨️ 入浴目線' },
  { id: 'washing', label: '🪣 洗い場' },
  { id: 'front', label: '🖼️ 壁画正面' },
]

export const SimulatorPanel: React.FC<SimulatorPanelProps> = ({
  onCanvasReady,
  onCapturePhoto,
}) => {
  const {
    timeOfDay,
    setTimeOfDay,
    steamEnabled,
    setSteamEnabled,
    cameraPreset,
    setCameraPreset,
  } = useSentoStore()

  return (
    <div className="relative flex-1 min-h-0 flex flex-col bg-[#1b2430] overflow-hidden">
      {/* Top overlay bar: Time of day & Steam controls */}
      <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1 pointer-events-auto bg-[#f7f0e3]/92 backdrop-blur-xs border-2 border-[#7d4e24] rounded-md p-1 shadow-md">
          {TIME_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTimeOfDay(opt.id)}
              className={`px-2 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer ${
                timeOfDay === opt.id
                  ? 'bg-[#1a3b5d] text-[#fff8eb]'
                  : 'text-[#3d2914] hover:bg-[#e8d7bc]'
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}

          <div className="h-4 w-px bg-[#bda481] mx-0.5" />

          <button
            type="button"
            onClick={() => setSteamEnabled(!steamEnabled)}
            className={`px-2 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer ${
              steamEnabled
                ? 'bg-[#b8332a] text-[#fff8eb]'
                : 'text-[#5b432a] hover:bg-[#e8d7bc]'
            }`}
            title="湯気エフェクト ON/OFF"
          >
            <CloudFog className="w-3.5 h-3.5" />
            <span>湯気</span>
          </button>
        </div>

        {/* Capture Commemorative Photo Button */}
        <button
          type="button"
          onClick={onCapturePhoto}
          className="pointer-events-auto enamel-badge-yellow px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md"
        >
          <Camera className="w-4 h-4" />
          <span>記念撮影</span>
        </button>
      </div>

      {/* 3D WebGL Canvas */}
      <div className="flex-1 min-h-0">
        <SentoScene3D onCanvasReady={onCanvasReady} />
      </div>

      {/* Bottom overlay bar: Camera Presets + hint */}
      <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1 pointer-events-auto bg-[#f7f0e3]/92 backdrop-blur-xs border-2 border-[#7d4e24] rounded-md p-1 shadow-md">
          <Eye className="w-3.5 h-3.5 text-[#7d4e24] ml-1 mr-0.5 hidden sm:block" />
          {CAMERA_OPTIONS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => setCameraPreset(cam.id)}
              className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                cameraPreset === cam.id
                  ? 'bg-[#1a3b5d] text-[#fff8eb]'
                  : 'text-[#3d2914] hover:bg-[#e8d7bc]'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>

        <div className="hidden md:block bg-black/55 text-[#fff8eb] text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur-xs">
          ドラッグで見回す ・ スクロールで拡大縮小
        </div>
      </div>
    </div>
  )
}
