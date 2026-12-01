import type { SxProps, Theme } from '@mui/material/styles';
import {
  fontFamilies,
  fontSizes,
  fontWeights,
  lineHeights,
  radii,
} from '@quality-intelligence/shared';

const MONOSPACE = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

export const markdownPreviewSx: SxProps<Theme> = {
  fontFamily: fontFamilies.body,
  lineHeight: lineHeights.relaxed,
  overflowWrap: 'anywhere',
  '& h1, & h2, & h3': {
    fontWeight: fontWeights.bold,
    mt: 3,
    mb: 1,
  },
  '& h1': { fontSize: fontSizes['3xl'] },
  '& h2': { fontSize: fontSizes['2xl'] },
  '& h3': { fontSize: fontSizes.xl },
  '& code': {
    fontFamily: MONOSPACE,
    fontSize: fontSizes.sm,
    bgcolor: 'pastel.lavender.light',
    px: 0.5,
    borderRadius: `${radii.sm / 2}px`,
  },
  '& pre': {
    p: 2,
    overflowX: 'auto',
    borderRadius: `${radii.md}px`,
    bgcolor: 'pastel.lavender.light',
  },
  '& pre code': {
    bgcolor: 'transparent',
    p: 0,
  },
  '& ul, & ol': {
    pl: 3,
  },
};

export const monospaceFontFamily = MONOSPACE;
