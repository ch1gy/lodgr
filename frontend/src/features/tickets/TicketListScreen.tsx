import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { admin } from '../../api/admin';
import { tickets as ticketsApi } from '../../api/tickets';
import type { TicketResponse, TicketStatus } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { AppShell } from '../../shared/shell/AppShell';
import { useRowMorph } from '../../shared/signature/useRowMorph';
import { CreateTicketModal } from '../../shared/legacyModals';
import { mobileQuery } from '../../shared/breakpoints';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { FilterBar } from '../../shared/ui/FilterBar';
import { IconButton } from '../../shared/ui/IconButton';
import { Segmented } from '../../shared/ui/Segmented';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { TextField } from '../../shared/ui/TextField';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { toast } from '../../shared/ui/toast';
import { useFlip } from '../../shared/useFlip';
import { useMediaQuery } from '../../shared/useMediaQuery';
import { TicketRow } from './TicketRow';
import { resolveTicket, settleAll } from './ticketActions';
import {
  acknowledgeTargets,
  countTickets,
  emptyKind,
  filterTickets,
  pageRange,
  sortTickets,
  summaryLine,
  type SortKey,
  type StatusFilter,
} from './ticketListLogic';
import styles from './TicketListScreen.module.css';

const LIMIT = 50;

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'newest', label: 'Newest' },
  { value: 'sla', label: 'Time left' },
  { value: 'status', label: 'Status' },
  { value: 'priority', label: 'Priority' },
];

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading tickets" className={styles.skeletons}>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className={styles.skeletonRow} aria-hidden="true">
          <Skeleton width="space-10" height="space-4" />
          <Skeleton width="space-12" height="space-4" />
          <Skeleton width="space-12" height="space-5" className={styles.skeletonTitle} />
          <Skeleton width="space-11" height="space-4" />
        </div>
      ))}
    </div>
  );
}

export function TicketListScreen() {
  const { isDesk, isScoped, profile } = useAuth();
  const mobile = useMediaQuery(mobileQuery);
  const qc = useQueryClient();
  const { morphId, open: openWithMorph } = useRowMorph();
  const [params, setParams] = useSearchParams();

  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [sort, setSort] = useState<SortKey>('newest');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmClose, setConfirmClose] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const knownIds = useRef<Set<string> | null>(null);

  const { capture, play } = useFlip();
  const rowEls = useRef<Map<string, HTMLElement>>(new Map());
  const pendingFlip = useRef(false);

  const query = useQuery({
    queryKey: ['tickets', page, LIMIT],
    queryFn: () => ticketsApi.list(page, LIMIT),
    refetchInterval: 30_000,
    refetchOnWindowFocus: false,
  });

  const clientsQ = useQuery({
    queryKey: ['clients'],
    queryFn: () => admin.listClients(),
    enabled: isDesk,
    staleTime: 5 * 60_000,
  });

  const clientMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of clientsQ.data ?? []) map[c.id] = c.name;
    return map;
  }, [clientsQ.data]);

  const clientLabel = (t: TicketResponse): string =>
    isDesk ? (clientMap[t.client_id] ?? t.client_id.slice(0, 8)) : (profile?.name ?? 'You');

  const all = useMemo(() => query.data?.tickets ?? [], [query.data?.tickets]);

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
    if (params.get('new') !== '1' || isScoped) return;
    setCreateOpen(true);
    setParams({}, { replace: true });
  }, [params, setParams, isScoped]);

  const loading = query.isLoading;
  const counts = useMemo(() => countTickets(all), [all]);
  const visible = useMemo(() => sortTickets(filterTickets(all, filter, search), sort), [all, filter, search, sort]);
  const empty = emptyKind(visible.length, filter, search);
  const totalPages = Math.ceil((query.data?.total ?? 0) / LIMIT);

  useLayoutEffect(() => {
    if (!pendingFlip.current) return;
    pendingFlip.current = false;
    play((id) => rowEls.current.get(id) ?? null, visible.map((t) => t.id));
  }, [sort, play, visible]);

  const changeSort = (next: string) => {
    if (next === sort) return;
    for (const [id, el] of rowEls.current) capture(id, el);
    pendingFlip.current = true;
    setSort(next as SortKey);
  };

  const focusSearch = useCallback(() => {
    setSearchOpen(true);
    requestAnimationFrame(() => searchRef.current?.focus());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      e.preventDefault();
      focusSearch();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [focusSearch]);

  const statusOf = (id: string): TicketStatus => all.find((t) => t.id === id)?.status ?? 'open';

  const ackMutation = useMutation({
    mutationFn: (id: string) => ticketsApi.ack(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tickets'] }),
  });

  const bulkAck = useMutation({
    mutationFn: (ids: string[]) => settleAll(ids.map((id) => ticketsApi.ack(id))),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['tickets'] });
      setSelected(new Set());
      if (result.failed > 0) toast.show({ title: `${result.failed} could not be acknowledged`, tone: 'error' });
    },
  });

  const bulkClose = useMutation({
    mutationFn: (ids: string[]) => settleAll(ids.map((id) => resolveTicket(id, statusOf(id)))),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['tickets'] });
      setSelected(new Set());
      if (result.failed > 0) toast.show({ title: `${result.failed} could not be closed`, tone: 'error' });
    },
  });

  const toggleSelect = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selecting = selected.size > 0;
  const closeIds = [...selected];
  const dismissNew = (id: string) =>
    setNewIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

  const filterOptions = [
    { value: 'all', label: 'All', count: loading ? undefined : counts.all },
    { value: 'open', label: 'Open', count: loading ? undefined : counts.open },
    { value: 'acknowledged', label: 'Ack', count: loading ? undefined : counts.acknowledged },
    { value: 'pending', label: 'Pending', count: loading ? undefined : counts.pending },
    { value: 'closed', label: 'Closed', count: loading ? undefined : counts.closed },
  ];

  const headline = isDesk ? 'The desk' : 'Your tickets';
  const total = query.data?.total ?? all.length;
  const syncing = query.isFetching && !query.isLoading;

  return (
    <AppShell>
      <div className={styles.page}>
        <header className={styles.head}>
          <div>
            <h1 className={styles.title}>
              {headline}
              {!loading && (
                <span className={styles.total}>
                  {total} {total === 1 ? 'ticket' : 'tickets'}
                </span>
              )}
            </h1>
            <p className={styles.summary}>{loading ? '\u00a0' : summaryLine(counts, isDesk)}</p>
          </div>
          {!isScoped && !mobile && (
            <Button variant="primary" icon={Plus} onClick={() => setCreateOpen(true)}>
              New ticket
            </Button>
          )}
        </header>

        <div className={styles.filters}>
          <div className={styles.filterScroll}>
            <FilterBar label="Status" options={filterOptions} value={filter} onValueChange={(v) => { setFilter(v as StatusFilter); setPage(1); }} />
          </div>
          {isDesk &&
            (mobile ? (
              <Select label="Sort" hideLabel options={SORT_OPTIONS} value={sort} onValueChange={changeSort} className={styles.sortSelect} />
            ) : (
              <Segmented label="Sort" options={SORT_OPTIONS} value={sort} onValueChange={changeSort} />
            ))}
          <span className={styles.spacer} />
          <span role="status" className={styles.syncing} data-active={syncing ? '' : undefined}>
            {syncing && (
              <>
                <span className={styles.dot} aria-hidden="true" />
                Syncing
              </>
            )}
          </span>
          {mobile && !searchOpen ? (
            <IconButton icon={Search} label="Search tickets" onClick={focusSearch} />
          ) : (
            <TextField
              ref={searchRef}
              label="Search tickets"
              hideLabel
              type="search"
              placeholder="Search tickets"
              shortcut="/"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className={styles.search}
            />
          )}
        </div>

        {newIds.size > 0 && (
          <div className={styles.arrived}>
            <Button variant="secondary" size="sm" onClick={() => setNewIds(new Set())}>
              {newIds.size} new {newIds.size === 1 ? 'ticket' : 'tickets'}
            </Button>
          </div>
        )}

        {query.isLoading && <ListSkeleton />}

        {query.isError && (
          <ErrorState
            title="Couldn't load tickets."
            body="Check your connection, then try again."
            onRetry={() => void query.refetch()}
          />
        )}

        {!query.isLoading && !query.isError && empty === 'queue' && (
          <EmptyState
            title="Nothing in the queue."
            body="Pour another cup."
            action={
              isDesk ? (
                <Button variant="primary" icon={Plus} onClick={() => setCreateOpen(true)}>
                  New ticket
                </Button>
              ) : undefined
            }
          />
        )}
        {!query.isLoading && !query.isError && empty === 'filter' && (
          <EmptyState
            title={`No ${filter === 'acknowledged' ? 'acknowledged' : filter} tickets.`}
            action={
              <Button variant="ghost" onClick={() => setFilter('all')}>
                Show all tickets
              </Button>
            }
          />
        )}
        {!query.isLoading && !query.isError && empty === 'search' && (
          <EmptyState
            title={`No ticket matches "${search.trim()}".`}
            action={
              <Button variant="ghost" onClick={() => setSearch('')}>
                Clear search
              </Button>
            }
          />
        )}

        {!query.isLoading && !query.isError && visible.length > 0 && (
          <ul aria-label="Tickets" className={styles.list}>
            {visible.map((t, i) => (
              <TicketRow
                  key={t.id}
                  rowRef={(el) => {
                    if (el) rowEls.current.set(t.id, el);
                    else rowEls.current.delete(t.id);
                  }}
                  ticket={t}
                  index={i}
                  clientName={clientLabel(t)}
                  isDesk={isDesk}
                  selecting={selecting}
                  checked={selected.has(t.id)}
                  isNew={newIds.has(t.id)}
                  morph={morphId === t.id}
                  onToggle={() => toggleSelect(t.id)}
                  onOpen={(e) => {
                    dismissNew(t.id);
                    openWithMorph(e, t.id, `/tickets/${t.id}`);
                  }}
                  onAcknowledge={() => ackMutation.mutateAsync(t.id)}
                  onResolve={async () => {
                    await resolveTicket(t.id, t.status);
                    await qc.invalidateQueries({ queryKey: ['tickets'] });
                  }}
                />
            ))}
          </ul>
        )}

        {totalPages > 1 && (
          <nav className={styles.pager} aria-label="Pagination">
            <span className={styles.range}>{pageRange(page, LIMIT, query.data?.total ?? 0)}</span>
            <IconButton icon={ChevronLeft} label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} />
            <IconButton icon={ChevronRight} label="Next page" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} />
          </nav>
        )}
      </div>

      {mobile && !isScoped && (
        <button type="button" className={styles.fab} aria-label="Open new ticket" onClick={() => setCreateOpen(true)}>
          <Plus aria-hidden="true" />
        </button>
      )}

      {selecting && isDesk && (
        <div role="toolbar" aria-label="Bulk triage" className={styles.bar}>
          <span className={styles.barCount}>{selected.size} selected</span>
          <Button
            size="sm"
            variant="secondary"
            className={styles.barButton}
            disabled={bulkAck.isPending || bulkClose.isPending}
            onClick={() => bulkAck.mutate(acknowledgeTargets(selected, all))}
          >
            Acknowledge
          </Button>
          <Button size="sm" variant="danger" disabled={bulkAck.isPending || bulkClose.isPending} onClick={() => setConfirmClose(true)}>
            Close {selected.size} {selected.size === 1 ? 'ticket' : 'tickets'}
          </Button>
          <Button size="sm" variant="ghost" className={styles.barButton} onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}

      <ConfirmDialog
        title={`Close ${closeIds.length} ${closeIds.length === 1 ? 'ticket' : 'tickets'}?`}
        body="Each client gets the closing email."
        confirmLabel="Close tickets"
        tone="danger"
        open={confirmClose}
        onOpenChange={setConfirmClose}
        pending={bulkClose.isPending}
        onConfirm={async () => {
          await bulkClose.mutateAsync(closeIds);
        }}
      />

      {createOpen && <CreateTicketModal onClose={() => setCreateOpen(false)} />}
    </AppShell>
  );
}
