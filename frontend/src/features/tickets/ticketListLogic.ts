import type { TicketResponse, TicketStatus } from '../../api/types';
import { isUrgentOpen, slaTargetMs } from '../../utils/sla';

export type StatusFilter = 'all' | TicketStatus;
export type SortKey = 'newest' | 'sla' | 'status' | 'priority';

export const STATUS_ORDER: Record<string, number> = { open: 0, acknowledged: 1, pending: 2, closed: 3 };
export const PRIORITY_ORDER: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export function sortTickets(list: TicketResponse[], key: SortKey, now = Date.now()): TicketResponse[] {
  return [...list].sort((a, b) => {
    switch (key) {
      case 'newest':
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case 'sla': {
        const left = (t: TicketResponse) => {
          const target = slaTargetMs(t.due_date, t.estimated_completion);
          return target === null ? Infinity : target - now;
        };
        const [la, lb] = [left(a), left(b)];
        if (la === lb) return 0;
        return la < lb ? -1 : 1;
      }
      case 'status':
        return (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99);
      case 'priority':
        return (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[b.priority] ?? 99);
    }
  });
}

export function filterTickets(list: TicketResponse[], filter: StatusFilter, search: string): TicketResponse[] {
  let out = filter === 'all' ? list : list.filter((t) => t.status === filter);
  const q = search.trim().toLowerCase();
  if (q) {
    out = out.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        (t.category ?? '').toLowerCase().includes(q) ||
        (t.sub_client_name ?? '').toLowerCase().includes(q),
    );
  }
  return out;
}

export interface TicketCounts {
  all: number;
  open: number;
  acknowledged: number;
  pending: number;
  closed: number;
  urgent: number;
  overdue: number;
}

export function countTickets(list: TicketResponse[], now = Date.now()): TicketCounts {
  const counts: TicketCounts = { all: list.length, open: 0, acknowledged: 0, pending: 0, closed: 0, urgent: 0, overdue: 0 };
  for (const t of list) {
    counts[t.status]++;
    if (isUrgentOpen(t.priority, t.status)) counts.urgent++;
    const target = slaTargetMs(t.due_date, t.estimated_completion);
    if (t.status !== 'closed' && target !== null && target < now) counts.overdue++;
  }
  return counts;
}

export function summaryLine(counts: TicketCounts, isDesk: boolean): string {
  if (!isDesk) return `${counts.open + counts.acknowledged + counts.pending} open, ${counts.closed} closed`;
  return `${counts.open} open, ${counts.urgent} urgent, ${counts.overdue} overdue`;
}

export type EmptyKind = 'queue' | 'filter' | 'search' | null;

export function emptyKind(visible: number, filter: StatusFilter, search: string): EmptyKind {
  if (visible > 0) return null;
  if (search.trim()) return 'search';
  return filter === 'all' ? 'queue' : 'filter';
}

export function acknowledgeTargets(selected: Iterable<string>, list: TicketResponse[]): string[] {
  const open = new Set(list.filter((t) => t.status === 'open').map((t) => t.id));
  return [...selected].filter((id) => open.has(id));
}

export function pageRange(page: number, limit: number, total: number): string {
  if (total === 0) return '0 of 0';
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return `${from} to ${to} of ${total}`;
}
