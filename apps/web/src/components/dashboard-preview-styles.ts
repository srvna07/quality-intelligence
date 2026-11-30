import type { SxProps, Theme } from '@mui/material/styles';
import { PASTEL_KEYS } from '@quality-intelligence/shared/tokens';
import { radii } from '@quality-intelligence/shared';

const CHART_HEIGHT = 180;
const STAT_VALUE_HEIGHT = 28;
const STAT_LABEL_HEIGHT = 10;
const STAT_LABEL_WIDTH = '60%';
const STAT_VALUE_WIDTH = '45%';

export const DASHBOARD_PREVIEW_STATS = ['passed', 'failed', 'scenarios', 'scripts'] as const;
export const DASHBOARD_PREVIEW_BAR_HEIGHTS = [42, 66, 51, 80, 58, 92, 71, 63, 86, 47, 76, 95];

const toneAt = (index: number) => PASTEL_KEYS[index % PASTEL_KEYS.length];

export const previewRootSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
};

export const previewStatsSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
  gap: 2,
};

export const previewStatSx = (index: number): SxProps<Theme> => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
  p: 2.5,
  borderRadius: `${radii.lg}px`,
  bgcolor: `pastel.${toneAt(index)}.main`,
});

export const previewStatLabelSx = (index: number): SxProps<Theme> => ({
  height: STAT_LABEL_HEIGHT,
  width: STAT_LABEL_WIDTH,
  borderRadius: `${radii.sm}px`,
  bgcolor: `pastel.${toneAt(index)}.light`,
});

export const previewStatValueSx = (index: number): SxProps<Theme> => ({
  height: STAT_VALUE_HEIGHT,
  width: STAT_VALUE_WIDTH,
  borderRadius: `${radii.sm}px`,
  bgcolor: `pastel.${toneAt(index)}.dark`,
});

export const previewChartSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-end',
  gap: 1.5,
  height: CHART_HEIGHT,
  p: 2.5,
  borderRadius: `${radii.lg}px`,
  bgcolor: 'background.paper',
};

export const previewBarSx = (height: number, index: number): SxProps<Theme> => ({
  flex: 1,
  height: `${height}%`,
  borderRadius: `${radii.sm}px ${radii.sm}px 0 0`,
  bgcolor: `pastel.${toneAt(index)}.dark`,
});
