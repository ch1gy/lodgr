import { useEffect, useRef, type ReactNode } from 'react';
import type { TicketStatus } from '../../api/types';
import { extractApiError } from '../../utils/format';
import { toast } from '../ui/toast';
import styles from './SwipeRow.module.css';

const RESISTANCE = 0.2;
const AXIS_LOCK_PX = 6;
const DRAG_PX = 4;
const UNDO_MS = 2400;

export interface SwipeRowProps {
  status: TicketStatus;
  onAcknowledge: () => Promise<unknown>;
  onResolve: () => Promise<unknown>;
  children: ReactNode;
}

export function SwipeRow({ status, onAcknowledge, onResolve, children }: SwipeRowProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const handlers = useRef({ status, onAcknowledge, onResolve });
  const pendingResolve = useRef<{ timer: ReturnType<typeof setTimeout> } | null>(null);

  useEffect(() => {
    handlers.current = { status, onAcknowledge, onResolve };
  });

  useEffect(() => {
    const wrap = wrapRef.current;
    const surface = surfaceRef.current;
    if (!wrap || !surface) return;

    let startX = 0;
    let startY = 0;
    let dx = 0;
    let tracking = false;
    let didDrag = false;
    let axis: 'h' | 'v' | null = null;
    let threshold = 130;
    let captured: number | null = null;

    const place = (value: string, dragging: boolean) => {
      surface.toggleAttribute('data-dragging', dragging);
      surface.style.setProperty('--swipe-x', value);
    };

    const restore = () => {
      surface.removeAttribute('data-gone');
      place('0', false);
    };

    const runResolve = async () => {
      pendingResolve.current = null;
      try {
        await handlers.current.onResolve();
      } catch (error) {
        restore();
        toast.show({ title: extractApiError(error, 'Could not resolve the ticket'), tone: 'error' });
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      startX = e.clientX;
      startY = e.clientY;
      dx = 0;
      tracking = true;
      didDrag = false;
      axis = null;
      threshold = wrap.offsetWidth * 0.33;
    };

    const onMove = (e: PointerEvent) => {
      if (!tracking) return;
      const mx = e.clientX - startX;
      const my = e.clientY - startY;
      if (axis === null && (Math.abs(mx) > AXIS_LOCK_PX || Math.abs(my) > AXIS_LOCK_PX)) {
        axis = Math.abs(mx) > Math.abs(my) ? 'h' : 'v';
        if (axis === 'h') {
          try {
            wrap.setPointerCapture(e.pointerId);
            captured = e.pointerId;
          } catch {
            captured = null;
          }
        }
      }
      if (axis !== 'h') return;
      if (Math.abs(mx) > DRAG_PX) didDrag = true;
      dx = mx;
      const abs = Math.abs(mx);
      const effective = abs > threshold ? threshold + (abs - threshold) * RESISTANCE : abs;
      place(`${Math.sign(mx) * effective}px`, true);
    };

    const onUp = () => {
      if (captured !== null) {
        try {
          wrap.releasePointerCapture(captured);
        } catch {
          captured = null;
        }
        captured = null;
      }
      if (!tracking) return;
      tracking = false;
      const { status: current } = handlers.current;

      if (dx > threshold && current === 'open') {
        place('0', false);
        navigator.vibrate?.(8);
        handlers.current
          .onAcknowledge()
          .then(() => toast.show({ title: 'Acknowledged', tone: 'success' }))
          .catch((error) => toast.show({ title: extractApiError(error, 'Could not acknowledge the ticket'), tone: 'error' }));
      } else if (dx < -threshold && current !== 'closed') {
        surface.setAttribute('data-gone', '');
        place('-110%', false);
        navigator.vibrate?.([16, 50, 16]);
        const timer = setTimeout(() => {
          void runResolve();
        }, UNDO_MS);
        pendingResolve.current = { timer };
        toast.show({
          title: 'Ticket resolved',
          action: {
            label: 'Undo',
            onClick: () => {
              if (pendingResolve.current) clearTimeout(pendingResolve.current.timer);
              pendingResolve.current = null;
              restore();
            },
          },
        });
      } else {
        place('0', false);
      }
    };

    const onClickCapture = (e: MouseEvent) => {
      if (!didDrag) return;
      e.preventDefault();
      e.stopPropagation();
      didDrag = false;
    };

    wrap.addEventListener('pointerdown', onDown);
    wrap.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerup', onUp);
    wrap.addEventListener('pointercancel', onUp);
    wrap.addEventListener('click', onClickCapture, true);

    return () => {
      wrap.removeEventListener('pointerdown', onDown);
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerup', onUp);
      wrap.removeEventListener('pointercancel', onUp);
      wrap.removeEventListener('click', onClickCapture, true);
      if (pendingResolve.current) {
        clearTimeout(pendingResolve.current.timer);
        pendingResolve.current = null;
        void handlers.current.onResolve().catch((error) => {
          toast.show({ title: extractApiError(error, 'Could not resolve the ticket'), tone: 'error' });
        });
      }
    };
  }, []);

  return (
    <div ref={wrapRef} className={styles.wrap}>
      <div className={styles.acknowledge} aria-hidden="true">
        Acknowledge
      </div>
      <div className={styles.resolve} aria-hidden="true">
        Resolve
      </div>
      <div ref={surfaceRef} className={styles.surface}>
        {children}
      </div>
    </div>
  );
}
