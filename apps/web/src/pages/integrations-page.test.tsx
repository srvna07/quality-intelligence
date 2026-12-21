import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Integration } from '@quality-intelligence/shared/types';
import { TEST_PROJECT_ID, renderPage } from '../test/app-providers';
import IntegrationsPage from './integrations-page';

vi.mock('../lib/quality-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/quality-api')>();
  return {
    ...actual,
    listIntegrations: vi.fn(),
    testIntegration: vi.fn(),
    disconnectIntegration: vi.fn(),
    reconnectIntegration: vi.fn(),
    deleteIntegration: vi.fn(),
    listContainers: vi.fn(),
    testIntegrationDraft: vi.fn(),
    createIntegration: vi.fn(),
  };
});

const api = await import('../lib/quality-api');

const github: Integration = {
  id: '00000000-0000-4000-8000-000000000101',
  projectId: TEST_PROJECT_ID,
  provider: 'github',
  name: 'acme/shop',
  config: { owner: 'acme', repo: 'shop', bugLabels: ['bug'], syncLabels: [] },
  externalKey: 'acme/shop',
  hasToken: true,
  status: 'connected',
  statusMessage: null,
  accountName: 'octo-kim',
  lastCheckedAt: new Date('2026-12-20T10:00:00Z'),
  lastSyncedAt: new Date('2026-12-20T10:05:00Z'),
  lastSyncSummary: { fetched: 12, created: 10, updated: 2, skipped: 0, truncated: false },
  workItemCount: 12,
  webUrl: 'https://github.com/acme/shop',
  createdAt: new Date('2026-12-20T09:00:00Z'),
  updatedAt: new Date('2026-12-20T10:05:00Z'),
};

const azure: Integration = {
  ...github,
  id: '00000000-0000-4000-8000-000000000102',
  provider: 'azure_devops',
  name: 'contoso / Shop',
  config: { organizationUrl: 'https://dev.azure.com/contoso', azureProject: 'Shop' },
  externalKey: 'contoso/Shop',
  status: 'disconnected',
  hasToken: false,
  statusMessage: 'Disconnected by Kim',
  webUrl: 'https://dev.azure.com/contoso/Shop',
};

describe('IntegrationsPage', () => {
  beforeEach(() => {
    vi.mocked(api.listIntegrations).mockResolvedValue([github, azure]);
    vi.mocked(api.testIntegration).mockResolvedValue({
      ...github,
      statusMessage: 'Connected as octo-kim',
    } as never);
  });

  it('shows each integration with its status and only the actions that fit it', async () => {
    renderPage(<IntegrationsPage />);
    const githubCard = (await screen.findByText('acme/shop', { selector: 'h2' })).closest(
      '.MuiPaper-root',
    ) as HTMLElement;
    const azureCard = screen
      .getByText('contoso / Shop', { selector: 'h2' })
      .closest('.MuiPaper-root') as HTMLElement;

    expect(within(githubCard).getByText('Connected')).toBeInTheDocument();
    expect(within(githubCard).getByText('octo-kim')).toBeInTheDocument();
    expect(within(githubCard).getByRole('button', { name: 'Sync work items' })).toBeEnabled();
    expect(within(githubCard).getByRole('link', { name: 'Open in GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/acme/shop',
    );

    expect(within(azureCard).getByText('Disconnected')).toBeInTheDocument();
    expect(within(azureCard).getByRole('button', { name: 'Reconnect' })).toBeInTheDocument();
    expect(within(azureCard).queryByRole('button', { name: 'Sync work items' })).toBeNull();
  });

  it('tests a connection on request', async () => {
    renderPage(<IntegrationsPage />);
    const githubCard = (await screen.findByText('acme/shop', { selector: 'h2' })).closest(
      '.MuiPaper-root',
    ) as HTMLElement;
    await userEvent.click(within(githubCard).getByRole('button', { name: 'Test connection' }));
    await waitFor(() => expect(vi.mocked(api.testIntegration).mock.calls[0]?.[0]).toBe(github.id));
  });

  it('reconnects with a new token typed into a password field', async () => {
    vi.mocked(api.reconnectIntegration).mockResolvedValue({ ...azure, status: 'connected' });
    renderPage(<IntegrationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reconnect' }));
    const field = await screen.findByLabelText(/Access token/);
    expect(field).toHaveAttribute('type', 'password');
    await userEvent.type(field, 'new-pat');
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reconnect' }));
    await waitFor(() => expect(api.reconnectIntegration).toHaveBeenCalledWith(azure.id, 'new-pat'));
  });

  it('hides management actions from testers', async () => {
    renderPage(<IntegrationsPage />, 'tester');
    await screen.findByText('acme/shop', { selector: 'h2' });
    expect(screen.queryByRole('button', { name: 'Connect GitHub' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sync work items' })).toBeNull();
    expect(screen.getByText(/You can view integrations/)).toBeInTheDocument();
  });
});
