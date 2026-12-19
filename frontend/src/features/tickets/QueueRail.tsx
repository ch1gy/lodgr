import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TicketResponse } from '../../api/types';
import { SlaOdometer } from '../../shared/signature/SlaOdometer';
import { IconButton } from '../../shared/ui/IconButton';
import { StatusBadge } from '../../shared/ui/values/StatusBadge';
import { isUrgentOpen } from '../../utils/sla';
import styles from './QueueRail.module.css';

export interface QueueRailProps {
  tickets: TicketResponse[];
  total: number;
  currentId: string;
  collapsed: boolean;
  onToggle: () => void;
}

const VISIBLE = 12;

export function QueueRail({ tickets, total, currentId, collapsed, onToggle }: QueueRailProps) {
  const urgent = tickets.filter((t) => isUrgentOpen(t.priority, t.status)).length;
  return (
    <aside className={styles.root} data-collapsed={collapsed ? '' : undefined} aria-label="Queue">
      <div className={styles.head}>
        <h2 className={styles.title}>Queue</h2>
        <span className={styles.count}>{total}</span>
        <IconButton
          icon={collapsed ? ChevronRight : ChevronLeft}
          label={collapsed ? 'Expand queue' : 'Collapse queue'}
          size="sm"
          onClick={onToggle}
          aria-expanded={!collapsed}
        />
      </div>
      {collapsed ? (
        <p className={styles.strip}>
          <span className={styles.stripCount}>{urgent}</span>
          <span className={styles.stripLabel}>urgent of {total}</span>
        </p>
      ) : (
        <ul className={styles.list}>
          {tickets.slice(0, VISIBLE).map((t) => (
            <li key={t.id}>
              <Link to={`/tickets/${t.id}`} className={styles.item} aria-current={t.id === currentId ? 'page' : undefined}>
                <StatusBadge kind="ticket" status={t.status} shapeOnly />
                <span className={styles.name}>{t.title}</span>
                {t.status !== 'closed' && <SlaOdometer dueDate={t.due_date} estimatedCompletion={t.estimated_completion} size="sm" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
