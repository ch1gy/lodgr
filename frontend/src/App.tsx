import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles/buttons.css';
import { AppProviders } from './shared/providers/AppProviders';
import { CommandPaletteProvider } from './shared/signature/CommandPalette';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { MagicLandingPage } from './pages/MagicLandingPage';
import { ClientsPage } from './pages/ClientsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { InvoicesScreen } from './features/invoices/InvoicesScreen';
import { TicketDetailRoute } from './features/tickets/TicketDetailRoute';
import { TicketListScreen } from './features/tickets/TicketListScreen';

const UiDemo = import.meta.env.DEV ? lazy(() => import('./shared/demo/UiDemo')) : null;

function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const prevPath = useRef<string>(location.pathname);
  const [cls, setCls] = useState('lg-page lg-page--entered');

  useEffect(() => {
    if (prevPath.current === location.pathname) return;
    setCls('lg-page lg-page--entering');
    const raf = requestAnimationFrame(() => setCls('lg-page lg-page--entered'));
    prevPath.current = location.pathname;
    return () => cancelAnimationFrame(raf);
  }, [location.pathname]);

  return <div className={cls}>{children}</div>;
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
                <Route
                  path="/__ui"
                  element={
                    <Suspense fallback={null}>
                      <UiDemo />
                    </Suspense>
                  }
                />
              )}

              <Route
                path="/tickets"
                element={
                  <ProtectedRoute>
                    <TicketListScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/tickets/:id"
                element={
                  <ProtectedRoute>
                    <TicketDetailRoute />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/invoices"
                element={
                  <ProtectedRoute>
                    <InvoicesScreen />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/clients"
                element={
                  <ProtectedRoute deskOnly>
                    <PageTransition>
                      <ClientsPage />
                    </PageTransition>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute deskOnly>
                    <PageTransition>
                      <ReportsPage />
                    </PageTransition>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <PageTransition>
                      <SettingsPage />
                    </PageTransition>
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
