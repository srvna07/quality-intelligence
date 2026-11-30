import { alpha } from '@mui/material/styles';
import type { SxProps, Theme } from '@mui/material/styles';
import { fontWeights, radii } from '@quality-intelligence/shared';

const LOGIN_CARD_MAX_WIDTH = 440;
const LOGIN_LOGO_WIDTH = 200;
const CARD_GLASS_OPACITY = 0.82;
const CARD_GLASS_BLUR_PX = 18;

export const loginPageSx: SxProps<Theme> = {
  position: 'relative',
  overflow: 'hidden',
  minHeight: '100vh',
  bgcolor: 'pastel.lavender.main',
  backgroundImage: (theme) =>
    `linear-gradient(135deg, ${theme.palette.pastel.lavender.main} 0%, ${theme.palette.pastel.sky.main} 50%, ${theme.palette.pastel.rose.main} 100%)`,
};

export const loginBackdropSx: SxProps<Theme> = {
  position: 'absolute',
  inset: 0,
  overflow: 'hidden',
};

export const loginFormPanelSx: SxProps<Theme> = {
  position: 'relative',
  zIndex: 1,
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  px: 2.5,
  py: 5,
  pointerEvents: 'none',
  '& > *': {
    pointerEvents: 'auto',
  },
};

export const loginCardSx: SxProps<Theme> = {
  position: 'relative',
  zIndex: 1,
  overflow: 'hidden',
  width: '100%',
  maxWidth: LOGIN_CARD_MAX_WIDTH,
  px: { xs: 3.5, sm: 6 },
  pt: { xs: 5, sm: 6 },
  pb: { xs: 4, sm: 6 },
  borderRadius: `${radii.xl}px`,
  bgcolor: (theme) => alpha(theme.palette.background.paper, CARD_GLASS_OPACITY),
  backdropFilter: `blur(${CARD_GLASS_BLUR_PX}px)`,
  border: 1,
  borderColor: 'divider',
  transition: 'transform 0.3s ease, box-shadow 0.3s ease',
  '&:hover': {
    transform: 'translateY(-2px)',
  },
};

export const loginLogoSx: SxProps<Theme> = {
  display: 'block',
  width: LOGIN_LOGO_WIDTH,
  maxWidth: '100%',
  height: 'auto',
  mx: 'auto',
  mb: 3,
};

export const loginTitleSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
  textAlign: 'center',
  color: 'text.primary',
};

export const loginSubtitleSx: SxProps<Theme> = {
  textAlign: 'center',
  color: 'text.secondary',
  mt: 0.75,
  mb: 4,
};

export const loginAlertSx: SxProps<Theme> = { mb: 3 };

export const loginFormSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
};
