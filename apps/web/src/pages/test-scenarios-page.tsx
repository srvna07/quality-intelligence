import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Skeleton from '@mui/material/Skeleton';
import AutoAwesome from '@mui/icons-material/AutoAwesome';
import DoneAll from '@mui/icons-material/DoneAll';
import {
  NAV_ACCENTS,
  NAV_LABELS,
  TEST_CASES_ROUTE,
  type ReviewStatus,
} from '@quality-intelligence/shared/tokens';
import type { TestScenario } from '@quality-intelligence/shared/types';
import { EmptyStateCard } from '../components/empty-state-card';
import { PageHeader } from '../components/page-header';
import { AnalysisCard } from '../components/test-design/analysis-card';
import { GenerationProgress } from '../components/test-design/generation-progress';
import { RequirementPicker } from '../components/test-design/requirement-picker';
import { ScenarioCard } from '../components/test-design/scenario-card';
import { ScenarioFormDialog } from '../components/test-design/scenario-form-dialog';
import { toolbarSx } from '../components/test-design/test-design-styles';
import { messages } from '../config/messages';
import { TEST_DESIGN_PARAMS } from '../config/routes';
import { getApiErrorMessage } from '../lib/form-errors';
import {
  analysisQueryKey,
  generateScenarios,
  generateTestCases,
  getLatestAnalysis,
  listScenarios,
  scenariosQueryKey,
  setScenarioStatus,
} from '../lib/test-design-api';
import { useAppSelector } from '../store';
import { cardGridSx, pageAlertSx } from './list-page-styles';

const SKELETON_COUNT = 3;
const SKELETON_HEIGHT = 180;

export default function TestScenariosPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requirementId = searchParams.get(TEST_DESIGN_PARAMS.requirement);
  const [refreshAnalysis, setRefreshAnalysis] = useState(false);
  const [editing, setEditing] = useState<TestScenario | null>(null);

  const query = { requirementId: requirementId ?? undefined };
  const scenariosQuery = useQuery({
    queryKey: scenariosQueryKey(projectId, query),
    queryFn: () => listScenarios(query),
    enabled: Boolean(requirementId),
  });
  const analysisQuery = useQuery({
    queryKey: analysisQueryKey(requirementId ?? ''),
    queryFn: () => getLatestAnalysis(requirementId ?? ''),
    enabled: Boolean(requirementId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['scenarios'] });
    queryClient.invalidateQueries({ queryKey: ['test-cases'] });
  };

  const generate = useMutation({
    meta: { successMessage: messages.toasts.scenariosGeneratedShort },
    mutationFn: () => generateScenarios(requirementId ?? '', refreshAnalysis),
    onSuccess() {
      invalidate();
      queryClient.invalidateQueries({ queryKey: analysisQueryKey(requirementId ?? '') });
    },
  });
  const review = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReviewStatus }) =>
      setScenarioStatus(id, status),
    onSuccess: invalidate,
  });
  const approveAll = useMutation({
    meta: { successMessage: messages.toasts.approved },
    mutationFn: (ids: string[]) => Promise.all(ids.map((id) => setScenarioStatus(id, 'approved'))),
    onSuccess: invalidate,
  });
  const openCases = (scenarioId: string) =>
    navigate({
      pathname: TEST_CASES_ROUTE,
      search: new URLSearchParams({
        ...(requirementId && { [TEST_DESIGN_PARAMS.requirement]: requirementId }),
        [TEST_DESIGN_PARAMS.scenario]: scenarioId,
      }).toString(),
    });
  const generateCases = useMutation({
    meta: { successMessage: messages.toasts.casesGenerated },
    mutationFn: generateTestCases,
    onSuccess(_cases, scenarioId) {
      invalidate();
      openCases(scenarioId);
    },
  });

  const scenarios = scenariosQuery.data ?? [];
  const drafts = scenarios.filter((scenario) => scenario.status === 'draft');
  const busy = review.isPending || approveAll.isPending || generateCases.isPending;
  const actionError =
    getApiErrorMessage(generate.error) ??
    getApiErrorMessage(review.error) ??
    getApiErrorMessage(approveAll.error) ??
    getApiErrorMessage(generateCases.error);
  const selectRequirement = (id: string | null) =>
    setSearchParams(id ? { [TEST_DESIGN_PARAMS.requirement]: id } : {});

  return (
    <>
      <PageHeader
        title={NAV_LABELS.testScenarios}
        subtitle={messages.testDesign.scenariosSubtitle}
      />
      <Box sx={toolbarSx}>
        <RequirementPicker value={requirementId} onChange={selectRequirement} />
        <FormControlLabel
          control={
            <Checkbox
              checked={refreshAnalysis}
              onChange={(event) => setRefreshAnalysis(event.target.checked)}
            />
          }
          label={messages.testDesign.refreshAnalysis}
        />
        <Button
          variant="contained"
          startIcon={<AutoAwesome />}
          disabled={!requirementId || generate.isPending}
          onClick={() => generate.mutate()}
        >
          {scenarios.length > 0 ? messages.testDesign.regenerate : messages.testDesign.generate}
        </Button>
        {drafts.length > 1 && (
          <Button
            startIcon={<DoneAll />}
            disabled={busy}
            onClick={() => approveAll.mutate(drafts.map((scenario) => scenario.id))}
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
      {generate.isPending && <GenerationProgress steps={messages.testDesign.scenarioSteps} />}
      {generateCases.isPending && <GenerationProgress steps={messages.testDesign.caseSteps} />}

      {!requirementId && (
        <EmptyStateCard
          title={messages.testDesign.pickRequirementTitle}
          message={messages.testDesign.pickRequirement}
          accent={NAV_ACCENTS.testScenarios}
        />
      )}
      {analysisQuery.data && <AnalysisCard analysis={analysisQuery.data} />}
      {requirementId && scenariosQuery.isPending && (
        <Box sx={cardGridSx}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={SKELETON_HEIGHT} />
          ))}
        </Box>
      )}
      {requirementId &&
        scenariosQuery.isSuccess &&
        scenarios.length === 0 &&
        !generate.isPending && <Alert severity="info">{messages.testDesign.noScenarios}</Alert>}
      {scenarios.length > 0 && (
        <Box sx={cardGridSx}>
          {scenarios.map((scenario) => (
            <ScenarioCard
              key={scenario.id}
              scenario={scenario}
              busy={busy}
              onStatus={(status) => review.mutate({ id: scenario.id, status })}
              onEdit={() => setEditing(scenario)}
              onGenerateCases={() => generateCases.mutate(scenario.id)}
              onOpenCases={() => openCases(scenario.id)}
            />
          ))}
        </Box>
      )}
      <ScenarioFormDialog scenario={editing} onClose={() => setEditing(null)} />
    </>
  );
}
