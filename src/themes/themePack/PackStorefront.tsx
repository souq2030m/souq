import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Paintbrush } from 'lucide-react';
import { packAsset } from '../../api/themePacks';
import { DEFAULT_THEME_CONFIG } from '../souqSelia/data/defaultTheme';
import type { CartItem, FeaturedCategoryItem, ProductItem, StorePageRoute, ThemeConfig } from '../souqSelia/types/theme';
import { productsForCategoryPage } from '../souqSelia/utils/featuredCategoryRail';
import PackShell from './PackShell';
import { memoFor, myProfile, type Shop } from './packOrder';
import { cartLine } from './PackCart';
import { showsPays } from './PackSections';
import { useInfoPages } from './storePages';
import { realImage as real, showInPack, toPackProduct, type BuyOptions, type PackStore } from './packUi';
import { cachePack, realPosts, useChoiceCategories, usePayNames, type PackBridge } from './usePackBridge';

const PackEditor = lazy(() => import('./PackEditor'));
const DEMO_CATS = new Set(DEFAULT_THEME_CONFIG.featuredCategories.items.map((c) => c.id));

const EDIT = new URLSearchParams(window.location.search).get('edit') === '1';

type Props = {
  bridge: PackBridge;
  config: ThemeConfig;
  lang: 'en' | 'ar';
  isAdmin: boolean;
  page: StorePageRoute;
  cartCount: number;
  shop: Omit<Shop, 'catalog'>;
  go: (r: StorePageRoute) => void;
  product: (id: string) => void;
  add: (line: Omit<CartItem, 'qty'>, qty: number, now: boolean) => void;
  wish: (p: ProductItem) => void;
  ask: (p: ProductItem) => void;
  wished: string[];
  productId?: string;
  categoryId: string;
  category: (c: FeaturedCategoryItem) => void;
  toggleLang: () => void;
};

/** Connects a theme pack to the live catalog and commerce actions of one store. */
export default function PackStorefront({ bridge, shop, config, lang, isAdmin, page, cartCount, wished, productId, categoryId, ...on }: Props) {
  const { storeId } = shop;
  const [editing, setEditing] = useState(EDIT);
  const [mobile, setMobile] = useState(false);
  const info = useInfoPages(storeId);
  const choice = useChoiceCategories(storeId);
  const { loaded, pack, preview } = bridge;
  const pays = usePayNames(storeId, (pack.footer.payments ?? pack.header.layout === 'mega') || pack.sections.some(showsPays) || (page === 'product' && pack.pages?.productPayments !== false));
  const cats = useMemo(() => (config.featuredCategories?.items || []).filter((c) => c.enabled !== false && !DEMO_CATS.has(c.id)), [config.featuredCategories]);

  const store = useMemo<PackStore>(() => {
    const id = config.identity;
    const fallback = loaded.store?.name || '';
    const named = id.storeName?.en && id.storeName.en !== DEFAULT_THEME_CONFIG.identity.storeName.en;
    const top = cats.filter((c) => !c.parentId);
    return {
      name: named || !fallback ? id.storeName : { en: fallback, ar: fallback },
      logo: real(id.logoUrl) || packAsset(real(loaded.store?.logo)),
      phone: id.phone || config.whatsapp?.phoneNumber || '',
      email: id.email || '',
      whatsapp: config.whatsapp?.enabled ? config.whatsapp.phoneNumber : '',
      pages: info.pages,
      pays,
      subs: cats.filter((c) => c.parentId).map((c) => ({ id: c.id, parent: c.parentId!, title: c.title })),
      cartCount,
      products: config.catalog.map((c) => { const x = toPackProduct(c); return choice.size && [c.categoryId, c.categoryLabel?.en, ...(c.categoryIds || [])].some((k) => k && choice.has(k)) ? { ...x, hasOptions: true } : x; }),
      categories: (top.length ? top : cats).map((c) => ({ id: c.id, title: c.title, image: real(c.image) })),
      reviews: (config.customerReviews?.items || []).filter((r) => r.enabled !== false).map((r) => ({ ...r, image: real(r.image) })),
      posts: realPosts(config).map((b) => ({ ...b, image: real(b.coverImage) })),
    };
  }, [config, cats, cartCount, loaded.store, info.pages, choice, pays]);

  const { user, storeId: sid } = shop;
  useEffect(() => {
    if (!user) return;
    let live = true;
    myProfile(sid).then((me) => live && shop.update({ ...user, ...me }), (e) => live && e?.status === 401 && shop.logout());
    return () => { live = false; };
  }, [user?.id, sid]);
  const logout = () => { memoFor(''); shop.logout(); };
  const find = (id: string) => config.catalog.find((x) => x.id === id);
  const withItem = (fn: (p: ProductItem) => void) => (id: string) => { const p = find(id); if (p) fn(p); };
  const buy = (now: boolean) => (id: string, o: BuyOptions = { qty: 1 }) => {
    const p = find(id);
    if (p) on.add(cartLine({ id, title: p.title, price: p.priceSar, image: p.primaryImage }, o, p.subtitle), o.qty, now);
  };
  const catId = cats.find((c) => c.slug === categoryId || c.id === categoryId)?.id || (categoryId === 'all' ? '' : categoryId);
  const canEdit = isAdmin && loaded.usable !== false;
  const ar = lang === 'ar';
  return (
    <div className={canEdit && editing ? 'lg:pr-[400px]' : ''}>
      <div className={canEdit && editing && mobile ? 'mx-auto max-w-[390px] shadow-2xl' : ''}>
      <PackShell phone={canEdit && editing && mobile} pack={pack} lang={lang} store={store} asset={packAsset} wished={user ? wished : []} shop={{ ...shop, logout, catalog: config.catalog }}
        route={{ page, id: page === 'product' ? productId : page === 'category' ? catId : undefined }} act={{
        go: (r) => on.go(r === 'category' ? 'shop' : (r as StorePageRoute)),
        product: on.product,
        add: buy(false),
        buyNow: buy(true),
        wish: withItem(on.wish),
        ask: config.whatsapp?.enabled ? withItem(on.ask) : undefined,
        inCategory: (id) => new Set(productsForCategoryPage(config.catalog, cats, id).map((p) => p.id)),
        category: (id) => { const c = cats.find((x) => x.id === id || x.slug === id); if (c) on.category(c); else on.go('shop'); },
        search: () => on.go('shop'), cart: () => on.go('cart'), toggleLang: on.toggleLang,
      }} />
      </div>
      {canEdit && !editing && (
        <button type="button" onClick={() => setEditing(true)}
          className="fixed bottom-20 left-1/2 z-[41] flex -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full [background:var(--portal-cta,#0f766e)] px-5 py-3 text-sm font-semibold text-white shadow-xl">
          <Paintbrush size={16} />{ar ? 'تخصيص القالب' : 'Customize theme'}
        </button>
      )}
      {isAdmin && preview && loaded.usable === false && (
        <p className="fixed bottom-20 left-1/2 z-[41] -translate-x-1/2 rounded-full bg-neutral-900 px-5 py-2 text-sm text-white">
          {ar ? 'معاينة فقط' : 'Preview only'}
        </p>
      )}
      {canEdit && editing && (
        <Suspense fallback={null}>
          <PackEditor storeId={storeId} pack={pack} ar={ar} lang={lang} setLang={(v) => v !== lang && on.toggleLang()} live={{ info, store, show: showInPack, mobile, setMobile, first: config.catalog[0]?.id, product: on.product }} onChange={bridge.setPack} onClose={() => setEditing(false)}
            onSaved={(p) => { if (!preview) cachePack(storeId, { ...loaded, pack: p }); }} />
        </Suspense>
      )}
    </div>
  );
}
