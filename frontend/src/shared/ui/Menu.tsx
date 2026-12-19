import type { ReactNode } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import { buttonClass, type ButtonVariant } from './buttonClass';
import { cx } from './cx';
import buttonStyles from './Button.module.css';
import styles from './Menu.module.css';

export interface MenuAction {
  label: string;
  onSelect: (event: MouseEvent) => void;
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
  variant?: ButtonVariant;
}

export function Menu({ label, trigger, items, className, variant = 'ghost' }: MenuProps) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger aria-label={label} className={buttonClass(variant, 'md', className, trigger === undefined)}>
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
                    onClick={(event) => entry.onSelect(event.nativeEvent)}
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
