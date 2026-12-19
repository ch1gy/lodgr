import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ToastOptions } from '../ui/toast';

const resolveTicket = vi.fn(async () => undefined);
const shown: ToastOptions[] = [];
const closed: string[] = [];

vi.mock('./resolveTicket', () => ({ resolveTicket: (...args: unknown[]) => resolveTicket(...(args as [])) }));
vi.mock('../ui/toast', () => ({
  toast: {
    show: (options: ToastOptions) => {
      shown.push(options);
      return `toast-${shown.length}`;
    },
    close: (id: string) => closed.push(id),
  },
}));
vi.mock('../../api/tickets', () => ({ tickets: { ack: vi.fn(async () => undefined) } }));

import { SwipeRow } from './SwipeRow';

function mount() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <SwipeRow id="t1" status="acknowledged" enabled>
        <a href="/tickets/t1">Ticket one</a>
      </SwipeRow>
    </QueryClientProvider>,
  );
}

function swipeLeft() {
  const row = screen.getByRole('link', { name: 'Ticket one' }).parentElement?.parentElement as HTMLElement;
  fireEvent.pointerDown(row, { clientX: 300, clientY: 10, pointerType: 'touch', pointerId: 1 });
  fireEvent.pointerMove(row, { clientX: 150, clientY: 12, pointerType: 'touch', pointerId: 1 });
  fireEvent.pointerUp(row, { clientX: 150, clientY: 12, pointerType: 'touch', pointerId: 1 });
}

describe('swipe to resolve', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resolveTicket.mockClear();
    shown.length = 0;
    closed.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('offers Undo and closes the ticket when the window passes', () => {
    mount();
    swipeLeft();
    expect(shown.map((s) => s.title)).toEqual(['Ticket resolved']);
    expect(shown[0].action?.label).toBe('Undo');
    expect(resolveTicket).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(resolveTicket).toHaveBeenCalledTimes(1);
    expect(resolveTicket).toHaveBeenCalledWith('t1', 'acknowledged');
  });

  it('sends the close immediately when the row unmounts during the Undo window', () => {
    const view = mount();
    swipeLeft();
    expect(resolveTicket).not.toHaveBeenCalled();
    view.unmount();
    expect(resolveTicket).toHaveBeenCalledTimes(1);
    expect(closed).toEqual(['toast-1']);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(resolveTicket).toHaveBeenCalledTimes(1);
  });

  it('sends nothing when Undo is pressed', () => {
    const view = mount();
    swipeLeft();
    act(() => shown[0].action?.onClick());
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    view.unmount();
    expect(resolveTicket).not.toHaveBeenCalled();
  });
});
