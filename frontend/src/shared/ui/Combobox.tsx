import { type ReactNode } from 'react';
import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import { Field } from '@base-ui/react/field';
import { ChevronDown } from 'lucide-react';
import { cx } from './cx';
import styles from './Combobox.module.css';

export interface ComboboxProps<T> {
  label: string;
  items: T[];
  itemKey: (item: T) => string;
  itemLabel: (item: T) => string;
  itemDetail?: (item: T) => ReactNode;
  value: T | null;
  onValueChange: (value: T | null) => void;
  placeholder: string;
  emptyText: string;
  loading?: boolean;
  className?: string;
}

export function Combobox<T>({
  label,
  items,
  itemKey,
  itemLabel,
  itemDetail,
  value,
  onValueChange,
  placeholder,
  emptyText,
  loading,
  className,
}: ComboboxProps<T>) {
  return (
    <BaseCombobox.Root
      items={items}
      value={value}
      onValueChange={(next) => onValueChange(next as T | null)}
      itemToStringLabel={itemLabel}
      itemToStringValue={itemKey}
    >
      <Field.Root className={cx(styles.root, className)}>
        <Field.Label className={styles.label}>{label}</Field.Label>
        <BaseCombobox.InputGroup className={styles.group}>
          <BaseCombobox.Input placeholder={placeholder} className={styles.input} />
          <BaseCombobox.Trigger className={styles.trigger}>
            <ChevronDown className={styles.chevron} />
          </BaseCombobox.Trigger>
        </BaseCombobox.InputGroup>
      </Field.Root>
      <BaseCombobox.Portal>
        <BaseCombobox.Positioner className={styles.positioner} sideOffset={4}>
          <BaseCombobox.Popup className={styles.popup}>
            {loading ? (
              <div role="status" className={styles.status}>
                Loading
              </div>
            ) : (
              <BaseCombobox.Empty className={styles.status}>{emptyText}</BaseCombobox.Empty>
            )}
            <BaseCombobox.List className={styles.list}>
              {(item: T) => (
                <BaseCombobox.Item key={itemKey(item)} value={item} className={styles.item}>
                  <span>{itemLabel(item)}</span>
                  {itemDetail && <span className={styles.detail}>{itemDetail(item)}</span>}
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  );
}
