import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { notifyError } from '../errors/notify-error';
import { endSession, sessionQueryKey } from '../session/session-cache';
import { ApiError } from './api-request';

const MAX_RETRIES = 1;

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status < 500) {
    return false;
  }
  return failureCount < MAX_RETRIES;
}

interface QueryClientOptions {
  retry?: false | typeof shouldRetry;
}

export function createQueryClient({ retry = shouldRetry }: QueryClientOptions = {}) {
  const handleError = (error: unknown) => {
    if (!(error instanceof ApiError) || error.status !== 401) {
      return;
    }
    if (!queryClient.getQueryData(sessionQueryKey)) {
      return;
    }
    endSession(queryClient);
    notifyError(error);
  };

  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
    defaultOptions: {
      queries: { retry },
      mutations: { retry: false },
    },
  });

  return queryClient;
}
