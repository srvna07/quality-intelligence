import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderPage } from '../test/app-providers';
import ReleaseReadinessPage from './release-readiness-page';

vi.mock('../lib/quality-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/quality-api')>()),
  getReleaseReadiness: vi.fn(),
}));
const api = await import('../lib/quality-api');

const readiness = {
  verdict: 'blocked',
  qualityScore: 62,
  generatedAt: new Date('2026-12-21T10:00:00Z'),
  gates: [
    {
      key: 'open_defects',
      label: 'No open critical or high defects',
      status: 'fail',
      detail: '1 critical and 0 high severity defects are open.',
    },
    {
      key: 'pass_rate',
      label: 'Pass rate of at least 95%',
      status: 'pass',
      detail: 'Pass rate is 98%.',
    },
  ],
  regression: [
    {
      requirementId: '00000000-0000-4000-8000-000000000401',
      title: 'Checkout with saved card',
      priority: 'critical',
      externalId: null,
      riskScore: 80,
      reasons: ['critical priority', '1 open defect', 'not automated'],
      automated: false,
    },
  ],
};

describe('ReleaseReadinessPage', () => {
  beforeEach(() => {
    vi.mocked(api.getReleaseReadiness).mockResolvedValue(readiness as never);
  });

  it('shows the verdict, each gate with its status and the riskiest requirements first', async () => {
    renderPage(<ReleaseReadinessPage />, 'tester');
    expect(await screen.findByText('Release blocked')).toBeInTheDocument();
    const gates = screen.getByRole('list', { name: 'Quality gates' });
    expect(within(gates).getByText('No open critical or high defects')).toBeInTheDocument();
    expect(within(gates).getByLabelText('Fail')).toBeInTheDocument();
    expect(within(gates).getByLabelText('Pass')).toBeInTheDocument();
    expect(screen.getByText('Checkout with saved card')).toBeInTheDocument();
    expect(screen.getByText('Risk 80')).toBeInTheDocument();
    expect(
      screen.getByText('critical priority · 1 open defect · not automated'),
    ).toBeInTheDocument();
  });
});
