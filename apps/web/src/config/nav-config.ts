import { lazy, type ComponentType } from 'react';
import type { SvgIconComponent } from '@mui/icons-material';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import CodeOutlined from '@mui/icons-material/CodeOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import ManageSearchOutlined from '@mui/icons-material/ManageSearchOutlined';
import PlayCircleOutlined from '@mui/icons-material/PlayCircleOutlined';
import PsychologyOutlined from '@mui/icons-material/PsychologyOutlined';
import { NAV_ITEMS } from '@quality-intelligence/shared/tokens';
import type { NavItem, NavItemKey } from '@quality-intelligence/shared/tokens';
const AuditLogPage = lazy(() => import('../pages/audit-log-page'));
const DashboardPage = lazy(() => import('../pages/dashboard-page'));
const RequirementsPage = lazy(() => import('../pages/requirements-page'));
const SkillsPage = lazy(() => import('../pages/skills-page'));
const TestCasesPage = lazy(() => import('../pages/test-cases-page'));
const TestRunnerPage = lazy(() => import('../pages/test-runner-page'));
const TestScenariosPage = lazy(() => import('../pages/test-scenarios-page'));
const TestScriptsPage = lazy(() => import('../pages/test-scripts-page'));

interface NavView {
  icon: SvgIconComponent;
  page: ComponentType;
}

export type NavEntry = NavItem & NavView;

const navViews: Record<NavItemKey, NavView> = {
  dashboard: { icon: DashboardOutlined, page: DashboardPage },
  requirements: { icon: DescriptionOutlined, page: RequirementsPage },
  testScenarios: { icon: AccountTreeOutlined, page: TestScenariosPage },
  testCases: { icon: FactCheckOutlined, page: TestCasesPage },
  testScripts: { icon: CodeOutlined, page: TestScriptsPage },
  testRunner: { icon: PlayCircleOutlined, page: TestRunnerPage },
  skills: { icon: PsychologyOutlined, page: SkillsPage },
  auditLog: { icon: ManageSearchOutlined, page: AuditLogPage },
};

export const navEntries: readonly NavEntry[] = NAV_ITEMS.map((item) => ({
  ...item,
  ...navViews[item.key],
}));
