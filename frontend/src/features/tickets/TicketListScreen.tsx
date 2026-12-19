import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useLocation, useMatch, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import type { TicketResponse } from '../../api/types';
import { tickets as ticketsApi } from '../../api/tickets';
import { useAuth } from '../../auth/AuthContext';
import { CreateTicketModal } from '../../components/CreateTicketModal';
import { useFlip } from '../../shared/signature/useFlip';
import { useRowMorph } from '../../shared/signature/useRowMorph';
import { SwipeRow } from '../../shared/signature/SwipeRow';
import { mobileQuery } from '../../shared/breakpoints';
import { useMediaQuery } from '../../shared/useMediaQuery';
import { Button } from '../../shared/ui/Button';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { FilterBar } from '../../shared/ui/FilterBar';
import { IconButton } from '../../shared/ui/IconButton';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { TextField } from '../../shared/ui/TextField';
import { toast } from '../../shared/ui/toast';
import { resolveSteps } from '../../utils/ticketTransitions';
import { TicketRow } from './TicketRow';
import {
  PAGE_SIZE,
  countByStatus,
  filterTickets,
  moveCursor,
  pageRange,
  sortTickets,
  statusLabel,
  targetsFor,
  type SortKey,
  type StatusFilter,
} from './ticketModel';
import { useClientNames, useTicketPage } from './useTicketData';
import styles from './TicketListScreen.module.css';

const FILTERS: StatusFilter[] = ['all', 'open', 'acknowledged', 'pending', 'closed'];

const SORTS: Array<{ value: SortKey; label: string }> = [
  { value: 'newest', label: 'Newest' },
  { value: 'sla', label: 'Time left' },
  { value: 'status', label: 'Status' },
  { value: 'priority', label: 'Priority' },
];

const EMPTY_WORD: Record<Exclude<StatusFilter, 'all'>, string> = {
  open: 'open',
  acknowledged: 'acknowledged',
  pending: 'pending',
  closed: 'closed',
};

function isTextTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

export function TicketListScreen() {
  const { isDesk, isScoped } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const clientName = useClientNames();
  const mobile = useMediaQuery(mobileQuery);
  const openMatch = useMatch('/tickets/:id');
  const openId = openMatch?.params.id ?? null;
  const morph = useRowMorph();

  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('newest');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmClose, setConfirmClose] = useState(false);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());

  const query = useTicketPage(page);
  const all = useMemo<TicketResponse[]>(() => query.data?.tickets ?? [], [query.data?.tickets]);
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const knownIds = useRef<Set<string> | null>(null);
  const rowEls = useRef<Map<string, HTMLElement>>(new Map());
  const pendingFlip = useRef(false);
  const { capture, play } = useFlip();

  useEffect(() => {
    if (!query.data) return;
    if (knownIds.current === null) {
      knownIds.current = new Set(all.map((t) => t.id));
      return;
    }
    const known = knownIds.current;
    const arrived = all.filter((t) => !known.has(t.id));
    if (arrived.length === 0) return;
    arrived.forEach((t) => known.add(t.id));
    setNewIds((prev) => new Set([...prev, ...arrived.map((t) => t.id)]));
  }, [all, query.data]);

  useEffect(() => {
    const state = location.state as { create?: string } | null;
    if (state?.create === 'ticket' && !isScoped) {
      setCreateOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate, isScoped]);

  const counts = useMemo(() => countByStatus(all), [all]);
  const visible = useMemo(() => sortTickets(filterTickets(all, filter, search), sort), [all, filter, search, sort]);

  useLayoutEffect(() => {
    if (!pendingFlip.current) return;
    pendingFlip.current = false;
    play((id) => rowEls.current.get(id) ?? null, visible.map((t) => t.id));
  }, [sort, play, visible]);

  const changeSort = (value: string) => {
    const next = value as SortKey;
    if (next === sort) return;
    for (const [id, el] of rowEls.current) capture(id, el);
    pendingFlip.current = true;
    setSort(next);
  };

  const selecting = selected.size > 0;
  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const ackTargets = useMemo(() => targetsFor(selected, all, 'ack'), [selected, all]);
  const closeTargets = useMemo(() => targetsFor(selected, all, 'close'), [selected, all]);

  const bulkAck = useMutation({
    mutationFn: (targets: TicketResponse[]) => Promise.all(targets.map((t) => ticketsApi.ack(t.id))),
    onSuccess: (_, targets) => {
      toast.show({ title: `${targets.length} ${targets.length === 1 ? 'ticket' : 'tickets'} acknowledged`, tone: 'success' });
      setSelected(new Set());
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['tickets'] }),
  });

  const bulkClose = useMutation({
    mutationFn: (targets: TicketResponse[]) =>
      Promise.all(
        targets.map((t) =>
          resolveSteps(t.status).reduce<Promise<void>>(
            (chain, step) => chain.then(() => (step === 'ack' ? ticketsApi.ack(t.id) : ticketsApi.close(t.id))),
            Promise.resolve(),
          ),
        ),
      ),
    onSuccess: (_, targets) => {
      toast.show({ title: `${targets.length} ${targets.length === 1 ? 'ticket' : 'tickets'} closed`, tone: 'success' });
      setSelected(new Set());
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['tickets'] }),
  });

  const activate = useCallback(
    (event: MouseEvent<HTMLAnchorElement>, ticket: TicketResponse) => {
      const selectable = isDesk && ticket.status !== 'closed';
      if (selected.size > 0 && selectable) {
        event.preventDefault();
        toggle(ticket.id);
        return;
      }
      setNewIds((prev) => {
        if (!prev.has(ticket.id)) return prev;
        const next = new Set(prev);
        next.delete(ticket.id);
        return next;
      });
      morph.open(event, ticket.id, () => navigate(`/tickets/${ticket.id}`));
    },
    [isDesk, selected.size, toggle, morph, navigate],
  );

  useEffect(() => {
    const focusRow = (id: string | null) => {
      if (!id) return;
      const link = listRef.current?.querySelector<HTMLElement>(`[data-ticket-id="${CSS.escape(id)}"] a`);
      link?.focus();
      link?.scrollIntoView({ block: 'nearest' });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTextTarget(e.target) || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'j' || e.key === 'k') {
        e.preventDefault();
        const active = document.activeElement instanceof Element ? document.activeElement.closest<HTMLElement>('[data-ticket-id]') : null;
        const current = active?.dataset.ticketId ?? openId;
        focusRow(moveCursor(visible.map((t) => t.id), current, e.key === 'j' ? 1 : -1));
      } else if (e.key === 'Escape' && e.target instanceof Element && e.target.closest('[data-pane="detail"]')) {
        focusRow(openId ?? visible[0]?.id ?? null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [visible, openId]);

  const swipeEnabled = isDesk && mobile;
  const newCount = newIds.size;

  const clearFilters = () => {
    setFilter('all');
    setSearch('');
  };

  let body: React.ReactNode;
  if (query.isLoading) {
    body = (
      <ul className={styles.skeletons} aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <li key={i} className={styles.skeleton}>
            <Skeleton shape="circle" width="space-7" height="space-7" />
            <span className={styles.skeletonText}>
              <Skeleton width="space-12" height="space-4" />
              <Skeleton width="space-11" height="space-3" />
            </span>
          </li>
        ))}
      </ul>
    );
  } else if (query.isError) {
    body = (
      <ErrorState
        title="Couldn't load tickets."
        body="Check your connection, then try again."
        onRetry={() => void query.refetch()}
      />
    );
  } else if (visible.length === 0) {
    const needle = search.trim();
    if (needle) {
      body = <EmptyState title={`No ticket matches "${needle}".`} action={<Button variant="ghost" onClick={() => setSearch('')}>Clear search</Button>} />;
    } else if (filter !== 'all') {
      body = (
        <EmptyState
          title={`No ${EMPTY_WORD[filter]} tickets.`}
          action={<Button variant="ghost" onClick={clearFilters}>Show all tickets</Button>}
        />
      );
    } else {
      body = (
        <EmptyState
          title="Nothing in the queue."
          body="Pour another cup."
          action={!isScoped && isDesk ? <Button variant="primary" icon={Plus} onClick={() => setCreateOpen(true)}>New ticket</Button> : undefined}
        />
      );
    }
  } else {
    body = (
      <ul ref={listRef} className={styles.rows} aria-label="Tickets">
        {visible.map((t) => {
          const selectable = isDesk && t.status !== 'closed';
          const row = (
            <TicketRow
              key={t.id}
              ticket={t}
              client={clientName(t)}
              isOpen={t.id === openId}
              isNew={newIds.has(t.id)}
              checked={selected.has(t.id)}
              selecting={selecting}
              selectable={selectable}
              morphVars={morph.sourceVars(t.id)}
              onToggle={toggle}
              onActivate={activate}
            />
          );
          return (
            <li
              key={t.id}
              className={styles.slot}
              ref={(el) => {
                if (el) rowEls.current.set(t.id, el);
                else rowEls.current.delete(t.id);
              }}
            >
              {swipeEnabled && t.status !== 'closed' ? <SwipeRow id={t.id} status={t.status}>{row}</SwipeRow> : row}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section className={styles.pane} aria-label="Ticket list" data-pane="list">
      {selecting ? (
        <div className={styles.bulk} role="toolbar" aria-label="Bulk actions">
          <span className={styles.bulkCount}>{selected.size} selected</span>
          <Button size="sm" disabled={ackTargets.length === 0} pending={bulkAck.isPending} onClick={() => bulkAck.mutate(ackTargets)}>
            Acknowledge
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={closeTargets.length === 0}
            pending={bulkClose.isPending}
            onClick={() => setConfirmClose(true)}
          >
            Close {closeTargets.length} {closeTargets.length === 1 ? 'ticket' : 'tickets'}
          </Button>
          <IconButton icon={X} label="Clear selection" size="sm" onClick={() => setSelected(new Set())} />
        </div>
      ) : (
        <div className={styles.filters}>
          <FilterBar
            label="Status"
            value={filter}
            onValueChange={(v) => {
              setFilter(v as StatusFilter);
              setPage(1);
            }}
            options={FILTERS.map((f) => ({ value: f, label: statusLabel(f), count: counts[f] }))}
            className={styles.filterBar}
          />
        </div>
      )}

      <div className={styles.tools}>
          <TextField
          ref={searchRef}
          label="Search tickets"
          hideLabel
          type="search"
          placeholder="Search tickets"
          shortcut={mobile ? undefined : "/"}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className={styles.search}
        />
        {isDesk && <Select label="Sort" hideLabel options={SORTS} value={sort} onValueChange={changeSort} className={styles.sort} />}
        {!isScoped && (
          <Button variant="primary" size="sm" icon={Plus} onClick={() => setCreateOpen(true)} className={styles.new}>
            New ticket
          </Button>
        )}
      </div>

      <div className={styles.scroll}>
        {newCount > 0 && (
          <div className={styles.arrived}>
            <Button variant="secondary" size="sm" onClick={() => setNewIds(new Set())} className={styles.pill}>
              {newCount} new {newCount === 1 ? 'ticket' : 'tickets'}
            </Button>
          </div>
        )}
        {body}
      </div>

      {totalPages > 1 && (
        <div className={styles.pager}>
          <span className={styles.range}>{pageRange(page, PAGE_SIZE, total, all.length)}</span>
          <IconButton icon={ChevronLeft} label="Previous page" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} />
          <IconButton icon={ChevronRight} label="Next page" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} />
        </div>
      )}

      {createOpen && <CreateTicketModal onClose={() => setCreateOpen(false)} />}

      <ConfirmDialog
        title={`Close ${closeTargets.length} ${closeTargets.length === 1 ? 'ticket' : 'tickets'}?`}
        body="Open and pending tickets are acknowledged first. Each client gets the closing email."
        confirmLabel="Close tickets"
        tone="danger"
        open={confirmClose}
        onOpenChange={setConfirmClose}
        pending={bulkClose.isPending}
        onConfirm={async () => {
          await bulkClose.mutateAsync(closeTargets).catch(() => undefined);
        }}
      />
    </section>
  );
}
