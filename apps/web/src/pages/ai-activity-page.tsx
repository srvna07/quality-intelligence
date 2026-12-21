import { useState } from 'react';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { FormDialog } from '../components/form-dialog';
import { Panel } from '../components/ui/panel';
import { useAiAction } from '../lib/use-ai-action';
import { useAuthUser } from '../store';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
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
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import {
  AI_JOB_KINDS,
  AI_JOB_KIND_LABELS,
  NAV_ACCENTS,
  NAV_LABELS,
  PERMISSIONS,
  type AiJobKind,
  type AiJobStatus,
  type PastelKey,
} from '@quality-intelligence/shared/tokens';
import { EmptyStateCard } from '../components/empty-state-card';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { StatTile, statGridSx } from '../components/ui/stat-tile';
import { ToneChip } from '../components/ui/tone-chip';
import { messages } from '../config/messages';
import { qualityMessages } from '../config/quality-messages';
import { formatDateTime } from '../lib/format-date';
import { getAiStatus, listAiJobs, qualityKeys, setAiBudget } from '../lib/quality-api';
import { useAppSelector } from '../store';
import { tableContainerSx } from './list-page-styles';

const text = qualityMessages.aiActivity;

const STATUS_ACCENTS: Record<AiJobStatus, PastelKey> = {
  running: 'sky',
  succeeded: 'mint',
  failed: 'rose',
};
const STATUS_LABELS: Record<AiJobStatus, string> = {
  running: 'Running',
  succeeded: 'Succeeded',
  failed: 'Failed',
};

const formatNumber = (value: number) => new Intl.NumberFormat().format(value);
const formatCost = (value: number) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value < 1 ? 4 : 2,
  }).format(value);

export default function AiActivityPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState<AiJobKind | ''>('');

  const status = useQuery({
    queryKey: qualityKeys.aiStatus,
    queryFn: getAiStatus,
    staleTime: 60_000,
  });
  const jobs = useQuery({
    queryKey: [...qualityKeys.aiJobs(projectId), page, kind],
    queryFn: () => listAiJobs(page, kind || undefined),
    enabled: Boolean(projectId),
  });
  const data = jobs.data;
  const { can } = useAuthUser();
  const canManage = can(PERMISSIONS.projectsManage);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetValue, setBudgetValue] = useState('');
  const saveBudget = useAiAction((limit: number | null) => setAiBudget(limit), {
    invalidate: [qualityKeys.aiJobs(projectId)],
    success: text.budgetSaved,
  });
  const budget = data?.budget;

  return (
    <>
      <PageHeader title={NAV_LABELS.aiActivity} subtitle={text.subtitle} />
      {status.data && (
        <Alert
          severity={status.data.gateway === 'reachable' ? 'success' : 'warning'}
          sx={{ mb: 2 }}
        >
          <strong>{text.gateway}:</strong>{' '}
          {status.data.gateway === 'reachable'
            ? text.reachable
            : status.data.gateway === 'unreachable'
              ? text.unreachable
              : text.notConfigured}
          {' · '}
          {text.model}: {status.data.model}
          {status.data.models.length > 0 && ` · ${text.models(status.data.models.join(', '))}`}
        </Alert>
      )}
      {jobs.isPending && <Skeleton variant="rounded" height={240} />}
      {jobs.isError && (
        <LoadErrorAlert
          message={text.loadError}
          onRetry={jobs.refetch}
          isRetrying={jobs.isFetching}
        />
      )}
      {data && (
        <>
          <Box sx={statGridSx}>
            <StatTile
              label={text.totals.jobs}
              value={formatNumber(data.totals.jobs)}
              accent="lavender"
            />
            <StatTile
              label={text.totals.calls}
              value={formatNumber(data.totals.llmCalls)}
              accent="sky"
            />
            <StatTile
              label={text.totals.tokens}
              value={formatNumber(data.totals.promptTokens + data.totals.completionTokens)}
              accent="mint"
              hint={`${formatNumber(data.totals.promptTokens)} in · ${formatNumber(data.totals.completionTokens)} out`}
            />
            <StatTile
              label={text.totals.failed}
              value={formatNumber(data.totals.failed)}
              accent="rose"
            />
            <StatTile
              label={text.cost}
              value={data.totals.costUsd === null ? '—' : formatCost(data.totals.costUsd)}
              accent="peach"
              hint={data.totals.costUsd === null ? text.costUnknown : undefined}
            />
            <StatTile
              label={text.retries}
              value={formatNumber(data.totals.llmRetries)}
              accent="lemon"
            />
          </Box>
          {budget && (
            <Panel
              title={text.budgetTitle}
              subtitle={
                budget.source === 'project'
                  ? text.budgetSourceProject
                  : budget.source === 'default'
                    ? text.budgetSourceDefault
                    : undefined
              }
              actions={
                canManage && (
                  <Button
                    size="small"
                    onClick={() => {
                      setBudgetValue(
                        budget.source === 'project' && budget.monthlyTokenLimit
                          ? String(budget.monthlyTokenLimit)
                          : '',
                      );
                      setEditingBudget(true);
                    }}
                  >
                    {text.budgetEdit}
                  </Button>
                )
              }
              sx={{ mt: 2 }}
            >
              <Typography variant="body2">
                {budget.monthlyTokenLimit === null
                  ? text.budgetUnlimited(formatNumber(budget.usedThisMonth))
                  : text.budgetUsed(
                      formatNumber(budget.usedThisMonth),
                      formatNumber(budget.monthlyTokenLimit),
                    )}
              </Typography>
              {budget.monthlyTokenLimit !== null && (
                <LinearProgress
                  variant="determinate"
                  aria-label={text.budgetTitle}
                  color={budget.usedThisMonth >= budget.monthlyTokenLimit ? 'error' : 'primary'}
                  value={Math.min(100, (budget.usedThisMonth / budget.monthlyTokenLimit) * 100)}
                />
              )}
            </Panel>
          )}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', my: 2 }}>
            <TextField
              select
              size="small"
              label={text.kind}
              value={kind}
              onChange={(event) => {
                setKind(event.target.value as AiJobKind | '');
                setPage(1);
              }}
              sx={{ minWidth: 220 }}
            >
              <MenuItem value="">{text.allKinds}</MenuItem>
              {AI_JOB_KINDS.map((value) => (
                <MenuItem key={value} value={value}>
                  {AI_JOB_KIND_LABELS[value]}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          {data.total === 0 ? (
            <EmptyStateCard
              title={text.emptyTitle}
              message={messages.placeholders.aiActivity}
              accent={NAV_ACCENTS.aiActivity}
            />
          ) : (
            <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
              <Table size="small" aria-label={text.tableLabel}>
                <TableHead>
                  <TableRow>
                    <TableCell>{text.columns.kind}</TableCell>
                    <TableCell>{text.columns.status}</TableCell>
                    <TableCell>{text.columns.model}</TableCell>
                    <TableCell align="right">{text.columns.calls}</TableCell>
                    <TableCell align="right">{text.retries}</TableCell>
                    <TableCell align="right">{text.columns.tokens}</TableCell>
                    <TableCell align="right">{text.columns.duration}</TableCell>
                    <TableCell>{text.columns.started}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.items.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell>
                        {AI_JOB_KIND_LABELS[job.kind]}
                        {job.createdByEmail && (
                          <Box
                            component="span"
                            sx={{
                              display: 'block',
                              color: 'text.secondary',
                              typography: 'caption',
                            }}
                          >
                            {job.createdByEmail}
                          </Box>
                        )}
                      </TableCell>
                      <TableCell>
                        <Tooltip title={job.error?.message ?? ''}>
                          <span>
                            <ToneChip
                              label={STATUS_LABELS[job.status]}
                              accent={STATUS_ACCENTS[job.status]}
                            />
                          </span>
                        </Tooltip>
                      </TableCell>
                      <TableCell>{job.model ?? '—'}</TableCell>
                      <TableCell align="right">{job.llmCalls ?? 0}</TableCell>
                      <TableCell align="right">{job.llmRetries ?? 0}</TableCell>
                      <TableCell align="right">
                        {formatNumber((job.promptTokens ?? 0) + (job.completionTokens ?? 0))}
                      </TableCell>
                      <TableCell align="right">
                        {job.durationMs == null ? '—' : text.seconds(job.durationMs)}
                      </TableCell>
                      <TableCell>{formatDateTime(job.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePagination
                component="div"
                count={data.total}
                page={data.page - 1}
                rowsPerPage={data.pageSize}
                rowsPerPageOptions={[data.pageSize]}
                onPageChange={(_, next) => setPage(next + 1)}
              />
            </TableContainer>
          )}
        </>
      )}
      <FormDialog
        open={editingBudget}
        title={text.budgetDialog}
        isPending={saveBudget.isPending}
        errorMessage={null}
        onClose={() => setEditingBudget(false)}
        onSubmit={(event) => {
          event.preventDefault();
          const limit = budgetValue.trim() ? Number(budgetValue) : null;
          if (limit !== null && !(limit > 0)) return;
          saveBudget.mutate(limit, { onSuccess: () => setEditingBudget(false) });
        }}
      >
        <TextField
          label={text.budgetField}
          value={budgetValue}
          onChange={(event) => setBudgetValue(event.target.value.replace(/\D/g, ''))}
          inputProps={{ inputMode: 'numeric' }}
          helperText={text.budgetHelp}
          fullWidth
        />
      </FormDialog>
    </>
  );
}
