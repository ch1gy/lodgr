import { MutationCache, QueryClient } from '@tanstack/react-query';
import { extractApiError } from '../../utils/format';
import { emitToast } from '../../utils/toastBus';

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    mutationCache: new MutationCache({
      onError: (error, _vars, _ctx, mutation) => {
        if (mutation.options.onError || mutation.meta?.inlineError) return;
        emitToast({ kind: 'error', text: extractApiError(error, 'That action failed. Try again.') });
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

export const appQueryClient = createAppQueryClient();
