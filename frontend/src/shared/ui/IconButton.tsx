import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import type { LucideIcon } from 'lucide-react';
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonClass';
import { Tooltip } from './Tooltip';
import styles from './Button.module.css';

export interface IconButtonProps
  extends Omit<ComponentPropsWithoutRef<'button'>, 'style' | 'className' | 'children' | 'aria-label'> {
  icon: LucideIcon;
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  shortcut?: string[];
  className?: string;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon: Icon, label, variant = 'ghost', size = 'md', type = 'button', shortcut, className, ...rest },
  ref,
) {
  return (
    <Tooltip content={label} shortcut={shortcut}>
      <BaseButton
        {...rest}
        ref={ref}
        type={type}
        aria-label={label}
        className={buttonClass(variant, size, className, true)}
      >
        <Icon className={styles.icon} />
      </BaseButton>
    </Tooltip>
  );
});
