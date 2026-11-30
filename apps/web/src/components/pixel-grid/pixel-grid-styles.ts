import { alpha, keyframes } from '@mui/material/styles';
import type { SxProps, Theme } from '@mui/material/styles';
import { GRID_COLUMNS, TILE_FADE_MS } from './pixel-patterns';

const CELL_SIZE_PX = 88;
const GRID_OFFSET_PX = -24;
const GRID_LINE_OPACITY = 0.14;
const EMPTY_HOVER_OPACITY = 0.08;
const TILE_HOVER_SCALE = 1.08;
const TILE_FADE_SCALE = 0.6;
const TILE_GLOW_OPACITY = 0.3;
const BOUNCE_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

const popIn = keyframes`
  0% { transform: scale(0.4); opacity: 0; }
  70% { transform: scale(1.08); opacity: 1; }
  100% { transform: scale(1); }
`;

export const pixelGridSx: SxProps<Theme> = {
  position: 'absolute',
  top: GRID_OFFSET_PX,
  left: GRID_OFFSET_PX,
  display: 'grid',
  gridTemplateColumns: `repeat(${GRID_COLUMNS}, ${CELL_SIZE_PX}px)`,
  gridAutoRows: `${CELL_SIZE_PX}px`,
};

export const pixelCellSx = (filled: boolean): SxProps<Theme> => ({
  position: 'relative',
  borderRight: 1,
  borderBottom: 1,
  borderColor: (theme) => alpha(theme.palette.pastel.lavender.dark, GRID_LINE_OPACITY),
  transition: 'background-color 0.2s ease',
  '&:hover': filled
    ? { zIndex: 2 }
    : { bgcolor: (theme) => alpha(theme.palette.pastel.lavender.dark, EMPTY_HOVER_OPACITY) },
});

export const pixelTileSx = (fading: boolean): SxProps<Theme> => ({
  position: 'absolute',
  inset: 0,
  opacity: fading ? 0 : 1,
  transform: fading ? `scale(${TILE_FADE_SCALE})` : 'none',
  animation: `${popIn} 0.45s ${BOUNCE_EASING}`,
  transition: `transform 0.3s ${BOUNCE_EASING}, box-shadow 0.3s ease, opacity ${TILE_FADE_MS}ms ease`,
  '& svg': {
    display: 'block',
    width: '100%',
    height: '100%',
  },
  '*:hover > &': {
    opacity: 1,
    transform: `scale(${TILE_HOVER_SCALE}) rotate(-3deg)`,
    boxShadow: (theme) =>
      `0 12px 32px ${alpha(theme.palette.pastel.lavender.dark, TILE_GLOW_OPACITY)}`,
  },
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none',
  },
});
