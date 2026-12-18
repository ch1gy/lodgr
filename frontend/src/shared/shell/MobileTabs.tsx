import { Ellipsis } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { Menu, type MenuEntry } from '../ui/Menu';
import { splitForTabs, visibleNav } from './navItems';
import styles from './MobileTabs.module.css';

export function MobileTabs() {
  const { isDesk, isScoped, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const { tabs, more } = splitForTabs(visibleNav({ isDesk, isScoped }));

  const items: MenuEntry[] = more.map((item) => ({ label: item.label, icon: item.icon, onSelect: () => navigate(item.to) }));
  if (items.length) items.push('separator');
  items.push({ label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme', onSelect: () => toggle() });
  items.push({
    label: 'Sign out',
    tone: 'danger',
    onSelect: () => {
      void logout().then(() => navigate('/login'));
    },
  });

  return (
    <nav aria-label="Primary" className={styles.root}>
      <ul className={styles.list}>
        {tabs.map(({ to, label, icon: Icon }) => (
          <li key={to} className={styles.cell}>
            <NavLink to={to} className={styles.tab}>
              <Icon className={styles.icon} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
        <li className={styles.cell}>
          <Menu
            label="More"
            unstyled
            side="top"
            align="end"
            className={styles.tab}
            trigger={
              <>
                <Ellipsis className={styles.icon} aria-hidden="true" />
                <span>More</span>
              </>
            }
            items={items}
          />
        </li>
      </ul>
    </nav>
  );
}
