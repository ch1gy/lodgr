import { tickets as ticketsApi } from '../../api/tickets';
import type { TicketStatus } from '../../api/types';

export async function resolveTicket(id: string, status: TicketStatus): Promise<void> {
  if (status === 'open' || status === 'pending') await ticketsApi.ack(id);
  await ticketsApi.close(id);
}

export interface BulkResult {
  done: number;
  failed: number;
}

export async function settleAll(tasks: Array<Promise<unknown>>): Promise<BulkResult> {
  const results = await Promise.allSettled(tasks);
  const failed = results.filter((r) => r.status === 'rejected').length;
  return { done: results.length - failed, failed };
}
