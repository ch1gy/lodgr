import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderUi } from '../ui/testing';
import { SlaOdometer } from './SlaOdometer';
import { formatSla, slaBucket, slaLabel } from './sla';

const MIN = 60_000;
const HOUR = 60 * MIN;

describe('sla buckets', () => {
  it('is hot under an hour, warn under six, ok after, over when negative', () => {
    expect(slaBucket(30 * MIN)).toBe('hot');
    expect(slaBucket(HOUR)).toBe('warn');
    expect(slaBucket(5 * HOUR)).toBe('warn');
    expect(slaBucket(6 * HOUR)).toBe('ok');
    expect(slaBucket(-1)).toBe('over');
  });
});

describe('sla formatting', () => {
  it('counts hours, minutes and seconds under a day and ticks', () => {
    expect(formatSla(3 * HOUR + 42 * MIN + 10_000)).toEqual({ display: '03:42:10', ticks: true });
  });
  it('shows days and hours from a day on and does not tick', () => {
    expect(formatSla(2 * 24 * HOUR + 3 * HOUR)).toEqual({ display: '2d 03h', ticks: false });
  });
  it('words the aria label for remaining and breached', () => {
    expect(slaLabel(1, '00:10:00')).toBe('00:10:00 remaining');
    expect(slaLabel(-1, '03:00:00')).toBe('SLA breached 03:00:00 ago');
  });
});

describe('SlaOdometer', () => {
  it('announces the time remaining and the words', () => {
    renderUi(<SlaOdometer dueDate={new Date(Date.now() + 4 * HOUR + 5_000).toISOString()} withWords />);
    expect(screen.getByRole('timer').getAttribute('aria-label')).toMatch(/^0[34]:\d\d:\d\d remaining$/);
    expect(screen.getByText('Due in')).toBeTruthy();
  });
  it('says overdue past the due time', () => {
    renderUi(<SlaOdometer dueDate={new Date(Date.now() - 3 * HOUR).toISOString()} withWords />);
    expect(screen.getByText('Overdue')).toBeTruthy();
    expect(screen.getByRole('timer').getAttribute('aria-label')).toMatch(/^SLA breached 0[23]:\d\d:\d\d ago$/);
  });
  it('renders nothing without a due date', () => {
    const { container } = renderUi(<SlaOdometer dueDate={null} />);
    expect(container.textContent).toBe('');
  });
});
