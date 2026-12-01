import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { fontWeights, radii } from '@quality-intelligence/shared';

const TILE_MIN_HEIGHT = 76;
const BOUNCE_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export const pickerSectionSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
};

export const pickerTitleSx: SxProps<Theme> = {
  fontWeight: fontWeights.semiBold,
};

export const tileGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' },
  gap: 1.5,
};

export const environmentTileSx = (accent: PastelKey, selected: boolean): SxProps<Theme> => ({
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  justifyContent: 'center',
  gap: 0.25,
  minHeight: TILE_MIN_HEIGHT,
  px: 2,
  py: 1.5,
  borderRadius: `${radii.lg}px`,
  border: 2,
  borderColor: selected ? `pastel.${accent}.dark` : 'divider',
  bgcolor: selected ? `pastel.${accent}.main` : 'background.paper',
  color: selected ? `pastel.${accent}.dark` : 'text.secondary',
  textAlign: 'left',
  transition: `transform 0.3s ${BOUNCE_EASING}, background-color 0.2s ease, border-color 0.2s ease`,
  '&:hover': {
    transform: 'translateY(-2px) rotate(-1deg)',
    bgcolor: selected ? `pastel.${accent}.main` : `pastel.${accent}.light`,
  },
  '&:active': {
    transform: 'scale(0.96)',
  },
});

export const tileCheckSx: SxProps<Theme> = {
  position: 'absolute',
  top: (theme) => theme.spacing(1),
  right: (theme) => theme.spacing(1),
};

export const tileLabelSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
};

export const tileCodeSx: SxProps<Theme> = {
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  fontWeight: fontWeights.semiBold,
};

export const environmentDetailSx = (accent: PastelKey): SxProps<Theme> => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
  p: 2,
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: `pastel.${accent}.main`,
  bgcolor: `pastel.${accent}.light`,
});

export const detailHeaderSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
};

export const detailLabelSx = (accent: PastelKey): SxProps<Theme> => ({
  fontWeight: fontWeights.bold,
  color: `pastel.${accent}.dark`,
});

export const credentialsRowSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
  gap: 1.5,
};

export const urlFieldSx: SxProps<Theme> = {
  bgcolor: 'background.paper',
  borderRadius: `${radii.sm}px`,
};
