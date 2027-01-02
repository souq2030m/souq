import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ChevronDown, Heart, Headset, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { AR_GOOGLE_FONTS, EN_BODY_FONTS, EN_DISPLAY_FONTS } from '../souqSelia/data/googleFonts';
import type { ThemePack } from './themePackSchema';
import { PackHome } from './PackSections';
import PackTopBar, { PayBadges, SocialIcons, useTopLinks } from './PackTopBar';
import type { Shop } from './packOrder';
import { AddedNote, cartLine, press, usePackCart } from './PackCart';
import { pageSlug } from './standardPages';
import { ORDER_PAGES, isInfoPage, layoutOf, PackButton, Fold, Toggle, PackContext, ratioOf, PackLink, colorVars, usePack, type BuyOptions, type Lang, type PackActions, type PackRoute, type PackStore } from './packUi';
import './themePack.css';
import './packExtras.css';
import './packLayouts.css';
import './packMotion.css';

const PackShop = lazy(() => import('./PackCommerce').then((m) => ({ default: m.PackShop })));
const PackSaved = lazy(() => import('./PackCommerce').then((x) => ({ default: x.PackSaved })));
const PackProductPage = lazy(() => import('./PackProduct'));
const PackOrders = lazy(() => import('./PackAccount'));
const PackInfo = lazy(() => import('./PackInfo'));
const urlView = () => new URLSearchParams(window.location.search).get('view') || '';

const FONTS = [...EN_DISPLAY_FONTS, ...EN_BODY_FONTS, ...AR_GOOGLE_FONTS];
const WIDE = new Set('Tajawal Alexandria Noto_Kufi_Arabic Noto_Sans_Arabic Rubik Vazirmatn Mada Montserrat Poppins Outfit Manrope Raleway Jost DM_Sans Plus_Jakarta_Sans Source_Sans_3 Work_Sans'.split(' ').map((f) => f.replace(/_/g, ' ')));
/** A short press effect on every control. */
function tap(e: React.MouseEvent) {
  const el = (e.target as HTMLElement).closest<HTMLElement>('button, a, label.tp-pick');
  press(el);
  if (!el || el.matches('.tp-cover, :disabled') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const big = el.offsetWidth > 260;
  el.animate({ scale: ['1', big ? '.985' : '.9', '1'] }, { duration: 280, easing: 'ease-out', composite: 'add' });
}

function loadFont(family: string) {
  const id = `tp-font-${family.replace(/\W+/g, '-')}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  const listed = FONTS.filter((f) => f.family === family).flatMap((f) => (f.weights || '400;700').split(';'));
  const w = [...new Set([...listed, ...(WIDE.has(family) ? ['300', '800'] : [])])].sort().join(';') || '400;700';
  link.href = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:wght@${w}&display=swap`;
  document.head.appendChild(link);
}

function Brand() {
  const { pack, store, asset, t } = usePack();
  const logo = pack.brand?.logo ? asset(pack.brand.logo) : store.logo;
  const [broken, setBroken] = useState('');
  return <PackLink to="/" className="tp-brand">{logo && logo !== broken ? <img src={logo} alt={t(store.name)} onError={(e) => { e.stopPropagation(); setBroken(logo); }} /> : t(store.name)}</PackLink>;
}

function usePageLinks(menu: boolean): [string, string][] {
  const { pack, t } = usePack();
  return (pack.customPages || []).filter((p) => !menu || p.inMenu !== false).map((p) => [`/page/${p.id}`, t(p.title)]);
}

function Header() {
  const { pack, store, act, t, l, wished } = usePack();
  const [menu, setMenu] = useState(false);
  const [sub, setSub] = useState<React.Key | null>(null);
  const { header } = pack;
  const links: [string, string][] = [['/', l('Home', 'الرئيسية')], ['/products', l('Shop', 'المتجر')], ...usePageLinks(true), ['/tracking', l('Track order', 'تتبع الطلب')], ['/contact', l('Contact', 'تواصل معنا')]];
  const drop = (key: React.Key, main: React.ReactNode, kids: React.ReactNode[] = []) => (kids.length
    ? <div key={key} className="tp-drop" onClick={(e) => {
      const el = e.target as Element;
      if (!el.closest('.tp-nav')) return;
      if (el.closest('a, button')) (document.activeElement as HTMLElement | null)?.blur();
      else e.currentTarget.querySelector<HTMLElement>('a, button')?.click();
    }}><span>{main}<ChevronDown size={14} />
      <button type="button" className="tp-icon tp-sub" aria-label={l('Submenu', 'القائمة الفرعية')} aria-expanded={sub === key} onClick={(e) => { e.stopPropagation(); setSub(sub === key ? null : key); }}><ChevronDown size={18} /></button>
    </span><div data-open={sub === key ? '' : undefined}>{kids}</div></div> : main);
  const top = useTopLinks();
  const mega = header.layout === 'mega';
  const catBtn = (c: { id: string; title: any }) => <button type="button" key={c.id} onClick={() => act.category(c.id)}>{t(c.title)}</button>;
  const catSection = pack.sections.find((s) => s.type === 'categories');
  const own = (header.menu || []).map((m, i) => {
    const lists = mega && !header.showCategories && (m.link === '/categories' || m.link === `#${catSection?.id}`);
    return { hot: m.highlight, el: drop(i, <PackLink key={i} to={m.link} className={m.highlight ? 'tp-nav-hot' : undefined}>{t(m.label)}</PackLink>,
      m.dropdown?.map((s, j) => <PackLink key={j} to={s.link}>{t(s.label)}</PackLink>) || (lists ? store.categories.slice(0, 10).map(catBtn) : [])) };
  });
  const room = mega ? Math.max(3, 7 - own.length) : 6;
  const cats = (header.showCategories ?? (mega && !header.menu?.some((m) => m.dropdown))) ? store.categories.slice(0, room).map((c) => drop(c.id, catBtn(c), store.subs?.filter((s) => s.parent === c.id).map(catBtn))) : [];
  const nav = [
    ...(own.length ? own.filter((m) => !mega || !m.hot).map((m) => m.el) : links.map(([to, label]) => <PackLink key={to} to={to}>{label}</PackLink>)),
    ...cats,
    ...(mega ? own.filter((m) => m.hot).map((m) => m.el) : []),
  ];
  const count = (n?: number) => Boolean(n) && <b className="tp-count">{n}</b>;
  const icons: [string, React.ReactNode, () => void][] = [
    [l('Search', 'بحث'), <Search size={20} />, act.search],
    [l('Account', 'حسابي'), <User size={22} />, () => act.go('profile')],
    [l('Saved products', 'المنتجات المحفوظة'), <><Heart size={22} />{count(wished?.length)}</>, () => act.go('saved')],
    [l('Cart', 'سلة التسوق'), <><ShoppingBag size={22} />{count(store.cartCount)}</>, act.cart],
    [l('Change language', 'تغيير اللغة'), <b className="tp-lang">{l('عربي', 'EN')}</b>, act.toggleLang],
  ];
  return (
    <>
      <PackTopBar />
      <header className={`tp-header tp-header-${header.layout === 'mega' ? 'two-row tp-header-mega' : header.layout}${header.sticky ? ' tp-sticky' : ''}`} style={colorVars(header.colors)}>
        <div className="tp-wrap tp-header-in">
          <button type="button" className="tp-icon tp-burger" aria-label={l('Menu', 'القائمة')} aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <span key={String(menu)} className="tp-spin">{menu ? <X size={22} /> : <Menu size={22} />}</span>
          </button>
          <Brand />
          {(header.searchBar ?? mega) && <button type="button" className="tp-search" onClick={act.search}><Search size={16} />{l('Search products', 'ابحث عن منتج')}</button>}
          <nav className="tp-nav">{nav}</nav>
          <div className="tp-actions">
            {icons.map(([label, icon, fn]) => <button key={label} type="button" className={fn === act.cart ? 'tp-icon tp-cart-icon' : 'tp-icon'} aria-label={label} onClick={fn}>{icon}</button>)}
          </div>
        </div>
        <Fold open={menu}>
          <nav className="tp-menu" onClick={() => setMenu(false)}>
            {nav}
            {top.filter(([to]) => header.menu?.length || !links.some(([x]) => x === to)).map(([to, label], i) => <PackLink key={`t${i}`} to={to}>{label}</PackLink>)}
            {!cats.length && store.categories.slice(0, 12).map((c) => <button type="button" key={c.id} onClick={() => act.category(c.id)}>{t(c.title)}</button>)}
          </nav>
        </Fold>
      </header>
    </>
  );
}

function Footer() {
  const { pack, store, t, l } = usePack();
  const { footer } = pack;
  const own = usePageLinks(false);
  const info: [string, string][] = (store.pages || []).filter((x) => x.live && !own.some(([to]) => pageSlug(to.slice(6)) === x.slug)).map((x) => [`/page/${x.slug}`, t(x.title)]);
  const links: [string, string][] = [['/products', l('Shop', 'المتجر')], ...own, ['/account', l('My account', 'حسابي')], ['/tracking', l('Track order', 'تتبع الطلب')], ...info];
  const listed = new Set(footer.groups?.flatMap((g) => g.links.map((m) => pageSlug(m.link.split('/').pop() || ''))));
  const rest = info.filter(([to]) => !listed.has(to.slice(6)));
  const rich = Boolean(footer.groups?.length);
  return (
    <footer id="tp-footer" className={`tp-footer tp-footer-${footer.layout}`} style={colorVars(footer.colors)}>
      <div className="tp-wrap">
        {footer.help && (
          <div className="tp-help">
            <Headset size={26} />
            <div><strong>{t(footer.help.title)}</strong>{t(footer.help.text) && <p className="tp-muted">{t(footer.help.text)}</p>}</div>
            <PackButton b={footer.help.button} />
          </div>
        )}
        <div className={footer.groups?.length ? 'tp-footer-in tp-footer-groups' : 'tp-footer-in'}>
          <div><Brand />{t(footer.about) && <p className="tp-muted">{t(footer.about)}</p>}{rich && <SocialIcons />}</div>
          {footer.groups?.length ? footer.groups.map((g, i) => (
            <nav key={i}><Toggle wide title={t(g.title)}>{g.links.map((m, j) => <PackLink key={j} to={m.link}>{t(m.label)}</PackLink>)}</Toggle></nav>
          )) : <nav>{links.map(([to, label]) => <PackLink key={to} to={to}>{label}</PackLink>)}</nav>}
          {(store.phone || store.email) && (
            <div className="tp-contact">
              {rich && <strong>{l('Contact us', 'اتصل بنا')}</strong>}
              {store.phone && <a href={`tel:${store.phone.replace(/[^\d+]/g, '')}`} dir="ltr">{store.phone}</a>}
              {store.email && <a href={`mailto:${store.email}`} dir="ltr">{store.email}</a>}
            </div>
          )}
        </div>
        {(footer.payments ?? pack.header.layout === 'mega') && <PayBadges />}
        {rich && rest.length > 0 && <nav className="tp-legal">{rest.map(([to, label]) => <PackLink key={to} to={to}>{label}</PackLink>)}</nav>}
        <p className="tp-copy tp-muted">© {new Date().getFullYear()} {t(store.name)}</p>
      </div>
    </footer>
  );
}

/** Renders a pack with its own shop and checkout. Without `route` the shell navigates by itself. */
export default function PackShell({ pack, lang, store, act, asset, route, wished, shop: shop, phone }: {
  phone?: boolean;
  pack: ThemePack; lang: Lang; store: PackStore; act: PackActions; asset: (p: string) => string;
  route?: PackRoute; wished?: string[]; shop?: Shop;
}) {
  const { style, pages } = pack;
  const motion = style.motion || {};
  const root = useRef<HTMLDivElement>(null);
  const [local, setLocal] = useState<PackRoute>({ page: 'home' });
  const [view, setView] = useState(() => (route ? urlView() : ''));
  const at = route || local;
  const bag = usePackCart(shop, root);
  const live = Boolean(route);
  const [extra, setExtra] = useState('');
  const [seek, setSeek] = useState(0);
  const [kept, setKept] = useState<string[]>([]);
  useEffect(() => {
    if (!live) return;
    const sync = () => setView(urlView());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [live]);
  useEffect(() => {
    if (!live || !motion.smoothScroll) return;
    document.documentElement.classList.add('tp-smooth');
    return () => document.documentElement.classList.remove('tp-smooth');
  }, [live, motion.smoothScroll]);
  const heading = lang === 'ar' ? style.fonts.headingAr : style.fonts.headingEn;
  const body = lang === 'ar' ? style.fonts.bodyAr : style.fonts.bodyEn;
  useEffect(() => {
    loadFont(heading);
    loadFont(body);
  }, [heading, body]);
  const openView = (id: string) => {
    if (id === view) return;
    setView(id);
    if (!live) return;
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('view', id); else url.searchParams.delete('view');
    window.history[id ? 'pushState' : 'replaceState'](window.history.state, '', url);
  };
  const nav = (page: string, id: string | undefined, run: () => void) => {
    bag.close();
    setExtra('');
    setSeek(0);
    openView('');
    if (live) return run();
    setLocal({ page, id });
    root.current?.parentElement?.scrollTo(0, 0);
  };
  const add = (id: string, o: BuyOptions = { qty: 1 }) => {
    const p = store.products.find((x) => x.id === id);
    if (shop) act.add(id, o);
    if (p) bag.add(cartLine(p, o), o.qty);
  };
  const actions: PackActions = {
    ...act,
    add,
    buyNow: shop ? act.buyNow : (id, o) => { add(id, o); nav('checkout', undefined, () => undefined); },
    wish: bag.guest ? () => actions.go('saved') : shop ? act.wish : (id) => setKept((k) => (k.includes(id) ? k.filter((x) => x !== id) : [...k, id])),
    go: (r) => {
      if (r.startsWith('edit:')) return act.go(r);
      if (r === 'product') return store.products[0] && actions.product(store.products[0].id);
      // The editor's checkout tab shows the form even with an empty preview cart.
      if (!shop && r === 'checkout' && !bag.cart.length && store.products[0]) bag.add(cartLine(store.products[0], { qty: 1 }));
      if (r === 'saved' || r.startsWith('list:')) {
        nav('shop', undefined, () => act.go('shop'));
        return setExtra(r);
      }
      if (isInfoPage(r, store.pages)) r = `page:${r}`;
      if (!r.startsWith('page:')) return nav(r, undefined, () => act.go(r));
      if (at.page !== 'home') nav('home', undefined, () => act.go('home'));
      openView(r.slice(5));
      (live ? window : root.current?.parentElement)?.scrollTo(0, 0);
    },
    cart: () => actions.go('cart'),
    search: () => { actions.go('shop'); setSeek(Date.now()); },
    product: (id) => nav('product', id, () => act.product(id)),
    category: (id) => nav('category', id, () => act.category(id)),
  };
  const goRef = useRef(actions.go);
  goRef.current = actions.go;
  useEffect(() => {
    const on = (e: Event) => goRef.current((e as CustomEvent<string>).detail);
    window.addEventListener('tp-go', on);
    return () => window.removeEventListener('tp-go', on);
  }, []);
  const shown = at.page === 'home' ? view : at.page.startsWith('policy_') ? at.page : '';
  const custom = shown ? pack.customPages?.find((x) => x.id === shown) : undefined;
  const info = shown && !custom ? store.pages?.find((x) => x.slug === pageSlug(shown) && x.live) : undefined;
  const item = at.page === 'product' ? store.products.find((x) => x.id === at.id) : undefined;
  const [, listId, ...named] = extra.split(':');
  const list = listId ? pack.sections.find((s) => s.id === listId) : undefined;
  const own = at.page === 'shop' && extra === 'saved' ? (bag.guest ? <PackOrders page="saved" shop={bag.orders} /> : <PackSaved />)
    : item ? <PackProductPage key={item.id} layout={layoutOf(pages?.productLayout, 'split')} p={item} />
    : shown && !custom ? <PackInfo page={info} />
    : ORDER_PAGES.includes(at.page) ? <PackOrders page={at.page} shop={bag.orders} />
    : at.page !== 'home' ? <PackShop key={extra || at.id || 'all'} layout={layoutOf(pages?.shopLayout, 'sidebar')} category={at.id} source={list?.source} title={list && named.join(':')} seek={seek} /> : null;
  const vars = {
    ...colorVars(style.colors),
    '--tp-heading': `'${heading}', sans-serif`,
    '--tp-body': `'${body}', sans-serif`,
    '--tp-radius': `${style.radius}px`,
    '--tp-btn-radius': style.buttonShape === 'pill' ? '999px' : style.buttonShape === 'square' ? '0px' : '8px',
    '--tp-space': { compact: '28px', normal: '48px', airy: '72px' }[style.spacing as 'compact'],
    '--tp-hsize': { sm: 'clamp(18px, 2cqi, 24px)', md: 'clamp(22px, 3.2cqi, 36px)', lg: 'clamp(26px, 4.4cqi, 48px)' }[(style.headingSize || 'md') as 'md'],
    '--tp-card': ratioOf(style.cardRatio),
    '--tp-width': `${style.contentWidth}px`,
    '--tp-speed': { slow: '1.1s', normal: '.7s', fast: '.4s' }[(motion.speed || 'normal') as 'normal'],
  } as React.CSSProperties;
  return (
    <PackContext.Provider value={{ pack, lang, store: shop ? store : { ...store, cartCount: bag.count }, act: actions, asset, wished: shop ? wished : bag.guest ? [] : kept, shop, phone, bag }}>
      <div ref={root} className="tp-root" onClickCapture={tap} dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang} style={vars}
        data-card={style.cardRatio} data-frame={style.frame} data-bold={pack.header.layout === 'mega' || style.bannerButton ? '' : undefined} data-hover={motion.hover} data-hero={motion.heroEffect} data-parallax={motion.parallax ? '' : undefined}>
        <Header />
        <main id="main-content">
          {(own ? <Suspense fallback={<div style={{ minHeight: '70vh' }} />}><div key={shown || extra || at.page} className="tp-enter">{own}</div></Suspense>
            : custom ? <div key={custom.id}><h1 className="sr-only">{custom.title[lang]}</h1><PackHome sections={custom.sections} /></div>
            : <PackHome />)}
        </main>
        <Footer />
        {bag.added && <AddedNote added={bag.added} close={bag.close} />}
      </div>
    </PackContext.Provider>
  );
}
