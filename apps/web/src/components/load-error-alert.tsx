import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { messages } from '../config/messages';

export interface LoadErrorAlertProps {
  message: string;
  onRetry: () => unknown;
  isRetrying: boolean;
}

export function LoadErrorAlert({ message, onRetry, isRetrying }: LoadErrorAlertProps) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={() => onRetry()} disabled={isRetrying}>
          {isRetrying ? messages.errors.retrying : messages.errors.retry}
        </Button>
      }
    >
      {message}
    </Alert>
  );
}
