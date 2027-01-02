/**
 * Platform-wide theme Install / Activate — EVERY store_id.
 * Awaits MySQL theme_id persist so Active badge matches live storefront.
 */
import { adminSlugFromStoreId } from '../auth/storeTenantSlug';
import { fetchThemeSettingsApi } from '../api/tenantApi';

type ApplyArgs = {
  storeId: string;
  themeId: string;
  homepageStyle: string;
  setStoreTheme: (
    storeId: string,
    themeId: string,
    opts?: { localOnly?: boolean },
  ) => void | Promise<unknown>;
  setStoreHomepageStyle: (storeId: string, style: string) => void;
  onOpenStorefront?: () => void;
};

export async function applyInstantThemeInstall(args: ApplyArgs): Promise<{ ok: boolean; error?: string }> {
  const storeId = String(args.storeId || '').trim();
  const themeId = String(args.themeId || '').trim();
  if (!storeId || !themeId) return { ok: false, error: 'missing_ids' };

  try {
    // Optimistic UI + session switch markers
    const maybePromise = args.setStoreTheme(storeId, themeId);
    args.setStoreHomepageStyle(storeId, args.homepageStyle || 'Modern Bento');
    if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
      await maybePromise;
    }

    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(`unityteck_force_theme_${storeId}`, themeId);
        sessionStorage.setItem(`unityteck_user_switched_theme_${storeId}`, themeId);
        const raw = localStorage.getItem('unityteck_installed_themes_map');
        const map = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
        const list = Array.isArray(map[storeId]) ? map[storeId] : [];
        if (!list.includes(themeId)) {
          map[storeId] = [...list, themeId];
          localStorage.setItem('unityteck_installed_themes_map', JSON.stringify(map));
        }
      }
      if (typeof window !== 'undefined') {
        const slug = adminSlugFromStoreId(storeId) || storeId.replace(/^store-/, '');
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

    // Choosing a built-in theme turns off any uploaded theme pack.
    try {
      const { packApi, packCacheKey } = await import('../api/themePacks');
      await packApi.deactivate(storeId);
      localStorage.removeItem(packCacheKey(storeId));
      window.dispatchEvent(new Event('souq-theme-packs'));
    } catch {
      /* pack service unavailable: nothing to turn off */
    }

    args.onOpenStorefront?.();
    return { ok: true };
  } catch (err: any) {
    try {
      const row = await fetchThemeSettingsApi(storeId);
      const liveId = String(row?.theme_id || '').trim();
      if (liveId) {
        await Promise.resolve(args.setStoreTheme(storeId, liveId, { localOnly: true }));
      }
    } catch {
      /* keep toast error from original failure */
    }
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(`unityteck_user_switched_theme_${storeId}`);
      }
    } catch {
      /* ignore */
    }
    const msg = String(err?.message || err || 'theme_switch_failed');
    return { ok: false, error: msg };
  }
}
