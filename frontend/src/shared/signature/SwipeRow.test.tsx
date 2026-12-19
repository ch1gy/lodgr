import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { SwipeRow } from './SwipeRow';

const show = vi.fn();
vi.mock('../ui/toast', () => ({ toast: { show: (...args: unknown[]) => show(...args) } }));

function swipe(el: HTMLElement, dx: number) {
  fireEvent.pointerDown(el, { clientX: 200, clientY: 10, pointerId: 1, button: 0, pointerType: 'touch' });
  fireEvent.pointerMove(el, { clientX: 200 + dx / 2, clientY: 10, pointerId: 1, pointerType: 'touch' });
  fireEvent.pointerMove(el, { clientX: 200 + dx, clientY: 10, pointerId: 1, pointerType: 'touch' });
  fireEvent.pointerUp(el, { clientX: 200 + dx, clientY: 10, pointerId: 1, pointerType: 'touch' });
}

function setup(status: 'open' | 'acknowledged' = 'open') {
  const onAcknowledge = vi.fn().mockResolvedValue(undefined);
  const onResolve = vi.fn().mockResolvedValue(undefined);
  const view = render(
    <SwipeRow status={status} onAcknowledge={onAcknowledge} onResolve={onResolve}>
      <a href="/t/1">Row</a>
    </SwipeRow>,
  );
  const wrap = view.getByText('Row').closest('div')!.parentElement as HTMLElement;
  return { ...view, wrap, onAcknowledge, onResolve };
}

beforeEach(() => {
  vi.useFakeTimers();
  show.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('SwipeRow', () => {
  it('acknowledges an open ticket on a right swipe', async () => {
    const { wrap, onAcknowledge } = setup('open');
    swipe(wrap, 80);
    await act(async () => {});
    expect(onAcknowledge).toHaveBeenCalledTimes(1);
  });

  it('ignores a right swipe on a ticket that is not open', () => {
    const { wrap, onAcknowledge } = setup('acknowledged');
    swipe(wrap, 80);
    expect(onAcknowledge).not.toHaveBeenCalled();
  });

  it('resolves on a left swipe only after the undo window', async () => {
    const { wrap, onResolve } = setup();
    swipe(wrap, -80);
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ title: 'Ticket resolved' }));
    expect(onResolve).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(2400);
    });
    expect(onResolve).toHaveBeenCalledTimes(1);
  });

  it('cancels the resolve when Undo is pressed', async () => {
    const { wrap, onResolve } = setup();
    swipe(wrap, -80);
    const action = show.mock.calls[0][0].action as { onClick: () => void };
    action.onClick();
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(onResolve).not.toHaveBeenCalled();
  });

  it('sends the pending resolve when the row unmounts instead of dropping it', () => {
    const { wrap, onResolve, unmount } = setup();
    swipe(wrap, -80);
    expect(onResolve).not.toHaveBeenCalled();
    unmount();
    expect(onResolve).toHaveBeenCalledTimes(1);
  });

  it('restores the row and shows the error when the resolve fails', async () => {
    const onResolve = vi.fn().mockRejectedValue(new Error('boom'));
    const view = render(
      <SwipeRow status="open" onAcknowledge={vi.fn()} onResolve={onResolve}>
        <a href="/t/1">Row</a>
      </SwipeRow>,
    );
    const wrap = view.getByText('Row').closest('div')!.parentElement as HTMLElement;
    const surface = view.getByText('Row').closest('div') as HTMLElement;
    swipe(wrap, -80);
    expect(surface.hasAttribute('data-gone')).toBe(true);
    await act(async () => {
      vi.advanceTimersByTime(2400);
    });
    expect(surface.hasAttribute('data-gone')).toBe(false);
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ tone: 'error' }));
  });
});
