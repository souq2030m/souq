/** Drop huge embedded data-URLs so Hostinger JSON/page publish does not 500. */
const HEAVY_DATA_URL_RE = /^data:(image|video|application)\/[^;]+;base64,/i;
export const HEAVY_DATA_URL_MAX = 8_192;

const MEDIA_ORIGIN_CENTRAL = 'https://mieraf-ksa.com';
const MEDIA_ORIGIN_FLOWERS = 'https://giftshop-sa.com';

export function stripHeavyDataUrls<T>(value: T, maxLen = HEAVY_DATA_URL_MAX): T {
  if (typeof value === 'string') {
    if (value.length > maxLen && HEAVY_DATA_URL_RE.test(value)) return '' as T;
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripHeavyDataUrls(item, maxLen)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      out[key] = stripHeavyDataUrls(child, maxLen);
    }
    return out as T;
  }
  return value;
}

/**
 * Relative `/storage/…` / `/images/…` break on local Vite (no Hostinger docroot).
 * Keep data/blob as-is; absolutize the rest to the host that owns the file.
 */
export function absolutizeMediaUrl(raw: string, storeId?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('data:') || s.startsWith('blob:')) return s;
  if (s.startsWith('//')) return `https:${s}`;
  if (/^https?:\/\//i.test(s)) return s;

  const path = s.startsWith('/') ? s : `/${s.replace(/^\/+/, '')}`;
  if (/\/images\/(flowers_|hadaya_|gf\/)/i.test(path) || /flowers_fl-bq/i.test(path)) {
    return `${MEDIA_ORIGIN_FLOWERS}${path}`;
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (
      (host === 'localhost' || host.startsWith('127.') || host.endsWith('.local')) &&
      path.startsWith('/images/') &&
      !/\/images\/uploads\//i.test(path)
    ) {
      return path;
    }
    if (/giftshop-sa\.com$/i.test(host)) return `${MEDIA_ORIGIN_FLOWERS}${path}`;
    if (host === 'mieraf-ksa.com' || host === 'www.mieraf-ksa.com') {
      return `${MEDIA_ORIGIN_CENTRAL}${path}`;
    }
    if (/\.mieraf-ksa\.com$/i.test(host)) return `${MEDIA_ORIGIN_CENTRAL}${path}`;
    if (host === 'souq-point.com' || host === 'www.souq-point.com' || /\.souq-point\.com$/i.test(host)) {
      return `${MEDIA_ORIGIN_CENTRAL}${path}`;
    }
  }

  // Local Vite / unknown host — API uploads go to central (see resolveApiBaseForStore).
  if (storeId === 'store-1' && path.startsWith('/images/')) {
    return `${MEDIA_ORIGIN_FLOWERS}${path}`;
  }
  return `${MEDIA_ORIGIN_CENTRAL}${path}`;
}

type MediaUrlFields = {
  optimizedUrl?: string | null;
  webpUrl?: string | null;
  originalUrl?: string | null;
  thumbnailUrl?: string | null;
  avifUrl?: string | null;
  url?: string | null;
  storeId?: string | null;
};

function firstUsableMediaUrl(
  asset: MediaUrlFields,
  candidates: Array<string | null | undefined>,
): string {
  const storeId = asset.storeId ? String(asset.storeId) : undefined;
  for (const raw of candidates) {
    const url = String(raw || '').trim();
    if (!url) continue;
    if (url.startsWith('data:') && url.length > HEAVY_DATA_URL_MAX) continue;
    return absolutizeMediaUrl(url, storeId);
  }
  return '';
}

/** Best usable media URL for products/themes (full quality first). */
export function resolveMediaAssetUrl(asset: MediaUrlFields | null | undefined): string {
  if (!asset) return '';
  return firstUsableMediaUrl(asset, [
    asset.optimizedUrl,
    asset.webpUrl,
    asset.avifUrl,
    asset.originalUrl,
    asset.thumbnailUrl,
    asset.url,
  ]);
}

/** Library grid/preview thumb — prefers lightweight thumbnail / local data URL. */
export function resolveMediaThumbUrl(asset: MediaUrlFields | null | undefined): string {
  if (!asset) return '';
  return firstUsableMediaUrl(asset, [
    asset.thumbnailUrl,
    asset.webpUrl,
    asset.optimizedUrl,
    asset.originalUrl,
    asset.url,
  ]);
}
