import { Search } from 'lucide-react';
import { IconButton } from '../ui/IconButton';
import { useCommandPalette } from '../signature/paletteContext';

export function PaletteTrigger() {
  const { open } = useCommandPalette();
  return <IconButton icon={Search} label="Search" shortcut={['Mod', 'K']} onClick={open} />;
}
