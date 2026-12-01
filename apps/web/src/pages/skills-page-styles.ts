import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { fontWeights, radii } from '@quality-intelligence/shared';

const CARD_HOVER_LIFT_PX = 3;
const CARD_HOVER_ELEVATION = 6;
const INACTIVE_OPACITY = 0.65;
const CHANGE_NOTE_MIN_WIDTH = 240;
const BOUNCE_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export const skillCardSx = (accent: PastelKey, isActive: boolean): SxProps<Theme> => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  gap: 1.25,
  p: 2.5,
  textAlign: 'left',
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: `pastel.${accent}.main`,
  bgcolor: 'background.paper',
  opacity: isActive ? 1 : INACTIVE_OPACITY,
  transition: `transform 0.3s ${BOUNCE_EASING}, box-shadow 0.3s ease`,
  '&:hover': {
    transform: `translateY(-${CARD_HOVER_LIFT_PX}px)`,
    boxShadow: (theme) => theme.shadows[CARD_HOVER_ELEVATION],
    bgcolor: `pastel.${accent}.light`,
  },
});

export const skillNameSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
};

export const skillChipsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 0.75,
};

export const skillDetailPanelSx: SxProps<Theme> = {
  p: { xs: 2.5, md: 3.5 },
  borderRadius: `${radii.xl}px`,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
};

export const skillEditorActionsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-start',
  gap: 2,
  mt: 2,
};

export const changeNoteSx: SxProps<Theme> = {
  flexGrow: 1,
  minWidth: CHANGE_NOTE_MIN_WIDTH,
};

export const versionRowSx = (isActive: boolean): SxProps<Theme> => ({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1.5,
  p: 2,
  borderRadius: `${radii.md}px`,
  border: 1,
  borderColor: isActive ? 'success.main' : 'divider',
  bgcolor: isActive ? 'pastel.mint.light' : 'background.paper',
});

export const versionListSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1.25,
};

export const tabsSx: SxProps<Theme> = {
  mb: 2.5,
};
