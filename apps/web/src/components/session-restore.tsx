import { useEffect } from 'react';
import { refreshSession } from '../lib/auth-api';
import { useAppDispatch } from '../store';
import { clearAuth, setAuth } from '../store/slices/auth-slice';

export function SessionRestore() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    refreshSession()
      .then((session) => dispatch(setAuth(session)))
      .catch(() => dispatch(clearAuth()));
  }, [dispatch]);

  return null;
}
