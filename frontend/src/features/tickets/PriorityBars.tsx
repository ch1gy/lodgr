import type { TicketPriority } from '../../api/types';
import styles from './PriorityBars.module.css';

const FILLED: Record<TicketPriority, number> = { low: 1, medium: 2, high: 3, urgent: 4 };

export function PriorityBars({ priority }: { priority: TicketPriority }) {
  const filled = FILLED[priority];
  return (
    <span className={styles.root}>
      <span className={styles.bars} aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={styles.bar} data-on={i < filled ? '' : undefined} />
        ))}
      </span>
      {priority}
    </span>
  );
}
