import React, { useEffect, useState } from 'react';
import { packError } from '../../api/themePacks';
import { fillPage } from './PackInfo';
import type { PackStore } from './packUi';
import { ensureInfoPages, saveInfoPage, starterPage, type InfoPage, type useInfoPages } from './storePages';

/** What the editor controls on a live store. */
export type LiveEdit = {
  info: ReturnType<typeof useInfoPages>; store: PackStore; show: (r: string) => void;
  mobile: boolean; setMobile: (m: boolean) => void; first?: string; product: (id: string) => void;
};

function PageForm({ page, storeId, live, ar }: { page: InfoPage; storeId: string; live: LiveEdit; ar: boolean }) {
  const l = (en: string, a: string) => (ar ? a : en);
  const [lang, setLang] = useState<'en' | 'ar'>(ar ? 'ar' : 'en');
  const [d, setD] = useState(page);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<[boolean, string] | null>(null);
  const base = starterPage(page.slug);
  const set = (k: 'title' | 'body', v: string) => setD({ ...d, [k]: { ...d[k], [lang]: v } });
  const save = async () => {
    setBusy(true);
    setNote(null);
    try {
      const next = { ...d, saved: true };
      await saveInfoPage(storeId, next);
      live.info.put(next);
      setNote([true, l('Page saved.', 'تم حفظ الصفحة.')]);
    } catch (e) { setNote([false, packError(e, ar)]); } finally { setBusy(false); }
  };
  return (
    <div className="tpe-fields">
      <div className="tpe-confirm">
        {(['ar', 'en'] as const).map((x) => <button key={x} type="button" aria-pressed={lang === x} className={lang === x ? 'tpe-add' : ''} onClick={() => setLang(x)}>{x === 'ar' ? l('Arabic', 'العربية') : l('English', 'الإنجليزية')}</button>)}
      </div>
      <label className="tpe-row"><span>{l('Title', 'العنوان')}</span><input dir={lang === 'ar' ? 'rtl' : 'ltr'} maxLength={120} value={d.title[lang]} onChange={(e) => set('title', e.target.value)} /></label>
      <label className="tpe-row"><span>{l('Content', 'المحتوى')}</span>
        <textarea dir={lang === 'ar' ? 'rtl' : 'ltr'} rows={14} value={fillPage(d.body[lang], live.store, lang)} onChange={(e) => set('body', e.target.value)} />
      </label>
      <p className="tpe-hint">{l('Start a line with ### for a heading or - for a list item.', 'ابدأ السطر بـ ### للعنوان أو - لعنصر قائمة.')}</p>
      <label className="tpe-row tpe-bool"><span>{l('Show in store', 'إظهار في المتجر')}</span><input type="checkbox" checked={d.live} onChange={(e) => setD({ ...d, live: e.target.checked })} /></label>
      {note && <p role="status" className={note[0] ? 'tpe-ok' : 'tpe-bad'}>{note[1]}</p>}
      <button type="button" className="tpe-primary" disabled={busy || !(d.title.en || d.title.ar).trim()} aria-busy={busy} onClick={save}>{busy ? l('Saving…', 'جارٍ الحفظ…') : l('Save page', 'حفظ الصفحة')}</button>
      {base && <button type="button" onClick={() => setD({ ...d, title: base.title, body: base.body })}>{l('Use the standard text', 'استخدام النص الافتراضي')}</button>}
    </div>
  );
}

/** Store content pages, shared with Dashboard → Pages. */
export default function PackPagesPanel({ storeId, live, ar }: { storeId: string; live: LiveEdit; ar: boolean }) {
  const [open, setOpen] = useState('');
  const { pages, setPages } = live.info;
  useEffect(() => { ensureInfoPages(storeId).then(setPages, () => undefined); }, [storeId]);
  return (
    <>
      <p className="tpe-hint">{ar ? 'هذه الصفحات نفسها في لوحة التحكم. راجع السياسات وعدّلها بما يناسب متجرك.' : 'These are the same pages as in your dashboard. Review the policies and adjust them to your store.'}</p>
      {pages.map((p) => (
        <details key={p.slug} className="tpe-sec" open={open === p.slug}>
          <summary style={{ opacity: p.live ? 1 : 0.55 }} onClick={(e) => { e.preventDefault(); setOpen(open === p.slug ? '' : p.slug); if (open !== p.slug) live.show(`page:${p.slug}`); }}>
            {(ar ? p.title.ar || p.title.en : p.title.en || p.title.ar)}
          </summary>
          {open === p.slug && <PageForm page={p} storeId={storeId} live={live} ar={ar} />}
        </details>
      ))}
    </>
  );
}
