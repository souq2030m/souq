import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Fold, inCategory, Page, PackLink, ProductGrid, pickProducts, usePack } from './packUi';

const PAGE = 24;
const SORTS: [string, string, string][] = [['latest', 'Newest', 'الأحدث'], ['featured', 'Featured', 'المميزة'], ['low', 'Price: low to high', 'السعر: من الأقل'], ['high', 'Price: high to low', 'السعر: من الأعلى']];

export function PackSaved() {
  const { store, wished, l } = usePack();
  const list = store.products.filter((x) => wished?.includes(x.id));
  return (
    <Page title={l('Saved products', 'المنتجات المحفوظة')}>
      {list.length ? <ProductGrid list={list} /> : (
        <div className="tp-empty tp-stack">
          <p className="tp-muted">{l('No saved products yet. Open a product and tap Save.', 'لا توجد منتجات محفوظة بعد. افتح منتجاً واضغط حفظ.')}</p>
          <PackLink to="/products" className="tp-btn tp-btn-solid">{l('Start shopping', 'ابدأ التسوق')}</PackLink>
        </div>
      )}
    </Page>
  );
}

export function PackShop({ layout, category = '', source = 'latest', title, seek }: { layout: string; category?: string; source?: string; title?: string; seek?: number }) {
  const { pack, store, act, t, l, money } = usePack();
  const [cat, setCat] = useState(category);
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState('');
  const [sort, setSort] = useState(source === 'featured' ? 'featured' : 'latest');
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { if (seek) box.current?.focus(); }, [seek]);
  const [stock, setStock] = useState(false);
  const [max, setMax] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(false);
  const query = useDeferredValue(q.trim().toLowerCase());
  const filters = pack.pages?.shopFilters !== false;
  const top = useMemo(() => Math.ceil(Math.max(0, ...store.products.map((p) => p.price))), [store.products]);

  const brands = useMemo(() => [...new Set(store.products.map((x) => x.brand || '').filter(Boolean))].sort(), [store.products]);

  const items = useMemo(() => {
    const fits = cat ? inCategory(act, cat) : null;
    const list = pickProducts(store.products, source === 'on_sale' ? source : sort === 'featured' ? 'featured' : 'latest', store.products.length).filter((p) =>
      (!fits || fits(p)) && (!brand || p.brand === brand) && (!stock || p.inStock) && (max === null || p.price <= max) &&
      (!query || `${p.title.en} ${p.title.ar} ${p.brand || ''}`.toLowerCase().includes(query)));
    return sort === 'low' ? list.sort((a, b) => a.price - b.price) : sort === 'high' ? list.sort((a, b) => b.price - a.price) : list;
  }, [store.products, cat, brand, stock, max, query, sort, source]);

  const set = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setShown(PAGE); };
  const all = store.subs || [];
  const sub = all.find((c) => c.id === cat);
  const current = sub || store.categories.find((c) => c.id === cat);
  let parent = sub?.parent || cat;
  for (let i = 0, up = all.find((c) => c.id === parent); up && i < 5; i++, up = all.find((c) => c.id === parent)) parent = up.parent;
  const kids = all.filter((c) => c.parent === cat);
  // A deeper category keeps its own children in view; a leaf shows its siblings.
  const level = sub && kids.length ? cat : sub?.parent || cat;
  const subs = all.filter((c) => c.parent === level);
  const side = layout === 'sidebar' && filters;
  const chips = filters && store.categories.length > 0 && (
    <div className="tp-chips">
      {[{ id: '', title: { en: 'All', ar: 'الكل' } }, ...store.categories].map((c) => (
        <button type="button" key={c.id} aria-pressed={parent === c.id} onClick={() => set(setCat)(c.id)}>{t(c.title)}</button>
      ))}
    </div>
  );
  const tools = (
    <div className="tp-tools">
      <input ref={box} type="search" value={q} onChange={(e) => set(setQ)(e.target.value)} placeholder={l('Search products', 'ابحث عن منتج')} aria-label={l('Search products', 'ابحث عن منتج')} />
      <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={l('Sort', 'الترتيب')}>
        {SORTS.map(([v, en, ar]) => <option key={v} value={v}>{l(en, ar)}</option>)}
      </select>
      {filters && <button type="button" className="tp-btn tp-btn-outline tp-filter-btn" aria-expanded={open} onClick={() => setOpen(!open)}><SlidersHorizontal size={16} />{l('Filters', 'الفلاتر')}</button>}
    </div>
  );
  const more = filters && (
    <div className="tp-tools">
      {brands.length > 0 && (
        <select value={brand} onChange={(e) => set(setBrand)(e.target.value)} aria-label={l('Brand', 'العلامة التجارية')}>
          <option value="">{l('All brands', 'جميع العلامات التجارية')}</option>
          {brands.map((b) => <option key={b}>{b}</option>)}
        </select>
      )}
      <label><input type="checkbox" checked={stock} onChange={(e) => set(setStock)(e.target.checked)} />{l('In stock only', 'المتوفر فقط')}</label>
      {side && top > 0 && (
        <label className="tp-range"><span>{l('Up to', 'حتى')} {money(max ?? top)}</span>
          <input type="range" min={0} max={top} value={max ?? top} onChange={(e) => set(setMax)(Number(e.target.value))} />
        </label>
      )}
    </div>
  );
  const cols = layout === 'list' ? 1 : layout === 'magazine' ? 2 : pack.pages?.shopColumns || (side ? 3 : 4);
  return (
    <section className={`tp-section tp-shop tp-shop-${layout}`}>
      <div className="tp-wrap">
        <header className="tp-head">
          <h1>{current ? t(current.title) : title || l('Shop', 'المتجر')}</h1>
          <p className="tp-muted">{items.length} {l('products', 'منتج')}</p>
        </header>
        <div className="tp-shop-in">
          <div className="tp-filters">{tools}{more && <div className="tp-filter-more"><Fold open={open}>{more}{chips}</Fold></div>}</div>
          <div>
            {subs.length > 0 && <div className="tp-chips tp-subs">{subs.map((c) => <button type="button" key={c.id} aria-pressed={cat === c.id} onClick={() => set(setCat)(cat === c.id ? level : c.id)}>{t(c.title)}</button>)}</div>}
            {items.length ? <ProductGrid list={items.slice(0, shown)} columns={cols} layout={layout === 'list' ? 'list' : 'grid'} />
              : <p className="tp-empty tp-muted">{l('No products found.', 'لا توجد منتجات.')}</p>}
            {items.length > shown && <div className="tp-more"><button type="button" className="tp-btn tp-btn-outline" onClick={() => setShown(shown + PAGE)}>{l('Show more', 'عرض المزيد')}</button></div>}
          </div>
        </div>
      </div>
    </section>
  );
}
