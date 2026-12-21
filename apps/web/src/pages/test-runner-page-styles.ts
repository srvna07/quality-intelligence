import type { SxProps, Theme } from '@mui/material/styles';
import { fontSizes, radii } from '@quality-intelligence/shared';
import { monospaceFontFamily } from '../components/markdown-preview-styles';

const LIVE_ASPECT_RATIO = '16 / 10';
const LOG_HEIGHT = 320;
const SIDE_PANEL_WIDTH = 380;

export const runRowSx: SxProps<Theme> = {
  cursor: 'pointer',
  '&:focus-visible': {
    outline: 2,
    outlineColor: 'primary.main',
    outlineStyle: 'solid',
  },
};

export const runSplitSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', lg: `1fr ${SIDE_PANEL_WIDTH}px` },
  gap: 3,
  alignItems: 'start',
};

export const panelSx: SxProps<Theme> = {
  p: 2,
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
};

export const liveViewSx: SxProps<Theme> = {
  position: 'relative',
  width: '100%',
  aspectRatio: LIVE_ASPECT_RATIO,
  borderRadius: `${radii.md}px`,
  overflow: 'hidden',
  bgcolor: 'brand.ink',
  display: 'grid',
  placeItems: 'center',
  color: 'common.white',
  '& img, & video': {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    display: 'block',
  },
};

export const logViewSx: SxProps<Theme> = {
  m: 0,
  mt: 2,
  p: 1.5,
  height: LOG_HEIGHT,
  overflow: 'auto',
  borderRadius: `${radii.md}px`,
  bgcolor: 'brand.ink',
  color: 'pastel.mint.main',
  fontFamily: monospaceFontFamily,
  fontSize: fontSizes.xs,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
};

export const sideStackSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
};

export const stepItemSx = (passed: boolean): SxProps<Theme> => ({
  p: 1,
  borderRadius: `${radii.sm}px`,
  bgcolor: passed ? 'pastel.mint.light' : 'pastel.rose.light',
  '& + &': { mt: 0.5 },
});

export const stepHeaderSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 1,
  overflowWrap: 'anywhere',
};

export const stepErrorSx: SxProps<Theme> = {
  mt: 0.5,
  fontFamily: monospaceFontFamily,
  fontSize: fontSizes.xs,
  color: 'error.dark',
  overflowWrap: 'anywhere',
};

export const failureSummarySx: SxProps<Theme> = {
  fontFamily: monospaceFontFamily,
  fontSize: fontSizes.sm,
  overflowWrap: 'anywhere',
  mt: 0.5,
};

export const artifactButtonsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 1,
};

export const failureBoxSx: SxProps<Theme> = {
  m: 0,
  p: 1.5,
  maxHeight: LOG_HEIGHT,
  overflow: 'auto',
  borderRadius: `${radii.md}px`,
  bgcolor: 'pastel.rose.light',
  fontFamily: monospaceFontFamily,
  fontSize: fontSizes.xs,
  whiteSpace: 'pre-wrap',
};
