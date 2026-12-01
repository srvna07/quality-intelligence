import { alpha, keyframes } from '@mui/material/styles';
import type { SxProps, Theme } from '@mui/material/styles';
import {
  LOADER_BAR_DURATION_MS,
  LOADER_BREATH_SCALE,
  LOADER_BAR_HEIGHT_PX,
  LOADER_BAR_WIDTH_PX,
  LOADER_FADE_DELAY_MS,
  LOADER_FADE_DURATION_MS,
  LOADER_GLOW_OPACITY,
  LOADER_GLOW_INNER_PX,
  LOADER_GLOW_OUTER_PX,
  LOADER_INLINE_LOGO_HEIGHT_PX,
  LOADER_LOGO_HEIGHT_PX,
  LOADER_PULSE_DURATION_MS,
  LOADER_SHEEN_OPACITY,
  LOADER_SWEEP_DURATION_MS,
} from '@quality-intelligence/shared/tokens';

export type QiLoaderVariant = 'fullscreen' | 'inline';

const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)';
const SHEEN_ANGLE_DEG = 115;
const SHEEN_SIZE_PERCENT = 250;
const INLINE_PADDING = 6;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const fadeOut = keyframes`
  from { opacity: 1; }
  to { opacity: 0; }
`;

const sweep = keyframes`
  from { background-position: 150% 0; }
  to { background-position: -50% 0; }
`;

const barSlide = keyframes`
  from { transform: translateX(-100%); }
  to { transform: translateX(${LOADER_BAR_WIDTH_PX}px); }
`;

const breathe = keyframes`
  0%, 100% { transform: scale(1); }
  50% { transform: scale(${LOADER_BREATH_SCALE}); }
`;

const softPulse = keyframes`
  0%, 100% { opacity: 0.55; }
  50% { opacity: 1; }
`;

const logoHeight = (variant: QiLoaderVariant) =>
  variant === 'fullscreen' ? LOADER_LOGO_HEIGHT_PX : LOADER_INLINE_LOGO_HEIGHT_PX;

export const qiLoaderSx = (variant: QiLoaderVariant, leaving: boolean): SxProps<Theme> => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 3,
  opacity: 0,
  animation: leaving
    ? `${fadeOut} ${LOADER_FADE_DURATION_MS}ms ease-in forwards`
    : `${fadeIn} ${LOADER_FADE_DURATION_MS}ms ease-out ${LOADER_FADE_DELAY_MS}ms forwards`,
  pointerEvents: leaving ? 'none' : 'auto',
  ...(variant === 'fullscreen'
    ? {
        position: 'fixed',
        inset: 0,
        zIndex: (theme) => theme.zIndex.modal,
        bgcolor: 'background.default',
      }
    : { py: INLINE_PADDING }),
});

export const logoStageSx: SxProps<Theme> = {
  position: 'relative',
  display: 'inline-flex',
  isolation: 'isolate',
  animation: `${breathe} ${LOADER_PULSE_DURATION_MS}ms ease-in-out infinite`,
  [REDUCED_MOTION]: {
    animation: 'none',
  },
};

const logoGlow = (theme: Theme, strength: number) =>
  `drop-shadow(0 0 ${LOADER_GLOW_INNER_PX * strength}px ${alpha(
    theme.palette.brand.teal,
    LOADER_GLOW_OPACITY,
  )}) drop-shadow(0 0 ${LOADER_GLOW_OUTER_PX * strength}px ${alpha(
    theme.palette.brand.indigo,
    LOADER_GLOW_OPACITY,
  )})`;

export const logoSx =
  (variant: QiLoaderVariant): SxProps<Theme> =>
  (theme) => ({
    display: 'block',
    height: logoHeight(variant),
    width: 'auto',
    animation: `${keyframes`
    0%, 100% { filter: ${logoGlow(theme, 0.4)}; }
    50% { filter: ${logoGlow(theme, 1)}; }
  `} ${LOADER_PULSE_DURATION_MS}ms ease-in-out infinite`,
    [REDUCED_MOTION]: {
      filter: logoGlow(theme, 0.6),
      animation: `${softPulse} ${LOADER_PULSE_DURATION_MS}ms ease-in-out infinite`,
    },
  });

export const sheenSx = (logoUrl: string): SxProps<Theme> => ({
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
  backgroundImage: (theme) =>
    `linear-gradient(${SHEEN_ANGLE_DEG}deg, transparent 40%, ${alpha(
      theme.palette.common.white,
      LOADER_SHEEN_OPACITY,
    )} 50%, transparent 60%)`,
  backgroundSize: `${SHEEN_SIZE_PERCENT}% 100%`,
  backgroundRepeat: 'no-repeat',
  maskImage: `url(${logoUrl})`,
  maskSize: 'contain',
  maskRepeat: 'no-repeat',
  maskPosition: 'center',
  WebkitMaskImage: `url(${logoUrl})`,
  WebkitMaskSize: 'contain',
  WebkitMaskRepeat: 'no-repeat',
  WebkitMaskPosition: 'center',
  animation: `${sweep} ${LOADER_SWEEP_DURATION_MS}ms ease-in-out infinite`,
  [REDUCED_MOTION]: {
    display: 'none',
  },
});

export const barTrackSx: SxProps<Theme> = {
  position: 'relative',
  width: LOADER_BAR_WIDTH_PX,
  height: LOADER_BAR_HEIGHT_PX,
  borderRadius: LOADER_BAR_HEIGHT_PX,
  overflow: 'hidden',
  bgcolor: (theme) => alpha(theme.palette.brand.indigo, LOADER_GLOW_OPACITY / 2),
};

export const barSx: SxProps<Theme> = {
  position: 'absolute',
  inset: 0,
  width: '50%',
  borderRadius: 'inherit',
  background: (theme) =>
    `linear-gradient(90deg, ${theme.palette.brand.indigo}, ${theme.palette.brand.teal})`,
  animation: `${barSlide} ${LOADER_BAR_DURATION_MS}ms ease-in-out infinite`,
  [REDUCED_MOTION]: {
    width: '100%',
    transform: 'none',
    animation: `${softPulse} ${LOADER_PULSE_DURATION_MS}ms ease-in-out infinite`,
  },
};
