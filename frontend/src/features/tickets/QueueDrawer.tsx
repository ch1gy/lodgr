import { Link } from 'react-router-dom';
import { Drawer, ShortId, StatusBadge } from '../../shared/ui';
import type { TicketResponse } from '../../api/types';
import { isUrgentOpen } from './ticketList';
import styles from './QueueDrawer.module.css';

export interface QueueDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tickets: TicketResponse[];
  total: number;
  currentId: string;
}

export function QueueDrawer({ open, onOpenChange, tickets, total, currentId }: QueueDrawerProps) {
  return (
    <Drawer title="Queue" description={`${total} ticket${total === 1 ? '' : 's'}`} side="left" open={open} onOpenChange={onOpenChange}>
      <ul className={styles.list} aria-label="Queue">
        {tickets.slice(0, 12).map((t) => (
          <li key={t.id}>
            <Link
              to={`/tickets/${t.id}`}
              className={styles.item}
              aria-current={t.id === currentId ? 'page' : undefined}
              onClick={() => onOpenChange(false)}
            >
              <span className={styles.line}>
                <ShortId id={t.id} />
                {isUrgentOpen(t) && <span className={styles.urgent}>Urgent</span>}
              </span>
              <span className={styles.title}>{t.title}</span>
              <StatusBadge kind="ticket" status={t.status} />
            </Link>
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
