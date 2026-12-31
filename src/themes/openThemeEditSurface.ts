/** Selia Theme Studio (storefront preview ?theme=) is the only theme editor. */

import { isSeliaThemeId } from '../auth/themeMarketplace';
import { resolveThemeBaseId } from '../auth/themeCopyRules';
import { buildStorefrontHomeUrl } from '../utils/storefrontLinks';

export function canEditTheme(themeId: string, parentThemeId?: string | null): boolean {
  const id = String(themeId || '').trim();
  return isSeliaThemeId(id) || isSeliaThemeId(resolveThemeBaseId(id, parentThemeId));
}

export function openSeliaCustomizePreview(opts: { storeSlug: string; themeId: string }): void {
  const u = new URL(buildStorefrontHomeUrl({ storeSlug: opts.storeSlug }), window.location.origin);
  u.searchParams.set('theme', opts.themeId);
  window.open(`${u.pathname}${u.search}`, '_blank', 'noopener,noreferrer');
}
