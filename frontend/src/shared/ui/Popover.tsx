import type { ReactNode } from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import { buttonClass } from './buttonClass';
import styles from './Popover.module.css';

export interface PopoverProps {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Popover({ label, trigger, children, className }: PopoverProps) {
  return (
    <BasePopover.Root>
      <BasePopover.Trigger className={buttonClass('secondary', 'md', className)}>{trigger}</BasePopover.Trigger>
      <BasePopover.Portal>
        <BasePopover.Positioner className={styles.positioner} sideOffset={6}>
          <BasePopover.Popup aria-label={label} className={styles.popup}>
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
