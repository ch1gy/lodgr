import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileChartColumn, Inbox, Moon, Plus, Receipt, Settings, Users, type LucideIcon } from 'lucide-react';
import { admin } from '../../api/admin';
import { tickets as ticketsApi } from '../../api/tickets';
import { useAuth } from '../../auth/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { CommandDialog, type CommandGroup, type CommandItem } from '../ui/CommandDialog';
import { StatusShape } from '../ui/values/StatusBadge';

import { Palette } from './paletteContext';

const MAX_TICKETS = 6;
const MAX_CLIENTS = 4;
const MAX_INVOICES = 4;

function navItem(id: string, label: string, icon: LucideIcon, run: () => void): CommandItem {
  return { id, label, icon, onSelect: run };
}

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { token, isDesk, isScoped } = useAuth();
  const { toggle } = useTheme();

  const open = useCallback(() => {
    setQuery('');
    setIsOpen(true);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    if (!token) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuery('');
        setIsOpen((v) => !v);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [token]);

  const ticketsQ = useQuery({
    queryKey: ['tickets', 1, 50],
    queryFn: () => ticketsApi.list(1, 50),
    enabled: isOpen && Boolean(token),
    staleTime: 30_000,
  });
  const clientsQ = useQuery({
    queryKey: ['clients'],
    queryFn: () => admin.listClients(),
    enabled: isOpen && isDesk,
    staleTime: 60_000,
  });
  const invoicesQ = useQuery({
    queryKey: ['invoices'],
    queryFn: () => admin.listInvoices(),
    enabled: isOpen && Boolean(token) && !isScoped,
    staleTime: 30_000,
  });

  const go = useCallback(
    (to: string, state?: Record<string, unknown>) => {
      navigate(to, state ? { state } : undefined);
      setIsOpen(false);
    },
    [navigate],
  );

  const groups = useMemo<CommandGroup[]>(() => {
    const needle = query.trim().toLowerCase();
    const result: CommandGroup[] = [];

    const ticketItems: CommandItem[] = (ticketsQ.data?.tickets ?? [])
      .filter(
        (t) =>
          !needle ||
          t.title.toLowerCase().includes(needle) ||
          t.id.toLowerCase().includes(needle) ||
          (t.category ?? '').toLowerCase().includes(needle),
      )
      .slice(0, needle ? MAX_TICKETS : 5)
      .map((t) => ({
        id: `ticket-${t.id}`,
        label: t.title,
        detail: `${t.status} · #${t.id.slice(0, 8)}`,
        keywords: `${t.id} ${t.category ?? ''}`,
        leading: <StatusShape kind="ticket" status={t.status} />,
        onSelect: () => go(`/tickets/${t.id}`),
      }));
    if (ticketItems.length) result.push({ value: 'Tickets', items: ticketItems });

    if (isDesk && needle) {
      const clientItems: CommandItem[] = (clientsQ.data ?? [])
        .filter((c) => !c.deleted_at && (c.name.toLowerCase().includes(needle) || c.email.toLowerCase().includes(needle)))
        .slice(0, MAX_CLIENTS)
        .map((c) => ({
          id: `client-${c.id}`,
          label: c.name,
          detail: c.email,
          keywords: c.email,
          icon: Users,
          onSelect: () => go('/clients'),
        }));
      if (clientItems.length) result.push({ value: 'Clients', items: clientItems });
    }

    if (!isScoped && needle) {
      const invoiceItems: CommandItem[] = (invoicesQ.data ?? [])
        .filter((i) => i.number.toLowerCase().includes(needle) || (i.billed_to_name ?? '').toLowerCase().includes(needle))
        .slice(0, MAX_INVOICES)
        .map((i) => ({
          id: `invoice-${i.id}`,
          label: i.number,
          detail: `${i.status} · ${i.billed_to_name}`,
          keywords: i.billed_to_name,
          icon: Receipt,
          onSelect: () => go('/invoices', { openInvoice: i.id }),
        }));
      if (invoiceItems.length) result.push({ value: 'Invoices', items: invoiceItems });
    }

    const actions: CommandItem[] = [];
    if (!isScoped) actions.push({ id: 'new-ticket', label: 'New ticket', icon: Plus, keywords: 'create file open', onSelect: () => go('/tickets', { create: 'ticket' }) });
    if (isDesk) actions.push({ id: 'new-invoice', label: 'New invoice', icon: Plus, keywords: 'create draft', onSelect: () => go('/invoices', { create: 'invoice' }) });
    actions.push({ id: 'switch-theme', label: 'Switch theme', icon: Moon, keywords: 'dark light mode appearance', onSelect: () => { setIsOpen(false); toggle(); } });
    result.push({ value: 'Actions', items: actions });

    const destinations: CommandItem[] = [navItem('go-tickets', 'Tickets', Inbox, () => go('/tickets'))];
    if (isDesk) destinations.push(navItem('go-clients', 'Clients', Users, () => go('/clients')));
    if (!isScoped) destinations.push(navItem('go-invoices', 'Invoices', Receipt, () => go('/invoices')));
    if (isDesk) destinations.push(navItem('go-reports', 'Reports', FileChartColumn, () => go('/reports')));
    if (!isScoped) destinations.push(navItem('go-settings', 'Settings', Settings, () => go('/settings')));
    result.push({ value: 'Go to', items: destinations });

    return result;
  }, [ticketsQ.data, clientsQ.data, invoicesQ.data, query, isDesk, isScoped, go, toggle]);

  const value = useMemo(() => ({ open, close }), [open, close]);

  return (
    <Palette.Provider value={value}>
      {children}
      {token && (
        <CommandDialog
          label="Command palette"
          placeholder="Search tickets, clients and invoices"
          emptyText="Nothing matches that search."
          open={isOpen}
          onOpenChange={setIsOpen}
          groups={groups}
          query={query}
          onQueryChange={setQuery}
        />
      )}
    </Palette.Provider>
  );
}
