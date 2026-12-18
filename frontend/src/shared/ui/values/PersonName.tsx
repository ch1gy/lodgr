import styles from './Values.module.css';

export interface PersonNameProps {
  name: string;
  role?: 'desk' | 'client' | 'unknown';
}

export function PersonName({ name, role = 'client' }: PersonNameProps) {
  return (
    <span className={styles.person} data-role={role}>
      {name}
      {role === 'desk' && <span className={styles.roleTag}>Desk</span>}
    </span>
  );
}
