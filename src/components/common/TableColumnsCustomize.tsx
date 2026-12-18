import React, { useMemo, useRef, useState } from 'react';
import { Search, Sliders, X } from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { FloatingPopover } from './FloatingPopover';

export type TableColumnDef = {
  id: string;
  label: string;
  /** When false, column stays always on (e.g. actions). Default true. */
  hideable?: boolean;
};

type TableColumnsCustomizeProps = {
  columns: TableColumnDef[];
  visible: Record<string, boolean>;
  onChange: (next: Record<string, boolean>) => void;
  onReset?: () => void;
  storageKey?: string;
  className?: string;
};

/** Shared Customize Columns control — Orders/Products pattern, Holst tokens. */
export function TableColumnsCustomize({
  columns,
  visible,
  onChange,
  onReset,
  className = '',
}: TableColumnsCustomizeProps) {
  const { locale, t, dir } = usePrefs();
  const isAr = locale === 'ar';
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return columns;
    return columns.filter((c) => c.label.toLowerCase().includes(q));
  }, [columns, search]);

  const isVisible = (id: string) => visible[id] !== false;

  return (
    <>
      <button
        type="button"
        ref={btnRef}
        onClick={() => setOpen((v) => !v)}
        className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors whitespace-nowrap ${
          open
            ? 'border-teal-500 text-teal-700 bg-teal-50/70 dark:bg-teal-950/40 dark:text-teal-300'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
        } ${className}`}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Sliders className="w-3.5 h-3.5 text-teal-600 shrink-0" />
        <span>{t('customizeColumns')}</span>
      </button>

      <FloatingPopover
        open={open}
        anchorRef={btnRef}
        onClose={() => setOpen(false)}
        width={280}
        align="end"
        estimatedHeight={420}
        preferBelow={false}
        className="rounded-2xl border shadow-xl p-3 space-y-2.5"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          direction: dir === 'rtl' ? 'rtl' : 'ltr',
        }}
      >
        <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="font-bold text-xs" style={{ color: 'var(--text)' }}>
            {t('customizeColumns')}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="cursor-pointer"
            style={{ color: 'var(--muted)' }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            placeholder={isAr ? 'بحث في الأعمدة...' : 'Search columns...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-8 pe-2.5 py-1.5 text-xs rounded-lg border focus:outline-none"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
        </div>

        <div className="max-h-80 overflow-y-auto space-y-1 pe-1">
          {filtered.map((col) => {
            const canHide = col.hideable !== false;
            return (
              <label
                key={col.id}
                className={`flex items-center justify-between gap-2 p-1.5 rounded-lg text-xs ${
                  canHide ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                }`}
                style={{ color: 'var(--text)' }}
              >
                <span className="font-medium min-w-0 truncate">{col.label}</span>
                <input
                  type="checkbox"
                  checked={isVisible(col.id)}
                  disabled={!canHide}
                  onChange={(e) => {
                    if (!canHide) return;
                    onChange({ ...visible, [col.id]: e.target.checked });
                  }}
                  className="rounded cursor-pointer shrink-0"
                />
              </label>
            );
          })}
        </div>

        {onReset ? (
          <div className="pt-2 border-t flex justify-end" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={onReset}
              className="text-xs font-bold cursor-pointer px-2 py-1 rounded-lg"
              style={{ color: 'var(--accent)' }}
            >
              {isAr ? 'إعادة الكل' : 'Reset all'}
            </button>
          </div>
        ) : null}
      </FloatingPopover>
    </>
  );
}

export function isTableColumnVisible(visible: Record<string, boolean>, id: string): boolean {
  return visible[id] !== false;
}
