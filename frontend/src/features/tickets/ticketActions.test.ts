import { beforeEach, describe, expect, it, vi } from 'vitest';

const ack = vi.fn();
const close = vi.fn();
vi.mock('../../api/tickets', () => ({ tickets: { ack: (id: string) => ack(id), close: (id: string) => close(id) } }));

import { resolveTicket, settleAll } from './ticketActions';

beforeEach(() => {
  ack.mockReset().mockResolvedValue(undefined);
  close.mockReset().mockResolvedValue(undefined);
});

describe('resolveTicket', () => {
  it('closes an acknowledged ticket directly', async () => {
    await resolveTicket('a', 'acknowledged');
    expect(ack).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledWith('a');
  });
  it('acknowledges an open or pending ticket first, because the backend only closes from acknowledged', async () => {
    await resolveTicket('b', 'open');
    await resolveTicket('c', 'pending');
    expect(ack.mock.calls).toEqual([['b'], ['c']]);
    expect(close.mock.calls).toEqual([['b'], ['c']]);
  });
  it('does not close when the acknowledge fails', async () => {
    ack.mockRejectedValue(new Error('nope'));
    await expect(resolveTicket('d', 'open')).rejects.toThrow('nope');
    expect(close).not.toHaveBeenCalled();
  });
});

describe('settleAll', () => {
  it('counts what succeeded and what failed without stopping at the first failure', async () => {
    const out = await settleAll([Promise.resolve(1), Promise.reject(new Error('x')), Promise.resolve(2)]);
    expect(out).toEqual({ done: 2, failed: 1 });
  });
});
