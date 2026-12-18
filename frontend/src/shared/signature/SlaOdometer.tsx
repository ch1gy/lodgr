import { useEffect, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { dueTimestamp } from '../../utils/dueDate';
import { cx } from '../ui/cx';
import { formatSla, slaBucket } from './sla';
import styles from './SlaOdometer.module.css';

export interface SlaOdometerProps {
  dueDate: string | null;
  estimatedCompletion?: string | null;
  size?: 'sm' | 'md';
  urgent?: boolean;
  className?: string;
}

const DIGITS = Array.from({ length: 10 }, (_, i) => i);

function Digit({ value }: { value: number }) {
  return (
    <span className={styles.slot} aria-hidden="true">
      <span className={styles.strip} style={{ '--digit': value }}>
        {DIGITS.map((d) => (
          <span key={d} className={styles.digit}>
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

export function SlaOdometer({ dueDate, estimatedCompletion, size = 'sm', urgent = false, className }: SlaOdometerProps) {
  const target = dueTimestamp(dueDate, estimatedCompletion);
  const [now, setNow] = useState(() => Date.now());
  const ms = target === null ? null : target - now;
  const ticks = ms !== null && formatSla(ms).ticks;

  useEffect(() => {
    if (!ticks) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticks]);

  if (ms === null) return null;

  const bucket = slaBucket(ms);
  const look = urgent && bucket !== 'over' ? 'hot' : bucket;
  const { display } = formatSla(ms);
  const label = bucket === 'over' ? `SLA breached ${display} ago` : `${display} remaining`;

  return (
    <span className={cx(styles.root, styles[size], className)} data-bucket={look} role="img" aria-label={label}>
      {bucket === 'over' && <TriangleAlert className={styles.alert} aria-hidden="true" />}
      {display.split('').map((ch, i) =>
        /\d/.test(ch) ? (
          <Digit key={i} value={Number(ch)} />
        ) : (
          <span key={i} className={styles.sep} aria-hidden="true">
            {ch === ' ' ? '\u00a0' : ch}
          </span>
        ),
      )}
    </span>
  );
}
