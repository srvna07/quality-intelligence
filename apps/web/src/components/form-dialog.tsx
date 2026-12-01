import type { FormEventHandler, ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { iconSizes } from '@quality-intelligence/shared';
import { messages } from '../config/messages';
import { formDialogFieldsSx, formDialogPaperSx } from './form-dialog-styles';

const FIELD_SELECTOR =
  'input:not([type="hidden"]):not([disabled]):not([readonly]), textarea:not([disabled]):not([readonly])';

const focusFirstField = (node: HTMLElement) => {
  if (node.contains(document.activeElement) && document.activeElement?.matches(FIELD_SELECTOR)) {
    return;
  }
  node.querySelector<HTMLElement>(FIELD_SELECTOR)?.focus();
};

export interface FormDialogProps {
  open: boolean;
  title: string;
  isPending: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
  submitLabel?: string;
  submitColor?: 'primary' | 'error';
  submitDisabled?: boolean;
  maxWidth?: 'sm' | 'md' | 'lg';
}

export function FormDialog({
  open,
  title,
  isPending,
  errorMessage,
  onClose,
  onSubmit,
  children,
  submitLabel = messages.common.save,
  submitColor = 'primary',
  submitDisabled = false,
  maxWidth = 'sm',
}: FormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={isPending ? undefined : onClose}
      fullWidth
      maxWidth={maxWidth}
      slotProps={{ paper: { sx: formDialogPaperSx }, transition: { onEntered: focusFirstField } }}
    >
      <Box component="form" noValidate onSubmit={onSubmit}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          <Box sx={formDialogFieldsSx}>
            {errorMessage && <Alert severity="error">{errorMessage}</Alert>}
            {children}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isPending}>
            {messages.common.cancel}
          </Button>
          <Button
            type="submit"
            variant="contained"
            color={submitColor}
            disabled={isPending || submitDisabled}
            startIcon={
              isPending ? <CircularProgress size={iconSizes.sm} color="inherit" /> : undefined
            }
          >
            {isPending ? messages.common.saving : submitLabel}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
