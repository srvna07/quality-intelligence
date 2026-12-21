import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { UserRole } from '@quality-intelligence/shared/tokens';
import { store } from '../store';
import { clearAuth, setAuth } from '../store/slices/auth-slice';
import { selectProjectContext } from '../store/slices/project-context-slice';
import { withProviders } from './render';

export const TEST_PROJECT_ID = '00000000-0000-4000-8000-0000000000aa';

/** Renders a page with the Redux store, a fresh query client and a signed-in user. */
export function renderPage(ui: ReactElement, role: UserRole = 'admin', initialPath = '/') {
  store.dispatch(clearAuth());
  store.dispatch(
    setAuth({
      token: 'test-token',
      user: {
        id: '00000000-0000-4000-8000-0000000000bb',
        email: 'kim@example.com',
        firstName: 'Kim',
        lastName: 'Lee',
        role,
      },
    }),
  );
  store.dispatch(
    selectProjectContext({
      projectId: TEST_PROJECT_ID,
      environmentId: '00000000-0000-4000-8000-0000000000cc',
    }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        {withProviders(ui, initialPath)}
      </QueryClientProvider>
    </Provider>,
  );
}
