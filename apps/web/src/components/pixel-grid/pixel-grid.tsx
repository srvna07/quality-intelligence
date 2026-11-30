import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import { useTheme } from '@mui/material/styles';
import {
  CELL_IDS,
  HOVER_TILE_LIFETIME_MS,
  INITIAL_TILES,
  PATTERN_KEYS,
  PATTERN_PIXELS,
  PATTERN_SIZE,
  SHUFFLE_INTERVAL_MS,
  TILE_FADE_MS,
  TILE_TONES,
} from './pixel-patterns';
import type { PixelTileState } from './pixel-patterns';
import { pixelCellSx, pixelGridSx, pixelTileSx } from './pixel-grid-styles';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

type TileMap = Map<number, PixelTileState>;

const nextPattern = (tile: PixelTileState): PixelTileState => ({
  ...tile,
  pattern: PATTERN_KEYS[(PATTERN_KEYS.indexOf(tile.pattern) + 1) % PATTERN_KEYS.length],
});

const updateTiles = (current: TileMap, cell: number, tile: PixelTileState | null): TileMap => {
  const next = new Map(current);
  if (tile) next.set(cell, tile);
  else next.delete(cell);
  return next;
};

function PixelTile({ tile }: { tile: PixelTileState }) {
  const theme = useTheme();
  const tone = theme.palette.pastel[tile.tone];

  return (
    <Box sx={pixelTileSx(Boolean(tile.fading))}>
      <svg viewBox={`0 0 ${PATTERN_SIZE} ${PATTERN_SIZE}`} shapeRendering="crispEdges">
        <rect width={PATTERN_SIZE} height={PATTERN_SIZE} fill={tone.dark} />
        {PATTERN_PIXELS[tile.pattern].map(({ x, y, accent }) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width={1}
            height={1}
            fill={accent ? theme.palette.secondary.light : tone.main}
          />
        ))}
      </svg>
    </Box>
  );
}

export function PixelGrid() {
  const [tiles, setTiles] = useState<TileMap>(() => new Map(INITIAL_TILES));
  const placed = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return;
    const shuffle = setInterval(() => {
      setTiles((current) => {
        const cells = [...current.keys()].filter((cell) => !current.get(cell)?.transient);
        if (cells.length === 0) return current;
        const cell = cells[Math.floor(Math.random() * cells.length)];
        return updateTiles(current, cell, nextPattern(current.get(cell)!));
      });
    }, SHUFFLE_INTERVAL_MS);
    return () => {
      clearInterval(shuffle);
      pending.forEach(clearTimeout);
    };
  }, []);

  const clearTimer = (cell: number) => {
    clearTimeout(timers.current.get(cell));
    timers.current.delete(cell);
  };

  const handleEnter = (cell: number) => {
    clearTimer(cell);
    setTiles((current) => {
      const tile = current.get(cell);
      if (tile && !tile.fading) return updateTiles(current, cell, nextPattern(tile));
      placed.current += 1;
      return updateTiles(current, cell, {
        pattern: PATTERN_KEYS[placed.current % PATTERN_KEYS.length],
        tone: TILE_TONES[placed.current % TILE_TONES.length],
        transient: true,
      });
    });
  };

  const handleLeave = (cell: number) => {
    if (!tiles.get(cell)?.transient) return;
    clearTimer(cell);
    timers.current.set(
      cell,
      setTimeout(() => {
        setTiles((current) => {
          const tile = current.get(cell);
          return tile ? updateTiles(current, cell, { ...tile, fading: true }) : current;
        });
        timers.current.set(
          cell,
          setTimeout(() => {
            timers.current.delete(cell);
            setTiles((current) => updateTiles(current, cell, null));
          }, TILE_FADE_MS),
        );
      }, HOVER_TILE_LIFETIME_MS),
    );
  };

  return (
    <Box sx={pixelGridSx} aria-hidden>
      {CELL_IDS.map((cell) => {
        const tile = tiles.get(cell);
        return (
          <Box
            key={cell}
            sx={pixelCellSx(Boolean(tile))}
            onMouseEnter={() => handleEnter(cell)}
            onMouseLeave={() => handleLeave(cell)}
          >
            {tile && <PixelTile key={`${tile.pattern}-${tile.tone}`} tile={tile} />}
          </Box>
        );
      })}
    </Box>
  );
}
