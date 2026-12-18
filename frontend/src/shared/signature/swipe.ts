export const RESISTANCE = 0.2;
export const AXIS_LOCK_PX = 6;
export const DRAG_PX = 4;
export const THRESHOLD_RATIO = 0.33;

export type SwipeOutcome = 'acknowledge' | 'resolve' | 'none';

export function swipeOutcome(dx: number, threshold: number, status: string): SwipeOutcome {
  if (dx > threshold && status === 'open') return 'acknowledge';
  if (dx < -threshold && status !== 'closed') return 'resolve';
  return 'none';
}

export function rubberBand(dx: number, threshold: number): number {
  const abs = Math.abs(dx);
  const effective = abs > threshold ? threshold + (abs - threshold) * RESISTANCE : abs;
  return Math.sign(dx) * effective;
}

export function lockAxis(dx: number, dy: number): 'h' | 'v' | null {
  if (Math.abs(dx) <= AXIS_LOCK_PX && Math.abs(dy) <= AXIS_LOCK_PX) return null;
  return Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
}
