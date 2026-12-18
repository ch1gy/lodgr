import { describe, expect, it } from 'vitest';
import type { TicketResponse } from '../../api/types';
import { countByStatus, filterTickets, isUrgentTicket, moveCursor, pageRange, sortTickets, targetsFor } from './ticketModel';

function ticket(over: Partial<TicketResponse>): TicketResponse {
  return {
    id: 'id',
    title: 'A ticket',
    description: '',
    status: 'open',
    created_by: 'u',
    client_id: 'c',
    created_at: '2026-12-01T00:00:00Z',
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
  ticket({ id: 'a', title: 'Printer offline', status: 'open', priority: 'urgent', created_at: '2026-12-03T00:00:00Z', category: 'Hardware' }),
  ticket({ id: 'b', title: 'Website down', status: 'acknowledged', priority: 'high', created_at: '2026-12-02T00:00:00Z', sub_client_name: 'Acme' }),
  ticket({ id: 'c', title: 'Old job', status: 'closed', priority: 'low', created_at: '2026-12-01T00:00:00Z' }),
  ticket({ id: 'd', title: 'Waiting on reply', status: 'pending', priority: 'medium', created_at: '2026-12-04T00:00:00Z' }),
];

describe('filterTickets', () => {
  it('filters by status and by search over title, id, category and sub-client', () => {
    expect(filterTickets(list, 'open', '').map((t) => t.id)).toEqual(['a']);
    expect(filterTickets(list, 'all', 'hardware').map((t) => t.id)).toEqual(['a']);
    expect(filterTickets(list, 'all', 'acme').map((t) => t.id)).toEqual(['b']);
    expect(filterTickets(list, 'all', 'WEBSITE').map((t) => t.id)).toEqual(['b']);
    expect(filterTickets(list, 'closed', 'printer')).toEqual([]);
  });
});

describe('countByStatus', () => {
  it('counts each status and the total', () => {
    expect(countByStatus(list)).toEqual({ all: 4, open: 1, acknowledged: 1, pending: 1, closed: 1 });
  });
});

describe('sortTickets', () => {
  it('sorts newest first', () => {
    expect(sortTickets(list, 'newest').map((t) => t.id)).toEqual(['d', 'a', 'b', 'c']);
  });
  it('sorts by status order then priority order', () => {
    expect(sortTickets(list, 'status').map((t) => t.id)).toEqual(['a', 'b', 'd', 'c']);
    expect(sortTickets(list, 'priority').map((t) => t.id)).toEqual(['a', 'b', 'd', 'c']);
  });
  it('sorts by time left with no due date last', () => {
    const now = Date.parse('2026-12-10T00:00:00Z');
    const timed = [
      ticket({ id: 'x', due_date: '2026-12-20' }),
      ticket({ id: 'y', due_date: null }),
      ticket({ id: 'z', due_date: '2026-12-11' }),
    ];
    expect(sortTickets(timed, 'sla', now).map((t) => t.id)).toEqual(['z', 'x', 'y']);
  });
  it('does not mutate its input', () => {
    const copy = [...list];
    sortTickets(list, 'newest');
    expect(list).toEqual(copy);
  });
});

describe('isUrgentTicket', () => {
  it('is urgent only while not closed', () => {
    expect(isUrgentTicket({ priority: 'urgent', status: 'open' })).toBe(true);
    expect(isUrgentTicket({ priority: 'urgent', status: 'closed' })).toBe(false);
    expect(isUrgentTicket({ priority: 'high', status: 'open' })).toBe(false);
  });
});

describe('moveCursor', () => {
  const ids = ['a', 'b', 'c'];
  it('starts at the first row for J and the last for K when nothing is current', () => {
    expect(moveCursor(ids, null, 1)).toBe('a');
    expect(moveCursor(ids, null, -1)).toBe('c');
  });
  it('moves one row and stops at the ends', () => {
    expect(moveCursor(ids, 'a', 1)).toBe('b');
    expect(moveCursor(ids, 'c', 1)).toBe('c');
    expect(moveCursor(ids, 'a', -1)).toBe('a');
    expect(moveCursor(ids, 'c', -1)).toBe('b');
  });
  it('starts over when the current row is filtered out, and returns null for an empty list', () => {
    expect(moveCursor(ids, 'gone', 1)).toBe('a');
    expect(moveCursor([], 'a', 1)).toBeNull();
  });
});

describe('targetsFor', () => {
  it('acknowledges only open tickets', () => {
    const picked = new Set(['a', 'b', 'c', 'd']);
    expect(targetsFor(picked, list, 'ack').map((t) => t.id)).toEqual(['a']);
  });
  it('closes every selected ticket that is not already closed', () => {
    const picked = new Set(['a', 'b', 'c']);
    expect(targetsFor(picked, list, 'close').map((t) => t.id)).toEqual(['a', 'b']);
  });
});

describe('pageRange', () => {
  it('reads "1 to 50 of 132" and handles the last page', () => {
    expect(pageRange(1, 50, 132, 50)).toBe('1 to 50 of 132');
    expect(pageRange(3, 50, 132, 32)).toBe('101 to 132 of 132');
    expect(pageRange(1, 50, 0, 0)).toBe('0 of 0');
  });
});
