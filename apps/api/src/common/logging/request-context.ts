import { AsyncLocalStorage } from 'async_hooks';

export interface RequestContext {
  requestId: string;
  /** Set once the request is authenticated. */
  userId?: string;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export const currentRequestId = () => requestContext.getStore()?.requestId ?? null;

export const currentUserId = () => requestContext.getStore()?.userId ?? null;

export const setCurrentUserId = (userId: string) => {
  const store = requestContext.getStore();
  if (store) store.userId = userId;
};
