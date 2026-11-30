import Box from '@mui/material/Box';
import {
  DASHBOARD_PREVIEW_BAR_HEIGHTS,
  DASHBOARD_PREVIEW_STATS,
  previewBarSx,
  previewChartSx,
  previewRootSx,
  previewStatLabelSx,
  previewStatSx,
  previewStatValueSx,
  previewStatsSx,
} from './dashboard-preview-styles';

export function DashboardPreview() {
  return (
    <Box sx={previewRootSx}>
      <Box sx={previewStatsSx}>
        {DASHBOARD_PREVIEW_STATS.map((stat, index) => (
          <Box key={stat} sx={previewStatSx(index)}>
            <Box sx={previewStatLabelSx(index)} />
            <Box sx={previewStatValueSx(index)} />
          </Box>
        ))}
      </Box>
      <Box sx={previewChartSx}>
        {DASHBOARD_PREVIEW_BAR_HEIGHTS.map((height, index) => (
          <Box key={height} sx={previewBarSx(height, index)} />
        ))}
      </Box>
    </Box>
  );
}
