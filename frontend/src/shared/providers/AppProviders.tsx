import type { ReactNode } from 'react';
import { CSPProvider } from '@base-ui/react/csp-provider';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../../auth/AuthContext';
import { MorphProvider } from '../../theme/MorphContext';
import { ThemeProvider } from '../../theme/ThemeContext';
import { Toaster } from '../ui/Toaster';
import { appQueryClient } from './queryClient';

export function AppProviders({ children, queryClient = appQueryClient }: { children: ReactNode; queryClient?: QueryClient }) {
  return (
    <CSPProvider disableStyleElements>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <MorphProvider>
              <Toaster>{children}</Toaster>
            </MorphProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </CSPProvider>
  );
}
