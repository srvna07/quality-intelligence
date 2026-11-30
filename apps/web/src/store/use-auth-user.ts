import { useSelector } from 'react-redux';
import type { RootState } from './index';

export function useAuthUser() {
  const token = useSelector((state: RootState) => state.auth.token);
  const user = useSelector((state: RootState) => state.auth.user);
  const isRestoring = useSelector((state: RootState) => state.auth.isRestoring);

  const isLoggedIn = token !== null;
  const displayName = user?.firstName.trim() || user?.email || '';

  return { isLoggedIn, isRestoring, displayName, user, token };
}
