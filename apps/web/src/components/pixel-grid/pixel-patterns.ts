import type { PastelKey } from '@quality-intelligence/shared/tokens';

export const PATTERN_SIZE = 6;
export const GRID_COLUMNS = 26;
export const GRID_ROWS = 15;
export const SHUFFLE_INTERVAL_MS = 2400;
export const HOVER_TILE_LIFETIME_MS = 1600;
export const TILE_FADE_MS = 450;

const PIXEL_ON = '1';
const PIXEL_ACCENT = '2';

const PATTERN_ROWS = {
  stairs: ['100000', '110000', '011000', '001100', '000110', '000011'],
  bars: ['000222', '111000', '000111', '222000', '000111', '111000'],
  zigzag: ['000000', '010010', '101101', '000000', '000020', '000000'],
  dots: ['100100', '001001', '010010', '100100', '001001', '000000'],
  checker: ['010000', '101000', '010100', '001010', '000101', '000010'],
} as const;

export type PatternKey = keyof typeof PATTERN_ROWS;
export const PATTERN_KEYS = Object.keys(PATTERN_ROWS) as PatternKey[];

export interface PatternPixel {
  x: number;
  y: number;
  accent: boolean;
}

export const PATTERN_PIXELS = Object.fromEntries(
  PATTERN_KEYS.map((key) => [
    key,
    PATTERN_ROWS[key].flatMap((row, y) =>
      [...row].flatMap((value, x) =>
        value === PIXEL_ON || value === PIXEL_ACCENT
          ? [{ x, y, accent: value === PIXEL_ACCENT }]
          : [],
      ),
    ),
  ]),
) as Record<PatternKey, PatternPixel[]>;

export const TILE_TONES: readonly PastelKey[] = ['lavender', 'lavender', 'sky', 'rose', 'mint'];

export interface PixelTileState {
  pattern: PatternKey;
  tone: PastelKey;
  transient?: boolean;
  fading?: boolean;
}

const cellAt = (row: number, column: number) => row * GRID_COLUMNS + column;

export const CELL_IDS = Array.from({ length: GRID_COLUMNS * GRID_ROWS }, (_, cell) => cell);

export const INITIAL_TILES: ReadonlyArray<[number, PixelTileState]> = [
  [cellAt(0, 17), { pattern: 'bars', tone: 'lavender' }],
  [cellAt(0, 18), { pattern: 'checker', tone: 'lavender' }],
  [cellAt(1, 15), { pattern: 'checker', tone: 'lavender' }],
  [cellAt(1, 16), { pattern: 'bars', tone: 'lavender' }],
  [cellAt(1, 17), { pattern: 'zigzag', tone: 'sky' }],
  [cellAt(1, 18), { pattern: 'bars', tone: 'lavender' }],
  [cellAt(2, 14), { pattern: 'zigzag', tone: 'lavender' }],
  [cellAt(2, 15), { pattern: 'zigzag', tone: 'lavender' }],
  [cellAt(2, 18), { pattern: 'stairs', tone: 'rose' }],
  [cellAt(3, 15), { pattern: 'bars', tone: 'mint' }],
  [cellAt(3, 17), { pattern: 'dots', tone: 'lavender' }],
  [cellAt(4, 16), { pattern: 'bars', tone: 'lavender' }],
  [cellAt(5, 15), { pattern: 'checker', tone: 'rose' }],
  [cellAt(6, 19), { pattern: 'dots', tone: 'sky' }],
  [cellAt(3, 2), { pattern: 'stairs', tone: 'lavender' }],
  [cellAt(4, 3), { pattern: 'zigzag', tone: 'mint' }],
  [cellAt(5, 2), { pattern: 'bars', tone: 'lavender' }],
  [cellAt(6, 4), { pattern: 'dots', tone: 'rose' }],
];
