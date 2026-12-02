import React, { useMemo, useState, useRef } from 'react';
import { Check, Download, Lock, Sparkles, Star, Globe, Upload } from 'lucide-react';
import type { ThemeItem } from '../../types';
import type { Store } from '../../types';
import { planHasFullThemes, planInfoForStore } from '../../auth/plans';
import { FLOWERS_THEME_ID, FLOWERS_HOMEPAGES } from '../../themes/flowersPremium/pack';
import {
  isThemeDeviceMockupUrl,
  resolveThemeMarketplaceThumbnail,
  resolveThemeStoreMeta,
  type ThemeStoreMeta,
} from '../../auth/themeMarketplace';
import { useToast } from '../common/ToastProvider';
import { usePrefs } from '../../i18n/PrefsContext';
import { SouqEMakkahMark } from './SouqEMakkahLogo';
import { ThemeDeviceMockup } from './ThemeDeviceMockup';

export type { ThemeStoreMeta };

type Props = {
  themes: ThemeItem[];
  store: Store;
  activeThemeId: string;
  onInstall: (themeId: string, homepageStyle: string) => void;
  /** Master view can show all catalog; store view still lists Pro locked cards */
  showLockedPreviews?: boolean;
  /** Optional extras (StoreAppStore may pass these; ignored safely) */
  mode?: string;
  onViewInStore?: () => void;
};

export const ThemeStoreGrid: React.FC<Props> = ({
  themes,
  store,
  activeThemeId,
  onInstall,
  showLockedPreviews = true,
}) => {
  const { toast } = useToast();
  const { money, locale } = usePrefs();
  const isAr = locale === 'ar';
  const full = planHasFullThemes(store);
  const plan = planInfoForStore(store);
  const [q, setQ] = useState('');

  const listings = useMemo(() => {
    return themes
      .map((theme) => {
        // Store-scoped free: only this store’s own default theme is Included Free.
        // Cross-store themes are always paid — no free duplicates across tenants.
        const meta = resolveThemeStoreMeta(theme, store);
        return { theme, meta };
      })
      .filter(({ theme, meta }) => {
        if (!q.trim()) return true;
        const hay = `${theme.name} ${theme.nameEn || ''} ${theme.category} ${theme.categoryEn || ''} ${meta.blurbAr} ${meta.blurbEn}`.toLowerCase();
        return hay.includes(q.trim().toLowerCase());
      });
  }, [themes, q, store]);

  const install = (theme: ThemeItem, meta: ThemeStoreMeta) => {
    if (meta.isProOnly && !full) {
      toast(
        isAr
          ? 'باقة برو مطلوبة لتثبيت هذا الثيم على المتجر.'
          : 'Pro plan (or Master Pro grant) required to install this theme.',
        'error',
      );
      return;
    }
    const style =
      theme.id === FLOWERS_THEME_ID
        ? FLOWERS_HOMEPAGES[0]
        : theme.homepageStyles[0] || 'Modern Bento';
    onInstall(theme.id, style);
    const themeDisplayName = isAr ? (theme.nameAr || theme.name) : (theme.nameEn || theme.name);
    toast(
      isAr
        ? `تم تثبيت ثيم "${themeDisplayName}" على متجر ${store.name} بنجاح — التبديل فوري`
        : `Theme "${themeDisplayName}" installed on ${store.name} — switched instantly`,
      'success',
    );
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportThemeJson = () => {
    const data = {
      themeId: activeThemeId,
      storeId: store.id,
      storeName: store.name,
      plan: plan.name,
      exportedAt: new Date().toISOString(),
      branding: {
        accentColor: store.accentColor,
        logo: store.logo,
      },
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${store.id}-theme-config.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast(
      isAr ? 'تم تصدير ملف إعدادات الثيم بنجاح' : 'Theme configuration exported successfully (JSON)',
      'success',
    );
  };

  const handleImportThemeJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.themeId) {
          onInstall(json.themeId, 'Modern Bento');
          toast(
            isAr ? `تم استيراد وتطبيق الثيم:${json.themeId}` : `Imported and applied theme: ${json.themeId}`,
            'success',
          );
        } else {
          toast(isAr ? 'هيكل ملف الثيم غير صالح' : 'Invalid theme JSON structure', 'error');
        }
      } catch (err) {
        toast(isAr ? 'فشل قراءة ملف JSON' : 'Failed to parse theme JSON file', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'متجر ثيمات منصة سوق' : 'Souq Platform Theme Store'}
          </p>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {isAr
              ? `سوق الثيمات المعتمدة · الباقة الحالية: ${plan.name} (${full ? 'كاملة المميزات' : 'أساسية'})`
              : `Official Theme Marketplace · Current Plan: ${plan.name} (${full ? 'Full' : 'Basic'})`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportThemeJson}
            accept=".json"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer hover:opacity-90 shadow-2xs"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
            title={isAr ? 'استيراد ثيم JSON' : 'Import Theme JSON'}
          >
            <Upload className="w-3.5 h-3.5 text-teal-600" />
            <span className="hidden sm:inline">{isAr ? 'استيراد ثيم' : 'Import Theme'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportThemeJson}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer hover:opacity-90 shadow-2xs"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
            title={isAr ? 'تصدير إعدادات الثيم JSON' : 'Export Theme JSON'}
          >
            <Download className="w-3.5 h-3.5 text-teal-600" />
            <span className="hidden sm:inline">{isAr ? 'تصدير الثيم' : 'Export Theme'}</span>
          </button>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isAr ? 'ابحث في الثيمات…' : 'Search themes…'}
            className="px-3 py-1.5 rounded-xl text-xs border w-full sm:w-48"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--input-fg)',
              borderColor: 'var(--border)',
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {listings.map(({ theme, meta }) => {
          const locked = meta.isProOnly && !full;
          const active = theme.id === activeThemeId;
          if (locked && !showLockedPreviews) return null;

          const themeTitle = isAr ? (theme.nameAr || theme.name) : (theme.nameEn || theme.name);
          const themeBlurb = isAr ? meta.blurbAr : meta.blurbEn;
          const themeCategory = isAr ? (theme.categoryAr || theme.category) : (theme.categoryEn || theme.category);
          const thumbSrc = resolveThemeMarketplaceThumbnail(theme);
          const styleChips = (theme.homepageStyles || []).slice(0, 3);

          return (
            <article
              key={theme.id}
              className="rounded-2xl border overflow-hidden flex flex-col min-h-0 group transition-shadow duration-200 hover:shadow-lg"
              style={{
                background: 'var(--surface)',
                borderColor: active ? 'var(--accent)' : 'var(--border)',
                boxShadow: 'var(--card-shadow)',
                opacity: locked ? 0.92 : 1,
              }}
            >
              {/* Salla-style multi-device preview (composed JPG or CSS device frames) */}
              <div
                className="relative w-full shrink-0 overflow-hidden select-none border-b"
                style={{ height: 220, borderColor: 'var(--border)', background: 'var(--hover-bg)' }}
              >
                {isThemeDeviceMockupUrl(thumbSrc) ? (
                  <img
                    src={thumbSrc}
                    alt={themeTitle}
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      if (!target.dataset.fallback) {
                        target.dataset.fallback = '1';
                        target.src = '/theme-mockups/device_common_retail.jpg';
                      }
                    }}
                    className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-[2500ms] ease-out group-hover:scale-[1.03]"
                  />
                ) : (
                  <ThemeDeviceMockup
                    src={thumbSrc}
                    stageColor={theme.previewColor}
                    alt={themeTitle}
                    onImgError={(e) => {
                      const target = e.target as HTMLImageElement;
                      if (!target.dataset.fallback) {
                        target.dataset.fallback = '1';
                        target.src = '/theme-mockups/device_common_retail.jpg';
                      }
                    }}
                  />
                )}

                <div className="absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-2 z-10 pointer-events-none">
                  <span className="max-w-[55%] truncate text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-lg bg-black/70 text-white backdrop-blur-[2px]">
                    {themeCategory}
                  </span>
                  {locked ? (
                    <span className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-black/80 text-white inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Pro
                    </span>
                  ) : meta.priceSar === 0 ? (
                    <span className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-600 text-white">
                      {isAr ? 'مجاني' : 'Free'}
                    </span>
                  ) : (
                    <span className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950">
                      {money(meta.priceSar)}/{isAr ? 'شهر' : 'mo'}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col gap-2.5 min-w-0">
                <div className="flex items-start gap-2 min-w-0">
                  <h3
                    className="text-sm font-bold leading-snug line-clamp-2 min-w-0 flex-1"
                    style={{ color: 'var(--text)' }}
                    title={themeTitle}
                  >
                    {themeTitle}
                  </h3>
                  <div className="flex items-center gap-0.5 text-[11px] font-bold text-amber-500 shrink-0 pt-0.5">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{Number(theme.rating || 0).toFixed(1)}</span>
                  </div>
                </div>

                <p
                  className="text-xs leading-relaxed font-medium line-clamp-2 min-h-[2.5rem]"
                  style={{ color: 'var(--muted)' }}
                  title={themeBlurb}
                >
                  {themeBlurb}
                </p>

                <div
                  className="inline-flex items-center gap-1.5 self-start max-w-full px-2 py-1 rounded-lg text-[10px] font-semibold"
                  style={{
                    background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))',
                    color: 'var(--text)',
                  }}
                >
                  <Globe className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span className="truncate">
                    {isAr ? 'العربية · الإنجليزية' : 'Arabic · English'}
                  </span>
                </div>

                {styleChips.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 max-h-[3.25rem] overflow-hidden">
                    {styleChips.map((s) => (
                      <span
                        key={s}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-md border truncate max-w-full"
                        style={{
                          borderColor: 'var(--border)',
                          color: 'var(--muted)',
                          background: 'var(--hover-bg)',
                        }}
                        title={s}
                      >
                        {s}
                      </span>
                    ))}
                    {(theme.homepageStyles || []).length > 3 ? (
                      <span className="text-[10px] font-semibold self-center" style={{ color: 'var(--muted)' }}>
                        +{(theme.homepageStyles || []).length - 3}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <div
                  className="mt-auto pt-3 flex items-center justify-between gap-3 border-t shrink-0"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span
                    className="text-xs font-bold truncate min-w-0"
                    style={{ color: 'var(--text)' }}
                  >
                    {active
                      ? (isAr ? 'نشط على المتجر' : 'Active')
                      : meta.priceSar === 0
                        ? (isAr ? 'مجاني' : 'Free')
                        : `${money(meta.priceSar)}/${isAr ? 'شهر' : 'mo'}`}
                  </span>
                  {active ? (
                    <span className="shrink-0 text-xs font-bold inline-flex items-center gap-1 text-emerald-600 whitespace-nowrap">
                      <Check className="w-3.5 h-3.5" />
                      {isAr ? 'مثبت' : 'Installed'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => install(theme, meta)}
                      className="shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 whitespace-nowrap"
                      style={{ background: locked ? 'var(--muted)' : 'var(--portal-cta)' }}
                    >
                      {locked ? <Lock className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                      {locked ? (isAr ? 'برو' : 'Pro') : (isAr ? 'تثبيت' : 'Install')}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {!full ? (
        <p
          className="text-[11px] rounded-xl border px-3 py-2"
          style={{
            background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <Sparkles className="w-3.5 h-3.5 inline me-1" style={{ color: 'var(--accent)' }} />
          {isAr
            ? 'الباقة الأساسية: تتضمن ثيم التجارة الإلكترونية الافتراضي. قم بالترقية إلى باقة برو للحصول على كافة الثيمات والتصاميم الحصرية.'
            : 'Basic Plan: Includes default Commerce Theme. Upgrade to Pro for the complete Souq Platform Theme Store catalog.'}
        </p>
      ) : null}
    </div>
  );
};

/** Small badge for App Store chrome — Final Master Admin = منصة سوق / Souq Platform */
export const AppStoreBrand: React.FC<{ subtitle?: string }> = ({ subtitle }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <SouqEMakkahMark isAr={isAr} className="shrink-0" />
      <div className="min-w-0">
        <h1 className="text-lg sm:text-xl font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
          {isAr ? 'متجر تطبيقات منصة سوق' : 'Souq Platform App Store'}
        </h1>
        <p className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
          {subtitle ||
            (isAr
              ? 'سوق الثيمات والتطبيقات والإضافات المعتمدة'
              : 'Themes Store · Apps & plugins — Souq Platform marketplace')}
        </p>
      </div>
    </div>
  );
};
