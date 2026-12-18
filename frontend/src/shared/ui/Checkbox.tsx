import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { Field } from '@base-ui/react/field';
import { Check, Minus } from 'lucide-react';
import { VisuallyHidden } from './VisuallyHidden';
import styles from './Checkbox.module.css';

export interface CheckboxProps {
  label: string;
  hideLabel?: boolean;
  checked: boolean;
  indeterminate?: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({ label, hideLabel, checked, indeterminate, onCheckedChange, disabled, className }: CheckboxProps) {
  return (
    <Field.Root className={className}>
      <Field.Label className={styles.root}>
      <BaseCheckbox.Root
        className={styles.box}
        checked={checked}
        indeterminate={indeterminate}
        disabled={disabled}
        onCheckedChange={(next) => onCheckedChange(next)}
      >
        <BaseCheckbox.Indicator className={styles.indicator} keepMounted={false}>
          {indeterminate ? <Minus className={styles.icon} /> : <Check className={styles.icon} />}
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      {hideLabel ? <VisuallyHidden>{label}</VisuallyHidden> : <span className={styles.label}>{label}</span>}
      </Field.Label>
    </Field.Root>
  );
}
