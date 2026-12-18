import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { cx } from './cx';
import styles from './FilterBar.module.css';

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
}

export interface FilterBarProps {
  label: string;
  options: FilterOption[];
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}

export function FilterBar({ label, options, value, onValueChange, className }: FilterBarProps) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(next) => {
        if (next[0] !== undefined) onValueChange(next[0]);
      }}
      className={cx(styles.root, className)}
    >
      {options.map((o) => (
        <Toggle key={o.value} value={o.value} className={styles.item}>
          <span>{o.label}</span>
          {o.count !== undefined && <span className={styles.count}>{o.count}</span>}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
