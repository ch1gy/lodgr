import { useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { tickets as ticketsApi } from '../../api/tickets';
import type { TicketStatus } from '../../api/types';
import { extractApiError } from '../../utils/format';
import { resolveSteps } from '../../utils/ticketTransitions';
import { toast } from '../ui/toast';
import { createPendingAction, type PendingAction } from './pendingAction';
import { DRAG_PX, lockAxis, rubberBand, swipeOutcome, THRESHOLD_RATIO } from './swipe';
import styles from './SwipeRow.module.css';

const UNDO_WINDOW_MS = 2400;

export interface SwipeRowProps {
  id: string;
  status: TicketStatus;
  children: ReactNode;
}

export function SwipeRow({ id, status, children }: SwipeRowProps) {
  const queryClient = useQueryClient();
  const wrapRef = useRef<HTMLDivElement>(null);
  const startX = useRef(0);
  const startY = useRef(0);
  const dx = useRef(0);
  const dragging = useRef(false);
  const didDrag = useRef(false);
  const axis = useRef<'h' | 'v' | null>(null);
  const threshold = useRef(130);
  const captured = useRef<{ el: HTMLElement; pointerId: number } | null>(null);

  const setX = useCallback((x: number, animated: boolean) => {
    const el = wrapRef.current;
    if (!el) return;
    if (animated) el.dataset.animating = '';
    else delete el.dataset.animating;
    el.style.setProperty('--swipe-x', `${x}px`);
  }, []);

  const restore = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    delete el.dataset.gone;
    setX(0, true);
  }, [setX]);

  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: ['tickets'] }), [queryClient]);

  const fail = useCallback(
    (error: unknown, fallback: string) => {
      restore();
      toast.show({ title: extractApiError(error, fallback), tone: 'error' });
    },
    [restore],
  );

  const latest = useRef({ id, status, fail, refresh });
  useEffect(() => {
    latest.current = { id, status, fail, refresh };
  });

  const pendingRef = useRef<PendingAction | null>(null);
  if (pendingRef.current === null) {
    pendingRef.current = createPendingAction(() => {
      const current = latest.current;
      resolveSteps(current.status)
        .reduce<Promise<void>>(
          (chain, step) => chain.then(() => (step === 'ack' ? ticketsApi.ack(current.id) : ticketsApi.close(current.id))),
          Promise.resolve(),
        )
        .catch((error) => current.fail(error, 'Could not resolve the ticket'))
        .finally(() => void current.refresh());
    }, UNDO_WINDOW_MS);
  }
  const pendingClose = pendingRef.current;

  useEffect(() => () => pendingClose.flush(), [pendingClose]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    startX.current = e.clientX;
    startY.current = e.clientY;
    dx.current = 0;
    dragging.current = true;
    didDrag.current = false;
    axis.current = null;
    threshold.current = (wrapRef.current?.offsetWidth ?? 400) * THRESHOLD_RATIO;
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const moveX = e.clientX - startX.current;
    const moveY = e.clientY - startY.current;
    if (axis.current === null) {
      axis.current = lockAxis(moveX, moveY);
      if (axis.current === 'h') {
        const el = e.currentTarget;
        try {
          el.setPointerCapture(e.pointerId);
          captured.current = { el, pointerId: e.pointerId };
        } catch {
          captured.current = null;
        }
      }
    }
    if (axis.current !== 'h') return;
    if (Math.abs(moveX) > DRAG_PX) didDrag.current = true;
    dx.current = moveX;
    setX(rubberBand(moveX, threshold.current), false);
  };

  const onPointerUp = () => {
    if (captured.current) {
      try {
        captured.current.el.releasePointerCapture(captured.current.pointerId);
      } catch {
        captured.current = null;
      }
      captured.current = null;
    }
    if (!dragging.current) return;
    dragging.current = false;
    const outcome = swipeOutcome(dx.current, threshold.current, status);

    if (outcome === 'acknowledge') {
      setX(0, true);
      ticketsApi
        .ack(id)
        .then(() => toast.show({ title: 'Ticket acknowledged', tone: 'success' }))
        .catch((error) => fail(error, 'Could not acknowledge the ticket'))
        .finally(() => void refresh());
      navigator.vibrate?.(8);
    } else if (outcome === 'resolve') {
      const el = wrapRef.current;
      if (el) el.dataset.gone = '';
      navigator.vibrate?.([16, 50, 16]);
      toast.show({
        title: 'Ticket resolved',
        action: {
          label: 'Undo',
          onClick: () => {
            pendingClose.cancel();
            restore();
          },
        },
      });
      pendingClose.start();
    } else {
      setX(0, true);
    }
  };

  const onClickCapture = (e: React.MouseEvent) => {
    if (didDrag.current) {
      e.preventDefault();
      e.stopPropagation();
      didDrag.current = false;
    }
  };

  return (
    <div
      className={styles.root}
      onClickCapture={onClickCapture}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className={styles.rails} aria-hidden="true">
        <span className={styles.ack}>
          <Check className={styles.icon} /> Acknowledge
        </span>
        <span className={styles.resolve}>
          Resolve <X className={styles.icon} />
        </span>
      </div>
      <div ref={wrapRef} className={styles.slide}>
        {children}
      </div>
    </div>
  );
}
