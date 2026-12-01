import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { RunTrendPoint } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { visuallyHiddenSx } from '../visually-hidden-styles';
import { chartBarSx, chartLegendSx, chartSx, legendSwatchSx } from './dashboard-styles';

const DATE_LABEL_LENGTH = 5;
const DATE_LABEL_OFFSET = 5;

export function RunTrendChart({ points }: { points: RunTrendPoint[] }) {
  const max = Math.max(1, ...points.map((point) => point.passed + point.failed));
  const hasRuns = points.some((point) => point.passed + point.failed > 0);

  if (!hasRuns) {
    return <Typography color="text.secondary">{messages.dashboard.noRuns}</Typography>;
  }

  return (
    <Box>
      <Box sx={chartSx} role="img" aria-label={messages.dashboard.trendLabel}>
        {points.map((point) => (
          <Box
            key={point.date}
            sx={chartBarSx(point.passed / max, point.failed / max)}
            title={messages.dashboard.trendPoint(point.date, point.passed, point.failed)}
          />
        ))}
      </Box>
      <Box sx={chartLegendSx}>
        <Typography variant="caption">
          <Box component="span" sx={legendSwatchSx('mint')} /> {messages.dashboard.passed}
        </Typography>
        <Typography variant="caption">
          <Box component="span" sx={legendSwatchSx('rose')} /> {messages.dashboard.failed}
        </Typography>
      </Box>
      <Box component="table" sx={visuallyHiddenSx}>
        <caption>{messages.dashboard.trendLabel}</caption>
        <thead>
          <tr>
            <th>{messages.dashboard.date}</th>
            <th>{messages.dashboard.passed}</th>
            <th>{messages.dashboard.failed}</th>
          </tr>
        </thead>
        <tbody>
          {points
            .filter((point) => point.passed + point.failed > 0)
            .map((point) => (
              <tr key={point.date}>
                <td>
                  {point.date.slice(DATE_LABEL_OFFSET, DATE_LABEL_OFFSET + DATE_LABEL_LENGTH)}
                </td>
                <td>{point.passed}</td>
                <td>{point.failed}</td>
              </tr>
            ))}
        </tbody>
      </Box>
    </Box>
  );
}
