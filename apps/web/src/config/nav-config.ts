import type { ComponentType } from 'react';
import type { SvgIconComponent } from '@mui/icons-material';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import CodeOutlined from '@mui/icons-material/CodeOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import PlayCircleOutlined from '@mui/icons-material/PlayCircleOutlined';
import { NAV_ITEMS } from '@quality-intelligence/shared/tokens';
import type { NavItem, NavItemKey } from '@quality-intelligence/shared/tokens';
import DashboardPage from '../pages/dashboard-page';
import RequirementsPage from '../pages/requirements-page';
import TestCasesPage from '../pages/test-cases-page';
import TestRunnerPage from '../pages/test-runner-page';
import TestScenariosPage from '../pages/test-scenarios-page';
import TestScriptsPage from '../pages/test-scripts-page';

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
};

export const navEntries: readonly NavEntry[] = NAV_ITEMS.map((item) => ({
  ...item,
  ...navViews[item.key],
}));
