import type { SxProps, Theme } from '@mui/material/styles';
import { radii } from '@quality-intelligence/shared';

const CARD_MIN_WIDTH = 300;
const SEARCH_MAX_WIDTH = 420;
const STATUS_FILTER_MIN_WIDTH = 180;

export const cardGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_MIN_WIDTH}px, 1fr))`,
  gap: 2.5,
};

export const searchFieldSx: SxProps<Theme> = {
  width: '100%',
  maxWidth: SEARCH_MAX_WIDTH,
  mb: 3,
  '& .MuiInputBase-root': {
    bgcolor: 'background.paper',
  },
};

export const pageAlertSx: SxProps<Theme> = {
  mb: 3,
};

export const statusFilterSx: SxProps<Theme> = {
  minWidth: STATUS_FILTER_MIN_WIDTH,
};

export const tableContainerSx: SxProps<Theme> = {
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: 'divider',
};
