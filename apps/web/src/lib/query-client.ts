import { MutationCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from './api-client';
import { toastBus } from './toast-bus';

const QUERY_MAX_RETRIES = 2;
const SERVER_ERROR_STATUS = 500;

export const shouldRetryQuery = (failureCount: number, error: Error) =>
  failureCount < QUERY_MAX_RETRIES &&
  !(error instanceof ApiError && error.status < SERVER_ERROR_STATUS);

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { successMessage?: string };
  }
}

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetryQuery } },
  mutationCache: new MutationCache({
    onSuccess: (_data, _variables, _context, mutation) => {
      const message = mutation.meta?.successMessage;
      if (message) toastBus.emit(message);
    },
  }),
});
