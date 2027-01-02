import { useEffect, useMemo, useState } from 'react';
import { packApi, packCacheKey, type LoadedPack } from '../../api/themePacks';
import { isSeliaPackPlaceholderBlogItem } from '../shared/hydrateThemeCategoryMedia';
import { DEFAULT_THEME_CONFIG } from '../souqSelia/data/defaultTheme';
import type { ThemeConfig } from '../souqSelia/types/theme';
import type { ThemePack } from './themePackSchema';

export type PackBridge = { loaded: LoadedPack; pack: ThemePack; setPack: (p: ThemePack) => void; preview: boolean };

const readCache = (storeId: string): LoadedPack | null => {
  try { return JSON.parse(localStorage.getItem(packCacheKey(storeId)) || 'null'); } catch { return null; }
};
export function cachePack(storeId: string, data: LoadedPack | null) {
  try {
    if (data) localStorage.setItem(packCacheKey(storeId), JSON.stringify(data));
    else localStorage.removeItem(packCacheKey(storeId));
  } catch { /* storage full or blocked */ }
}

const WANTED = new URLSearchParams(window.location.search).get('pack') || '';

/** Finds the store's active pack. `waiting` is true only while a first visit has no answer yet. */
export function usePackBridge(storeId: string, isAdmin: boolean): { bridge: PackBridge | null; waiting: boolean } {
  const wanted = isAdmin ? WANTED : '';
  const preview = /^theme-pack-[a-z0-9-]+$/.test(wanted);
  const [loaded, setLoaded] = useState<LoadedPack | null>(() => (preview ? null : readCache(storeId)));
  const [pack, setPack] = useState<ThemePack | null>(loaded?.pack || null);
  const [waiting, setWaiting] = useState(() => {
    try { return preview || (!loaded && !localStorage.getItem(`${packCacheKey(storeId)}:none`)); } catch { return false; }
  });

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => setWaiting(false), preview ? 15000 : 1500);
    (preview ? packApi.get(storeId, wanted) : packApi.live(storeId))
      .then((data) => {
        if (!live) return;
        const next = data?.pack?.sections ? data : null;
        if (!preview) {
          cachePack(storeId, next);
          try { localStorage.setItem(`${packCacheKey(storeId)}:none`, '1'); } catch { /* ignore */ }
        }
        setLoaded(next);
        setPack(next?.pack || null);
      })
      .catch(() => undefined)
      .finally(() => live && setWaiting(false));
    return () => { live = false; window.clearTimeout(timer); };
  }, [storeId, preview, wanted]);

  const bridge = useMemo(() => (loaded && pack ? { loaded, pack, setPack, preview } : null), [loaded, pack, preview]);
  return { bridge, waiting };
}

/** Applies pack styling to the shared commerce pages without saving it into Selia settings. */
export function usePackConfig(config: ThemeConfig, pack: ThemePack | undefined): ThemeConfig {
  const style = pack?.style;
  useEffect(() => {
    if (!style) return;
    const c = style.colors;
    const vars = `--theme-primary:${c.primary}!important;--theme-bg:${c.background}!important;--theme-bg-secondary:${c.surface}!important;--theme-text:${c.text}!important;--theme-text-muted:${c.muted}!important;--theme-border:${c.border}!important;--theme-header-bg:${c.background}!important;--theme-header-text:${c.text}!important;--theme-promo:${c.accent}!important;--sb-color:${c.primary}!important;--sb-color-deep:${c.primary}!important;--sb-thumb-hover:${c.primary}!important;--theme-scrollbar:${c.primary}!important;--sb-thumb:${c.primary}!important;`;
    const f = style.fonts;
    const el = document.createElement('style');
    el.textContent = `:root{${vars}--theme-font-display:'${f.headingEn}',serif!important;--theme-font-body:'${f.bodyEn}',sans-serif!important}
:root:has(.tp-root[dir=rtl]){--theme-font-display:'${f.headingAr}',sans-serif!important;--theme-font-body:'${f.bodyAr}',sans-serif!important}`;
    document.head.appendChild(el);
    const root = document.documentElement;
    const n = parseInt(c.background.slice(1), 16);
    const dark = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 110;
    const apply = () => root.classList.contains('dark') !== dark && root.classList.toggle('dark', dark);
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => { watch.disconnect(); el.remove(); };
  }, [style]);

  return useMemo(() => {
    if (!style) return config;
    return { ...config, general: { ...config.general, customCss: '', showDesignSwitchersOnStorefront: false } };
  }, [config, style]);
}

export const realPosts = (config: ThemeConfig) => (config.blog?.items || []).filter((b) => b.enabled !== false && !isSeliaPackPlaceholderBlogItem(b));

/** Products in these categories open their page so required choices are not skipped. */
export function useChoiceCategories(storeId: string) {
  const [set, setSet] = useState<Set<string>>(new Set());
  useEffect(() => {
    import('../../hooks/useMergedProductCustomFields').then((m) => m.loadChoiceCategories(storeId)).then(setSet, () => undefined);
  }, [storeId]);
  return set;
}

/** Names of the payment methods this store has connected. */
export function usePayNames(storeId: string, on: boolean) {
  const [pays, setPays] = useState<{ en: string; ar: string }[]>([]);
  useEffect(() => {
    if (!on) return;
    let live = true;
    import('../../api/tenantApi').then((m) => m.fetchStorefrontPaymentMethodsApi(storeId))
      .then((r) => live && setPays(r.methods.filter((m) => m.is_enabled !== false).map((m) => ({ en: m.name_en, ar: m.name_ar }))), () => undefined);
    return () => { live = false; };
  }, [storeId, on]);
  return pays;
}
