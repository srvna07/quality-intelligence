import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import {
  REVIEW_STATUS_ACCENTS,
  SCENARIO_TYPE_LABELS,
  type ReviewStatus,
} from '@quality-intelligence/shared/tokens';
import type { TestScenario } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { ReviewActions } from './review-actions';
import { AiLabel, PriorityChip, StatusChip } from './review-chips';
import {
  bulletListSx,
  cardTitleSx,
  chipRowSx,
  reviewCardSx,
  sectionLabelSx,
} from './test-design-styles';

export interface ScenarioCardProps {
  scenario: TestScenario;
  busy: boolean;
  onStatus: (status: ReviewStatus) => void;
  onEdit: () => void;
  onGenerateCases: () => void;
  onOpenCases: () => void;
}

export function ScenarioCard({
  scenario,
  busy,
  onStatus,
  onEdit,
  onGenerateCases,
  onOpenCases,
}: ScenarioCardProps) {
  return (
    <Paper elevation={0} sx={reviewCardSx(REVIEW_STATUS_ACCENTS[scenario.status])}>
      <Box sx={chipRowSx}>
        <StatusChip status={scenario.status} />
        <PriorityChip priority={scenario.priority} />
        <Chip size="small" variant="outlined" label={SCENARIO_TYPE_LABELS[scenario.type]} />
        <AiLabel origin={scenario.origin} />
      </Box>
      <Typography variant="subtitle1" component="h3" sx={cardTitleSx}>
        {scenario.title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {scenario.description}
      </Typography>
      {scenario.coveredCriteria.length > 0 && (
        <Box>
          <Typography variant="body2" sx={sectionLabelSx}>
            {messages.testDesign.coveredCriteria}
          </Typography>
          <Box component="ul" sx={bulletListSx}>
            {scenario.coveredCriteria.map((criterion) => (
              <li key={criterion}>
                <Typography variant="body2">{criterion}</Typography>
              </li>
            ))}
          </Box>
        </Box>
      )}
      <Box sx={chipRowSx}>
        {scenario.status === 'approved' && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<FactCheckOutlined />}
            onClick={onGenerateCases}
            disabled={busy}
          >
            {scenario.testCaseCount > 0
              ? messages.testDesign.regenerateCases
              : messages.testDesign.generateCases}
          </Button>
        )}
        {scenario.testCaseCount > 0 && (
          <Button size="small" onClick={onOpenCases}>
            {messages.testDesign.viewCases(scenario.testCaseCount)}
          </Button>
        )}
      </Box>
      <ReviewActions
        status={scenario.status}
        disabled={busy}
        onStatus={onStatus}
        onEdit={onEdit}
        approvePermission="scenarios:approve"
      />
    </Paper>
  );
}
