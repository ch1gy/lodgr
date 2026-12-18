import { type ReactNode } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { CornerDownLeft, Search, type LucideIcon } from 'lucide-react';
import { Kbd } from './Kbd';
import styles from './CommandDialog.module.css';

export interface CommandItem {
  id: string;
  label: string;
  detail?: string;
  keywords?: string;
  icon?: LucideIcon;
  leading?: ReactNode;
  onSelect: () => void;
}

export interface CommandGroup {
  value: string;
  items: CommandItem[];
}

export interface CommandDialogProps {
  label: string;
  placeholder: string;
  emptyText: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: CommandGroup[];
  query: string;
  onQueryChange: (query: string) => void;
}

function matches(item: CommandItem, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return `${item.label} ${item.detail ?? ''} ${item.keywords ?? ''}`.toLowerCase().includes(needle);
}

export function CommandDialog({ label, placeholder, emptyText, open, onOpenChange, groups, query, onQueryChange }: CommandDialogProps) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={styles.backdrop} />
        <BaseDialog.Viewport className={styles.viewport}>
          <BaseDialog.Popup className={styles.popup} aria-label={label}>
            <Autocomplete.Root
              inline
              open
              autoHighlight="always"
              keepHighlight
              items={groups}
              value={query}
              onValueChange={onQueryChange}
              filter={(item: CommandItem, text: string) => matches(item, text)}
              itemToStringValue={(item: CommandItem) => item.label}
            >
              <div className={styles.search}>
                <Search className={styles.searchIcon} aria-hidden="true" />
                <Autocomplete.Input className={styles.input} placeholder={placeholder} aria-label={label} autoComplete="off" spellCheck={false} />
              </div>
              <Autocomplete.List className={styles.list}>
                {(group: CommandGroup) => (
                  <Autocomplete.Group key={group.value} items={group.items} className={styles.group}>
                    <Autocomplete.GroupLabel className={styles.groupLabel}>{group.value}</Autocomplete.GroupLabel>
                    <Autocomplete.Collection>
                      {(item: CommandItem) => {
                        const Icon = item.icon;
                        return (
                          <Autocomplete.Item key={item.id} value={item} className={styles.item} onClick={item.onSelect}>
                            <span className={styles.leading}>{item.leading ?? (Icon ? <Icon className={styles.icon} aria-hidden="true" /> : null)}</span>
                            <span className={styles.text}>
                              <span className={styles.itemLabel}>{item.label}</span>
                              {item.detail && <span className={styles.detail}>{item.detail}</span>}
                            </span>
                          </Autocomplete.Item>
                        );
                      }}
                    </Autocomplete.Collection>
                  </Autocomplete.Group>
                )}
              </Autocomplete.List>
              <Autocomplete.Empty className={styles.empty}>{emptyText}</Autocomplete.Empty>
            </Autocomplete.Root>
            <div className={styles.footer}>
              <span className={styles.hint}>
                <Kbd keys={['↑', '↓']} /> move
              </span>
              <span className={styles.hint}>
                <CornerDownLeft className={styles.icon} aria-hidden="true" /> open
              </span>
              <span className={styles.hint}>
                <Kbd keys={['Esc']} /> close
              </span>
            </div>
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
