import { NavLink } from 'react-router-dom';
import { ChartColumn, Inbox, ReceiptText, Settings, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { cx } from '../ui/cx';
import styles from './NavLinks.module.css';

interface NavEntry {
  to: string;
  label: string;
  icon: LucideIcon;
  show: boolean;
}

export function NavLinks({ variant }: { variant: 'bar' | 'floating' }) {
  const { isDesk, isScoped } = useAuth();
  const entries: NavEntry[] = [
    { to: '/tickets', label: 'Tickets', icon: Inbox, show: true },
    { to: '/clients', label: 'Clients', icon: Users, show: isDesk },
    { to: '/invoices', label: 'Invoices', icon: ReceiptText, show: !isScoped },
    { to: '/reports', label: 'Reports', icon: ChartColumn, show: isDesk },
    { to: '/settings', label: 'Settings', icon: Settings, show: !isScoped },
  ];
  return (
    <nav aria-label="Main" className={cx(styles.nav, styles[variant])}>
      {entries
        .filter((e) => e.show)
        .map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={styles.link}>
            {variant === 'floating' && <Icon className={styles.icon} aria-hidden="true" />}
            <span>{label}</span>
          </NavLink>
        ))}
    </nav>
  );
}
