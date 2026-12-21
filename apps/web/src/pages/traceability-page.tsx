import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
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
import Typography from '@mui/material/Typography';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import {
  COVERAGE_STATUS_LABELS,
  NAV_ACCENTS,
  NAV_LABELS,
  PRIORITY_LABELS,
  TRACE_STAGES,
  type PastelKey,
  type TraceStage,
} from '@quality-intelligence/shared/tokens';
import type { TraceabilityRow } from '@quality-intelligence/shared/types';
import { EmptyStateCard } from '../components/empty-state-card';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { StatTile, statGridSx } from '../components/ui/stat-tile';
import { PRIORITY_TONES, ToneChip, scoreAccent } from '../components/ui/tone-chip';
import { messages } from '../config/messages';
import { qualityMessages } from '../config/quality-messages';
import { formatDateTime } from '../lib/format-date';
import {
  analyzeCoverage,
  applyCoverageGap,
  assessWorkItem,
  getLatestAssessment,
  getLatestCoverage,
  getTraceability,
  qualityKeys,
} from '../lib/quality-api';
import { useAiAction } from '../lib/use-ai-action';
import { useAppSelector } from '../store';
import { tableContainerSx } from './list-page-styles';

const text = qualityMessages.traceability;

const STAGE_ACCENTS: Record<TraceStage, PastelKey> = {
  none: 'rose',
  designed: 'lemon',
  approved: 'sky',
  automated: 'lavender',
  passing: 'mint',
  failing: 'rose',
};

const COVERAGE_ACCENTS: Record<string, PastelKey> = {
  covered: 'mint',
  partial: 'lemon',
  missing: 'rose',
};

export default function TraceabilityPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const [stage, setStage] = useState<TraceStage | 'all'>('all');
  const [selected, setSelected] = useState<TraceabilityRow | null>(null);

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: qualityKeys.traceability(projectId),
    queryFn: getTraceability,
    enabled: Boolean(projectId),
  });

  const rows = useMemo(
    () => (data?.rows ?? []).filter((row) => stage === 'all' || row.stage === stage),
    [data, stage],
  );

  return (
    <>
      <PageHeader title={NAV_LABELS.traceability} subtitle={text.subtitle} />
      {isPending && <Skeleton variant="rounded" height={260} />}
      {isError && (
        <LoadErrorAlert message={text.loadError} onRetry={refetch} isRetrying={isFetching} />
      )}
      {data && data.rows.length === 0 && (
        <EmptyStateCard
          title={text.emptyTitle}
          message={messages.placeholders.traceability}
          accent={NAV_ACCENTS.traceability}
        />
      )}
      {data && data.rows.length > 0 && (
        <>
          <Box sx={statGridSx}>
            <StatTile label="Requirements" value={data.totals.requirements} accent="sky" />
            <StatTile
              label="With approved tests"
              value={data.totals.withApprovedTests}
              accent="lavender"
              progress={ratio(data.totals.withApprovedTests, data.totals.requirements)}
            />
            <StatTile
              label="Automated"
              value={data.totals.automated}
              accent="peach"
              progress={ratio(data.totals.automated, data.totals.requirements)}
            />
            <StatTile label="Passing" value={data.totals.passing} accent="mint" />
            <StatTile label="Failing" value={data.totals.failing} accent="rose" />
            <StatTile label="No tests" value={data.totals.untested} accent="lemon" />
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', my: 2 }}>
            <TextField
              select
              size="small"
              label={text.filterLabel}
              value={stage}
              onChange={(event) => setStage(event.target.value as TraceStage | 'all')}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="all">{text.all}</MenuItem>
              {TRACE_STAGES.map((value) => (
                <MenuItem key={value} value={value}>
                  {text.stages[value]}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
            <Table size="small" aria-label={text.tableLabel}>
              <TableHead>
                <TableRow>
                  <TableCell>{text.columns.requirement}</TableCell>
                  <TableCell>{text.columns.priority}</TableCell>
                  <TableCell align="right">{text.columns.scenarios}</TableCell>
                  <TableCell align="right">{text.columns.cases}</TableCell>
                  <TableCell align="right">{text.columns.scripts}</TableCell>
                  <TableCell>{text.coverageScore}</TableCell>
                  <TableCell>{text.columns.lastRun}</TableCell>
                  <TableCell>{text.columns.stage}</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.requirementId} hover>
                    <TableCell sx={{ maxWidth: 360 }}>
                      <Typography variant="body2" fontWeight={600} noWrap title={row.title}>
                        {row.title}
                      </Typography>
                      {row.externalId && (
                        <Typography variant="caption" color="text.secondary">
                          {row.externalId}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <ToneChip
                        label={PRIORITY_LABELS[row.priority]}
                        accent={PRIORITY_TONES[row.priority] ?? 'sky'}
                      />
                    </TableCell>
                    <TableCell align="right">
                      {row.approvedScenarios}/{row.scenarios}
                    </TableCell>
                    <TableCell align="right">
                      {row.approvedTestCases}/{row.testCases}
                    </TableCell>
                    <TableCell align="right">{row.scripts}</TableCell>
                    <TableCell>
                      {row.coverageScore === null ? (
                        '—'
                      ) : (
                        <ToneChip
                          label={`${row.coverageScore}%`}
                          accent={scoreAccent(row.coverageScore)}
                        />
                      )}
                    </TableCell>
                    <TableCell>{row.lastRunAt ? formatDateTime(row.lastRunAt) : '—'}</TableCell>
                    <TableCell>
                      <ToneChip label={text.stages[row.stage]} accent={STAGE_ACCENTS[row.stage]} />
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" onClick={() => setSelected(row)}>
                        {text.details}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
      <RequirementDrawer row={selected} onClose={() => setSelected(null)} />
    </>
  );
}

const ratio = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

function RequirementDrawer({ row, onClose }: { row: TraceabilityRow | null; onClose: () => void }) {
  return (
    <Drawer
      anchor="right"
      open={Boolean(row)}
      onClose={onClose}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 560 }, p: 3 } } }}
    >
      {row && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <Typography variant="h6" component="h2" sx={{ flex: 1 }}>
              {row.title}
            </Typography>
            <IconButton aria-label={messages.common.close} onClick={onClose}>
              <CloseOutlined />
            </IconButton>
          </Box>
          <CoverageSection requirementId={row.requirementId} />
          <Divider />
          <AssessmentSection requirementId={row.requirementId} />
        </Box>
      )}
    </Drawer>
  );
}

function CoverageSection({ requirementId }: { requirementId: string }) {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const canWrite = true;
  const key = qualityKeys.coverage(requirementId);
  const { data: report, isPending } = useQuery({
    queryKey: key,
    queryFn: () => getLatestCoverage(requirementId),
  });
  const analyze = useAiAction(analyzeCoverage, {
    invalidate: [key, qualityKeys.traceability(projectId)],
    success: text.analyzed,
  });
  const apply = useAiAction(
    ({ reportId, gapIndex }: { reportId: string; gapIndex: number }) =>
      applyCoverageGap(requirementId, reportId, gapIndex),
    { invalidate: [qualityKeys.traceability(projectId)], success: text.added },
  );

  return (
    <Box component="section" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="subtitle1" component="h3" fontWeight={700}>
          {text.coverageTitle}
        </Typography>
        {canWrite && (
          <Button
            size="small"
            variant="contained"
            disabled={analyze.isPending}
            onClick={() => analyze.mutate(requirementId)}
          >
            {report ? text.reanalyze : text.analyze}
          </Button>
        )}
      </Box>
      {(isPending || analyze.isPending) && <LinearProgress />}
      {!isPending && !report && <Alert severity="info">{text.noCoverage}</Alert>}
      {report && (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ToneChip
              label={`${text.coverageScore} ${report.score}%`}
              accent={scoreAccent(report.score)}
            />
            <Typography variant="caption" color="text.secondary">
              {formatDateTime(report.createdAt)}
            </Typography>
          </Box>
          <Typography variant="body2">{report.content.summary}</Typography>
          <Typography variant="subtitle2" component="h4">
            {text.criteria}
          </Typography>
          <Box component="ul" sx={listSx}>
            {report.content.criteria.map((criterion, index) => (
              <li key={index}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                  <ToneChip
                    label={COVERAGE_STATUS_LABELS[criterion.status]}
                    accent={COVERAGE_ACCENTS[criterion.status] ?? 'sky'}
                  />
                  <Typography variant="body2">{criterion.criterion}</Typography>
                </Box>
              </li>
            ))}
          </Box>
          {report.content.gaps.length > 0 && (
            <>
              <Typography variant="subtitle2" component="h4">
                {text.gaps}
              </Typography>
              {report.content.gaps.map((gap, index) => (
                <Paper key={index} variant="outlined" sx={{ p: 1.5 }}>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.5 }}>
                    <ToneChip
                      label={PRIORITY_LABELS[gap.risk]}
                      accent={PRIORITY_TONES[gap.risk] ?? 'sky'}
                    />
                    <Typography variant="body2" fontWeight={600}>
                      {gap.suggestedScenario.title}
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {gap.description}
                  </Typography>
                  {canWrite && (
                    <Button
                      size="small"
                      sx={{ mt: 1 }}
                      disabled={apply.isPending}
                      onClick={() => apply.mutate({ reportId: report.id, gapIndex: index })}
                    >
                      {text.addDraft}
                    </Button>
                  )}
                </Paper>
              ))}
            </>
          )}
        </>
      )}
    </Box>
  );
}

function AssessmentSection({ requirementId }: { requirementId: string }) {
  const canWrite = true;
  const key = qualityKeys.assessment(requirementId);
  const { data: assessment, isPending } = useQuery({
    queryKey: key,
    queryFn: () => getLatestAssessment(requirementId),
  });
  const assess = useAiAction(assessWorkItem, { invalidate: [key], success: text.assessed });
  const content = assessment?.content;

  return (
    <Box component="section" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="subtitle1" component="h3" fontWeight={700}>
          {text.assessmentTitle}
        </Typography>
        {canWrite && (
          <Button
            size="small"
            variant="outlined"
            disabled={assess.isPending}
            onClick={() => assess.mutate(requirementId)}
          >
            {text.assess}
          </Button>
        )}
      </Box>
      {(isPending || assess.isPending) && <LinearProgress />}
      {!isPending && !assessment && <Alert severity="info">{text.noAssessment}</Alert>}
      {assessment && content && (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ToneChip
              label={`${text.risk}: ${PRIORITY_LABELS[assessment.riskLevel]}`}
              accent={PRIORITY_TONES[assessment.riskLevel] ?? 'sky'}
            />
            <Typography variant="caption" color="text.secondary">
              {formatDateTime(assessment.createdAt)}
            </Typography>
          </Box>
          <Typography variant="body2">{content.summary}</Typography>
          <BulletList title={text.riskFactors} items={content.riskFactors} />
          <BulletList title={text.acIssues} items={content.acceptanceCriteria.issues} />
          <BulletList
            title={text.suggestedCriteria}
            items={content.acceptanceCriteria.suggestedCriteria}
          />
          <BulletList title={text.defectSignals} items={content.defectSignals} />
          <BulletList title={text.rootCauses} items={content.rootCauseHypotheses} />
          <BulletList title={text.recommendations} items={content.recommendations} />
        </>
      )}
    </Box>
  );
}

const listSx = { m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 0.75 };

function BulletList({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <Box>
      <Typography variant="subtitle2" component="h4">
        {title}
      </Typography>
      <Box component="ul" sx={listSx}>
        {items.map((item, index) => (
          <Typography key={index} component="li" variant="body2">
            {item}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}
