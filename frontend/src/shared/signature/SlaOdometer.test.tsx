import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { renderUi } from '../ui/testing';
import { SlaOdometer } from './SlaOdometer';

afterEach(() => vi.useRealTimers());

const NOW = new Date('2026-12-19T10:00:00Z').getTime();

describe('SlaOdometer', () => {
  it('announces the time remaining and marks the bucket', () => {
    vi.useFakeTimers({ now: NOW });
    renderUi(<SlaOdometer dueDate="2026-12-19T10:30:00Z" />);
    const timer = screen.getByRole('timer');
    expect(timer.getAttribute('aria-label')).toBe('00:30:00 remaining');
    expect(timer.dataset.bucket).toBe('hot');
  });

  it('announces a breach with the time since', () => {
    vi.useFakeTimers({ now: NOW });
    renderUi(<SlaOdometer dueDate="2026-12-19T07:00:00Z" />);
    const timer = screen.getByRole('timer');
    expect(timer.getAttribute('aria-label')).toBe('SLA breached 03:00:00 ago');
    expect(timer.dataset.bucket).toBe('over');
  });

  it('ticks every second while under a day', () => {
    vi.useFakeTimers({ now: NOW });
    renderUi(<SlaOdometer dueDate="2026-12-19T10:00:10Z" />);
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('00:00:10 remaining');
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('00:00:07 remaining');
  });

  it('shows days and hours beyond a day without ticking', () => {
    vi.useFakeTimers({ now: NOW });
    renderUi(<SlaOdometer dueDate="2026-12-21T15:00:00Z" />);
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('2d 05h remaining');
  });

  it('says there is no due date when there is none', () => {
    renderUi(<SlaOdometer dueDate={null} />);
    expect(screen.getByText('No due date')).toBeTruthy();
    expect(screen.queryByRole('timer')).toBeNull();
  });
});
