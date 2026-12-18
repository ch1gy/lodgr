import { describe, expect, it } from 'vitest';
import { lockAxis, rubberBand, swipeOutcome } from './swipe';

describe('swipeOutcome', () => {
  it('acknowledges an open ticket on a right swipe past the threshold', () => {
    expect(swipeOutcome(131, 130, 'open')).toBe('acknowledge');
  });
  it('does not acknowledge a ticket that is not open', () => {
    expect(swipeOutcome(200, 130, 'acknowledged')).toBe('none');
    expect(swipeOutcome(200, 130, 'pending')).toBe('none');
  });
  it('resolves any non-closed ticket on a left swipe past the threshold', () => {
    expect(swipeOutcome(-131, 130, 'open')).toBe('resolve');
    expect(swipeOutcome(-131, 130, 'pending')).toBe('resolve');
  });
  it('never resolves a closed ticket and ignores short swipes', () => {
    expect(swipeOutcome(-300, 130, 'closed')).toBe('none');
    expect(swipeOutcome(100, 130, 'open')).toBe('none');
  });
});

describe('rubberBand', () => {
  it('follows the finger up to the threshold and resists beyond it', () => {
    expect(rubberBand(100, 130)).toBe(100);
    expect(rubberBand(230, 130)).toBeCloseTo(150);
    expect(rubberBand(-230, 130)).toBeCloseTo(-150);
  });
});

describe('lockAxis', () => {
  it('waits for a first real movement then locks to the larger axis', () => {
    expect(lockAxis(3, 2)).toBeNull();
    expect(lockAxis(10, 3)).toBe('h');
    expect(lockAxis(2, -12)).toBe('v');
  });
});
