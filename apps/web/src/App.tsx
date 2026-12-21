import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import {
  ACCEPT_INVITATION_ROUTE,
  ACCOUNT_ROUTE,
  ADMIN_ROUTE,
  HOME_ROUTE,
  LOGIN_ROUTE,
  SELECT_PROJECT_ROUTE,
  SKILLS_ROUTE,
  TEST_RUNNER_ROUTE,
  TEST_SCRIPTS_ROUTE,
} from '@quality-intelligence/shared/tokens';
import { AppLayout } from './components/layout/app-layout';
import { ProtectedRoute } from './components/protected-route';
import { RequireProjectContext } from './components/require-project-context';
import { SessionRestore } from './components/session-restore';
import { navEntries } from './config/nav-config';
import { CATCH_ALL_PATH } from './config/routes';
const AccountPage = lazy(() => import('./pages/account-page'));
const AcceptInvitationPage = lazy(() => import('./pages/accept-invitation-page'));
const AdminPage = lazy(() => import('./pages/admin-page'));
const LoginPage = lazy(() => import('./pages/login-page'));
const SelectProjectPage = lazy(() => import('./pages/select-project-page'));
const SkillDetailPage = lazy(() => import('./pages/skill-detail-page'));
const TestRunDetailPage = lazy(() => import('./pages/test-run-detail-page'));
const TestScriptDetailPage = lazy(() => import('./pages/test-script-detail-page'));
import { QiLoader } from './components/qi-loader';

export default function App() {
  return (
    <>
      <SessionRestore />
      <Suspense fallback={<QiLoader variant="fullscreen" />}>
        <Routes>
          <Route path={LOGIN_ROUTE} element={<LoginPage />} />
          <Route path={ACCEPT_INVITATION_ROUTE} element={<AcceptInvitationPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path={SELECT_PROJECT_ROUTE} element={<SelectProjectPage />} />
            <Route element={<RequireProjectContext />}>
              <Route element={<AppLayout />}>
                {navEntries.map(({ key, route, page: Page }) => (
                  <Route key={key} path={route} element={<Page />} />
                ))}
                <Route path={`${SKILLS_ROUTE}/:skillId`} element={<SkillDetailPage />} />
                <Route
                  path={`${TEST_SCRIPTS_ROUTE}/:scriptId`}
                  element={<TestScriptDetailPage />}
                />
                <Route path={`${TEST_RUNNER_ROUTE}/:runId`} element={<TestRunDetailPage />} />
                <Route path={`${ADMIN_ROUTE}/:section`} element={<AdminPage />} />
                <Route path={ACCOUNT_ROUTE} element={<AccountPage />} />
              </Route>
            </Route>
          </Route>
          <Route path={HOME_ROUTE} element={<Navigate to={SELECT_PROJECT_ROUTE} replace />} />
          <Route path={CATCH_ALL_PATH} element={<Navigate to={HOME_ROUTE} replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
