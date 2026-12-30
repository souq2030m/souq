/**
 * Edit ≠ Active. Route Customize by the theme being edited:
 * - Selia family → merchant Selia Theme Studio (storefront preview ?theme=)
 * - Coffee / other → dashboard Customize / builder
 * Never switches Active storefront theme (Activate button does that).
 */

import { isSeliaThemeId } from '../auth/themeMarketplace';
import { resolveThemeBaseId } from '../auth/themeCopyRules';
import { buildStorefrontHomeUrl } from '../utils/storefrontLinks';

export type ThemeEditSurface = 'selia-studio' | 'dashboard-customize';

export function resolveThemeEditSurface(themeId: string, parentThemeId?: string | null): ThemeEditSurface {
  const id = String(themeId || '').trim();
  const base = resolveThemeBaseId(id, parentThemeId);
  if (isSeliaThemeId(id) || isSeliaThemeId(base)) return 'selia-studio';
  return 'dashboard-customize';
}

/** Mark edit target without activating (public stays on Active until Activate). */
export function markThemeEditTarget(storeId: string, themeId: string): void {
  if (typeof sessionStorage === 'undefined' || !storeId || !themeId) return;
  try {
    sessionStorage.setItem(`unityteck_edit_theme_${storeId}`, themeId);
    sessionStorage.setItem(`unityteck_visual_builder_theme_${storeId}`, themeId);
    sessionStorage.setItem('unityteck_visual_builder_theme', themeId);
    // Preview-only for merchant tab — do not use force_theme (that is Activate/Install).
    sessionStorage.setItem(`unityteck_preview_theme_${storeId}`, themeId);
  } catch {
    /* storage may be unavailable */
  }
}

export function buildSeliaCustomizePreviewUrl(opts: {
  storeSlug: string;
  themeId: string;
  origin?: string;
}): string {
  const home = buildStorefrontHomeUrl({
    storeSlug: opts.storeSlug,
    origin: opts.origin,
  });
  try {
    const u = new URL(home, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
    u.searchParams.set('theme', opts.themeId);
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    const join = home.includes('?') ? '&' : '?';
    return `${home}${join}theme=${encodeURIComponent(opts.themeId)}`;
  }
}

export function openSeliaCustomizePreview(opts: {
  storeSlug: string;
  themeId: string;
}): void {
  if (typeof window === 'undefined') return;
  const url = buildSeliaCustomizePreviewUrl(opts);
  window.open(url, '_blank', 'noopener,noreferrer');
}

