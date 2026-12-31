/**
 * Master Admin host lock.
 * Live: https://www.souq-point.com/master/login (proxied by the websouq Next.js app from central).
 * mieraf-ksa.com (coffee merchant domain) stays allowed only as the hidden proxy origin.
 * Flowers (giftshop-sa.com) and other store hosts must NOT serve /master*.
 */

const SOUQ_POINT_ORIGIN = 'https://www.souq-point.com';
const SOUQ_POINT_HOST = 'souq-point.com';

const ALLOWED_HOSTS = new Set([SOUQ_POINT_HOST, 'mieraf-ksa.com', 'localhost', '127.0.0.1']);

function normalizeHost(hostname?: string | null): string {
  return String(hostname || '')
    .toLowerCase()
    .replace(/^www\./, '')
    .trim();
}

/** True when this browser host may render Master Admin UI. */
export function isMasterAdminHost(hostname?: string | null): boolean {
  const host = normalizeHost(hostname);
  if (ALLOWED_HOSTS.has(host)) return true;
  // Local LAN only — never treat store production hosts as Master.
  return /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host);
}

/** True on the souq-point apex, where `/` belongs to the marketing site. */
export function isSouqPointApex(): boolean {
  return typeof window !== 'undefined' && normalizeHost(window.location.hostname) === SOUQ_POINT_HOST;
}

/** True on /master and /master/* — Master Admin never loads Clerk. */
export function isMasterAdminPath(pathname?: string | null): boolean {
  const path = String(
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : ''),
  )
    .toLowerCase()
    .split('?')[0]
    .replace(/\/+$/, '') || '/';
  return path === '/master' || path.startsWith('/master/');
}

/** Hard navigation to Master on souq-point.com (cross-host). */
export function redirectToCentralMaster(pathAndSearch = '/master/login'): void {
  if (typeof window === 'undefined') return;
  const path = pathAndSearch.startsWith('/') ? pathAndSearch : `/${pathAndSearch}`;
  const target = `${SOUQ_POINT_ORIGIN}${path}`;
  if (window.location.href === target) return;
  window.location.replace(target);
}
