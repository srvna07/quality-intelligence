import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Project } from '@quality-intelligence/shared/types';
import { renderPage } from '../../test/app-providers';
import { MembersDialog } from './members-dialog';

const member = (id: string, email: string, firstName: string) => ({
  userId: id,
  email,
  firstName,
  lastName: 'Lee',
  role: 'tester' as const,
  active: true,
  addedAt: new Date('2026-12-20T10:00:00Z'),
});
const sam = member('00000000-0000-4000-8000-000000000601', 'sam@example.com', 'Sam');
const ana = member('00000000-0000-4000-8000-000000000602', 'ana@example.com', 'Ana');

vi.mock('../../lib/projects-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/projects-api')>()),
  listProjectMembers: vi.fn(),
  listMemberCandidates: vi.fn(),
  addProjectMember: vi.fn(),
  removeProjectMember: vi.fn(),
}));
const api = await import('../../lib/projects-api');

const project = { id: '00000000-0000-4000-8000-000000000600', name: 'Storefront' } as Project;

describe('MembersDialog', () => {
  beforeEach(() => {
    vi.mocked(api.listProjectMembers).mockResolvedValue([sam]);
    vi.mocked(api.listMemberCandidates).mockResolvedValue([ana]);
    vi.mocked(api.addProjectMember).mockResolvedValue([sam, ana]);
    vi.mocked(api.removeProjectMember).mockResolvedValue([]);
  });

  it('lists members and adds and removes people', async () => {
    renderPage(<MembersDialog project={project} onClose={() => undefined} />, 'qa_lead');
    expect(await screen.findByText('Members of Storefront')).toBeInTheDocument();
    expect(await screen.findByText('Sam Lee')).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Add a person'));
    await userEvent.click(await screen.findByText('Ana Lee (ana@example.com)'));
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(api.addProjectMember).toHaveBeenCalledWith(project.id, ana.userId));

    await userEvent.click(screen.getByRole('button', { name: 'Remove from project Sam Lee' }));
    await waitFor(() =>
      expect(api.removeProjectMember).toHaveBeenCalledWith(project.id, sam.userId),
    );
  });
});
