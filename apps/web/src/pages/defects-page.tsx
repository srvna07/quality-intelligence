import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import AddOutlined from '@mui/icons-material/AddOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import {
  DEFECT_SEVERITIES,
  DEFECT_SEVERITY_LABELS,
  DEFECT_STATUSES,
  DEFECT_STATUS_ACCENTS,
  DEFECT_STATUS_LABELS,
  DEFECT_TRANSITIONS,
  INTEGRATION_PROVIDER_LABELS,
  NAV_ACCENTS,
  NAV_LABELS,
  PERMISSIONS,
  PRIORITY_LABELS,
  REQUIREMENT_PRIORITIES,
  type DefectSeverity,
  type DefectStatus,
  type RequirementPriority,
} from '@quality-intelligence/shared/tokens';
import type { Defect, DuplicateReport } from '@quality-intelligence/shared/types';
import { EmptyStateCard } from '../components/empty-state-card';
import { FormDialog } from '../components/form-dialog';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { PRIORITY_TONES, ToneChip } from '../components/ui/tone-chip';
import { messages } from '../config/messages';
import { qualityMessages } from '../config/quality-messages';
import { formatDateTime } from '../lib/format-date';
import {
  createDefect,
  findDuplicates,
  linkDefect,
  listDefects,
  listIntegrations,
  qualityKeys,
  raiseDefect,
  setDefectStatus,
} from '../lib/quality-api';
import { useAiAction } from '../lib/use-ai-action';
import { useAppSelector, useAuthUser } from '../store';
import { tableContainerSx } from './list-page-styles';

const text = qualityMessages.defects;

const TRANSITION_LABELS: Record<DefectStatus, string> = {
  open: text.approve,
  dismissed: text.reject,
  resolved: text.resolve,
  draft: text.reopen,
};

export default function DefectsPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const [status, setStatus] = useState<DefectStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: [...qualityKeys.defects(projectId), status],
    queryFn: () => listDefects(status === 'all' ? undefined : status),
    enabled: Boolean(projectId),
  });
  const selected = data?.find((defect) => defect.id === selectedId) ?? null;

  return (
    <>
      <PageHeader
        title={NAV_LABELS.defects}
        subtitle={text.subtitle}
        actions={
          <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setCreating(true)}>
            {text.add}
          </Button>
        }
      />
      <ToggleButtonGroup
        exclusive
        size="small"
        value={status}
        onChange={(_, value: DefectStatus | 'all' | null) => value && setStatus(value)}
        aria-label={text.status}
        sx={{ mb: 2, flexWrap: 'wrap' }}
      >
        <ToggleButton value="all">{text.all}</ToggleButton>
        {DEFECT_STATUSES.map((value) => (
          <ToggleButton key={value} value={value}>
            {DEFECT_STATUS_LABELS[value]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {isPending && <Skeleton variant="rounded" height={240} />}
      {isError && (
        <LoadErrorAlert message={text.loadError} onRetry={refetch} isRetrying={isFetching} />
      )}
      {data?.length === 0 && (
        <EmptyStateCard
          title={text.emptyTitle}
          message={messages.placeholders.defects}
          accent={NAV_ACCENTS.defects}
        />
      )}
      {data && data.length > 0 && (
        <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
          <Table size="small" aria-label={text.tableLabel}>
            <TableHead>
              <TableRow>
                <TableCell>{text.columns.title}</TableCell>
                <TableCell>{text.columns.severity}</TableCell>
                <TableCell>{text.columns.priority}</TableCell>
                <TableCell>{text.columns.status}</TableCell>
                <TableCell>{text.columns.origin}</TableCell>
                <TableCell>{text.columns.tracker}</TableCell>
                <TableCell>{text.columns.created}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((defect) => (
                <TableRow
                  key={defect.id}
                  hover
                  selected={defect.id === selectedId}
                  sx={{ cursor: 'pointer' }}
                  onClick={() => setSelectedId(defect.id)}
                >
                  <TableCell sx={{ maxWidth: 380 }}>
                    <Link
                      component="button"
                      variant="body2"
                      underline="hover"
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelectedId(defect.id);
                      }}
                      sx={{ textAlign: 'left', fontWeight: 600 }}
                    >
                      {defect.title}
                    </Link>
                    {defect.requirementTitle && (
                      <Typography variant="caption" color="text.secondary" display="block" noWrap>
                        {defect.requirementTitle}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <ToneChip
                      label={DEFECT_SEVERITY_LABELS[defect.severity]}
                      accent={PRIORITY_TONES[defect.severity] ?? 'sky'}
                    />
                  </TableCell>
                  <TableCell>{PRIORITY_LABELS[defect.priority]}</TableCell>
                  <TableCell>
                    <ToneChip
                      label={DEFECT_STATUS_LABELS[defect.status]}
                      accent={DEFECT_STATUS_ACCENTS[defect.status]}
                    />
                  </TableCell>
                  <TableCell>{text.origins[defect.origin]}</TableCell>
                  <TableCell>
                    {defect.externalUrl ? (
                      <Link
                        href={defect.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {defect.integrationProvider
                          ? `${INTEGRATION_PROVIDER_LABELS[defect.integrationProvider]} ${defect.externalId ?? ''}`
                          : text.openRemote}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>{formatDateTime(defect.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <DefectDrawer defect={selected} onClose={() => setSelectedId(null)} />
      <CreateDefectDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

function DefectDrawer({ defect, onClose }: { defect: Defect | null; onClose: () => void }) {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const { can } = useAuthUser();
  const canApprove = can(PERMISSIONS.reviewApprove);
  const defectsKey = qualityKeys.defects(projectId);
  const [duplicates, setDuplicates] = useState<DuplicateReport | null>(null);
  const [mode, setMode] = useState<'raise' | 'link' | null>(null);

  const { data: integrations } = useQuery({
    queryKey: qualityKeys.integrations(projectId),
    queryFn: listIntegrations,
    enabled: Boolean(defect),
  });
  const connected = (integrations ?? []).filter((item) => item.status !== 'disconnected');

  const changeStatus = useAiAction(
    ({ id, next }: { id: string; next: DefectStatus }) => setDefectStatus(id, next),
    { invalidate: [defectsKey], success: text.statusChanged },
  );
  const checkDuplicates = useAiAction(
    ({ id, integrationId }: { id: string; integrationId?: string }) =>
      findDuplicates(id, integrationId),
  );

  if (!defect) {
    return <Drawer anchor="right" open={false} onClose={onClose} />;
  }

  const canRaise = canApprove && defect.status === 'open' && !defect.externalUrl;

  return (
    <Drawer
      anchor="right"
      open
      onClose={() => {
        setDuplicates(null);
        onClose();
      }}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 600 }, p: 3 } } }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
          <Typography variant="h6" component="h2" sx={{ flex: 1 }}>
            {defect.title}
          </Typography>
          <IconButton aria-label={messages.common.close} onClick={onClose}>
            <CloseOutlined />
          </IconButton>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <ToneChip
            label={DEFECT_STATUS_LABELS[defect.status]}
            accent={DEFECT_STATUS_ACCENTS[defect.status]}
          />
          <ToneChip
            label={`${text.fields.severity}: ${DEFECT_SEVERITY_LABELS[defect.severity]}`}
            accent={PRIORITY_TONES[defect.severity] ?? 'sky'}
          />
          <ToneChip
            label={`${text.fields.priority}: ${PRIORITY_LABELS[defect.priority]}`}
            accent={PRIORITY_TONES[defect.priority] ?? 'sky'}
          />
        </Box>
        {defect.externalUrl && (
          <Alert severity="success">
            <Link href={defect.externalUrl} target="_blank" rel="noopener noreferrer">
              {defect.integrationName ?? text.openRemote} {defect.externalId}
            </Link>
            {defect.raisedAt && ` · ${formatDateTime(defect.raisedAt)}`}
          </Alert>
        )}
        <Typography variant="body2">{defect.summary}</Typography>
        {defect.stepsToReproduce.length > 0 && (
          <Box>
            <Typography variant="subtitle2" component="h3">
              {text.fields.steps}
            </Typography>
            <Box component="ol" sx={{ m: 0, pl: 3 }}>
              {defect.stepsToReproduce.map((step, index) => (
                <Typography key={index} component="li" variant="body2">
                  {step}
                </Typography>
              ))}
            </Box>
          </Box>
        )}
        <DetailBlock title={text.fields.expected} value={defect.expectedResult} />
        <DetailBlock title={text.fields.actual} value={defect.actualResult} />

        {canApprove && DEFECT_TRANSITIONS[defect.status].length > 0 && (
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {DEFECT_TRANSITIONS[defect.status].map((next) => (
              <Button
                key={next}
                size="small"
                variant={next === 'open' && defect.status === 'draft' ? 'contained' : 'outlined'}
                color={next === 'dismissed' ? 'inherit' : 'primary'}
                disabled={changeStatus.isPending}
                onClick={() => changeStatus.mutate({ id: defect.id, next })}
              >
                {next === 'open' && defect.status !== 'draft'
                  ? text.reopen
                  : TRANSITION_LABELS[next]}
              </Button>
            ))}
          </Box>
        )}

        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            disabled={checkDuplicates.isPending}
            onClick={() =>
              checkDuplicates.mutate(
                { id: defect.id, integrationId: defect.integrationId ?? connected[0]?.id },
                { onSuccess: setDuplicates },
              )
            }
          >
            {text.checkDuplicates}
          </Button>
          {canRaise && (
            <>
              <Button
                size="small"
                variant="contained"
                disabled={connected.length === 0}
                onClick={() => setMode('raise')}
              >
                {text.raise}
              </Button>
              <Button
                size="small"
                disabled={connected.length === 0}
                onClick={() => setMode('link')}
              >
                {text.link}
              </Button>
            </>
          )}
        </Box>
        {defect.status === 'draft' && <Alert severity="info">{text.needsApproval}</Alert>}
        {canRaise && connected.length === 0 && <Alert severity="info">{text.noTrackers}</Alert>}
        {checkDuplicates.isPending && <LinearProgress />}
        {duplicates && <DuplicateList report={duplicates} />}
      </Box>
      <RaiseDialog
        mode={mode}
        defect={defect}
        integrations={connected.map((item) => ({
          id: item.id,
          label: `${item.name} (${INTEGRATION_PROVIDER_LABELS[item.provider]})`,
        }))}
        onClose={() => setMode(null)}
      />
    </Drawer>
  );
}

function DetailBlock({ title, value }: { title: string; value: string }) {
  if (!value) return null;
  return (
    <Box>
      <Typography variant="subtitle2" component="h3">
        {title}
      </Typography>
      <Typography variant="body2">{value}</Typography>
    </Box>
  );
}

function DuplicateList({ report }: { report: DuplicateReport }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="subtitle2" component="h3">
        {text.duplicatesTitle}
      </Typography>
      <Alert severity={report.isLikelyDuplicate ? 'warning' : 'success'}>{report.summary}</Alert>
      <Typography variant="caption" color="text.secondary">
        {text.searched(report.searched)}
      </Typography>
      {report.candidates.length === 0 && (
        <Typography variant="body2">{text.noDuplicates}</Typography>
      )}
      {report.candidates.map((candidate) => (
        <Box key={`${candidate.source}-${candidate.key}`}>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <ToneChip
              label={text.similarity(candidate.similarity)}
              accent={
                candidate.similarity >= 80 ? 'rose' : candidate.similarity >= 50 ? 'lemon' : 'sky'
              }
            />
            {candidate.url ? (
              <Link href={candidate.url} target="_blank" rel="noopener noreferrer" variant="body2">
                {candidate.title}
              </Link>
            ) : (
              <Typography variant="body2" fontWeight={600}>
                {candidate.title}
              </Typography>
            )}
            {candidate.state && (
              <Typography variant="caption" color="text.secondary">
                {candidate.state}
              </Typography>
            )}
          </Box>
          <Typography variant="body2" color="text.secondary">
            {candidate.reason}
          </Typography>
        </Box>
      ))}
    </Paper>
  );
}

function RaiseDialog({
  mode,
  defect,
  integrations,
  onClose,
}: {
  mode: 'raise' | 'link' | null;
  defect: Defect;
  integrations: { id: string; label: string }[];
  onClose: () => void;
}) {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const [integrationId, setIntegrationId] = useState('');
  const [externalNumber, setExternalNumber] = useState('');
  const chosen = integrationId || defect.integrationId || integrations[0]?.id || '';

  const action = useAiAction(
    () =>
      mode === 'link'
        ? linkDefect(defect.id, chosen, Number(externalNumber))
        : raiseDefect(defect.id, chosen || undefined),
    {
      invalidate: [qualityKeys.defects(projectId)],
      success: mode === 'link' ? text.linked : text.raised,
    },
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mode === 'link' && !(Number(externalNumber) > 0)) return;
    action.mutate(undefined, { onSuccess: onClose });
  };

  return (
    <FormDialog
      open={Boolean(mode)}
      title={mode === 'link' ? text.linkTitle : text.raiseTitle}
      submitLabel={mode === 'link' ? text.link : text.raise}
      isPending={action.isPending}
      errorMessage={null}
      onClose={onClose}
      onSubmit={submit}
    >
      {mode === 'raise' && (
        <Typography variant="body2" color="text.secondary">
          {text.raiseHelp}
        </Typography>
      )}
      <TextField
        select
        label={text.tracker}
        value={chosen}
        onChange={(event) => setIntegrationId(event.target.value)}
        fullWidth
      >
        {integrations.map((item) => (
          <MenuItem key={item.id} value={item.id}>
            {item.label}
          </MenuItem>
        ))}
      </TextField>
      {mode === 'link' && (
        <TextField
          label={text.externalNumber}
          value={externalNumber}
          onChange={(event) => setExternalNumber(event.target.value.replace(/\D/g, ''))}
          inputProps={{ inputMode: 'numeric' }}
          required
          fullWidth
        />
      )}
    </FormDialog>
  );
}

function CreateDefectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [steps, setSteps] = useState('');
  const [expected, setExpected] = useState('');
  const [actual, setActual] = useState('');
  const [severity, setSeverity] = useState<DefectSeverity>('medium');
  const [priority, setPriority] = useState<RequirementPriority>('medium');
  const [touched, setTouched] = useState(false);

  const create = useMutation({
    mutationFn: createDefect,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: qualityKeys.defects(projectId) });
      setTitle('');
      setSummary('');
      setSteps('');
      setExpected('');
      setActual('');
      setTouched(false);
      onClose();
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!title.trim()) return;
    create.mutate({
      title: title.trim(),
      summary: summary.trim(),
      stepsToReproduce: steps
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      expectedResult: expected.trim(),
      actualResult: actual.trim(),
      severity,
      priority,
    });
  };

  return (
    <FormDialog
      open={open}
      title={text.addTitle}
      isPending={create.isPending}
      errorMessage={create.error instanceof Error ? create.error.message : null}
      onClose={onClose}
      onSubmit={submit}
      maxWidth="md"
    >
      <TextField
        label={text.fields.title}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        error={touched && !title.trim()}
        helperText={touched && !title.trim() ? 'Title is required' : undefined}
        required
        fullWidth
      />
      <TextField
        label={text.fields.summary}
        value={summary}
        onChange={(event) => setSummary(event.target.value)}
        multiline
        minRows={2}
        fullWidth
      />
      <TextField
        label={text.fields.steps}
        helperText={text.stepsHelper}
        value={steps}
        onChange={(event) => setSteps(event.target.value)}
        multiline
        minRows={3}
        fullWidth
      />
      <TextField
        label={text.fields.expected}
        value={expected}
        onChange={(event) => setExpected(event.target.value)}
        multiline
        fullWidth
      />
      <TextField
        label={text.fields.actual}
        value={actual}
        onChange={(event) => setActual(event.target.value)}
        multiline
        fullWidth
      />
      <Box sx={{ display: 'flex', gap: 2 }}>
        <TextField
          select
          label={text.fields.severity}
          value={severity}
          onChange={(event) => setSeverity(event.target.value as DefectSeverity)}
          fullWidth
        >
          {DEFECT_SEVERITIES.map((value) => (
            <MenuItem key={value} value={value}>
              {DEFECT_SEVERITY_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label={text.fields.priority}
          value={priority}
          onChange={(event) => setPriority(event.target.value as RequirementPriority)}
          fullWidth
        >
          {REQUIREMENT_PRIORITIES.map((value) => (
            <MenuItem key={value} value={value}>
              {PRIORITY_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
      </Box>
    </FormDialog>
  );
}
