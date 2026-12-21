import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import type { TypedUseSelectorHook } from 'react-redux';
import { PROJECT_CONTEXT_STORAGE_KEY } from '@quality-intelligence/shared/tokens';
import { saveStored } from '../lib/browser-storage';
import authReducer from './slices/auth-slice';
import projectContextReducer from './slices/project-context-slice';
import projectAccessReducer from './slices/project-access-slice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    projectContext: projectContextReducer,
    projectAccess: projectAccessReducer,
  },
});

let savedProjectContext = store.getState().projectContext;
store.subscribe(() => {
  const { projectContext } = store.getState();
  if (projectContext !== savedProjectContext) {
    savedProjectContext = projectContext;
    saveStored(PROJECT_CONTEXT_STORAGE_KEY, projectContext);
  }
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

export { useAuthUser } from './use-auth-user';
