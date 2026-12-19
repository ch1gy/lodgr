import { useRef, type ReactNode } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import { buttonClass } from './buttonClass';
import { cx } from './cx';
import buttonStyles from './Button.module.css';
import styles from './Menu.module.css';

export interface MenuAction {
  label: string;
  onSelect: (opener: HTMLElement | null) => void;
  icon?: LucideIcon;
  tone?: 'danger';
  disabled?: boolean;
}

export type MenuEntry = MenuAction | 'separator';

export interface MenuProps {
  label: string;
  trigger?: ReactNode;
  items: MenuEntry[];
  className?: string;
}

export function Menu({ label, trigger, items, className }: MenuProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger ref={triggerRef} aria-label={label} className={buttonClass('ghost', 'md', className, trigger === undefined)}>
        {trigger ?? <Ellipsis className={buttonStyles.icon} />}
      </BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner className={styles.positioner} sideOffset={4} align="end">
          <BaseMenu.Popup className={styles.popup}>
            <BaseMenu.List className={styles.list}>
              {items.map((entry, index) => {
                if (entry === 'separator') return <BaseMenu.Separator key={`sep-${index}`} className={styles.separator} />;
                const Icon = entry.icon;
                return (
                  <BaseMenu.Item
                    key={entry.label}
                    disabled={entry.disabled}
                    onClick={() => entry.onSelect(triggerRef.current)}
                    className={cx(styles.item, entry.tone === 'danger' && styles.danger)}
                  >
                    {Icon && <Icon className={styles.icon} />}
                    {entry.label}
                  </BaseMenu.Item>
                );
              })}
            </BaseMenu.List>
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
