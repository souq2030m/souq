import React, { memo, useState } from 'react';
import { Image as ImageIcon, RotateCcw } from 'lucide-react';
import { MediaUploadField } from '../../common/MediaUploadField';
import { GlobalModal } from '../../common/GlobalModal';
import { usePrefs } from '../../../i18n/PrefsContext';
import {
  DEFAULT_SHELL_WALLPAPER_URL,
  defaultStoreChrome,
  hasShellWallpaperImage,
  isDefaultShellWallpaper,
  PLATFORM_CHROME_DEFAULTS,
  PLATFORM_SOLID_SHELL_BG,
  type StoreChromeBrand,
} from '../../../i18n/storeChrome';

type DefaultResetKind = 'wallpaper' | 'sidebarBg' | 'platformDefaults';

export const StoreChromeFields: React.FC<{
  chrome: StoreChromeBrand;
  onChange: (next: StoreChromeBrand) => void;
  /** Master gate — false = Holst defaults only (read-only). */
  customizeEnabled?: boolean;
}> = memo(function StoreChromeFields({ chrome, onChange, customizeEnabled = true }) {
  const { locale, setBrand } = usePrefs();
  const isAr = locale === 'ar';
  const locked = !customizeEnabled;
  const [pendingReset, setPendingReset] = useState<DefaultResetKind | null>(null);
  const wallpaperIsDefault = isDefaultShellWallpaper(chrome.shellWallpaper);
  const wallpaperHasImage = hasShellWallpaperImage(chrome.shellWallpaper);

  const syncBrandColors = (bg: string, text: string) => {
    setBrand({
      customBgHex: bg || null,
      customTextHex: text || null,
    });
  };

  const clearToSolidColor = () => {
    onChange({
      ...chrome,
      shellWallpaperPreset: 'custom',
      shellWallpaper: '',
      shellWallpaperBlur: PLATFORM_CHROME_DEFAULTS.shellWallpaperBlur,
      shellWallpaperOpacity: PLATFORM_CHROME_DEFAULTS.shellWallpaperOpacity,
      fill: chrome.bgImage ? 'image' : 'custom',
      customColor: chrome.customColor || PLATFORM_CHROME_DEFAULTS.customColor,
      pageBgColor: chrome.pageBgColor || PLATFORM_SOLID_SHELL_BG,
      pageTextColor: chrome.pageTextColor || '#0f172a',
      shellTextMode: chrome.pageTextColor ? 'custom' : 'light',
    });
    if (!chrome.pageBgColor) {
      syncBrandColors(PLATFORM_SOLID_SHELL_BG, chrome.pageTextColor || '#0f172a');
    }
  };

  const resetCopy: Record<
    DefaultResetKind,
    { titleEn: string; titleAr: string; bodyEn: string; bodyAr: string }
  > = {
    wallpaper: {
      titleEn: 'Reset wallpaper to default?',
      titleAr: 'إعادة الخلفية الافتراضية؟',
      bodyEn: 'This restores the platform default dashboard wallpaper for this store only.',
      bodyAr: 'سيُعاد خلفية لوحة التحكم الافتراضية للمنصة لهذا المتجر فقط.',
    },
    sidebarBg: {
      titleEn: 'Remove sidebar background image?',
      titleAr: 'إزالة صورة خلفية الشريط؟',
      bodyEn: 'Sidebar returns to the default panel look for this store only.',
      bodyAr: 'سيعود الشريط الجانبي للمظهر الافتراضي لهذا المتجر فقط.',
    },
    platformDefaults: {
      titleEn: 'Reset appearance to platform defaults?',
      titleAr: 'إعادة المظهر إلى إعدادات المنصة الافتراضية؟',
      bodyEn: 'Wallpaper and sidebar image reset to platform defaults for this store only. Click Save appearance after to lock. Other stores are not affected.',
      bodyAr: 'ستُعاد الخلفية وصورة الشريط إلى إعدادات المنصة الافتراضية لهذا المتجر فقط. بعد التأكيد اضغط «حفظ المظهر». المتاجر الأخرى لا تتأثر.',
    },
  };

  const applyPendingReset = () => {
    if (!pendingReset) return;
    if (pendingReset === 'wallpaper') {
      onChange({
        ...chrome,
        shellWallpaperPreset: 'custom',
        shellWallpaper: DEFAULT_SHELL_WALLPAPER_URL,
        shellWallpaperBlur: PLATFORM_CHROME_DEFAULTS.shellWallpaperBlur,
        shellWallpaperOpacity: PLATFORM_CHROME_DEFAULTS.shellWallpaperOpacity,
      });
    } else if (pendingReset === 'sidebarBg') {
      onChange({ ...chrome, fill: 'custom', bgImage: '', customColor: PLATFORM_CHROME_DEFAULTS.customColor });
    } else if (pendingReset === 'platformDefaults') {
      const next = {
        ...defaultStoreChrome(),
        bgImage: '',
        fontAr: chrome.fontAr,
        fontWeight: chrome.fontWeight,
        customFontFamilyAr: chrome.customFontFamilyAr,
        customFontUrlAr: chrome.customFontUrlAr,
        fontSizePx: chrome.fontSizePx,
      };
      onChange(next);
      syncBrandColors('', '');
    }
    setPendingReset(null);
  };

  return (
    <div
      className="u-settings-luxe space-y-5"
      style={{ fontFamily: 'var(--font-ui)', color: 'var(--plan-ink, var(--text, #0f172a))' }}
    >
      <div className="flex items-center gap-3 border-b pb-3.5" style={{ borderColor: 'var(--border)' }}>
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
          style={{
            background: 'color-mix(in srgb, var(--accent) 15%, var(--surface))',
            color: 'var(--accent)',
          }}
        >
          <ImageIcon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="font-extrabold text-sm tracking-tight u-settings-luxe__title">
            {isAr ? 'خلفية اللوحة والشريط' : 'Dashboard & sidebar backgrounds'}
          </h3>
          <p className="text-[11px] mt-0.5 u-settings-luxe__muted" style={{ color: 'var(--muted)' }}>
            {locked
              ? isAr
                ? 'المظهر الافتراضي مغلق — يفعّل المشرف العام التخصيص.'
                : 'Default look locked — Master enables customize.'
              : isAr
                ? 'صورة اختيارية خلف الزجاج، أو لون فقط. الشريط الجانبي منفصل.'
                : 'Optional photo behind glass, or solid color only. Sidebar image is separate.'}
          </p>
        </div>
      </div>

      <div
        className={locked ? 'pointer-events-none select-none opacity-55 space-y-5' : 'space-y-5'}
        aria-disabled={locked || undefined}
      >
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div
          className="space-y-3 p-4 rounded-2xl border min-w-0"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <ImageIcon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>{isAr ? 'خلفية الزجاج (لوحة التحكم)' : 'Glass dashboard wallpaper'}</span>
          </div>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {isAr
              ? wallpaperHasImage
                ? 'صورة خلف البطاقات الشفافة. احذفها لإظهار اللون.'
                : `لا صورة — اللون الصلب نشط (${chrome.pageBgColor || PLATFORM_SOLID_SHELL_BG}).`
              : wallpaperHasImage
                ? 'Photo behind frosted glass. Remove it to show solid color.'
                : `No photo — solid color active (${chrome.pageBgColor || PLATFORM_SOLID_SHELL_BG}).`}
          </p>
          <MediaUploadField
            label={isAr ? 'رفع خلفية مخصصة' : 'Upload custom wallpaper'}
            value={wallpaperHasImage ? chrome.shellWallpaper : ''}
            onChange={(url) => {
              const trimmed = (url || '').trim();
              if (!trimmed) {
                clearToSolidColor();
                return;
              }
              onChange({
                ...chrome,
                shellWallpaperPreset: 'custom',
                shellWallpaper: trimmed,
                shellWallpaperBlur: chrome.shellWallpaperBlur ?? PLATFORM_CHROME_DEFAULTS.shellWallpaperBlur,
                shellWallpaperOpacity: chrome.shellWallpaperOpacity ?? PLATFORM_CHROME_DEFAULTS.shellWallpaperOpacity,
              });
            }}
            aspectRatio="banner"
            allowedTypes={['image']}
            showUrlInput
            allowClear={wallpaperHasImage}
            chromeImageField="shellWallpaper"
            initialFolder="chrome"
            placeholder={isAr ? 'https://… رابط الصورة' : 'https://… image URL'}
          />
          {wallpaperHasImage ? (
            <div className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>{isAr ? 'ضبابية الخلفية' : 'Background blur'}</span>
                  <span className="font-mono opacity-70">{chrome.shellWallpaperBlur ?? 10}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={1}
                  value={chrome.shellWallpaperBlur ?? 10}
                  onChange={(e) =>
                    onChange({
                      ...chrome,
                      shellWallpaperPreset: 'custom',
                      shellWallpaper: chrome.shellWallpaper || DEFAULT_SHELL_WALLPAPER_URL,
                      shellWallpaperBlur: Number(e.target.value),
                    })
                  }
                  className="w-full cursor-pointer accent-[var(--accent)]"
                  aria-label={isAr ? 'ضبابية صورة الخلفية' : 'Wallpaper blur'}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>{isAr ? 'شفافية الخلفية' : 'Background opacity'}</span>
                  <span className="font-mono opacity-70">
                    {Math.round((chrome.shellWallpaperOpacity ?? 0.92) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={1}
                  value={Math.round((chrome.shellWallpaperOpacity ?? 0.92) * 100)}
                  onChange={(e) =>
                    onChange({
                      ...chrome,
                      shellWallpaperPreset: 'custom',
                      shellWallpaper: chrome.shellWallpaper || DEFAULT_SHELL_WALLPAPER_URL,
                      shellWallpaperOpacity: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full cursor-pointer accent-[var(--accent)]"
                  aria-label={isAr ? 'شفافية صورة الخلفية' : 'Wallpaper opacity'}
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="text-[11px] font-semibold cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                  onClick={() => clearToSolidColor()}
                >
                  {isAr ? 'إزالة الصورة · لون فقط' : 'Remove image · solid color'}
                </button>
                {!wallpaperIsDefault ? (
                  <button
                    type="button"
                    className="text-[11px] font-semibold cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                    onClick={() => setPendingReset('wallpaper')}
                  >
                    {isAr ? 'إعادة خلفية المنصة' : 'Reset to default wallpaper'}
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="text-[11px] font-semibold cursor-pointer"
              style={{ color: 'var(--accent)' }}
              onClick={() => setPendingReset('wallpaper')}
            >
              {isAr ? 'استعادة خلفية المنصة الافتراضية' : 'Restore platform default wallpaper'}
            </button>
          )}
        </div>

        <div
          className="space-y-3 p-4 rounded-2xl border min-w-0"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <ImageIcon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>{isAr ? 'صورة خلفية للشريط' : 'Sidebar background image'}</span>
          </div>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'اختياري — لهذا المتجر فقط. فارغ = مظهر الشريط الافتراضي.'
              : 'Optional — this store only. Empty = default sidebar panel.'}
          </p>
          <MediaUploadField
            label={isAr ? 'صورة الخلفية' : 'Background image'}
            value={chrome.bgImage}
            onChange={(url) => {
              const trimmed = (url || '').trim();
              onChange({
                ...chrome,
                fill: trimmed ? 'image' : 'custom',
                customColor: chrome.customColor || PLATFORM_CHROME_DEFAULTS.customColor,
                bgImage: trimmed,
              });
            }}
            aspectRatio="banner"
            allowedTypes={['image']}
            chromeImageField="bgImage"
            initialFolder="chrome"
          />
          {chrome.bgImage ? (
            <button
              type="button"
              className="text-[11px] font-semibold cursor-pointer"
              style={{ color: 'var(--accent)' }}
              onClick={() => setPendingReset('sidebarBg')}
            >
              {isAr ? 'إزالة صورة الخلفية' : 'Remove background image'}
            </button>
          ) : null}
        </div>
      </div>

      <div
        className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between p-3.5 rounded-xl border"
        style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
      >
        <div className="min-w-0">
          <div className="text-xs font-bold flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>{isAr ? 'الإعدادات الافتراضية للمنصة' : 'Platform defaults'}</span>
          </div>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'إعادة الخلفية وصورة الشريط للافتراضي — لهذا المتجر فقط.'
              : 'Reset wallpaper and sidebar image to defaults — this store only.'}
          </p>
        </div>
        <button
          type="button"
          className="unity-btn-primary shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
          onClick={() => setPendingReset('platformDefaults')}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden />
          {isAr ? 'إعادة الافتراضي' : 'Reset to defaults'}
        </button>
      </div>
      </div>

      <GlobalModal
        isOpen={!locked && pendingReset != null}
        onClose={() => setPendingReset(null)}
        role="alertdialog"
        aria-label={
          pendingReset
            ? isAr
              ? resetCopy[pendingReset].titleAr
              : resetCopy[pendingReset].titleEn
            : undefined
        }
        contentClassName="max-w-md"
      >
        {pendingReset ? (
          <div
            className="w-full rounded-[1.25rem] p-5 sm:p-6 space-y-4 shadow-2xl border"
            style={{
              background: 'var(--glass-fill-strong, var(--surface, #fff))',
              borderColor: 'var(--glass-border, var(--border))',
              color: 'var(--text)',
            }}
          >
            <h3 className="text-base font-black">
              {isAr ? resetCopy[pendingReset].titleAr : resetCopy[pendingReset].titleEn}
            </h3>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {isAr ? resetCopy[pendingReset].bodyAr : resetCopy[pendingReset].bodyEn}
            </p>
            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-1">
              <button
                type="button"
                className="px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer"
                style={{ borderColor: 'var(--border)', background: 'var(--bg)', color: 'var(--text)' }}
                onClick={() => setPendingReset(null)}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="unity-btn-primary px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
                onClick={applyPendingReset}
              >
                {isAr ? 'تأكيد' : 'Confirm'}
              </button>
            </div>
          </div>
        ) : null}
      </GlobalModal>
    </div>
  );
});
