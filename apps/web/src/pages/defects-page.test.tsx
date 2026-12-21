import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Defect, Integration } from '@quality-intelligence/shared/types';
import { TEST_PROJECT_ID, renderPage } from '../test/app-providers';
import DefectsPage from './defects-page';

vi.mock('../lib/quality-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/quality-api')>();
  return {
    ...actual,
    listDefects: vi.fn(),
    listIntegrations: vi.fn(),
    setDefectStatus: vi.fn(),
    findDuplicates: vi.fn(),
    raiseDefect: vi.fn(),
    linkDefect: vi.fn(),
    createDefect: vi.fn(),
  };
});

const api = await import('../lib/quality-api');

const baseDefect: Defect = {
  id: '00000000-0000-4000-8000-000000000201',
  projectId: TEST_PROJECT_ID,
  title: 'Checkout total ignores the discount code',
  summary: 'The total stays the same after applying SAVE10.',
  stepsToReproduce: ['Add an item to the cart', 'Apply SAVE10'],
  expectedResult: 'Total drops by 10%',
  actualResult: 'Total is unchanged',
  severity: 'high',
  priority: 'high',
  status: 'open',
  origin: 'ai',
  integrationId: null,
  integrationName: null,
  integrationProvider: null,
  externalId: null,
  externalUrl: null,
  raisedAt: null,
  runId: null,
  testCaseId: null,
  testCaseTitle: null,
  requirementId: null,
  requirementTitle: 'Apply discount codes',
  createdAt: new Date('2026-12-20T10:00:00Z'),
  updatedAt: new Date('2026-12-20T10:00:00Z'),
};

const tracker = {
  id: '00000000-0000-4000-8000-000000000301',
  provider: 'azure_devops',
  name: 'contoso / Shop',
  status: 'connected',
} as Integration;

describe('DefectsPage', () => {
  beforeEach(() => {
    vi.mocked(api.listDefects).mockResolvedValue([baseDefect]);
    vi.mocked(api.listIntegrations).mockResolvedValue([tracker]);
  });

  it('raises an approved defect in the chosen tracker', async () => {
    vi.mocked(api.raiseDefect).mockResolvedValue({
      ...baseDefect,
      externalId: '4711',
      externalUrl: 'https://dev.azure.com/contoso/Shop/_workitems/edit/4711',
    });
    renderPage(<DefectsPage />);
    await userEvent.click(await screen.findByRole('button', { name: baseDefect.title }));
    await userEvent.click(await screen.findByRole('button', { name: 'Raise bug' }));
    const dialog = await screen.findByRole('dialog', { name: 'Raise this bug' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Raise bug' }));
    await waitFor(() => expect(api.raiseDefect).toHaveBeenCalledWith(baseDefect.id, tracker.id));
  });

  it('asks for approval before a draft can be raised', async () => {
    vi.mocked(api.listDefects).mockResolvedValue([{ ...baseDefect, status: 'draft' }]);
    vi.mocked(api.setDefectStatus).mockResolvedValue(baseDefect);
    renderPage(<DefectsPage />);
    await userEvent.click(await screen.findByRole('button', { name: baseDefect.title }));
    expect(await screen.findByText('Approve the defect before raising it.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Raise bug' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.setDefectStatus).toHaveBeenCalledWith(baseDefect.id, 'open'));
  });

  it('shows duplicate candidates with their similarity', async () => {
    vi.mocked(api.findDuplicates).mockResolvedValue({
      integrationId: tracker.id,
      isLikelyDuplicate: true,
      summary: 'Bug 4100 describes the same discount failure.',
      searched: 7,
      candidates: [
        {
          key: '4100',
          source: 'remote',
          title: 'Discount not applied at checkout',
          url: 'https://dev.azure.com/contoso/Shop/_workitems/edit/4100',
          state: 'Active',
          similarity: 91,
          confidence: 'high',
          reason: 'Same steps and the same wrong total.',
        },
      ],
    });
    renderPage(<DefectsPage />);
    await userEvent.click(await screen.findByRole('button', { name: baseDefect.title }));
    await userEvent.click(await screen.findByRole('button', { name: 'Check duplicates' }));
    expect(await screen.findByText('91% similar')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Discount not applied at checkout' })).toHaveAttribute(
      'href',
      'https://dev.azure.com/contoso/Shop/_workitems/edit/4100',
    );
    expect(screen.getByText('Compared with 7 existing bugs.')).toBeInTheDocument();
  });

  it('keeps testers from approving or raising', async () => {
    renderPage(<DefectsPage />, 'tester');
    await userEvent.click(await screen.findByRole('button', { name: baseDefect.title }));
    await screen.findByRole('button', { name: 'Check duplicates' });
    expect(screen.queryByRole('button', { name: 'Raise bug' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mark resolved' })).toBeNull();
  });
});
