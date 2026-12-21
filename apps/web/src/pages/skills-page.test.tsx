import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderPage } from '../test/app-providers';
import SkillsPage from './skills-page';

vi.mock('../lib/skills-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/skills-api')>()),
  listSkills: vi.fn(),
  getSkillDashboard: vi.fn(),
  listSkillTools: vi.fn(),
  getSkillEvaluation: vi.fn(),
  previewSkillRouting: vi.fn(),
}));
const api = await import('../lib/skills-api');

const usage = { executions: 0, succeeded: 0, failed: 0, lastUsedAt: null };
const base = {
  isActive: true,
  activeVersion: 1,
  latestVersion: 1,
  updatedAt: new Date('2026-12-21T10:00:00Z'),
  category: null,
  scope: 'shared',
  projectId: null,
  isProtected: true,
  tools: [],
  pendingReview: false,
  qualityScore: 95,
  usage,
};
const skills = [
  {
    ...base,
    id: '00000000-0000-4000-8000-000000000601',
    slug: 'boundary-value-analysis',
    kind: 'knowledge',
    name: 'Boundary Value Analysis',
    description: 'Values at the edges of ranges.',
    domain: 'test-design',
    stages: ['test-case-generation'],
    agents: ['test-designer'],
    usage: { ...usage, executions: 4, succeeded: 4 },
  },
  {
    ...base,
    id: '00000000-0000-4000-8000-000000000602',
    slug: 'owasp-api-security-testing',
    kind: 'knowledge',
    name: 'OWASP API Security Testing',
    description: 'API authorisation checks.',
    domain: 'security',
    stages: ['test-case-generation'],
    agents: ['test-designer'],
    pendingReview: true,
  },
];

describe('SkillsPage', () => {
  beforeEach(() => {
    vi.mocked(api.listSkills).mockResolvedValue(skills as never);
    vi.mocked(api.getSkillDashboard).mockResolvedValue({
      total: 2,
      active: 2,
      inactive: 0,
      byKind: [{ kind: 'knowledge', count: 2 }],
      byDomain: [
        { domain: 'test-design', count: 1 },
        { domain: 'security', count: 1 },
      ],
      executions30d: 4,
      successRate: 100,
      topUsed: [{ id: skills[0].id, name: 'Boundary Value Analysis', count: 4 }],
      recentlyUpdated: [],
      needsReview: [
        {
          id: skills[1].id,
          name: 'OWASP API Security Testing',
          reason: 'A version is waiting for review',
        },
      ],
    } as never);
    vi.mocked(api.listSkillTools).mockResolvedValue([
      {
        id: 'k6',
        name: 'Grafana k6',
        status: 'not_installed',
        detail: 'k6 is not on the server PATH',
      },
    ] as never);
    vi.mocked(api.getSkillEvaluation).mockResolvedValue({
      skills: 2,
      cases: 3,
      passed: 3,
      averageQuality: 95,
      failures: [],
    } as never);
    vi.mocked(api.previewSkillRouting).mockResolvedValue({
      stage: 'test-case-generation',
      agent: 'test-designer',
      considered: 40,
      promptChars: 1800,
      selected: [
        {
          id: skills[0].id,
          slug: 'boundary-value-analysis',
          name: 'Boundary Value Analysis',
          domain: 'test-design',
          score: 9.5,
          reasons: ['Mentions "between"'],
          requiredBy: null,
          tools: [{ id: 'pytest', name: 'pytest', status: 'available', detail: '' }],
        },
      ],
    } as never);
  });

  it('shows the dashboard, groups skills by domain and filters them', async () => {
    renderPage(<SkillsPage />, 'qa_lead');
    expect(await screen.findByRole('heading', { name: /Test design/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Security (1)' })).toBeInTheDocument();
    expect(screen.getByText('3 of 3 routing samples pick their skill')).toBeInTheDocument();
    expect(screen.getByText('Grafana k6: Not installed')).toBeInTheDocument();
    expect(screen.getAllByText('Waiting for review').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'New skill' })).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Search skills'), 'owasp');
    expect(screen.queryByRole('heading', { name: /Test design/ })).toBeNull();
    expect(screen.getAllByText('OWASP API Security Testing').length).toBeGreaterThan(0);
  });

  it('hides management actions from testers', async () => {
    renderPage(<SkillsPage />, 'tester');
    await screen.findByRole('heading', { name: /Test design/ });
    expect(screen.queryByRole('button', { name: 'New skill' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Import' })).toBeNull();
  });

  it('previews which skills an AI step would load for an input', async () => {
    renderPage(<SkillsPage />, 'tester');
    await userEvent.click(await screen.findByRole('button', { name: 'Test routing' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Input'), 'Quantity between 1 and 10');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Show skills' }));
    expect(await within(dialog).findByText('Mentions "between"')).toBeInTheDocument();
    expect(within(dialog).getByText('pytest: Available')).toBeInTheDocument();
    expect(api.previewSkillRouting).toHaveBeenCalledWith({
      stage: 'test-case-generation',
      text: 'Quantity between 1 and 10',
    });
  });
});
