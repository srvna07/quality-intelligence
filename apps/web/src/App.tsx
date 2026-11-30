import { Navigate, Route, Routes } from 'react-router-dom';
import { DASHBOARD_ROUTE, HOME_ROUTE, LOGIN_ROUTE } from '@quality-intelligence/shared/tokens';
import { AppLayout } from './components/layout/app-layout';
import { ProtectedRoute } from './components/protected-route';
import { SessionRestore } from './components/session-restore';
import { navEntries } from './config/nav-config';
import { CATCH_ALL_PATH } from './config/routes';
import LoginPage from './pages/login-page';

export default function App() {
  return (
    <>
      <SessionRestore />
      <Routes>
        <Route path={LOGIN_ROUTE} element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            {navEntries.map(({ key, route, page: Page }) => (
              <Route key={key} path={route} element={<Page />} />
            ))}
          </Route>
        </Route>
        <Route path={HOME_ROUTE} element={<Navigate to={DASHBOARD_ROUTE} replace />} />
        <Route path={CATCH_ALL_PATH} element={<Navigate to={HOME_ROUTE} replace />} />
      </Routes>
    </>
  );
}
