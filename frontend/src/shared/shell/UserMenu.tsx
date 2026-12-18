import { LogOut, Moon, Settings, Sun } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { Avatar } from '../ui/Avatar';
import { Menu, type MenuEntry } from '../ui/Menu';
import { revealOrigin } from './ThemeSwitch';

export function UserMenu() {
  const { profile, isScoped, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const name = profile?.name ?? profile?.email ?? 'Account';

  const items: MenuEntry[] = [
    {
      label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      icon: theme === 'dark' ? Sun : Moon,
      onSelect: (event) => toggle(revealOrigin(event)),
    },
    ...(isScoped ? [] : [{ label: 'Settings', icon: Settings, onSelect: () => navigate('/settings') }]),
    'separator',
    { label: 'Sign out', icon: LogOut, onSelect: () => void logout() },
  ];

  return <Menu label="Account menu" trigger={<Avatar name={name} size="sm" />} items={items} />;
}
