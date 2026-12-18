import type { ThemeManifest } from './types';
import { coffeeRoastersThemeConfig } from './coffeeRoasters/theme.config';
import { saudiaTransportThemeConfig } from './saudiaTransport/theme.config';
import { meccaGiftsThemeConfig } from './meccaGifts/theme.config';
import {
  souqCommonBoutiqueThemeConfig,
  souqCommonCatalogThemeConfig,
  souqCommonRetailThemeConfig,
  souqCommonServicesThemeConfig,
} from './souqCommon/theme.config';
import { souqGlobalFoundationThemeConfig } from './souqGlobalFoundation/theme.config';
import { souqSeliaThemeConfig } from './souqSelia/theme.config';

/**
 * Primary registry mapping canonical theme IDs and aliases to their manifests.
 */
const registryMap: Map<string, ThemeManifest> = new Map();

/**
 * Register a theme manifest with all its supported lookup aliases.
 */
export function registerTheme(manifest: ThemeManifest, aliases: string[] = []): void {
  registryMap.set(manifest.id, manifest);
  registryMap.set(manifest.slug, manifest);
  for (const alias of aliases) {
    registryMap.set(alias, manifest);
  }
}

// Common Souq pack (post-pilot default) — docs/36 CT-4
registerTheme(souqCommonRetailThemeConfig, [
  'souq-common',
  'souq-retail',
  'theme-commerce-starter',
  'commerce-starter',
]);
registerTheme(souqCommonCatalogThemeConfig, ['souq-catalog']);
registerTheme(souqCommonServicesThemeConfig, ['souq-services']);
registerTheme(souqCommonBoutiqueThemeConfig, ['souq-boutique']);
registerTheme(souqGlobalFoundationThemeConfig, ['souq-global-foundation', 'global-color-fonts']);
registerTheme(souqSeliaThemeConfig, [
  'souq-selia',
  'selia',
  'theme-souq-selia-default',
  'selia-default',
]);

// Flagship pilots — do not force-migrate
registerTheme(coffeeRoastersThemeConfig, [
  'coffee',
  'hibrew',
  'roasters',
  'theme-coffee-artisan',
  'coffeeRoasters',
  'theme-coffee',
]);
registerTheme(saudiaTransportThemeConfig, [
  'transport',
  'car',
  'bleco',
  'saeedi',
  'theme-saudia-transport',
]);
registerTheme(meccaGiftsThemeConfig, [
  'gifts',
  'flowers',
  'theme-flora-luxe',
  'flora-luxe',
  'theme-makkah-royal',
  'theme-gifts',
]);

/** Strip merchant custom-copy suffix (`…-copy-1234`) so pack lookup uses the base theme. */
export function resolveRegistryThemeId(idOrSlug?: string): string {
  const raw = String(idOrSlug || '').trim();
  if (!raw) return '';
  const m = raw.match(/^(.*?)-copy-\d+$/);
  return m?.[1] || raw;
}

/**
 * Retrieve a theme manifest by ID, slug, or alias.
 * Custom Installed Themes copies resolve to the parent pack look.
 */
export function getThemeManifest(idOrSlug?: string): ThemeManifest | undefined {
  if (!idOrSlug) return undefined;
  const raw = idOrSlug.trim();
  const direct = registryMap.get(raw);
  if (direct) return direct;
  const base = resolveRegistryThemeId(raw);
  if (base && base !== raw) return registryMap.get(base);
  return undefined;
}

/**
 * Return a list of all distinct registered themes.
 */
export function getAllThemes(): ThemeManifest[] {
  const distinct = new Set<ThemeManifest>(registryMap.values());
  return Array.from(distinct);
}

/** Instant theme hint from session/local — kills Flora→Selia 2s flash after Install. */
function readCachedActiveThemeId(storeId: string): string {
  if (typeof window === 'undefined' || !storeId) return '';
  try {
    const sid = storeId.toLowerCase().trim();
    const force = String(sessionStorage.getItem(`unityteck_force_theme_${sid}`) || '').trim();
    if (force) return force;
    const raw = localStorage.getItem('unityteck_store_active_theme_map');
    if (!raw) return '';
    const map = JSON.parse(raw) as Record<string, string>;
    return String(map[sid] || map[storeId] || '').trim();
  } catch {
    return '';
  }
}

function isSeliaThemeId(themeId: string): boolean {
  const t = themeId.toLowerCase();
  return t.includes('selia') || t === 'theme-souq-selia-default' || t === 'souq-selia';
}

/**
 * Resolve theme for a store:
 * 1. Explicit URL `?theme=` preview override (always respected for QA/preview)
 * 2. MySQL / activeThemeId truth — coffee flagship, Selia, Flora, etc. all switchable
 * 3. Empty / unknown → Selia platform default (no data wipe; look only)
 *
 * NEVER remap an explicit active flagship id (e.g. theme-coffee-artisan) to Selia.
 * That broke coffee Themes Market "Active" vs storefront Selia shell.
 */
export function resolveStoreTheme(
  storeId?: string,
  activeThemeId?: string,
  _storeCategory?: string,
): ThemeManifest {
  let sId = (storeId || '').toLowerCase().trim();
  let explicitUrlTheme = '';
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    explicitUrlTheme = String(params.get('theme') || '').trim();
    if (!sId || sId === 'store' || sId === 'undefined') {
      sId = (
        params.get('store') ||
        params.get('demo') ||
        params.get('tenant') ||
        params.get('storeId') ||
        ''
      )
        .toLowerCase()
        .trim();
      if (!sId) {
        const p = window.location.pathname.toLowerCase();
        if (p.startsWith('/coffee')) sId = 'store-coffee';
        else if (p.startsWith('/car') || p.startsWith('/bleco') || p.startsWith('/transport')) sId = 'store-bleco';
        else if (p.startsWith('/flowers') || p.startsWith('/hadaya') || p.startsWith('/gifts')) sId = 'store-1';
        else if (p === '/store/souq-default' || p.startsWith('/store/souq-default/')) sId = 'store-souq-default';
        else {
          const host = (window.location.hostname || '').toLowerCase();
          if (host.includes('giftshop')) sId = 'store-1';
        }
      }
    }
  }

  // 1) Explicit ?theme= query param preview always wins
  if (explicitUrlTheme) {
    const byUrl = getThemeManifest(explicitUrlTheme);
    if (byUrl) return byUrl;
  }

  const cachedTid = readCachedActiveThemeId(sId);
  const effectiveTid = String(activeThemeId || cachedTid || '').trim();

  // 2) Empty → Selia default
  if (!effectiveTid || isSeliaThemeId(effectiveTid)) {
    return souqSeliaThemeConfig;
  }

  // 3) Active theme_id wins (coffee artisan, Flora, Bleco, common pack, …)
  const found = getThemeManifest(effectiveTid);
  if (found) return found;

  return souqSeliaThemeConfig;
}

export const THEME_REGISTRY = {
  get: getThemeManifest,
  list: getAllThemes,
  resolve: resolveStoreTheme,
  register: registerTheme,
};

/**
 * Warm the theme that matches THIS URL — never pull Selia on /coffee (or coffee on Selia hosts).
 * Wrong warm was loading SeliaApp + extra catalog on coffee buy (~1MB+ + duplicate API).
 */
if (typeof window !== 'undefined') {
  try {
    const params = new URLSearchParams(window.location.search);
    const explicitTheme = (params.get('theme') || '').toLowerCase().trim();
    const p = window.location.pathname.toLowerCase();
    const storeQ = (params.get('store') || params.get('demo') || '').toLowerCase().trim();
    const isAdminRoute = p.startsWith('/admin') || p.startsWith('/master') || p.startsWith('/store/login');
    if (!isAdminRoute) {
      const wantCoffee =
        p.startsWith('/coffee') ||
        p.startsWith('/public_html') ||
        storeQ.includes('coffee') ||
        storeQ.includes('hibrew') ||
        (explicitTheme.includes('coffee') || explicitTheme.includes('hibrew'));
      const wantBleco =
        p.startsWith('/bleco') ||
        p.startsWith('/car') ||
        p.startsWith('/cars') ||
        storeQ.includes('bleco') ||
        storeQ.includes('car') ||
        explicitTheme.includes('transport') ||
        explicitTheme.includes('car') ||
        explicitTheme.includes('bleco');
      const wantFlora =
        p.startsWith('/flowers') ||
        storeQ.includes('flora') ||
        storeQ.includes('gift') ||
        storeQ === '1' ||
        storeQ === 'store-1' ||
        explicitTheme.includes('flora') ||
        explicitTheme.includes('mecca') ||
        explicitTheme.includes('gift');
      if (wantCoffee) {
        void import('./coffeeRoasters/CoffeeRoastersThemeView');
      } else if (wantBleco) {
        void import('./saudiaTransport/SaudiaTransportThemeView');
      } else if (wantFlora) {
        void import('./meccaGifts/MeccaGiftsThemeView');
      } else {
        void import('./souqSelia/SouqSeliaThemeView');
      }
    }
  } catch {
    /* ignore */
  }
}
