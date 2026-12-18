import { describe, expect, it } from 'vitest';
import { formatSla, slaBucket } from './sla';

const HOUR = 3_600_000;

describe('slaBucket', () => {
  it('is over below zero, hot under an hour, warn under six, ok after', () => {
    expect(slaBucket(-1)).toBe('over');
    expect(slaBucket(HOUR - 1)).toBe('hot');
    expect(slaBucket(HOUR)).toBe('warn');
    expect(slaBucket(6 * HOUR - 1)).toBe('warn');
    expect(slaBucket(6 * HOUR)).toBe('ok');
  });
});

describe('formatSla', () => {
  it('shows clock digits and ticks under 24 hours', () => {
    expect(formatSla(3 * HOUR + 42 * 60_000 + 10_000)).toEqual({ display: '03:42:10', ticks: true });
  });
  it('shows days and hours without ticking from 24 hours', () => {
    expect(formatSla(2 * 24 * HOUR + 5 * HOUR)).toEqual({ display: '2d 05h', ticks: false });
  });
  it('formats an overdue span by its absolute length', () => {
    expect(formatSla(-(3 * HOUR))).toEqual({ display: '03:00:00', ticks: true });
  });
});
