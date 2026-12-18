import type { TicketStatus } from '../api/types';

export type TicketAction = 'ack' | 'pend' | 'close' | 'reopen';

export function availableTicketActions(status: TicketStatus): Record<TicketAction, boolean> {
  return {
    ack: status === 'open' || status === 'pending',
    pend: status === 'open' || status === 'acknowledged',
    close: status === 'acknowledged',
    reopen: status === 'closed',
  };
}

export function isTriageable(status: TicketStatus): boolean {
  return status !== 'closed';
}
