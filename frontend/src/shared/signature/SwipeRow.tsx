import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { tickets as ticketsApi } from '../../api/tickets';
import { resolveTicket } from './resolveTicket';
import type { TicketStatus } from '../../api/types';
import { extractApiError } from '../../utils/format';
import { toast } from '../ui/toast';
import styles from './SwipeRow.module.css';

const RESISTANCE = 0.2;
const UNDO_WINDOW_MS = 2400;
const AXIS_LOCK_PX = 6;
const DRAG_PX = 4;

export interface SwipeRowProps {
  id: string;
  status: TicketStatus;
  enabled: boolean;
  children: ReactNode;
}

interface PendingClose {
  timer: ReturnType<typeof setTimeout>;
  toastId: string;
}

export function SwipeRow({ id, status, enabled, children }: SwipeRowProps) {
  const qc = useQueryClient();
  const rootRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const start = useRef({ x: 0, y: 0 });
  const dx = useRef(0);
  const dragging = useRef(false);
  const didDrag = useRef(false);
  const axis = useRef<'h' | 'v' | null>(null);
  const threshold = useRef(0);
  const captured = useRef<{ el: HTMLDivElement; pointerId: number } | null>(null);
  const pending = useRef<PendingClose | null>(null);

  const setState = useCallback((state: 'idle' | 'dragging' | 'settling' | 'gone') => {
    surfaceRef.current?.setAttribute('data-state', state);
  }, []);

  const setOffset = useCallback((px: number) => {
    const el = surfaceRef.current;
    if (!el) return;
    el.style.setProperty('--swipe-x', `${px}px`);
    rootRef.current?.setAttribute('data-direction', px === 0 ? 'none' : px > 0 ? 'right' : 'left');
  }, []);

  const restore = useCallback(() => {
    setState('settling');
    setOffset(0);
  }, [setOffset, setState]);

  const commitClose = useCallback(
    (mounted: boolean) => {
      pending.current = null;
      resolveTicket(id, status)
        .then(() => qc.invalidateQueries({ queryKey: ['tickets'] }))
        .catch((error: unknown) => {
          if (mounted) restore();
          toast.show({ title: extractApiError(error, 'Could not resolve the ticket'), tone: 'error' });
        });
    },
    [id, status, qc, restore],
  );

  const commitRef = useRef(commitClose);
  useEffect(() => {
    commitRef.current = commitClose;
  }, [commitClose]);

  useEffect(() => {
    return () => {
      const current = pending.current;
      if (!current) return;
      clearTimeout(current.timer);
      toast.close(current.toastId);
      commitRef.current(false);
    };
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!enabled || pending.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY };
    dx.current = 0;
    dragging.current = true;
    didDrag.current = false;
    axis.current = null;
    threshold.current = (surfaceRef.current?.offsetWidth ?? 0) * 0.33;
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const moveX = e.clientX - start.current.x;
    const moveY = e.clientY - start.current.y;
    if (axis.current === null && (Math.abs(moveX) > AXIS_LOCK_PX || Math.abs(moveY) > AXIS_LOCK_PX)) {
      axis.current = Math.abs(moveX) > Math.abs(moveY) ? 'h' : 'v';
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
    const abs = Math.abs(moveX);
    const limit = threshold.current;
    const effective = abs > limit ? limit + (abs - limit) * RESISTANCE : abs;
    setState('dragging');
    setOffset(Math.sign(moveX) * effective);
  };

  const finish = () => {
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
    const moved = dx.current;
    const limit = threshold.current;

    if (moved > limit && status === 'open') {
      restore();
      ticketsApi
        .ack(id)
        .then(() => {
          void qc.invalidateQueries({ queryKey: ['tickets'] });
          toast.show({ title: 'Acknowledged' });
        })
        .catch((error: unknown) => {
          toast.show({ title: extractApiError(error, 'Could not acknowledge the ticket'), tone: 'error' });
        });
      navigator.vibrate?.(8);
      return;
    }

    if (moved < -limit && status !== 'closed') {
      setState('gone');
      navigator.vibrate?.([16, 50, 16]);
      const undo = () => {
        const current = pending.current;
        if (current) clearTimeout(current.timer);
        pending.current = null;
        restore();
      };
      const toastId = toast.show({ title: 'Ticket resolved', action: { label: 'Undo', onClick: undo } });
      pending.current = { toastId, timer: setTimeout(() => commitClose(true), UNDO_WINDOW_MS) };
      return;
    }

    restore();
  };

  const onClickCapture = (e: MouseEvent) => {
    if (didDrag.current) {
      e.preventDefault();
      e.stopPropagation();
      didDrag.current = false;
    }
  };

  return (
    <div
      ref={rootRef}
      className={styles.root}
      data-enabled={enabled ? '' : undefined}
      data-direction="none"
      onClickCapture={onClickCapture}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      {enabled && (
        <>
          <div className={styles.railAck} aria-hidden="true">
            Acknowledge
          </div>
          <div className={styles.railResolve} aria-hidden="true">
            Resolve
          </div>
        </>
      )}
      <div ref={surfaceRef} className={styles.surface} data-state="idle">
        {children}
      </div>
    </div>
  );
}
