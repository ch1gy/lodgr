import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FilePlus, Moon, Plus, Sun, Ticket, User } from 'lucide-react';
import { admin } from '../../api/admin';
import { tickets as ticketsApi } from '../../api/tickets';
import { useAuth } from '../../auth/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import { Dialog } from '../ui/Dialog';
import { CommandList, type CommandGroup } from '../ui/CommandList';
import { Kbd } from '../ui/Kbd';
import { PaletteContext } from './paletteContext';
import styles from './CommandPalette.module.css';


const STATUS_WORD = { open: 'Open', acknowledged: 'Acknowledged', pending: 'Pending', closed: 'Closed' } as const;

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
    queryKey: ['tickets', 1, 50],
    queryFn: () => ticketsApi.list(1, 50),
    enabled: isOpen && !isScoped,
    staleTime: 30_000,
  });
  const clientsQ = useQuery({
    queryKey: ['clients'],
    queryFn: () => admin.listClients(),
    enabled: isOpen && isDesk,
    staleTime: 60_000,
  });

  const groups = useMemo<CommandGroup[]>(() => {
    const q = query.toLowerCase().trim();
    const go = (to: string) => () => {
      navigate(to);
      setIsOpen(false);
    };
    const matches = (text: string) => !q || text.toLowerCase().includes(q);

    const allTickets = ticketsQ.data?.tickets ?? [];
    const ticketItems = (q
      ? allTickets.filter(
          (t) => t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q) || (t.category ?? '').toLowerCase().includes(q),
        )
      : allTickets.slice(0, 5)
    )
      .slice(0, 6)
      .map((t) => ({
        id: `ticket-${t.id}`,
        label: t.title,
        detail: `${STATUS_WORD[t.status]} #${t.id.slice(0, 8)}`,
        icon: <Ticket size={16} />,
        onSelect: go(`/tickets/${t.id}`),
      }));

    const clientItems =
      isDesk && q
        ? (clientsQ.data ?? [])
            .filter((c) => !c.deleted_at && (c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)))
            .slice(0, 4)
            .map((c) => ({ id: `client-${c.id}`, label: c.name, detail: c.email, icon: <User size={16} />, onSelect: go('/clients') }))
        : [];

    const destinations = [
      { id: 'go-tickets', label: 'Tickets', to: '/tickets', show: true },
      { id: 'go-clients', label: 'Clients', to: '/clients', show: isDesk },
      { id: 'go-invoices', label: 'Invoices', to: '/invoices', show: !isScoped },
      { id: 'go-reports', label: 'Reports', to: '/reports', show: isDesk },
      { id: 'go-settings', label: 'Settings', to: '/settings', show: !isScoped },
    ]
      .filter((d) => d.show && matches(d.label))
      .map((d) => ({ id: d.id, label: d.label, icon: <ArrowRight size={16} />, onSelect: go(d.to) }));

    const actions = [
      { id: 'act-ticket', label: 'New ticket', show: !isScoped, icon: <Plus size={16} />, onSelect: go('/tickets?new=1') },
      { id: 'act-invoice', label: 'New invoice', show: isDesk, icon: <FilePlus size={16} />, onSelect: go('/invoices?new=1') },
      {
        id: 'act-theme',
        label: 'Switch theme',
        show: true,
        icon: theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />,
        onSelect: () => {
          setIsOpen(false);
          toggle();
        },
      },
    ].filter((a) => a.show && matches(a.label));

    return [
      { label: 'Tickets', items: ticketItems },
      { label: 'Clients', items: clientItems },
      { label: 'Go to', items: destinations },
      { label: 'Actions', items: actions },
    ];
  }, [query, ticketsQ.data, clientsQ.data, isDesk, isScoped, navigate, theme, toggle]);

  return (
    <PaletteContext.Provider value={{ open, close }}>
      {children}
      <Dialog title="Search" hideTitle size="md" open={isOpen} onOpenChange={setIsOpen}>
        <CommandList
          label="Search tickets, clients and actions"
          placeholder="Search tickets, clients and actions"
          query={query}
          onQueryChange={setQuery}
          groups={groups}
          emptyText={`Nothing matches "${query}".`}
        />
        <div className={styles.hints}>
          <span className={styles.hint}>
            <Kbd keys={['↑', '↓']} /> Move
          </span>
          <span className={styles.hint}>
            <Kbd keys={['Enter']} /> Open
          </span>
          <span className={styles.hint}>
            <Kbd keys={['Esc']} /> Close
          </span>
        </div>
      </Dialog>
    </PaletteContext.Provider>
  );
}
