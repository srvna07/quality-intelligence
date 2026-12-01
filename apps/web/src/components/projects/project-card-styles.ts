import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { fontWeights, radii } from '@quality-intelligence/shared';

const CARD_HOVER_LIFT_PX = 4;
const CARD_HOVER_ELEVATION = 8;
const BADGE_SIZE = 44;
const ENVIRONMENT_ACTIONS_GUTTER = 11;
const BOUNCE_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export const projectCardSx = (accent: PastelKey): SxProps<Theme> => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  p: 3,
  borderRadius: `${radii.xl}px`,
  border: 1,
  borderColor: `pastel.${accent}.main`,
  backgroundImage: (theme) =>
    `linear-gradient(160deg, ${theme.palette.pastel[accent].light}, ${theme.palette.background.paper} 55%)`,
  transition: `transform 0.3s ${BOUNCE_EASING}, box-shadow 0.3s ease`,
  '&:hover': {
    transform: `translateY(-${CARD_HOVER_LIFT_PX}px)`,
    boxShadow: (theme) => theme.shadows[CARD_HOVER_ELEVATION],
  },
});

export const projectCardHeaderSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1.75,
};

export const projectBadgeSx = (accent: PastelKey): SxProps<Theme> => ({
  display: 'grid',
  placeItems: 'center',
  flexShrink: 0,
  width: BADGE_SIZE,
  height: BADGE_SIZE,
  borderRadius: `${radii.md}px`,
  bgcolor: `pastel.${accent}.dark`,
  color: 'common.white',
  fontWeight: fontWeights.extraBold,
});

export const projectTitleBlockSx: SxProps<Theme> = {
  flexGrow: 1,
  minWidth: 0,
};

export const projectNameSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
};

export const projectDescriptionSx: SxProps<Theme> = {
  color: 'text.secondary',
};

export const environmentListSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 0.75,
  p: 0,
};

export const environmentItemSx = (accent: PastelKey): SxProps<Theme> => ({
  borderRadius: `${radii.md}px`,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
  pr: ENVIRONMENT_ACTIONS_GUTTER,
  transition: `transform 0.25s ${BOUNCE_EASING}, background-color 0.2s ease`,
  '&:hover': {
    bgcolor: `pastel.${accent}.light`,
    transform: 'translateX(3px)',
  },
  '&.Mui-selected, &.Mui-selected:hover': {
    bgcolor: `pastel.${accent}.main`,
    borderColor: `pastel.${accent}.dark`,
  },
});

export const environmentNameSx: SxProps<Theme> = {
  fontWeight: fontWeights.semiBold,
};

export const environmentUrlSx: SxProps<Theme> = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

export const environmentMetaSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
};

export const projectCardFooterSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'flex-start',
};

export const environmentActionsSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.25,
};
