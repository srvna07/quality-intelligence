import type { SxProps, Theme } from '@mui/material/styles';
import { fontWeights } from '@quality-intelligence/shared';

const CONTENT_MAX_WIDTH = 1200;
const CARD_MIN_WIDTH = 320;

export const selectPageSx: SxProps<Theme> = {
  position: 'relative',
  minHeight: '100vh',
  bgcolor: 'background.default',
};

export const selectContentSx: SxProps<Theme> = {
  position: 'relative',
  zIndex: 1,
  maxWidth: CONTENT_MAX_WIDTH,
  mx: 'auto',
  px: { xs: 2.5, md: 5 },
  py: 5,
};

export const selectHeaderSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: 2,
  mb: 4,
};

export const selectTitleSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
  mb: 1,
};

export const projectGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_MIN_WIDTH}px, 1fr))`,
  gap: 3,
};
