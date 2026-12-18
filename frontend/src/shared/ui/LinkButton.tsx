import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonClass';
import styles from './Button.module.css';

export interface LinkButtonProps extends Omit<ComponentPropsWithoutRef<typeof Link>, 'style' | 'className'> {
  to: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  className?: string;
}

export const LinkButton = forwardRef<HTMLAnchorElement, LinkButtonProps>(function LinkButton(
  { to, variant = 'secondary', size = 'md', icon: Icon, className, children, ...rest },
  ref,
) {
  return (
    <Link {...rest} ref={ref} to={to} className={buttonClass(variant, size, className)}>
      <span className={styles.content}>
        {Icon && <Icon className={styles.icon} />}
        {children}
      </span>
    </Link>
  );
});
