import type { ReactNode } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import styles from './CommandList.module.css';

export interface CommandItem {
  id: string;
  label: string;
  detail?: string;
  icon?: ReactNode;
  onSelect: () => void;
}

export interface CommandGroup {
  label: string;
  items: CommandItem[];
}

export interface CommandListProps {
  label: string;
  placeholder: string;
  query: string;
  onQueryChange: (query: string) => void;
  groups: CommandGroup[];
  emptyText: string;
}

export function CommandList({ label, placeholder, query, onQueryChange, groups, emptyText }: CommandListProps) {
  const groupItems = groups.filter((g) => g.items.length > 0).map((g) => ({ value: g.label, items: g.items }));
  return (
    <Autocomplete.Root
      items={groupItems}
      mode="none"
      inline
      open
      autoHighlight="always"
      value={query}
      onValueChange={(next) => onQueryChange(next)}
      itemToStringValue={(item: CommandItem) => item.label}
    >
      <Autocomplete.Input aria-label={label} placeholder={placeholder} className={styles.input} autoComplete="off" spellCheck={false} />
      <Autocomplete.List className={styles.list}>
        {(group: { value: string; items: CommandItem[] }) => (
          <Autocomplete.Group key={group.value} items={group.items} className={styles.group}>
            <Autocomplete.GroupLabel className={styles.groupLabel}>{group.value}</Autocomplete.GroupLabel>
            <Autocomplete.Collection>
              {(item: CommandItem) => (
                <Autocomplete.Item key={item.id} value={item} onClick={item.onSelect} className={styles.item}>
                  {item.icon && <span className={styles.icon}>{item.icon}</span>}
                  <span className={styles.text}>
                    <span className={styles.itemLabel}>{item.label}</span>
                    {item.detail && <span className={styles.itemDetail}>{item.detail}</span>}
                  </span>
                </Autocomplete.Item>
              )}
            </Autocomplete.Collection>
          </Autocomplete.Group>
        )}
      </Autocomplete.List>
      {groupItems.length === 0 && (
        <p className={styles.empty} role="status">
          {emptyText}
        </p>
      )}
    </Autocomplete.Root>
  );
}
