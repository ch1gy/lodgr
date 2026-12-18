import styles from './Values.module.css';

export function ShortId({ id }: { id: string }) {
  return <span className={styles.shortId}>{`#${id.slice(0, 8)}`}</span>;
}
