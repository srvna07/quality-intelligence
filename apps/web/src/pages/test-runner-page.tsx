import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableSortLabel from '@mui/material/TableSortLabel';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import {
  ACTIVE_RUN_STATUSES,
  NAV_ACCENTS,
  NAV_LABELS,
  RUN_HISTORY_PAGE_SIZE,
  RUN_STATUS_LABELS,
  RUN_SORT_FIELDS,
  RUN_STATUSES,
  SORT_ORDERS,
  testRunDetailRoute,
  type RunSortField,
  type SortOrder,
} from '@quality-intelligence/shared/tokens';
import { EmptyStateCard } from '../components/empty-state-card';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { RunStatusChip } from '../components/runs/run-status-chip';
import { toolbarSx } from '../components/test-design/test-design-styles';
import { messages } from '../config/messages';
import { formatDateTime, formatDuration } from '../lib/format-date';
import { listRuns, runsQueryKey } from '../lib/runs-api';
import { useAppSelector } from '../store';
import { statusFilterSx, tableContainerSx } from './list-page-styles';
import { runRowSx } from './test-runner-page-styles';

const STATUS_PARAM = 'status';
const PAGE_PARAM = 'page';
const SORT_PARAM = 'sort';
const ORDER_PARAM = 'order';
const ALL_STATUSES = 'all';
const ACTIVE_REFRESH_MS = 3000;
const SKELETON_HEIGHT = 240;

export default function TestRunnerPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = RUN_STATUSES.find((value) => value === searchParams.get(STATUS_PARAM));
  const page = Math.max(1, Number(searchParams.get(PAGE_PARAM)) || 1);
  const sort: RunSortField =
    RUN_SORT_FIELDS.find((value) => value === searchParams.get(SORT_PARAM)) ?? 'createdAt';
  const order: SortOrder =
    SORT_ORDERS.find((value) => value === searchParams.get(ORDER_PARAM)) ?? 'desc';
  const query = { status, page, pageSize: RUN_HISTORY_PAGE_SIZE, sort, order };

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: runsQueryKey(projectId, query),
    queryFn: () => listRuns(query),
    refetchInterval: (current) =>
      current.state.data?.items.some((run) => ACTIVE_RUN_STATUSES.includes(run.status))
        ? ACTIVE_REFRESH_MS
        : false,
  });

  const updateParams = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key),
    );
    setSearchParams(next);
  };

  const sortBy = (field: RunSortField) =>
    updateParams({
      [SORT_PARAM]: field,
      [ORDER_PARAM]: sort === field && order === 'desc' ? 'asc' : 'desc',
      [PAGE_PARAM]: undefined,
    });

  const sortableHeader = (field: RunSortField, label: string, align?: 'right') => (
    <TableCell align={align} sortDirection={sort === field ? order : false}>
      <TableSortLabel
        active={sort === field}
        direction={sort === field ? order : 'desc'}
        onClick={() => sortBy(field)}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );

  return (
    <>
      <PageHeader title={NAV_LABELS.testRunner} subtitle={messages.runs.subtitle} />
      <Box sx={toolbarSx}>
        <TextField
          select
          size="small"
          label={messages.testDesign.statusFilter}
          value={status ?? ALL_STATUSES}
          onChange={(event) =>
            updateParams({
              [STATUS_PARAM]: event.target.value === ALL_STATUSES ? undefined : event.target.value,
              [PAGE_PARAM]: undefined,
            })
          }
          sx={statusFilterSx}
        >
          <MenuItem value={ALL_STATUSES}>{messages.testDesign.allStatuses}</MenuItem>
          {RUN_STATUSES.map((value) => (
            <MenuItem key={value} value={value}>
              {RUN_STATUS_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      {isError && (
        <LoadErrorAlert
          message={messages.runs.loadError}
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}
      {isPending && <Skeleton variant="rounded" height={SKELETON_HEIGHT} />}
      {data?.total === 0 && (
        <EmptyStateCard
          title={messages.runs.emptyTitle}
          message={messages.runs.empty}
          accent={NAV_ACCENTS.testRunner}
        />
      )}
      {data && data.total > 0 && (
        <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
          <Table size="small" aria-label={messages.runs.historyLabel}>
            <TableHead>
              <TableRow>
                <TableCell>{messages.runs.columns.status}</TableCell>
                <TableCell>{messages.runs.columns.test}</TableCell>
                <TableCell>{messages.runs.columns.environment}</TableCell>
                <TableCell>{messages.runs.columns.version}</TableCell>
                {sortableHeader('createdAt', messages.runs.columns.started)}
                {sortableHeader('durationMs', messages.runs.columns.duration, 'right')}
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((run) => (
                <TableRow
                  key={run.id}
                  hover
                  tabIndex={0}
                  sx={runRowSx}
                  onClick={() => navigate(testRunDetailRoute(run.id))}
                  onKeyDown={(event) =>
                    event.key === 'Enter' && navigate(testRunDetailRoute(run.id))
                  }
                >
                  <TableCell>
                    <RunStatusChip status={run.status} />
                  </TableCell>
                  <TableCell>{run.testCaseTitle}</TableCell>
                  <TableCell>{run.environmentName}</TableCell>
                  <TableCell>{`v${run.scriptVersion}`}</TableCell>
                  <TableCell>{formatDateTime(run.startedAt ?? run.createdAt)}</TableCell>
                  <TableCell align="right">
                    {run.durationMs === null ? '—' : formatDuration(run.durationMs)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div"
            count={data.total}
            page={page - 1}
            rowsPerPage={RUN_HISTORY_PAGE_SIZE}
            rowsPerPageOptions={[RUN_HISTORY_PAGE_SIZE]}
            onPageChange={(_event, next) => updateParams({ [PAGE_PARAM]: String(next + 1) })}
          />
        </TableContainer>
      )}
    </>
  );
}
