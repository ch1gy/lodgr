import { describe, expect, it } from 'vitest';
import { allowedActions, resolveSteps } from './ticketTransitions';

describe('allowedActions', () => {
  it('matches the backend transition table', () => {
    expect(allowedActions('open')).toEqual({ ack: true, pend: true, close: false, reopen: false });
    expect(allowedActions('acknowledged')).toEqual({ ack: false, pend: true, close: true, reopen: false });
    expect(allowedActions('pending')).toEqual({ ack: true, pend: false, close: false, reopen: false });
    expect(allowedActions('closed')).toEqual({ ack: false, pend: false, close: false, reopen: true });
  });
});

describe('resolveSteps', () => {
  it('closes an acknowledged ticket directly', () => {
    expect(resolveSteps('acknowledged')).toEqual(['close']);
  });
  it('acknowledges first where the backend would refuse a direct close', () => {
    expect(resolveSteps('open')).toEqual(['ack', 'close']);
    expect(resolveSteps('pending')).toEqual(['ack', 'close']);
  });
  it('has nothing to do for a closed ticket', () => {
    expect(resolveSteps('closed')).toEqual([]);
  });
});
