import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderPage } from '../test/app-providers';
import AiActivityPage from './ai-activity-page';

vi.mock('../lib/quality-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/quality-api')>()),
  getAiStatus: vi.fn(),
  listAiJobs: vi.fn(),
  setAiBudget: vi.fn(),
}));
const api = await import('../lib/quality-api');

describe('AiActivityPage', () => {
  beforeEach(() => {
    vi.mocked(api.getAiStatus).mockResolvedValue({
      configured: true,
      gateway: 'reachable',
      model: 'qi-default',
      models: ['qi-default', 'qi-fallback'],
      checkedAt: new Date(),
    });
    vi.mocked(api.listAiJobs).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 25,
      totals: {
        jobs: 3,
        failed: 1,
        llmCalls: 5,
        promptTokens: 900,
        completionTokens: 100,
        llmRetries: 2,
        costUsd: 0.0012,
      },
      budget: { monthlyTokenLimit: 2000, source: 'project', usedThisMonth: 1000 },
    });
    vi.mocked(api.setAiBudget).mockResolvedValue({
      monthlyTokenLimit: 5000,
      source: 'project',
      usedThisMonth: 1000,
    });
  });

  it('shows cost, retries and the monthly budget, and lets a lead change the budget', async () => {
    renderPage(<AiActivityPage />, 'qa_lead');
    expect(await screen.findByText('1,000 of 2,000 tokens used this month')).toBeInTheDocument();
    expect(screen.getByText('$0.0012')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Monthly AI budget' })).toHaveAttribute(
      'aria-valuenow',
      '50',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Change budget' }));
    const dialog = await screen.findByRole('dialog');
    const field = within(dialog).getByLabelText('Tokens per month');
    await userEvent.clear(field);
    await userEvent.type(field, '5000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(vi.mocked(api.setAiBudget).mock.calls[0]?.[0]).toBe(5000));
  });

  it('hides the budget control from testers', async () => {
    renderPage(<AiActivityPage />, 'tester');
    await screen.findByText('1,000 of 2,000 tokens used this month');
    expect(screen.queryByRole('button', { name: 'Change budget' })).toBeNull();
  });
});
