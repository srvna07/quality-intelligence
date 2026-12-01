import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowBack from '@mui/icons-material/ArrowBack';
import PlayArrow from '@mui/icons-material/PlayArrow';
import {
  PERMISSIONS,
  SCRIPT_SOURCE_ACCENTS,
  SCRIPT_SOURCE_LABELS,
  TEST_SCRIPTS_ROUTE,
  testRunDetailRoute,
} from '@quality-intelligence/shared/tokens';
import type { TestScriptDetail, TestScriptVersion } from '@quality-intelligence/shared/types';
import { CodeEditor } from '../components/code-editor';
import { UnsavedChangesPrompt } from '../components/unsaved-changes-prompt';
import { DiffView } from '../components/diff-view';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { toneChipSx } from '../components/tone-chip-styles';
import { messages } from '../config/messages';
import { SCRIPT_TAB_PARAM, SCRIPT_TABS, type ScriptTab } from '../config/routes';
import { getApiErrorMessage } from '../lib/form-errors';
import { formatDateTime } from '../lib/format-date';
import { startRun } from '../lib/runs-api';
import {
  approveProposal,
  getScript,
  listProposals,
  listScriptVersions,
  proposalsQueryKey,
  rejectProposal,
  saveScriptVersion,
  scriptQueryKey,
  scriptVersionsQueryKey,
} from '../lib/scripts-api';
import { pageAlertSx } from './list-page-styles';
import { changeNoteSx, tabsSx, versionListSx, versionRowSx } from './skills-page-styles';
import {
  explorationRowSx,
  proposalCardSx,
  scriptActionsSx,
  scriptPanelSx,
} from './test-scripts-page-styles';
import { useAuthUser } from '../store';

export default function TestScriptDetailPage() {
  const { scriptId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuthUser();
  const canReview = can(PERMISSIONS.reviewApprove);
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<ScriptTab>(
    SCRIPT_TABS.find((value) => value === searchParams.get(SCRIPT_TAB_PARAM)) ?? 'code',
  );
  const [draft, setDraft] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [comparing, setComparing] = useState<TestScriptVersion | null>(null);

  const scriptQuery = useQuery({
    queryKey: scriptQueryKey(scriptId),
    queryFn: () => getScript(scriptId),
  });
  const versionsQuery = useQuery({
    queryKey: scriptVersionsQueryKey(scriptId),
    queryFn: () => listScriptVersions(scriptId),
    enabled: tab === 'versions' || tab === 'exploration',
  });
  const proposalsQuery = useQuery({
    queryKey: proposalsQueryKey(scriptId),
    queryFn: () => listProposals(scriptId),
  });
  const script = scriptQuery.data;

  useEffect(() => {
    if (script) setDraft(script.code);
  }, [script]);

  const isDirty = !!script && draft !== script.code;

  const refresh = (updated: TestScriptDetail) => {
    queryClient.setQueryData(scriptQueryKey(scriptId), updated);
    queryClient.invalidateQueries({ queryKey: ['scripts'] });
  };

  const save = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: () => saveScriptVersion(scriptId, { code: draft, changeNote }),
    onSuccess(updated) {
      refresh(updated);
      setChangeNote('');
    },
  });
  const run = useMutation({
    meta: { successMessage: messages.toasts.runStarted },
    mutationFn: () => startRun(scriptId),
    onSuccess: (created) => navigate(testRunDetailRoute(created.id)),
  });
  const approve = useMutation({
    meta: { successMessage: messages.toasts.fixApplied },
    mutationFn: (proposalId: string) => approveProposal(scriptId, proposalId),
    onSuccess(updated) {
      refresh(updated);
      setTab('code');
    },
  });
  const reject = useMutation({
    meta: { successMessage: messages.toasts.rejected },
    mutationFn: (proposalId: string) => rejectProposal(scriptId, proposalId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scripts'] }),
  });

  if (scriptQuery.isPending) return <CircularProgress />;
  if (!script)
    return (
      <LoadErrorAlert
        message={messages.scripts.loadError}
        onRetry={scriptQuery.refetch}
        isRetrying={scriptQuery.isFetching}
      />
    );

  const latestExploration = versionsQuery.data?.find((version) => version.exploration.length > 0);
  const actionError =
    getApiErrorMessage(save.error) ??
    getApiErrorMessage(run.error) ??
    getApiErrorMessage(approve.error) ??
    getApiErrorMessage(reject.error);

  return (
    <>
      <UnsavedChangesPrompt when={isDirty} />
      <Button startIcon={<ArrowBack />} onClick={() => navigate(TEST_SCRIPTS_ROUTE)}>
        {messages.scripts.back}
      </Button>
      <PageHeader
        title={script.testCaseTitle}
        subtitle={script.fileName}
        actions={
          <>
            <Chip
              label={SCRIPT_SOURCE_LABELS[script.currentSource]}
              sx={toneChipSx(SCRIPT_SOURCE_ACCENTS[script.currentSource])}
            />
            <Chip variant="outlined" label={messages.scripts.version(script.currentVersion)} />
            <Button
              variant="contained"
              startIcon={<PlayArrow />}
              disabled={run.isPending || isDirty}
              onClick={() => run.mutate()}
            >
              {messages.scripts.run}
            </Button>
          </>
        }
      />
      {actionError && (
        <Alert severity="error" sx={pageAlertSx}>
          {actionError}
        </Alert>
      )}
      {script.notes.map((note) => (
        <Alert key={note} severity="info" sx={pageAlertSx}>
          {note}
        </Alert>
      ))}

      <Box sx={scriptPanelSx}>
        <Tabs
          value={tab}
          onChange={(_event, value: ScriptTab) => setTab(value)}
          sx={tabsSx}
          variant="scrollable"
        >
          <Tab value="code" label={messages.scripts.codeTab} />
          <Tab value="versions" label={messages.scripts.versionsTab} />
          <Tab value="healing" label={messages.scripts.healingTab(script.pendingProposals)} />
          <Tab value="exploration" label={messages.scripts.explorationTab} />
        </Tabs>

        {tab === 'code' && (
          <>
            <CodeEditor
              value={draft}
              language="python"
              onChange={setDraft}
              ariaLabel={messages.scripts.editorLabel}
            />
            <Box sx={scriptActionsSx}>
              <TextField
                size="small"
                value={changeNote}
                onChange={(event) => setChangeNote(event.target.value)}
                label={messages.skills.changeNoteLabel}
                sx={changeNoteSx}
              />
              <Button onClick={() => setDraft(script.code)} disabled={!isDirty || save.isPending}>
                {messages.skills.discard}
              </Button>
              <Button
                variant="contained"
                onClick={() => save.mutate()}
                disabled={!isDirty || save.isPending}
              >
                {save.isPending ? messages.common.saving : messages.skills.saveVersion}
              </Button>
            </Box>
          </>
        )}

        {tab === 'versions' && (
          <Box sx={versionListSx}>
            {versionsQuery.isPending && <CircularProgress />}
            {versionsQuery.data?.map((version) => {
              const isCurrent = version.id === script.currentVersionId;
              return (
                <Box key={version.id} sx={versionRowSx(isCurrent)}>
                  <Box>
                    <Typography variant="subtitle2">
                      {messages.skills.versionNumber(version.version)} ·{' '}
                      {SCRIPT_SOURCE_LABELS[version.source]}
                      {isCurrent && ` · ${messages.skills.activeVersion}`}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {formatDateTime(version.createdAt)}
                      {version.changeNote && ` · ${version.changeNote}`}
                    </Typography>
                  </Box>
                  <Button size="small" disabled={isCurrent} onClick={() => setComparing(version)}>
                    {messages.skills.compare}
                  </Button>
                </Box>
              );
            })}
            {comparing && <DiffView before={comparing.code} after={script.code} />}
          </Box>
        )}

        {tab === 'healing' && (
          <>
            {proposalsQuery.data?.length === 0 && (
              <Typography color="text.secondary">{messages.scripts.noProposals}</Typography>
            )}
            {proposalsQuery.data?.map((proposal) => (
              <Box key={proposal.id} sx={proposalCardSx}>
                <Box>
                  <Chip size="small" label={messages.scripts.confidence(proposal.confidence)} />{' '}
                  <Chip
                    size="small"
                    variant="outlined"
                    label={messages.scripts.proposalStatus[proposal.status]}
                  />
                </Box>
                <Typography variant="subtitle2">{messages.scripts.rootCause}</Typography>
                <Typography variant="body2">{proposal.rootCause}</Typography>
                <Typography variant="subtitle2">{messages.scripts.fix}</Typography>
                <Typography variant="body2">{proposal.fixSummary}</Typography>
                <DiffView before={proposal.baseCode} after={proposal.proposedCode} />
                {canReview && proposal.status === 'pending' && (
                  <Box sx={scriptActionsSx}>
                    <Button
                      color="error"
                      disabled={reject.isPending}
                      onClick={() => reject.mutate(proposal.id)}
                    >
                      {messages.review.reject}
                    </Button>
                    <Button
                      variant="contained"
                      color="success"
                      disabled={approve.isPending}
                      onClick={() => approve.mutate(proposal.id)}
                    >
                      {messages.scripts.applyFix}
                    </Button>
                  </Box>
                )}
              </Box>
            ))}
          </>
        )}

        {tab === 'exploration' && (
          <Box sx={versionListSx}>
            {versionsQuery.isPending && <CircularProgress />}
            {versionsQuery.isSuccess && !latestExploration && (
              <Typography color="text.secondary">{messages.scripts.noExploration}</Typography>
            )}
            {latestExploration?.exploration.map((step, index) => (
              <Box key={`${index}-${step.tool}`} sx={explorationRowSx(step.ok)}>
                <strong>{`${index + 1}. ${step.tool}`}</strong>
                <span>{JSON.stringify(step.args)}</span>
                <span>{step.summary}</span>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </>
  );
}
