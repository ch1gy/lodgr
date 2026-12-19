import { Search } from 'lucide-react';
import { useCommandPalette } from '../signature/paletteContext';
import { Kbd } from '../ui/Kbd';
import { IconButton } from '../ui/IconButton';
import styles from './AppShell.module.css';

export function PaletteTrigger({ compact = false }: { compact?: boolean }) {
  const { open } = useCommandPalette();
  if (compact) return <IconButton icon={Search} label="Search or jump" onClick={open} />;
  return (
    <button type="button" className={styles.palette} onClick={open} aria-keyshortcuts="Control+K Meta+K">
      <Search className={styles.paletteIcon} aria-hidden="true" />
      <span className={styles.paletteText}>Search or jump</span>
      <Kbd keys={['Mod', 'K']} />
    </button>
  );
}
