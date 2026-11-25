import type { QueryClient } from '@tanstack/react-query';

export const sessionQueryKey = ['session'] as const;

export function endSession(queryClient: QueryClient) {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionQueryKey[0] });
  queryClient.setQueryData(sessionQueryKey, null);
}
