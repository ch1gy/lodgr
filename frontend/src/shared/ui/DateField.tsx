import { useEffect, useState } from 'react';
import { Field } from '@base-ui/react/field';
import { Popover as BasePopover } from '@base-ui/react/popover';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/style.css';
import { CalendarDays } from 'lucide-react';
import { desktopPickerQuery } from '../breakpoints';
import { useMediaQuery } from '../useMediaQuery';
import { IconButton } from './IconButton';
import { cx } from './cx';
import textStyles from './TextField.module.css';
import styles from './DateField.module.css';

export interface DateFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  className?: string;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function parse(value: string): Date | undefined {
  if (!ISO.test(value)) return undefined;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : undefined;
}

function format(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function DateField({ label, value, onChange, min, max, className }: DateFieldProps) {
  const wide = useMediaQuery(desktopPickerQuery);
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);

  useEffect(() => setText(value), [value]);

  const minDate = min ? parse(min) : undefined;
  const maxDate = max ? parse(max) : undefined;

  if (!wide) {
    return (
      <Field.Root className={cx(textStyles.root, className)}>
        <Field.Label className={textStyles.label}>{label}</Field.Label>
        <Field.Control
          type="date"
          value={value}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          className={textStyles.input}
        />
      </Field.Root>
    );
  }

  return (
    <Field.Root className={cx(textStyles.root, className)}>
      <Field.Label className={textStyles.label}>{label}</Field.Label>
      <div className={styles.row}>
        <Field.Control
          type="text"
          inputMode="numeric"
          placeholder="yyyy-mm-dd"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (parse(e.target.value)) onChange(e.target.value);
          }}
          className={textStyles.input}
        />
        <BasePopover.Root open={open} onOpenChange={setOpen}>
          <BasePopover.Trigger render={<IconButton icon={CalendarDays} label={`Open calendar for ${label}`} variant="secondary" />} />
          <BasePopover.Portal>
            <BasePopover.Positioner className={styles.positioner} sideOffset={6}>
              <BasePopover.Popup aria-label={`${label} calendar`} className={styles.popup}>
                <DayPicker
                  mode="single"
                  selected={parse(value)}
                  defaultMonth={parse(value) ?? minDate}
                  disabled={[...(minDate ? [{ before: minDate }] : []), ...(maxDate ? [{ after: maxDate }] : [])]}
                  onSelect={(date) => {
                    if (!date) return;
                    onChange(format(date));
                    setOpen(false);
                  }}
                />
              </BasePopover.Popup>
            </BasePopover.Positioner>
          </BasePopover.Portal>
        </BasePopover.Root>
      </div>
    </Field.Root>
  );
}
