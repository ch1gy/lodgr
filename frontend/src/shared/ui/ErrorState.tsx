import { Button } from './Button';
import styles from './EmptyState.module.css';

export interface ErrorStateProps {
  title: string;
  body: string;
  onRetry: () => void;
  retryLabel?: string;
}

export function ErrorState({ title, body, onRetry, retryLabel = 'Try again' }: ErrorStateProps) {
  return (
    <div role="alert" className={styles.root}>
      <p className={styles.title}>{title}</p>
      <p className={styles.body}>{body}</p>
      <div className={styles.action}>
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      </div>
    </div>
  );
}
