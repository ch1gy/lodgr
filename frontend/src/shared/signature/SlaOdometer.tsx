import { useEffect, useState } from 'react';
import { formatSla, slaBucket, slaLabel, slaTargetMs } from '../../utils/sla';
import { VisuallyHidden } from '../ui/VisuallyHidden';
import { cx } from '../ui/cx';
import styles from './SlaOdometer.module.css';

export interface SlaOdometerProps {
  dueDate: string | null;
  estimatedCompletion?: string | null;
  size?: 'sm' | 'md';
  className?: string;
}

function Digit({ char }: { char: string }) {
  if (!/^\d$/.test(char)) return <span className={styles.sep}>{char}</span>;
  return (
    <span className={styles.slot} aria-hidden="true">
      <span className={styles.strip} style={{ '--digit': Number(char) }}>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={styles.cell}>
            {i}
          </span>
        ))}
      </span>
    </span>
  );
}

export function SlaOdometer({ dueDate, estimatedCompletion, size = 'sm', className }: SlaOdometerProps) {
  const target = slaTargetMs(dueDate, estimatedCompletion);
  const [now, setNow] = useState(() => Date.now());
  const msLeft = target === null ? null : target - now;
  const ticking = msLeft !== null && formatSla(msLeft).ticking;

  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  if (msLeft === null) {
    return (
      <span className={cx(styles.none, className)}>
        <span aria-hidden="true">–</span>
        <VisuallyHidden>No due date</VisuallyHidden>
      </span>
    );
  }

  const { display } = formatSla(msLeft);
  const bucket = slaBucket(msLeft);

  return (
    <span role="timer" aria-label={slaLabel(msLeft)} data-bucket={bucket} data-size={size} className={cx(styles.root, className)}>
      {display.split('').map((char, i) => (
        <Digit key={i} char={char} />
      ))}
      {bucket === 'over' && (
        <span className={styles.breach} aria-hidden="true">
          ▲
        </span>
      )}
    </span>
  );
}
