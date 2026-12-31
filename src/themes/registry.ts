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

/**
 * Warm the theme this store last used (URL override → cached active theme → Selia default),
 * so /coffee, /car and /flowers on Selia never download an unused legacy theme.
 */
if (typeof window !== 'undefined') {
  try {
    const params = new URLSearchParams(window.location.search);
    const p = window.location.pathname.toLowerCase();
    const isAdminRoute = p.startsWith('/admin') || p.startsWith('/master') || p.startsWith('/store/login');
    if (!isAdminRoute) {
      const host = window.location.hostname.toLowerCase();
      const q = (params.get('store') || params.get('demo') || '').toLowerCase().trim();
      const hint = q || p.match(/^\/((coffee|cars?|bleco|flowers|hadaya|gifts)(?=\/|$))/)?.[1] || host;
      const sid = /coffee|hibrew|^(www\.)?mieraf-ksa\.com$/.test(hint)
        ? 'store-coffee'
        : /^(store-)?(cars?|bleco|alsaeedi)$|tanjeed/.test(hint)
          ? 'store-bleco'
          : /^(store-)?(1|flowers|hadaya|gifts)$|giftshop/.test(hint)
            ? 'store-1'
            : q && (q.startsWith('store-') ? q : `store-${q}`);
      const tid = (params.get('theme') || readCachedActiveThemeId(sid)).toLowerCase().trim();
      const load = !tid || isSeliaThemeId(tid)
        ? import('./souqSelia/SouqSeliaThemeView')
        : /coffee|hibrew|roaster/.test(tid)
          ? import('./coffeeRoasters/CoffeeRoastersThemeView')
          : /transport|car|bleco|saeedi/.test(tid)
            ? import('./saudiaTransport/SaudiaTransportThemeView')
            : /flora|gift|flowers|makkah/.test(tid)
              ? import('./meccaGifts/MeccaGiftsThemeView')
              : null;
      void load?.catch(() => undefined);
    }
  } catch {
    /* ignore */
  }
}
