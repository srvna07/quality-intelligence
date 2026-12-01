import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Location } from 'react-router-dom';
import { LOGIN_ROUTE } from '@quality-intelligence/shared/tokens';
import { messages } from '../config/messages';
import { useAuthUser } from '../store';
import { QiLoader } from './qi-loader';

export interface RedirectState {
  from?: Location;
}

export function ProtectedRoute() {
  const { isLoggedIn, isRestoring } = useAuthUser();
  const location = useLocation();

  if (!isRestoring && !isLoggedIn) {
    const state: RedirectState = { from: location };
    return <Navigate to={LOGIN_ROUTE} replace state={state} />;
  }
  return (
    <>
      {!isRestoring && <Outlet />}
      <QiLoader variant="fullscreen" caption={messages.loader.session} active={isRestoring} />
    </>
  );
}
