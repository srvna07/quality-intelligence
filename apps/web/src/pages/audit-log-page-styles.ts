import type { SxProps, Theme } from '@mui/material/styles';
import { fontSizes } from '@quality-intelligence/shared';
import { monospaceFontFamily } from '../components/markdown-preview-styles';

export const auditCodeSx: SxProps<Theme> = {
  fontFamily: monospaceFontFamily,
  fontSize: fontSizes.xs,
  wordBreak: 'break-all',
};
