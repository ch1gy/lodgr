import { useCallback, useRef } from 'react';

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function useFlip() {
  const rects = useRef<Map<string, DOMRect>>(new Map());

  const capture = useCallback((id: string, el: HTMLElement | null) => {
    if (el) rects.current.set(id, el.getBoundingClientRect());
  }, []);

  const play = useCallback((getEl: (id: string) => HTMLElement | null, ids: string[]) => {
    const skip = reducedMotion();
    const duration = token('--dur-3') || '0ms';
    const easing = token('--ease-out') || 'ease-out';
    for (const id of ids) {
      const el = getEl(id);
      const first = rects.current.get(id);
      if (!el || !first || skip) continue;
      const last = el.getBoundingClientRect();
      const dy = first.top - last.top;
      const dx = first.left - last.left;
      if (Math.abs(dy) < 1 && Math.abs(dx) < 1) continue;
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: parseFloat(duration), easing },
      );
    }
    rects.current.clear();
  }, []);

  return { capture, play };
}
