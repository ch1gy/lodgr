import { Search } from 'lucide-react';
import { useCommandPalette } from '../signature/paletteContext';
import { IconButton } from '../ui/IconButton';
import { Kbd } from '../ui/Kbd';
import styles from './PaletteTrigger.module.css';

export function PaletteTrigger() {
  const { open } = useCommandPalette();
  return (
    <button type="button" className={styles.root} onClick={open}>
      <Search className={styles.icon} aria-hidden="true" />
      <span className={styles.text}>Search tickets, clients and invoices</span>
      <Kbd keys={['Mod', 'K']} />
    </button>
  );
}

export function PaletteIconTrigger() {
  const { open } = useCommandPalette();
  return <IconButton icon={Search} label="Search" onClick={open} />;
}
