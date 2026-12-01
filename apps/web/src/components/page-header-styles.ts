import type { SxProps, Theme } from '@mui/material/styles';
import { fontWeights } from '@quality-intelligence/shared';

export const pageHeaderSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: 2,
  mb: 4,
};

export const pageTitleSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
  mb: 1,
};

export const pageHeaderActionsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 1.5,
};
