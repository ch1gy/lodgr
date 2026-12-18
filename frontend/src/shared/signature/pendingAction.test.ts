import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPendingAction } from './pendingAction';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createPendingAction', () => {
  it('runs once after the delay', () => {
    const run = vi.fn();
    createPendingAction(run, 2400).start();
    vi.advanceTimersByTime(2399);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('does not run when cancelled by Undo', () => {
    const run = vi.fn();
    const action = createPendingAction(run, 2400);
    action.start();
    action.cancel();
    vi.advanceTimersByTime(5000);
    expect(run).not.toHaveBeenCalled();
    expect(action.isPending()).toBe(false);
  });

  it('runs immediately on flush, as when the row unmounts, and never twice', () => {
    const run = vi.fn();
    const action = createPendingAction(run, 2400);
    action.start();
    action.flush();
    vi.advanceTimersByTime(5000);
    action.flush();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('does nothing on flush when nothing is pending', () => {
    const run = vi.fn();
    createPendingAction(run, 2400).flush();
    expect(run).not.toHaveBeenCalled();
  });
});
