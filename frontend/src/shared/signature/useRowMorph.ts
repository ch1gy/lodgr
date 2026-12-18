import { useCallback, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useMorph, type DocumentWithVT } from '../../theme/MorphContext';

export type MorphVars = Record<'--vt-status' | '--vt-title' | '--vt-clock', string>;

const NAMED: MorphVars = { '--vt-status': 'sig-avatar', '--vt-title': 'sig-headline', '--vt-clock': 'sig-clock' };

export function shouldMorph(event: Pick<MouseEvent, 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'button'>): boolean {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return false;
  const doc = document as DocumentWithVT;
  if (typeof doc.startViewTransition !== 'function') return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function useRowMorph() {
  const { morphId, phase, setMorph } = useMorph();

  const sourceVars = useCallback(
    (id: string): MorphVars | undefined => (morphId === id && phase === 'source' ? NAMED : undefined),
    [morphId, phase],
  );

  const targetVars = useCallback(
    (id: string): MorphVars | undefined => (morphId === id && phase === 'target' ? NAMED : undefined),
    [morphId, phase],
  );

  const open = useCallback(
    (event: MouseEvent, id: string, go: () => void) => {
      if (!shouldMorph(event)) return;
      event.preventDefault();
      const doc = document as DocumentWithVT;
      flushSync(() => setMorph({ id, phase: 'source' }));
      const transition = doc.startViewTransition!(() => {
        flushSync(() => {
          setMorph({ id, phase: 'target' });
          go();
        });
      });
      void transition.finished.finally(() => setMorph(null));
    },
    [setMorph],
  );

  return { sourceVars, targetVars, open };
}
