import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { cx } from './cx';
import styles from './Segmented.module.css';

export interface SegmentedOption {
  value: string;
  label: string;
}

export interface SegmentedProps {
  label: string;
  options: SegmentedOption[];
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
}

export function Segmented({ label, options, value, onValueChange, className }: SegmentedProps) {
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
          {o.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
