import type { ReactNode } from 'react';
import { Link, useMatch } from 'react-router-dom';
import { useIsFetching } from '@tanstack/react-query';
import { useMediaQuery } from '../useMediaQuery';
import { MobileTabs } from './MobileTabs';
import { NavLinks } from './NavLinks';
import { PaletteIconTrigger, PaletteTrigger } from './PaletteTrigger';
import { ThemeSwitch } from './ThemeSwitch';
import { UserMenu } from './UserMenu';
import styles from './AppShell.module.css';

function SyncIndicator() {
  const background = useIsFetching({ predicate: (query) => query.state.data !== undefined });
  return (
    <span className={styles.sync} role="status" data-active={background > 0 ? '' : undefined}>
      {background > 0 && (
        <>
          <span className={styles.dot} aria-hidden="true" />
          Syncing
        </>
      )}
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const wide = useMediaQuery('(min-width: 1280px)');
  const onDetail = useMatch('/tickets/:id') !== null;

  return (
    <div className={styles.shell}>
      <div className={styles.rail}>
        <Link to="/tickets" className={styles.brand} aria-label="Lodgr home">
          <span className={styles.mark} aria-hidden="true">
            L
          </span>
          <span className={styles.wordmark}>Lodgr</span>
        </Link>
        <nav aria-label="Primary" className={styles.nav}>
          <NavLinks />
        </nav>
        <div className={styles.railFoot}>
          <ThemeSwitch />
          <UserMenu showName={wide} />
        </div>
      </div>
      <div className={styles.main}>
        <header className={styles.topbar} data-hide-mobile={onDetail ? '' : undefined}>
          <div className={styles.search}>
            <div className={styles.searchWide}>
              <PaletteTrigger />
            </div>
            <div className={styles.searchNarrow}>
              <Link to="/tickets" className={styles.mobileBrand} aria-label="Lodgr home">
                <span className={styles.mark} aria-hidden="true">
                  L
                </span>
                Lodgr
              </Link>
              <PaletteIconTrigger />
            </div>
          </div>
          <SyncIndicator />
        </header>
        <main className={styles.content}>{children}</main>
        <MobileTabs />
      </div>
    </div>
  );
}
