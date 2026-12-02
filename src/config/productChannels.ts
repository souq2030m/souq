/**
 * Central product sales-channel registry (store catalog).
 * Add a channel here once — filters, editors, and product payloads reuse it.
 * Per-store connection still gates live publish; this list is the catalog of known channels.
 */

export type ProductChannelId = 'online_store' | 'android_app' | 'ios_app';

export interface ProductChannelDef {
  id: ProductChannelId;
  /** Stable filter / storage value used in product.salesChannels */
  value: string;
  labelEn: string;
  labelAr: string;
  /** When false, UI may show as “Not available” until wired */
  available: boolean;
}

export const PRODUCT_CHANNELS: readonly ProductChannelDef[] = [
  {
    id: 'online_store',
    value: 'Online Store',
    labelEn: 'Online Store',
    labelAr: 'المتجر الإلكتروني',
    available: true,
  },
  {
    id: 'android_app',
    value: 'Android App',
    labelEn: 'Android App',
    labelAr: 'تطبيق أندرويد',
    available: true,
  },
  {
    id: 'ios_app',
    value: 'App Store',
    labelEn: 'App Store',
    labelAr: 'متجر التطبيقات',
    available: true,
  },
] as const;

const CHANNEL_ALIASES: Record<string, ProductChannelId> = {
  'online store': 'online_store',
  online: 'online_store',
  web: 'online_store',
  'android app': 'android_app',
  android: 'android_app',
  'app store': 'ios_app',
  ios: 'ios_app',
  'ios app': 'ios_app',
  iphone: 'ios_app',
  apple: 'ios_app',
};

export function getProductChannelLabel(value: string, isAr: boolean): string {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const key = raw.toLowerCase();
  const byId = PRODUCT_CHANNELS.find((c) => c.id === key || c.value.toLowerCase() === key);
  if (byId) return isAr ? byId.labelAr : byId.labelEn;
  const aliasId = CHANNEL_ALIASES[key];
  if (aliasId) {
    const c = PRODUCT_CHANNELS.find((x) => x.id === aliasId);
    if (c) return isAr ? c.labelAr : c.labelEn;
  }
  return raw;
}

export function listAvailableProductChannels(): ProductChannelDef[] {
  return PRODUCT_CHANNELS.filter((c) => c.available);
}

/** Keep only catalog channels. Dropped social shops fall back to Online Store. */
export function normalizeProductSalesChannels(raw: unknown): string[] {
  const allowed = new Set(listAvailableProductChannels().map((c) => c.value));
  const list = Array.isArray(raw) ? raw.map((v) => String(v)) : [];
  const kept = list.filter((v) => allowed.has(v));
  return kept.length > 0 ? kept : ['Online Store'];
}

export function listAllProductChannels(): readonly ProductChannelDef[] {
  return PRODUCT_CHANNELS;
}
