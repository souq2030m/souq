import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, Gift, Heart, LogOut, Package, TicketPercent, UserRound } from 'lucide-react';
import {
  fetchStorefrontCustomerGiftCards, fetchStorefrontCustomerOrders,
  type StorefrontCustomerGiftCardRow, type StorefrontCustomerOrderRow, type StorefrontTrackOrderResult,
} from '../../api/tenantApi';
import { BankInfo, PackCart, PackCheckout, useCoupon } from './PackCheckout';
import { cartTotal, memoFor, myProfile, type Shop } from './packOrder';
import PackSignIn from './PackSignIn';
import { PackLink, Page, ProductGrid, usePack } from './packUi';

const STEPS: [RegExp, string, string][] = [
  [/./, 'Received', 'تم الاستلام'], [/approv|process|prepar|pack|confirm/, 'Preparing', 'قيد التجهيز'],
  [/^(?!un).*(ship|transit|dispatch)/, 'Shipped', 'تم الشحن'], [/out.for/, 'Out for delivery', 'خرج للتوصيل'], [/^(?!un|out).*(deliver|complet)/, 'Delivered', 'تم التوصيل'],
];
const ENDED: [RegExp, string, string][] = [[/cancel/, 'Cancelled', 'ملغى'], [/refund/, 'Refunded', 'مسترد'], [/return/, 'Returned', 'مرتجع']];

function useStatus() {
  const { l } = usePack();
  return (o: { status: string; shipping_status?: string | null }) => {
    const s = String(o.status || '').toLowerCase();
    const end = ENDED.find(([re]) => re.test(s));
    const at = (v: string) => STEPS.reduce((n, [re], i) => (re.test(v) ? i : n), 0);
    const step = Math.max(at(s), at(String(o.shipping_status || '').toLowerCase()));
    const [, en, ar] = end || STEPS[step];
    return { step: end ? -1 : step, label: l(en, ar) };
  };
}

function OrderView({ o }: { o: StorefrontTrackOrderResult }) {
  const { l, money } = usePack();
  const st = useStatus()(o);
  const paid = String(o.payment_status || '').toLowerCase() === 'paid';
  return (
    <div className="tp-box tp-stack">
      <div className="tp-row"><strong dir="ltr">#{String(o.order_number).replace(/^#/, '')}</strong><b className="tp-badge">{st.label}</b></div>
      {st.step >= 0 && <ol className="tp-steps">{STEPS.map(([, en, ar], i) => <li key={en} data-on={i <= st.step || undefined}>{l(en, ar)}</li>)}</ol>}
      {o.tracking_number && <div className="tp-row"><span>{l('Tracking number', 'رقم الشحنة')}</span><b dir="ltr">{[o.courier_code, o.tracking_number].filter(Boolean).join(' ')}</b></div>}
      {(o.items || []).map((it, i) => <div key={i} className="tp-row"><span>{it.product_name || it.name} × {it.quantity}</span><span>{money(Number(it.unit_price ?? it.price ?? 0) * it.quantity)}</span></div>)}
      {!o.items?.length && o.items_summary && <p>{o.items_summary}</p>}
      {o.payment_status && <div className="tp-row"><span>{l('Payment', 'الدفع')}</span><span>{paid ? l('Paid', 'مدفوع') : /refund/i.test(o.payment_status) ? l('Refunded', 'مسترد') : l('Awaiting payment', 'بانتظار الدفع')}</span></div>}
      {o.delivery_location && <p className="tp-muted tp-small">{o.delivery_location}</p>}
      <div className="tp-row tp-total"><span>{l('Total', 'الإجمالي')}</span><span>{money(Number(o.total_amount || 0))}</span></div>
    </div>
  );
}

function PackThanks({ shop }: { shop: Shop }) {
  const { l, money, act } = usePack();
  const o = memoFor(shop.storeId).placed;
  if (!o) return <PackTracking shop={shop} />;
  return (
    <Page title={l('Thank you for your order', 'شكراً لطلبك')} narrow>
      <div className="tp-box tp-stack tp-center">
        <CheckCircle2 size={48} color="var(--tp-primary)" />
        <p>{l('Order number', 'رقم الطلب')}: <b dir="ltr">{o.number}</b></p>
        <p>{l('Total', 'الإجمالي')}: <b>{money(o.total)}</b></p>
        {o.pay !== 'cod' && <p className="tp-muted">{o.bank ? l('We will confirm your order after checking the transfer.', 'سنؤكد طلبك بعد التحقق من التحويل.') : l('Your order is awaiting payment. The store will contact you.', 'طلبك بانتظار الدفع، وسيتواصل معك المتجر.')}</p>}
        {o.proofFailed && <p className="tp-err">{l('Your receipt was not uploaded. Please send it to the store.', 'لم يُرفع الإيصال. يرجى إرساله إلى المتجر.')}</p>}
        {o.bank && <BankInfo bank={o.bank} />}
        <button type="button" className="tp-btn tp-btn-solid" onClick={() => act.go('tracking')}>{l('Track order', 'تتبع الطلب')}</button>
        <PackLink to="/products" className="tp-link">{l('Continue shopping', 'متابعة التسوق')}</PackLink>
      </div>
    </Page>
  );
}

type Orders = { orders: StorefrontCustomerOrderRow[] | null; failed: boolean; retry: () => void };

function useOrders({ storeId, trial }: Shop): Orders {
  const [orders, setOrders] = useState<StorefrontCustomerOrderRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    if (trial) return setOrders([]);
    fetchStorefrontCustomerOrders(storeId).then((r) => live && setOrders(r), () => live && setFailed(true));
    return () => { live = false; };
  }, [storeId, tries]);
  return { orders, failed, retry: () => setTries(tries + 1) };
}

const num = (v: string) => String(v || '').replace(/\D/g, '').replace(/^0+/, '');
const tag = (v: string) => <b dir="ltr">#{String(v).replace(/^#/, '')}</b>;

function Empty({ icon: I, text, shop }: { icon: React.ElementType; text: string; shop?: boolean }) {
  const { l } = usePack();
  return (
    <div className="tp-box tp-stack tp-center tp-none">
      <I size={36} /><p className="tp-muted">{text}</p>
      {shop && <PackLink to="/products" className="tp-btn tp-btn-solid">{l('Start shopping', 'ابدأ التسوق')}</PackLink>}
    </div>
  );
}

function Loaded({ o, children }: { o: Orders; children: (list: StorefrontCustomerOrderRow[]) => React.ReactNode }) {
  const { l } = usePack();
  if (o.failed) return <p><span className="tp-err">{l('Could not load your orders.', 'تعذر تحميل طلباتك.')}</span> <button type="button" className="tp-link" onClick={o.retry}>{l('Retry', 'إعادة المحاولة')}</button></p>;
  if (!o.orders) return <p className="tp-muted">{l('Loading…', 'جارٍ التحميل…')}</p>;
  return o.orders.length ? <>{children(o.orders)}</> : <Empty shop icon={Package} text={l('You have no orders yet.', 'لا توجد لديك طلبات بعد.')} />;
}

function PackTracking({ shop }: { shop: Shop }) {
  const { l } = usePack();
  const o = useOrders(shop);
  const m = memoFor(shop.storeId);
  const [q, setQ] = useState(m.track);
  const [pick, setPick] = useState(m.track);
  return (
    <Page title={l('Track order', 'تتبع الطلب')} narrow>
      <Loaded o={o}>{(list) => {
        const hit = pick ? list.find((x) => num(x.order_number) === num(pick)) : list[0];
        return (
          <>
            <form className="tp-inline" onSubmit={(e) => { e.preventDefault(); setPick(q.trim()); }}>
              <input dir="ltr" maxLength={40} value={q} placeholder={l('Order number', 'رقم الطلب')} aria-label={l('Order number', 'رقم الطلب')} onChange={(e) => setQ(e.target.value)} />
              <button type="submit" className="tp-btn tp-btn-solid">{l('Track', 'تتبع')}</button>
            </form>
            {list.length > 1 && <div className="tp-chips">{list.slice(0, 8).map((x) => <button type="button" key={x.id} aria-pressed={x === hit} onClick={() => { setQ(x.order_number); setPick(x.order_number); }}>{tag(x.order_number)}</button>)}</div>}
            {hit ? <OrderView o={hit} /> : <p role="alert" className="tp-err">{l('This order is not in your account.', 'هذا الطلب غير موجود في حسابك.')}</p>}
          </>
        );
      }}</Loaded>
    </Page>
  );
}

function Details({ shop }: { shop: Shop }) {
  const { l } = usePack();
  const user = shop.user!;
  const [f, setF] = useState({ name: user.name, phone: user.phone, city: user.city || '' });
  const [state, setState] = useState<'' | 'busy' | 'ok' | 'bad'>('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === 'busy') return;
    setState('busy');
    try {
      shop.update({ ...user, ...await (shop.trial ? f : myProfile(shop.storeId, f)) });
      setState('ok');
    } catch (x: any) {
      if (x?.status === 401) shop.logout();
      setState('bad');
    }
  };
  const input = (k: keyof typeof f, label: string, more: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="tp-field">{label}<input value={f[k]} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setState(''); }} {...more} /></label>
  );
  return (
    <form className="tp-box tp-stack tp-gap" onSubmit={save}>
      <div className="tp-fields">
        {input('name', l('Full name', 'الاسم الكامل'), { required: true, minLength: 2, maxLength: 120, autoComplete: 'name' })}
        {input('phone', l('Mobile number', 'رقم الجوال'), { type: 'tel', dir: 'ltr', maxLength: 20, pattern: '[+0-9 \\(\\)\\-]{9,20}', autoComplete: 'tel', placeholder: '05xxxxxxxx' })}
        <label className="tp-field">{l('Email', 'البريد الإلكتروني')}<input dir="ltr" readOnly value={user.email} /></label>
        {input('city', l('City', 'المدينة'), { maxLength: 80, autoComplete: 'address-level2' })}
      </div>
      {state === 'ok' && <p role="status" className="tp-ok">{l('Your details are saved.', 'تم حفظ بياناتك.')}</p>}
      {state === 'bad' && <p role="alert" className="tp-err">{l('Could not save. Check your name and mobile number.', 'تعذر الحفظ. تحقق من الاسم ورقم الجوال.')}</p>}
      <button type="submit" className="tp-btn tp-btn-solid" disabled={state === 'busy'}>{state === 'busy' ? l('Saving…', 'جارٍ الحفظ…') : l('Save changes', 'حفظ التغييرات')}</button>
    </form>
  );
}

function Rewards({ shop, cards }: { shop: Shop; cards: StorefrontCustomerGiftCardRow[] }) {
  const { l, money, act } = usePack();
  const sub = cartTotal(shop.cart);
  const { coupon, off, box } = useCoupon(shop, sub);
  return (
    <>
      <div className="tp-box tp-stack">
        <h2>{l('Coupon code', 'رمز الخصم')}</h2>
        {sub > 0 ? box : <p className="tp-muted">{l('Add products to your cart to use a coupon.', 'أضف منتجات إلى السلة لاستخدام رمز الخصم.')}</p>}
        {coupon && <div className="tp-row"><span className="tp-ok">{l('You save', 'توفر')} {money(off)}</span><button type="button" className="tp-btn tp-btn-solid" onClick={() => act.go('checkout')}>{l('Checkout', 'إتمام الشراء')}</button></div>}
      </div>
      <h2 className="tp-h2">{l('Gift cards', 'بطاقات الهدايا')}</h2>
      {cards.length ? cards.map((c) => <div key={c.id} className="tp-box tp-row"><b dir="ltr">{c.code}</b><span>{money(Number(c.balance))}</span></div>)
        : <Empty icon={Gift} text={l('You have no gift cards yet.', 'لا توجد لديك بطاقات هدايا بعد.')} />}
    </>
  );
}

function PackAccount({ shop }: { shop: Shop }) {
  const { l, money, store, wished, lang } = usePack();
  const status = useStatus();
  const { storeId, trial } = shop;
  const user = shop.user!;
  const o = useOrders(shop);
  const [cards, setCards] = useState<StorefrontCustomerGiftCardRow[]>([]);
  const [tab, setTab] = useState('orders');
  const [open, setOpen] = useState('');
  useEffect(() => {
    if (trial) return;
    let live = true;
    fetchStorefrontCustomerGiftCards(storeId).then((r) => live && setCards(r), () => undefined);
    return () => { live = false; };
  }, [storeId]);
  const saved = store.products.filter((p) => wished?.includes(p.id));
  const day = (d?: string | null) => (d ? new Date(d.replace(' ', 'T')).toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-GB') : '');
  const tabs: [string, React.ElementType, string][] = [
    ['orders', Package, l('My orders', 'طلباتي')], ['saved', Heart, l('Saved products', 'المنتجات المحفوظة')],
    ['rewards', TicketPercent, l('Coupons and gifts', 'القسائم والهدايا')], ['details', UserRound, l('My details', 'بياناتي')],
  ];
  const stats: [string, string, number | string][] = [
    ['orders', tabs[0][2], o.orders?.length ?? '—'], ['saved', tabs[1][2], saved.length], ['rewards', l('Gift cards', 'بطاقات الهدايا'), cards.length],
    ...(user.loyaltyPoints > 0 ? [['rewards', l('Reward points', 'نقاط المكافآت'), user.loyaltyPoints] as [string, string, number]] : []),
  ];
  return (
    <section className="tp-section tp-page tp-acct">
      <div className="tp-wrap tp-stack tp-gap">
        {trial && <p className="tp-muted tp-small">{l('This is a preview. Real orders and gift cards appear once the theme is active on a store.', 'هذه معاينة. تظهر الطلبات وبطاقات الهدايا الفعلية بعد تفعيل القالب في المتجر.')}</p>}
        <header className="tp-acct-head">
          <span className="tp-acct-pic">{user.avatarUrl ? <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" /> : (user.name || user.email).charAt(0).toUpperCase()}</span>
          <div className="tp-grow"><h1>{l(`Hello, ${user.name}`, `مرحباً، ${user.name}`)}</h1><p className="tp-muted"><bdi>{user.email}</bdi></p></div>
          <button type="button" className="tp-btn tp-btn-outline" onClick={shop.logout}><LogOut size={17} />{l('Sign out', 'تسجيل الخروج')}</button>
        </header>
        <div className="tp-stats">{stats.map(([id, label, n]) => <button type="button" key={label} className="tp-box" onClick={() => setTab(id)}><b>{n}</b><span className="tp-muted tp-small">{label}</span></button>)}</div>
        <div className="tp-acct-in">
          <nav role="tablist">{tabs.map(([id, I, label]) => <button type="button" role="tab" key={id} aria-selected={tab === id} onClick={() => setTab(id)}><I size={18} />{label}</button>)}</nav>
          <div key={tab} role="tabpanel" className="tp-stack tp-enter">
            {tab === 'orders' && <Loaded o={o}>{(list) => list.map((x) => (
              <React.Fragment key={x.id}>
                <button type="button" className="tp-box tp-row tp-order" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? '' : x.id)}>
                  <span>{tag(x.order_number)}<small className="tp-muted">{day(x.order_date)}</small></span>
                  <span className="tp-badge">{status(x).label}</span><b>{money(Number(x.total_amount))}</b><ChevronDown size={18} />
                </button>
                {open === x.id && <div className="tp-enter"><OrderView o={x} /></div>}
              </React.Fragment>
            ))}</Loaded>}
            {tab === 'saved' && (saved.length ? <ProductGrid list={saved} columns={3} /> : <Empty shop icon={Heart} text={l('No saved products yet.', 'لا توجد منتجات محفوظة بعد.')} />)}
            {tab === 'rewards' && <Rewards shop={shop} cards={cards} />}
            {tab === 'details' && <Details shop={shop} />}
          </div>
        </div>
      </div>
    </section>
  );
}

const VIEWS: Record<string, React.FC<{ shop: Shop }>> = { cart: PackCart, checkout: PackCheckout, thank_you: PackThanks, tracking: PackTracking, profile: PackAccount };
/** Only the cart is open to guests. */
export default function PackOrders({ page, shop }: { page: string; shop: Shop }) {
  const View = VIEWS[page] || PackCart;
  if (View !== PackCart && !shop.user) return <PackSignIn shop={shop} page={page} />;
  return <View key={`${page}:${shop.user?.id || ''}`} shop={shop} />;
}
import './packOrders.css';
