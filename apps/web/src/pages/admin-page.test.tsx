import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  PERMISSION_CATALOG,
  PERMISSION_KEYS,
  SYSTEM_ORG_ROLES,
  SYSTEM_PROJECT_ROLES,
} from '@quality-intelligence/shared/tokens';
import type { Role } from '@quality-intelligence/shared/types';
import { renderPage } from '../test/app-providers';
import AdminPage from './admin-page';

vi.mock('../lib/rbac-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/rbac-api')>()),
  getOrganizationSummary: vi.fn(),
  listRoles: vi.fn(),
  listPermissions: vi.fn(),
  createRole: vi.fn(),
  listEmployees: vi.fn(),
  listInvitations: vi.fn(),
  createInvitation: vi.fn(),
  getEmailSettings: vi.fn(),
  listEmailDeliveries: vi.fn(),
  saveEmailSettings: vi.fn(),
}));
vi.mock('../lib/projects-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/projects-api')>()),
  listProjects: vi.fn(),
}));
const api = await import('../lib/rbac-api');
const projectsApi = await import('../lib/projects-api');

const role = (
  key: string,
  scope: 'organization' | 'project',
  name: string,
  permissions: readonly string[],
): Role => ({
  id: `00000000-0000-4000-8000-${String(Math.abs(key.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 1e12).padStart(12, '0')}`,
  key,
  name,
  description: null,
  scope,
  isSystem: true,
  isActive: true,
  permissions: [...permissions],
  memberCount: 1,
  invitationCount: 0,
  updatedAt: new Date('2026-12-21T10:00:00Z'),
});
const roles = [
  role(
    'org-owner',
    'organization',
    'Organisation Owner',
    SYSTEM_ORG_ROLES['org-owner'].permissions,
  ),
  role(
    'org-member',
    'organization',
    'Organisation Member',
    SYSTEM_ORG_ROLES['org-member'].permissions,
  ),
  role('qa-engineer', 'project', 'QA Engineer', SYSTEM_PROJECT_ROLES['qa-engineer'].permissions),
];
const catalogue = PERMISSION_KEYS.map((key) => ({ key, ...PERMISSION_CATALOG[key] }));

describe('AdminPage', () => {
  beforeEach(() => {
    vi.mocked(api.listRoles).mockResolvedValue(roles);
    vi.mocked(api.listPermissions).mockResolvedValue(catalogue);
    vi.mocked(api.listEmployees).mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 25 });
    vi.mocked(api.listInvitations).mockResolvedValue([]);
    vi.mocked(projectsApi.listProjects).mockResolvedValue([]);
    vi.mocked(api.getEmailSettings).mockResolvedValue({
      configured: true,
      host: 'smtp.gmail.com',
      port: 587,
      security: 'starttls',
      username: 'qa@example.com',
      fromEmail: 'qa@example.com',
      fromName: 'QA',
      hasPassword: true,
      lastTestAt: null,
      lastTestStatus: null,
      lastTestError: null,
      updatedAt: new Date('2026-12-21T10:00:00Z'),
    });
    vi.mocked(api.listEmailDeliveries).mockResolvedValue([]);
  });

  it('shows an owner every section', async () => {
    renderPage(<AdminPage />, 'admin', '/admin/roles');
    const tabs = await screen.findByRole('tablist', { name: 'Administration' });
    const labels = within(tabs)
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(labels).toEqual([
      'Organisation overview',
      'Employees',
      'Roles',
      'Permissions',
      'Projects and members',
      'Invitations',
      'Email configuration',
      'Access control',
      'Audit logs',
    ]);
    expect(await screen.findByText('Organisation roles')).toBeInTheDocument();
  });

  it('shows a lead only what their permissions allow', async () => {
    renderPage(<AdminPage />, 'qa_lead', '/admin/employees');
    const tabs = await screen.findByRole('tablist', { name: 'Administration' });
    const labels = within(tabs)
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(labels).toEqual([
      'Organisation overview',
      'Employees',
      'Projects and members',
      'Access control',
    ]);
    expect(screen.queryByRole('button', { name: 'Add employee' })).not.toBeInTheDocument();
  });

  it('refuses people without administration permissions', async () => {
    renderPage(<AdminPage />, 'tester', '/admin/employees');
    expect(
      await screen.findByText('You do not have permission to open this part of administration.'),
    ).toBeInTheDocument();
  });

  it('creates a custom role from the permission matrix', async () => {
    vi.mocked(api.createRole).mockResolvedValue(roles[2]);
    renderPage(<AdminPage />, 'admin', '/admin/roles');
    await userEvent.click(await screen.findByRole('button', { name: 'Create role' }));
    await userEvent.type(screen.getByLabelText(/^Name/), 'Release manager');
    await userEvent.click(screen.getByLabelText('Select all: Dashboard and reports'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.createRole).toHaveBeenCalledWith({
        name: 'Release manager',
        description: '',
        scope: 'project',
        permissions: ['dashboard:view', 'quality-insights:view', 'reports:export', 'reports:view'],
      }),
    );
  });

  it('invites someone with the default organisation role', async () => {
    vi.mocked(api.createInvitation).mockResolvedValue({
      invitation: {} as never,
      delivered: true,
      deliveryError: null,
    });
    renderPage(<AdminPage />, 'admin', '/admin/invitations');
    await userEvent.click(await screen.findByRole('button', { name: 'Invite people' }));
    await userEvent.type(screen.getByLabelText(/Email address/), 'new@example.com');
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Invite people' }));
    await waitFor(() =>
      expect(vi.mocked(api.createInvitation).mock.calls[0]?.[0]).toMatchObject({
        email: 'new@example.com',
        orgRoleId: roles[1].id,
        projects: [],
      }),
    );
  });

  it('keeps the saved SMTP password unless a new one is typed', async () => {
    vi.mocked(api.saveEmailSettings).mockResolvedValue({} as never);
    renderPage(<AdminPage />, 'admin', '/admin/email');
    expect(
      await screen.findByText('A password is saved. Leave empty to keep it.'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() =>
      expect(api.saveEmailSettings).toHaveBeenCalledWith(
        expect.objectContaining({ host: 'smtp.gmail.com', port: 587, password: undefined }),
      ),
    );
  });
});
