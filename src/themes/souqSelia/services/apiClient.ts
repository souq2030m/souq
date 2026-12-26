/**
 * Selia theme → Souq Hostinger Laravel API bridge.
 * Never use AI Studio Node/SQLite as production truth.
 */

import { getApiBase, liveApiBaseForStore } from '../../../api/client';

export function getLaravelApiBase(storeId?: string): string {
  if (typeof window !== 'undefined') {
    const h = window.location.hostname.toLowerCase();
    if (/\.mieraf-ksa\.com$/.test(h) && h !== 'www.mieraf-ksa.com' && h !== 'mieraf-ksa.com') {
      return 'https://mieraf-ksa.com/api';
    }
    if (h === 'souq-point.com' || h === 'www.souq-point.com' || /\.souq-point\.com$/.test(h)) {
      return 'https://mieraf-ksa.com/api';
    }
  }
  const env = (import.meta.env.VITE_LARAVEL_API_URL || '').trim().replace(/\/+$/, '');
  if (env) return env;
  if (storeId) {
    try {
      return liveApiBaseForStore(storeId).replace(/\/$/, '');
    } catch {
      /* fall through */
    }
  }
  return getApiBase().replace(/\/$/, '') || '/api';
}

export function apiUrl(path: string, storeId?: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  // Selia AI Studio routes (/api/theme/*) are not Souq Laravel — keep relative only in isolated preview.
  // Commerce/catalog must hit Hostinger apex.
  const base = getLaravelApiBase(storeId);
  if (!base) return normalizedPath;
  // Avoid double /api/api
  if (base.endsWith('/api') && normalizedPath.startsWith('/api/')) {
    return `${base}${normalizedPath.slice(4)}`;
  }
  return `${base}${normalizedPath}`;
}

/**
 * Strictly validates user-supplied href values to block javascript:, data:, vbscript:, etc.
 */
export function sanitizeSafeHref(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('#') || trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return null;
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'tel:' ||
      parsed.protocol === 'mailto:'
    ) {
      return parsed.toString();
    }
  } catch {
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)) {
      return `https://${trimmed}`;
    }
  }
  return null;
}

export function isExternalHref(href: string): boolean {
  return (
    href.startsWith('https://') ||
    href.startsWith('http://') ||
    href.startsWith('tel:') ||
    href.startsWith('mailto:')
  );
}

export function getLocalDateKey(isoOrDate: string | Date = new Date()): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isTodayIso(iso: string): boolean {
  return getLocalDateKey(iso) === getLocalDateKey(new Date());
}

export function formatDeletedDateTime(iso: string, locale: 'en' | 'ar'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const today = isTodayIso(iso);
  const timeStr = d.toLocaleTimeString(locale === 'ar' ? 'ar-SA' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (today) {
    return locale === 'ar' ? `اليوم · ${timeStr}` : `Today · ${timeStr}`;
  }
  const dateStr = d.toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return `${dateStr} · ${timeStr}`;
}
