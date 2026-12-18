import { Outlet, useMatch } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useMediaQuery } from '../../shared/useMediaQuery';
import { EmptyState } from '../../shared/ui/EmptyState';
import { TicketListScreen } from './TicketListScreen';
import styles from './TicketsWorkspace.module.css';

const SPLIT_QUERY = '(min-width: 1024px)';

export function TicketsWorkspace() {
  const { isScoped } = useAuth();
  const split = useMediaQuery(SPLIT_QUERY);
  const open = useMatch('/tickets/:id') !== null;

  if (isScoped) {
    return (
      <div className={styles.single}>
        <Outlet />
      </div>
    );
  }

  const showList = split || !open;
  const showDetail = split || open;

  return (
    <div className={styles.root} data-split={split ? '' : undefined}>
      {showList && (
        <div className={styles.list}>
          <TicketListScreen />
        </div>
      )}
      {showDetail && (
        <div className={styles.detail}>
          <Outlet />
        </div>
      )}
    </div>
  );
}

export function TicketsIndex() {
  return (
    <div className={styles.placeholder}>
      <EmptyState title="Select a ticket" body="J and K move through the list. Enter opens one." />
    </div>
  );
}
