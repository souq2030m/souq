import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { getStoreDisplayName } from '../../../utils/storeLocalization';
import { packApi, packAsset } from '../../../api/themePacks';
import PackShell from '../../../themes/themePack/PackShell';
import { toBase64 } from '../../../themes/themePack/compressImage';
import type { EditorHost } from '../../../themes/themePack/PackEditor';
import { toPackProduct, type Lang, type PackActions, type PackStore } from '../../../themes/themePack/packUi';
import type { ThemePack } from '../../../themes/themePack/themePackSchema';
import { fetchStoreCategoryMedia } from '../../../themes/shared/hydrateThemeCategoryMedia';
import { productsForCategoryPage } from '../../../themes/souqSelia/utils/featuredCategoryRail';
import { bindSeliaCatalogToCategories, mapSouqCatalogRowToSeliaProduct } from '../../../themes/souqSelia/mapApiProduct';
import { getLaravelApiBase } from '../../../themes/souqSelia/services/apiClient';
import { box, btn, field, primary, usePackText } from '../../common/themePacks/PackAdminUi';
import { STARTER_PAGES } from '../../../themes/themePack/storePages';
import { previewSamples } from './previewSamples';

const PackEditor = lazy(() => import('../../../themes/themePack/PackEditor'));
const EMPTY: PackStore = { name: { en: '', ar: '' }, logo: '', phone: '', email: '', cartCount: 0, products: [], categories: [], reviews: [], posts: [] };
const noop = () => undefined;

/** Full-screen preview and editor of a pack. Without `draft` it edits the stored template. */
export default function PackPreview({ pack: initial, asset, onClose, edit = false, draft }: {
  pack: ThemePack; asset: (p: string) => string; onClose: () => void; edit?: boolean; draft?: Pick<EditorHost, 'save' | 'upload'>;
}) {
  const { stores } = useTenant();
  const { ar, locale, l } = usePackText();
  const [lang, setLang] = useState<Lang>(ar ? 'ar' : 'en');
  const [mobile, setMobile] = useState(false);
  const [storeId, setStoreId] = useState('');
  const [data, setData] = useState<PackStore>(EMPTY);
  const [inCategory, setInCategory] = useState<PackActions['inCategory']>();
  const [pack, setPack] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [editing, setEditing] = useState(edit);
  const [group, setGroup] = useState('');
  const [leaving, setLeaving] = useState(false);
  const samples = useMemo(() => previewSamples(initial, asset), [initial]);

  useEffect(() => {
    const s = stores.find((x) => x.id === storeId);
    if (!s) return;
    const ctl = new AbortController();
    const base = { ...EMPTY, name: { en: getStoreDisplayName(s, 'en'), ar: getStoreDisplayName(s, 'ar') }, logo: /^(https?:|\/)/.test(s.logo || '') ? packAsset(s.logo!) : '' };
    setData(base);
    Promise.all([
      fetch(`${getLaravelApiBase(storeId)}/storefront/catalog?store_id=${encodeURIComponent(storeId)}&page=1&per_page=100`, { signal: ctl.signal })
        .then((r) => r.json()).then((j) => (Array.isArray(j.data) ? j.data : [])).catch(() => []),
      fetchStoreCategoryMedia(storeId),
    ]).then(([rows, cats]) => {
      if (ctl.signal.aborted) return;
      const tree = cats.map((c) => ({ id: c.id, slug: c.slug || c.id, parentId: c.parentId, title: { en: c.nameEn, ar: c.nameAr } }));
      const list = bindSeliaCatalogToCategories(rows.map(mapSouqCatalogRowToSeliaProduct), tree);
      setInCategory(() => (id: string) => new Set(productsForCategoryPage(list, tree as any, id).map((x) => x.id)));
      setData({
        ...base,
        products: list.map(toPackProduct),
        subs: tree.filter((c) => c.parentId).map((c) => ({ id: c.id, parent: c.parentId!, title: c.title })),
        categories: cats.filter((c) => !c.parentId).map((c) => ({ id: c.id, title: { en: c.nameEn, ar: c.nameAr }, image: packAsset(c.imageUrl) })),
      });
    });
    return () => ctl.abort();
  }, [storeId, stores]);

  const host: EditorHost = {
    ...(draft || {
      save: (p: ThemePack) => packApi.admin.create(p, true),
      upload: async (b: Blob) => (await packApi.admin.image(pack.id, await toBase64(b))).url,
    }),
    reset: async () => saved, asset, draft: Boolean(draft),
    ai: { image: async (q) => (await import('./autoTheme')).packAi.image(q), edit: async (...a) => (await import('./autoTheme')).packAi.edit(...a) },
  };
  const toggleLang = () => setLang(lang === 'ar' ? 'en' : 'ar');
  return createPortal(
    <div className="fixed inset-0 z-[20000] flex flex-col bg-neutral-800" role="dialog" aria-modal="true" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center gap-2 p-2" style={box}>
        <select className={field} style={box} value={storeId} aria-label={l('Preview store', 'متجر المعاينة')} onChange={(e) => setStoreId(e.target.value)}>
          <option value="">{l('Sample store (preview only)', 'متجر تجريبي (للمعاينة فقط)')}</option>
          {stores.map((s) => <option key={s.id} value={s.id}>{getStoreDisplayName(s, locale)}</option>)}
        </select>
        <button type="button" className={btn} style={box} onClick={() => setMobile(!mobile)}>{mobile ? l('Desktop', 'حاسوب') : l('Mobile', 'جوال')}</button>
        <button type="button" className={btn} style={box} onClick={toggleLang}>{l('Switch language', 'تبديل اللغة')}</button>
        <button type="button" className={primary} aria-pressed={editing} onClick={() => setEditing(!editing)}><SlidersHorizontal size={15} />{l('Customize', 'تخصيص')}</button>
        <span className="flex-1" />
        {leaving && pack !== saved && (
          <>
            <span className="text-xs">{l('Leave without saving?', 'المغادرة دون حفظ؟')}</span>
            <button type="button" className={btn} style={box} onClick={onClose}>{l('Leave', 'مغادرة')}</button>
            <button type="button" className={btn} style={box} onClick={() => setLeaving(false)}>{l('Stay', 'البقاء')}</button>
          </>
        )}
        <button type="button" className={btn} style={box} aria-label={l('Close', 'إغلاق')} onClick={() => (pack === saved ? onClose() : setLeaving(true))}><X size={16} /></button>
      </div>
      <div className="relative flex min-h-0 flex-1">
        <div className="mx-auto min-h-0 min-w-0 w-full flex-1 overflow-y-auto" style={{ maxWidth: mobile ? 390 : undefined, scrollbarColor: `${pack.style.colors.primary} ${pack.style.colors.border}` }}>
          <PackShell phone={mobile} pack={pack} lang={lang} store={{ ...(storeId ? data : samples), pages: STARTER_PAGES }} asset={asset}
            act={{ go: (r) => { if (r.startsWith('edit:')) { setGroup(r.slice(5)); setEditing(true); } }, product: noop, add: noop, category: noop, search: noop, cart: noop, toggleLang, inCategory: storeId ? inCategory : undefined }} />
        </div>
        {editing && (
          <div className="tpe-dock">
            <Suspense fallback={null}>
              <PackEditor group={group} first={Boolean((storeId ? data : samples).products.length)} pack={pack} ar={ar} lang={lang} setLang={setLang} host={host} onChange={setPack} onSaved={setSaved} onClose={() => { setEditing(false); setGroup(''); }} />
            </Suspense>
          </div>
        )}
      </div>
    </div>,
    document.querySelector('[data-portal]') || document.body,
  );
}
