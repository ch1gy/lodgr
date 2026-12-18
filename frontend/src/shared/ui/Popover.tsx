import type { ReactNode } from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonClass';
import styles from './Popover.module.css';

export interface PopoverProps {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  align?: 'start' | 'center' | 'end';
  className?: string;
}

export function Popover({ label, trigger, children, variant = 'secondary', size = 'md', align = 'center', className }: PopoverProps) {
  return (
    <BasePopover.Root>
      <BasePopover.Trigger className={buttonClass(variant, size, className)}>{trigger}</BasePopover.Trigger>
      <BasePopover.Portal>
        <BasePopover.Positioner className={styles.positioner} sideOffset={6} align={align}>
          <BasePopover.Popup aria-label={label} className={styles.popup}>
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
