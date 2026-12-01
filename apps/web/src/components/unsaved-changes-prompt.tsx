import { useId } from 'react';
import { useBlocker } from 'react-router-dom';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { messages } from '../config/messages';
import { useUnsavedChangesGuard } from '../lib/use-unsaved-changes-guard';

export function UnsavedChangesPrompt({ when }: { when: boolean }) {
  useUnsavedChangesGuard(when);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when && currentLocation.pathname !== nextLocation.pathname,
  );
  const open = blocker.state === 'blocked';
  const titleId = useId();

  return (
    <Dialog open={open} onClose={() => blocker.reset?.()} aria-labelledby={titleId}>
      <DialogTitle id={titleId}>{messages.common.unsavedTitle}</DialogTitle>
      <DialogContent>
        <DialogContentText>{messages.common.unsavedMessage}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => blocker.reset?.()} autoFocus>
          {messages.common.stay}
        </Button>
        <Button color="error" onClick={() => blocker.proceed?.()}>
          {messages.common.leave}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
