import type { TicketPriority } from '../../api/types';
import styles from './PriorityBars.module.css';

const LEVEL: Record<TicketPriority, number> = { low: 1, medium: 2, high: 3, urgent: 4 };

export function PriorityBars({ priority }: { priority: TicketPriority }) {
  const level = LEVEL[priority];
  return (
    <span className={styles.root} data-priority={priority}>
      <span className={styles.bars} aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={styles.bar} data-on={n <= level ? '' : undefined} style={{ '--n': n }} />
        ))}
      </span>
      <span className={styles.word}>{priority}</span>
    </span>
  );
}
