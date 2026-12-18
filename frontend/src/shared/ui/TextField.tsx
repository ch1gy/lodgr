import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Field } from '@base-ui/react/field';
import { Kbd } from './Kbd';
import { cx } from './cx';
import styles from './TextField.module.css';

export interface TextFieldProps
  extends Omit<ComponentPropsWithoutRef<'input'>, 'style' | 'className' | 'type' | 'children' | 'size'> {
  label: string;
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  type?: 'text' | 'email' | 'password' | 'search' | 'number' | 'url' | 'tel';
  shortcut?: string;
  className?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hideLabel, hint, error, type = 'text', shortcut, className, ...rest },
  ref,
) {
  return (
    <Field.Root invalid={Boolean(error)} className={cx(styles.root, className)}>
      <Field.Label className={cx(styles.label, hideLabel && styles.hidden)}>{label}</Field.Label>
      <div className={styles.control}>
        <Field.Control {...rest} ref={ref} type={type} className={styles.input} />
        {shortcut && (
          <span className={styles.shortcut}>
            <Kbd keys={shortcut.split('+')} />
          </span>
        )}
      </div>
      {hint && <Field.Description className={styles.hint}>{hint}</Field.Description>}
      {error && (
        <Field.Error match className={styles.error}>
          {error}
        </Field.Error>
      )}
    </Field.Root>
  );
});
