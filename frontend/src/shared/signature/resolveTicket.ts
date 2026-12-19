import { tickets as ticketsApi } from '../../api/tickets';
import type { TicketStatus } from '../../api/types';

export type ResolveStep = 'ack' | 'close';

export function resolveSteps(status: TicketStatus): ResolveStep[] {
  if (status === 'closed') return [];
  if (status === 'acknowledged') return ['close'];
  return ['ack', 'close'];
}

export async function resolveTicket(id: string, status: TicketStatus): Promise<void> {
  for (const step of resolveSteps(status)) {
    if (step === 'ack') await ticketsApi.ack(id);
    else await ticketsApi.close(id);
  }
}
