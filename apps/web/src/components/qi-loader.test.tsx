import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { messages } from '../config/messages';
import { renderWithProviders, withProviders } from '../test/render';
import { QiLoader } from './qi-loader';

describe('QiLoader', () => {
  it('announces a hidden loading label politely when there is no caption', () => {
    renderWithProviders(<QiLoader />);
    const status = screen.getByRole('status');

    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent(messages.loader.label);
  });

  it('shows the caption instead of the hidden label', () => {
    renderWithProviders(<QiLoader variant="fullscreen" caption={messages.loader.session} />);

    expect(screen.getByRole('status')).toHaveTextContent(messages.loader.session);
    expect(screen.queryByText(messages.loader.label)).not.toBeInTheDocument();
  });

  it('renders nothing when it starts inactive', () => {
    renderWithProviders(<QiLoader active={false} />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('fades out and unmounts when it stops being active', async () => {
    const { rerender } = renderWithProviders(<QiLoader variant="fullscreen" />);
    expect(screen.getByRole('status')).toBeInTheDocument();

    rerender(withProviders(<QiLoader variant="fullscreen" active={false} />));

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  });
});
