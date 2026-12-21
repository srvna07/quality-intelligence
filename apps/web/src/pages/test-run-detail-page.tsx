import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import ArrowBack from '@mui/icons-material/ArrowBack';
import AutoFixHigh from '@mui/icons-material/AutoFixHigh';
import Download from '@mui/icons-material/Download';
import StopCircleOutlined from '@mui/icons-material/StopCircleOutlined';
import {
  ACTIVE_RUN_STATUSES,
  ARTIFACT_LABELS,
  TEST_RUNNER_ROUTE,
  testScriptDetailRoute,
} from '@quality-intelligence/shared/tokens';
import type { RunArtifact } from '@quality-intelligence/shared/types';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { RunStatusChip } from '../components/runs/run-status-chip';
import { InvestigationPanel } from '../components/quality/investigation-panel';
import { QiLoader } from '../components/qi-loader';
import { messages } from '../config/messages';
import { SCRIPT_TAB_PARAM } from '../config/routes';
import { getApiErrorMessage } from '../lib/form-errors';
import { formatDuration } from '../lib/format-date';
import { getRun, runQueryKey, stopRun } from '../lib/runs-api';
import { healScript, proposalsQueryKey } from '../lib/scripts-api';
import { downloadArtifact, useArtifactUrl } from '../lib/use-artifact-url';
import { useLiveRun } from '../lib/use-live-run';
import { pageAlertSx } from './list-page-styles';
import {
  artifactButtonsSx,
  failureBoxSx,
  failureSummarySx,
  liveViewSx,
  logViewSx,
  panelSx,
  runSplitSx,
  sideStackSx,
  stepErrorSx,
  stepHeaderSx,
  stepItemSx,
} from './test-runner-page-styles';

const findArtifact = (artifacts: RunArtifact[], kind: RunArtifact['kind']) =>
  artifacts.find((artifact) => artifact.kind === kind)?.name ?? null;

export default function TestRunDetailPage() {
  const { runId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const logRef = useRef<HTMLPreElement>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const runQuery = useQuery({ queryKey: runQueryKey(runId), queryFn: () => getRun(runId) });
  const run = runQuery.data;
  const isActive = run ? ACTIVE_RUN_STATUSES.includes(run.status) : false;
  const live = useLiveRun(runId, isActive);

  const status = live.status ?? run?.status ?? null;
  const finished = status !== null && !ACTIVE_RUN_STATUSES.includes(status);
  const logs = isActive ? live.logs : (run?.logs.split('\n') ?? []);
  const steps = isActive ? live.steps : (run?.steps ?? []);
  const artifacts = isActive && !live.done ? live.artifacts : (run?.artifacts ?? []);
  const failure = (isActive ? live.failure : null) ?? run?.failure ?? null;
  const failedStep = steps.find((step) => step.status === 'failed') ?? null;
  const videoName = finished ? findArtifact(artifacts, 'video') : null;
  const video = useArtifactUrl(runId, videoName);
  const screenshotName = finished && !videoName ? findArtifact(artifacts, 'screenshot') : null;
  const screenshot = useArtifactUrl(runId, screenshotName);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [logs.length]);

  const stop = useMutation({
    mutationFn: () => stopRun(runId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: runQueryKey(runId) }),
  });
  const heal = useMutation({
    meta: { successMessage: messages.toasts.fixProposed },
    mutationFn: () => healScript(run?.scriptId ?? '', runId),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: proposalsQueryKey(run?.scriptId ?? '') });
      queryClient.invalidateQueries({ queryKey: ['scripts'] });
      navigate({
        pathname: testScriptDetailRoute(run?.scriptId ?? ''),
        search: new URLSearchParams({ [SCRIPT_TAB_PARAM]: 'healing' }).toString(),
      });
    },
  });

  if (runQuery.isPending) return <QiLoader />;
  if (!run)
    return (
      <LoadErrorAlert
        message={messages.runs.loadError}
        onRetry={runQuery.refetch}
        isRetrying={runQuery.isFetching}
      />
    );

  const actionError =
    getApiErrorMessage(stop.error) ?? getApiErrorMessage(heal.error) ?? downloadError;

  const download = (name: string) => {
    setDownloadError(null);
    downloadArtifact(runId, name).catch(() => setDownloadError(messages.runs.downloadFailed));
  };

  return (
    <>
      <Button startIcon={<ArrowBack />} onClick={() => navigate(TEST_RUNNER_ROUTE)}>
        {messages.runs.back}
      </Button>
      <PageHeader
        title={run.testCaseTitle}
        subtitle={messages.runs.subtitleFor(
          run.scriptFileName,
          run.scriptVersion,
          run.environmentName,
        )}
        actions={
          <>
            {status && <RunStatusChip status={status} />}
            {run.durationMs !== null && (
              <Chip variant="outlined" label={formatDuration(run.durationMs)} />
            )}
            {!finished && (
              <Button
                color="error"
                variant="outlined"
                startIcon={<StopCircleOutlined />}
                disabled={stop.isPending}
                onClick={() => stop.mutate()}
              >
                {messages.runs.stop}
              </Button>
            )}
            {status === 'failed' && (
              <Button
                variant="contained"
                startIcon={<AutoFixHigh />}
                disabled={heal.isPending}
                onClick={() => heal.mutate()}
              >
                {heal.isPending ? messages.runs.healing : messages.runs.heal}
              </Button>
            )}
          </>
        }
      />
      {heal.isPending && <QiLoader caption={messages.loader.healing} />}
      {actionError && (
        <Alert severity="error" sx={pageAlertSx}>
          {actionError}
        </Alert>
      )}
      {failure && (
        <Alert severity="error" sx={pageAlertSx}>
          <AlertTitle>{messages.runs.whyFailed}</AlertTitle>
          {failedStep && (
            <Typography variant="body2">{messages.runs.failedAtStep(failedStep.title)}</Typography>
          )}
          <Typography component="div" sx={failureSummarySx}>
            {failedStep?.error ?? failure.message}
          </Typography>
          {!finished && (
            <Typography variant="caption" color="text.secondary">
              {messages.runs.stillFinishing}
            </Typography>
          )}
        </Alert>
      )}
      {run.errorMessage && (
        <Alert severity="warning" sx={pageAlertSx}>
          {run.errorMessage}
        </Alert>
      )}

      <Box sx={runSplitSx}>
        <Box sx={panelSx}>
          <Box sx={liveViewSx} aria-label={messages.runs.liveView}>
            {!finished && live.frame && <img src={live.frame} alt={messages.runs.liveFrameAlt} />}
            {!finished && !live.frame && <Typography>{messages.runs.waitingForBrowser}</Typography>}
            {video.url && <video src={video.url} controls aria-label={messages.runs.videoLabel} />}
            {screenshot.url && <img src={screenshot.url} alt={messages.runs.screenshotAlt} />}
            {finished && !video.url && !screenshot.url && (
              <Typography>{messages.runs.noRecording}</Typography>
            )}
          </Box>
          <Box
            component="pre"
            ref={logRef}
            sx={logViewSx}
            aria-label={messages.runs.logsLabel}
            tabIndex={0}
          >
            {logs.length > 0 ? logs.join('\n') : messages.runs.noLogs}
          </Box>
        </Box>

        <Box sx={sideStackSx}>
          <Box sx={panelSx}>
            <Typography variant="subtitle2" gutterBottom>
              {messages.runs.steps}
            </Typography>
            {steps.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                {messages.runs.noSteps}
              </Typography>
            )}
            {steps.map((step, index) => (
              <Box key={`${index}-${step.title}`} sx={stepItemSx(step.status === 'passed')}>
                <Box sx={stepHeaderSx}>
                  <Typography variant="body2">{step.title}</Typography>
                  <Typography variant="body2">{formatDuration(step.durationMs)}</Typography>
                </Box>
                {step.error && <Typography sx={stepErrorSx}>{step.error}</Typography>}
              </Box>
            ))}
          </Box>

          {failure && (
            <Box sx={panelSx}>
              <Typography variant="subtitle2" gutterBottom>
                {messages.runs.failure}
              </Typography>
              <Box
                component="pre"
                sx={failureBoxSx}
                aria-label={messages.runs.failure}
                tabIndex={0}
              >
                {`${failure.message}\n\n${failure.traceback}`}
              </Box>
            </Box>
          )}

          {(status === 'failed' || status === 'error') && <InvestigationPanel runId={runId} />}

          <Box sx={panelSx}>
            <Typography variant="subtitle2" gutterBottom>
              {messages.runs.artifacts}
            </Typography>
            {artifacts.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                {messages.runs.noArtifacts}
              </Typography>
            )}
            <Box sx={artifactButtonsSx}>
              {artifacts.map((artifact) => (
                <Button
                  key={artifact.name}
                  size="small"
                  variant="outlined"
                  startIcon={<Download />}
                  onClick={() => download(artifact.name)}
                >
                  {`${ARTIFACT_LABELS[artifact.kind]} · ${artifact.name}`}
                </Button>
              ))}
            </Box>
            {findArtifact(artifacts, 'trace') && (
              <Typography variant="caption" color="text.secondary">
                {messages.runs.traceHint}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>
    </>
  );
}
