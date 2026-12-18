import React, { useMemo, useState, useRef } from 'react';
import {
  Check,
  Copy,
  Download,
  Lock,
  Sparkles,
  Star,
  Globe,
  Upload,
  CreditCard,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { ThemeItem } from '../../types';
import type { Store } from '../../types';
import { planHasFullThemes, planInfoForStore } from '../../auth/plans';
import { FLOWERS_THEME_ID, FLOWERS_HOMEPAGES } from '../../themes/flowersPremium/pack';
import {
  isIncludedFreeTheme,
  isThemeDeviceMockupUrl,
  resolveThemeMarketplaceThumbnail,
  resolveThemeStoreMeta,
  type ThemeStoreMeta,
} from '../../auth/themeMarketplace';
import {
  MAX_THEME_COPIES,
  canCopyTheme,
  canDeleteTheme,
  isThemeCopy,
} from '../../auth/themeCopyRules';
import { useToast } from '../common/ToastProvider';
import { usePrefs } from '../../i18n/PrefsContext';
import { SouqEMakkahMark } from './SouqEMakkahLogo';
import { ThemeDeviceMockup } from './ThemeDeviceMockup';
import { GlobalModal } from './GlobalModal';

export type { ThemeStoreMeta };

type Props = {
  themes: ThemeItem[];
  store: Store;
  activeThemeId: string;
  onInstall: (themeId: string, homepageStyle: string) => void | Promise<void>;
  /** Buy paid theme — opens real payment / pending unlock flow */
  onBuy?: (theme: ThemeItem, meta: ThemeStoreMeta) => void | Promise<void>;
  /** Real theme clone for Installed Themes (max 4 copies). */
  onCopyTheme?: (theme: ThemeItem) => void | ThemeItem | Promise<void | ThemeItem>;
  /** Edit copy/original in admin without forcing Active. */
  onEditTheme?: (theme: ThemeItem) => void;
  /** Delete custom copy only (original protected). */
  onDeleteTheme?: (theme: ThemeItem) => void | Promise<void>;
  /** Master view can show all catalog; store view still lists Pro locked cards */
  showLockedPreviews?: boolean;
  /** installed = Active/Edit/Copy/Delete; market = Buy/Install for store */
  mode?: 'installed' | 'market' | string;
  onViewInStore?: () => void;
  /** Import / Export Theme JSON — Souq Point Master Admin only */
  showThemeJsonTools?: boolean;
};

/** Import / Export Theme JSON controls for Souq Point Master Admin. */
export const ThemeJsonIoButtons: React.FC<{
  store: Store;
  activeThemeId: string;
  onInstall: (themeId: string, homepageStyle: string) => void | Promise<void>;
}> = ({ store, activeThemeId, onInstall }) => {
  const { toast } = useToast();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const plan = planInfoForStore(store);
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
      } catch {
        toast(isAr ? 'فشل قراءة ملف JSON' : 'Failed to parse theme JSON file', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <>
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
    </>
  );
};

export const ThemeStoreGrid: React.FC<Props> = ({
  themes,
  store,
  activeThemeId,
  onInstall,
  onBuy,
  onCopyTheme,
  onEditTheme,
  onDeleteTheme,
  showLockedPreviews = true,
  mode = 'market',
  showThemeJsonTools = false,
}) => {
  const { toast } = useToast();
  const { money, locale } = usePrefs();
  const isAr = locale === 'ar';
  const full = planHasFullThemes(store);
  const plan = planInfoForStore(store);
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ThemeItem | null>(null);
  const isInstalledMode = mode === 'installed';

  const listings = useMemo(() => {
    return themes
      .map((theme) => {
        const meta = resolveThemeStoreMeta(theme, store);
        return { theme, meta };
      })
      .filter(({ theme, meta }) => {
        if (!q.trim()) return true;
        const hay = `${theme.name} ${theme.nameEn || ''} ${theme.category} ${theme.categoryEn || ''} ${meta.blurbAr} ${meta.blurbEn}`.toLowerCase();
        return hay.includes(q.trim().toLowerCase());
      });
  }, [themes, q, store]);

  const styleFor = (theme: ThemeItem) =>
    theme.id === FLOWERS_THEME_ID
      ? FLOWERS_HOMEPAGES[0]
      : theme.homepageStyles?.[0] || 'Modern Bento';

  const activateOrInstall = async (theme: ThemeItem, meta: ThemeStoreMeta) => {
    if (meta.isProOnly && !full) {
      toast(
        isAr
          ? 'باقة برو مطلوبة لتثبيت هذا الثيم على المتجر.'
          : 'Pro plan (or Master Pro grant) required to install this theme.',
        'error',
      );
      return;
    }
    const free = isIncludedFreeTheme(store.id, theme) || meta.priceSar === 0;
    if (!free && mode === 'market' && onBuy) {
      await onBuy(theme, meta);
      return;
    }
    setBusyId(theme.id);
    try {
      await onInstall(theme.id, styleFor(theme));
      const themeDisplayName = isAr ? (theme.nameAr || theme.name) : (theme.nameEn || theme.name);
      toast(
        isAr
          ? `تم تفعيل ثيم "${themeDisplayName}" — ثيم واحد فقط نشط`
          : `Theme "${themeDisplayName}" is now Active — only one theme active at a time`,
        'success',
      );
    } catch (err: any) {
      toast(
        isAr
          ? `تعذر تفعيل الثيم: ${String(err?.message || '')}`
          : `Could not activate theme: ${String(err?.message || '')}`,
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  const copyTheme = async (theme: ThemeItem) => {
    const gate = canCopyTheme(themes, theme);
    if (!gate.ok) {
      toast(
        isAr
          ? `الحد الأقصى ${MAX_THEME_COPIES} نسخ لكل ثيم`
          : `Maximum ${MAX_THEME_COPIES} copies per theme`,
        'error',
      );
      return;
    }
    if (onCopyTheme) {
      setBusyId(theme.id);
      try {
        await onCopyTheme(theme);
        toast(
          isAr
            ? 'تم إنشاء نسخة — عدّلها ثم فعّلها للمتجر'
            : 'Copy created — edit it, then Activate for storefront',
          'success',
        );
      } catch (err: any) {
        const msg = String(err?.message || '');
        toast(
          msg.startsWith('MAX_THEME_COPIES')
            ? isAr
              ? `الحد الأقصى ${MAX_THEME_COPIES} نسخ لكل ثيم`
              : `Maximum ${MAX_THEME_COPIES} copies per theme`
            : isAr
              ? `تعذر النسخ: ${msg}`
              : `Copy failed: ${msg}`,
          'error',
        );
      } finally {
        setBusyId(null);
      }
      return;
    }
    // Market / legacy fallback: export JSON only
    const payload = {
      themeId: theme.id,
      storeId: store.id,
      storeName: store.name,
      copiedAt: new Date().toISOString(),
      nameEn: theme.nameEn || theme.name,
      nameAr: theme.nameAr || theme.name,
    };
    const text = JSON.stringify(payload, null, 2);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${theme.id}-copy.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
    toast(isAr ? 'تم نسخ إعدادات الثيم' : 'Theme config copied', 'success');
  };

  const confirmDeleteCopy = async () => {
    if (!deleteTarget || !onDeleteTheme) return;
    if (!canDeleteTheme(deleteTarget)) {
      setDeleteTarget(null);
      toast(isAr ? 'لا يمكن حذف الثيم الأصلي' : 'Original theme cannot be deleted', 'error');
      return;
    }
    setBusyId(deleteTarget.id);
    try {
      await onDeleteTheme(deleteTarget);
      toast(isAr ? 'تم حذف النسخة' : 'Copy deleted', 'success');
      setDeleteTarget(null);
    } catch (err: any) {
      toast(
        isAr
          ? `تعذر الحذف: ${String(err?.message || '')}`
          : `Delete failed: ${String(err?.message || '')}`,
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold" style={{ color: 'var(--text)' }}>
            {mode === 'installed'
              ? isAr
                ? 'المظاهر المثبتة'
                : 'Installed Themes'
              : isAr
                ? 'متجر ثيمات سوق بوينت'
                : 'Souq Point Theme Store'}
          </p>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {mode === 'installed'
              ? isAr
                ? 'ثيم واحد نشط للمتجر · نسخ (حتى 4) · تعديل · حذف النسخ فقط'
                : 'Only one Active on storefront · Copy (max 4) · Edit · Delete copies only'
              : isAr
                ? `شراء الثيمات المدفوعة · الباقة: ${plan.name}`
                : `Buy paid themes · Plan: ${plan.name} (${full ? 'Full' : 'Basic'})`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {showThemeJsonTools ? (
            <ThemeJsonIoButtons store={store} activeThemeId={activeThemeId} onInstall={onInstall} />
          ) : null}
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
          const copyRow = isThemeCopy(theme);
          const allowDelete = isInstalledMode && canDeleteTheme(theme) && !!onDeleteTheme;
          const copyGate = canCopyTheme(themes, theme);

          return (
            <article
              key={theme.id}
              className="rounded-2xl border overflow-hidden flex flex-col min-h-0 group transition-shadow duration-200 hover:shadow-lg"
              style={{
                background: 'var(--surface)',
                borderColor: active ? 'var(--accent)' : 'var(--border)',
                boxShadow: 'var(--card-shadow)',
                /* Keep action row (Copy/Edit/Active) fully visible — status badge already marks inactive */
                opacity: locked ? 0.92 : 1,
              }}
            >
              {/* Badges ABOVE image — never overlay PC/mockup */}
              <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2 min-w-0">
                <span
                  className="max-w-[58%] truncate text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-lg"
                  style={{
                    background: 'color-mix(in srgb, var(--text) 88%, transparent)',
                    color: '#fff',
                  }}
                  title={themeCategory}
                >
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

              {/* Full device mockup — object-fit:contain, no crop, no text on image */}
              <div
                className="relative w-full shrink-0 overflow-hidden select-none border-y"
                style={{
                  aspectRatio: '16 / 10',
                  minHeight: 200,
                  borderColor: 'var(--border)',
                  background: 'var(--hover-bg)',
                }}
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
                    className="absolute inset-0 w-full h-full object-contain object-center"
                    style={{ objectFit: 'contain', objectPosition: 'center center' }}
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
                  className="mt-auto pt-3 flex flex-col gap-2 border-t shrink-0"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="text-xs font-bold truncate min-w-0" style={{ color: 'var(--text)' }}>
                      {active
                        ? isAr
                          ? 'نشط الآن'
                          : 'Active now'
                        : isInstalledMode
                          ? copyRow
                            ? isAr
                              ? 'نسخة · غير نشطة'
                              : 'Copy · inactive'
                            : isAr
                              ? 'غير نشط للمتجر'
                              : 'Inactive on storefront'
                          : meta.priceSar === 0
                            ? isAr
                              ? 'مجاني'
                              : 'Free'
                            : `${money(meta.priceSar)}/${isAr ? 'شهر' : 'mo'}`}
                    </span>
                    {active ? (
                      <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                        {isAr ? 'نشط' : 'Active'}
                      </span>
                    ) : copyRow ? (
                      <span
                        className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ background: 'var(--hover-bg)', color: 'var(--muted)' }}
                      >
                        {isAr ? 'نسخة' : 'Copy'}
                      </span>
                    ) : null}
                  </div>
                  {isInstalledMode ? (
                    <div className={`grid gap-1.5 ${allowDelete ? 'grid-cols-4' : 'grid-cols-3'}`}>
                      <button
                        type="button"
                        disabled={active || busyId === theme.id}
                        onClick={() => void activateOrInstall(theme, meta)}
                        className="px-1 py-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-0.5 cursor-pointer disabled:cursor-default shadow-sm ring-1"
                        style={{
                          background: active ? '#059669' : 'color-mix(in srgb, #059669 16%, var(--surface))',
                          color: active ? '#ffffff' : '#047857',
                          border: active ? '1px solid #047857' : '1px solid color-mix(in srgb, #059669 55%, var(--border))',
                          opacity: active ? 1 : busyId === theme.id ? 0.6 : 1,
                        }}
                        title={isAr ? 'تفعيل هذا الثيم فقط على الواجهة' : 'Make this the only Active storefront theme'}
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.75} />
                        {isAr ? 'نشط' : 'Active'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === theme.id || !onEditTheme}
                        onClick={() => onEditTheme?.(theme)}
                        className="px-1 py-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-0.5 cursor-pointer hover:opacity-95 disabled:opacity-45 shadow-sm ring-1"
                        style={{
                          /* Do not put "portal-cta" in inline style — portal CSS forces white text on those buttons. */
                          background: onEditTheme
                            ? 'color-mix(in srgb, var(--accent) 18%, var(--surface))'
                            : 'var(--hover-bg)',
                          color: onEditTheme ? 'var(--text)' : 'var(--muted)',
                          border: onEditTheme
                            ? '1px solid color-mix(in srgb, var(--accent) 50%, var(--border))'
                            : '1px solid var(--border)',
                        }}
                        title={
                          isAr
                            ? 'تعديل دون إظهار على الواجهة حتى التفعيل'
                            : 'Edit without storefront show until Active'
                        }
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                        {isAr ? 'تعديل' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === theme.id || !copyGate.ok}
                        onClick={() => void copyTheme(theme)}
                        className="px-1 py-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-0.5 cursor-pointer hover:opacity-95 disabled:opacity-45 shadow-sm ring-1"
                        style={{
                          background: copyGate.ok
                            ? 'color-mix(in srgb, var(--accent) 22%, var(--surface))'
                            : 'var(--hover-bg)',
                          color: copyGate.ok ? 'var(--text)' : 'var(--muted)',
                          border: copyGate.ok
                            ? '1px solid color-mix(in srgb, var(--accent) 55%, var(--border))'
                            : '1px solid var(--border)',
                        }}
                        title={
                          copyGate.ok
                            ? isAr
                              ? `نسخ (${copyGate.copies}/${MAX_THEME_COPIES})`
                              : `Copy (${copyGate.copies}/${MAX_THEME_COPIES})`
                            : isAr
                              ? `الحد ${MAX_THEME_COPIES} نسخ`
                              : `Max ${MAX_THEME_COPIES} copies`
                        }
                      >
                        <Copy className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                        {isAr ? 'نسخ' : 'Copy'}
                      </button>
                      {allowDelete ? (
                        <button
                          type="button"
                          disabled={busyId === theme.id}
                          onClick={() => setDeleteTarget(theme)}
                          className="px-1 py-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-0.5 cursor-pointer hover:opacity-95 disabled:opacity-50 shadow-sm ring-1"
                          style={{
                            background: 'color-mix(in srgb, #e11d48 12%, var(--surface))',
                            color: '#be123c',
                            border: '1px solid color-mix(in srgb, #e11d48 40%, var(--border))',
                          }}
                          title={isAr ? 'حذف هذه النسخة' : 'Delete this copy'}
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={2.5} />
                          {isAr ? 'حذف' : 'Delete'}
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        disabled={active || busyId === theme.id}
                        onClick={() => void activateOrInstall(theme, meta)}
                        className="px-1.5 py-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:cursor-default shadow-sm ring-1"
                        style={{
                          background: active ? '#059669' : 'color-mix(in srgb, #059669 16%, var(--surface))',
                          color: active ? '#ffffff' : '#047857',
                          border: active ? '1px solid #047857' : '1px solid color-mix(in srgb, #059669 55%, var(--border))',
                          boxShadow: active
                            ? '0 0 0 1px color-mix(in srgb, #059669 40%, transparent)'
                            : 'none',
                          opacity: active ? 1 : busyId === theme.id ? 0.6 : 1,
                        }}
                        title={isAr ? 'تفعيل هذا الثيم فقط' : 'Make this the only Active theme'}
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.75} />
                        {isAr ? 'نشط' : 'Active'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === theme.id}
                        onClick={() => void activateOrInstall(theme, meta)}
                        className="px-1.5 py-2 rounded-lg text-[11px] font-extrabold text-white inline-flex items-center justify-center gap-1 cursor-pointer hover:opacity-90 disabled:opacity-60 shadow-sm"
                        style={{ background: locked ? 'var(--muted)' : 'var(--portal-cta)' }}
                      >
                        {locked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : meta.priceSar > 0 && !isIncludedFreeTheme(store.id, theme) ? (
                          <CreditCard className="w-3.5 h-3.5" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        {locked
                          ? isAr
                            ? 'برو'
                            : 'Pro'
                          : meta.priceSar > 0 && !isIncludedFreeTheme(store.id, theme)
                            ? isAr
                              ? 'شراء'
                              : 'Buy'
                            : isAr
                              ? 'تثبيت'
                              : 'Install'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyTheme(theme)}
                        className="px-1.5 py-2 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer hover:opacity-95 shadow-sm ring-1"
                        style={{
                          background: 'color-mix(in srgb, var(--accent) 18%, var(--surface))',
                          color: 'var(--accent)',
                          border: '1px solid color-mix(in srgb, var(--accent) 50%, var(--border))',
                        }}
                      >
                        <Copy className="w-3.5 h-3.5" strokeWidth={2.5} />
                        {isAr ? 'نسخ' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <GlobalModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        role="alertdialog"
        aria-label={isAr ? 'تأكيد حذف النسخة' : 'Confirm delete copy'}
        contentClassName="w-full max-w-md mx-4"
      >
        <div
          className="rounded-2xl border p-5 space-y-4 shadow-xl"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <h3 className="text-base font-extrabold">
            {isAr ? 'تأكيد الحذف' : 'Confirm delete'}
          </h3>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            {isAr
              ? `هل تريد حذف النسخة «${deleteTarget ? deleteTarget.nameAr || deleteTarget.name : ''}»؟ الثيم الأصلي لن يُحذف.`
              : `Delete copy “${deleteTarget ? deleteTarget.nameEn || deleteTarget.name : ''}”? The original theme stays.`}
          </p>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer"
              style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={!!busyId}
              onClick={() => void confirmDeleteCopy()}
              className="unity-btn-primary px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
              style={{ background: '#be123c' }}
            >
              {isAr ? 'حذف النسخة' : 'Delete copy'}
            </button>
          </div>
        </div>
      </GlobalModal>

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
            : 'Basic Plan: Includes default Commerce Theme. Upgrade to Pro for the complete Souq Point Theme Store catalog.'}
        </p>
      ) : null}
    </div>
  );
};

/** Small badge for App Store chrome — Master brand = سوق بوينت / Souq Point */
export const AppStoreBrand: React.FC<{ subtitle?: string; title?: string }> = ({ subtitle, title }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <SouqEMakkahMark isAr={isAr} className="shrink-0" />
      <div className="min-w-0">
        <h1 className="text-lg sm:text-xl font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
          {title || (isAr ? 'سوق التطبيقات' : 'App Market')}
        </h1>
        <p className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
          {subtitle ||
            (isAr
              ? 'سوق الثيمات والتطبيقات والإضافات المعتمدة'
              : 'Themes Store · Apps & plugins — Souq Point marketplace')}
        </p>
      </div>
    </div>
  );
};
