import { describe, expect, it } from 'vitest';
import { availableTicketActions, isTriageable } from './ticketTransitions';

describe('availableTicketActions', () => {
  it('lets an open ticket be acknowledged or pended but not closed or reopened', () => {
    expect(availableTicketActions('open')).toEqual({ ack: true, pend: true, close: false, reopen: false });
  });
  it('lets an acknowledged ticket be pended or closed', () => {
    expect(availableTicketActions('acknowledged')).toEqual({ ack: false, pend: true, close: true, reopen: false });
  });
  it('lets a pending ticket be acknowledged only', () => {
    expect(availableTicketActions('pending')).toEqual({ ack: true, pend: false, close: false, reopen: false });
  });
  it('lets a closed ticket be reopened only', () => {
    expect(availableTicketActions('closed')).toEqual({ ack: false, pend: false, close: false, reopen: true });
  });
  it('treats every status except closed as triageable', () => {
    expect(isTriageable('open')).toBe(true);
    expect(isTriageable('closed')).toBe(false);
  });
});
