import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import DoneAll from '@mui/icons-material/DoneAll';
import {
  NAV_ACCENTS,
  NAV_LABELS,
  REVIEW_STATUS_LABELS,
  REVIEW_STATUSES,
  type ReviewStatus,
} from '@quality-intelligence/shared/tokens';
import type { TestCase } from '@quality-intelligence/shared/types';
import { EmptyStateCard } from '../components/empty-state-card';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { RequirementPicker } from '../components/test-design/requirement-picker';
import { TestCaseCard } from '../components/test-design/test-case-card';
import { TestCaseFormDialog } from '../components/test-design/test-case-form-dialog';
import { toolbarSx } from '../components/test-design/test-design-styles';
import { QiLoader } from '../components/qi-loader';
import { messages } from '../config/messages';
import { TEST_DESIGN_PARAMS } from '../config/routes';
import { getApiErrorMessage } from '../lib/form-errors';
import { listTestCases, setTestCaseStatus, testCasesQueryKey } from '../lib/test-design-api';
import { useGenerateScript } from '../lib/use-generate-script';
import { useAppSelector } from '../store';
import { cardGridSx, pageAlertSx, statusFilterSx } from './list-page-styles';

const STATUS_PARAM = 'status';
const ALL_STATUSES = 'all';
const SKELETON_COUNT = 2;
const SKELETON_HEIGHT = 260;

export default function TestCasesPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [editing, setEditing] = useState<TestCase | null>(null);
  const scenarioId = searchParams.get(TEST_DESIGN_PARAMS.scenario) ?? undefined;
  const requirementId = searchParams.get(TEST_DESIGN_PARAMS.requirement) ?? undefined;
  const statusParam = searchParams.get(STATUS_PARAM);
  const status = REVIEW_STATUSES.find((value) => value === statusParam);
  const query = { scenarioId, requirementId, status };

  const casesQuery = useQuery({
    queryKey: testCasesQueryKey(projectId, query),
    queryFn: () => listTestCases(query),
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['test-cases'] });
  const review = useMutation({
    mutationFn: ({ id, status: next }: { id: string; status: ReviewStatus }) =>
      setTestCaseStatus(id, next),
    onSuccess: invalidate,
  });
  const approveAll = useMutation({
    meta: { successMessage: messages.toasts.approved },
    mutationFn: (ids: string[]) => Promise.all(ids.map((id) => setTestCaseStatus(id, 'approved'))),
    onSuccess: invalidate,
  });
  const generateScript = useGenerateScript();

  const updateParams = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key),
    );
    setSearchParams(next);
  };

  const testCases = casesQuery.data ?? [];
  const drafts = testCases.filter((testCase) => testCase.status === 'draft');
  const busy = review.isPending || approveAll.isPending || generateScript.isPending;
  const actionError =
    getApiErrorMessage(review.error) ??
    getApiErrorMessage(approveAll.error) ??
    getApiErrorMessage(generateScript.error);

  return (
    <>
      <PageHeader title={NAV_LABELS.testCases} subtitle={messages.testDesign.casesSubtitle} />
      <Box sx={toolbarSx}>
        <RequirementPicker
          value={requirementId ?? null}
          onChange={(id) =>
            updateParams({
              [TEST_DESIGN_PARAMS.requirement]: id ?? undefined,
              [TEST_DESIGN_PARAMS.scenario]: undefined,
            })
          }
        />
        <TextField
          select
          size="small"
          label={messages.testDesign.statusFilter}
          value={status ?? ALL_STATUSES}
          onChange={(event) =>
            updateParams({
              [STATUS_PARAM]: event.target.value === ALL_STATUSES ? undefined : event.target.value,
            })
          }
          sx={statusFilterSx}
        >
          <MenuItem value={ALL_STATUSES}>{messages.testDesign.allStatuses}</MenuItem>
          {REVIEW_STATUSES.map((value) => (
            <MenuItem key={value} value={value}>
              {REVIEW_STATUS_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
        {scenarioId && (
          <Button onClick={() => updateParams({ [TEST_DESIGN_PARAMS.scenario]: undefined })}>
            {messages.testDesign.clearScenarioFilter}
          </Button>
        )}
        {drafts.length > 1 && (
          <Button
            startIcon={<DoneAll />}
            disabled={busy}
            onClick={() => approveAll.mutate(drafts.map((testCase) => testCase.id))}
          >
            {messages.testDesign.approveAll(drafts.length)}
          </Button>
        )}
      </Box>

      {actionError && (
        <Alert severity="error" sx={pageAlertSx}>
          {actionError}
        </Alert>
      )}
      {generateScript.isPending && <QiLoader caption={messages.loader.script} />}
      {casesQuery.isError && (
        <LoadErrorAlert
          message={messages.testDesign.loadError}
          onRetry={casesQuery.refetch}
          isRetrying={casesQuery.isFetching}
        />
      )}
      {casesQuery.isPending && (
        <Box sx={cardGridSx}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={SKELETON_HEIGHT} />
          ))}
        </Box>
      )}
      {casesQuery.isSuccess && testCases.length === 0 && (
        <EmptyStateCard
          title={messages.testDesign.noCasesTitle}
          message={messages.testDesign.noCases}
          accent={NAV_ACCENTS.testCases}
        />
      )}
      {testCases.length > 0 && (
        <Box sx={cardGridSx}>
          {testCases.map((testCase) => (
            <TestCaseCard
              key={testCase.id}
              testCase={testCase}
              busy={busy}
              onStatus={(next) => review.mutate({ id: testCase.id, status: next })}
              onEdit={() => setEditing(testCase)}
              onGenerateScript={() => generateScript.mutate(testCase.id)}
            />
          ))}
        </Box>
      )}
      <TestCaseFormDialog testCase={editing} onClose={() => setEditing(null)} />
    </>
  );
}
