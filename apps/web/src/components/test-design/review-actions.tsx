import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HighlightOff from '@mui/icons-material/HighlightOff';
import Undo from '@mui/icons-material/Undo';
import { PERMISSIONS, type ReviewStatus } from '@quality-intelligence/shared/tokens';
import { messages } from '../../config/messages';
import { useAuthUser } from '../../store';
import { reviewActionsSx } from './test-design-styles';

export interface ReviewActionsProps {
  status: ReviewStatus;
  disabled: boolean;
  onStatus: (status: ReviewStatus) => void;
  onEdit: () => void;
}

export function ReviewActions({ status, disabled, onStatus, onEdit }: ReviewActionsProps) {
  const { can } = useAuthUser();
  const canReview = can(PERMISSIONS.reviewApprove);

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
