import type { TicketStatus } from '../api/types';

export type TicketAction = 'ack' | 'pend' | 'close' | 'reopen';

export function allowedActions(status: TicketStatus): Record<TicketAction, boolean> {
  return {
    ack: status === 'open' || status === 'pending',
    pend: status === 'open' || status === 'acknowledged',
    close: status === 'acknowledged',
    reopen: status === 'closed',
  };
}

export function resolveSteps(status: TicketStatus): TicketAction[] {
  if (status === 'closed') return [];
  return status === 'acknowledged' ? ['close'] : ['ack', 'close'];
}
