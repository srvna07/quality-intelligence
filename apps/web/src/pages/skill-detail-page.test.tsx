import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderPage } from '../test/app-providers';
import SkillDetailPage from './skill-detail-page';

vi.mock('../lib/skills-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/skills-api')>()),
  getSkill: vi.fn(),
  listSkillVersions: vi.fn(),
  getSkillUsage: vi.fn(),
  getSkillQuality: vi.fn(),
  reviewSkillVersion: vi.fn(),
}));
// The unsaved-changes prompt needs a data router; these tests use a plain one.
vi.mock('../components/unsaved-changes-prompt', () => ({ UnsavedChangesPrompt: () => null }));
const api = await import('../lib/skills-api');

const SKILL_ID = '00000000-0000-4000-8000-000000000701';
const skill = {
  id: SKILL_ID,
  slug: 'boundary-value-analysis',
  kind: 'knowledge',
  name: 'Boundary Value Analysis',
  description: 'Values at the edges of ranges.',
  isActive: true,
  activeVersion: 1,
  latestVersion: 2,
  updatedAt: new Date('2026-12-21T10:00:00Z'),
  domain: 'test-design',
  category: 'Specification-based techniques',
  scope: 'shared',
  projectId: null,
  isProtected: true,
  stages: ['test-case-generation'],
  agents: ['test-designer'],
  tools: ['pytest'],
  pendingReview: true,
  qualityScore: 96,
  usage: { executions: 2, succeeded: 1, failed: 1, lastUsedAt: new Date('2026-12-21T09:00:00Z') },
  activeVersionId: '00000000-0000-4000-8000-000000000702',
  content: '---\nname: Boundary Value Analysis\ndescription: x\n---\n# Boundary Value Analysis',
  keywords: ['boundary', 'limit'],
  standards: ['ISTQB Foundation Level'],
  inputs: ['Business rules'],
  dependsOn: [
    {
      slug: 'equivalence-partitioning',
      name: 'Equivalence Partitioning',
      id: null,
      available: true,
    },
  ],
  usedBy: [],
  toolAvailability: [
    { id: 'pytest', name: 'pytest', status: 'available', detail: 'Installed in the test runner' },
  ],
};
const versions = [
  {
    id: '00000000-0000-4000-8000-000000000703',
    skillId: SKILL_ID,
    version: 2,
    content: skill.content,
    outputSchema: null,
    changeNote: 'step size',
    status: 'pending_review',
    createdByName: 'Lee Lead',
    reviewedByName: null,
    reviewedAt: null,
    reviewNote: null,
    createdAt: new Date('2026-12-21T10:30:00Z'),
  },
  {
    id: '00000000-0000-4000-8000-000000000702',
    skillId: SKILL_ID,
    version: 1,
    content: skill.content,
    outputSchema: null,
    changeNote: 'Seeded from the skills folder',
    status: 'approved',
    createdByName: null,
    reviewedByName: null,
    reviewedAt: null,
    reviewNote: null,
    createdAt: new Date('2026-12-20T10:30:00Z'),
  },
];

const renderDetail = (role: 'admin' | 'qa_lead') =>
  renderPage(
    <Routes>
      <Route path="/skills/:skillId" element={<SkillDetailPage />} />
    </Routes>,
    role,
    `/skills/${SKILL_ID}`,
  );

describe('SkillDetailPage', () => {
  beforeEach(() => {
    vi.mocked(api.getSkill).mockResolvedValue(skill as never);
    vi.mocked(api.listSkillVersions).mockResolvedValue(versions as never);
    vi.mocked(api.reviewSkillVersion).mockResolvedValue({
      ...skill,
      pendingReview: false,
    } as never);
    vi.mocked(api.getSkillUsage).mockResolvedValue({
      stats: skill.usage,
      recent: [
        {
          id: '00000000-0000-4000-8000-000000000704',
          skillId: SKILL_ID,
          version: 1,
          stage: 'test-case-generation',
          role: 'supporting',
          status: 'failed',
          score: 9.2,
          reasons: ['Mentions "between"'],
          aiJobId: null,
          projectId: null,
          createdAt: new Date('2026-12-21T09:00:00Z'),
        },
      ],
    } as never);
    vi.mocked(api.getSkillQuality).mockResolvedValue({
      skillId: SKILL_ID,
      score: 96,
      level: 'ready',
      sections: [{ name: 'Method', present: true }],
      issues: [],
      findings: [],
      evaluations: [
        {
          stage: 'test-case-generation',
          input: 'Quantity between 1 and 10',
          selected: true,
          rank: 1,
        },
      ],
    } as never);
  });

  it('shows where the skill applies, its tools, usage and quality', async () => {
    renderDetail('admin');
    expect(await screen.findByText('Test designer')).toBeInTheDocument();
    expect(screen.getByText('Installed in the test runner')).toBeInTheDocument();
    expect(screen.getByText('Equivalence Partitioning')).toBeInTheDocument();
    expect(
      screen.getByText('A newer version is waiting for an admin to review it.'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Usage' }));
    expect(
      await screen.findByText('Test case generation · Supporting skill · v1'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Quality' }));
    expect(await screen.findByText('Picked (rank 1)')).toBeInTheDocument();
    expect(screen.getByText('No issues found.')).toBeInTheDocument();
  });

  it('lets admins approve a version waiting for review', async () => {
    renderDetail('admin');
    await userEvent.click(await screen.findByRole('tab', { name: 'Version history' }));
    expect(await screen.findByText(/by Lee Lead/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(api.reviewSkillVersion).toHaveBeenCalledWith(SKILL_ID, versions[0].id, 'approve');
  });

  it('does not offer review to QA leads and explains that their edits need approval', async () => {
    renderDetail('qa_lead');
    expect(
      await screen.findByText(
        'This skill ships with the platform. Edits from non-admins wait for an admin to approve them.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Version history' }));
    await screen.findByText(/by Lee Lead/);
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });
});
