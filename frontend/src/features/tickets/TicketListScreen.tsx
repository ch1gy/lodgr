import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { admin } from '../../api/admin';
import { tickets as ticketsApi } from '../../api/tickets';
import type { TicketResponse } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { CreateTicketModal } from '../../shared/legacy/modals';
import { useRowMorph } from '../../shared/signature/useRowMorph';
import { SwipeRow } from '../../shared/signature/SwipeRow';
import { resolveTicket } from '../../shared/signature/resolveTicket';
import { useMediaQuery } from '../../shared/useMediaQuery';
import { mobileQuery } from '../../shared/breakpoints';
import { useFlip } from '../../shared/useFlip';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FilterBar,
  Select,
  Skeleton,
  TextField,
  toast,
} from '../../shared/ui';
import { extractApiError } from '../../utils/format';
import { publishVisibleTicketIds } from './listContext';
import { TicketCard } from './TicketCard';
import {
  FILTER_LABEL,
  FILTER_ORDER,
  SORT_OPTIONS,
  countByStatus,
  filterTickets,
  pageRange,
  sortTickets,
  summarize,
  type SortKey,
  type StatusFilter,
} from './ticketList';
import styles from './TicketListScreen.module.css';

const LIMIT = 50;
const POLL_MS = 30_000;
const STAGGER_WINDOW_MS = 900;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function TicketListScreen() {
  const { isDesk, isScoped, profile } = useAuth();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const mobile = useMediaQuery(mobileQuery);
  const { morphId, open: openTicket } = useRowMorph();

  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('newest');
  const [page, setPage] = useState(1);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmClose, setConfirmClose] = useState(false);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [staggered, setStaggered] = useState(true);

  const searchRef = useRef<HTMLInputElement>(null);
  const known = useRef<Set<string> | null>(null);
  const rowEls = useRef<Map<string, HTMLElement>>(new Map());
  const pendingFlip = useRef(false);
  const { capture, play } = useFlip();

  const createOpen = params.get('new') === '1';
  const closeCreate = useCallback(() => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('new');
        return next;
      },
      { replace: true },
    );
  }, [setParams]);
  const openCreate = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('new', '1');
        return next;
      },
      { replace: true },
    );

  const query = useQuery({
    queryKey: ['tickets', page, LIMIT],
    queryFn: () => ticketsApi.list(page, LIMIT),
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: false,
  });

  const clientsQ = useQuery({
    queryKey: ['clients'],
    queryFn: () => admin.listClients(),
    enabled: isDesk,
    staleTime: 5 * 60_000,
  });

  const clientNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of clientsQ.data ?? []) map[c.id] = c.name;
    return map;
  }, [clientsQ.data]);

  const clientLabel = useCallback(
    (t: TicketResponse) =>
      isDesk ? (clientNames[t.client_id] ?? `Client ${t.client_id.slice(0, 8)}`) : (profile?.name ?? 'You'),
    [isDesk, clientNames, profile?.name],
  );

  const all = useMemo(() => query.data?.tickets ?? [], [query.data?.tickets]);
  const counts = useMemo(() => countByStatus(all), [all]);

  const visible = useMemo(
    () => sortTickets(filterTickets(all, filter, search), sort, Date.now()),
    [all, filter, search, sort],
  );

  useEffect(() => {
    publishVisibleTicketIds(visible.map((t) => t.id));
  }, [visible]);

  useEffect(() => {
    if (!query.data) return;
    if (known.current === null) {
      known.current = new Set(all.map((t) => t.id));
      return;
    }
    const arrived = all.filter((t) => !known.current?.has(t.id));
    if (arrived.length === 0) return;
    for (const t of arrived) known.current.add(t.id);
    setNewIds((prev) => new Set([...prev, ...arrived.map((t) => t.id)]));
  }, [all, query.data]);

  useEffect(() => {
    if (!query.data) return;
    const timer = setTimeout(() => setStaggered(false), STAGGER_WINDOW_MS);
    return () => clearTimeout(timer);
  }, [query.data]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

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

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const leaveSelection = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  const bulk = useMutation({
    mutationFn: async (vars: { kind: 'ack' | 'close'; ids: string[] }) => {
      await Promise.all(
        vars.ids.map((id) => {
          if (vars.kind === 'ack') return ticketsApi.ack(id);
          const status = all.find((t) => t.id === id)?.status ?? 'open';
          return resolveTicket(id, status);
        }),
      );
      return vars;
    },
    onSuccess: (vars) => {
      void qc.invalidateQueries({ queryKey: ['tickets'] });
      setSelected(new Set());
      toast.show({
        title: vars.kind === 'ack' ? `Acknowledged ${vars.ids.length}` : `Closed ${vars.ids.length}`,
        tone: 'success',
      });
    },
    onError: (error) => {
      void qc.invalidateQueries({ queryKey: ['tickets'] });
      toast.show({ title: extractApiError(error, 'Could not update the tickets'), tone: 'error' });
    },
  });

  const openSelected = [...selected].filter((id) => all.find((t) => t.id === id)?.status === 'open');
  const totalPages = Math.max(1, Math.ceil((query.data?.total ?? 0) / LIMIT));
  const heading = isDesk ? 'The desk' : 'Your tickets';
  const summary = isDesk
    ? summarize(all, Date.now())
    : `${counts.open + counts.acknowledged} open, ${counts.closed} closed`;
  const searching = search.trim() !== '';
  const swipeEnabled = isDesk && mobile;

  const filterOptions = FILTER_ORDER.map((value) => ({
    value,
    label: FILTER_LABEL[value],
    count: counts[value],
  }));

  const renderEmpty = () => {
    if (searching) {
      return (
        <EmptyState
          title="No tickets match that search."
          body="Check the spelling, or search by ticket number or client."
          action={
            <Button
              onClick={() => {
                setSearch('');
              }}
            >
              Clear search
            </Button>
          }
        />
      );
    }
    if (filter !== 'all') {
      return (
        <EmptyState
          title={`No ${filter} tickets.`}
          body="Try a different filter, or raise a new one."
          action={
            <>
              <Button onClick={() => setFilter('all')}>Show all tickets</Button>
              {!isScoped && (
                <Button variant="primary" icon={Plus} onClick={openCreate}>
                  New ticket
                </Button>
              )}
            </>
          }
        />
      );
    }
    return (
      <EmptyState
        title="Nothing in the queue."
        body="Pour another cup."
        action={
          !isScoped && (
            <Button variant="primary" onClick={openCreate}>
              New ticket
            </Button>
          )
        }
      />
    );
  };

  return (
    <section className={styles.screen} aria-labelledby="tickets-heading">
      <header className={styles.header}>
        <div className={styles.headings}>
          <h1 id="tickets-heading" className={styles.title}>
            {heading}
          </h1>
          <p className={styles.summary}>{summary}</p>
        </div>
        {!isScoped && (
          <Button variant="primary" size={mobile ? 'sm' : 'md'} icon={Plus} onClick={openCreate}>
            New ticket
          </Button>
        )}
      </header>

      <FilterBar
        label="Filter by status"
        options={filterOptions}
        value={filter}
        onValueChange={(v) => {
          setFilter(v as StatusFilter);
          setPage(1);
        }}
      />

      <div className={styles.tools} data-desk={isDesk ? '' : undefined}>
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
        {isDesk && (
          <Select label="Sort" hideLabel options={SORT_OPTIONS} value={sort} onValueChange={changeSort} className={styles.sort} />
        )}
        {isDesk && (
          <Button
            aria-pressed={selecting}
            onClick={() => (selecting ? leaveSelection() : setSelecting(true))}
          >
            Select
          </Button>
        )}
      </div>

      <div className={styles.status} aria-live="polite">
        {query.isFetching && !query.isLoading && <span className={styles.syncing}>Syncing</span>}
        {newIds.size > 0 && (
          <Button size="sm" onClick={() => setNewIds(new Set())}>
            {newIds.size} new ticket{newIds.size === 1 ? '' : 's'}
          </Button>
        )}
      </div>

      {query.isLoading ? (
        <div className={styles.list} role="status" aria-label="Loading" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={styles.skeleton}>
              <Skeleton shape="circle" width="space-9" height="space-9" />
              <span className={styles.skeletonBody}>
                <Skeleton width="space-12" height="space-4" />
                <Skeleton width="space-11" height="space-3" />
              </span>
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState
          title="Couldn't load tickets."
          body={extractApiError(query.error, 'Network error. Try again.')}
          onRetry={() => void query.refetch()}
        />
      ) : visible.length === 0 ? (
        renderEmpty()
      ) : (
        <ul className={styles.list} aria-label="Tickets">
          {visible.map((t, i) => (
            <li
              key={t.id}
              className={styles.item}
              ref={(el) => {
                if (el) rowEls.current.set(t.id, el);
                else rowEls.current.delete(t.id);
              }}
            >
              <SwipeRow id={t.id} status={t.status} enabled={swipeEnabled && t.status !== 'closed' && !selecting}>
                <TicketCard
                  ticket={t}
                  clientName={clientLabel(t)}
                  index={i}
                  isNew={newIds.has(t.id)}
                  morphing={morphId === t.id}
                  selectable={isDesk && t.status !== 'closed'}
                  selecting={selecting}
                  checked={selected.has(t.id)}
                  staggered={staggered}
                  onToggle={toggle}
                  onOpen={openTicket}
                />
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <nav className={styles.pager} aria-label="Pages">
          <Button size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Previous page
          </Button>
          <span className={styles.range}>{pageRange(page, LIMIT, query.data?.total ?? 0)}</span>
          <Button size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
            Next page
          </Button>
        </nav>
      )}

      {selecting && isDesk && (
        <div className={styles.bulk} role="toolbar" aria-label="Bulk triage">
          <span className={styles.count} aria-live="polite">
            {selected.size} selected
          </span>
          <Button
            size="sm"
            disabled={openSelected.length === 0 || bulk.isPending}
            onClick={() => bulk.mutate({ kind: 'ack', ids: openSelected })}
          >
            Acknowledge
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={selected.size === 0 || bulk.isPending}
            onClick={() => setConfirmClose(true)}
          >
            Close tickets
          </Button>
          <Button size="sm" variant="ghost" onClick={leaveSelection}>
            Done
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={`Close ${selected.size} ticket${selected.size === 1 ? '' : 's'}?`}
        body="The tickets will be marked closed. Clients can still reply to reopen them."
        confirmLabel="Close tickets"
        tone="danger"
        pending={bulk.isPending}
        onConfirm={async () => {
          await bulk.mutateAsync({ kind: 'close', ids: [...selected] }).catch(() => undefined);
        }}
      />

      {createOpen && <CreateTicketModal onClose={closeCreate} />}
    </section>
  );
}
