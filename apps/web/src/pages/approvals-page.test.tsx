import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderPage } from '../test/app-providers';
import ApprovalsPage from './approvals-page';

vi.mock('../lib/quality-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/quality-api')>()),
  getApprovals: vi.fn(),
}));
const api = await import('../lib/quality-api');

const queue = {
  counts: { scenario: 1, test_case: 0, script_fix: 0, defect: 1 },
  total: 2,
  items: [
    {
      kind: 'scenario',
      id: '00000000-0000-4000-8000-000000000501',
      title: 'Pay with a saved card',
      detail: 'For requirement: Checkout',
      origin: 'ai',
      createdAt: new Date('2026-12-21T10:00:00Z'),
      link: { route: '/test-scenarios', param: '00000000-0000-4000-8000-000000000502' },
    },
    {
      kind: 'defect',
      id: '00000000-0000-4000-8000-000000000503',
      title: 'Spinner never stops',
      detail: 'medium severity',
      origin: 'ai',
      createdAt: new Date('2026-12-21T09:00:00Z'),
      link: { route: '/defects', param: null },
    },
  ],
};

describe('ApprovalsPage', () => {
  beforeEach(() => {
    vi.mocked(api.getApprovals).mockResolvedValue(queue as never);
  });

  it('lists waiting items with links to where they are reviewed, and filters by type', async () => {
    renderPage(<ApprovalsPage />, 'tester');
    expect(await screen.findByText('Pay with a saved card')).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: 'Review' });
    expect(links[0]).toHaveAttribute(
      'href',
      '/test-scenarios?requirementId=00000000-0000-4000-8000-000000000502',
    );
    expect(links[1]).toHaveAttribute('href', '/defects');
    await userEvent.click(screen.getByRole('button', { name: 'Defect (1)' }));
    expect(screen.queryByText('Pay with a saved card')).toBeNull();
    expect(screen.getByText('Spinner never stops')).toBeInTheDocument();
  });
});
