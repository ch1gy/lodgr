import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu as MenuIcon } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useMorph } from '../../theme/MorphContext';
import { mobileQuery } from '../breakpoints';
import { useMediaQuery } from '../useMediaQuery';
import { Button } from '../ui/Button';
import { Drawer } from '../ui/Drawer';
import { IconButton } from '../ui/IconButton';
import { NavLinks } from './NavLinks';
import { PaletteTrigger } from './PaletteTrigger';
import { ThemeSwitch } from './ThemeSwitch';
import { UserMenu } from './UserMenu';
import styles from './AppShell.module.css';

function Wordmark() {
  return (
    <Link to="/tickets" className={styles.wordmark} aria-label="Lodgr, home">
      Lodgr<span className={styles.period}>.</span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const mobile = useMediaQuery(mobileQuery);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const { morphId } = useMorph();
  const { profile, logout } = useAuth();

  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skip}>
        Skip to content
      </a>
      <header className={styles.masthead}>
        <div className={styles.mastheadInner}>
          <Wordmark />
          {mobile ? (
            <div className={styles.tools}>
              <PaletteTrigger compact />
              <IconButton icon={MenuIcon} label="Open menu" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} />
            </div>
          ) : (
            <>
              <nav className={styles.nav} aria-label="Main">
                <NavLinks />
              </nav>
              <div className={styles.tools}>
                <PaletteTrigger />
                <ThemeSwitch />
                <UserMenu />
              </div>
            </>
          )}
        </div>
      </header>
      <main id="main" className={styles.content} key={pathname} data-morphing={morphId ? '' : undefined}>
        {children}
      </main>
      {mobile && (
        <Drawer title="Menu" side="left" open={menuOpen} onOpenChange={setMenuOpen}>
          <nav className={styles.drawerNav} aria-label="Main">
            <NavLinks onNavigate={() => setMenuOpen(false)} className={styles.drawerLink} />
          </nav>
          <div className={styles.drawerFoot}>
            <ThemeSwitch />
            <Button
              variant="secondary"
              onClick={() => {
                setMenuOpen(false);
                void logout();
              }}
            >
              Sign out
            </Button>
            {profile?.email && <p className={styles.email}>{profile.email}</p>}
          </div>
        </Drawer>
      )}
    </div>
  );
}
