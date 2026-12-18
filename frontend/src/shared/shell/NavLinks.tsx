import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useMediaQuery } from '../useMediaQuery';
import { Tooltip } from '../ui/Tooltip';
import { visibleNav } from './navItems';
import styles from './NavLinks.module.css';

export function NavLinks() {
  const { isDesk, isScoped } = useAuth();
  const wide = useMediaQuery('(min-width: 1280px)');
  return (
    <ul className={styles.list}>
      {visibleNav({ isDesk, isScoped }).map(({ to, label, icon: Icon }) => {
        const link = (
          <NavLink to={to} className={styles.link}>
            <Icon className={styles.icon} aria-hidden="true" />
            <span className={styles.label}>{label}</span>
          </NavLink>
        );
        return <li key={to}>{wide ? link : <Tooltip content={label}>{link}</Tooltip>}</li>;
      })}
    </ul>
  );
}
