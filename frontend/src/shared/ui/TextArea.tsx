import { forwardRef, useCallback, useEffect, useRef, type ComponentPropsWithoutRef, type KeyboardEvent } from 'react';
import { Field } from '@base-ui/react/field';
import { cx } from './cx';
import styles from './TextField.module.css';
import areaStyles from './TextArea.module.css';

export interface TextAreaProps
  extends Omit<ComponentPropsWithoutRef<'textarea'>, 'style' | 'className' | 'children' | 'rows'> {
  label: string;
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  minRows?: number;
  maxRows?: number;
  onModEnter?: () => void;
  className?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, hideLabel, hint, error, minRows = 3, maxRows = 12, onModEnter, onKeyDown, onInput, className, ...rest },
  forwardedRef,
) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);

  const setRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      innerRef.current = node;
      if (typeof forwardedRef === 'function') forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    },
    [forwardedRef],
  );

  const grow = useCallback(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.setProperty('--ta-height', 'auto');
    el.style.setProperty('--ta-height', `${el.scrollHeight}px`);
  }, []);

  useEffect(grow, [grow, rest.value]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (onModEnter && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onModEnter();
    }
  };

  return (
    <Field.Root invalid={Boolean(error)} className={cx(styles.root, className)}>
      <Field.Label className={cx(styles.label, hideLabel && styles.hidden)}>{label}</Field.Label>
      <Field.Control
        className={cx(styles.input, areaStyles.area)}
        render={
          <textarea
            {...rest}
            ref={setRef}
            style={{ '--min-rows': minRows, '--max-rows': maxRows }}
            onKeyDown={handleKeyDown}
            onInput={(e) => {
              onInput?.(e);
              grow();
            }}
          />
        }
      />
      {hint && <Field.Description className={styles.hint}>{hint}</Field.Description>}
      {error && (
        <Field.Error match className={styles.error}>
          {error}
        </Field.Error>
      )}
    </Field.Root>
  );
});
