import { LogOut, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Avatar } from '../ui/Avatar';
import { Menu, type MenuEntry } from '../ui/Menu';
import styles from './UserMenu.module.css';

export function UserMenu({ showName }: { showName: boolean }) {
  const { profile, isDesk, isScoped, logout } = useAuth();
  const navigate = useNavigate();
  const name = profile?.name ?? profile?.email ?? 'Account';
  const role = isDesk ? 'Desk' : isScoped ? 'Client, one ticket' : 'Client';

  const items: MenuEntry[] = [];
  if (!isScoped) items.push({ label: 'Settings', icon: Settings, onSelect: () => navigate('/settings') }, 'separator');
  items.push({
    label: 'Sign out',
    icon: LogOut,
    onSelect: () => {
      void logout().then(() => navigate('/login'));
    },
  });

  return (
    <Menu
      label="Account menu"
      unstyled
      side="top"
      align="start"
      className={styles.trigger}
      header={
        <div className={styles.header}>
          <span className={styles.name}>{name}</span>
          <span className={styles.role}>{role}</span>
          {profile?.email && <span className={styles.email}>{profile.email}</span>}
        </div>
      }
      trigger={
        <>
          <Avatar name={name} size="sm" />
          {showName && <span className={styles.label}>{name}</span>}
        </>
      }
      items={items}
    />
  );
}
