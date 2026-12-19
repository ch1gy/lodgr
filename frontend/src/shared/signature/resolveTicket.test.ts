import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
vi.mock('../../api/tickets', () => ({
  tickets: {
    ack: vi.fn(async (id: string) => void calls.push(`ack ${id}`)),
    close: vi.fn(async (id: string) => void calls.push(`close ${id}`)),
  },
}));

import { resolveSteps, resolveTicket } from './resolveTicket';

describe('resolving a ticket follows the backend transition table', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('closes an acknowledged ticket directly and acknowledges the others first', () => {
    expect(resolveSteps('acknowledged')).toEqual(['close']);
    expect(resolveSteps('open')).toEqual(['ack', 'close']);
    expect(resolveSteps('pending')).toEqual(['ack', 'close']);
    expect(resolveSteps('closed')).toEqual([]);
  });

  it('sends the steps in order, one after the other', async () => {
    await resolveTicket('t1', 'open');
    await resolveTicket('t2', 'acknowledged');
    await resolveTicket('t3', 'closed');
    expect(calls).toEqual(['ack t1', 'close t1', 'close t2']);
  });
});
