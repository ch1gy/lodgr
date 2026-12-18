import { useCallback, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useMorph, type DocumentWithVT } from '../../theme/MorphContext';

const CLEAR_AFTER_MS = 700;

export function useRowMorph() {
  const navigate = useNavigate();
  const { morphId, setMorphId } = useMorph();

  const open = useCallback(
    (event: MouseEvent, ticketId: string) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const doc = document as DocumentWithVT;
      if (typeof doc.startViewTransition !== 'function') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      event.preventDefault();
      flushSync(() => setMorphId(ticketId));
      doc.startViewTransition(() => {
        flushSync(() => navigate(`/tickets/${ticketId}`));
      });
      setTimeout(() => setMorphId(null), CLEAR_AFTER_MS);
    },
    [navigate, setMorphId],
  );

  return { morphId, open };
}
