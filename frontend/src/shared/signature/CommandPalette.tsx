import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FilePlus, FileText, Inbox, Moon, Plus, Settings, Sun, Users, ChartColumn } from 'lucide-react';
import { admin } from '../../api/admin';
import { tickets as ticketsApi } from '../../api/tickets';
import { useAuth } from '../../auth/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { PaletteContext } from './paletteContext';
import { CommandDialog, type CommandGroup, type CommandItem } from '../ui/CommandDialog';

const TICKET_LIMIT = 6;
const CLIENT_LIMIT = 4;

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { isDesk, isScoped } = useAuth();
  const { theme, toggle } = useTheme();

  const open = useCallback(() => {
    setQuery('');
    setIsOpen(true);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuery('');
        setIsOpen((v) => !v);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const ticketsQ = useQuery({
    queryKey: ['tickets', 'palette'],
    queryFn: () => ticketsApi.list(1, 100),
    enabled: isOpen,
    staleTime: 30_000,
  });
  const clientsQ = useQuery({
    queryKey: ['clients'],
    queryFn: () => admin.listClients(),
    enabled: isOpen && isDesk,
    staleTime: 60_000,
  });

  const groups = useMemo<CommandGroup[]>(() => {
    const go = (to: string) => () => {
      navigate(to);
      close();
    };
    const q = query.toLowerCase().trim();
    const all = ticketsQ.data?.tickets ?? [];
    const ticketItems: CommandItem[] = (q
      ? all.filter((t) => t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q) || (t.category ?? '').toLowerCase().includes(q))
      : all
    )
      .slice(0, q ? TICKET_LIMIT : 5)
      .map((t) => ({
        id: `t-${t.id}`,
        label: t.title,
        detail: `#${t.id.slice(0, 8)}`,
        badge: t.status,
        leading: <Inbox size={16} />,
        onSelect: go(`/tickets/${t.id}`),
      }));

    const clientItems: CommandItem[] =
      isDesk && q
        ? (clientsQ.data ?? [])
            .filter((c) => !c.deleted_at && (c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)))
            .slice(0, CLIENT_LIMIT)
            .map((c) => ({ id: `c-${c.id}`, label: c.name, detail: c.email, leading: <Users size={16} />, onSelect: go('/clients') }))
        : [];

    const actions: Array<CommandItem & { show: boolean }> = [
      { id: 'a-queue', label: 'Tickets', detail: '/tickets', leading: <Inbox size={16} />, show: true, onSelect: go('/tickets') },
      { id: 'a-clients', label: 'Clients', detail: '/clients', leading: <Users size={16} />, show: isDesk, onSelect: go('/clients') },
      { id: 'a-invoices', label: 'Invoices', detail: '/invoices', leading: <FileText size={16} />, show: !isScoped, onSelect: go('/invoices') },
      { id: 'a-reports', label: 'Reports', detail: '/reports', leading: <ChartColumn size={16} />, show: isDesk, onSelect: go('/reports') },
      { id: 'a-settings', label: 'Settings', detail: '/settings', leading: <Settings size={16} />, show: !isScoped, onSelect: go('/settings') },
      { id: 'a-new-ticket', label: 'New ticket', leading: <Plus size={16} />, show: !isScoped, onSelect: go('/tickets?new=1') },
      { id: 'a-new-invoice', label: 'New invoice', leading: <FilePlus size={16} />, show: isDesk, onSelect: go('/invoices?new=1') },
      {
        id: 'a-theme',
        label: 'Switch theme',
        detail: theme === 'dark' ? 'Light' : 'Dark',
        leading: theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />,
        show: true,
        onSelect: () => {
          close();
          toggle();
        },
      },
    ];
    const actionItems = actions
      .filter((a) => a.show)
      .filter((a) => !q || a.label.toLowerCase().includes(q) || (a.detail ?? '').toLowerCase().includes(q))
      .map((a) => ({ id: a.id, label: a.label, detail: a.detail, leading: a.leading, onSelect: a.onSelect }));

    return [
      { value: 'Tickets', items: ticketItems },
      { value: 'Clients', items: clientItems },
      { value: 'Actions', items: actionItems },
    ].filter((g) => g.items.length > 0);
  }, [query, ticketsQ.data, clientsQ.data, isDesk, isScoped, navigate, close, theme, toggle]);

  return (
    <PaletteContext.Provider value={{ open, close }}>
      {children}
      <CommandDialog
        title="Command palette"
        open={isOpen}
        onOpenChange={setIsOpen}
        query={query}
        onQueryChange={setQuery}
        placeholder="Search tickets, clients and actions"
        groups={groups}
        emptyText={(q) => `No results for "${q}".`}
      />
    </PaletteContext.Provider>
  );
}
