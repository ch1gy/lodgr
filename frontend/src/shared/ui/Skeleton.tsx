import { cx } from './cx';
import styles from './Skeleton.module.css';

export interface SkeletonProps {
  width?: string;
  height?: string;
  shape?: 'line' | 'circle' | 'block';
  className?: string;
}

export function Skeleton({ width = 'space-12', height = 'space-5', shape = 'line', className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={cx(styles.root, styles[shape], className)}
      style={{ '--sk-w': `var(--${width})`, '--sk-h': `var(--${height})` }}
    />
  );
}
