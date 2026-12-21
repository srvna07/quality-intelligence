import type { Prisma } from '@prisma/client';
import type { Environment, Project } from '@quality-intelligence/shared/types';

export const environmentSelect = {
  id: true,
  projectId: true,
  name: true,
  baseUrl: true,
  testUsername: true,
  testPasswordEncrypted: true,
} satisfies Prisma.EnvironmentSelect;

export const projectSelect = {
  id: true,
  name: true,
  slug: true,
  key: true,
  status: true,
  organizationId: true,
  owner: { select: { id: true, firstName: true, lastName: true, email: true } },
  _count: { select: { members: true } },
  domain: true,
  description: true,
  environments: { select: environmentSelect, orderBy: { createdAt: 'asc' } },
} satisfies Prisma.ProjectSelect;

type EnvironmentRow = Prisma.EnvironmentGetPayload<{ select: typeof environmentSelect }>;
type ProjectRow = Prisma.ProjectGetPayload<{ select: typeof projectSelect }>;

export const toEnvironment = ({ testPasswordEncrypted, ...row }: EnvironmentRow): Environment => ({
  ...row,
  hasTestPassword: testPasswordEncrypted !== null,
});

export const toProject = ({ environments, owner, _count, ...row }: ProjectRow): Project => ({
  ...row,
  owner: owner
    ? { id: owner.id, name: `${owner.firstName} ${owner.lastName}`.trim(), email: owner.email }
    : null,
  memberCount: _count.members,
  environments: environments.map(toEnvironment),
});
