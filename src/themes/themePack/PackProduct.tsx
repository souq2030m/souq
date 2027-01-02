import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { AlignLeft, Box, Check, ChevronLeft, ChevronRight, Heart, MessageCircle, Minus, Plus, ShoppingBag, X, ZoomIn } from 'lucide-react';
import type { Choice } from './PackOptions';
import { Delivery, ProductReviewsBox, Together, useProductReviews } from './PackProductExtras';
import { PackHome } from './PackSections';
import { Countdown, PayBadges } from './PackTopBar';
import { PackLink, Price, ProductGrid, Stars, Toggle, inCategory, plainText, usePack, type BuyOptions, type PackProduct } from './packUi';
import './packOrders.css';
import './packProduct.css';

const PackOptions = lazy(() => import('./PackOptions'));
const same = (v: string) => ({ en: v, ar: v });

/** Main photo with a column of thumbnails beside it and a full-screen view. */
function Gallery({ pics, i, setI, alt, badge }: { pics: string[]; i: number; setI: (n: number) => void; alt: string; badge: React.ReactNode }) {
  const { l } = usePack();
  const strip = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(true);
  const many = pics.length > 1;
  const src = pics[i] || pics[0];
  const go = (n: number) => {
    const k = (n + pics.length) % pics.length;
    setI(k);
    const s = strip.current;
    const b = s?.children[k] as HTMLElement | undefined;
    if (s && b) s.scrollTo({ top: b.offsetTop - (s.clientHeight - b.offsetHeight) / 2, behavior: 'smooth' });
  };
  const arrows = many && <>
    <button type="button" className="tp-arrow" aria-label={l('Previous', 'السابق')} onClick={() => go(i - 1)}><ChevronLeft size={20} /></button>
    <button type="button" className="tp-arrow" aria-label={l('Next', 'التالي')} onClick={() => go(i + 1)}><ChevronRight size={20} /></button>
  </>;
  const zoom = () => big.current?.showModal();
  return (
    <div className="tp-gal" data-side={many && open ? '' : undefined}>
      <div className="tp-gal-in">
        {many && open && (
          <div className="tp-thumbs" ref={strip}>
            {pics.map((x, n) => <button type="button" key={x} aria-pressed={n === i} aria-label={`${l('Image', 'صورة')} ${n + 1}`} onClick={() => go(n)}><img src={x} alt="" loading="lazy" width={160} height={320} /></button>)}
          </div>
        )}
        <div className="tp-pic">
          {src && <img key={src} src={src} alt={alt} width={800} height={800} onClick={zoom} />}
          {badge}
          {src && <button type="button" className="tp-zoom" aria-label={l('Enlarge image', 'تكبير الصورة')} onClick={zoom}><ZoomIn size={18} /></button>}
          {arrows}
        </div>
      </div>
      {many && <button type="button" className="tp-gal-fold" aria-expanded={open} aria-label={l('Thumbnails', 'الصور المصغرة')} onClick={() => setOpen(!open)}><ChevronLeft size={18} /></button>}
      {src && (
        <dialog ref={big} className="tp-lightbox" aria-label={alt} onClick={(e) => e.target === e.currentTarget && big.current?.close()}
          onKeyDown={(e) => { if (many && e.key.startsWith('Arrow')) go(e.key === 'ArrowRight' ? i + 1 : i - 1); }}>
          <img src={src} alt={alt} loading="lazy" />
          {arrows}
          <button type="button" className="tp-zoom" aria-label={l('Close', 'إغلاق')} onClick={() => big.current?.close()}><X size={20} /></button>
        </dialog>
      )}
    </div>
  );
}

/** The product page every theme shares. Each block shows only when the store has data for it. */
export default function PackProductPage({ layout, p }: { layout: string; p: PackProduct }) {
  const { pack, store, act, t, l, money, wished, shop, bag } = usePack();
  const on = (k: 'productDelivery' | 'productPayments' | 'productTogether' | 'productReviews' | 'productTrust') => pack.pages?.[k] !== false;
  const [i, setI] = useState(0);
  const [c, setC] = useState<Choice | null>(null);
  const [qty, setQty] = useState(1);
  const [size, setSize] = useState(p.sizes?.[0]);
  const [color, setColor] = useState(0);
  const reviews = useProductReviews(on('productReviews') ? p.id : '');
  const base = p.gallery?.length ? p.gallery : p.image ? [p.image] : [];
  const pics = c?.image ? [c.image, ...base.filter((x) => x !== c.image)] : base;
  const pick = (n: Choice) => { if (n.image !== c?.image) setI(0); setC(n); };
  const take = (fn: (id: string, o: BuyOptions) => void, n = qty) => {
    const o: Partial<BuyOptions> | null = c ? c.pick() : {};
    if (o) fn(p.id, { ...o, qty: n, size: [size, o.size].filter(Boolean).join(' · ') || undefined, color: p.colors?.[color] ? t(p.colors[color].name) : undefined });
    return Boolean(o);
  };
  const can = c?.inStock ?? p.inStock;
  const left = c?.stock || p.stock || 0;
  const now = c ? { ...p, price: c.price, compareAt: c.compareAt, image: c.image || p.image } : p;
  const off = (now.compareAt || 0) > now.price ? Math.round((1 - now.price / now.compareAt!) * 100) : 0;
  const end = Date.parse(p.endsAt || '');
  const desc = plainText(t(p.description));
  const intro = plainText(t(p.raw?.subtitle));
  const saved = Boolean(wished?.includes(p.id));
  const inCart = bag.cart.some((x) => x.productId === p.id);
  const stars = reviews ? reviews.average : p.rating || 0;
  const { raw } = p;
  const specs = [
    ...(raw?.sku && raw.sku !== raw.id ? [{ name: { en: 'SKU', ar: 'رمز المنتج' }, value: same(raw.sku) }] : []),
    ...(raw?.brand ? [{ name: { en: 'Brand', ar: 'العلامة التجارية' }, value: same(raw.brand) }] : []),
    ...(t(p.category) ? [{ name: { en: 'Category', ar: 'الفئة' }, value: p.category! }] : []),
    ...(raw?.weightKg ? [{ name: { en: 'Weight', ar: 'الوزن' }, value: { en: `${raw.weightKg} kg`, ar: `${raw.weightKg} كجم` } }] : []),
    ...(p.specs || []),
  ];

  const { cat, related, pair } = useMemo(() => {
    const cat = [...(store.subs || []), ...store.categories].find((x) => inCategory(act, x.id)(p));
    const fits = cat ? inCategory(act, cat.id) : (o: PackProduct) => Boolean(o.cats?.some((x) => x !== 'all' && p.cats?.includes(x)));
    const others = store.products.filter((o) => o.id !== p.id);
    const near = others.filter(fits);
    const rest = others.filter((o) => !fits(o));
    return { cat, related: [...near, ...rest].slice(0, 8), pair: (store.sample ? [...near, ...rest] : near).filter((o) => o.inStock && !o.hasOptions).slice(0, 2) };
  }, [store.products, store.categories, p]);
  const trust = pack.sections.filter((s) => s.type === 'trust_strip' && s.visible).slice(0, 1);

  const badge = off > 0 && <b className="tp-off" dir="ltr">-{off}%</b>;
  return (
    <>
      <section className={`tp-section tp-pdp tp-pdp-${layout}`}>
        <div className="tp-wrap">
          <nav className="tp-crumbs tp-muted">
            <PackLink to="/">{l('Home', 'الرئيسية')}</PackLink> / <PackLink to="/products">{l('Shop', 'المتجر')}</PackLink> /{' '}
            {cat && <><button type="button" onClick={() => act.category(cat.id)}>{t(cat.title)}</button> / </>}{t(p.title)}
          </nav>
          <div className="tp-pdp-in">
            <div className="tp-pics"><Gallery pics={pics} i={i} setI={setI} alt={t(p.title)} badge={badge} /></div>
            <div className="tp-info">
              {t(p.category) && <p className="tp-muted">{t(p.category)}</p>}
              <h1>{t(p.title)}</h1>
              {stars > 0 && (reviews?.count ? <PackLink to="#pdp-reviews"><Stars n={stars} /> <small className="tp-muted">({reviews.count})</small></PackLink> : <Stars n={stars} />)}
              <div className="tp-pdp-price"><Price p={now} />{off > 0 && <span>{l('Save', 'وفّر')} {money(now.compareAt! - now.price)}</span>}</div>
              {intro && intro !== desc && <p className="tp-muted">{intro}</p>}
              {Boolean(p.colors?.length) && (
                <div className="tp-chips">{p.colors!.map((c, n) => <button type="button" key={n} aria-pressed={n === color} onClick={() => setColor(n)}><i style={{ background: c.hex }} />{t(c.name)}</button>)}</div>
              )}
              {Boolean(p.sizes?.length) && (
                <div className="tp-chips">{p.sizes!.map((s) => <button type="button" key={s} aria-pressed={s === size} onClick={() => setSize(s)}>{s}</button>)}</div>
              )}
              {shop && raw && <Suspense fallback={null}><PackOptions raw={raw} storeId={shop.storeId} onChange={pick} /></Suspense>}
              {can ? (
                <>
                  <div className="tp-buy">
                    <div className="tp-qty">
                      <button type="button" className="tp-icon" aria-label={l('Decrease', 'إنقاص')} onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={16} /></button>
                      <output>{qty}</output>
                      <button type="button" className="tp-icon" aria-label={l('Increase', 'زيادة')} onClick={() => setQty(Math.min(left || 99, qty + 1))}><Plus size={16} /></button>
                    </div>
                    <button type="button" className="tp-btn tp-btn-solid tp-add" onClick={() => take(act.add)}><ShoppingBag size={18} />{l('Add to cart', 'أضف إلى السلة')}</button>
                  </div>
                  <div className="tp-buy">
                    {inCart && <PackLink to="/cart" className="tp-btn tp-btn-outline">{l('View cart', 'عرض السلة')}</PackLink>}
                    {act.buyNow && <button type="button" className="tp-btn tp-btn-outline" onClick={() => (inCart ? act.go('checkout') : take(act.buyNow!))}>{inCart ? l('Checkout', 'إتمام الشراء') : l('Buy now', 'اشترِ الآن')}</button>}
                  </div>
                  <p className="tp-stock"><Check size={16} />{left > 0 && left <= 5 ? l(`Only ${left} left in stock`, `متبقي ${left} فقط في المخزون`) : l('In stock', 'متوفر')}</p>
                </>
              ) : <button type="button" className="tp-btn tp-btn-solid" disabled>{l('Out of stock', 'نفدت الكمية')}</button>}
              {can && on('productDelivery') && <Delivery id={p.id} total={now.price * qty} />}
              {on('productPayments') && <PayBadges />}
              {end > Date.now() && <Countdown end={end}><span>{off > 0 && <b dir="ltr">{off}%</b>} {l('Offer ends in', 'ينتهي العرض خلال')}</span></Countdown>}
              <div className="tp-extra">
                {act.wish && <button type="button" aria-pressed={saved} onClick={() => act.wish!(p.id)}><Heart size={17} fill={saved ? 'currentColor' : 'none'} />{saved ? l('Saved', 'محفوظ') : l('Save', 'حفظ')}</button>}
                {act.ask && <button type="button" onClick={() => act.ask!(p.id)}><MessageCircle size={17} />{l('Ask on WhatsApp', 'اسأل عبر واتساب')}</button>}
              </div>
              {can && on('productTogether') && pair.length > 0 && <Together p={now} list={pair} add={(extra) => take((id, o) => { extra.forEach((x) => act.add(x.id)); act.add(id, o); }, 1)} />}
            </div>
            <div className="tp-details">
              {specs.length > 0 && (
                <Toggle open title={<span><Box size={20} />{l('Specifications', 'مواصفات المنتج')}</span>}>
                  <dl>{specs.map((s, n) => <div key={n}><dt>{t(s.name)}</dt><dd>{plainText(t(s.value))}</dd></div>)}</dl>
                </Toggle>
              )}
              {desc && <Toggle open={!specs.length} title={<span><AlignLeft size={20} />{l('Description', 'الوصف')}</span>}><p>{desc}</p></Toggle>}
              {on('productReviews') && <ProductReviewsBox id={p.id} data={reviews} />}
            </div>
          </div>
        </div>
      </section>
      {related.length > 0 && (
        <section className="tp-section">
          <div className="tp-wrap">
            <header className="tp-head"><h2>{l('You may also like', 'قد يعجبك أيضاً')}</h2></header>
            <ProductGrid list={related} layout="carousel" />
          </div>
        </section>
      )}
      {on('productTrust') && trust.length > 0 && <PackHome sections={trust} />}
    </>
  );
}
