/**
 * Clone theme settings onto the copy's local theme key so Edit works
 * without changing Active storefront. Hostinger by_theme archive is
 * managed on Activate (StoreThemeController) — do not PUT by_theme
 * (API strips it from incoming settings).
 */
import { readAllThemeSettings, writeAllThemeSettings } from './settings/themeSettingsStore';

export async function cloneThemeSettingsForCopy(opts: {
  storeId: string;
  sourceThemeId: string;
  newThemeId: string;
  storeFallback: { name: string; ownerEmail?: string; logo?: string; accentColor?: string };
}): Promise<void> {
  const { storeId, sourceThemeId, newThemeId, storeFallback } = opts;
  if (!storeId || !sourceThemeId || !newThemeId || sourceThemeId === newThemeId) return;

  let sourceSettings: Record<string, unknown> = {};
  try {
    sourceSettings = {
      ...(readAllThemeSettings(storeId, storeFallback, sourceThemeId) as unknown as Record<string, unknown>),
    };
  } catch {
    sourceSettings = {};
  }

  const next = { ...sourceSettings };
  delete next.by_theme;
  delete next.draft;
  delete next.builder;
  delete next.updatedAt;

  try {
    // Write only to the copy's theme-isolated key; syncApi false so Active theme
    // on Hostinger is not overwritten until merchant clicks Active.
    writeAllThemeSettings(storeId, next as any, newThemeId, { syncApi: false });
  } catch {
    /* local optional */
  }
}
