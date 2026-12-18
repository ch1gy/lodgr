import type { ReactNode } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { Search } from 'lucide-react';
import { Kbd } from './Kbd';
import styles from './CommandDialog.module.css';

export interface CommandItem {
  id: string;
  label: string;
  detail?: string;
  leading?: ReactNode;
  badge?: string;
  onSelect: () => void;
}

export interface CommandGroup {
  value: string;
  items: CommandItem[];
}

export interface CommandDialogProps {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  onQueryChange: (query: string) => void;
  placeholder: string;
  groups: CommandGroup[];
  emptyText: (query: string) => string;
}

export function CommandDialog({ title, open, onOpenChange, query, onQueryChange, placeholder, groups, emptyText }: CommandDialogProps) {
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={styles.backdrop} />
        <BaseDialog.Viewport className={styles.viewport}>
          <BaseDialog.Popup className={styles.popup} aria-label={title}>
            <Autocomplete.Root
              items={groups}
              mode="none"
              inline
              open
              autoHighlight="always"
              value={query}
              onValueChange={(next) => onQueryChange(next)}
            >
              <div className={styles.search}>
                <Search className={styles.icon} aria-hidden="true" />
                <Autocomplete.Input aria-label={title} placeholder={placeholder} className={styles.input} autoComplete="off" spellCheck={false} />
                <Kbd keys={['Esc']} />
              </div>
              <div className={styles.results}>
                {total === 0 && (
                  <p role="status" className={styles.empty}>
                    {emptyText(query)}
                  </p>
                )}
                <Autocomplete.List className={styles.list}>
                  {(group: CommandGroup) => (
                    <Autocomplete.Group key={group.value} items={group.items} className={styles.group}>
                      <Autocomplete.GroupLabel className={styles.groupLabel}>{group.value}</Autocomplete.GroupLabel>
                      <Autocomplete.Collection>
                        {(item: CommandItem) => (
                          <Autocomplete.Item key={item.id} value={item} className={styles.item} onClick={item.onSelect}>
                            {item.leading && <span className={styles.leading}>{item.leading}</span>}
                            <span className={styles.body}>
                              <span className={styles.label}>{item.label}</span>
                              {item.detail && <span className={styles.detail}>{item.detail}</span>}
                            </span>
                            {item.badge && <span className={styles.badge}>{item.badge}</span>}
                          </Autocomplete.Item>
                        )}
                      </Autocomplete.Collection>
                    </Autocomplete.Group>
                  )}
                </Autocomplete.List>
              </div>
            </Autocomplete.Root>
            <div className={styles.footer}>
              <span className={styles.hint}>
                <Kbd keys={['↑', '↓']} /> move
              </span>
              <span className={styles.hint}>
                <Kbd keys={['Enter']} /> open
              </span>
            </div>
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
