import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';

import '@fontsource-variable/manrope';

import { store } from './store';
import App from './App';
import { ToastProvider } from './components/toast-provider';
import { queryClient } from './lib/query-client';
import { ColorModeProvider } from './theme/color-mode';
import { CATCH_ALL_PATH } from './config/routes';

// React Router 7 has the former v7_* future behaviours on by default.
const router = createBrowserRouter([
  {
    path: CATCH_ALL_PATH,
    element: (
      <ToastProvider>
        <App />
      </ToastProvider>
    ),
  },
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ColorModeProvider>
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </Provider>
    </ColorModeProvider>
  </React.StrictMode>,
);
