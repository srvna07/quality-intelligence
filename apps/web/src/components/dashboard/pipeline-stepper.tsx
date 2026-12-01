import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import ArrowForwardIos from '@mui/icons-material/ArrowForwardIos';
import {
  NAV_ACCENTS,
  NAV_LABELS,
  NAV_ROUTES,
  type NavItemKey,
} from '@quality-intelligence/shared/tokens';
import type { PipelineCounts } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import {
  pipelineArrowIconSx,
  pipelineArrowSx,
  pipelineSx,
  pipelineStepSx,
  stepCountSx,
} from './dashboard-styles';

interface PipelineStep {
  key: NavItemKey;
  count: (counts: PipelineCounts) => number;
  detail: (counts: PipelineCounts) => string;
}

const STEPS: PipelineStep[] = [
  {
    key: 'requirements',
    count: (counts) => counts.requirements,
    detail: () => messages.dashboard.stepTotal,
  },
  {
    key: 'testScenarios',
    count: (counts) => counts.scenarios,
    detail: (counts) => messages.dashboard.approved(counts.approvedScenarios),
  },
  {
    key: 'testCases',
    count: (counts) => counts.testCases,
    detail: (counts) => messages.dashboard.approved(counts.approvedTestCases),
  },
  {
    key: 'testScripts',
    count: (counts) => counts.scripts,
    detail: () => messages.dashboard.stepTotal,
  },
  { key: 'testRunner', count: (counts) => counts.runs, detail: () => messages.dashboard.stepRuns },
];

export function PipelineStepper({ counts }: { counts: PipelineCounts }) {
  const navigate = useNavigate();

  return (
    <Box component="nav" aria-label={messages.dashboard.pipelineLabel} sx={pipelineSx}>
      {STEPS.map((step, index) => (
        <Box key={step.key} sx={pipelineArrowSx}>
          <ButtonBase
            onClick={() => navigate(NAV_ROUTES[step.key])}
            sx={pipelineStepSx(NAV_ACCENTS[step.key])}
          >
            <Typography variant="caption">{NAV_LABELS[step.key]}</Typography>
            <Typography component="span" sx={stepCountSx}>
              {step.count(counts)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {step.detail(counts)}
            </Typography>
          </ButtonBase>
          {index < STEPS.length - 1 && (
            <ArrowForwardIos
              fontSize="small"
              color="disabled"
              aria-hidden
              sx={pipelineArrowIconSx}
            />
          )}
        </Box>
      ))}
    </Box>
  );
}
