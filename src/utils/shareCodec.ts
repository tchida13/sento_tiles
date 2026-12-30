import type { GridPresetKey, GroutColorKey, SharePayload, TileShape, TimeOfDay } from '../types/sento'
import { GRID_PRESETS } from '../constants/palette'

function uint8ToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToUint8(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

export function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

async function compressBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === 'undefined') return input
  const stream = new Blob([input as unknown as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  const buf = await new Response(stream).arrayBuffer()
  return new Uint8Array(buf)
}

async function decompressBytes(input: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') return input
  const stream = new Blob([input as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const buf = await new Response(stream).arrayBuffer()
  return new Uint8Array(buf)
}

/**
 * Encodes a Sento project into a compact URL hash string `#sento=...`
 */
export async function encodeShareUrl(payload: SharePayload): Promise<string> {
  const metaJson = JSON.stringify({
    v: payload.v,
    g: payload.g,
    s: payload.s,
    m: payload.m,
    t: payload.t,
    sn: payload.sn,
    an: payload.an,
    cc: payload.cc,
  })
  const metaBytes = new TextEncoder().encode(metaJson)
  const combined = new Uint8Array(2 + metaBytes.length + payload.d.length)
  combined[0] = (metaBytes.length >> 8) & 0xff
  combined[1] = metaBytes.length & 0xff
  combined.set(metaBytes, 2)
  combined.set(payload.d, 2 + metaBytes.length)

  const compressed = await compressBytes(combined)
  const encoded = uint8ToBase64Url(compressed)
  const baseUrl = window.location.href.split('#')[0]
  return `${baseUrl}#sento=${encoded}`
}

/**
 * Decodes `#sento=...` from URL hash if present
 */
export async function decodeShareHash(hash: string): Promise<SharePayload | null> {
  const match = hash.match(/sento=([A-Za-z0-9\-_]+)/)
  if (!match) return null
  try {
    const compressed = base64UrlToUint8(match[1])
    const combined = await decompressBytes(compressed)
    const metaLen = (combined[0] << 8) | combined[1]
    const metaBytes = combined.slice(2, 2 + metaLen)
    const meta = JSON.parse(new TextDecoder().decode(metaBytes))
    const tileBytes = combined.slice(2 + metaLen)

    const gridPreset: GridPresetKey =
      meta.g in GRID_PRESETS ? meta.g : 'standard'
    const expectedLen = GRID_PRESETS[gridPreset].width * GRID_PRESETS[gridPreset].height
    const d = new Uint8Array(expectedLen)
    d.set(tileBytes.subarray(0, expectedLen))

    return {
      v: 1,
      g: gridPreset,
      s: (meta.s === 'round' ? 'round' : 'square') as TileShape,
      m: (['white', 'gray', 'dark'].includes(meta.m) ? meta.m : 'white') as GroutColorKey,
      t: (['day', 'sunset', 'night'].includes(meta.t) ? meta.t : 'day') as TimeOfDay,
      sn: typeof meta.sn === 'string' ? meta.sn : '富士乃湯',
      an: typeof meta.an === 'string' ? meta.an : '名無しの絵師',
      cc: Array.isArray(meta.cc) ? meta.cc.slice(0, 8) : [],
      d,
    }
  } catch (err) {
    console.warn('Failed to decode sento share hash:', err)
    return null
  }
}

export function exportProjectJson(payload: SharePayload): void {
  const json = JSON.stringify(
    {
      ...payload,
      d: uint8ToBase64(payload.d),
    },
    null,
    2
  )
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${payload.sn || 'sento'}_tile_project.json`
  a.click()
  URL.revokeObjectURL(url)
}

export async function importProjectJson(file: File): Promise<SharePayload | null> {
  try {
    const text = await file.text()
    const raw = JSON.parse(text)
    const gridPreset: GridPresetKey = raw.g in GRID_PRESETS ? raw.g : 'standard'
    const expectedLen = GRID_PRESETS[gridPreset].width * GRID_PRESETS[gridPreset].height
    const bytes = base64ToUint8(raw.d)
    const d = new Uint8Array(expectedLen)
    d.set(bytes.subarray(0, expectedLen))
    return {
      v: 1,
      g: gridPreset,
      s: raw.s === 'round' ? 'round' : 'square',
      m: ['white', 'gray', 'dark'].includes(raw.m) ? raw.m : 'white',
      t: ['day', 'sunset', 'night'].includes(raw.t) ? raw.t : 'day',
      sn: typeof raw.sn === 'string' ? raw.sn : '富士乃湯',
      an: typeof raw.an === 'string' ? raw.an : '名無しの絵師',
      cc: Array.isArray(raw.cc) ? raw.cc.slice(0, 8) : [],
      d,
    }
  } catch {
    return null
  }
}
