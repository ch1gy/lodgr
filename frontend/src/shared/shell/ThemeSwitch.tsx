import type { MouseEvent } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../theme/ThemeContext';
import { IconButton } from '../ui/IconButton';

export function ThemeSwitch() {
  const { theme, toggle } = useTheme();
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fromKeyboard = e.detail === 0;
    toggle({
      x: fromKeyboard ? rect.left + rect.width / 2 : e.clientX,
      y: fromKeyboard ? rect.top + rect.height / 2 : e.clientY,
    });
  };
  return (
    <IconButton
      icon={theme === 'dark' ? Sun : Moon}
      label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={onClick}
    />
  );
}
