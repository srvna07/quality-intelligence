import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../test/render';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AcceptInvitationPage from './accept-invitation-page';

vi.mock('../lib/rbac-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/rbac-api')>()),
  previewInvitation: vi.fn(),
  acceptInvitation: vi.fn(),
}));
const api = await import('../lib/rbac-api');
const TOKEN = 'a'.repeat(43);

const renderAt = (path: string) =>
  renderWithProviders(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcceptInvitationPage />
    </QueryClientProvider>,
    path,
  );

describe('AcceptInvitationPage', () => {
  it('shows the invitation and creates the account', async () => {
    vi.mocked(api.previewInvitation).mockResolvedValue({
      organizationName: 'Acme',
      inviterName: 'Dana Lee',
      email: 'sam@example.com',
      firstName: 'Sam',
      lastName: null,
      roleName: 'Organisation Member',
      projects: [{ name: 'Checkout', roleName: 'QA Engineer' }],
      expiresAt: new Date('2026-12-24T10:00:00Z'),
    });
    vi.mocked(api.acceptInvitation).mockResolvedValue({ email: 'sam@example.com' });
    renderAt(`/accept-invitation?token=${TOKEN}`);
    expect(await screen.findByText('Dana Lee invited you to join Acme.')).toBeInTheDocument();
    expect(screen.getByText('Checkout (QA Engineer)')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Last name/), 'Hill');
    await userEvent.type(screen.getByLabelText(/Choose a password/), 'Welcome-Password-1');
    await userEvent.type(screen.getByLabelText(/Repeat the password/), 'Welcome-Password-1');
    await userEvent.click(screen.getByRole('button', { name: 'Join and continue to sign in' }));
    await waitFor(() =>
      expect(vi.mocked(api.acceptInvitation).mock.calls[0]?.[0]).toEqual({
        token: TOKEN,
        firstName: 'Sam',
        lastName: 'Hill',
        password: 'Welcome-Password-1',
      }),
    );
    expect(await screen.findByText(/You are in/)).toBeInTheDocument();
  });

  it('asks for the link when the token is missing', async () => {
    renderAt('/accept-invitation');
    expect(
      await screen.findByText('This page needs the link from your invitation email.'),
    ).toBeInTheDocument();
  });
});
