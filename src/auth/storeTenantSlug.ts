/**
 * Lifetime tenant slug ↔ store_id helpers (KSA multi-store).
 *
 * Law:
 * - Apex `mieraf-ksa.com` only → coffee flagship (public default).
 * - `{slug}.souq-point.com` → that merchant (Cloud hosting; API stays central).
 * - `{slug}.mieraf-ksa.com` → existing merchant fallback (never coffee via includes('mieraf')).
 * - Merchant `/admin` session.storeId wins over host default.
 * - New merchants: id `store-{slug}` · URL `?store={slug}` · subdomain `{slug}.souq-point.com`.
 */

import { CENTRAL_HOST, merchantSubdomainSlug, normalizeHostname } from '../services/domainRoutingService';

const FLAGSHIP_ID_TO_SLUG: Record<string, string> = {
  'store-1': 'flowers',
  'store-coffee': 'coffee',
  'store-bleco': 'car',
  'store-souq-default': 'souq-default',
  'store-ahadstore': 'ahadstore',
};

const FLAGSHIP_SLUG_TO_ID: Record<string, string> = {
  flowers: 'store-1',
  hadaya: 'store-1',
  giftshop: 'store-1',
  makkah: 'store-1',
  gifts: 'store-1',
  ward: 'store-1',
  'store-1': 'store-1',
  coffee: 'store-coffee',
  'store-coffee': 'store-coffee',
  roasters: 'store-coffee',
  hibrew: 'store-coffee',
  specialtycoffee: 'store-coffee',
  'coffee-store': 'store-coffee',
  car: 'store-bleco',
  cars: 'store-bleco',
  bleco: 'store-bleco',
  'store-bleco': 'store-bleco',
  tanjeed: 'store-bleco',
  alsaeedi: 'store-bleco',
  blacko: 'store-bleco',
  transport: 'store-bleco',
  'souq-default': 'store-souq-default',
  'store-souq-default': 'store-souq-default',
  ahadstore: 'store-ahadstore',
  'store-ahadstore': 'store-ahadstore',
  ahad: 'store-ahadstore',
};

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** Admin / login URL slug for any store_id (flagship aliases + generic store-{slug}). */
export function adminSlugFromStoreId(storeId: string | null | undefined): string {
  const sid = String(storeId || '')
    .trim()
    .toLowerCase();
  if (!sid) return '';
  if (FLAGSHIP_ID_TO_SLUG[sid]) return FLAGSHIP_ID_TO_SLUG[sid];
  if (sid.startsWith('store-')) {
    const rest = sid.slice('store-'.length);
    return SLUG_RE.test(rest) ? rest : '';
  }
  return SLUG_RE.test(sid) ? sid : '';
}

/**
 * Resolve ?store= / subdomain slug → canonical store_id.
 * Unknown clean slug → `store-{slug}` (new merchant provision path).
 */
export function storeIdFromAdminSlug(param: string | null | undefined): string | null {
  const p = String(param || '')
    .toLowerCase()
    .trim();
  if (!p) return null;
  if (FLAGSHIP_SLUG_TO_ID[p]) return FLAGSHIP_SLUG_TO_ID[p];
  if (p.startsWith('store-')) return p;
  if (SLUG_RE.test(p)) return `store-${p}`;
  return null;
}

/** True only for central apex (coffee public host) — never subdomain. */
export function isCentralApexHost(hostname: string | null | undefined): boolean {
  const h = normalizeHostname(String(hostname || ''));
  return h === CENTRAL_HOST || h === `www.${CENTRAL_HOST}`;
}

/**
 * Hostname → login/admin store slug.
 * Order: dedicated flagship hosts → central subdomain → apex coffee.
 * Banned: host.includes('mieraf') (matches ahadstore.mieraf-ksa.com).
 */
export function resolveTenantSlugFromHostname(hostname: string | null | undefined): string {
  const host = normalizeHostname(String(hostname || ''));
  if (!host) return '';

  if (host.includes('giftshop') || host.includes('makkahfresh') || host === 'giftshop-sa.com') {
    return 'flowers';
  }
  if (host.includes('tanjeed') || host.includes('bleco') || host.includes('alsaeedi')) {
    return 'car';
  }
  if (host.includes('hibrew') || host.startsWith('coffee.')) {
    return 'coffee';
  }

  const centralSlug = merchantSubdomainSlug(host);
  if (centralSlug) return centralSlug;

  if (isCentralApexHost(host)) return 'coffee';

  return '';
}

/** Soft-nav admin home for a store session. */
export function adminDashboardHref(storeId: string | null | undefined, tab = 'dashboard'): string {
  const slug = adminSlugFromStoreId(storeId);
  const t = String(tab || 'dashboard').trim() || 'dashboard';
  return slug ? `/admin?store=${encodeURIComponent(slug)}&tab=${encodeURIComponent(t)}` : `/admin?tab=${encodeURIComponent(t)}`;
}

/** Store login href pinned to tenant. */
export function storeLoginHref(storeIdOrSlug: string | null | undefined): string {
  const raw = String(storeIdOrSlug || '').trim();
  if (!raw) return '/store/login';
  const slug = raw.startsWith('store-') ? adminSlugFromStoreId(raw) : raw.toLowerCase();
  return slug ? `/store/login?store=${encodeURIComponent(slug)}` : '/store/login';
}
