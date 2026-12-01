import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { SELECT_PROJECT_ROUTE } from '@quality-intelligence/shared/tokens';
import { useAppSelector } from '../store';
import type { RedirectState } from './protected-route';

export function RequireProjectContext() {
  const { projectId, environmentId } = useAppSelector((state) => state.projectContext);
  const location = useLocation();

  if (!projectId || !environmentId) {
    const state: RedirectState = { from: location };
    return <Navigate to={SELECT_PROJECT_ROUTE} replace state={state} />;
  }
  return <Outlet />;
}
