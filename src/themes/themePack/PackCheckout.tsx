import React, { useEffect, useRef, useState } from 'react';
import {
  calculateShippingRates, createStorefrontOrder, fetchShipping, fetchStorefrontPaymentMethodsApi, uploadStorefrontBankTransferProof,
  validateStorefrontCoupon, validateStorefrontGiftCard, type StorefrontBankAccount,
} from '../../api/tenantApi';
import type { StorefrontPaymentMethod } from '../../types';
import { readTrafficSource } from '../../utils/trafficSource';
import { guardUploadFile, uploadAcceptAttr, uploadGuardMessage } from '../../utils/uploadFileGuard';
import { cartTotal, lineItem, lineNote, memoFor, myProfile, shipChoices, type Ship, type Shop } from './packOrder';
import { PackLink, Page, usePack } from './packUi';
import { CartLines, EmptyCart } from './PackCart';

type Code = { code: string; amount: number };

function CodeBox({ label, value, apply, clear, bad }: { label: string; value: Code | null; apply: (c: string) => Promise<Code | string>; clear: () => void; bad: string }) {
  const { l } = usePack();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async () => {
    const c = text.trim().toUpperCase();
    if (!c || busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await apply(c);
      if (typeof r === 'string') setErr(r); else setText('');
    } catch { setErr(bad); } finally { setBusy(false); }
  };
  if (value) return <div className="tp-row"><b dir="ltr">{value.code}</b><button type="button" className="tp-link" onClick={clear}>{l('Remove', 'إزالة')}</button></div>;
  return (
    <div className="tp-stack">
      <div className="tp-inline">
        <input dir="ltr" value={text} maxLength={40} placeholder={label} aria-label={label} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void run(); } }} />
        <button type="button" className="tp-btn tp-btn-outline" disabled={busy || !text.trim()} onClick={run}>{l('Apply', 'تطبيق')}</button>
      </div>
      {err && <p role="alert" className="tp-err">{err}</p>}
    </div>
  );
}

/** Coupon kept between cart and checkout and rechecked whenever the subtotal changes. */
export function useCoupon(shop: Shop, sub: number) {
  const { l, lang } = usePack();
  const m = memoFor(shop.storeId);
  const [coupon, setCoupon] = useState<Code | null>(null);
  const bad = l('This coupon is not valid.', 'رمز الخصم غير صالح.');
  const apply = async (code: string) => {
    if (shop.trial) return l('Preview only. This works once the theme is active on a store.', 'معاينة فقط. يعمل هذا بعد تفعيل القالب في المتجر.');
    const r = await validateStorefrontCoupon(shop.storeId, code, sub);
    if (!r.valid) return lang === 'en' && r.message ? r.message : bad;
    const c = { code: r.coupon?.code || code, amount: r.discount };
    m.coupon = c.code;
    setCoupon(c);
    return c;
  };
  useEffect(() => {
    if (!m.coupon || sub <= 0) return;
    let live = true;
    validateStorefrontCoupon(shop.storeId, m.coupon, sub).then((r) => {
      if (!live) return;
      if (!r.valid) m.coupon = '';
      setCoupon(r.valid ? { code: m.coupon, amount: r.discount } : null);
    });
    return () => { live = false; };
  }, [sub]);
  const box = <CodeBox label={l('Coupon code', 'رمز الخصم')} value={coupon} apply={apply} bad={bad} clear={() => { m.coupon = ''; setCoupon(null); }} />;
  return { coupon, off: Math.min(coupon?.amount || 0, sub), box };
}

const Row = ({ k, v, big }: { k: React.ReactNode; v: React.ReactNode; big?: boolean }) => <div className={big ? 'tp-row tp-total' : 'tp-row'}><span>{k}</span><span>{v}</span></div>;

export function PackCart({ shop }: { shop: Shop }) {
  const { l, money } = usePack();
  const sub = cartTotal(shop.cart);
  const { off, box } = useCoupon(shop, shop.user ? sub : 0);
  return (
    <Page title={l('Cart', 'سلة التسوق')}>
      {!shop.cart.length ? <EmptyCart /> : (
        <div className="tp-two">
          <CartLines cart={shop.cart} qty={shop.qty} />
          <aside className="tp-box tp-stack">
            {shop.user ? box : <p className="tp-muted tp-small">{l('Sign in at checkout to use a coupon.', 'سجّل الدخول عند إتمام الشراء لاستخدام رمز الخصم.')}</p>}
            <Row k={l('Subtotal', 'المجموع الفرعي')} v={money(sub)} />
            {off > 0 && <Row k={l('Discount', 'الخصم')} v={money(off, '−')} />}
            <Row big k={l('Total', 'الإجمالي')} v={money(sub - off)} />
            <p className="tp-muted tp-small">{l('Shipping is calculated at checkout.', 'تُحسب رسوم الشحن عند إتمام الشراء.')}</p>
            <PackLink to="/checkout" className="tp-btn tp-btn-solid">{l('Checkout', 'إتمام الشراء')}</PackLink>
          </aside>
        </div>
      )}
    </Page>
  );
}

const pageHref = (v: string) => { const q = new URLSearchParams(window.location.search); q.set('view', v); q.delete('edit'); return `?${q}`; };

const Pick = ({ name, on, pick, children }: { name: string; on: boolean; pick: () => void; children: React.ReactNode }) => (
  <label className="tp-pick" data-on={on || undefined}><input type="radio" name={name} checked={on} onChange={pick} />{children}</label>
);

export function BankInfo({ bank }: { bank: StorefrontBankAccount }) {
  const { l } = usePack();
  return (
    <div className="tp-box tp-small">
      <p><strong>{l(bank.bank_name, bank.bank_name_ar || bank.bank_name)}</strong></p>
      <p>{l(bank.account_title, bank.account_title_ar || bank.account_title)}</p>
      <p dir="ltr">{bank.iban}</p>
    </div>
  );
}

export function PackCheckout({ shop }: { shop: Shop }) {
  const { l, t, money, lang, act } = usePack();
  const { storeId, user, cart, trial } = shop;
  const soon = <p className="tp-muted tp-small">{l('Preview only. The store\'s shipping and payment options appear here once the theme is active.', 'معاينة فقط. تظهر هنا خيارات الشحن والدفع الخاصة بالمتجر بعد تفعيل القالب.')}</p>;
  const sub = cartTotal(cart);
  const { coupon, off, box } = useCoupon(shop, sub);
  const [f, setF] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '', city: user?.city || '', address: user?.address || '', notes: '' });
  const [zones, setZones] = useState<string[] | null>(null);
  const [ships, setShips] = useState<Ship[] | null>(null);
  const [shipId, setShipId] = useState('');
  const [pays, setPays] = useState<StorefrontPaymentMethod[] | null>(null);
  const [bank, setBank] = useState<StorefrontBankAccount | null>(null);
  const [payId, setPayId] = useState('');
  const [gift, setGift] = useState<Code | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [tries, setTries] = useState(0);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((o) => ({ ...o, [k]: e.target.value }));
  const ids = [...new Set(cart.map((i) => lineItem(i, shop.catalog, lang).product_id))].join(',');

  useEffect(() => {
    if (user) setF((o) => ({ ...o, name: o.name || user.name, phone: o.phone || user.phone, email: user.email }));
    if (user) setErr('');
  }, [user]);
  useEffect(() => {
    if (trial) { setZones([]); return setPays([]); }
    let live = true;
    setFailed(false);
    Promise.all([fetchShipping(storeId), fetchStorefrontPaymentMethodsApi(storeId)]).then(([z, p]) => {
      if (!live) return;
      const list = [...new Set(z.filter((x) => x.status !== 'inactive').map((x) => x.cityName.trim()).filter(Boolean))];
      setZones(list);
      if (list.length) setF((o) => (list.includes(o.city) ? o : { ...o, city: '' }));
      setPays(p.methods.filter((m) => m.is_enabled !== false));
      setBank(p.bankAccount);
    }, () => live && setFailed(true));
    return () => { live = false; };
  }, [storeId, tries]);
  const city = f.city.trim();
  useEffect(() => {
    setShips(null);
    if (trial || city.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      calculateShippingRates(storeId, { city, order_total: sub, product_ids: ids ? ids.split(',') : undefined })
        .then((q) => live && setShips(shipChoices(q)), () => live && setFailed(true));
    }, 350);
    return () => { live = false; clearTimeout(timer); };
  }, [city, sub, ids, storeId, tries]);

  const ship = ships?.find((s) => s.id === shipId) || ships?.[0];
  const fee = ship?.fee || 0;
  const gross = Math.max(0, sub - off + fee);
  const giftOff = Math.min(gift?.amount || 0, gross);
  const total = Math.round((gross - giftOff) * 100) / 100;
  const usable = (pays || []).filter((m) => m.id !== 'cod' || ship?.cod !== false);
  const pay = usable.find((m) => m.id === payId) || usable.find((m) => m.id === 'cod') || usable[0];
  const isBank = pay?.id === 'bank_transfer';
  const online = pay && !isBank && pay.id !== 'cod';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trial) return setErr(l('This is a preview, so no order was placed.', 'هذه معاينة، لذلك لم يُرسل أي طلب.'));
    if (lock.current || !user || !ship || !pay || !agree) return;
    if (f.phone.replace(/\D/g, '').length < 9) return setErr(l('Enter a valid mobile number.', 'أدخل رقم جوال صحيحاً.'));
    if (isBank && !proof) return setErr(l('Attach your transfer receipt.', 'أرفق إيصال التحويل.'));
    lock.current = true;
    setBusy(true);
    setErr('');
    try {
      const src = readTrafficSource();
      const { order } = await createStorefrontOrder(storeId, {
        customer_name: f.name.trim(), customer_phone: f.phone.trim(), customer_email: user.email, city,
        delivery_location: [city, f.address.trim()].filter(Boolean).join(' — '), customer_notes: [`${l('Shipping', 'الشحن')}: ${t(ship.name)}`, f.notes.trim()].filter(Boolean).join('\n'),
        total_amount: total, shipping_cost: fee, status: 'pending', payment_method: pay.id, payment_status: 'pending',
        coupon_code: coupon?.code, gift_card_code: gift?.code, source: src.source, medium: src.medium, source_details: src.details,
        items: cart.map((i) => lineItem(i, shop.catalog, lang)),
      });
      let proofFailed = false;
      if (isBank && proof) await uploadStorefrontBankTransferProof({ store_id: storeId, order_id: order.id, proof }).catch(() => { proofFailed = true; });
      const m = memoFor(storeId);
      m.coupon = '';
      m.placed = { id: order.id, number: order.orderNumber || order.id, phone: f.phone.trim(), total: order.total ?? total, pay: pay.id, bank: isBank ? bank : null, proofFailed };
      m.track = m.placed.number;
      const me = { name: user.name === user.email.split('@')[0] ? f.name.trim() : user.name, phone: user.phone || f.phone.trim(), city };
      myProfile(storeId, me).then((x) => shop.update({ ...user, ...x }), () => undefined);
      shop.clear();
      act.go('thank_you');
    } catch (x: any) {
      if (x?.status === 401) shop.logout();
      setErr((lang === 'ar' ? x?.payload?.message_ar : x?.message) || l('We could not place your order. Please try again.', 'تعذر إتمام طلبك. حاول مرة أخرى.'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const input = (k: keyof typeof f, label: string, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="tp-field">{label}<input required maxLength={160} value={f[k]} onChange={set(k)} {...more} /></label>
  );
  const policy = (v: string, text: string) => (trial ? text : <a href={pageHref(v)} target="_blank" rel="noreferrer" className="tp-link">{text}</a>);
  const title = l('Checkout', 'إتمام الشراء');
  if (!cart.length) return <Page title={title}><EmptyCart /></Page>;
  const retry = <div className="tp-box tp-row" role="alert"><span className="tp-err">{l('Could not load shipping or payment options.', 'تعذر تحميل خيارات الشحن أو الدفع.')}</span><button type="button" className="tp-link" onClick={() => setTries(tries + 1)}>{l('Retry', 'إعادة المحاولة')}</button></div>;
  const wait = <p className="tp-muted">{l('Loading…', 'جارٍ التحميل…')}</p>;
  return (
    <Page title={title}>
      <form className="tp-two" onSubmit={submit}>
        <div className="tp-stack tp-gap">
          {failed && retry}
          <fieldset className="tp-box tp-stack">
            <legend>{l('Your details', 'بياناتك')}</legend>
            {user?.email && <p className="tp-muted tp-small">{l('Signed in as', 'تم تسجيل الدخول باسم')} <bdi>{user.email}</bdi></p>}
            {input('name', l('Full name', 'الاسم الكامل'), { autoComplete: 'name', minLength: 2 })}
            {input('phone', l('Mobile number', 'رقم الجوال'), { type: 'tel', dir: 'ltr', autoComplete: 'tel', maxLength: 20, placeholder: '05xxxxxxxx' })}
          </fieldset>
          <fieldset className="tp-box tp-stack">
            <legend>{l('Delivery', 'التوصيل')}</legend>
            {!zones ? !failed && wait : zones.length ? (
              <label className="tp-field">{l('City or area', 'المدينة أو المنطقة')}
                <select required value={f.city} onChange={set('city')}>
                  <option value="" disabled>{l('Choose', 'اختر')}</option>
                  {zones.map((z) => <option key={z}>{z}</option>)}
                </select>
              </label>
            ) : input('city', l('City', 'المدينة'), { autoComplete: 'address-level2' })}
            {trial ? soon : city.length >= 2 && (ships ? (ships.length ? ships.map((s) => (
              <Pick key={s.id} name="ship" on={s === ship} pick={() => setShipId(s.id)}>
                <span className="tp-grow">{t(s.name)}{s.eta && <small className="tp-muted" dir="auto">{s.eta}</small>}</span><b>{s.fee ? money(s.fee) : l('Free', 'مجاني')}</b>
              </Pick>
            )) : <p className="tp-err">{l('Delivery is not available here. Please contact the store.', 'التوصيل غير متاح هنا. يرجى التواصل مع المتجر.')}</p>) : !failed && wait)}
            {!ship?.pickup && input('address', l('Address', 'العنوان'), { autoComplete: 'street-address', maxLength: 250 })}
            <label className="tp-field">{l('Notes (optional)', 'ملاحظات (اختياري)')}<textarea rows={2} maxLength={500} value={f.notes} onChange={set('notes')} /></label>
          </fieldset>
          <fieldset className="tp-box tp-stack">
            <legend>{l('Payment', 'الدفع')}</legend>
            {trial ? soon : !pays ? !failed && wait : !usable.length ? <p className="tp-err">{l('No payment method is available. Please contact the store.', 'لا توجد وسيلة دفع متاحة. يرجى التواصل مع المتجر.')}</p>
              : usable.map((m) => <Pick key={m.id} name="pay" on={m === pay} pick={() => setPayId(m.id)}><span>{l(m.name_en, m.name_ar)}</span></Pick>)}
            {online && <p className="tp-small tp-muted">{l('Your order is saved as awaiting payment. The store will contact you to complete it.', 'سيُحفظ طلبك بانتظار الدفع، وسيتواصل معك المتجر لإتمامه.')}</p>}
            {isBank && bank && (
              <>
                <BankInfo bank={bank} />
                <label className="tp-field">{l('Transfer receipt', 'إيصال التحويل')}
                  <input type="file" accept={uploadAcceptAttr('bank_proof')} onChange={(e) => {
                    const r = guardUploadFile(e.target.files?.[0], 'bank_proof');
                    setProof(r.ok ? r.file : null);
                    setErr(r.ok ? '' : uploadGuardMessage(r, lang === 'ar'));
                  }} />
                </label>
              </>
            )}
          </fieldset>
        </div>
        <aside className="tp-box tp-stack">
          <h2>{l('Order summary', 'ملخص الطلب')}</h2>
          {cart.map((it) => <Row key={it.id} k={<>{t(it.title)} × {it.qty}{it.chosen && <small className="tp-muted">{lineNote(it, lang)}</small>}</>} v={money(it.priceSar * it.qty)} />)}
          {box}
          <CodeBox label={l('Gift card code', 'رمز بطاقة الهدية')} value={gift} clear={() => setGift(null)} bad={l('This gift card is not valid.', 'بطاقة الهدية غير صالحة.')}
            apply={async (code) => {
              if (trial) return l('Preview only. This works once the theme is active on a store.', 'معاينة فقط. يعمل هذا بعد تفعيل القالب في المتجر.');
              const r = await validateStorefrontGiftCard(storeId, code);
              if (!r.valid) return l('This gift card is not valid.', 'بطاقة الهدية غير صالحة.');
              const g = { code, amount: r.balance };
              setGift(g);
              return g;
            }} />
          <Row k={l('Subtotal', 'المجموع الفرعي')} v={money(sub)} />
          {off > 0 && <Row k={l('Discount', 'الخصم')} v={money(off, '−')} />}
          <Row k={l('Shipping', 'الشحن')} v={ship ? money(fee) : '—'} />
          {giftOff > 0 && <Row k={l('Gift card', 'بطاقة الهدية')} v={money(giftOff, '−')} />}
          <Row big k={l('Total', 'الإجمالي')} v={money(total)} />
          <label className="tp-check tp-small">
            <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>{l('I agree to the', 'أوافق على')} {policy('terms-and-conditions', l('terms and conditions', 'الشروط والأحكام'))} {l('and', 'و')} {policy('privacy-policy', l('privacy policy', 'سياسة الخصوصية'))}</span>
          </label>
          {err && <p role="alert" className="tp-err">{err}</p>}
          <button type="submit" className="tp-btn tp-btn-solid" disabled={busy || (!trial && (!ship || !pay))} aria-busy={busy}>{busy ? l('Placing order…', 'جارٍ إرسال الطلب…') : l('Place order', 'تأكيد الطلب')}</button>
        </aside>
      </form>
    </Page>
  );
}
