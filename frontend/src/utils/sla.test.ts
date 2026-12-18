import { describe, expect, it } from 'vitest';
import { formatSla, slaBucket, slaLabel, slaTargetMs } from './sla';

describe('sla', () => {
  it('buckets by time left: hot under 1h, warn under 6h, ok, over', () => {
    expect(slaBucket(-1)).toBe('over');
    expect(slaBucket(59 * 60_000)).toBe('hot');
    expect(slaBucket(3 * 3_600_000)).toBe('warn');
    expect(slaBucket(7 * 3_600_000)).toBe('ok');
  });
  it('shows HH:MM:SS under a day and days plus hours beyond', () => {
    expect(formatSla(3_725_000)).toEqual({ display: '01:02:05', ticking: true });
    expect(formatSla(2 * 86_400_000 + 5 * 3_600_000)).toEqual({ display: '2d 05h', ticking: false });
    expect(formatSla(-90_000)).toEqual({ display: '00:01:30', ticking: true });
  });
  it('labels remaining and breached time for assistive tech', () => {
    expect(slaLabel(3_725_000)).toBe('01:02:05 remaining');
    expect(slaLabel(-90_000)).toBe('SLA breached 00:01:30 ago');
  });
  it('prefers the due date, falls back to the estimate, and ignores junk', () => {
    expect(slaTargetMs('2026-12-20', '2026-12-30')).toBe(new Date('2026-12-20').getTime());
    expect(slaTargetMs(null, '2026-12-30')).toBe(new Date('2026-12-30').getTime());
    expect(slaTargetMs(null, null)).toBeNull();
    expect(slaTargetMs('nope')).toBeNull();
  });
});
