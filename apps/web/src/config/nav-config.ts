import { lazy, type ComponentType } from 'react';
import type { SvgIconComponent } from '@mui/icons-material';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import BugReportOutlined from '@mui/icons-material/BugReportOutlined';
import AssignmentTurnedInOutlined from '@mui/icons-material/AssignmentTurnedInOutlined';
import RocketLaunchOutlined from '@mui/icons-material/RocketLaunchOutlined';
import HubOutlined from '@mui/icons-material/HubOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import RouteOutlined from '@mui/icons-material/RouteOutlined';
import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import CodeOutlined from '@mui/icons-material/CodeOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import ManageSearchOutlined from '@mui/icons-material/ManageSearchOutlined';
import PlayCircleOutlined from '@mui/icons-material/PlayCircleOutlined';
import PsychologyOutlined from '@mui/icons-material/PsychologyOutlined';
import { NAV_ITEMS } from '@quality-intelligence/shared/tokens';
import type { NavItem, NavItemKey } from '@quality-intelligence/shared/tokens';
const ApprovalsPage = lazy(() => import('../pages/approvals-page'));
const ReleaseReadinessPage = lazy(() => import('../pages/release-readiness-page'));
const AiActivityPage = lazy(() => import('../pages/ai-activity-page'));
const DefectsPage = lazy(() => import('../pages/defects-page'));
const InsightsPage = lazy(() => import('../pages/insights-page'));
const IntegrationsPage = lazy(() => import('../pages/integrations-page'));
const TraceabilityPage = lazy(() => import('../pages/traceability-page'));
const UsersPage = lazy(() => import('../pages/users-page'));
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
  insights: { icon: InsightsOutlined, page: InsightsPage },
  releaseReadiness: { icon: RocketLaunchOutlined, page: ReleaseReadinessPage },
  approvals: { icon: AssignmentTurnedInOutlined, page: ApprovalsPage },
  traceability: { icon: RouteOutlined, page: TraceabilityPage },
  defects: { icon: BugReportOutlined, page: DefectsPage },
  integrations: { icon: HubOutlined, page: IntegrationsPage },
  aiActivity: { icon: SmartToyOutlined, page: AiActivityPage },
  users: { icon: PeopleOutlined, page: UsersPage },
};

export const navEntries: readonly NavEntry[] = NAV_ITEMS.map((item) => ({
  ...item,
  ...navViews[item.key],
}));
