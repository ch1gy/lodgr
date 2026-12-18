import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles/buttons.css';
import { AppProviders } from './shared/providers/AppProviders';
import { CommandPaletteProvider } from './shared/signature/CommandPalette';
import { AppShell } from './shared/shell/AppShell';
import { InvoicesScreen } from './features/invoices/InvoicesScreen';
import { TicketDetailRoute } from './features/tickets/TicketDetailRoute';
import { TicketsIndex, TicketsWorkspace } from './features/tickets/TicketsWorkspace';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { MagicLandingPage } from './pages/MagicLandingPage';
import { ClientsPage } from './pages/ClientsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const UiDemo = import.meta.env.DEV ? lazy(() => import('./shared/demo/UiDemo')) : null;

function PageTransition({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const prevPath = useRef<string>(location.pathname);
  const [cls, setCls] = useState('lg-page lg-page--entered');

  useEffect(() => {
    if (prevPath.current === location.pathname) return;
    const entering = 'lg-page lg-page--entering';
    setCls(entering);
    const raf = requestAnimationFrame(() => {
      setCls('lg-page lg-page--entered');
    });
    prevPath.current = location.pathname;
    return () => cancelAnimationFrame(raf);
  }, [location.pathname]);

  return <div className={cls}>{children}</div>;
}

function ShellLayout() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Outlet />
      </AppShell>
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppProviders>
          <CommandPaletteProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/magic" element={<MagicLandingPage />} />

              {UiDemo && (
                <Route path="/__ui" element={<Suspense fallback={null}><UiDemo /></Suspense>} />
              )}

              <Route element={<ShellLayout />}>
                <Route path="/tickets" element={<TicketsWorkspace />}>
                  <Route index element={<TicketsIndex />} />
                  <Route path=":id" element={<TicketDetailRoute />} />
                </Route>
                <Route path="/invoices" element={<InvoicesScreen />} />
              </Route>

              <Route
                path="/clients"
                element={
                  <ProtectedRoute deskOnly>
                    <PageTransition><ClientsPage /></PageTransition>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute deskOnly>
                    <PageTransition><ReportsPage /></PageTransition>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <PageTransition><SettingsPage /></PageTransition>
                  </ProtectedRoute>
                }
              />

              <Route path="/" element={<Navigate to="/tickets" replace />} />
              <Route path="*" element={<Navigate to="/tickets" replace />} />
            </Routes>
          </CommandPaletteProvider>
        </AppProviders>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
