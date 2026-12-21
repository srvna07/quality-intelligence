import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { toastBus } from './toast-bus';

/**
 * Runs an AI job (or any slow call), then refreshes the listed queries and reports the outcome.
 * Errors show as a toast with the server's message, so nothing fails silently.
 */
export function useAiAction<TArgs, TResult>(
  action: (args: TArgs) => Promise<TResult>,
  options: { invalidate?: QueryKey[]; success?: string | ((result: TResult) => string) } = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: async (result) => {
      await Promise.all(
        (options.invalidate ?? []).map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      const message =
        typeof options.success === 'function' ? options.success(result) : options.success;
      if (message) toastBus.emit(message, 'success');
    },
    onError: (error: unknown) => {
      toastBus.emit(error instanceof Error ? error.message : 'Something went wrong.', 'error');
    },
  });
}
