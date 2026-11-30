import { useNavigate } from 'react-router-dom';
import { LOGIN_ROUTE } from '@quality-intelligence/shared/tokens';
import { useAppDispatch } from '../store';
import { clearAuth } from '../store/slices/auth-slice';
import { logout } from './auth-api';

export function useSignOut() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  return () => {
    logout().catch(() => undefined);
    dispatch(clearAuth());
    navigate(LOGIN_ROUTE, { replace: true });
  };
}
