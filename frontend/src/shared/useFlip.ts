import { useCallback, useRef } from 'react';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function useFlip() {
  const rects = useRef<Map<string, DOMRect>>(new Map());

  const capture = useCallback((id: string, el: HTMLElement | null) => {
    if (el) rects.current.set(id, el.getBoundingClientRect());
  }, []);

  const play = useCallback((getEl: (id: string) => HTMLElement | null, ids: string[]) => {
    const skip = reducedMotion();
    for (const id of ids) {
      const el = getEl(id);
      const first = rects.current.get(id);
      if (!el || !first || skip) continue;
      const last = el.getBoundingClientRect();
      const dy = first.top - last.top;
      const dx = first.left - last.left;
      if (Math.abs(dy) < 1 && Math.abs(dx) < 1) continue;
      el.style.setProperty('--flip-x', `${dx}px`);
      el.style.setProperty('--flip-y', `${dy}px`);
      el.setAttribute('data-flip', 'invert');
      requestAnimationFrame(() => {
        el.setAttribute('data-flip', 'play');
        el.style.removeProperty('--flip-x');
        el.style.removeProperty('--flip-y');
      });
    }
    rects.current.clear();
  }, []);

  return { capture, play };
}
