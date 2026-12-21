import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HighlightOff from '@mui/icons-material/HighlightOff';
import Undo from '@mui/icons-material/Undo';
import { type PermissionKey, type ReviewStatus } from '@quality-intelligence/shared/tokens';
import { messages } from '../../config/messages';
import { useAuthUser } from '../../store';
import { reviewActionsSx } from './test-design-styles';

export interface ReviewActionsProps {
  status: ReviewStatus;
  disabled: boolean;
  onStatus: (status: ReviewStatus) => void;
  onEdit: () => void;
  /** Scenarios and test cases have their own approval permission. */
  approvePermission?: PermissionKey;
}

export function ReviewActions({
  status,
  disabled,
  onStatus,
  onEdit,
  approvePermission = 'test-cases:approve',
}: ReviewActionsProps) {
  const { can } = useAuthUser();
  const canReview = can(approvePermission);

  return (
    <Box sx={reviewActionsSx}>
      <Button size="small" startIcon={<EditOutlined />} onClick={onEdit} disabled={disabled}>
        {messages.common.edit}
      </Button>
      {canReview && status === 'draft' && (
        <>
          <Button
            size="small"
            color="error"
            startIcon={<HighlightOff />}
            onClick={() => onStatus('rejected')}
            disabled={disabled}
          >
            {messages.review.reject}
          </Button>
          <Button
            size="small"
            variant="contained"
            color="success"
            startIcon={<CheckCircleOutline />}
            onClick={() => onStatus('approved')}
            disabled={disabled}
          >
            {messages.review.approve}
          </Button>
        </>
      )}
      {canReview && status !== 'draft' && (
        <Button
          size="small"
          startIcon={<Undo />}
          onClick={() => onStatus('draft')}
          disabled={disabled}
        >
          {messages.review.reopen}
        </Button>
      )}
    </Box>
  );
}
