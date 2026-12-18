import { isApplePlatform } from '../platform';
import styles from './Kbd.module.css';

function label(key: string): string {
  if (key === 'Mod') return isApplePlatform() ? '⌘' : 'Ctrl';
  return key;
}

export function Kbd({ keys }: { keys: string[] }) {
  return (
    <span className={styles.root}>
      {keys.map((key) => (
        <kbd key={key} className={styles.key}>
          {label(key)}
        </kbd>
      ))}
    </span>
  );
}
