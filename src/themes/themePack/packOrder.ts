import type { AuthUser, CartItem, ProductItem } from '../souqSelia/types/theme';
import type { StorefrontBankAccount } from '../../api/tenantApi';
import { readSfToken } from '../../auth/sfCustomerSession';
import type { BiText } from './themePackSchema';

export type Placed = { id: string; number: string; phone: string; total: number; pay: string; bank: StorefrontBankAccount | null; proofFailed: boolean };
/** Live cart and customer state of one store. Absent in the Master preview. */
export type Shop = {
  storeId: string; cart: CartItem[]; qty: (id: string, d: number) => void; clear: () => void; catalog: ProductItem[];
  user: AuthUser | null; signIn: (token: string, u: AuthUser) => void; update: (u: AuthUser) => void; logout: () => void;
  /** Master preview: nothing is sent or saved. */
  trial?: boolean;
};
type Profile = { name: string; phone: string; city: string };

/** Reads, or saves, the signed-in customer's profile. Fails with 401 once the session has ended. */
export async function myProfile(storeId: string, save?: Profile): Promise<Partial<AuthUser>> {
  const { apiFetch } = await import('../../api/client');
  const { data } = await apiFetch<{ data: Profile & { points: number; email: string } }>('/storefront/customers/me', {
    method: 'POST', storeId, skipAuth: true, body: { ...save, save: Boolean(save), store_id: storeId, customer_token: readSfToken(storeId) },
  });
  return { name: data.name, email: data.email, phone: data.phone, city: data.city, loyaltyPoints: data.points };
}

/** Kept while the customer moves between cart, checkout and tracking. */
const memo = { storeId: '', coupon: '', placed: null as Placed | null, track: '' };
export function memoFor(storeId: string) {
  if (memo.storeId !== storeId) Object.assign(memo, { storeId, coupon: '', placed: null, track: '' });
  return memo;
}

/** Cart lines are `${productId}_${color}_${size}`; orders need the real product id. */
export function lineItem(it: CartItem, catalog: ProductItem[], lang: 'en' | 'ar') {
  const p = catalog.find((c) => c.id === it.productId) || catalog.filter((c) => it.id.startsWith(`${c.id}_`)).sort((a, b) => b.id.length - a.id.length)[0];
  const note = p && it.id.length > p.id.length + 2 ? it.subtitle[lang] || it.subtitle.en : '';
  const options = it.chosen || (note ? { [lang === 'ar' ? 'الخيارات' : 'Options']: note } : undefined);
  return {
    product_id: it.productId || p?.id || it.id, name: it.title[lang] || it.title.en, quantity: it.qty, price: it.priceSar, image_url: it.image,
    variation_id: it.variation, selected_options: options && Object.keys(options).length ? options : undefined,
  };
}
export const lineNote = (it: CartItem, lang: 'en' | 'ar') => (it.chosen ? Object.values(it.chosen).join(' · ') : it.subtitle?.[lang] || '');
export const cartTotal = (cart: CartItem[]) => cart.reduce((s, i) => s + i.priceSar * i.qty, 0);

type Quote = { matched_zone: any; calculated_shipping_fee: number; available_methods: any[] };
export type Ship = { id: string; name: BiText; fee: number; eta: string; cod: boolean; pickup: boolean };

/** The zone rate for the city comes first; other methods stay selectable. Free methods are never preselected over paid ones. */
export function shipChoices({ matched_zone: z, calculated_shipping_fee: fee, available_methods: list }: Quote): Ship[] {
  const methods: Ship[] = list.map((m) => ({ id: m.id, name: { en: m.name, ar: m.name_ar || m.name }, fee: m.fee, eta: m.estimated_delivery || '', cod: m.is_cod_allowed !== false, pickup: m.type === 'local_pickup' }));
  if (z) {
    const zone: Ship = { id: 'zone', name: { en: 'Standard delivery', ar: 'التوصيل العادي' }, fee, eta: z.estimated_delivery || '', cod: z.cod_available !== false, pickup: false };
    return [zone, ...methods.filter((m) => !m.id.startsWith('zone:'))];
  }
  const rank = (m: Ship) => (m.pickup ? 2 : m.fee > 0 ? 0 : 1);
  return methods.sort((a, b) => rank(a) - rank(b) || a.fee - b.fee);
}
