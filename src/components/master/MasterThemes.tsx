import React, { useMemo, useState } from 'react';
import { Check, Store } from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { useToast } from '../common/ToastProvider';
import { getStoreDisplayName } from '../../utils/storeLocalization';
import { buildStorefrontHomeUrl } from '../../utils/storefrontLinks';
import { ThemeJsonIoButtons } from '../common/ThemeStoreGrid';
import { dedupeThemesById, platformFreeDefaultThemeCards, resolveThemeMarketplaceThumbnail, sortThemesForStoreMarket } from '../../auth/themeMarketplace';
import { applyInstantThemeInstall } from '../../themes/applyInstantThemeInstall';
import { ThemeCard, box, btn, field, gridClass, muted, primary, soft, usePackText } from '../common/themePacks/PackAdminUi';
import MasterThemePacks from './themePacks/MasterThemePacks';

function StoreBuiltInThemes() {
  const { stores, allStoreThemes, setStoreTheme, setStoreHomepageStyle, storeActiveTheme } = useTenant();
  const { toast } = useToast();
  const { ar, locale, l, price } = usePackText();
  const [picked, setPicked] = useState('');
  const [styles, setStyles] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const store = stores.find((s) => s.id === picked) || stores[0];
  const storeId = store?.id || '';
  const activeId = storeActiveTheme[storeId] || '';
  const themes = useMemo(
    () => (storeId ? sortThemesForStoreMarket(dedupeThemesById([...platformFreeDefaultThemeCards(storeId), ...(allStoreThemes[storeId] || [])]), storeId, '') : []),
    [allStoreThemes, storeId],
  );
  if (!store) return <p className="py-8 text-center text-sm" style={muted}>{l('No records found', 'لا توجد سجلات')}</p>;

  const install = (themeId: string, homepageStyle: string) =>
    applyInstantThemeInstall({ storeId, themeId, homepageStyle, setStoreTheme, setStoreHomepageStyle });
  const activate = async (id: string, style: string) => {
    setBusy(id);
    const res = await install(id, style);
    setBusy('');
    if (res.ok) toast(l('Theme activated.', 'تم تفعيل القالب.'), 'success');
    else toast(l('Could not activate the theme.', 'تعذر تفعيل القالب.'), 'error');
  };
  const preview = (id: string) => {
    const u = new URL(buildStorefrontHomeUrl({ storeSlug: storeId }), window.location.origin);
    u.searchParams.set('theme', id);
    window.open(`${u.pathname}${u.search}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl p-4 md:flex-row md:items-center md:justify-between" style={box}>
        <label className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          <Store size={18} className="shrink-0" style={{ color: 'var(--accent)' }} />
          <select className={`${field} w-full md:w-72`} style={box} value={storeId} aria-label={l('Store', 'المتجر')} onChange={(e) => setPicked(e.target.value)}>
            {stores.map((s) => <option key={s.id} value={s.id}>{getStoreDisplayName(s, locale)}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <ThemeJsonIoButtons store={store} activeThemeId={activeId || themes[0]?.id || ''} onInstall={async (id, style) => { await install(id, style); }} />
        </div>
      </div>
      <div className={gridClass}>
        {themes.map((t) => {
          const pick = (en?: string, a?: string, base = '') => (ar ? a : en) || base;
          const style = styles[t.id] || t.homepageStyles[0] || '';
          const active = t.id === activeId;
          return (
            <ThemeCard key={t.id} image={resolveThemeMarketplaceThumbnail(t)} title={pick(t.nameEn, t.nameAr, t.name)}
              text={pick(t.taglineEn, t.taglineAr, t.tagline)} tag={price(0)}
              badges={[pick(t.categoryEn, t.categoryAr, t.category)].filter(Boolean)} onPreview={() => preview(t.id)}>
              {t.homepageStyles.length > 1 && (
                <select className={`${field} w-full`} style={box} value={style} aria-label={l('Homepage layout', 'تخطيط الصفحة الرئيسية')}
                  onChange={(e) => setStyles({ ...styles, [t.id]: e.target.value })}>
                  {t.homepageStyles.map((s) => <option key={s}>{s}</option>)}
                </select>
              )}
              {/* Re-activating the active theme also turns off an uploaded pack on that store. */}
              <button type="button" className={`${active ? btn : primary} flex-1`} style={active ? soft : undefined} disabled={!!busy} aria-busy={busy === t.id}
                title={active ? l('Apply again', 'تطبيق مجدداً') : undefined} onClick={() => activate(t.id, style)}>
                {active ? <><Check size={14} />{l('Active', 'مفعّل')}</> : l('Activate', 'تفعيل')}
              </button>
              <button type="button" className={btn} style={box} onClick={() => preview(t.id)}>{l('Preview', 'معاينة')}</button>
            </ThemeCard>
          );
        })}
      </div>
    </div>
  );
}

export const MasterThemes: React.FC = () => <MasterThemePacks builtIn={<StoreBuiltInThemes />} />;
