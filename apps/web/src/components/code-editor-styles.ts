import type { SxProps, Theme } from '@mui/material/styles';
import { fontSizes, radii } from '@quality-intelligence/shared';

export const codeEditorSx: SxProps<Theme> = {
  borderRadius: `${radii.md}px`,
  border: 1,
  borderColor: 'divider',
  overflow: 'hidden',
  bgcolor: 'background.paper',
  fontSize: fontSizes.md,
  '& .cm-editor.cm-focused': {
    outline: 'none',
  },
  '&:focus-within': {
    borderColor: 'primary.main',
  },
};
