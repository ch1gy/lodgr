import { dueTimestamp } from '../../utils/dueDate';
import { cx } from '../ui/cx';
import { useNow } from '../useNow';
import { formatSla, slaBucket, slaLabel } from './sla';
import styles from './SlaOdometer.module.css';

export interface SlaOdometerProps {
  dueDate: string | null;
  estimatedCompletion?: string | null;
  size?: 'sm' | 'md';
  withWords?: boolean;
}

const STRIP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Digit({ digit }: { digit: string }) {
  if (!/^\d$/.test(digit)) return <span className={styles.separator}>{digit}</span>;
  return (
    <span className={styles.slot} aria-hidden="true">
      <span className={styles.strip} style={{ '--digit': Number(digit) }}>
        {STRIP.map((n) => (
          <span key={n} className={styles.digit}>
            {n}
          </span>
        ))}
      </span>
    </span>
  );
}

export function SlaOdometer({ dueDate, estimatedCompletion, size = 'sm', withWords = false }: SlaOdometerProps) {
  const target = dueDate ?? estimatedCompletion ?? null;
  const targetMs = target ? dueTimestamp(target) : null;
  const now = useNow(targetMs !== null);

  if (targetMs === null) return null;

  const ms = targetMs - now;
  const bucket = slaBucket(ms);
  const { display } = formatSla(ms);

  return (
    <span role="timer" aria-label={slaLabel(ms, display)} className={cx(styles.root, styles[bucket], styles[size])}>
      {withWords && <span className={styles.words}>{bucket === 'over' ? 'Overdue' : 'Due in'}</span>}
      <span className={styles.digits} aria-hidden="true">
        {display.split('').map((ch, i) => (
          <Digit key={i} digit={ch} />
        ))}
      </span>
    </span>
  );
}
