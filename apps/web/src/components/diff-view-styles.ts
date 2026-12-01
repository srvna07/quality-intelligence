import type { SxProps, Theme } from '@mui/material/styles';
import { fontSizes, lineHeights, radii } from '@quality-intelligence/shared';
import { monospaceFontFamily } from './markdown-preview-styles';

export type DiffLineKind = 'added' | 'removed' | 'same';

const DIFF_MAX_HEIGHT = 560;

const LINE_TONES: Record<DiffLineKind, { bgcolor: string; color: string }> = {
  added: { bgcolor: 'pastel.mint.main', color: 'pastel.mint.dark' },
  removed: { bgcolor: 'pastel.rose.main', color: 'pastel.rose.dark' },
  same: { bgcolor: 'transparent', color: 'text.primary' },
};

export const diffViewSx: SxProps<Theme> = {
  m: 0,
  p: 1.5,
  maxHeight: DIFF_MAX_HEIGHT,
  overflow: 'auto',
  borderRadius: `${radii.md}px`,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
  fontFamily: monospaceFontFamily,
  fontSize: fontSizes.sm,
  lineHeight: lineHeights.normal,
};

export const diffLineSx = (kind: DiffLineKind): SxProps<Theme> => ({
  display: 'block',
  px: 1,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  ...LINE_TONES[kind],
});
