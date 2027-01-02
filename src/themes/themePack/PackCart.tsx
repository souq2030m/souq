import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import type { AuthUser, CartItem } from '../souqSelia/types/theme';
import { lineNote, type Shop } from './packOrder';
import { PackLink, Page, realImage, usePack, type BuyOptions, type PackProduct } from './packUi';

export const cartLine = (p: Pick<PackProduct, 'id' | 'title' | 'price' | 'image'>, o: BuyOptions, fallback = { en: '', ar: '' }): Omit<CartItem, 'qty'> => {
  const note = [o.color, o.size].filter(Boolean).join(' · ');
  return {
    id: `${p.id}_${o.color ?? ''}_${o.size ?? ''}`, productId: p.id, title: p.title, subtitle: note ? { en: note, ar: note } : fallback,
    priceSar: o.price ?? p.price, image: o.image || p.image, variation: o.variation, chosen: o.chosen,
  };
};

let pressed: Element | null = null;
export const press = (el: Element | null) => { pressed = el; };

/** Sends a copy of the product photo from the pressed button into the cart icon. */
function fly(root: HTMLElement, from: Element | null, image: string) {
  const icon = root.querySelector<HTMLElement>('.tp-cart-icon');
  if (!icon || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const bump = () => icon.animate({ scale: ['1', '1.35', '.9', '1'], rotate: ['0deg', '-12deg', '8deg', '0deg'] }, { duration: 500, easing: 'ease-out' });
  const to = icon.getBoundingClientRect();
  if (!from?.isConnected) return void bump();
  const a = from.getBoundingClientRect();
  const dot = document.createElement(image ? 'img' : 'span');
  if (image) (dot as HTMLImageElement).src = image;
  dot.className = 'tp-fly';
  dot.style.left = `${a.left + a.width / 2 - 28}px`;
  dot.style.top = `${a.top + a.height / 2 - 28}px`;
  root.appendChild(dot);
  const x = to.left + to.width / 2 - (a.left + a.width / 2);
  const y = Math.max(to.top + to.height / 2, -40) - (a.top + a.height / 2);
  const run = dot.animate([
    { transform: 'translate(0,0) scale(.6)', opacity: 0.6 },
    { transform: `translate(${x * 0.45}px,${y * 0.45 - 90}px) scale(1.1)`, opacity: 1 },
    { transform: `translate(${x}px,${y}px) scale(.25)`, opacity: 0.7 },
  ], { duration: 750, easing: 'cubic-bezier(.5,0,.5,1)' });
  run.onfinish = run.oncancel = () => { dot.remove(); bump(); };
}

type Added = { line: Omit<CartItem, 'qty'>; qty: number; n: number };

/** Cart for the current view. Without a live store it keeps a trial cart and customer in memory. */
export function usePackCart(shop: Shop | undefined, root: React.RefObject<HTMLDivElement | null>) {
  const [trial, setTrial] = useState<CartItem[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const last = useRef(0);
  const [added, setAdded] = useState<Added | null>(null);
  const cart = shop ? shop.cart : trial;
  const qty = shop ? shop.qty : (id: string, d: number) => setTrial((c) => c.map((i) => (i.id === id ? { ...i, qty: i.qty + d } : i)).filter((i) => i.qty > 0));
  const add = (line: Omit<CartItem, 'qty'>, n = 1) => {
    if (!shop) setTrial((c) => (c.some((i) => i.id === line.id) ? c.map((i) => (i.id === line.id ? { ...i, qty: i.qty + n } : i)) : [...c, { ...line, qty: n }]));
    if (root.current && Date.now() - last.current > 300) fly(root.current, pressed, realImage(line.image));
    last.current = Date.now();
    setAdded({ line, qty: n, n: Date.now() });
  };
  const orders: Shop = shop || { trial: true, storeId: '', cart, qty, clear: () => setTrial([]), catalog: [], user, signIn: (_, u) => setUser(u), update: setUser, logout: () => setUser(null) };
  return { cart, qty, add, orders, guest: !orders.user, added, close: () => setAdded(null), count: cart.reduce((s, i) => s + i.qty, 0) };
}

export function AddedNote({ added, close }: { added: Added; close: () => void }) {
  const { t, l, act, money } = usePack();
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold) return;
    const id = window.setTimeout(close, 6000);
    return () => window.clearTimeout(id);
  }, [added.n, hold]);
  const go = (r: string) => { close(); act.go(r); };
  const { line, qty } = added;
  return (
    <div className="tp-dock"><div className="tp-added" role="status" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <div className="tp-row"><b><CheckCircle2 size={18} />{l('Added to cart', 'تمت الإضافة إلى السلة')}</b>
        <button type="button" className="tp-icon" aria-label={l('Close', 'إغلاق')} onClick={close}><X size={18} /></button></div>
      <div className="tp-added-item">
        {realImage(line.image) && <img src={line.image} alt="" width={64} height={64} />}
        <div><p>{t(line.title)}</p><span className="tp-muted">{qty} × {money(line.priceSar)}</span></div>
      </div>
      <div className="tp-buy">
        <button type="button" className="tp-btn tp-btn-outline" onClick={() => go('cart')}>{l('View cart', 'عرض السلة')}</button>
        <button type="button" className="tp-btn tp-btn-solid" onClick={() => go('checkout')}>{l('Checkout', 'إتمام الشراء')}</button>
      </div>
    </div></div>
  );
}


export function CartLines({ cart, qty }: { cart: CartItem[]; qty: (id: string, d: number) => void }) {
  const { l, t, money, lang } = usePack();
  return (
    <div className="tp-stack">
      {cart.map((it) => (
        <div key={it.id} className="tp-line">
          <span className="tp-thumb">{realImage(it.image) && <img src={it.image} alt="" width={88} height={88} loading="lazy" />}</span>
          <div><strong>{t(it.title)}</strong><p className="tp-muted">{lineNote(it, lang)}</p><p>{money(it.priceSar)}</p></div>
          <div className="tp-qty">
            <button type="button" className="tp-icon" aria-label={l('Decrease', 'إنقاص')} onClick={() => qty(it.id, -1)}><Minus size={15} /></button>
            <output>{it.qty}</output>
            <button type="button" className="tp-icon" aria-label={l('Increase', 'زيادة')} onClick={() => qty(it.id, 1)}><Plus size={15} /></button>
          </div>
          <button type="button" className="tp-icon" aria-label={l('Remove', 'إزالة')} onClick={() => qty(it.id, -it.qty)}><Trash2 size={17} /></button>
        </div>
      ))}
    </div>
  );
}

export function EmptyCart() {
  const { l } = usePack();
  return <div className="tp-empty tp-stack"><p className="tp-muted">{l('Your cart is empty.', 'سلة التسوق فارغة.')}</p><PackLink to="/products" className="tp-btn tp-btn-solid">{l('Start shopping', 'ابدأ التسوق')}</PackLink></div>;
}
