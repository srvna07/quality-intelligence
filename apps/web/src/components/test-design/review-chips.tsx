import Chip from '@mui/material/Chip';
import AutoAwesome from '@mui/icons-material/AutoAwesome';
import {
  AI_GENERATED_LABEL,
  PRIORITY_ACCENTS,
  PRIORITY_LABELS,
  REVIEW_STATUS_ACCENTS,
  REVIEW_STATUS_LABELS,
  type ContentOrigin,
  type RequirementPriority,
  type ReviewStatus,
} from '@quality-intelligence/shared/tokens';
import { toneChipSx } from '../tone-chip-styles';

export function StatusChip({ status }: { status: ReviewStatus }) {
  return (
    <Chip
      size="small"
      label={REVIEW_STATUS_LABELS[status]}
      sx={toneChipSx(REVIEW_STATUS_ACCENTS[status])}
    />
  );
}

export function PriorityChip({ priority }: { priority: RequirementPriority }) {
  return (
    <Chip
      size="small"
      label={PRIORITY_LABELS[priority]}
      sx={toneChipSx(PRIORITY_ACCENTS[priority])}
    />
  );
}

export function AiLabel({ origin }: { origin: ContentOrigin }) {
  if (origin !== 'ai') return null;
  return (
    <Chip
      size="small"
      variant="outlined"
      icon={<AutoAwesome fontSize="small" />}
      label={AI_GENERATED_LABEL}
    />
  );
}
