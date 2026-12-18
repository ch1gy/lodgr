import { cx } from './cx';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export function buttonClass(variant: ButtonVariant, size: ButtonSize, className?: string, iconOnly = false): string {
  return cx(styles.root, styles[variant], styles[size], iconOnly && styles.iconOnly, className);
}
