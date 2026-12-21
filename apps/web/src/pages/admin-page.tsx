import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import {
  ADMIN_ROUTE,
  ADMIN_SECTION_LABELS,
  ADMIN_SECTION_PERMISSIONS,
  ADMIN_SECTIONS,
  adminRoute,
  type AdminSection,
} from '@quality-intelligence/shared/tokens';
import { AccessSection } from '../components/admin/access-section';
import { EmailSection } from '../components/admin/email-section';
import { EmployeesSection } from '../components/admin/employees-section';
import { InvitationsSection } from '../components/admin/invitations-section';
import { OrganizationSection } from '../components/admin/organization-section';
import { PermissionsSection } from '../components/admin/permissions-section';
import { ProjectsSection } from '../components/admin/projects-section';
import { RolesSection } from '../components/admin/roles-section';
import { PageHeader } from '../components/page-header';
import { adminMessages } from '../config/admin-messages';
import { useAuthUser } from '../store';
import AuditLogPage from './audit-log-page';

const sectionFromPath = (pathname: string): AdminSection | null => {
  const segment = pathname.slice(ADMIN_ROUTE.length).split('/').filter(Boolean)[0];
  return ADMIN_SECTIONS.find((section) => section === segment) ?? null;
};

/**
 * Administration: one page with a tab per section. Each tab shows only with its permission;
 * the API enforces the same permissions on every call.
 */
export default function AdminPage() {
  const { can } = useAuthUser();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [inviteOpen, setInviteOpen] = useState(false);
  const allowed = ADMIN_SECTIONS.filter((section) => can(ADMIN_SECTION_PERMISSIONS[section]));
  const section = sectionFromPath(pathname);

  if (allowed.length === 0) {
    return (
      <>
        <PageHeader title={adminMessages.title} subtitle={adminMessages.subtitle} />
        <Alert severity="info">{adminMessages.noAccess}</Alert>
      </>
    );
  }
  if (!section) return <Navigate to={adminRoute(allowed[0])} replace />;

  const openInvite = () => {
    setInviteOpen(true);
    navigate(adminRoute('invitations'));
  };

  return (
    <>
      <PageHeader title={adminMessages.title} subtitle={adminMessages.subtitle} />
      <Tabs
        value={allowed.includes(section) ? section : false}
        onChange={(_event, value: AdminSection) => navigate(adminRoute(value))}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
        aria-label={adminMessages.title}
      >
        {allowed.map((value) => (
          <Tab key={value} value={value} label={ADMIN_SECTION_LABELS[value]} />
        ))}
      </Tabs>
      <Box>
        {!allowed.includes(section) && <Alert severity="info">{adminMessages.noAccess}</Alert>}
        {allowed.includes(section) && section === 'organization' && <OrganizationSection />}
        {allowed.includes(section) && section === 'employees' && (
          <EmployeesSection onInvite={can('employees:invite') ? openInvite : undefined} />
        )}
        {allowed.includes(section) && section === 'roles' && <RolesSection />}
        {allowed.includes(section) && section === 'permissions' && <PermissionsSection />}
        {allowed.includes(section) && section === 'projects' && <ProjectsSection />}
        {allowed.includes(section) && section === 'invitations' && (
          <InvitationsSection inviteOpen={inviteOpen} onInviteChange={setInviteOpen} />
        )}
        {allowed.includes(section) && section === 'email' && <EmailSection />}
        {allowed.includes(section) && section === 'access' && <AccessSection />}
        {allowed.includes(section) && section === 'audit' && <AuditLogPage embedded />}
      </Box>
    </>
  );
}
