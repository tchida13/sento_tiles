import React, { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { MeshReflectorMaterial, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { getFullPaletteHex } from '../../constants/palette'
import { useSentoStore } from '../../store/useSentoStore'
import type { CameraPreset, TimeOfDay } from '../../types/sento'
import {
  createSingleTileNormalAndRoughness,
  renderMosaicAlbedoCanvas,
} from '../../utils/tilePbrGenerator'

/**
 * Procedural off-white Sento interior ceramic tile texture (walls & floor)
 */
function createBathTileTexture(
  baseHex: string,
  groutHex: string,
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = groutHex
  ctx.fillRect(0, 0, size, size)

  const cells = 4
  const step = size / cells
  const pad = 2
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillStyle = baseHex
      ctx.fillRect(x * step + pad, y * step + pad, step - pad * 2, step - pad * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.22)'
      ctx.fillRect(x * step + pad, y * step + pad, step - pad * 2, 2)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Procedural seamless water ripple normal map
 */
function createWaterRippleNormalTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2
      const dx =
        Math.cos(u * 3 + Math.sin(v * 2)) * 0.28 +
        Math.cos(u * 5 - v * 4) * 0.16
      const dy =
        Math.sin(v * 3 + Math.cos(u * 2)) * 0.28 +
        Math.sin(v * 6 + u * 3) * 0.14
      const off = (y * size + x) * 4
      img.data[off] = Math.round((dx * 0.5 + 0.5) * 255)
      img.data[off + 1] = Math.round((dy * 0.5 + 0.5) * 255)
      img.data[off + 2] = 245
      img.data[off + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(4, 3)
  return tex
}

/**
 * Procedural soft puff texture for rising steam
 */
function createSteamSpriteTexture(): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2)
  grad.addColorStop(0, 'rgba(255,255,255,0.42)')
  grad.addColorStop(0.5, 'rgba(255,252,248,0.18)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(canvas)
}

/**
 * Procedural Showa-retro wooden/enamel plaque texture with user's Sento name & artist name
 */
function createNameplateTexture(sentoName: string, artistName: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 160
  const ctx = canvas.getContext('2d')!

  // Cream enamel background
  ctx.fillStyle = '#fbf5e8'
  ctx.fillRect(0, 0, 512, 160)

  // Indigo double border
  ctx.strokeStyle = '#1a3b5d'
  ctx.lineWidth = 10
  ctx.strokeRect(8, 8, 496, 144)
  ctx.lineWidth = 3
  ctx.strokeRect(20, 20, 472, 120)

  // Red "ゆ" badge on left
  ctx.fillStyle = '#b8332a'
  ctx.beginPath()
  ctx.arc(82, 80, 40, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fff9ec'
  ctx.font = '700 44px "Kaisei Opti", "YuMincho", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('ゆ', 82, 82)

  // Sento Name
  ctx.fillStyle = '#1a3b5d'
  ctx.font = '700 50px "Kaisei Opti", "YuMincho", serif'
  ctx.textAlign = 'left'
  ctx.fillText((sentoName || '富士乃湯').slice(0, 10), 140, 68)

  // Artist name
  ctx.fillStyle = '#6c4928'
  ctx.font = '700 24px "Zen Maru Gothic", sans-serif'
  ctx.fillText(`絵師：${(artistName || '名無しの絵師').slice(0, 14)}`, 142, 116)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Hero Mosaic Tile Mural Mesh with live PBR textures
 */
const MosaicMuralWall: React.FC = () => {
  const { tiles, tileVersion, gridWidth, gridHeight, tileShape, groutColor, customColors } =
    useSentoStore()

  // Create a dedicated albedo canvas & texture sized for the current grid resolution (up to 1920x960 at 240x120)
  const { albedoCanvas, albedoTex } = useMemo(() => {
    const cellPx = gridWidth <= 80 ? 16 : gridWidth <= 120 ? 12 : gridWidth <= 160 ? 10 : 8
    const canvas = document.createElement('canvas')
    canvas.width = gridWidth * cellPx
    canvas.height = gridHeight * cellPx
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.anisotropy = 8
    return { albedoCanvas: canvas, albedoTex: tex }
  }, [gridWidth, gridHeight])

  // Update albedo whenever tiles, shape, grout, or palette change
  useEffect(() => {
    const cellPx = gridWidth <= 80 ? 16 : gridWidth <= 120 ? 12 : gridWidth <= 160 ? 10 : 8
    renderMosaicAlbedoCanvas(
      albedoCanvas,
      tiles,
      gridWidth,
      gridHeight,
      getFullPaletteHex(customColors),
      tileShape,
      groutColor,
      cellPx
    )
    albedoTex.needsUpdate = true
  }, [
    albedoCanvas,
    albedoTex,
    tiles,
    tileVersion,
    gridWidth,
    gridHeight,
    tileShape,
    groutColor,
    customColors,
  ])

  // Repeating tileable normal & roughness maps for crisp ceramic glaze bevels
  const { normalTex, roughnessTex } = useMemo(() => {
    const { normalCanvas, roughnessCanvas } = createSingleTileNormalAndRoughness(tileShape)
    const nTex = new THREE.CanvasTexture(normalCanvas)
    nTex.wrapS = THREE.RepeatWrapping
    nTex.wrapT = THREE.RepeatWrapping
    nTex.repeat.set(gridWidth, gridHeight)
    nTex.anisotropy = 8

    const rTex = new THREE.CanvasTexture(roughnessCanvas)
    rTex.wrapS = THREE.RepeatWrapping
    rTex.wrapT = THREE.RepeatWrapping
    rTex.repeat.set(gridWidth, gridHeight)
    return { normalTex: nTex, roughnessTex: rTex }
  }, [tileShape, gridWidth, gridHeight])

  useEffect(() => {
    return () => {
      normalTex.dispose()
      roughnessTex.dispose()
    }
  }, [normalTex, roughnessTex])

  useEffect(() => {
    return () => {
      albedoTex.dispose()
    }
  }, [albedoTex])

  return (
    <group position={[0, 2.95, -4.9]}>
      {/* Dark glazed ceramic frame border (placed strictly behind the mural plane to avoid Z-fighting) */}
      <mesh position={[0, 0, -0.04]}>
        <boxGeometry args={[8.6, 4.4, 0.05]} />
        <meshStandardMaterial color="#1f3448" roughness={0.28} metalness={0.05} />
      </mesh>
      {/* Mosaic mural surface cleanly in front of frame */}
      <mesh position={[0, 0, 0.015]} receiveShadow>
        <planeGeometry args={[8.4, 4.2]} />
        <meshPhysicalMaterial
          map={albedoTex}
          normalMap={normalTex}
          normalScale={new THREE.Vector2(0.85, 0.85)}
          roughnessMap={roughnessTex}
          roughness={1}
          clearcoat={0.45}
          clearcoatRoughness={0.16}
        />
      </mesh>
    </group>
  )
}

/**
 * Animated reflective bathwater surface inside the tub
 */
const BathWater: React.FC<{ timeOfDay: TimeOfDay }> = ({ timeOfDay }) => {
  const normalMap = useMemo(() => createWaterRippleNormalTexture(), [])

  useEffect(() => {
    return () => normalMap.dispose()
  }, [normalMap])

  useFrame((_, delta) => {
    normalMap.offset.x += delta * 0.028
    normalMap.offset.y += delta * 0.019
  })

  const waterColor =
    timeOfDay === 'day' ? '#95d4e2' : timeOfDay === 'sunset' ? '#d49d7d' : '#4a7788'

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.63, -2.95]}>
      <planeGeometry args={[6.9, 3.5]} />
      <MeshReflectorMaterial
        mirror={0.62}
        blur={[220, 90]}
        resolution={512}
        mixBlur={0.8}
        mixStrength={1.25}
        roughness={0.22}
        depthScale={0.4}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.4}
        color={waterColor}
        metalness={0.08}
        normalMap={normalMap}
        normalScale={new THREE.Vector2(0.18, 0.18)}
      />
    </mesh>
  )
}

/**
 * Gentle rising steam particles over the hot bathwater
 */
const RisingSteam: React.FC<{ enabled: boolean; timeOfDay: TimeOfDay }> = ({
  enabled,
  timeOfDay,
}) => {
  const steamTex = useMemo(() => createSteamSpriteTexture(), [])
  const groupRef = useRef<THREE.Group>(null)

  const puffs = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        x: ((i * 1.73) % 6.2) - 3.1,
        z: -4.2 + ((i * 2.17) % 2.6),
        baseY: 0.8 + (i % 5) * 0.45,
        speed: 0.22 + (i % 4) * 0.07,
        phase: i * 1.3,
        scale: 1.35 + (i % 3) * 0.45,
      })),
    []
  )

  useEffect(() => {
    return () => steamTex.dispose()
  }, [steamTex])

  useFrame((state) => {
    if (!groupRef.current || !enabled) return
    const t = state.clock.elapsedTime
    groupRef.current.children.forEach((child, i) => {
      const p = puffs[i]
      const cycle = ((t * p.speed + p.phase) % 2.8) / 2.8 // 0..1
      child.position.y = 0.72 + cycle * 2.4
      child.position.x = p.x + Math.sin(t * 0.5 + p.phase) * 0.25
      const s = p.scale * (0.75 + cycle * 0.7)
      child.scale.set(s, s, 1)
      const mat = (child as THREE.Sprite).material
      mat.opacity = Math.sin(cycle * Math.PI) * (timeOfDay === 'night' ? 0.34 : 0.26)
    })
  })

  if (!enabled) return null

  const tint = timeOfDay === 'sunset' ? '#ffe0c4' : timeOfDay === 'night' ? '#ffe9cc' : '#ffffff'

  return (
    <group ref={groupRef}>
      {puffs.map((p, i) => (
        <sprite key={i} position={[p.x, p.baseY, p.z]}>
          <spriteMaterial
            map={steamTex}
            color={tint}
            transparent
            opacity={0.25}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  )
}

/**
 * Single washing station: round mirror, warm globe lamp, chrome faucet, white stool & yellow bucket!
 */
const WashingStation: React.FC<{
  position: [number, number, number]
  rotationY: number
  lampGlow: number
}> = ({ position, rotationY, lampGlow }) => {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Round mirror */}
      <mesh position={[0, 1.35, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.36, 0.36, 0.03, 28]} />
        <meshStandardMaterial color="#cfd8dc" metalness={0.85} roughness={0.12} />
      </mesh>
      <mesh position={[0, 1.35, 0.025]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.39, 0.39, 0.025, 28]} />
        <meshStandardMaterial color="#8e9aa0" metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Warm Showa milk-glass globe lamp above mirror */}
      <mesh position={[0, 1.92, 0.14]}>
        <sphereGeometry args={[0.13, 18, 18]} />
        <meshStandardMaterial
          color="#fff7e2"
          emissive="#ffcf77"
          emissiveIntensity={lampGlow}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0, 1.92, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 0.09, 12]} />
        <meshStandardMaterial color="#9ea8ad" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Chrome faucet (カラン) */}
      <mesh position={[0, 0.64, 0.14]}>
        <boxGeometry args={[0.24, 0.06, 0.08]} />
        <meshStandardMaterial color="#d8e0e4" metalness={0.85} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0.6, 0.22]} rotation={[Math.PI / 4, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.14, 10]} />
        <meshStandardMaterial color="#d8e0e4" metalness={0.85} roughness={0.18} />
      </mesh>

      {/* White plastic bath stool (風呂椅子) */}
      <mesh position={[0, 0.16, 0.62]} castShadow receiveShadow>
        <boxGeometry args={[0.36, 0.32, 0.26]} />
        <meshStandardMaterial color="#f2efe9" roughness={0.45} />
      </mesh>

      {/* Iconic Kerorin-style bright yellow bucket (黄色い桶) resting on top of the stool */}
      <mesh position={[0, 0.4, 0.62]} castShadow>
        <cylinderGeometry args={[0.15, 0.125, 0.14, 22]} />
        <meshStandardMaterial color="#f7c924" roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.468, 0.62]}>
        <cylinderGeometry args={[0.135, 0.135, 0.01, 22]} />
        <meshStandardMaterial color="#d9a80e" roughness={0.45} />
      </mesh>
    </group>
  )
}

/**
 * Smooth camera controller supporting free OrbitControls + one-tap camera presets
 */
const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  bathing: {
    pos: [0, 1.32, -1.15],
    target: [0, 2.72, -4.9],
  },
  washing: {
    pos: [0, 1.95, 4.45],
    target: [0, 2.25, -4.8],
  },
  front: {
    pos: [0, 3.05, 1.35],
    target: [0, 3.05, -4.9],
  },
}

const CameraRig: React.FC = () => {
  const { cameraPreset, cameraPresetNonce } = useSentoStore()
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const { camera } = useThree()
  const transitioningRef = useRef(false)
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.bathing.pos))
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.bathing.target))

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset]
    desiredPos.current.set(...preset.pos)
    desiredTarget.current.set(...preset.target)
    transitioningRef.current = true
  }, [cameraPreset, cameraPresetNonce])

  useFrame((_, delta) => {
    if (!transitioningRef.current || !controlsRef.current) return
    const speed = Math.min(1, delta * 5.2)
    camera.position.lerp(desiredPos.current, speed)
    controlsRef.current.target.lerp(desiredTarget.current, speed)
    controlsRef.current.update()
    if (
      camera.position.distanceTo(desiredPos.current) < 0.03 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.03
    ) {
      transitioningRef.current = false
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={1.5}
      maxDistance={8.6}
      minPolarAngle={Math.PI * 0.16}
      maxPolarAngle={Math.PI * 0.56}
      minAzimuthAngle={-Math.PI * 0.44}
      maxAzimuthAngle={Math.PI * 0.44}
      onStart={() => {
        transitioningRef.current = false
      }}
    />
  )
}

/**
 * Full 3D Showa-Retro Sento Bathhouse Interior
 */
const SentoBathhouseInterior: React.FC = () => {
  const { timeOfDay, steamEnabled, sentoName, artistName } = useSentoStore()

  const wallTileTex = useMemo(() => createBathTileTexture('#f5f1e9', '#d2cbc0', 26, 13), [])
  const floorTileTex = useMemo(() => createBathTileTexture('#ede6d9', '#c4bcb0', 26, 26), [])
  const tubTileTex = useMemo(() => createBathTileTexture('#f7f5f0', '#b8bec2', 16, 4), [])
  const nameplateTex = useMemo(
    () => createNameplateTexture(sentoName, artistName),
    [sentoName, artistName]
  )

  useEffect(() => {
    return () => {
      wallTileTex.dispose()
      floorTileTex.dispose()
      tubTileTex.dispose()
    }
  }, [wallTileTex, floorTileTex, tubTileTex])

  useEffect(() => {
    return () => {
      nameplateTex.dispose()
    }
  }, [nameplateTex])

  // Lighting parameters per Time of Day
  const lightCfg =
    timeOfDay === 'day'
      ? {
          bg: '#d7eaf5',
          fog: '#ddeaf0',
          ambient: '#eef6ff',
          ambientInt: 0.85,
          sunColor: '#fff9ec',
          sunInt: 1.45,
          sunPos: [-6, 7.5, 1.5] as [number, number, number],
          windowGlow: '#e8f6ff',
          windowEmissive: 1.5,
          lampGlow: 0.7,
          lampPointInt: 0.35,
        }
      : timeOfDay === 'sunset'
      ? {
          bg: '#52363e',
          fog: '#68443d',
          ambient: '#ffd2b3',
          ambientInt: 0.62,
          sunColor: '#ff8a47',
          sunInt: 1.75,
          sunPos: [-7, 4.4, 2.0] as [number, number, number],
          windowGlow: '#ff9d5c',
          windowEmissive: 1.9,
          lampGlow: 1.8,
          lampPointInt: 1.1,
        }
      : {
          bg: '#131b29',
          fog: '#192233',
          ambient: '#7e93b8',
          ambientInt: 0.38,
          sunColor: '#6d8cc2',
          sunInt: 0.45,
          sunPos: [-5, 6, 1] as [number, number, number],
          windowGlow: '#1f3354',
          windowEmissive: 0.55,
          lampGlow: 2.8,
          lampPointInt: 2.1,
        }

  return (
    <>
      <color attach="background" args={[lightCfg.bg]} />
      <fog attach="fog" args={[lightCfg.fog, 10, 22]} />

      {/* Main lighting */}
      <ambientLight color={lightCfg.ambient} intensity={lightCfg.ambientInt} />
      <directionalLight
        color={lightCfg.sunColor}
        intensity={lightCfg.sunInt}
        position={lightCfg.sunPos}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      {/* Warm overhead & side sento lamps */}
      <pointLight
        color="#ffcf88"
        intensity={lightCfg.lampPointInt * 2.2}
        distance={13}
        position={[0, 4.8, -2.5]}
      />
      <pointLight
        color="#ffc97a"
        intensity={lightCfg.lampPointInt * 1.6}
        distance={9}
        position={[-4.2, 2.2, 0.2]}
      />
      <pointLight
        color="#ffc97a"
        intensity={lightCfg.lampPointInt * 1.6}
        distance={9}
        position={[4.2, 2.2, 0.2]}
      />

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.5]} receiveShadow>
        <planeGeometry args={[11.2, 11.2]} />
        <meshStandardMaterial map={floorTileTex} roughness={0.35} />
      </mesh>

      {/* Back Wall */}
      <mesh position={[0, 3.0, -5.0]} receiveShadow>
        <planeGeometry args={[11.2, 6.2]} />
        <meshStandardMaterial map={wallTileTex} roughness={0.28} />
      </mesh>

      {/* Left Wall */}
      <mesh position={[-5.6, 3.0, 0.5]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[11.2, 6.2]} />
        <meshStandardMaterial map={wallTileTex} roughness={0.28} />
      </mesh>

      {/* Right Wall */}
      <mesh position={[5.6, 3.0, 0.5]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[11.2, 6.2]} />
        <meshStandardMaterial map={wallTileTex} roughness={0.28} />
      </mesh>

      {/* High Pitched Sento Ceiling */}
      <mesh position={[-2.8, 5.75, 0.5]} rotation={[Math.PI / 2, 0.16, 0]}>
        <planeGeometry args={[6.0, 11.4]} />
        <meshStandardMaterial color="#e5ded0" roughness={0.7} />
      </mesh>
      <mesh position={[2.8, 5.75, 0.5]} rotation={[Math.PI / 2, -0.16, 0]}>
        <planeGeometry args={[6.0, 11.4]} />
        <meshStandardMaterial color="#e5ded0" roughness={0.7} />
      </mesh>

      {/* High Windows on Left Wall (高窓) */}
      <group position={[-5.54, 4.15, -0.5]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <planeGeometry args={[6.8, 1.75]} />
          <meshStandardMaterial
            color={lightCfg.windowGlow}
            emissive={lightCfg.windowGlow}
            emissiveIntensity={lightCfg.windowEmissive}
            roughness={0.2}
          />
        </mesh>
        {/* Window sash mullions */}
        {[-3.4, -1.7, 0, 1.7, 3.4].map((x) => (
          <mesh key={x} position={[x, 0, 0.02]}>
            <boxGeometry args={[0.07, 1.82, 0.06]} />
            <meshStandardMaterial color="#6e767d" roughness={0.4} metalness={0.4} />
          </mesh>
        ))}
        {[-0.88, 0.1, 0.88].map((y) => (
          <mesh key={y} position={[0, y, 0.02]}>
            <boxGeometry args={[6.88, 0.07, 0.06]} />
            <meshStandardMaterial color="#6e767d" roughness={0.4} metalness={0.4} />
          </mesh>
        ))}
      </group>

      {/* Hero Mosaic Tile Mural */}
      <MosaicMuralWall />

      {/* Retro Nameplate Plaque ("〇〇湯 / 絵師：〇〇") mounted centered above the mural */}
      <group position={[0, 5.42, -4.88]}>
        <mesh position={[0, 0, -0.03]}>
          <boxGeometry args={[1.72, 0.5, 0.04]} />
          <meshStandardMaterial color="#6e4420" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.01]}>
          <planeGeometry args={[1.64, 0.44]} />
          <meshStandardMaterial map={nameplateTex} roughness={0.25} />
        </mesh>
      </group>

      {/* Main White-Tiled Bath Tub (湯船) */}
      <group>
        {/* Inner blue-tiled tub basin floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, -2.95]}>
          <planeGeometry args={[6.9, 3.5]} />
          <meshStandardMaterial color="#4f9db8" roughness={0.3} />
        </mesh>
        {/* Front curb */}
        <mesh position={[0, 0.38, -1.06]} castShadow receiveShadow>
          <boxGeometry args={[7.4, 0.76, 0.32]} />
          <meshStandardMaterial map={tubTileTex} roughness={0.22} />
        </mesh>
        {/* Left curb */}
        <mesh position={[-3.56, 0.38, -2.95]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 0.76, 4.08]} />
          <meshStandardMaterial map={tubTileTex} roughness={0.22} />
        </mesh>
        {/* Right curb */}
        <mesh position={[3.56, 0.38, -2.95]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 0.76, 4.08]} />
          <meshStandardMaterial map={tubTileTex} roughness={0.22} />
        </mesh>
        {/* Back curb */}
        <mesh position={[0, 0.38, -4.84]} receiveShadow>
          <boxGeometry args={[7.4, 0.76, 0.32]} />
          <meshStandardMaterial map={tubTileTex} roughness={0.22} />
        </mesh>

        {/* Stainless Chrome Handrail at front entry */}
        <mesh position={[0, 0.94, -1.06]}>
          <cylinderGeometry args={[0.024, 0.024, 0.42, 12]} />
          <meshStandardMaterial color="#dde4e8" metalness={0.9} roughness={0.12} />
        </mesh>
        <mesh position={[0, 0.94, -1.56]}>
          <cylinderGeometry args={[0.024, 0.024, 0.42, 12]} />
          <meshStandardMaterial color="#dde4e8" metalness={0.9} roughness={0.12} />
        </mesh>
        <mesh position={[0, 1.15, -1.31]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.54, 12]} />
          <meshStandardMaterial color="#dde4e8" metalness={0.9} roughness={0.12} />
        </mesh>

        {/* Animated Reflective Hot Water */}
        <BathWater timeOfDay={timeOfDay} />
      </group>

      {/* Low tiled washing ledges on Left & Right walls */}
      <mesh position={[-5.32, 0.28, 1.2]} receiveShadow>
        <boxGeometry args={[0.55, 0.56, 6.2]} />
        <meshStandardMaterial map={tubTileTex} roughness={0.25} />
      </mesh>
      <mesh position={[5.32, 0.28, 1.2]} receiveShadow>
        <boxGeometry args={[0.55, 0.56, 6.2]} />
        <meshStandardMaterial map={tubTileTex} roughness={0.25} />
      </mesh>

      {/* Left & Right Washing Stations (Mirrors, Globe Lamps, Faucets, Stools & Yellow Buckets) */}
      {[-0.6, 1.0, 2.6].map((z) => (
        <React.Fragment key={z}>
          <WashingStation
            position={[-5.55, 0, z]}
            rotationY={Math.PI / 2}
            lampGlow={lightCfg.lampGlow}
          />
          <WashingStation
            position={[5.55, 0, z]}
            rotationY={-Math.PI / 2}
            lampGlow={lightCfg.lampGlow}
          />
        </React.Fragment>
      ))}

      {/* Rising Steam */}
      <RisingSteam enabled={steamEnabled} timeOfDay={timeOfDay} />

      {/* Camera Controller */}
      <CameraRig />
    </>
  )
}

interface SentoScene3DProps {
  onCanvasReady: (canvas: HTMLCanvasElement) => void
}

export const SentoScene3D: React.FC<SentoScene3DProps> = ({ onCanvasReady }) => {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: CAMERA_PRESETS.bathing.pos, fov: 54, near: 0.1, far: 45 }}
      gl={{ preserveDrawingBuffer: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      onCreated={({ gl }) => {
        onCanvasReady(gl.domElement)
      }}
      className="w-full h-full block"
    >
      <SentoBathhouseInterior />
    </Canvas>
  )
}
