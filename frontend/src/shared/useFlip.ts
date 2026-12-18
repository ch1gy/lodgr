import { useCallback, useRef } from 'react';

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function useFlip() {
  const rects = useRef<Map<string, DOMRect>>(new Map());

  const capture = useCallback((id: string, el: HTMLElement | null) => {
    if (el) rects.current.set(id, el.getBoundingClientRect());
  }, []);

  const play = useCallback((getEl: (id: string) => HTMLElement | null, ids: string[]) => {
    const reduced = prefersReducedMotion();
    for (const id of ids) {
      const el = getEl(id);
      const first = rects.current.get(id);
      if (!el || !first || reduced) continue;
      const last = el.getBoundingClientRect();
      const dy = first.top - last.top;
      const dx = first.left - last.left;
      if (Math.abs(dy) < 1 && Math.abs(dx) < 1) continue;
      el.style.setProperty('--flip-dx', `${dx}px`);
      el.style.setProperty('--flip-dy', `${dy}px`);
      el.setAttribute('data-flip', 'invert');
      requestAnimationFrame(() => {
        el.setAttribute('data-flip', 'play');
        el.addEventListener(
          'transitionend',
          () => {
            el.removeAttribute('data-flip');
            el.style.removeProperty('--flip-dx');
            el.style.removeProperty('--flip-dy');
          },
          { once: true },
        );
      });
    }
    rects.current.clear();
  }, []);

  return { capture, play };
}
