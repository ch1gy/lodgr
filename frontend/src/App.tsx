// ─────────────────────────────────────────────────────────────────────────────
// App.tsx — provider stack + route table.
//
// Provider order (outermost → innermost):
//   • <BrowserRouter>          — so child providers can use useNavigate hooks.
//   • <QueryClientProvider>    — TanStack Query for all server state.
//   • <ThemeProvider>          — light/dark mode + View-Transitions reveal.
//   • <AuthProvider>           — access-token state + silent refresh on boot.
//
// Routes:
//   /login                — public sign-in.
//   /magic                — one-shot token exchange landing (kept off /auth/*
//                           so the dev proxy doesn't forward this GET to the
//                           backend's POST-only /auth/magic exchange route).
//   /tickets              — list (desk + client, both shapes), inside AppShell.
//   /tickets/:id          — detail + thread + composer, inside AppShell.
//   /invoices             — statement + invoices, inside AppShell.
//   /clients              — admin client roster (desk only).
//   /reports              — monthly PDF reports (desk only).
//   /settings             — password change + account (both roles).
//   *                     — fallback redirect.
// ─────────────────────────────────────────────────────────────────────────────

import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { lazy, Suspense, type ReactNode } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import './styles/buttons.css';
import { AppProviders } from './shared/providers/AppProviders';
import { CommandPaletteProvider } from './shared/signature/CommandPalette';
import { AppShell } from './shared/shell/AppShell';
import { RouteFade } from './shared/shell/RouteFade';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { MagicLandingPage } from './pages/MagicLandingPage';
import { ClientsPage } from './pages/ClientsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TicketListScreen } from './features/tickets/TicketListScreen';
import { TicketDetailRoute } from './features/tickets/TicketDetailRoute';
import { InvoicesScreen } from './features/invoices/InvoicesScreen';

const UiDemo = import.meta.env.DEV ? lazy(() => import('./shared/demo/UiDemo')) : null;

function ShellLayout() {
  return (
    <ProtectedRoute>
      <AppShell>
        <RouteFade>
          <Outlet />
        </RouteFade>
      </AppShell>
    </ProtectedRoute>
  );
}

function Legacy({ children, deskOnly = false }: { children: ReactNode; deskOnly?: boolean }) {
  return (
    <ProtectedRoute deskOnly={deskOnly}>
      <RouteFade>{children}</RouteFade>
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
                <Route path="/tickets" element={<TicketListScreen />} />
                <Route path="/tickets/:id" element={<TicketDetailRoute />} />
                <Route path="/invoices" element={<InvoicesScreen />} />
              </Route>

              <Route path="/clients" element={<Legacy deskOnly><ClientsPage /></Legacy>} />
              <Route path="/reports" element={<Legacy deskOnly><ReportsPage /></Legacy>} />
              <Route path="/settings" element={<Legacy><SettingsPage /></Legacy>} />

              <Route path="/" element={<Navigate to="/tickets" replace />} />
              <Route path="*" element={<Navigate to="/tickets" replace />} />
            </Routes>
          </CommandPaletteProvider>
        </AppProviders>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
