/**
 * Lean fetch wrapper for Laravel API (Hostinger).
 * Empty / disabled env → mock mode in TenantContext.
 * All thrown errors are user-friendly (EN/AR) — never raw SQL/HTTP dumps.
 */

import { renewLifetimeToken } from '../auth/renewSession';
import { getAuthToken } from '../auth/session';
import { friendlyHttpError, resolveFriendlyLocale, toUserFriendlyError } from '../utils/userFriendlyError';

/** Central Hostinger MySQL API — ALL tenants (flowers + coffee + bleco + new 20/40/100). */
export const CENTRAL_LIVE_API = 'https://mieraf-ksa.com/api';

export function getApiBase(): string {
  // LIFETIME: tenant subdomains ({slug}.mieraf-ksa.com) must NEVER use relative /api.
  // Their docroot /api can fall to SQLite → "Store not found" / empty catalog (souq-default).
  // Giftshop dedicated host /api currently empty-500 — OTP/login/theme must use central MySQL.
  // Check host BEFORE VITE_API_URL so a baked `/api` env cannot poison live hosts.
  if (typeof window !== 'undefined') {
    const h = window.location.hostname.toLowerCase();
    if (/\.mieraf-ksa\.com$/.test(h) && h !== 'www.mieraf-ksa.com' && h !== 'mieraf-ksa.com') {
      return CENTRAL_LIVE_API;
    }
    if (h === 'souq-point.com' || h === 'www.souq-point.com' || /\.souq-point\.com$/.test(h)) {
      return CENTRAL_LIVE_API;
    }
    if (/giftshop-sa\.com$/i.test(h)) {
      return CENTRAL_LIVE_API;
    }
  }
  const url = import.meta.env.VITE_API_URL as string | undefined;
  if (url && String(url).trim() !== '') {
    return String(url).replace(/\/$/, '');
  }
  return '/api';
}

/** API live when explicitly enabled or a base URL is configured. */
export function isApiEnabled(): boolean {
  if (import.meta.env.VITE_USE_API === 'true') {
    return true;
  }
  if (import.meta.env.VITE_API_URL && String(import.meta.env.VITE_API_URL).trim()) {
    return true;
  }
  // Hostinger production SPA shares origin with /api — never run storefront in mock-only mode.
  if (import.meta.env.PROD && typeof window !== 'undefined') {
    return true;
  }
  return false;
}

function joinUrl(base: string, path: string): string {
  const b = base.replace(/\/$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${b}${p}`;
}

function extractBodyMessage(json: unknown): string | null {
  if (!json || typeof json !== 'object') return null;
  const obj = json as Record<string, unknown>;
  const loc = resolveFriendlyLocale();
  const localized = loc === 'ar' ? obj.message_ar : obj.message_en;
  if (typeof localized === 'string' && localized.trim()) return localized.trim();
  if (obj.errors && typeof obj.errors === 'object' && obj.errors !== null) {
    const first = Object.values(obj.errors as Record<string, unknown>)[0];
    if (Array.isArray(first) && typeof first[0] === 'string') return first[0];
    if (typeof first === 'string') return first;
  }
  if (typeof obj.message === 'string' && obj.message) return obj.message;
  if (typeof obj.error === 'string' && obj.error) return obj.error;
  return null;
}

export type ApiFetchOptions = {
  method?: string;
  body?: unknown;
  storeId?: string;
  portal?: 'master' | 'store';
  /** Skip bearer (login endpoints). */
  skipAuth?: boolean;
  /** Extra request headers (e.g. X-Sf-Customer-Id for storefront login gate). */
  headers?: Record<string, string>;
  /** Internal: one silent token renew after 401. Never logs the admin out. */
  authRetried?: boolean;
  /** Override default abort timeout (ms). AI image gen needs ~120s. */
  timeoutMs?: number;
  /** Absolute API origin override (e.g. live Hostinger when local :8010 MySQL hangs). */
  baseUrl?: string;
  /** GET optional module — return null on 404 instead of throwing (empty store / route lag). */
  allowNotFound?: boolean;
  /** Internal: already retried giftshop 500 → central. */
  giftshopRetried?: boolean;
};

/** Live Hostinger API for any store_id (shared DB; giftshop /api gateway was empty-500). */
export function liveApiBaseForStore(_storeId?: string): string {
  return CENTRAL_LIVE_API;
}

/**
 * Pick the API origin that owns this store's MySQL rows.
 * DEV Vite proxies /api → giftshop by default (coffee orders = 0 there).
 * PROD: never read coffee/bleco from giftshop SQLite or flowers from central by mistake.
 */
export function resolveApiBaseForStore(storeId?: string, override?: string): string {
  if (override) return override.replace(/\/$/, '');
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    const onGiftshop = /giftshop-sa\.com$/i.test(host);
    const onMierafApex = host === 'mieraf-ksa.com' || host === 'www.mieraf-ksa.com';
    const onMierafSubdomain = /\.mieraf-ksa\.com$/i.test(host) && !onMierafApex;
    const onSouqPoint = host === 'souq-point.com' || host === 'www.souq-point.com' || /\.souq-point\.com$/i.test(host);
    // OTP/login often omit storeId — still must not hit dead giftshop same-origin /api.
    if (onGiftshop || onMierafSubdomain || onSouqPoint) return CENTRAL_LIVE_API;
  }

  const base = getApiBase();
  if (!storeId) return base;
  const live = liveApiBaseForStore(storeId);
  if (typeof window === 'undefined') return base;

  const host = window.location.hostname.toLowerCase();
  const onMierafApex = host === 'mieraf-ksa.com' || host === 'www.mieraf-ksa.com';

  // Only relative/local — never treat https://mieraf-ksa.com/api as "relative"
  const relativeOrLocal =
    base === '/api' ||
    base === 'api' ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api$/i.test(base);

  if (relativeOrLocal) {
    if (import.meta.env.DEV) return live;
    if (!onMierafApex) return live;
  }
  return base;
}

/**
 * Absolute live Hostinger only when VITE_API_URL is already a full live URL.
 * Default DEV uses Vite `/api` proxy (see vite.config → VITE_API_PROXY_TARGET).
 */
export function preferLiveApiInDev(): boolean {
  if (!import.meta.env.DEV) return false;
  const base = getApiBase();
  return /^https?:\/\//i.test(base) && /giftshop-sa|mieraf-ksa/i.test(base);
}

/** Structured API failure — preserves business `code` + payload for UI handling. */
export class ApiRequestError extends Error {
  status: number;
  code?: string;
  payload?: unknown;

  constructor(message: string, status: number, code?: string, payload?: unknown) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

const GET_MEMORY_TTL_MS = 45_000;
/** Coalesce identical admin GETs longer — cuts dashboard refetch storms on tab switch. */
/** Hostinger catalog/list can be slow on flowers host; fail faster than soft UX hang. */
const GET_TIMEOUT_MS = 12_000;
/** Theme / page writes on Hostinger often need >25s; keep default under soft UX limit. */
const WRITE_TIMEOUT_MS = 45_000;
/** Local php -S messaging router is single-threaded; queued WhatsApp Center GETs exceed 12s. */
const MESSAGING_TIMEOUT_MS = 30_000;

type MemHit = { at: number; data: unknown };
const getMemory = new Map<string, MemHit>();
const getInflight = new Map<string, Promise<unknown>>();

/** Drop short-lived GET coalescing so the next read hits MySQL (memory + in-flight). */
export function invalidateApiGetCache(storeId?: string): void {
  if (!storeId) {
    getMemory.clear();
    getInflight.clear();
    return;
  }
  const needle = storeId;
  for (const key of [...getMemory.keys()]) {
    if (key.includes(needle)) getMemory.delete(key);
  }
  // Clear in-flight GETs too — otherwise a pre-write request can finish after
  // POST and overwrite fresh UI state (e.g. newly created manual orders vanish).
  for (const key of [...getInflight.keys()]) {
    if (key.includes(needle)) getInflight.delete(key);
  }
}

function getCacheKey(method: string, url: string, storeId: string | undefined, token: string | null): string {
  return `${method}|${storeId || ''}|${token ? token.slice(-10) : ''}|${url}`;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { method = 'GET', body, storeId, portal, skipAuth, authRetried, headers: extraHeaders } = options;
  const methodUp = method.toUpperCase();
  const isGet = methodUp === 'GET';
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(extraHeaders && typeof extraHeaders === 'object' ? extraHeaders : {}),
  };
  // Do NOT send Expires/Pragma on cross-origin writes — Hostinger gateway CORS
  // allow-list rejects them (preflight → Failed to fetch / "Unable to connect").
  if (!isGet) {
    headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
  }
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  // Master Admin APIs always send X-Portal (Gemini/SEO/Control Center). Missing → 403.
  const resolvedPortal =
    portal ?? (path.startsWith('/master/') || path.startsWith('/platform/') ? 'master' : undefined);
  if (resolvedPortal === 'master') {
    headers['X-Portal'] = 'master';
  } else if (storeId) {
    headers['X-Store-Id'] = storeId;
  }

  const isPublicEndpoint =
    Boolean(skipAuth) ||
    path.startsWith('/storefront') ||
    // Guest checkout must quote zone fees without Sanctum (POST, not only GET /shipping).
    path === '/shipping/calculate' ||
    path.startsWith('/shipping/calculate?') ||
    path.startsWith('/health') ||
    path.startsWith('/auth/otp') ||
    path.startsWith('/auth/store/lookup') ||
    path.startsWith('/auth/forgot') ||
    path.startsWith('/auth/reset') ||
    path.startsWith('/auth/master/login') ||
    path.startsWith('/auth/store/login') ||
    path.startsWith('/webhooks') ||
    path.startsWith('/resolve-domain') ||
    path.startsWith('/whatsapp') ||
    path.startsWith('/onboarding/') ||
    path.startsWith('/platform/login-branding') ||
    path.includes('/blog/');

  const token = getAuthToken();
  // Only Sanctum PATs (`{id}|{hash}`) go on Authorization. Clerk JWT / google-sso /
  // mock tokens poison guest-readable GETs (orders/products) with 401 and empty dashboards.
  const liveSanctum =
    Boolean(token) &&
    token!.includes('|') &&
    !token!.startsWith('mock-') &&
    !token!.startsWith('clerk-') &&
    !token!.startsWith('google-sso-');
  if (liveSanctum && !skipAuth) {
    headers.Authorization = `Bearer ${token}`;
  }
  const guestReadable =
    isGet &&
    (path.startsWith('/products') ||
      path.startsWith('/categories') ||
      path.startsWith('/orders') ||
      path.startsWith('/appointments') ||
      path.startsWith('/customers') ||
      path.startsWith('/coupons') ||
      path.startsWith('/seo') ||
      path.startsWith('/reports') ||
      path.startsWith('/analytics/dashboard-home') ||
      path.includes('/store-settings') ||
      // Public storefront must read published Selia/theme JSON without Sanctum
      // (guest block here → DEFAULT fashion pack forever on giftshop/central).
      path.includes('/theme-settings') ||
      path === '/theme-settings' ||
      path.includes('/loyalty/overview') ||
      path.startsWith('/domains') ||
      path.startsWith('/shipping') ||
      path.startsWith('/warehouses') ||
      path.startsWith('/stock-movements') ||
      path.startsWith('/notifications/deliveries') ||
      path.startsWith('/payments/transactions') ||
      path.startsWith('/couriers/shipments') ||
      path.startsWith('/customer-activities') ||
      path.startsWith('/delivery-drivers') ||
      path.startsWith('/studio-designs') ||
      path.startsWith('/google/'));
  if (!isPublicEndpoint && !guestReadable && !liveSanctum) {
    throw new Error(toUserFriendlyError('No active backend API session (mock/guest mode).'));
  }

  if (!isGet) {
    invalidateApiGetCache(storeId);
  }

  const isLocalDevMessagingApi =
    import.meta.env.DEV &&
    !options.baseUrl &&
    (path.startsWith('/whatsapp-center') ||
      path.startsWith('/sms-center') ||
      path.startsWith('/email-center') ||
      path.startsWith('/whatsapp/'));

  let requestUrl = isLocalDevMessagingApi
    ? joinUrl('/api', path)
    : joinUrl(resolveApiBaseForStore(storeId, options.baseUrl), path);
  // LIFETIME hard guard: never call {slug}.mieraf / giftshop dead /api (SQLite / empty-500).
  if (typeof window !== 'undefined') {
    const h = window.location.hostname.toLowerCase();
    const onTenantSub =
      /\.mieraf-ksa\.com$/.test(h) && h !== 'mieraf-ksa.com' && h !== 'www.mieraf-ksa.com';
    const onSouqPoint = h === 'souq-point.com' || h === 'www.souq-point.com' || /\.souq-point\.com$/.test(h);
    const onGiftshop = /giftshop-sa\.com$/i.test(h);
    if (onTenantSub || onGiftshop || onSouqPoint) {
      const apex = liveApiBaseForStore(storeId);
      if (requestUrl.startsWith('/api/') || requestUrl === '/api') {
        requestUrl = joinUrl(apex, requestUrl.replace(/^\/api/, '') || '/');
      } else {
        try {
          const u = new URL(requestUrl, window.location.origin);
          const badGiftshopApi =
            onGiftshop && /giftshop-sa\.com$/i.test(u.hostname) && u.pathname.startsWith('/api');
          const badTenantApi =
            u.hostname !== 'mieraf-ksa.com' &&
            u.hostname.endsWith('.mieraf-ksa.com') &&
            u.pathname.startsWith('/api');
          if (badGiftshopApi || badTenantApi) {
            requestUrl = joinUrl(apex, u.pathname.replace(/^\/api/, '') + u.search);
          }
        } catch {
          /* keep */
        }
      }
    }
  }
  const cacheKey = getCacheKey(methodUp, requestUrl, storeId, liveSanctum ? token : null);

  if (isGet) {
    const hit = getMemory.get(cacheKey);
    if (hit && Date.now() - hit.at < GET_MEMORY_TTL_MS) {
      return hit.data as T;
    }
    const pending = getInflight.get(cacheKey);
    if (pending) return pending as Promise<T>;
  }

  const run = async (): Promise<T> => {
    const controller = new AbortController();
    const isMessagingPath =
      path.startsWith('/whatsapp-center') ||
      path.startsWith('/sms-center') ||
      path.startsWith('/email-center') ||
      path.startsWith('/whatsapp/');
    const timeoutMs =
      typeof options.timeoutMs === 'number' && options.timeoutMs > 0
        ? options.timeoutMs
        : isMessagingPath
          ? MESSAGING_TIMEOUT_MS
          : isGet
            ? GET_TIMEOUT_MS
            : WRITE_TIMEOUT_MS;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch(requestUrl, {
        method: methodUp,
        headers,
        cache: 'no-store',
        signal: controller.signal,
        body: isFormData ? (body as FormData) : (body !== undefined ? JSON.stringify(body) : undefined),
      });
    } catch (err) {
      // Never leak raw AbortError to the console / uncaught rejection path.
      const aborted =
        (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && /abort/i.test(err.name + err.message));
      throw new Error(toUserFriendlyError(aborted ? 'timeout' : err));
    } finally {
      clearTimeout(timer);
    }

    let json: unknown = null;
    const text = await res.text();
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }

    if (!res.ok) {
      if (res.status === 404 && options.allowNotFound && isGet) {
        return null as T;
      }
      const onGiftshopHost =
        typeof window !== 'undefined' && /giftshop-sa\.com$/i.test(window.location.hostname);
      if (
        (res.status >= 500 || text === '') &&
        !options.giftshopRetried &&
        (/giftshop-sa\.com/i.test(requestUrl) || onGiftshopHost)
      ) {
        return apiFetch<T>(path, {
          ...options,
          baseUrl: CENTRAL_LIVE_API,
          giftshopRetried: true,
        });
      }
      if (res.status === 401 && !authRetried && !skipAuth && token?.includes('|')) {
        const renewed = await renewLifetimeToken();
        if (renewed) {
          return apiFetch<T>(path, { ...options, authRetried: true });
        }
      }
      // Public store-scoped GETs: Sanctum without membership → 403. Retry once guest.
      const publicGuestGet =
        isGet &&
        (path.startsWith('/categories') ||
          path.startsWith('/stores') ||
          path.startsWith('/storefront'));
      if (res.status === 403 && !skipAuth && !authRetried && publicGuestGet) {
        return apiFetch<T>(path, { ...options, skipAuth: true, authRetried: true });
      }
      const bodyMessage = extractBodyMessage(json);
      const code =
        json && typeof json === 'object' && typeof (json as { code?: unknown }).code === 'string'
          ? String((json as { code: string }).code)
          : undefined;
      throw new ApiRequestError(
        friendlyHttpError(res.status, res.statusText, bodyMessage),
        res.status,
        code,
        json,
      );
    }

    if (json === null) {
      throw new Error(toUserFriendlyError('API server returned non-JSON response.'));
    }

    return json as T;
  };

  const execute = async (): Promise<T> => {
    const data = await run();
    if (isGet) getMemory.set(cacheKey, { at: Date.now(), data });
    return data;
  };

  if (!isGet) return execute();

  const promise = execute().finally(() => {
    getInflight.delete(cacheKey);
  });
  getInflight.set(cacheKey, promise);
  return promise;
}
