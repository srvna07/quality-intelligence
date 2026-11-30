import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Location } from 'react-router-dom';
import { LOGIN_ROUTE } from '@quality-intelligence/shared/tokens';
import { useAuthUser } from '../store';
import { PageLoader } from './page-loader';

export interface RedirectState {
  from?: Location;
}

export function ProtectedRoute() {
  const { isLoggedIn, isRestoring } = useAuthUser();
  const location = useLocation();

  if (isRestoring) return <PageLoader />;
  if (!isLoggedIn) {
    const state: RedirectState = { from: location };
    return <Navigate to={LOGIN_ROUTE} replace state={state} />;
  }
  return <Outlet />;
}
