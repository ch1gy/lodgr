import { useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { admin } from '../../api/admin';
import { tickets as ticketsApi } from '../../api/tickets';
import type { TicketResponse } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { PAGE_SIZE } from './ticketModel';

export function useTicketPage(page: number) {
  return useQuery({
    queryKey: ['tickets', page, PAGE_SIZE],
    queryFn: () => ticketsApi.list(page, PAGE_SIZE),
    refetchInterval: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useClientNames(): (ticket: Pick<TicketResponse, 'client_id'>) => string {
  const { isDesk, profile } = useAuth();
  const clientsQ = useQuery({
    queryKey: ['clients'],
    queryFn: () => admin.listClients(),
    enabled: isDesk,
    staleTime: 5 * 60_000,
  });
  const names = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of clientsQ.data ?? []) map[c.id] = c.name;
    return map;
  }, [clientsQ.data]);
  return useCallback(
    (ticket) => (isDesk ? (names[ticket.client_id] ?? `#${ticket.client_id.slice(0, 8)}`) : (profile?.name ?? 'You')),
    [isDesk, names, profile?.name],
  );
}
