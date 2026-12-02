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

/**
 * Retrieve a theme manifest by ID, slug, or alias.
 */
export function getThemeManifest(idOrSlug?: string): ThemeManifest | undefined {
  if (!idOrSlug) return undefined;
  return registryMap.get(idOrSlug.trim());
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
 * 1. Explicit activeThemeId (+ cached session/local after Install)
 * 2. Flagship store IDs (coffee / bleco / flowers) — only when no Selia install
 * 3. Default → Souq common retail (NOT flora) for new tenants
 */
export function resolveStoreTheme(
  storeId?: string,
  activeThemeId?: string,
  storeCategory?: string,
): ThemeManifest {
  let sId = (storeId || '').toLowerCase().trim();
  if ((!sId || sId === 'store' || sId === 'undefined') && typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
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
      else if (typeof window !== 'undefined') {
        const host = (window.location.hostname || '').toLowerCase();
        if (host.includes('giftshop')) sId = 'store-1';
      }
    }
  }

  const isCoffee =
    sId === 'store-coffee' ||
    sId === 'coffee' ||
    sId.includes('coffee') ||
    sId.includes('hibrew') ||
    sId.includes('roasters') ||
    (storeCategory || '').toLowerCase().includes('coffee') ||
    (storeCategory || '').toLowerCase().includes('قهوة');
  const isCar =
    sId === 'store-bleco' ||
    sId === 'bleco' ||
    sId === 'car' ||
    sId === 'cars' ||
    sId.includes('car') ||
    sId.includes('transport') ||
    sId.includes('bleco') ||
    sId.includes('saeedi') ||
    (storeCategory || '').toLowerCase().includes('سيار') ||
    (storeCategory || '').toLowerCase().includes('تنجيد');
  const isFlowers =
    sId === 'store-1' ||
    sId === 'flowers' ||
    sId === 'hadaya' ||
    sId.includes('flower') ||
    (sId.includes('gift') && !sId.includes('souq')) ||
    sId.includes('makkah');

  // Owner 2026-12-01: Selia DEFULTTHMES — souq-default showcase + ahadstore pilot
  if (
    sId === 'store-souq-default' ||
    sId === 'souq-default' ||
    sId === 'store-ahadstore' ||
    sId === 'ahadstore' ||
    (typeof window !== 'undefined' &&
      (() => {
        const host = (window.location.hostname || '').toLowerCase();
        return host.includes('souq-default') || host.includes('ahadstore');
      })())
  ) {
    return souqSeliaThemeConfig;
  }

  const cachedTid = readCachedActiveThemeId(sId);
  const effectiveTid = String(activeThemeId || cachedTid || '').trim();

  // Selia installed on ANY merchant (flowers / new / old) — never flash Flora first
  if (effectiveTid && isSeliaThemeId(effectiveTid)) {
    return souqSeliaThemeConfig;
  }

  // Explicit assignment
  if (effectiveTid) {
    const cleanTid = effectiveTid;
    const found = getThemeManifest(cleanTid);
    if (found) {
      const isFlowerTheme =
        cleanTid === 'theme-flora-luxe' ||
        cleanTid === 'flora-luxe' ||
        cleanTid === 'theme-makkah-royal' ||
        cleanTid === 'theme-gifts' ||
        cleanTid === 'gifts' ||
        cleanTid === 'flowers';
      const isTransportTheme =
        cleanTid === 'theme-saudia-transport' ||
        cleanTid === 'transport' ||
        cleanTid === 'car' ||
        cleanTid === 'bleco';
      const isCoffeeTheme =
        cleanTid === 'theme-coffee' ||
        cleanTid === 'theme-coffee-artisan' ||
        cleanTid === 'coffee' ||
        cleanTid === 'hibrew' ||
        cleanTid === 'roasters' ||
        cleanTid === 'coffeeRoasters';

      if (isCoffee && isCoffeeTheme) return found;
      if (isCar && isTransportTheme) return found;
      if (isFlowers && isFlowerTheme) return found;
      // Common / other themes allowed for any non-conflicting flagship mismatch
      if (!isCoffeeTheme && !isTransportTheme && !isFlowerTheme) return found;
      if (!isCoffee && !isCar && !isFlowers) return found;
    }
  }

  if (isCoffee) return coffeeRoastersThemeConfig;
  if (isCar) return saudiaTransportThemeConfig;
  if (isFlowers) return meccaGiftsThemeConfig;

  const cat = (storeCategory || '').toLowerCase();
  if (
    cat.includes('coffee') ||
    cat.includes('cafe') ||
    cat.includes('roaster') ||
    cat.includes('قهوة')
  ) {
    return coffeeRoastersThemeConfig;
  }
  if (
    cat.includes('car') ||
    cat.includes('transport') ||
    cat.includes('سيار') ||
    cat.includes('تنجيد')
  ) {
    return saudiaTransportThemeConfig;
  }

  if (typeof window !== 'undefined') {
    const s = window.location.search.toLowerCase();
    const p = window.location.pathname.toLowerCase();
    if (s.includes('coffee') || p.includes('coffee')) return coffeeRoastersThemeConfig;
    if (s.includes('car') || s.includes('bleco') || p.includes('car') || p.includes('bleco')) {
      return saudiaTransportThemeConfig;
    }
  }

  // NEW tenants → common retail (never flora/coffee/car by URL heuristic alone)
  return souqCommonRetailThemeConfig;
}

export const THEME_REGISTRY = {
  get: getThemeManifest,
  list: getAllThemes,
  resolve: resolveStoreTheme,
  register: registerTheme,
};

/**
 * Warm only the theme chunk that matches THIS URL.
 * Never default-else to MeccaGifts — that pulled ProductDetail/Checkout/Catalog
 * (~1MB+) and froze Chrome on souq-default Top Bar preview (Page Unresponsive).
 * Unknown tenants: DynamicThemeRenderer lazy-loads ViewComponent on demand.
 */
if (typeof window !== 'undefined') {
  try {
    const s = window.location.search.toLowerCase();
    const p = window.location.pathname.toLowerCase();
    const host = (window.location.hostname || '').toLowerCase();
    const flowersCached = readCachedActiveThemeId('store-1');
    const flowersOnSelia = isSeliaThemeId(flowersCached);
    if (
      s.includes('souq-default') ||
      p.includes('souq-default') ||
      host.includes('souq-default') ||
      s.includes('ahadstore') ||
      p.includes('ahadstore') ||
      host.includes('ahadstore') ||
      s.includes('selia') ||
      (host.includes('giftshop') && flowersOnSelia)
    ) {
      void import('./souqSelia/SouqSeliaThemeView');
    } else if (s.includes('coffee') || p.includes('coffee') || host.includes('hibrew')) {
      void import('./coffeeRoasters/CoffeeRoastersThemeView');
    } else if (
      s.includes('car') ||
      s.includes('bleco') ||
      s.includes('transport') ||
      p.includes('car') ||
      p.includes('bleco') ||
      host.includes('bleco')
    ) {
      void import('./saudiaTransport/SaudiaTransportThemeView');
    } else if (
      s.includes('flower') ||
      s.includes('gift') ||
      p.includes('flower') ||
      p.includes('/hadaya') ||
      host.includes('giftshop')
    ) {
      // Giftshop on Selia already warmed above; Flora only when still Flora theme
      void import('./meccaGifts/MeccaGiftsThemeView');
    }
    // no else — avoid speculative MeccaGifts preload
  } catch {
    /* ignore */
  }
}
