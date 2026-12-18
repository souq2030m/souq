/**
 * Edit ≠ Active. Route Customize by the theme being edited:
 * - Selia family → merchant Selia Theme Studio (storefront preview ?theme=)
 * - Coffee / other → dashboard Customize / builder
 * Never switches Active storefront theme (Activate button does that).
 */

import { isCoffeeThemeId, isSeliaThemeId } from '../auth/themeMarketplace';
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

/** True when saving this theme must not change live Active theme_id. */
export function isEditingInactiveTheme(storeId: string, editThemeId?: string | null): boolean {
  if (!storeId || !editThemeId) return false;
  try {
    const raw = localStorage.getItem('unityteck_store_active_theme_map');
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    const active = String(map[storeId] || '').trim();
    if (!active) return false;
    return active !== String(editThemeId).trim();
  } catch {
    return false;
  }
}

/** Coffee Edit must open coffee customize even when Active is Selia (and reverse). */
export function isCoffeeEditTheme(themeId: string, parentThemeId?: string | null): boolean {
  const id = String(themeId || '').trim();
  const base = resolveThemeBaseId(id, parentThemeId);
  return isCoffeeThemeId(id) || isCoffeeThemeId(base);
}
