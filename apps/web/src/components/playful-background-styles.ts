import { keyframes } from '@mui/material/styles';
import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { radii } from '@quality-intelligence/shared';

const FLOAT_DURATION_S = 14;
const SHAPE_OPACITY = 0.85;
const SHAPE_HOVER_SCALE = 1.12;
const SHAPE_ACTIVE_SCALE = 0.9;

export interface PlayfulShape {
  id: string;
  tone: PastelKey;
  size: number;
  top: string;
  left: string;
  rotate: number;
  round?: boolean;
  delay: number;
}

export const PLAYFUL_SHAPES: readonly PlayfulShape[] = [
  { id: 'a', tone: 'lavender', size: 220, top: '-6%', left: '-4%', rotate: 12, delay: 0 },
  { id: 'b', tone: 'mint', size: 140, top: '12%', left: '78%', rotate: -10, round: true, delay: 2 },
  { id: 'c', tone: 'peach', size: 180, top: '68%', left: '4%', rotate: 18, delay: 4 },
  { id: 'd', tone: 'sky', size: 260, top: '62%', left: '72%', rotate: -14, delay: 1 },
  { id: 'e', tone: 'rose', size: 96, top: '38%', left: '12%', rotate: 24, round: true, delay: 3 },
  { id: 'f', tone: 'lemon', size: 120, top: '4%', left: '46%', rotate: -20, delay: 5 },
  { id: 'g', tone: 'mint', size: 84, top: '84%', left: '44%', rotate: 8, delay: 6 },
  {
    id: 'h',
    tone: 'lavender',
    size: 110,
    top: '30%',
    left: '90%',
    rotate: 30,
    round: true,
    delay: 2,
  },
];

const drift = keyframes`
  0% { translate: 0 0; }
  50% { translate: 14px -18px; }
  100% { translate: 0 0; }
`;

export const playfulBackgroundSx: SxProps<Theme> = {
  position: 'absolute',
  inset: 0,
  overflow: 'hidden',
  zIndex: 0,
};

export const playfulShapeSx = (shape: PlayfulShape): SxProps<Theme> => ({
  position: 'absolute',
  top: shape.top,
  left: shape.left,
  width: shape.size,
  height: shape.size,
  borderRadius: shape.round ? '50%' : `${radii.xl * 2}px`,
  bgcolor: `pastel.${shape.tone}.main`,
  opacity: SHAPE_OPACITY,
  transform: `rotate(${shape.rotate}deg)`,
  animation: `${drift} ${FLOAT_DURATION_S}s ease-in-out ${shape.delay}s infinite`,
  transition: 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.3s ease',
  cursor: 'pointer',
  '&:hover': {
    transform: `rotate(${shape.rotate + 15}deg) scale(${SHAPE_HOVER_SCALE})`,
    bgcolor: `pastel.${shape.tone}.dark`,
  },
  '&:active': {
    transform: `rotate(${shape.rotate - 10}deg) scale(${SHAPE_ACTIVE_SCALE})`,
  },
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none',
  },
});
