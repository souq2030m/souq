import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { SaudiRiyalSymbol } from '../../components/common/SaudiRiyalSymbol';
import type { ProductItem } from '../souqSelia/types/theme';
import { isSafeLink, type BiText, type ThemePack } from './themePackSchema';
import type { Shop } from './packOrder';
import type { usePackCart } from './PackCart';
import { PAGE_ALIASES, STANDARD_PAGES, pageSlug } from './standardPages';
import type { InfoPage } from './storePages';

export type Lang = 'en' | 'ar';
export type PackProduct = {
  id: string;
  title: BiText;
  price: number;
  compareAt?: number;
  image: string;
  inStock: boolean;
  featured?: boolean;
  createdAt?: string;
  endsAt?: string;
  hasOptions?: boolean;
  hover?: string;
  gallery?: string[];
  description?: BiText;
  category?: BiText;
  brand?: string;
  cats?: string[];
  sizes?: string[];
  colors?: { name: BiText; hex: string }[];
  rating?: number;
  stock?: number;
  specs?: { name: BiText; value: BiText }[];
  raw?: ProductItem;
};

export const realImage = (url?: string | null) => (url && url.length > 4 && !/souq-placeholder|souq-point-logo/.test(url) ? url : '');

export function toPackProduct(p: ProductItem): PackProduct {
  const image = realImage(p.primaryImage);
  const gallery = [...new Set([image, p.hoverImage, ...(p.galleryImages || [])].map(realImage).filter(Boolean))];
  return {
    id: p.id, title: p.title, price: p.priceSar, compareAt: p.compareAtSar, image, raw: p,
    inStock: p.inStock || Boolean(p.variations?.some((v: any) => (v.is_active ?? v.isActive) !== false && (v.unlimited_stock || v.unlimitedStock || v.stock > 0))),
    featured: p.isFeatured, createdAt: p.createdAt, endsAt: (p.compareAtSar || 0) > p.priceSar ? p.discountEndsAt : undefined,
    hasOptions: Boolean(p.variations?.length || p.productOptions?.length || p.customFields?.some((f) => f.type !== 'Content' && !f.hidden) || p.sizes?.length || p.colors?.length),
    hover: gallery[1], gallery, description: p.description, category: p.categoryLabel, brand: p.brand,
    cats: [p.categoryId, p.categorySlug, p.parentCategorySlug, ...(p.categoryIds || [])].filter(Boolean).map((c) => String(c).toLowerCase()),
    specs: (p.customFields || []).filter((f: any) => f.type === 'Content' && !f.hidden && (f.contentEn || f.contentAr))
      .map((f: any) => ({ name: { en: f.name || '', ar: f.nameAr || '' }, value: { en: f.contentEn || '', ar: f.contentAr || '' } })),
    sizes: p.sizes, colors: p.colors, rating: p.reviewCount > 0 ? p.rating : 0, stock: p.stockLeft,
  };
}

export const plainText = (v: string) => v.replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
export type PackStore = {
  name: BiText;
  logo: string;
  phone: string;
  email: string;
  whatsapp?: string;
  pays?: BiText[];
  sample?: boolean;
  pages?: InfoPage[];
  subs?: { id: string; parent: string; title: BiText }[];
  cartCount: number;
  products: PackProduct[];
  categories: { id: string; title: BiText; image: string }[];
  reviews: { id: string; author: BiText; quote: BiText; rating: number; image?: string; productId?: string; city?: BiText }[];
  posts: { id: string; title: BiText; excerpt: BiText; content: BiText; image: string }[];
};
export type PackActions = {
  go: (route: string) => void;
  product: (id: string) => void;
  add: (id: string, o?: BuyOptions) => void;
  category: (id: string) => void;
  search: () => void;
  cart: () => void;
  toggleLang: () => void;
  buyNow?: (id: string, o: BuyOptions) => void;
  wish?: (id: string) => void;
  ask?: (id: string) => void;
  inCategory?: (id: string) => Set<string>;
};
export const showInPack = (r: string) => window.dispatchEvent(new CustomEvent('tp-go', { detail: r }));
export type PackRoute = { page: string; id?: string };
/** Older packs name Selia layouts; every layout is now drawn here. */
const OLD: Record<string, string> = { classic: 'sidebar', luxury: 'magazine', studio: 'split', stacked: 'gallery', podium: 'centered' };
export const isOldLayout = (k: string, v: string) => (k === 'shopLayout' || k === 'productLayout') && v in OLD;
export const layoutOf = (v: string | undefined, fallback: string) => (v ? OLD[v] || v : fallback);
export const ORDER_PAGES = ['cart', 'checkout', 'thank_you', 'tracking', 'profile'];
export const isInfoPage = (s: string, pages?: InfoPage[]) => Object.prototype.hasOwnProperty.call(PAGE_ALIASES, s) || STANDARD_PAGES.some((x) => x.slug === s) || Boolean(pages?.some((x) => x.slug === s));
export type BuyOptions = { qty: number; color?: string; size?: string; price?: number; image?: string; variation?: string; chosen?: Record<string, string> };
type Ctx = { pack: ThemePack; lang: Lang; store: PackStore; act: PackActions; asset: (path: string) => string; wished?: string[]; shop?: Shop; phone?: boolean; bag: ReturnType<typeof usePackCart> };

export const PackContext = createContext<Ctx>(null as unknown as Ctx);

const amount = (n: number) => n.toLocaleString('en-US');

export function usePack() {
  const ctx = useContext(PackContext);
  const t = (v?: Partial<BiText>) => (v ? v[ctx.lang] || v[ctx.lang === 'ar' ? 'en' : 'ar'] || '' : '');
  const l = (en: string, ar: string) => (ctx.lang === 'ar' ? ar : en);
  const money = (n: number, sign = '') => (
    <span className="tp-money" dir="ltr">{sign}<SaudiRiyalSymbol className="tp-sar" isAr={ctx.lang === 'ar'} />{amount(n)}</span>
  );
  return { ...ctx, t, l, money };
}

export const colorVars = (colors?: Record<string, string>) =>
  Object.fromEntries(Object.entries(colors || {}).map(([k, v]) => [`--tp-${k}`, v])) as React.CSSProperties;

const ROUTES: Record<string, string> = {
  '': 'home', home: 'home', products: 'shop', shop: 'shop', categories: 'category', cart: 'cart',
  checkout: 'checkout', account: 'profile', profile: 'profile', tracking: 'tracking', 'order-tracking': 'tracking',
};
const INFO = (first: string, second: string | undefined, pages?: InfoPage[]) =>
  first === 'page' || first === 'pages' ? second : !ROUTES[first] && isInfoPage(first, pages) ? pageSlug(first) : undefined;

export function PackLink({ to, className, style, children, label }: {
  to?: string; className?: string; style?: React.CSSProperties; children: React.ReactNode; label?: string;
}) {
  const { act, store, pack } = usePack();
  if (!to || !isSafeLink(to)) return <span className={className} style={style}>{children}</span>;
  if (to.startsWith('https://')) {
    return <a href={to} className={className} style={style} target="_blank" rel="noopener noreferrer" aria-label={label}>{children}</a>;
  }
  const [, first = '', second] = to.split(/[?#]/)[0].split('/');
  const view = INFO(first, second, store.pages);
  const open = (e: React.MouseEvent) => {
    e.preventDefault();
    const root = (e.currentTarget as HTMLElement).closest('.tp-root') || document;
    if (to.startsWith('#')) {
      const id = `tp-${to.slice(1)}`;
      // A menu item that points at a product row opens that collection as its own page.
      const el = e.currentTarget as HTMLElement;
      if (el.closest('.tp-nav, .tp-menu') && pack.sections.some((s) => `#${s.id}` === to && s.type === 'products')) return act.go(`list:${to.slice(1)}:${el.textContent}`);
      const find = () => root.querySelector(`[id="${id}"]`)?.scrollIntoView({ behavior: 'smooth' });
      if (root.querySelector(`[id="${id}"]`)) find();
      else {
        act.go('home');
        window.setTimeout(() => (root.querySelector(`[id="${id}"]`) ? find() : act.go('shop')), 150);
      }
      return;
    }
    if (view) act.go(`page:${view}`);
    else if ((first === 'product' || first === 'products') && second) act.product(second);
    else if ((first === 'category' || first === 'categories') && second) act.category(second);
    else act.go(ROUTES[first] || 'shop');
  };
  const url = view ? new URLSearchParams(window.location.search) : null;
  url?.set('view', view!);
  return <a href={url ? `?${url}` : to} onClick={open} className={className} style={style} aria-label={label}>{children}</a>;
}

export function Page({ title, narrow, children }: { title: string; narrow?: boolean; children: React.ReactNode }) {
  return (
    <section className="tp-section tp-page">
      <div className={narrow ? 'tp-wrap tp-narrow' : 'tp-wrap'}>
        <header className="tp-head"><h1>{title}</h1></header>
        <div className="tp-stack tp-gap">{children}</div>
      </div>
    </section>
  );
}

export function PackButton({ b, variant = 'solid' }: { b?: { label: BiText; link: string }; variant?: string }) {
  const { t } = usePack();
  if (!b || !t(b.label)) return null;
  return <PackLink to={b.link} className={`tp-btn tp-btn-${variant}`}>{t(b.label)}</PackLink>;
}

/** Picks the picture for the current language and screen. */
export function PackImg({ of, alt = '', eager }: { of: any; alt?: string; eager?: boolean }) {
  const { asset, phone, lang } = usePack();
  const ar = lang === 'ar' && of.imageAr;
  const src = ar || of.image;
  const mobile = (lang === 'ar' && of.mobileImageAr) || (ar ? '' : of.mobileImage);
  return (
    <picture>
      {mobile && <source media={phone ? 'all' : '(max-width: 640px)'} srcSet={asset(mobile)} />}
      <img src={asset(src)} alt={alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" />
    </picture>
  );
}

/** A panel that opens and closes smoothly. */
export function Fold({ open, children }: { open: boolean; children: React.ReactNode }) {
  return <div className="tp-fold" data-open={open ? '' : undefined}><div>{children}</div></div>;
}

/** A heading button with a panel under it. `wide` keeps the panel open on larger screens. */
export function Toggle({ title, wide, open: start = false, className = '', children }: { title: React.ReactNode; wide?: boolean; open?: boolean; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(start);
  return (
    <div className={`tp-toggle ${wide ? 'tp-toggle-wide' : ''} ${className}`}>
      {wide && <strong className="tp-toggle-head">{title}</strong>}
      <button type="button" className="tp-toggle-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{title}<ChevronDown size={18} aria-hidden /></button>
      <Fold open={open}>{children}</Fold>
    </div>
  );
}

export function pickProducts(all: PackProduct[], source: string, limit: number): PackProduct[] {
  const time = (p: PackProduct) => Date.parse(p.createdAt || '') || 0;
  let out = all;
  if (source === 'on_sale') out = all.filter((p) => (p.compareAt || 0) > p.price);
  else if (source === 'featured') out = [...all.filter((p) => p.featured), ...all.filter((p) => !p.featured)];
  else out = [...all].sort((a, b) => time(b) - time(a));
  return out.slice(0, limit);
}

export const gridStyle = (cols = 4, mobile = 2, gap?: number) =>
  ({ '--tp-cols': cols, '--tp-tcols': Math.min(cols, 3), '--tp-mcols': mobile, ...(gap !== undefined && { gap, '--tp-gap': `${gap}px` }) }) as React.CSSProperties;
export const ratioOf = (r?: string) => r?.replace(':', '/');
export const inCategory = (act: PackActions, cat: string) => {
  const ids = act.inCategory?.(cat);
  return (p: PackProduct) => (ids ? ids.has(p.id) : Boolean(p.cats?.includes(cat.toLowerCase())));
};

export function Stars({ n }: { n: number }) {
  const s = Math.max(0, Math.min(5, Math.round(n)));
  return <span className="tp-stars" role="img" aria-label={`${s}/5`} dir="ltr">{'★'.repeat(s)}<i>{'★'.repeat(5 - s)}</i></span>;
}

export function Price({ p }: { p: PackProduct }) {
  const { money } = usePack();
  return <p className="tp-price">{money(p.price)} {(p.compareAt || 0) > p.price && <s>{amount(p.compareAt!)}</s>}</p>;
}

/** A grid, or one scrolling row with arrows when there is more to see. */
export function Rail({ className, style, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  const { l, lang } = usePack();
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const rail = Boolean(className?.includes('tp-carousel'));
  const n = React.Children.count(children);
  useEffect(() => {
    if (!rail) return;
    const el = ref.current!;
    const ro = new ResizeObserver(() => setMore(el.scrollWidth > el.clientWidth + 4));
    ro.observe(el);
    return () => ro.disconnect();
  }, [rail, n]);
  const grid = <div ref={ref} className={className} style={style} {...rest}>{children}</div>;
  if (!rail) return grid;
  const move = (d: number) => {
    const el = ref.current!;
    const sign = lang === 'ar' ? -1 : 1;
    const at = Math.abs(el.scrollLeft);
    const edge = d > 0 ? at + el.clientWidth >= el.scrollWidth - 4 : at <= 4;
    el.scrollTo({ left: sign * (edge ? (d > 0 ? 0 : el.scrollWidth) : at + d * el.clientWidth * 0.8), behavior: 'smooth' });
  };
  return (
    <div className="tp-rail">
      {grid}
      {more && <>
        <button type="button" className="tp-arrow" aria-label={l('Previous', 'السابق')} onClick={() => move(-1)}><ChevronLeft size={20} /></button>
        <button type="button" className="tp-arrow" aria-label={l('Next', 'التالي')} onClick={() => move(1)}><ChevronRight size={20} /></button>
      </>}
    </div>
  );
}

export function ProductGrid({ source = 'latest', limit = 8, columns, layout = 'grid', list, gap, tabs }: {
  source?: string; limit?: number; columns?: number; layout?: string; list?: PackProduct[]; gap?: number; tabs?: boolean;
}) {
  const { store, act, t, l, pack } = usePack();
  const items = list || pickProducts(store.products, source, limit);
  const swap = pack.style.motion?.hover === 'swap';
  if (!items.length) return null;
  return (
    <Rail className={`tp-grid tp-${layout}`} style={gridStyle(columns, layout === 'list' ? 1 : 2, gap)}>
      {items.map((p) => (
        <article key={p.id} className={`tp-card tp-card-${pack.style.productCard}`}>
          <button type="button" className="tp-card-img" onClick={() => act.product(p.id)} aria-label={t(p.title)}>
            {p.image && <img src={p.image} alt="" loading="lazy" decoding="async" width={400} height={400} />}
            {swap && p.hover && <img className="tp-swap" src={p.hover} alt="" loading="lazy" decoding="async" width={400} height={400} />}
          </button>
          <div className="tp-card-body">
            <button type="button" className="tp-card-title" onClick={() => act.product(p.id)}>{t(p.title)}</button>
            {layout === 'list' && p.description && <p className="tp-muted tp-clamp">{plainText(t(p.description))}</p>}
            <Price p={p} />
            {(pack.style.cardButton !== 'hidden' || (list && !tabs)) && <button type="button" className={`tp-btn tp-btn-${pack.style.cardButton === 'outline' ? 'outline' : 'solid'} tp-btn-sm${p.hasOptions ? '' : ' tp-add'}`} disabled={!p.inStock}
              onClick={() => (p.hasOptions ? act.product(p.id) : act.add(p.id))}>
              {!p.inStock ? l('Out of stock', 'نفدت الكمية') : p.hasOptions ? l('Choose options', 'اختر الخيارات') : l('Add to cart', 'أضف إلى السلة')}
            </button>}
          </div>
        </article>
      ))}
    </Rail>
  );
}

export function CategoryGrid({ limit, columns, layout = 'cards', mobile, gap, flow }: { limit: number; columns?: number; layout?: string; mobile?: number; gap?: number; flow?: string }) {
  const { store, act, t } = usePack();
  const items = store.categories.slice(0, limit);
  if (!items.length) return null;
  const round = layout === 'circles' || layout === 'bubbles' || layout === 'carousel';
  const rail = flow !== 'grid';
  // Packs saved before `flow` existed carry grid counts, so their round categories use the six-across row.
  const old = round && !flow;
  const cols = old ? 6 : columns || (round ? 6 : 4);
  return (
    <Rail className={`tp-grid tp-cats tp-cats-${layout} ${rail ? 'tp-carousel' : ''}`} style={gridStyle(cols, old ? 2 : mobile || (round && !rail ? 3 : 2), gap)}>
      {items.map((c) => (
        <button type="button" key={c.id} className="tp-cat" onClick={() => act.category(c.id)}>
          <span className="tp-cat-img">{c.image ? <img src={c.image} alt="" loading="lazy" decoding="async" /> : t(c.title).charAt(0)}</span>
          <span className="tp-cat-title">{t(c.title)}</span>
        </button>
      ))}
    </Rail>
  );
}
