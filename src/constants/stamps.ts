import type { StampDef } from '../types/sento'

/**
 * Helper: parse ASCII grid into palette indices.
 * '.' = transparent (-1)
 */
function parseStamp(
  id: string,
  name: string,
  emoji: string,
  rows: string[],
  legend: Record<string, number>
): StampDef {
  const height = rows.length
  const width = rows[0].length
  const pixels: number[] = []
  for (const row of rows) {
    for (const ch of row) {
      pixels.push(ch === '.' ? -1 : (legend[ch] ?? -1))
    }
  }
  return { id, name, emoji, width, height, pixels }
}

export const SENTO_STAMPS: StampDef[] = [
  parseStamp(
    'pine',
    '松の木',
    '🌲',
    [
      '....ggg....',
      '..ggGGGgg..',
      '.gGGGGGGGg.',
      '...ggGgg...',
      '.ggGGGGGgg.',
      'gGGGGGGGGGg',
      '..ggGGGgg..',
      '....bB.....',
      '....bB.....',
      '...bbBb....',
    ],
    { g: 16, G: 18, b: 29, B: 30 }
  ),
  parseStamp(
    'cloud',
    'たなびく雲',
    '☁️',
    [
      '....wwww......',
      '..wwwwwwww....',
      '.wwwwwwwwwww..',
      'wwwwwwwwwwwww.',
      '.ssssssssssss.',
    ],
    { w: 0, s: 6 }
  ),
  parseStamp(
    'sun',
    '朝日・太陽',
    '☀️',
    [
      '..rrr..',
      '.rRRRr.',
      'rRYYYRr',
      'rRYYYRr',
      'rRYYYRr',
      '.rRRRr.',
      '..rrr..',
    ],
    { r: 25, R: 22, Y: 26 }
  ),
  parseStamp(
    'seagull',
    'かもめ',
    '🕊️',
    [
      '.ww...ww.',
      'w..w.w..w',
      '....w....',
    ],
    { w: 0 }
  ),
  parseStamp(
    'koi',
    '錦鯉',
    '🎏',
    [
      '..ww........',
      '.w..wwrrw...',
      'w..wwwrrwwk.',
      '.w..wwrrw...',
      '..ww........',
    ],
    { w: 0, r: 22, k: 5 }
  ),
  parseStamp(
    'boat',
    '帆掛け舟',
    '⛵',
    [
      '....w....',
      '....ww...',
      '...www...',
      '...wwww..',
      '....b....',
      '.bbbbbbb.',
      '..bbbbb..',
    ],
    { w: 0, b: 30 }
  ),
  parseStamp(
    'sakura',
    '桜の花',
    '🌸',
    [
      '..p.p..',
      '.ppppp.',
      'pppyppp',
      '.ppppp.',
      '..p.p..',
    ],
    { p: 20, y: 27 }
  ),
  parseStamp(
    'onsen',
    'ゆマーク',
    '♨️',
    [
      '..r.r.r..',
      '.r..r..r.',
      '..r.r.r..',
      '.........',
      '.r.....r.',
      'r..rrr..r',
      '.rrrrrrr.',
    ],
    { r: 22 }
  ),
]
