import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { fontWeights, radii } from '@quality-intelligence/shared';

const PREVIEW_BLUR_PX = 5;
const PREVIEW_OPACITY = 0.7;
const CARD_HOVER_LIFT_PX = 4;
const CARD_HOVER_ELEVATION = 8;

export const emptyStateTitleSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
  mb: 1,
};

export const emptyStateCardSx = (accent: PastelKey): SxProps<Theme> => ({
  position: 'relative',
  overflow: 'hidden',
  mt: 4,
  p: { xs: 4, md: 6 },
  borderRadius: `${radii.xl}px`,
  border: 1,
  borderColor: `pastel.${accent}.main`,
  backgroundImage: (theme) =>
    `linear-gradient(135deg, ${theme.palette.pastel[accent].light}, ${theme.palette.background.paper})`,
  textAlign: 'center',
  color: 'text.secondary',
  transition: 'transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease',
  '&:hover': {
    transform: `translateY(-${CARD_HOVER_LIFT_PX}px)`,
    boxShadow: (theme) => theme.shadows[CARD_HOVER_ELEVATION],
    borderColor: `pastel.${accent}.dark`,
  },
});

export const emptyStatePreviewSx: SxProps<Theme> = {
  filter: `blur(${PREVIEW_BLUR_PX}px)`,
  opacity: PREVIEW_OPACITY,
  pointerEvents: 'none',
  userSelect: 'none',
};

export const emptyStateOverlaySx: SxProps<Theme> = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 1.5,
  px: 3,
};

export const emptyStateBadgeSx = (accent: PastelKey): SxProps<Theme> => ({
  fontWeight: fontWeights.bold,
  bgcolor: `pastel.${accent}.dark`,
  color: 'common.white',
});

export const emptyStateOverlayMessageSx: SxProps<Theme> = {
  color: 'text.primary',
  fontWeight: fontWeights.semiBold,
};
