import { fmtDateTime, timeAgo } from '../../../utils/format';
import styles from './Values.module.css';

export interface DateTextProps {
  value: string;
  mode: 'date' | 'relative' | 'datetime';
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function formatDate(value: string): string {
  const date = DATE_ONLY.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function DateText({ value, mode }: DateTextProps) {
  const text = mode === 'date' ? formatDate(value) : mode === 'relative' ? timeAgo(value) : fmtDateTime(value);
  return (
    <time dateTime={value} className={styles.date}>
      {text}
    </time>
  );
}
