'use client';
import { usePreferences } from '@/context/PreferencesContext';
import type { PageMeta } from '@/lib/types';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  sortKey?: string;
  hideOnMobile?: boolean;
}

interface Props<T> {
  rows: T[] | null;
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  sort?: { sortBy: string; sortOrder: 'ASC' | 'DESC' };
  onSort?: (key: string) => void;
  selectable?: (row: T) => boolean;
  selected?: Set<number>;
  onSelect?: (ids: Set<number>) => void;
  onRowClick?: (row: T) => void;
}

export function DataTable<T>({ rows, columns, rowKey, loading, sort, onSort, selectable, selected, onSelect, onRowClick }: Props<T>) {
  const { t } = usePreferences();
  const selectableRows = (rows ?? []).filter((r) => selectable?.(r));
  const allChecked = selectableRows.length > 0 && selectableRows.every((r) => selected?.has(rowKey(r) as number));

  const toggle = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    onSelect?.(next);
  };
  const toggleAll = () => onSelect?.(allChecked ? new Set() : new Set(selectableRows.map((r) => rowKey(r) as number)));

  return (
    <div className={`table-wrap ${loading ? 'is-loading' : ''}`}>
      <table className="data-table">
        <thead>
          <tr>
            {onSelect && <th className="col-check"><input type="checkbox" checked={allChecked} onChange={toggleAll} aria-label="select all" /></th>}
            {columns.map((c) => (
              <th key={c.key} className={c.hideOnMobile ? 'hide-mobile' : ''}>
                {c.sortKey && onSort ? (
                  <button className="th-sort" onClick={() => onSort(c.sortKey!)}>
                    {c.header}
                    <span className="sort-icon">{sort?.sortBy === c.sortKey ? (sort.sortOrder === 'ASC' ? '▲' : '▼') : '↕'}</span>
                  </button>
                ) : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows?.map((row) => {
            const id = rowKey(row);
            return (
              <tr key={id} className={onRowClick ? 'clickable' : ''} onClick={() => onRowClick?.(row)}>
                {onSelect && (
                  <td className="col-check" onClick={(e) => e.stopPropagation()}>
                    {selectable?.(row) && <input type="checkbox" checked={selected?.has(id as number) ?? false} onChange={() => toggle(id as number)} aria-label={`select ${id}`} />}
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.key} data-label={c.header} className={c.hideOnMobile ? 'hide-mobile' : ''}>{c.render(row)}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!loading && rows?.length === 0 && <div className="state">{t('noData')}</div>}
      {loading && !rows && <div className="state"><span className="spinner" /> {t('loading')}</div>}
    </div>
  );
}

export function Pagination({ meta, onPage }: { meta?: PageMeta; onPage: (p: number) => void }) {
  const { t } = usePreferences();
  if (!meta) return null;
  return (
    <div className="pagination">
      <span className="muted">{meta.total} {t('results')} · {t('page')} {meta.page} {t('of')} {meta.totalPages}</span>
      <div className="pagination-btns">
        <button className="btn btn-ghost btn-sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>{t('previous')}</button>
        <button className="btn btn-ghost btn-sm" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>{t('next')}</button>
      </div>
    </div>
  );
}

export function Toolbar({ children }: { children: React.ReactNode }) {
  return <div className="toolbar">{children}</div>;
}
