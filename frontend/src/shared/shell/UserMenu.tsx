import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Avatar } from '../ui/Avatar';
import { Menu } from '../ui/Menu';

export function UserMenu() {
  const { profile, isDesk, isScoped, logout } = useAuth();
  const navigate = useNavigate();
  const name = profile?.name ?? profile?.email ?? 'Signed in';
  return (
    <Menu
      label="Account menu"
      trigger={<Avatar name={name} size="md" />}
      items={[
        { label: name, onSelect: () => {}, disabled: true },
        { label: isDesk ? 'Desk' : 'Client', onSelect: () => {}, disabled: true },
        'separator',
        ...(isScoped ? [] : [{ label: 'Settings', onSelect: () => navigate('/settings') }]),
        { label: 'Sign out', onSelect: () => void logout() },
      ]}
    />
  );
}
