import type { ThemeItem } from '../types';

/** Max custom copies per original / base theme (not counting the original). */
export const MAX_THEME_COPIES = 4;

/** Strip `-copy-####` suffixes to find marketplace / original base id. */
export function resolveThemeBaseId(themeId: string, parentThemeId?: string | null): string {
  const parent = String(parentThemeId || '').trim();
  if (parent) return parent;
  const id = String(themeId || '').trim();
  const m = id.match(/^(.*?)-copy-\d+$/);
  return m?.[1] || id;
}

export function isThemeCopy(theme: Pick<ThemeItem, 'id' | 'isDefault' | 'parentThemeId'>): boolean {
  if (theme.parentThemeId) return true;
  if (theme.isDefault === false && /-copy-\d+$/.test(theme.id)) return true;
  return /-copy-\d+$/.test(String(theme.id || ''));
}

export function countThemeCopies(
  themes: Array<Pick<ThemeItem, 'id' | 'parentThemeId'>>,
  baseThemeId: string,
): number {
  const base = resolveThemeBaseId(baseThemeId);
  return themes.filter((t) => {
    const tid = String(t.id || '');
    if (tid === base) return false;
    return resolveThemeBaseId(tid, t.parentThemeId) === base && isThemeCopy(t);
  }).length;
}

export function canCopyTheme(
  themes: Array<Pick<ThemeItem, 'id' | 'parentThemeId'>>,
  theme: Pick<ThemeItem, 'id' | 'parentThemeId'>,
): { ok: boolean; copies: number; baseId: string } {
  const baseId = resolveThemeBaseId(theme.id, theme.parentThemeId);
  const copies = countThemeCopies(themes, baseId);
  return { ok: copies < MAX_THEME_COPIES, copies, baseId };
}

/** Original marketplace / default themes cannot be deleted — only custom copies. */
export function canDeleteTheme(theme: Pick<ThemeItem, 'id' | 'isDefault' | 'parentThemeId'>): boolean {
  return isThemeCopy(theme);
}

/** Mark a theme id as installed for Installed Themes list (per store_id). */
export function markThemeInstalledLocal(storeId: string, themeId: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem('unityteck_installed_themes_map');
    const map = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    const list = Array.isArray(map[storeId]) ? map[storeId] : [];
    if (!list.includes(themeId)) {
      map[storeId] = [...list, themeId];
      localStorage.setItem('unityteck_installed_themes_map', JSON.stringify(map));
    }
  } catch {
    /* storage unavailable */
  }
}

export function unmarkThemeInstalledLocal(storeId: string, themeId: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem('unityteck_installed_themes_map');
    const map = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    const list = Array.isArray(map[storeId]) ? map[storeId] : [];
    map[storeId] = list.filter((id) => id !== themeId);
    localStorage.setItem('unityteck_installed_themes_map', JSON.stringify(map));
  } catch {
    /* storage unavailable */
  }
}
