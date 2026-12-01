import type { SxProps, Theme } from '@mui/material/styles';
import { radii } from '@quality-intelligence/shared';

export const formDialogPaperSx: SxProps<Theme> = {
  borderRadius: `${radii.xl}px`,
};

export const formDialogFieldsSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2.5,
  pt: 1,
};
