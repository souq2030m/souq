/**
 * Portal-scoped document title + favicon (docs/21).
 * Master = Souq Platform (Final Master Admin) branding.
 * Store = active store name/brand (when wired) — never force Master assets on Store.
 */

import { resolveStoreFaviconHref } from './storeLogo';

const MASTER_TITLE_AR = 'منصة سوق | لوحة تحكم المشرف';
const MASTER_TITLE_EN = 'Souq Platform | Master Admin';
const STORE_TITLE_AR = 'لوحة تحكم المتجر | منصة سوق';
const STORE_TITLE_EN = 'Store Admin | Souq Platform';
const MASTER_FAVICON = '/favicon.svg';

function resolveIsAr(): boolean {
  if (typeof document === 'undefined') return true;
  const lang = String(document.documentElement.lang || '').toLowerCase();
  if (lang === 'ar' || lang === 'ur') return true;
  if (lang === 'en') return false;
  try {
    const raw = localStorage.getItem('unityteck_prefs');
    if (raw) {
      const parsed = JSON.parse(raw) as { locale?: string };
      if (parsed?.locale === 'en') return false;
      if (parsed?.locale === 'ar') return true;
    }
  } catch {
    /* ignore */
  }
  return true;
}

function getFaviconMime(href: string): string {
  const clean = href.toLowerCase().split('?')[0].split('#')[0];
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.gif')) return 'image/gif';
  if (clean.endsWith('.ico')) return 'image/x-icon';
  return 'image/png';
}

/** Stable cache-bust so Chrome drops stale /favicon.ico after store switch. */
function withFavCacheBust(href: string): string {
  if (!href || href.startsWith('data:') || href.startsWith('blob:')) return href;
  if (/[?&](?:v|fav)=/i.test(href)) return href;
  const token = href.split('/').pop()?.replace(/[^a-zA-Z0-9._-]/g, '') || '1';
  return `${href}${href.includes('?') ? '&' : '?'}fav=${encodeURIComponent(token)}`;
}

/** Apply browser tab / shortcut / apple icons (admin + public storefront). */
export function applyDocumentFavicon(href: string | null | undefined): void {
  if (typeof document === 'undefined') return;
  const raw = String(href || '').trim() || MASTER_FAVICON;
  const next = withFavCacheBust(raw);
  const mime = getFaviconMime(raw);

  // Drop every icon link — index.html "alternate icon" /favicon.ico otherwise wins in Chrome
  document
    .querySelectorAll(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel="alternate icon"], link[rel="apple-touch-icon"]',
    )
    .forEach((el) => el.parentNode?.removeChild(el));

  const add = (rel: string, withType = true) => {
    const el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (withType) el.setAttribute('type', mime);
    el.setAttribute('href', next);
    document.head.appendChild(el);
  };

  add('icon');
  add('shortcut icon');
  add('apple-touch-icon', false);
}

function setFavicon(href: string): void {
  applyDocumentFavicon(href);
}

export type PortalHeadInput =
  | { portal: 'master' }
  | {
      portal: 'store';
      storeName?: string | null;
      faviconUrl?: string | null;
      /** Same-store logo used as favicon when dedicated favicon is empty. */
      logoUrl?: string | null;
    };

/** Apply title + favicon for the active admin portal. Zero-stale on Master↔Store switch. */
export function applyPortalHead(input: PortalHeadInput): void {
  if (typeof document === 'undefined') return;
  const isAr = resolveIsAr();

  if (input.portal === 'master') {
    document.title = isAr ? MASTER_TITLE_AR : MASTER_TITLE_EN;
    setFavicon(MASTER_FAVICON);
    return;
  }

  const name = (input.storeName || '').trim();
  if (name) {
    document.title = isAr ? `${name} | لوحة تحكم المتجر` : `${name} | Store Admin`;
  } else {
    document.title = isAr ? STORE_TITLE_AR : STORE_TITLE_EN;
  }
  const storeIcon =
    resolveStoreFaviconHref(input.faviconUrl, input.logoUrl) || MASTER_FAVICON;
  setFavicon(storeIcon);
}
