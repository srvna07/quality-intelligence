import type { SxProps, Theme } from '@mui/material/styles';
import { fontSizes, fontWeights, radii } from '@quality-intelligence/shared';
import { monospaceFontFamily } from '../components/markdown-preview-styles';

const BOUNCE_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export const scriptCardSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  gap: 1.25,
  p: 2.5,
  textAlign: 'left',
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: 'pastel.rose.main',
  bgcolor: 'background.paper',
  transition: `transform 0.3s ${BOUNCE_EASING}, box-shadow 0.3s ease`,
  '&:hover': {
    transform: 'translateY(-3px)',
    boxShadow: (theme) => theme.shadows[6],
    bgcolor: 'pastel.rose.light',
  },
};

export const scriptFileNameSx: SxProps<Theme> = {
  fontFamily: monospaceFontFamily,
  fontSize: fontSizes.sm,
  color: 'pastel.rose.dark',
  fontWeight: fontWeights.semiBold,
};

export const scriptPanelSx: SxProps<Theme> = {
  p: { xs: 2, md: 3 },
  borderRadius: `${radii.xl}px`,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
};

export const scriptActionsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-start',
  gap: 2,
  mt: 2,
};

export const proposalCardSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
  p: 2.5,
  mb: 2,
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: 'pastel.mint.main',
  bgcolor: 'pastel.mint.light',
};

export const explorationRowSx = (ok: boolean): SxProps<Theme> => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 0.5,
  p: 1.5,
  borderRadius: `${radii.sm}px`,
  bgcolor: ok ? 'pastel.sky.light' : 'pastel.rose.light',
  fontFamily: monospaceFontFamily,
  fontSize: fontSizes.sm,
  overflowWrap: 'anywhere',
});
