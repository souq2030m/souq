import React, { useEffect, useRef, useState } from 'react';
import { Copy, Eye, EyeOff, Monitor, Redo2, Smartphone, Sparkles, Undo2, X } from 'lucide-react';
import { packApi, packAsset, packError } from '../../api/themePacks';
import { compressImage, toBase64 } from './compressImage';
import { EditContext, Fields, LinkOptions, RowTools, move, newId, seed, shapeOf } from './PackFields';
import { packLabel } from './packLabels';
import PackPagesPanel, { type LiveEdit } from './PackPagesPanel';
import PackAiPanel, { type EditorAi } from './PackAiPanel';
import { showsPays } from './PackSections';
import { PALETTES, clearOwnColors, ownColors, paletteOf, setGlobalColors } from './packColors';
import { layoutOf, showInPack } from './packUi';
import { THEME_PACK_SCHEMA, validateThemePack, type ThemePack, type ThemePackSection } from './themePackSchema';
import './packEditor.css';

const ROOT = shapeOf(THEME_PACK_SCHEMA.root, null);
const STYLE = shapeOf(ROOT.style, null);
const SECTION = (ROOT.sections as any).of;
const pick = (keys: string[], on: boolean) => Object.fromEntries(Object.entries(STYLE).filter(([k]) => keys.includes(k.replace('?', '')) === on));
const CARD = ['productCard', 'cardButton', 'cardRatio'];
/** Design groups: [label, key in the pack, fields]. */
const GROUPS: [string, string, any][] = [
  ['colors', 'style', pick(['colors'], true)], ['fonts', 'style', pick(['fonts'], true)],
  ['style', 'style', pick(['colors', 'fonts', 'motion', ...CARD], false)], ['productCard', 'style', pick(CARD, true)],
  ['motion', 'style', pick(['motion'], true)],
  ...['brand', 'topBar', 'header', 'footer', 'pages'].map((k): [string, string, any] => [k, k, shapeOf(ROOT[k] || ROOT[`${k}?`], null)]),
];
const DEFAULTS: Record<string, any> = { brand: {}, pages: {}, topBar: { visible: true, text: { en: '', ar: '' } } };

/** Lets Master edit a pack template or an unsaved draft. */
export type EditorHost = {
  save: (p: ThemePack) => Promise<unknown>; upload: (f: Blob) => Promise<string>; reset: () => Promise<ThemePack>;
  asset?: (p: string) => string; draft?: boolean; ai?: EditorAi;
};

/** Fields a section type never shows, so the form only offers what works. */
const unused = (s: ThemePackSection) => ['visible',
  ...(s.type === 'hero' ? ['title', 'subtitle', 'headingAlign'] : []),
  ...(['banner', 'marquee'].includes(s.type) ? ['headingAlign'] : []),
  ...(s.type === 'offers' && ['strip', 'bento'].includes(s.layout!) ? ['columns'] : []),
  ...(s.type === 'offers' && s.layout === 'strip' ? ['mobileColumns'] : [])];
const FROM_STORE: Record<string, [string, string]> = {
  products: ['Product names, prices and photos come from the Products page.', 'أسماء المنتجات وأسعارها وصورها تأتي من صفحة المنتجات.'],
  categories: ['Category names and photos come from the Categories page.', 'أسماء الفئات وصورها تأتي من صفحة الفئات.'],
  reviews: ['Reviews come from real customers. The section stays hidden until there is one.', 'التقييمات تأتي من العملاء الحقيقيين، ويبقى القسم مخفياً حتى يصل أول تقييم.'],
  blog: ['Articles come from the Blog page.', 'المقالات تأتي من صفحة المدونة.'],
};
const scrollTo = (id: string) => document.getElementById(`tp-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export default function PackEditor({ storeId = '', pack, ar, onChange, onSaved, onClose, host, live, lang: shown, setLang, group: start = '', first }: {
  group?: string; first?: boolean; live?: LiveEdit; lang?: 'en' | 'ar'; setLang?: (v: 'en' | 'ar') => void;
  storeId?: string; pack: ThemePack; ar: boolean; onChange: (p: ThemePack) => void; onSaved: (p: ThemePack) => void; onClose: () => void; host?: EditorHost;
}) {
  const l = (en: string, a: string) => (ar ? a : en);
  const [tab, setTab] = useState<'sections' | 'design' | 'pages' | 'ai'>(start ? 'design' : 'sections');
  const [own, setOwn] = useState<'en' | 'ar'>(ar ? 'ar' : 'en');
  const lang = shown || own;
  const [follow, setFollow] = useState(true);
  const [target, setTarget] = useState('');
  const lastEdit = useRef(0);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [past, setPast] = useState<ThemePack[]>([]);
  const [next, setNext] = useState<ThemePack[]>([]);
  const [open, setOpen] = useState('');
  const [grp, setGrp] = useState(start || 'colors');
  const [scope, setScope] = useState('');
  const { errors, images } = validateThemePack(pack, !host?.draft);
  const image = images.find((i) => i !== pack.preview) || pack.preview;
  const api: EditorHost = host || {
    save: (p) => packApi.act(storeId, pack.id, 'settings', { pack: p }),
    upload: async (b) => (await packApi.act<{ url: string }>(storeId, pack.id, 'image', { data: await toBase64(b) })).url,
    reset: async () => (await packApi.act<{ pack: ThemePack }>(storeId, pack.id, 'reset')).pack,
  };
  const change = (p: ThemePack) => {
    // Quick edits such as typing or dragging a color undo as one step.
    if (Date.now() - lastEdit.current > 700) setPast((h) => [...h.slice(-30), pack]);
    lastEdit.current = Date.now();
    setNext([]);
    onChange(p);
  };

  // Clicking a section in the preview opens its settings.
  useEffect(() => {
    const onClick = (ev: MouseEvent) => {
      const el = ev.target as HTMLElement;
      // While editing, a click on a link or banner selects it instead of leaving the page.
      if (el.closest?.('.tp-toggle-btn, .tp-sub, .tp-burger, .tp-filter-btn, .tp-add, .tp-dock')) return;
      if (el.closest?.('.tp-section[id], .tp-footer') && el.closest('.tp-cover, .tp-btn, .tp-card-img, .tp-card-title, .tp-cat, .tp-review-top button, a.tp-b')) {
        ev.preventDefault();
        ev.stopPropagation();
      }
      const part = el.closest?.('.tp-header') ? 'header' : el.closest?.('.tp-footer') ? 'footer' : el.closest?.('.tp-topbar') ? 'topBar' : '';
      if (part) { setTab('design'); setGrp(part); return; }
      const id = el.closest?.('.tp-section')?.id.slice(3);
      if (!id) return;
      const page = pack.customPages?.find((p) => p.sections.some((s) => s.id === id));
      if (pack.sections.some((s) => s.id === id)) setScope('');
      else if (page) setScope(page.id);
      setTarget(id);
      setTab((t) => (t === 'ai' ? t : 'sections'));
      setOpen(id);
      setTimeout(() => document.getElementById(`tpe-${id}`)?.scrollIntoView({ block: 'start' }), 50);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [pack]);

  useEffect(() => { document.getElementById(`tpe-g-${grp}`)?.scrollIntoView({ block: 'nearest' }); }, [grp, tab]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setNote(null);
    try { await fn(); } catch (e) { setNote({ ok: false, text: packError(e, ar) }); } finally { setBusy(false); }
  };
  const report = async <T,>(job: Promise<T>) => {
    setNote(null);
    try { return await job; } catch (e) {
      setNote({ ok: false, text: e instanceof DOMException ? l('This file is not a supported image.', 'هذا الملف ليس صورة مدعومة.') : packError(e, ar) });
      throw e;
    }
  };
  const upload = (file: Blob) => report(compressImage(file).then(api.upload));
  const ai = host?.ai;
  const publish = () => run(async () => {
    await api.save(pack);
    onSaved(pack);
    setNote({ ok: true, text: host ? l('Design saved.', 'تم حفظ التصميم.') : l('Published to your store.', 'تم النشر في متجرك.') });
  });
  const reset = () => run(async () => {
    const next = await api.reset();
    setConfirmReset(false);
    change(next);
    onSaved(next);
    setNote({ ok: true, text: l('Original design restored.', 'تمت استعادة التصميم الأصلي.') });
  });
  const pages = pack.customPages || [];
  const page = pages.find((p) => p.id === scope);
  const list = page ? page.sections : pack.sections;
  const room = list.length < (page ? 8 : 30);
  const setPage = (next: typeof page) => change({ ...pack, customPages: pages.map((p) => (p.id === scope ? next! : p)) });
  const setSections = (sections: ThemePackSection[]) => (page ? setPage({ ...page, sections }) : change({ ...pack, sections }));
  const insert = (s: ThemePackSection, at = list.length) => {
    setSections([...list.slice(0, at), s, ...list.slice(at)]);
    setOpen(s.id);
    setTimeout(() => scrollTo(s.id), 100);
  };
  const addSection = (type: string) => {
    const s = { ...seed({ t: 'obj', f: SECTION.kinds[type] }, '', image), id: newId(type.replace('_', '-')) };
    if (type === 'categories') Object.assign(s, { flow: 'scroll', columns: 6 });
    if (type === 'reviews') s.layout = 'elevated';
    if (!['hero', 'marquee', 'custom'].includes(type)) s.title = { en: packLabel(type, false), ar: packLabel(type, true) };
    insert(s);
  };
  const addPage = () => {
    const id = newId('page');
    const title = { en: 'About us', ar: 'من نحن' };
    const body = { en: 'Write your story here.', ar: 'اكتب قصتك هنا.' };
    change({ ...pack, customPages: [...pages, { id, title, sections: [{ id: 'intro', type: 'custom', visible: true, root: { kind: 'column', align: 'center', children: [
      { kind: 'heading', text: title, size: 'lg' }, { kind: 'text', text: body, align: 'center' }] } }] }] });
    goScope(id);
  };
  const removePage = () => {
    const rest = pages.filter((p) => p.id !== scope);
    const { customPages: _, ...base } = pack;
    change(rest.length ? { ...base, customPages: rest } : base);
    goScope('');
  };
  const goScope = (id: string) => { setScope(id); showInPack(id ? `page:${id}` : 'home'); };
  const jump = (r: string) => {
    if (r === 'product' && live) live.product(live.first!); else showInPack(r);
    if (r === 'shop' || r === 'product') { setTab('design'); setGrp('pages'); }
  };
  const mega = pack.header.layout === 'mega';
  const nameOf = (s: ThemePackSection) => (s.title || s.slides?.[0]?.title || s.items?.[0]?.title || s.items?.[0]?.alt)?.[lang] || packLabel(s.type, ar);
  const edit = (s: ThemePackSection) => (ns: ThemePackSection) => {
    // Older round category rows ignore their column counts until a display mode is set.
    if (ns.type === 'categories' && !ns.flow && (ns.columns !== s.columns || ns.mobileColumns !== s.mobileColumns)) ns = { ...ns, flow: 'scroll' };
    setSections(list.map((o) => (o.id === s.id ? ns : o)));
  };
  const toPicture = (s: ThemePackSection) => run(async () => {
    const { payBanner } = await import('./payBanner');
    const pic = await payBanner(pack, s, (b) => upload(b));
    lastEdit.current = 0;
    edit(s)(pic);
  });
  const applyAi = (mode: string, out: any, id: string) => {
    lastEdit.current = 0;
    if (mode === 'design') {
      const moved = setGlobalColors(pack, out.style.colors, follow);
      const keep = (k: 'topBar' | 'header' | 'footer') => (out[k] && JSON.stringify(out[k].colors) === JSON.stringify(pack[k]?.colors) && moved[k]?.colors ? { ...out[k], colors: moved[k]!.colors } : out[k]);
      change({ ...out, sections: moved.sections, ...(moved.customPages && { customPages: moved.customPages }), header: keep('header'), footer: keep('footer'), ...(out.topBar && { topBar: keep('topBar') }) });
    } else if (mode === 'add') {
      const s = { ...out, id: newId(out.type.replace('_', '-')) };
      insert(s);
      setTarget(s.id);
    } else {
      setSections(list.map((o) => (o.id === id ? out : o)));
      scrollTo(id);
    }
    lastEdit.current = 0;
  };
  const auto: Record<string, any> = {
    style: { headingAlign: 'center', headingSize: 'md', cardButton: 'solid', bannerButton: mega ? 'outline' : 'solid', frame: 'full' },
    header: { searchBar: mega, showCategories: mega && !pack.header.menu?.some((m) => m.dropdown) },
    footer: { payments: mega }, topBar: { countdown: mega || Boolean(pack.topBar?.endsAt) },
  };
  const colors = (v: Record<string, string>) => change(setGlobalColors(pack, v, follow));
  const owned = ownColors(pack);
  const group = (k: string, path: string, shape: any) => {
    let value = (pack as any)[path] || DEFAULTS[path];
    if (path === 'pages') value = { shopFilters: true, shopColumns: 3, productDelivery: true, productPayments: true, productTogether: true, productReviews: true, productTrust: true, ...value, shopLayout: layoutOf(value.shopLayout, 'sidebar'), productLayout: layoutOf(value.productLayout, 'split') };
    const set = (v: any) => change({ ...pack, [path]: v });
    if (k === 'colors') return (
      <>
        <div className="tpe-palettes">
          {PALETTES.map(([en, a, set]) => (
            <button key={en} type="button" onClick={() => { lastEdit.current = 0; colors(paletteOf(set)); lastEdit.current = 0; }}>
              <span>{[0, 2, 3].map((i) => <i key={i} style={{ background: set.split(' ')[i] }} />)}</span>{l(en, a)}
            </button>
          ))}
        </div>
        <Fields shape={shapeOf(STYLE[k], null)} value={value[k]} onChange={colors} />
        {owned > 0 && (
          <div className="tpe-fields">
            <label className="tpe-row tpe-bool"><span>{l('Also update matching colors in sections', 'تحديث الألوان المطابقة في الأقسام أيضاً')}</span>
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /></label>
            <p className="tpe-hint">{l(`${owned} parts have their own colors.`, `عدد الأجزاء ذات الألوان الخاصة: ${owned}`)}</p>
            <button type="button" className="tpe-add" onClick={() => change(clearOwnColors(pack))}>{l('Use global colors everywhere', 'استخدام الألوان العامة في كل مكان')}</button>
          </div>
        )}
      </>
    );
    if (k === 'topBar') return (
      <>
        <p className="tpe-hint">{l('Set "Countdown ends" to choose when the timer stops. Left empty, it follows the nearest product discount end date.', 'حدد "نهاية العد التنازلي" لاختيار وقت توقف المؤقت. إذا تُرك فارغاً فسيتبع أقرب تاريخ انتهاء لخصم منتج.')}</p>
        <Fields shape={shape} value={value} onChange={set} auto={auto[k]} />
      </>
    );
    return k === 'fonts'
      ? <Fields shape={shapeOf(STYLE[k], null)} value={value[k]} onChange={(v) => set({ ...value, [k]: v })} />
      : <Fields shape={shape} value={value} onChange={set} auto={auto[k]} />;
  };

  return (
    <EditContext.Provider value={{ ar, lang, upload, asset: host?.asset || packAsset, image, images, colors: pack.style.colors, aiImage: ai && ((q) => report(ai.image(q))) }}>
      <aside className="tpe" dir={ar ? 'rtl' : 'ltr'} aria-label={l('Customize theme', 'تخصيص القالب')}>
        <header>
          <strong>{l('Customize theme', 'تخصيص القالب')}</strong>
          <span className="tpe-tools">
            {live && <button type="button" className="tpe-device" aria-label={l('Switch device preview', 'تبديل معاينة الجهاز')} title={l('Switch device preview', 'تبديل معاينة الجهاز')}
              onClick={() => live.setMobile(!live.mobile)}>{live.mobile ? <Monitor size={18} /> : <Smartphone size={18} />}</button>}
            <button type="button" disabled={!past.length} aria-label={l('Undo', 'تراجع')} title={l('Undo', 'تراجع')}
              onClick={() => { setNext([pack, ...next]); onChange(past[past.length - 1]); setPast(past.slice(0, -1)); }}><Undo2 size={18} /></button>
            <button type="button" disabled={!next.length} aria-label={l('Redo', 'إعادة')} title={l('Redo', 'إعادة')}
              onClick={() => { setPast([...past, pack]); onChange(next[0]); setNext(next.slice(1)); }}><Redo2 size={18} /></button>
            <button type="button" aria-label={l('Close', 'إغلاق')} onClick={onClose}><X size={18} /></button>
          </span>
        </header>
        {(live || host) && (
          <div className="tpe-jump">
            {[['home', l('Home', 'الرئيسية')], ['shop', l('Shop', 'المتجر')], ...(live?.first || first ? [['product', l('Product', 'المنتج')]] : []), ['cart', l('Cart', 'السلة')], ['checkout', l('Checkout', 'الدفع')], ['profile', l('Account', 'الحساب')]].map(([r, label]) => (
              <button key={r} type="button" onClick={() => jump(r)}>{label}</button>
            ))}
          </div>
        )}
        <nav>
          {([['sections', l('Sections', 'الأقسام')], ['design', l('Design', 'التصميم')], ...(live ? [['pages', l('Pages', 'الصفحات')]] : []), ...(ai ? [['ai', l('AI', 'الذكاء الاصطناعي')]] : [])] as ['sections', string][]).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>
        <div className="tpe-jump" role="group" aria-label={l('Content language', 'لغة المحتوى')}>
          <span className="tpe-hint">{l('Editing text in', 'تحرير النص بلغة')}</span>
          {([['ar', l('Arabic', 'العربية')], ['en', l('English', 'الإنجليزية')]] as const).map(([v, label]) => (
            <button key={v} type="button" aria-pressed={lang === v} onClick={() => (setLang || setOwn)(v)}>{label}</button>
          ))}
        </div>
        <div className="tpe-body">
          {tab === 'ai' && ai ? <PackAiPanel ai={ai} pack={pack} sections={list} target={target} setTarget={setTarget} nameOf={nameOf} room={room} ar={ar} apply={applyAi} /> : tab === 'pages' && live ? <PackPagesPanel storeId={storeId} live={live} ar={ar} /> : tab === 'sections' ? (
            <>
              <div className="tpe-sec tpe-fields">
                <select value={page ? scope : ''} aria-label={l('Page', 'الصفحة')} onChange={(ev) => goScope(ev.target.value)}>
                  <option value="">{l('Home page', 'الصفحة الرئيسية')}</option>
                  {pages.map((p) => <option key={p.id} value={p.id}>{p.title[ar ? 'ar' : 'en']}</option>)}
                </select>
                {page && <Fields shape={shapeOf((ROOT['customPages?'] as any).of, page)} value={page} onChange={setPage} skip={['sections']} auto={{ inMenu: true }} />}
                {page && <p dir="ltr">/page/{page.id}</p>}
                <div className="tpe-confirm">
                  {pages.length < 5 && <button type="button" className="tpe-add" onClick={addPage}>+ {l('Add page', 'إضافة صفحة')}</button>}
                  {page && <button type="button" className="tpe-bad" onClick={removePage}>{l('Delete page', 'حذف الصفحة')}</button>}
                </div>
              </div>
              <p className="tpe-hint">{l('Click any section on the page to edit it.', 'انقر على أي قسم في الصفحة لتعديله.')}</p>
              {list.map((s, i) => {
                const update = edit(s);
                return (
                  <div key={s.id} id={`tpe-${s.id}`} className="tpe-sec">
                    <div className="tpe-sec-bar">
                      <button type="button" aria-label={s.visible ? l('Hide', 'إخفاء') : l('Show', 'إظهار')} onClick={() => update({ ...s, visible: !s.visible })}>
                        {s.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                      </button>
                      {room && <button type="button" aria-label={l('Duplicate', 'تكرار')} onClick={() => insert({ ...structuredClone(s), id: newId(s.id.slice(0, 24).replace(/-+$/, '')) }, i + 1)}><Copy size={15} /></button>}
                      <RowTools i={i} n={list.length} onMove={(d) => setSections(move(list, i, d))}
                        onRemove={list.length > 1 ? () => setSections(list.filter((_, j) => j !== i)) : undefined} />
                    </div>
                    <details open={open === s.id} style={{ opacity: s.visible ? 1 : 0.55 }}>
                      <summary onClick={(ev) => { ev.preventDefault(); setOpen(open === s.id ? '' : s.id); if (open !== s.id) scrollTo(s.id); }}>
                        <span className="tpe-name">{nameOf(s)}</span>
                      </summary>
                      {open === s.id && (
                        <>
                          {ai && <button type="button" className="tpe-add tpe-ai" onClick={() => { setTarget(s.id); setTab('ai'); }}><Sparkles size={14} />{l('Edit with AI', 'تعديل بالذكاء الاصطناعي')}</button>}
                          {showsPays(s) && <button type="button" className="tpe-primary tpe-ai" style={{ width: '100%' }} disabled={busy} onClick={() => toPicture(s)}>{l('Turn into an editable image', 'تحويل إلى صورة قابلة للتغيير')}</button>}
                          {FROM_STORE[s.type] && <p className="tpe-hint">{l(...FROM_STORE[s.type])}</p>}
                          <Fields shape={shapeOf(SECTION, s)} value={s} onChange={update} skip={unused(s)} auto={{ flow: 'scroll', payments: showsPays(s), animation: pack.style.motion?.reveal }} />
                        </>
                      )}
                    </details>
                  </div>
                );
              })}
              {room && (
                <select value="" aria-label={l('Add section', 'إضافة قسم')} onChange={(ev) => addSection(ev.target.value)}>
                  <option value="" disabled>+ {l('Add section', 'إضافة قسم')}</option>
                  {Object.keys(SECTION.kinds).map((k) => <option key={k} value={k}>{packLabel(k, ar)}</option>)}
                </select>
              )}
              {room && ai && <button type="button" className="tpe-add tpe-ai" onClick={() => { setTarget('+add'); setTab('ai'); }}><Sparkles size={14} />{l('Add section with AI', 'إضافة قسم بالذكاء الاصطناعي')}</button>}
            </>
          ) : GROUPS.map(([k, path, shape]) => (
            <details key={k} className="tpe-sec" open={k === grp} id={`tpe-g-${k}`}>
              <summary onClick={(ev) => { ev.preventDefault(); setGrp(grp === k ? '' : k); }}>{k === 'colors' ? l('Global colors', 'الألوان العامة') : packLabel(k, ar)}</summary>
              {k === grp && group(k, path, shape)}
            </details>
          ))}
        </div>
        <LinkOptions extra={[...pages.map((p) => `/page/${p.id}`), ...list.map((s) => `#${s.id}`)]} />
        <footer>
          {errors.length > 0 && <p className="tpe-bad">{l(`Check this field: ${errors[0]}`, 'تحقق من الحقول، أحد الروابط أو القيم غير صالح.')}</p>}
          {note && <p role="status" className={note.ok ? 'tpe-ok' : 'tpe-bad'}>{note.text}</p>}
          <button type="button" className="tpe-primary" disabled={busy || errors.length > 0} aria-busy={busy} onClick={publish}>
            {busy ? l('Saving…', 'جارٍ الحفظ…') : host ? l('Save design', 'حفظ التصميم') : l('Publish', 'نشر')}
          </button>
          {confirmReset ? (
            <div className="tpe-confirm">
              <span>{l('Discard all your changes?', 'حذف جميع تعديلاتك؟')}</span>
              <button type="button" className="tpe-bad" disabled={busy} onClick={reset}>{l('Yes, reset', 'نعم، استعادة')}</button>
              <button type="button" onClick={() => setConfirmReset(false)}>{l('Cancel', 'إلغاء')}</button>
            </div>
          ) : <button type="button" onClick={() => setConfirmReset(true)}>{host ? l('Discard unsaved changes', 'تجاهل التعديلات غير المحفوظة') : l('Restore original design', 'استعادة التصميم الأصلي')}</button>}
        </footer>
      </aside>
    </EditContext.Provider>
  );
}
