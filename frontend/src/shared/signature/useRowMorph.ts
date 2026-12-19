import { useCallback, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useMorph, type DocumentWithVT } from '../../theme/MorphContext';

export function useRowMorph() {
  const navigate = useNavigate();
  const { morphId, setMorphId } = useMorph();

  const open = useCallback(
    (e: MouseEvent, id: string, to: string) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const doc = document as DocumentWithVT;
      if (typeof doc.startViewTransition !== 'function') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      e.preventDefault();
      flushSync(() => setMorphId(id));
      const transition = doc.startViewTransition(() => {
        flushSync(() => navigate(to));
      });
      const clear = () => setMorphId(null);
      transition.finished.then(clear, clear);
    },
    [navigate, setMorphId],
  );

  return { morphId, open };
}
