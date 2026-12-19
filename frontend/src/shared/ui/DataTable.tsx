import { Fragment, useMemo, useRef, useState, type ReactNode } from 'react';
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

const SKELETON_ROWS = 6;

const features = tableFeatures({ rowSortingFeature, rowExpandingFeature });

export interface DataTableColumn<T extends object> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  align: 'start' | 'end';
  width: string;
  sortable?: boolean;
  hideHeader?: boolean;
}

export interface DataTableSort {
  columnId: string;
  direction: 'asc' | 'desc';
}

export interface DataTableExpandable<T extends object> {
  renderDetail: (row: T) => ReactNode;
  label: (row: T) => string;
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
  density?: 'default' | 'tall';
  empty: ReactNode;
  loading: boolean;
  error?: ReactNode;
  className?: string;
}

function DetailReveal({ children }: { children: ReactNode }) {
  return (
    <div className={styles.reveal}>
      <div className={styles.revealInner}>
        <div className={styles.revealPad}>{children}</div>
      </div>
    </div>
  );
}

export function DataTable<T extends object>({
  caption,
  columns,
  rows,
  getRowId,
  expandable,
  sort,
  onSortChange,
  density = 'default',
  empty,
  loading,
  error,
  className,
}: DataTableProps<T>) {
  const [expanded, setExpanded] = useState<ExpandedState>({});

  const sorting: SortingState = useMemo(
    () => (sort ? [{ id: sort.columnId, desc: sort.direction === 'desc' }] : []),
    [sort],
  );

  const latest = useRef(columns);
  latest.current = columns;
  const columnKey = columns.map((c) => `${c.id}:${c.sortable ? 1 : 0}`).join('|');

  const defs = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columnKey.split('|').map((entry, index) => {
        const [id, sortable] = entry.split(':');
        return {
          id,
          header: latest.current[index].header,
          enableSorting: sortable === '1',
          cell: ({ row }: { row: { original: T } }) => latest.current[index].cell(row.original),
        };
      }) as ColumnDef<typeof features, T>[],
    [columnKey],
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
  const bodyRows = table.getRowModel().rows;
  const panelRow = expandable?.mode === 'panel' ? bodyRows.find((r) => r.getIsExpanded()) : undefined;

  return (
    <div className={cx(styles.layout, className)}>
      <div className={styles.scroll}>
        <table className={styles.table} data-density={density}>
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
                    ) : c.hideHeader ? (
                      <VisuallyHidden>{c.header}</VisuallyHidden>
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
              Array.from({ length: SKELETON_ROWS }, (_, i) => (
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
                            <DetailReveal>{expandable.renderDetail(row.original)}</DetailReveal>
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
        <aside id={`${panelRow.id}-detail`} aria-label={expandable.label(panelRow.original)} className={styles.panel}>
          {expandable.renderDetail(panelRow.original)}
        </aside>
      )}
    </div>
  );
}
