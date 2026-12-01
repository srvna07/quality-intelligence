import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { messages } from '../config/messages';
import { renderWithProviders } from '../test/render';
import { ConfirmDialog } from './confirm-dialog';

const baseProps = {
  open: true,
  title: 'Delete project',
  message: 'This cannot be undone.',
  confirmLabel: messages.common.delete,
  isPending: false,
  errorMessage: null,
};

describe('ConfirmDialog', () => {
  it('confirms immediately when no confirmation text is required', async () => {
    const onConfirm = vi.fn();
    renderWithProviders(<ConfirmDialog {...baseProps} onConfirm={onConfirm} onClose={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: messages.common.delete }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('keeps the action disabled until the confirmation text matches', async () => {
    const onConfirm = vi.fn();
    renderWithProviders(
      <ConfirmDialog
        {...baseProps}
        confirmText="Cricbuzz"
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    );
    const submit = screen.getByRole('button', { name: messages.common.delete });
    const input = screen.getByLabelText(messages.common.typeToConfirm('Cricbuzz'));

    expect(submit).toBeDisabled();
    await userEvent.type(input, 'Cricb');
    expect(submit).toBeDisabled();
    await userEvent.type(input, 'uzz');
    expect(submit).toBeEnabled();
    await userEvent.click(submit);

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('shows the error message and closes on cancel', async () => {
    const onClose = vi.fn();
    renderWithProviders(
      <ConfirmDialog
        {...baseProps}
        errorMessage="Server said no"
        onConfirm={vi.fn()}
        onClose={onClose}
      />,
    );

    expect(screen.getByText('Server said no')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: messages.common.cancel }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
