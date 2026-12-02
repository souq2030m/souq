/**
 * Platform-wide theme Install — EVERY store_id (flagships + new merchants 20/40/100+).
 * Local look switches instantly; MySQL sync is fire-and-forget via setStoreTheme.
 */
import { adminSlugFromStoreId } from '../auth/storeTenantSlug';

type ApplyArgs = {
  storeId: string;
  themeId: string;
  homepageStyle: string;
  setStoreTheme: (storeId: string, themeId: string, opts?: { localOnly?: boolean }) => void;
  setStoreHomepageStyle: (storeId: string, style: string) => void;
  onOpenStorefront?: () => void;
};

export function applyInstantThemeInstall(args: ApplyArgs): void {
  const storeId = String(args.storeId || '').trim();
  const themeId = String(args.themeId || '').trim();
  if (!storeId || !themeId) return;

  // 1) Instant UI — must feel ≤1s for every merchant, any host.
  args.setStoreTheme(storeId, themeId);
  args.setStoreHomepageStyle(storeId, args.homepageStyle || 'Modern Bento');

  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(`unityteck_force_theme_${storeId}`, themeId);
    }
    if (typeof window !== 'undefined') {
      const slug = adminSlugFromStoreId(storeId) || storeId.replace(/^store-/, '');
      const u = new URL(window.location.href);
      if (slug) u.searchParams.set('store', slug);
      u.searchParams.set('theme', themeId);
      window.dispatchEvent(
        new CustomEvent('unityteck-theme-identity', {
          detail: { storeId, themeId, instant: true, slug },
        }),
      );
      window.dispatchEvent(
        new CustomEvent('unityteck-theme-settings', { detail: { storeId, themeId } }),
      );
    }
  } catch {
    /* ignore */
  }

  // 2) Soft open storefront preview (same SPA) — no full reload.
  args.onOpenStorefront?.();
}
