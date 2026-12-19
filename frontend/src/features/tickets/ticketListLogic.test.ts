import { describe, expect, it } from 'vitest';
import type { TicketResponse } from '../../api/types';
import { acknowledgeTargets, countTickets, emptyKind, filterTickets, pageRange, sortTickets, summaryLine } from './ticketListLogic';

const NOW = new Date('2026-12-19T10:00:00Z').getTime();

function ticket(over: Partial<TicketResponse>): TicketResponse {
  return {
    id: over.id ?? 'id',
    title: 'T',
    description: '',
    status: 'open',
    created_by: 'c',
    client_id: 'c',
    created_at: '2026-12-18T10:00:00Z',
    priority: 'medium',
    category: null,
    due_date: null,
    estimated_completion: null,
    ticket_type: 'standard',
    recurring: false,
    recurring_interval_days: null,
    sub_client_id: null,
    sub_client_name: null,
    ...over,
  };
}

describe('ticketListLogic', () => {
  const list = [
    ticket({ id: 'a', title: 'Printer', status: 'open', priority: 'urgent', due_date: '2026-12-19T09:00:00Z', created_at: '2026-12-17T10:00:00Z' }),
    ticket({ id: 'b', title: 'Website', status: 'acknowledged', priority: 'low', due_date: '2026-12-25', category: 'Hosting', created_at: '2026-12-18T10:00:00Z' }),
    ticket({ id: 'c', title: 'Backup', status: 'pending', priority: 'high', sub_client_name: 'Acme', created_at: '2026-12-19T08:00:00Z' }),
    ticket({ id: 'd', title: 'Old job', status: 'closed', priority: 'urgent', due_date: '2026-12-01', created_at: '2026-12-01T08:00:00Z' }),
  ];

  it('sorts newest first', () => {
    expect(sortTickets(list, 'newest', NOW).map((t) => t.id)).toEqual(['c', 'b', 'a', 'd']);
  });
  it('sorts by time left with no due date last', () => {
    expect(sortTickets(list, 'sla', NOW).map((t) => t.id)).toEqual(['d', 'a', 'b', 'c']);
  });
  it('sorts by status and by priority', () => {
    expect(sortTickets(list, 'status', NOW).map((t) => t.status)).toEqual(['open', 'acknowledged', 'pending', 'closed']);
    expect(sortTickets(list, 'priority', NOW).map((t) => t.priority)).toEqual(['urgent', 'urgent', 'high', 'low']);
  });
  it('filters by status and searches title, id, category and sub-client', () => {
    expect(filterTickets(list, 'closed', '').map((t) => t.id)).toEqual(['d']);
    expect(filterTickets(list, 'all', 'hosting').map((t) => t.id)).toEqual(['b']);
    expect(filterTickets(list, 'all', 'acme').map((t) => t.id)).toEqual(['c']);
    expect(filterTickets(list, 'all', 'PRINT').map((t) => t.id)).toEqual(['a']);
    expect(filterTickets(list, 'open', 'website')).toEqual([]);
  });
  it('counts statuses, urgent open tickets and overdue open tickets', () => {
    expect(countTickets(list, NOW)).toEqual({ all: 4, open: 1, acknowledged: 1, pending: 1, closed: 1, urgent: 1, overdue: 1 });
  });
  it('writes the summary line for desk and client', () => {
    const counts = countTickets(list, NOW);
    expect(summaryLine(counts, true)).toBe('1 open, 1 urgent, 1 overdue');
    expect(summaryLine(counts, false)).toBe('3 open, 1 closed');
  });
  it('tells the three empty states apart', () => {
    expect(emptyKind(3, 'all', '')).toBeNull();
    expect(emptyKind(0, 'all', '')).toBe('queue');
    expect(emptyKind(0, 'pending', '')).toBe('filter');
    expect(emptyKind(0, 'all', 'printer')).toBe('search');
  });
  it('acknowledges only the open tickets in a selection', () => {
    expect(acknowledgeTargets(['a', 'b', 'c', 'd'], list)).toEqual(['a']);
  });
  it('formats the page range', () => {
    expect(pageRange(1, 50, 132)).toBe('1 to 50 of 132');
    expect(pageRange(3, 50, 132)).toBe('101 to 132 of 132');
    expect(pageRange(1, 50, 0)).toBe('0 of 0');
  });
});
