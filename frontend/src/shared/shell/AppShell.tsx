import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { mobileQuery } from '../breakpoints';
import { useMediaQuery } from '../useMediaQuery';
import { NavLinks } from './NavLinks';
import { PaletteTrigger } from './PaletteTrigger';
import { UserMenu } from './UserMenu';
import styles from './AppShell.module.css';

export function AppShell({ children }: { children: ReactNode }) {
  const mobile = useMediaQuery(mobileQuery);
  return (
    <div className={styles.root}>
      <a className={styles.skip} href="#main">
        Skip to content
      </a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link to="/tickets" className={styles.wordmark}>
            Lodgr
          </Link>
          {!mobile && <NavLinks variant="bar" />}
          <div className={styles.tools}>
            {!mobile && <PaletteTrigger />}
            <UserMenu />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        {children}
      </main>
      {mobile && <NavLinks variant="floating" />}
    </div>
  );
}
