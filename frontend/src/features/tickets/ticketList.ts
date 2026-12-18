import type { TicketResponse, TicketStatus } from '../../api/types';
import { dueTimestamp } from '../../utils/dueDate';

export type StatusFilter = 'all' | TicketStatus;
export type SortKey = 'newest' | 'sla' | 'status' | 'priority';

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'sla', label: 'Time left' },
  { value: 'status', label: 'Status' },
  { value: 'priority', label: 'Priority' },
];

export const FILTER_ORDER: StatusFilter[] = ['all', 'open', 'acknowledged', 'pending', 'closed'];

export const FILTER_LABEL: Record<StatusFilter, string> = {
  all: 'All',
  open: 'Open',
  acknowledged: 'Acknowledged',
  pending: 'Pending',
  closed: 'Closed',
};

const STATUS_ORDER: Record<TicketStatus, number> = { open: 0, acknowledged: 1, pending: 2, closed: 3 };
const PRIORITY_ORDER: Record<TicketResponse['priority'], number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export type StatusCounts = Record<StatusFilter, number>;

export function countByStatus(tickets: TicketResponse[]): StatusCounts {
  const counts: StatusCounts = { all: tickets.length, open: 0, acknowledged: 0, pending: 0, closed: 0 };
  for (const t of tickets) counts[t.status] += 1;
  return counts;
}

export function filterTickets(tickets: TicketResponse[], filter: StatusFilter, search: string): TicketResponse[] {
  const byStatus = filter === 'all' ? tickets : tickets.filter((t) => t.status === filter);
  const q = search.trim().toLowerCase();
  if (!q) return byStatus;
  return byStatus.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q) ||
      (t.category ?? '').toLowerCase().includes(q) ||
      (t.sub_client_name ?? '').toLowerCase().includes(q),
  );
}

export function sortTickets(tickets: TicketResponse[], key: SortKey, now: number): TicketResponse[] {
  const left = (t: TicketResponse) => {
    const target = t.due_date ?? t.estimated_completion;
    return target ? dueTimestamp(target) - now : Infinity;
  };
  return [...tickets].sort((a, b) => {
    switch (key) {
      case 'newest':
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case 'sla':
        return left(a) - left(b);
      case 'status':
        return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      case 'priority':
        return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    }
  });
}

export function isUrgentOpen(ticket: TicketResponse): boolean {
  return ticket.priority === 'urgent' && ticket.status !== 'closed';
}

export function isOverdue(ticket: TicketResponse, now: number): boolean {
  if (ticket.status === 'closed') return false;
  const target = ticket.due_date ?? ticket.estimated_completion;
  return target !== null && dueTimestamp(target) < now;
}

export function summarize(tickets: TicketResponse[], now: number): string {
  const open = tickets.filter((t) => t.status === 'open').length;
  const urgent = tickets.filter(isUrgentOpen).length;
  const overdue = tickets.filter((t) => isOverdue(t, now)).length;
  const parts = [`${open} open`, `${urgent} urgent`];
  if (overdue > 0) parts.push(`${overdue} overdue`);
  return parts.join(', ');
}

export function pageRange(page: number, limit: number, total: number): string {
  if (total === 0) return '0 of 0';
  const first = (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);
  return `${first} to ${last} of ${total}`;
}

export type Transition = 'ack' | 'pend' | 'close' | 'reopen';

export function allowedTransitions(status: TicketResponse['status']): Record<Transition, boolean> {
  return {
    ack: status === 'open' || status === 'pending',
    pend: status === 'open' || status === 'acknowledged',
    close: status === 'acknowledged',
    reopen: status === 'closed',
  };
}
