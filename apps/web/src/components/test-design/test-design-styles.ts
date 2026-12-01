import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { fontWeights, radii } from '@quality-intelligence/shared';

const PICKER_MIN_WIDTH = 280;
const PICKER_MAX_WIDTH = 520;
const STEP_NUMBER_SIZE = 26;
const BOUNCE_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export const toolbarSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 2,
  mb: 3,
  p: 2,
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
};

export const pickerSx: SxProps<Theme> = {
  flexGrow: 1,
  minWidth: PICKER_MIN_WIDTH,
  maxWidth: PICKER_MAX_WIDTH,
};

export const reviewCardSx = (accent: PastelKey): SxProps<Theme> => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
  p: 2.5,
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: `pastel.${accent}.main`,
  bgcolor: 'background.paper',
  transition: `transform 0.3s ${BOUNCE_EASING}, box-shadow 0.3s ease`,
  '&:hover': {
    transform: 'translateY(-2px)',
    boxShadow: (theme) => theme.shadows[4],
  },
});

export const cardTitleSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
};

export const chipRowSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 0.75,
};

export const reviewActionsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'flex-end',
  gap: 1,
  mt: 'auto',
};

export const reviewListSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
};

export const analysisCardSx: SxProps<Theme> = {
  mb: 3,
  p: 2.5,
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: 'pastel.lavender.main',
  bgcolor: 'pastel.lavender.light',
};

export const analysisGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
  gap: 2,
  mt: 2,
};

export const sectionLabelSx: SxProps<Theme> = {
  fontWeight: fontWeights.semiBold,
  mb: 0.5,
};

export const bulletListSx: SxProps<Theme> = {
  m: 0,
  pl: 2.5,
  color: 'text.secondary',
};

export const stepListSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
  m: 0,
  p: 0,
  listStyle: 'none',
};

export const stepRowSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: `${STEP_NUMBER_SIZE}px 1fr 1fr`,
  gap: 1.5,
  alignItems: 'start',
  p: 1.25,
  borderRadius: `${radii.sm}px`,
  bgcolor: 'pastel.peach.light',
};

export const stepNumberSx: SxProps<Theme> = {
  display: 'grid',
  placeItems: 'center',
  width: STEP_NUMBER_SIZE,
  height: STEP_NUMBER_SIZE,
  borderRadius: '50%',
  bgcolor: 'pastel.peach.dark',
  color: 'common.white',
  fontWeight: fontWeights.bold,
};

export const progressPanelSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
  mb: 3,
  p: 2.5,
  borderRadius: `${radii.lg}px`,
  bgcolor: 'pastel.sky.light',
  border: 1,
  borderColor: 'pastel.sky.main',
};

export const stepEditorRowSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr auto' },
  gap: 1,
  alignItems: 'start',
};
