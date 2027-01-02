import React, { useEffect, useState } from 'react';
import { Truck } from 'lucide-react';
import type { ProductReviews } from '../../api/customerEngagementApi';
import type { ShippingZone } from '../../types';
import { shipChoices, type Ship } from './packOrder';
import { Fold, Price, Stars, usePack, type PackProduct } from './packUi';

const reviewsApi = () => import('../../api/customerEngagementApi');
const shopApi = () => import('../../api/tenantApi');

export function useProductReviews(id: string) {
  const { shop } = usePack();
  const storeId = shop?.storeId;
  const [data, setData] = useState<ProductReviews | null>(null);
  useEffect(() => {
    if (!storeId || !id) return;
    let live = true;
    reviewsApi().then((m) => m.fetchProductReviews(storeId, id)).then((r) => live && Array.isArray(r?.data) && setData(r), () => undefined);
    return () => { live = false; };
  }, [storeId, id]);
  return data;
}

export function ProductReviewsBox({ id, data }: { id: string; data: ProductReviews | null }) {
  const { l, t, shop, act, bag } = usePack();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: shop?.user?.name || '', comment: '', rating: 5 });
  const [state, setState] = useState<'' | 'busy' | 'done' | 'bad'>('');
  if (!data && shop) return null;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || state === 'busy') return;
    setState('busy');
    try {
      await (await reviewsApi()).sendProductReview(shop.storeId, id, { ...f, name: f.name.trim(), comment: f.comment.trim() });
      setState('done');
    } catch { setState('bad'); }
  };
  const day = (d: string) => (d || '').slice(0, 10);
  return (
    <div className="tp-pdp-reviews" id="tp-pdp-reviews">
      {data?.count ? <h3>{l('Customer reviews', 'تقييمات العملاء')} <Stars n={data.average} /> <small className="tp-muted">{data.average} ({data.count})</small></h3>
        : <><h3>{l('Be the first to review this product', 'كن أول من يقيّم هذا المنتج')}</h3><p className="tp-muted">{l('Share your experience and help others choose.', 'شارك تجربتك وساعد الآخرين في اختيارهم.')}</p></>}
      {data?.data.map((r) => (
        <figure key={r.id}>
          <figcaption><b>{t({ en: r.name_en, ar: r.name })}</b> <Stars n={Number(r.rating)} /> <small className="tp-muted" dir="ltr">{day(r.created_at)}</small></figcaption>
          <p>{t({ en: r.comment_en, ar: r.comment })}</p>
          {r.reply && <p className="tp-muted">{l('Store reply:', 'رد المتجر:')} {r.reply}</p>}
        </figure>
      ))}
      {state === 'done' ? <p role="status" className="tp-note">{l('Thank you. Your review will appear after approval.', 'شكراً لك. سيظهر تقييمك بعد الموافقة عليه.')}</p> : (
        <div>
          <button type="button" className="tp-toggle-btn tp-review-add" aria-expanded={open} onClick={() => (bag.guest ? act.go('profile') : setOpen(!open))}>{bag.guest ? l('Sign in to add your review', 'سجّل الدخول لإضافة تقييمك') : l('Add your review', 'أضف تقييمك للمنتج')}<span aria-hidden>+</span></button>
          <Fold open={open}>
            <form className="tp-stack tp-form" onSubmit={send}>
              <div className="tp-rate" dir="ltr">
                {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n}/5`} aria-pressed={n <= f.rating} onClick={() => setF({ ...f, rating: n })}>★</button>)}
              </div>
              <input required maxLength={80} value={f.name} placeholder={l('Your name', 'اسمك')} aria-label={l('Your name', 'اسمك')} onChange={(e) => setF({ ...f, name: e.target.value })} />
              <textarea required rows={3} maxLength={1000} value={f.comment} placeholder={l('Your review', 'تقييمك')} aria-label={l('Your review', 'تقييمك')} onChange={(e) => setF({ ...f, comment: e.target.value })} />
              {state === 'bad' && <p role="alert" className="tp-err">{l('Could not send the review. Try again.', 'تعذر إرسال التقييم. حاول مرة أخرى.')}</p>}
              {shop ? <button className="tp-btn tp-btn-solid" disabled={state === 'busy'} aria-busy={state === 'busy'}>{l('Send review', 'إرسال التقييم')}</button>
                : <p className="tp-muted tp-small">{l('Customers can send reviews once the theme is active.', 'يمكن للعملاء إرسال التقييمات بعد تفعيل القالب.')}</p>}
            </form>
          </Fold>
        </div>
      )}
    </div>
  );
}

const zones = new Map<string, Promise<ShippingZone[]>>();

/** Delivery price for a city, quoted by the same calculation checkout uses. */
export function Delivery({ id, total }: { id: string; total: number }) {
  const { l, t, money, shop } = usePack();
  const storeId = shop?.storeId;
  const [cities, setCities] = useState<string[]>([]);
  const [city, setCity] = useState('');
  const [quote, setQuote] = useState<Ship | null | undefined>(undefined);
  useEffect(() => {
    if (!storeId) return;
    let live = true;
    if (!zones.has(storeId)) zones.set(storeId, shopApi().then((m) => m.fetchShipping(storeId)).catch(() => { zones.delete(storeId); return []; }));
    zones.get(storeId)!.then((z) => live && setCities([...new Set(z.filter((x) => x.status !== 'inactive').map((x) => x.cityName.trim()).filter(Boolean))]));
    return () => { live = false; };
  }, [storeId]);
  useEffect(() => {
    if (!storeId || !city) return;
    let live = true;
    setQuote(undefined);
    shopApi().then((m) => m.calculateShippingRates(storeId, { city, order_total: total, product_ids: [id] }))
      .then((q) => live && setQuote(shipChoices(q)[0] || null), () => live && setQuote(null));
    return () => { live = false; };
  }, [storeId, city, total, id]);
  if (!cities.length) return null;
  return (
    <div className="tp-note tp-form">
      <label className="tp-row"><span><Truck size={18} /> {l('Delivery to', 'التوصيل إلى')}</span>
        <select value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">{l('Choose city', 'اختر المدينة')}</option>
          {cities.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      {city && <p className="tp-small">{quote === undefined ? l('Calculating…', 'جارٍ الحساب…') : quote
        ? <>{t(quote.name)}: <b>{quote.fee > 0 ? money(quote.fee) : l('Free', 'مجاني')}</b>{quote.eta && ` · ${quote.eta}`}</>
        : l('Delivery is calculated at checkout.', 'تُحسب رسوم التوصيل عند إتمام الشراء.')}</p>}
    </div>
  );
}

/** This product with others from the same category, added together at their normal prices. */
export function Together({ p, list, add }: { p: PackProduct; list: PackProduct[]; add: (extra: PackProduct[]) => void }) {
  const { l, t, money, act } = usePack();
  const [off, setOff] = useState<string[]>([]);
  const picked = list.filter((o) => !off.includes(o.id));
  return (
    <div className="tp-together">
      <h3>{l('Complete your order', 'أكمل طلبك')}</h3>
      <div className="tp-together-row">
        {[p, ...list].map((o, i) => (
          <div key={o.id}>
            <input type="checkbox" checked={!off.includes(o.id)} disabled={!i} aria-label={t(o.title)} onChange={() => setOff(off.includes(o.id) ? off.filter((x) => x !== o.id) : [...off, o.id])} />
            <button type="button" disabled={!i} onClick={() => act.product(o.id)}>
              <span className="tp-thumb">{o.image && <img src={o.image} alt="" loading="lazy" width={200} height={200} />}</span>
              <span className="tp-clamp">{t(o.title)}</span>
            </button>
            <Price p={o} />
          </div>
        ))}
      </div>
      <button type="button" className="tp-btn tp-btn-solid" disabled={!picked.length} onClick={() => add(picked)}>
        {l('Add all to cart', 'أضف الكل إلى السلة')} · {money(picked.reduce((s, o) => s + o.price, p.price))}
      </button>
    </div>
  );
}
