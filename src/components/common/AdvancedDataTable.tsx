import React, { useEffect, useMemo, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { SkeletonTableRow } from './skeleton/SkeletonTableRow';
import { TableColumnsCustomize, isTableColumnVisible } from './TableColumnsCustomize';

export type AdvancedTableColumn<T> = {
  key: string;
  header: string;
  sortable?: boolean;
  className?: string;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => React.ReactNode;
};

export type AdvancedDataTableProps<T> = {
  rows: T[];
  columns: AdvancedTableColumn<T>[];
  rowKey: (row: T) => string;
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  sortKey: string | null;
  sortDir: 'asc' | 'desc';
  onSort: (key: string) => void;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  total: number;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  toolbarRight?: React.ReactNode;
  pageSizeOptions?: number[];
  dense?: boolean;
  /** Show Customize Columns when table may scroll horizontally (default true). */
  customizeColumns?: boolean;
  columnsStorageKey?: string;
};

const alignClass = {
  left: 'text-start',
  right: 'text-end',
  center: 'text-center',
} as const;

/** Shared advanced data table — Holst global color + font tokens. */
export function AdvancedDataTable<T>({
  rows,
  columns,
  rowKey,
  search,
  onSearchChange,
  searchPlaceholder,
  filters,
  sortKey,
  sortDir,
  onSort,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  total,
  loading = false,
  error = null,
  emptyMessage,
  toolbarRight,
  pageSizeOptions = [10, 25, 50, 100],
  dense = false,
  customizeColumns = true,
  columnsStorageKey,
}: AdvancedDataTableProps<T>) {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const placeholder = searchPlaceholder ?? (isAr ? 'بحث…' : 'Search…');
  const emptyText = emptyMessage ?? (isAr ? 'لا توجد سجلات.' : 'No records found.');

  const defaultVisible = useMemo(() => {
    const next: Record<string, boolean> = {};
    columns.forEach((c) => {
      next[c.key] = true;
    });
    return next;
  }, [columns]);

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    if (!columnsStorageKey) return defaultVisible;
    try {
      const raw = localStorage.getItem(`unityteck_table_cols:${columnsStorageKey}`);
      if (!raw) return defaultVisible;
      const parsed = JSON.parse(raw) as Record<string, boolean>;
      return { ...defaultVisible, ...parsed };
    } catch {
      return defaultVisible;
    }
  });

  useEffect(() => {
    setVisibleColumns((prev) => {
      const next = { ...defaultVisible };
      Object.keys(prev).forEach((k) => {
        if (k in next) next[k] = prev[k] !== false;
      });
      return next;
    });
  }, [defaultVisible]);

  useEffect(() => {
    if (!columnsStorageKey) return;
    try {
      localStorage.setItem(`unityteck_table_cols:${columnsStorageKey}`, JSON.stringify(visibleColumns));
    } catch {
      /* ignore */
    }
  }, [columnsStorageKey, visibleColumns]);

  const activeColumns = useMemo(
    () => columns.filter((c) => isTableColumnVisible(visibleColumns, c.key)),
    [columns, visibleColumns],
  );

  const lastPage = Math.max(1, Math.ceil(total / pageSize) || 1);
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const cellPad = dense ? 'py-2 px-2.5' : 'py-2.5 px-3';

  const SortIcon = ({ colKey }: { colKey: string }) => {
    if (sortKey !== colKey) {
      return <ArrowUpDown className="w-3 h-3 opacity-40" style={{ color: 'var(--muted)' }} />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3" style={{ color: 'var(--accent)' }} />
    ) : (
      <ArrowDown className="w-3 h-3" style={{ color: 'var(--accent)' }} />
    );
  };

  const shellStyle: React.CSSProperties = {
    background: 'var(--surface)',
    borderColor: 'var(--border)',
    color: 'var(--text)',
    fontFamily: 'var(--font-ui)',
    borderRadius: 'var(--radius-ctrl, 1rem)',
  };

  const inputStyle: React.CSSProperties = {
    background: 'var(--bg)',
    borderColor: 'var(--border)',
    color: 'var(--text)',
    fontFamily: 'var(--font-ui)',
    borderRadius: 'var(--radius-ctrl, 0.75rem)',
  };

  return (
    <div className="border shadow-2xs overflow-hidden" style={shellStyle}>
      <div
        className={`border-b flex flex-col gap-2 ${dense ? 'p-2.5' : 'p-3'}`}
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[180px] max-w-md">
            <Search
              className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--muted)' }}
              aria-hidden
            />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={placeholder}
              aria-label={placeholder}
              className="w-full ps-8 pe-3 py-2 text-xs border focus:outline-none"
              style={inputStyle}
            />
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {toolbarRight}
            {customizeColumns && columns.length > 1 ? (
              <TableColumnsCustomize
                columns={columns.map((c) => ({ id: c.key, label: c.header }))}
                visible={visibleColumns}
                onChange={setVisibleColumns}
                onReset={() => setVisibleColumns(defaultVisible)}
              />
            ) : null}
            <label
              className="flex items-center gap-1.5 text-[11px] font-semibold"
              style={{ color: 'var(--muted)' }}
            >
              <span>{isAr ? 'الصفوف' : 'Rows'}</span>
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                aria-label={isAr ? 'عدد الصفوف في الصفحة' : 'Rows per page'}
                className="px-2 py-1.5 text-xs border focus:outline-none"
                style={inputStyle}
              >
                {pageSizeOptions.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {filters ? <div className="min-w-0 overflow-x-auto">{filters}</div> : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs" style={{ fontFamily: 'var(--font-ui)' }}>
          <thead>
            <tr
              className="border-b font-semibold text-[11px]"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--muted)',
                background: 'color-mix(in srgb, var(--bg) 70%, var(--surface))',
              }}
            >
              {activeColumns.map((col) => {
                const align = alignClass[col.align ?? 'left'];
                if (!col.sortable) {
                  return (
                    <th key={col.key} className={`${cellPad} ${align} ${col.className ?? ''}`}>
                      {col.header}
                    </th>
                  );
                }
                return (
                  <th key={col.key} className={`${cellPad} ${align} ${col.className ?? ''}`}>
                    <button
                      type="button"
                      onClick={() => onSort(col.key)}
                      title={isAr ? `ترتيب حسب ${col.header}` : `Sort by ${col.header}`}
                      className={`inline-flex items-center gap-1 transition-colors ${
                        col.align === 'right' ? 'ms-auto' : col.align === 'center' ? 'mx-auto' : ''
                      }`}
                      style={{ color: 'inherit' }}
                    >
                      <span>{col.header}</span>
                      <SortIcon colKey={col.key} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: Math.min(Math.max(rows.length, 5), pageSize || 10) }).map((_, rIdx) => (
                <SkeletonTableRow
                  key={`skeleton-row-${rIdx}`}
                  columns={activeColumns.length || 1}
                  alignments={activeColumns.map((c) => c.align ?? 'left')}
                  className={dense ? 'py-2' : ''}
                />
              ))
            ) : error ? (
              <tr>
                <td
                  colSpan={Math.max(activeColumns.length, 1)}
                  className="py-10 text-center font-semibold"
                  style={{ color: 'var(--tone-danger, #e11d48)' }}
                >
                  {error}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(activeColumns.length, 1)}
                  className="py-10 text-center"
                  style={{ color: 'var(--muted)' }}
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  className="transition-colors"
                  style={{ borderTop: '1px solid var(--border)' }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background =
                      'color-mix(in srgb, var(--accent) 6%, var(--surface))';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  {activeColumns.map((col) => (
                    <td
                      key={col.key}
                      className={`${cellPad} ${alignClass[col.align ?? 'left']} ${col.className ?? ''}`}
                      style={{ color: 'var(--text)' }}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div
        className="px-4 py-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
        style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
      >
        <span className="tabular-nums">
          {total === 0
            ? isAr
              ? '0 نتيجة'
              : '0 results'
            : isAr
              ? `عرض ${from}–${to} من ${total}`
              : `Showing ${from}–${to} of ${total}`}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label={isAr ? 'الصفحة السابقة' : 'Previous page'}
            className="inline-flex items-center gap-1 px-2.5 py-1 border disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            style={inputStyle}
          >
            <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
            {isAr ? 'السابق' : 'Prev'}
          </button>
          <span className="px-2 tabular-nums font-bold" style={{ color: 'var(--text)' }}>
            {page} / {lastPage}
          </span>
          <button
            type="button"
            disabled={page >= lastPage}
            onClick={() => onPageChange(page + 1)}
            aria-label={isAr ? 'الصفحة التالية' : 'Next page'}
            className="inline-flex items-center gap-1 px-2.5 py-1 border disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            style={inputStyle}
          >
            {isAr ? 'التالي' : 'Next'}
            <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
        </div>
      </div>
    </div>
  );
}
