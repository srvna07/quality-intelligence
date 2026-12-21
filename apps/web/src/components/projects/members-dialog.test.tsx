import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Project, Role } from '@quality-intelligence/shared/types';
import { renderPage } from '../../test/app-providers';
import { MembersDialog } from './members-dialog';

const role = (id: string, key: string, name: string, permissions: string[]): Role => ({
  id,
  key,
  name,
  description: `${name} description`,
  scope: 'project',
  isSystem: true,
  isActive: true,
  permissions,
  memberCount: 0,
  invitationCount: 0,
  updatedAt: new Date('2026-12-20T10:00:00Z'),
});
const engineer = role('00000000-0000-4000-8000-000000000701', 'qa-engineer', 'QA Engineer', [
  'requirements:view',
  'test-runs:execute',
]);
const viewer = role('00000000-0000-4000-8000-000000000702', 'viewer', 'Viewer', [
  'requirements:view',
]);

const sam = {
  userId: '00000000-0000-4000-8000-000000000601',
  email: 'sam@example.com',
  firstName: 'Sam',
  lastName: 'Lee',
  role: { id: engineer.id, key: engineer.key, name: engineer.name },
  active: true,
  addedAt: new Date('2026-12-20T10:00:00Z'),
};
const ana = {
  userId: '00000000-0000-4000-8000-000000000602',
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Lee',
  department: 'QA',
  designation: null,
};

vi.mock('../../lib/projects-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/projects-api')>()),
  listProjectMembers: vi.fn(),
  listMemberCandidates: vi.fn(),
  listProjectRoles: vi.fn(),
  addProjectMembers: vi.fn(),
  changeProjectMemberRole: vi.fn(),
  removeProjectMember: vi.fn(),
}));
const api = await import('../../lib/projects-api');

const project = { id: '00000000-0000-4000-8000-000000000600', name: 'Storefront' } as Project;

describe('MembersDialog', () => {
  beforeEach(() => {
    vi.mocked(api.listProjectMembers).mockResolvedValue([sam]);
    vi.mocked(api.listMemberCandidates).mockResolvedValue([ana]);
    vi.mocked(api.listProjectRoles).mockResolvedValue([engineer, viewer]);
    vi.mocked(api.addProjectMembers).mockResolvedValue([sam]);
    vi.mocked(api.changeProjectMemberRole).mockResolvedValue([sam]);
    vi.mocked(api.removeProjectMember).mockResolvedValue([]);
  });

  it('adds people with a project role after showing what the role allows', async () => {
    renderPage(<MembersDialog project={project} onClose={() => undefined} />, 'qa_lead');
    expect(await screen.findByText('Members of Storefront')).toBeInTheDocument();
    expect(await screen.findByText('Sam Lee')).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Add a person'));
    await userEvent.click(await screen.findByText('Ana Lee (ana@example.com)'));
    expect(await screen.findByText(/What this role allows: QA Engineer/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(api.addProjectMembers).toHaveBeenCalledWith(project.id, [ana.userId], engineer.id),
    );
  });

  it("changes a member's role and removes members", async () => {
    renderPage(<MembersDialog project={project} onClose={() => undefined} />, 'qa_lead');
    const select = await screen.findByLabelText('Project role Sam Lee');
    await waitFor(() => expect(api.listProjectRoles).toHaveBeenCalled());
    await userEvent.click(within(select.parentElement as HTMLElement).getByRole('combobox'));
    await userEvent.click(await screen.findByRole('option', { name: 'Viewer' }));
    await waitFor(() =>
      expect(api.changeProjectMemberRole).toHaveBeenCalledWith(project.id, sam.userId, viewer.id),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove from project Sam Lee' }));
    await waitFor(() =>
      expect(api.removeProjectMember).toHaveBeenCalledWith(project.id, sam.userId),
    );
  });
});
