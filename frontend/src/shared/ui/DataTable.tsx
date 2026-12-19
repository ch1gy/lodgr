import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  rowExpandingFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ExpandedState,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react';
import { Skeleton } from './Skeleton';
import { VisuallyHidden } from './VisuallyHidden';
import { cx } from './cx';
import styles from './DataTable.module.css';

const features = tableFeatures({ rowSortingFeature, rowExpandingFeature });

export interface DataTableColumn<T extends object> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  align: 'start' | 'end';
  width: string;
  sortable?: boolean;
}

export interface DataTableSort {
  columnId: string;
  direction: 'asc' | 'desc';
}

export interface DataTableExpandable<T extends object> {
  renderDetail: (row: T) => ReactNode;
  label: (row: T) => string;
  panelLabel?: (row: T) => string;
  defaultExpandedId?: string;
  mode: 'inline' | 'panel';
}

export interface DataTableProps<T extends object> {
  caption: string;
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  expandable?: DataTableExpandable<T>;
  sort?: DataTableSort | null;
  onSortChange?: (sort: DataTableSort | null) => void;
  empty: ReactNode;
  loading: boolean;
  error?: ReactNode;
  className?: string;
}

export function DataTable<T extends object>({
  caption,
  columns,
  rows,
  getRowId,
  expandable,
  sort,
  onSortChange,
  empty,
  loading,
  error,
  className,
}: DataTableProps<T>) {
  const [expanded, setExpanded] = useState<ExpandedState>(() =>
    expandable?.defaultExpandedId ? { [expandable.defaultExpandedId]: true } : {},
  );
  const panelRef = useRef<HTMLElement>(null);

  const sorting: SortingState = useMemo(
    () => (sort ? [{ id: sort.columnId, desc: sort.direction === 'desc' }] : []),
    [sort],
  );

  const defs = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map((c) => ({
        id: c.id,
        header: c.header,
        enableSorting: Boolean(c.sortable),
        cell: ({ row }: { row: { original: T } }) => c.cell(row.original),
      })) as ColumnDef<typeof features, T>[],
    [columns],
  );

  const table = useTable({
    features,
    columns: defs,
    data: rows,
    getRowId,
    manualSorting: true,
    autoResetExpanded: false,
    getRowCanExpand: () => Boolean(expandable),
    state: { sorting, expanded },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      const first = next[0];
      onSortChange?.(first ? { columnId: first.id, direction: first.desc ? 'desc' : 'asc' } : null);
    },
    onExpandedChange: (updater) => {
      const next = typeof updater === 'function' ? updater(expanded) : updater;
      if (expandable?.mode === 'panel' && typeof next === 'object') {
        const added = Object.keys(next).filter((k) => next[k] && !(expanded as Record<string, boolean>)[k]);
        setExpanded(added.length ? { [added[added.length - 1]]: true } : {});
      } else {
        setExpanded(next);
      }
    },
  });

  const colSpan = columns.length;
  const tableMin = columns.reduce((sum, c) => sum + (c.width.endsWith('px') ? parseFloat(c.width) : 120), 0);
  const bodyRows = table.getRowModel().rows;
  const panelRow = expandable?.mode === 'panel' ? bodyRows.find((r) => r.getIsExpanded()) : undefined;

  const panelId = panelRow?.id;
  useEffect(() => {
    if (!panelId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (!(event.target instanceof Node) || !panelRef.current?.contains(event.target)) return;
      event.preventDefault();
      setExpanded({});
      requestAnimationFrame(() => document.getElementById(`${panelId}-toggle`)?.focus());
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [panelId]);

  return (
    <div className={cx(styles.layout, className)}>
      <div className={styles.scroll}>
        <table className={styles.table} style={{ '--table-min': `${tableMin}px` }}>
          <caption>
            <VisuallyHidden>{caption}</VisuallyHidden>
          </caption>
          <colgroup>
            {columns.map((c) => (
              <col key={c.id} className={styles.col} style={{ '--col-w': c.width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.columnId === c.id ? sort : null;
                return (
                  <th
                    key={c.id}
                    scope="col"
                    data-align={c.align}
                    aria-sort={active ? (active.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={styles.th}
                  >
                    {c.sortable ? (
                      <button
                        type="button"
                        className={styles.sortButton}
                        onClick={() => table.getColumn(c.id)?.toggleSorting(active ? active.direction === 'asc' : false)}
                      >
                        {c.header}
                        {active && (active.direction === 'asc' ? <ArrowUp className={styles.icon} /> : <ArrowDown className={styles.icon} />)}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {error ? (
              <tr>
                <td colSpan={colSpan}>{error}</td>
              </tr>
            ) : loading ? (
              [0, 1, 2].map((i) => (
                <tr key={i} className={styles.row}>
                  {columns.map((c) => (
                    <td key={c.id} className={styles.td}>
                      <Skeleton width="space-11" height="space-4" />
                    </td>
                  ))}
                </tr>
              ))
            ) : bodyRows.length === 0 ? (
              <tr>
                <td colSpan={colSpan}>{empty}</td>
              </tr>
            ) : (
              bodyRows.map((row) => {
                const isOpen = row.getIsExpanded();
                const detailId = `${row.id}-detail`;
                return (
                  <Fragment key={row.id}>
                    <tr className={styles.row} data-expanded={isOpen ? '' : undefined}>
                      {row.getAllCells().map((cell, index) => (
                        <td key={cell.id} data-align={columns[index].align} className={styles.td}>
                          <div className={styles.cellInner}>
                            {index === 0 && expandable && (
                              <button
                                type="button"
                                className={styles.toggle}
                                aria-expanded={isOpen}
                                id={`${row.id}-toggle`}
                                aria-controls={detailId}
                                aria-label={expandable.label(row.original)}
                                onClick={() => row.toggleExpanded()}
                              >
                                <ChevronRight className={styles.chevron} />
                              </button>
                            )}
                            <table.FlexRender cell={cell} />
                          </div>
                        </td>
                      ))}
                    </tr>
                    {expandable?.mode === 'inline' && (
                      <tr id={detailId} hidden={!isOpen} className={styles.detailRow}>
                        {isOpen && (
                          <td colSpan={colSpan} className={styles.detail}>
                            {expandable.renderDetail(row.original)}
                          </td>
                        )}
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {expandable?.mode === 'panel' && panelRow && (
        <aside
          ref={panelRef}
          id={`${panelRow.id}-detail`}
          aria-label={(expandable.panelLabel ?? expandable.label)(panelRow.original)}
          className={styles.panel}
        >
          {expandable.renderDetail(panelRow.original)}
        </aside>
      )}
    </div>
  );
}
