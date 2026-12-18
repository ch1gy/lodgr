import type { TicketResponse, TicketStatus } from '../../api/types';
import { dueTimestamp } from '../../utils/dueDate';

export type StatusFilter = 'all' | TicketStatus;
export type SortKey = 'newest' | 'sla' | 'status' | 'priority';

export const PAGE_SIZE = 50;

const STATUS_ORDER: Record<string, number> = { open: 0, acknowledged: 1, pending: 2, closed: 3 };
const PRIORITY_ORDER: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export function isUrgentTicket(ticket: Pick<TicketResponse, 'priority' | 'status'>): boolean {
  return ticket.priority === 'urgent' && ticket.status !== 'closed';
}

export function sortTickets(list: TicketResponse[], key: SortKey, now = Date.now()): TicketResponse[] {
  return [...list].sort((a, b) => {
    switch (key) {
      case 'newest':
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case 'sla': {
        const left = (t: TicketResponse) => {
          const due = dueTimestamp(t.due_date, t.estimated_completion);
          return due === null ? Infinity : due - now;
        };
        return left(a) - left(b);
      }
      case 'status':
        return (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99);
      case 'priority':
        return (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[b.priority] ?? 99);
    }
  });
}

export function filterTickets(list: TicketResponse[], filter: StatusFilter, search: string): TicketResponse[] {
  const byStatus = filter === 'all' ? list : list.filter((t) => t.status === filter);
  const needle = search.trim().toLowerCase();
  if (!needle) return byStatus;
  return byStatus.filter(
    (t) =>
      t.title.toLowerCase().includes(needle) ||
      t.id.toLowerCase().includes(needle) ||
      (t.category ?? '').toLowerCase().includes(needle) ||
      (t.sub_client_name ?? '').toLowerCase().includes(needle),
  );
}

export function countByStatus(list: TicketResponse[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = { all: list.length, open: 0, acknowledged: 0, pending: 0, closed: 0 };
  for (const t of list) counts[t.status]++;
  return counts;
}

export function moveCursor(ids: string[], current: string | null, delta: 1 | -1): string | null {
  if (ids.length === 0) return null;
  const index = current === null ? -1 : ids.indexOf(current);
  if (index === -1) return delta === 1 ? ids[0] : ids[ids.length - 1];
  return ids[Math.min(ids.length - 1, Math.max(0, index + delta))];
}

export function targetsFor(selected: ReadonlySet<string>, list: TicketResponse[], action: 'ack' | 'close'): TicketResponse[] {
  return list.filter((t) => selected.has(t.id) && (action === 'ack' ? t.status === 'open' : t.status !== 'closed'));
}

export function pageRange(page: number, pageSize: number, total: number, shown: number): string {
  if (total === 0 || shown === 0) return '0 of 0';
  const from = (page - 1) * pageSize + 1;
  return `${from} to ${from + shown - 1} of ${total}`;
}

export function statusLabel(status: StatusFilter): string {
  return { all: 'All', open: 'Open', acknowledged: 'Ack', pending: 'Pending', closed: 'Closed' }[status];
}
