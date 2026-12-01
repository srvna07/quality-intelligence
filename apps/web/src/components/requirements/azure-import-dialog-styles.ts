import type { SxProps, Theme } from '@mui/material/styles';
import { fontWeights, radii } from '@quality-intelligence/shared';

export const azureSectionSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1.75,
  p: 2.5,
  mt: 1.5,
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: 'pastel.sky.main',
  bgcolor: 'pastel.sky.light',
  '& .MuiInputBase-root': {
    bgcolor: 'background.paper',
  },
};

export const azureTitleRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
};

export const azureSectionTitleSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
};

export const azureActionsSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'flex-end',
};
