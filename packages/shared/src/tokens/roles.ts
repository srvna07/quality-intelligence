export const USER_ROLES = ['admin', 'qa_lead', 'tester'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  qa_lead: 'QA lead',
  tester: 'Tester',
};

export const PERMISSIONS = {
  projectsManage: 'projects.manage',
  projectsDelete: 'projects.delete',
  skillsManage: 'skills.manage',
  reviewApprove: 'review.approve',
  auditRead: 'audit.read',
  usersManage: 'users.manage',
} as const;
export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  admin: Object.values(PERMISSIONS),
  qa_lead: [PERMISSIONS.projectsManage, PERMISSIONS.skillsManage, PERMISSIONS.reviewApprove],
  tester: [],
};

export const hasPermission = (role: UserRole, permission: Permission) =>
  ROLE_PERMISSIONS[role].includes(permission);

export const ROLE_MESSAGES = {
  forbidden: 'Your role does not allow this action.',
} as const;
