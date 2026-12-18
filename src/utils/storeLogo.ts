/**
 * Store logo helpers — reject placeholder tokens (flower/store/coffee)
 * so Master/Store avatars never render a broken blank circle.
 */

import { SOUQ_POINT_BRAND } from '../brand/souqPointBrand';

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)(\?.*)?$/i;

/** True when value is a real usable image URL/path (not emoji / keyword placeholders). */
export function isUsableStoreLogoUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  if (!v) return false;
  if (/^(flower|store|coffee|car|logo|emoji|null|undefined)$/i.test(v)) return false;
  if (v.startsWith('data:image/') || v.startsWith('blob:')) return true;
  if (/^https?:\/\//i.test(v)) return true;
  if (v.startsWith('//') && v.length > 4) return true;
  if (v.startsWith('/') && (IMAGE_EXT.test(v) || v.includes('/images/') || v.includes('/media/') || v.includes('/uploads/') || v.includes('/storage/'))) {
    return true;
  }
  return false;
}

/** Normalize API/store logo for <img src>. Empty → official Souq Point PNG (all stores). */
export function resolveStoreLogoSrc(value: unknown): string {
  if (!isUsableStoreLogoUrl(value)) return SOUQ_POINT_BRAND.logoUrl;
  return value.trim();
}

/**
 * Per-store browser tab icon: dedicated favicon first, else same store logo.
 * Never invents another tenant’s asset — empty → null (caller may use platform default).
 */
export function resolveStoreFaviconHref(
  ...candidates: Array<string | null | undefined>
): string | null {
  for (const c of candidates) {
    const t = String(c || '').trim();
    if (isUsableStoreLogoUrl(t)) return t.trim();
  }
  return null;
}

/** Bust CDN/browser cache after logo replace (same path overwritten). */
export function withLogoCacheBust(url: string, version?: string | number | null): string {
  const src = resolveStoreLogoSrc(url);
  if (!src) return '';
  if (src.startsWith('data:') || src.startsWith('blob:')) return src;
  const raw = version != null ? String(version).trim() : '';
  // No version → return stable URL (never Date.now() per render — that reloads the logo forever)
  if (!raw || raw === '0') return src;
  if (/[?&]v=/.test(src)) return src.replace(/([?&]v=)[^&]*/i, `$1${encodeURIComponent(raw)}`);
  return `${src}${src.includes('?') ? '&' : '?'}v=${encodeURIComponent(raw)}`;
}
