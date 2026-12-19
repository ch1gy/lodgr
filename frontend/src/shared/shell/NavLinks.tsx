import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { cx } from '../ui/cx';
import { visibleNav } from './navItems';
import styles from './AppShell.module.css';

export function NavLinks({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const { isDesk, isScoped } = useAuth();
  return (
    <>
      {visibleNav({ isDesk, isScoped }).map((item) => (
        <NavLink key={item.to} to={item.to} onClick={onNavigate} className={cx(styles.link, className)}>
          {item.label}
        </NavLink>
      ))}
    </>
  );
}
