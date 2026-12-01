import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import {
  NAV_LABELS,
  testRunDetailRoute,
  testScriptDetailRoute,
  type PastelKey,
} from '@quality-intelligence/shared/tokens';
import { PipelineStepper } from '../components/dashboard/pipeline-stepper';
import { RunTrendChart } from '../components/dashboard/run-trend-chart';
import {
  kpiGridSx,
  kpiTileSx,
  kpiValueSx,
  listRowSx,
  panelGridSx,
  panelSx,
  sectionTitleSx,
} from '../components/dashboard/dashboard-styles';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { RunStatusChip } from '../components/runs/run-status-chip';
import { messages } from '../config/messages';
import { dashboardQueryKey, getDashboardSummary } from '../lib/dashboard-api';
import { formatDateTime } from '../lib/format-date';
import { useAppSelector, useAuthUser } from '../store';

const SKELETON_HEIGHT = 420;
const NO_VALUE = '—';

const asPercent = (value: number | null) => (value === null ? NO_VALUE : `${value}%`);

export default function DashboardPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const { displayName } = useAuthUser();
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: dashboardQueryKey(projectId),
    queryFn: getDashboardSummary,
  });

  const kpis: { label: string; value: string; accent: PastelKey }[] = data
    ? [
        {
          label: messages.dashboard.kpiRequirements,
          value: String(data.counts.requirements),
          accent: 'sky',
        },
        {
          label: messages.dashboard.kpiCoverage,
          value: asPercent(data.coveragePercent),
          accent: 'lavender',
        },
        {
          label: messages.dashboard.kpiPassRate,
          value: asPercent(data.passRatePercent),
          accent: 'mint',
        },
        { label: messages.dashboard.kpiFlaky, value: String(data.flakyScripts), accent: 'peach' },
      ]
    : [];

  return (
    <>
      <PageHeader title={NAV_LABELS.dashboard} subtitle={messages.dashboard.welcome(displayName)} />
      {isError && (
        <LoadErrorAlert
          message={messages.dashboard.loadError}
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}
      {isPending && <Skeleton variant="rounded" height={SKELETON_HEIGHT} />}
      {data && (
        <>
          <Box sx={kpiGridSx}>
            {kpis.map((kpi) => (
              <Box key={kpi.label} sx={kpiTileSx(kpi.accent)}>
                <Typography variant="body2">{kpi.label}</Typography>
                <Typography component="span" sx={kpiValueSx}>
                  {kpi.value}
                </Typography>
              </Box>
            ))}
          </Box>
          <PipelineStepper counts={data.counts} />
          <Box sx={panelGridSx}>
            <Box sx={panelSx}>
              <Typography variant="subtitle1" component="h2">
                {messages.dashboard.trendTitle}
              </Typography>
              <RunTrendChart points={data.trend} />
              <Typography variant="subtitle1" component="h2" sx={sectionTitleSx}>
                {messages.dashboard.recentRuns}
              </Typography>
              {data.recentRuns.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  {messages.dashboard.noRuns}
                </Typography>
              )}
              {data.recentRuns.map((run) => (
                <Box key={run.id} sx={listRowSx}>
                  <Link component={RouterLink} to={testRunDetailRoute(run.id)} underline="hover">
                    {run.testCaseTitle}
                  </Link>
                  <Box>
                    <RunStatusChip status={run.status} />{' '}
                    <Typography variant="caption" color="text.secondary">
                      {formatDateTime(run.createdAt)}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>
            <Box sx={panelSx}>
              <Typography variant="subtitle1" component="h2">
                {messages.dashboard.failingTitle}
              </Typography>
              {data.failing.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  {messages.dashboard.noFailing}
                </Typography>
              )}
              {data.failing.map((item) => (
                <Box key={item.scriptId} sx={listRowSx}>
                  <Link
                    component={RouterLink}
                    to={testScriptDetailRoute(item.scriptId)}
                    underline="hover"
                  >
                    {item.testCaseTitle}
                  </Link>
                  <Link
                    component={RouterLink}
                    to={testRunDetailRoute(item.runId)}
                    variant="caption"
                  >
                    {messages.dashboard.lastFailure(formatDateTime(item.failedAt))}
                  </Link>
                </Box>
              ))}
            </Box>
          </Box>
        </>
      )}
    </>
  );
}
