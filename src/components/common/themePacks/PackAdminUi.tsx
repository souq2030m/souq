import React, { useCallback, useEffect, useState } from 'react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { packAsset, packError, type PackRow } from '../../../api/themePacks';

export const box: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' };
export const soft: React.CSSProperties = { background: 'color-mix(in srgb, var(--accent) 10%, transparent)', color: 'var(--accent)' };
export const muted: React.CSSProperties = { color: 'var(--muted)' };
export const btn = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold cursor-pointer transition hover:brightness-95 disabled:opacity-50 disabled:cursor-default';
export const primary = `${btn} unity-btn-primary`;
export const field = 'rounded-xl px-3.5 py-2.5 text-sm min-w-0 outline-none focus:ring-2 focus:ring-[var(--accent)]';

export function usePackText() {
  const { locale } = usePrefs();
  const ar = locale === 'ar';
  return {
    ar, locale,
    l: (en: string, a: string) => (ar ? a : en),
    price: (n: number) => (n ? `${n} ${ar ? 'ر.س' : 'SAR'}` : ar ? 'مجاني' : 'Free'),
  };
}

export function usePackList(load: () => Promise<PackRow[] | null>) {
  const [rows, setRows] = useState<PackRow[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const reload = useCallback(() => {
    setError(null);
    return load().then((r) => setRows(Array.isArray(r) ? r : []), setError);
  }, [load]);
  useEffect(() => { void reload(); }, [reload]);
  return { rows, error, reload };
}

export function PackStatus({ error, reload }: { error: unknown; reload: () => void }) {
  const { ar, l } = usePackText();
  if (!error) return <p className="py-6 text-center text-sm" style={muted}>{l('Loading themes…', 'جارٍ تحميل القوالب…')}</p>;
  return (
    <div className="flex flex-wrap items-center gap-3 py-4 text-sm">
      <span className="text-rose-600">{packError(error, ar)}</span>
      <button type="button" className={btn} style={box} onClick={reload}>{l('Retry', 'إعادة المحاولة')}</button>
    </div>
  );
}

export function ThemeCard({ image, title, text, tag, badges, onPreview, children }: {
  image: string; title: string; text: string; tag: string; badges: string[]; onPreview?: () => void; children: React.ReactNode;
}) {
  const { l } = usePackText();
  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg" style={box}>
      <button type="button" onClick={onPreview} aria-label={`${l('Preview', 'معاينة')}: ${title}`}
        className="relative block aspect-[16/10] w-full cursor-pointer overflow-hidden" style={{ background: soft.background }}>
        <img src={image} alt="" loading="lazy" width={800} height={500}
          className={`h-full w-full transition duration-500 group-hover:scale-105 object-cover object-top`} />
        <span className="absolute end-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow" style={box}>{tag}</span>
        <span className="absolute inset-0 grid place-items-center bg-black/35 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          <span className="rounded-full bg-white px-4 py-2 text-xs font-bold" style={{ color: '#111' }}>{l('Preview', 'معاينة')}</span>
        </span>
      </button>
      <div className="flex flex-1 flex-col gap-2.5 p-4 sm:p-5">
        <h3 className="text-base font-bold">{title}</h3>
        <p className="line-clamp-2 text-xs leading-relaxed" style={muted}>{text}</p>
        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => <span key={b} className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={soft}>{b}</span>)}
        </div>
        <div className="mt-auto flex flex-wrap gap-2 pt-2">{children}</div>
      </div>
    </article>
  );
}

export function PackCard({ row, badges, onPreview, children }: { row: PackRow; badges: string[]; onPreview?: () => void; children: React.ReactNode }) {
  const { ar, price } = usePackText();
  return (
    <ThemeCard image={packAsset(row.preview)} title={ar ? row.name_ar || row.name : row.name} text={ar ? row.description_ar || row.description : row.description}
      tag={price(row.price_sar)} badges={badges} onPreview={onPreview}>{children}</ThemeCard>
  );
}

export const gridClass = 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3';
