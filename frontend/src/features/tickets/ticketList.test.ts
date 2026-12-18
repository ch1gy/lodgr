import { describe, expect, it } from 'vitest';
import type { TicketResponse } from '../../api/types';
import { allowedTransitions, countByStatus, filterTickets, isOverdue, pageRange, sortTickets, summarize } from './ticketList';

const NOW = Date.parse('2026-12-19T12:00:00Z');
const hours = (n: number) => new Date(NOW + n * 3_600_000).toISOString();

function ticket(over: Partial<TicketResponse>): TicketResponse {
  return {
    id: 'aaaaaaaa-0000-0000-0000-000000000000',
    title: 'A ticket',
    description: '',
    status: 'open',
    created_by: 'c',
    client_id: 'c',
    created_at: hours(-10),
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

const list = [
  ticket({ id: 'a1', title: 'Printer offline', status: 'open', priority: 'urgent', due_date: hours(-3), created_at: hours(-5) }),
  ticket({ id: 'b2', title: 'Website down', status: 'acknowledged', priority: 'high', due_date: hours(4), created_at: hours(-2), category: 'Hosting' }),
  ticket({ id: 'c3', title: 'Invoice question', status: 'pending', priority: 'low', created_at: hours(-8), sub_client_name: 'Bahari Cafe' }),
  ticket({ id: 'd4', title: 'Old job', status: 'closed', priority: 'urgent', due_date: hours(-30), created_at: hours(-40) }),
];

describe('ticket list logic', () => {
  it('counts each status and the total', () => {
    expect(countByStatus(list)).toEqual({ all: 4, open: 1, acknowledged: 1, pending: 1, closed: 1 });
  });

  it('filters by status and searches title, id, category and sub-client', () => {
    expect(filterTickets(list, 'pending', '').map((t) => t.id)).toEqual(['c3']);
    expect(filterTickets(list, 'all', 'printer').map((t) => t.id)).toEqual(['a1']);
    expect(filterTickets(list, 'all', 'b2').map((t) => t.id)).toEqual(['b2']);
    expect(filterTickets(list, 'all', 'hosting').map((t) => t.id)).toEqual(['b2']);
    expect(filterTickets(list, 'all', 'bahari').map((t) => t.id)).toEqual(['c3']);
    expect(filterTickets(list, 'open', 'website')).toEqual([]);
  });

  it('sorts newest first, by time left, by status and by priority', () => {
    expect(sortTickets(list, 'newest', NOW).map((t) => t.id)).toEqual(['b2', 'a1', 'c3', 'd4']);
    expect(sortTickets(list, 'sla', NOW).map((t) => t.id)).toEqual(['d4', 'a1', 'b2', 'c3']);
    expect(sortTickets(list, 'status', NOW).map((t) => t.id)).toEqual(['a1', 'b2', 'c3', 'd4']);
    expect(sortTickets(list, 'priority', NOW).map((t) => t.id).slice(0, 2).sort()).toEqual(['a1', 'd4']);
  });

  it('does not mutate the list it sorts', () => {
    const before = list.map((t) => t.id);
    sortTickets(list, 'priority', NOW);
    expect(list.map((t) => t.id)).toEqual(before);
  });

  it('calls a ticket overdue only while it is not closed', () => {
    expect(isOverdue(list[0], NOW)).toBe(true);
    expect(isOverdue(list[3], NOW)).toBe(false);
    expect(isOverdue(list[2], NOW)).toBe(false);
  });

  it('summarises open, urgent and overdue tickets', () => {
    expect(summarize(list, NOW)).toBe('1 open, 1 urgent, 1 overdue');
    expect(summarize([list[1]], NOW)).toBe('0 open, 0 urgent');
  });

  it('words the page range', () => {
    expect(pageRange(1, 50, 132)).toBe('1 to 50 of 132');
    expect(pageRange(3, 50, 132)).toBe('101 to 132 of 132');
    expect(pageRange(1, 50, 0)).toBe('0 of 0');
  });

  it('allows each transition only from the statuses that can make it', () => {
    expect(allowedTransitions('open')).toEqual({ ack: true, pend: true, close: false, reopen: false });
    expect(allowedTransitions('acknowledged')).toEqual({ ack: false, pend: true, close: true, reopen: false });
    expect(allowedTransitions('pending')).toEqual({ ack: true, pend: false, close: false, reopen: false });
    expect(allowedTransitions('closed')).toEqual({ ack: false, pend: false, close: false, reopen: true });
  });
});
