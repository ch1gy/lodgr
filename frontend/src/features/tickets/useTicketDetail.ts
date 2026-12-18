import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tickets as ticketsApi } from '../../api/tickets';
import type { PaginatedTickets, TicketWithThread } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { toast } from '../../shared/ui/toast';
import { extractApiError } from '../../utils/format';
import type { TicketAction } from '../../utils/ticketTransitions';

export function useTicketDetail(id: string) {
  const queryClient = useQueryClient();
  const query = useQuery<TicketWithThread>({
    queryKey: ['ticket', id],
    queryFn: () => ticketsApi.get(id),
    enabled: id !== '',
    refetchInterval: 30_000,
    refetchOnWindowFocus: false,
    placeholderData: () => {
      for (const [, page] of queryClient.getQueriesData<PaginatedTickets>({ queryKey: ['tickets'] })) {
        const hit = page?.tickets.find((t) => t.id === id);
        if (hit) return { ...hit, thread: [] };
      }
      return undefined;
    },
  });
  return query;
}

export function useTicketNotes(id: string) {
  const { isDesk } = useAuth();
  return useQuery({
    queryKey: ['notes', id],
    queryFn: () => ticketsApi.listNotes(id),
    enabled: id !== '' && isDesk,
    refetchOnWindowFocus: false,
  });
}

export function useTransition(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: TicketAction) => {
      switch (action) {
        case 'ack':
          return ticketsApi.ack(id);
        case 'pend':
          return ticketsApi.pend(id);
        case 'close':
          return ticketsApi.close(id);
        case 'reopen':
          return ticketsApi.reopen(id);
      }
    },
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not change the status'), tone: 'error' }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      void queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
  });
}
