import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { fontWeights, radii } from '@quality-intelligence/shared';

const CARD_HOVER_LIFT_PX = 3;
const CARD_HOVER_ELEVATION = 6;
const PREVIEW_LINES = 3;
const BOUNCE_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export const requirementCardSx = (accent: PastelKey): SxProps<Theme> => ({
  flexGrow: 1,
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
  transition: `transform 0.3s ${BOUNCE_EASING}, box-shadow 0.3s ease, background-color 0.2s ease`,
  '&:hover': {
    transform: `translateY(-${CARD_HOVER_LIFT_PX}px)`,
    boxShadow: (theme) => theme.shadows[CARD_HOVER_ELEVATION],
    bgcolor: `pastel.${accent}.light`,
  },
});

export const requirementCardWrapperSx: SxProps<Theme> = {
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
};

export const externalLinkSx: SxProps<Theme> = {
  position: 'absolute',
  top: (theme) => theme.spacing(1.5),
  right: (theme) => theme.spacing(1.5),
};

export const requirementTitleSx = (hasExternalLink: boolean): SxProps<Theme> => ({
  fontWeight: fontWeights.bold,
  pr: hasExternalLink ? 4 : 0,
});

export const requirementPreviewSx: SxProps<Theme> = {
  color: 'text.secondary',
  display: '-webkit-box',
  WebkitLineClamp: PREVIEW_LINES,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  whiteSpace: 'pre-line',
};

export const chipRowSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 0.75,
};
