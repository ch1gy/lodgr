import type { MouseEvent as ReactMouseEvent } from 'react';

export function revealOrigin(event: MouseEvent | ReactMouseEvent): { x?: number; y?: number } {
  if (event.detail === 0) return {};
  return { x: event.clientX, y: event.clientY };
}
