import { useEffect, useState } from 'react';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { messages } from '../config/messages';
import { FormDialog } from './form-dialog';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  isPending: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
  onClose: () => void;
  confirmText?: string;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  isPending,
  errorMessage,
  onConfirm,
  onClose,
  confirmText,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (open) setTyped('');
  }, [open]);

  const matches = !confirmText || typed.trim() === confirmText;

  return (
    <FormDialog
      open={open}
      title={title}
      isPending={isPending}
      errorMessage={errorMessage}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        if (matches) onConfirm();
      }}
      submitLabel={confirmLabel}
      submitColor="error"
      submitDisabled={!matches}
    >
      <Typography>{message}</Typography>
      {confirmText && (
        <TextField
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          label={messages.common.typeToConfirm(confirmText)}
          autoFocus
          autoComplete="off"
        />
      )}
    </FormDialog>
  );
}
