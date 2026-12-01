import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { messages } from '../config/messages';
import { renderWithProviders } from '../test/render';
import { LoadErrorAlert } from './load-error-alert';

describe('LoadErrorAlert', () => {
  it('shows the error and retries on demand', async () => {
    const onRetry = vi.fn();
    renderWithProviders(
      <LoadErrorAlert message="Could not load runs." onRetry={onRetry} isRetrying={false} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load runs.');
    await userEvent.click(screen.getByRole('button', { name: messages.errors.retry }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('disables the button while a retry is in flight', () => {
    renderWithProviders(
      <LoadErrorAlert message="Could not load runs." onRetry={vi.fn()} isRetrying />,
    );

    expect(screen.getByRole('button', { name: messages.errors.retrying })).toBeDisabled();
  });
});
