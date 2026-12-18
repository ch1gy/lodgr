import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonClass';
import styles from './Button.module.css';

export interface ButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'style' | 'className'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconEnd?: LucideIcon;
  pending?: boolean;
  className?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, iconEnd: IconEnd, pending = false, type = 'button', disabled, className, children, ...rest },
  ref,
) {
  return (
    <BaseButton
      {...rest}
      ref={ref}
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      data-pending={pending ? '' : undefined}
      className={buttonClass(variant, size, className)}
    >
      <span className={styles.content}>
        {Icon && <Icon className={styles.icon} />}
        {children}
        {IconEnd && <IconEnd className={styles.icon} />}
      </span>
      {pending && <LoaderCircle className={styles.spinner} />}
    </BaseButton>
  );
});
