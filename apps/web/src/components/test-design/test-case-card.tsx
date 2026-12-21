import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import CodeOutlined from '@mui/icons-material/CodeOutlined';
import { REVIEW_STATUS_ACCENTS, type ReviewStatus } from '@quality-intelligence/shared/tokens';
import type { TestCase } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { TestCaseReview } from '../quality/test-case-review';
import { ReviewActions } from './review-actions';
import { AiLabel, PriorityChip, StatusChip } from './review-chips';
import {
  bulletListSx,
  cardTitleSx,
  chipRowSx,
  reviewCardSx,
  sectionLabelSx,
  stepListSx,
  stepNumberSx,
  stepRowSx,
} from './test-design-styles';

export interface TestCaseCardProps {
  testCase: TestCase;
  busy: boolean;
  onStatus: (status: ReviewStatus) => void;
  onEdit: () => void;
  onGenerateScript?: () => void;
}

export function TestCaseCard({
  testCase,
  busy,
  onStatus,
  onEdit,
  onGenerateScript,
}: TestCaseCardProps) {
  return (
    <Paper elevation={0} sx={reviewCardSx(REVIEW_STATUS_ACCENTS[testCase.status])}>
      <Box sx={chipRowSx}>
        <StatusChip status={testCase.status} />
        <PriorityChip priority={testCase.priority} />
        <AiLabel origin={testCase.origin} />
        {testCase.tags.map((tag) => (
          <Chip key={tag} size="small" variant="outlined" label={tag} />
        ))}
      </Box>
      <Typography variant="subtitle1" component="h3" sx={cardTitleSx}>
        {testCase.title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {testCase.objective}
      </Typography>
      {testCase.preconditions.length > 0 && (
        <Box>
          <Typography variant="body2" sx={sectionLabelSx}>
            {messages.testDesign.preconditions}
          </Typography>
          <Box component="ul" sx={bulletListSx}>
            {testCase.preconditions.map((item) => (
              <li key={item}>
                <Typography variant="body2">{item}</Typography>
              </li>
            ))}
          </Box>
        </Box>
      )}
      <Box>
        <Typography variant="body2" sx={sectionLabelSx}>
          {messages.testDesign.steps}
        </Typography>
        <Box component="ol" sx={stepListSx}>
          {testCase.steps.map((step, index) => (
            <Box component="li" key={`${index}-${step.action}`} sx={stepRowSx}>
              <Box sx={stepNumberSx}>{index + 1}</Box>
              <Typography variant="body2">{step.action}</Typography>
              <Typography variant="body2" color="text.secondary">
                {step.expectedResult}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
      {testCase.testData.length > 0 && (
        <Box sx={chipRowSx}>
          {testCase.testData.map((item) => (
            <Chip key={item.field} size="small" label={`${item.field}: ${item.value}`} />
          ))}
        </Box>
      )}
      {testCase.status === 'approved' && onGenerateScript && (
        <Box sx={chipRowSx}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<CodeOutlined />}
            onClick={onGenerateScript}
            disabled={busy}
          >
            {messages.testDesign.generateScript}
          </Button>
        </Box>
      )}
      <TestCaseReview testCaseId={testCase.id} />
      <ReviewActions status={testCase.status} disabled={busy} onStatus={onStatus} onEdit={onEdit} />
    </Paper>
  );
}
