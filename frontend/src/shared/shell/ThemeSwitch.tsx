import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../theme/ThemeContext';
import { IconButton } from '../ui/IconButton';

export function ThemeSwitch({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <IconButton
      icon={theme === 'dark' ? Sun : Moon}
      label={`Switch to ${next} theme`}
      className={className}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        toggle({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      }}
    />
  );
}
