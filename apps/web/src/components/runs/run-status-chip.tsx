import Chip from '@mui/material/Chip';
import {
  RUN_STATUS_ACCENTS,
  RUN_STATUS_LABELS,
  type RunStatus,
} from '@quality-intelligence/shared/tokens';
import { toneChipSx } from '../tone-chip-styles';

export function RunStatusChip({ status }: { status: RunStatus }) {
  return (
    <Chip
      size="small"
      label={RUN_STATUS_LABELS[status]}
      sx={toneChipSx(RUN_STATUS_ACCENTS[status])}
    />
  );
}
