import React, {
  lazy,
  Suspense,
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useAdminInnerLayer } from '../../hooks/useAdminInnerLayer';
import {
  Settings,
  Globe,
  Check,
  Palette,
  Clock,
  Coins,
  MessageSquare,
  Image as ImageIcon,
  Phone,
  Mail,
  RefreshCw,
  ArrowLeft,
  Save,
  CreditCard,
  KeyRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { PortalHubCard } from '../common/PortalHubCard';
import { bumpStore } from '../../api/cacheTags';
import { useToast } from '../common/ToastProvider';
import { CURRENCIES, type DisplayCurrency } from '../../i18n/prefs';
import { MediaUploadField } from '../common/MediaUploadField';

import {
  bustMediaUrl,
  hydrateStoreIdentityFromApi,
  readStoreIdentity,
  resolveStoreDisplayName,
  splitStoreName,
  writeStoreIdentity,
  type StoreIdentitySettings,
} from '../../themes/settings/storeIdentity';
import {
  persistAllThemeSettingsNow,
  readAllThemeSettings,
} from '../../themes/settings/themeSettingsStore';
import {
  bindStoreChrome,
  setStoreAppearanceCustomizeAllowed,
  currentChromeRevision,
  flushBindStoreChrome,
  flushCacheStoreChrome,
  isDefaultShellWallpaper,
  loadStoreChrome,
  markChromeImageCleared,
  patchShellWallpaperFx,
  PLATFORM_CHROME_DEFAULTS,
  readChromeCache,
  readPendingChrome,
  rememberPendingChrome,
  saveStoreChrome,
  scheduleBindStoreChrome,
  scheduleCacheStoreChrome,
  STORE_CHROME_SYNC_EVENT,
  STORE_FONTS_CUSTOMIZE_OPEN,
  type StoreChromeBrand,
} from '../../i18n/storeChrome';
import { deleteChromeImage } from '../../i18n/storeChromeImageStore';
import { applyPortalHead } from '../../utils/portalHead';
import { StorePayments } from './StorePayments';
import {
  loadPaymentViewSerial,
  savePaymentViewSerial,
  readCachedPaymentViewSerial,
} from './payments/paymentViewSerial';

const BrandingPanel = lazy(() =>
  import('../common/BrandingPanel').then((m) => ({ default: m.BrandingPanel })),
);
const StoreChromeFields = lazy(() =>
  import('./settings/StoreChromeFields').then((m) => ({ default: m.StoreChromeFields })),
);

type SettingsTab =
  | 'general'
  | 'localization'
  | 'appearance'
  | 'payments';

type StoreSettingsProps = {
  onNavigateTab?: (tab: string) => void;
};

export const StoreSettings: React.FC<StoreSettingsProps> = ({ onNavigateTab }) => {
  const { activeStore } = useTenant();
  const { locale, setLocale, currency, setCurrency, money, allowedLocales, setBrand } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const [chrome, setChrome] = useState<StoreChromeBrand>(() => readChromeCache(activeStore.id));
  const [chromeDirty, setChromeDirty] = useState(false);
  const [chromeSaving, setChromeSaving] = useState(false);

  const appearanceUnlocked = Boolean(activeStore.appearanceCustomize);
  const fontsUnlocked = STORE_FONTS_CUSTOMIZE_OPEN || appearanceUnlocked;

  const hydrateStoreTypography = (next: StoreChromeBrand) => {
    if (!appearanceUnlocked && !fontsUnlocked) {
      setBrand({
        customFontFamilyAr: '',
        customFontUrlAr: '',
        fontSizePx: 16,
        customBgHex: null,
        customTextHex: null,
      });
      return;
    }
    if (!appearanceUnlocked) {
      setBrand({
        ...(next.fontAr ? { fontAr: next.fontAr, font: next.fontAr } : { fontAr: 'tajawal', font: 'tajawal' }),
        ...(next.fontWeight ? { fontWeight: next.fontWeight } : {}),
        customFontFamilyAr: next.customFontFamilyAr || '',
        customFontUrlAr: next.customFontUrlAr || '',
        fontSizePx: typeof next.fontSizePx === 'number' ? next.fontSizePx : 16,
        customBgHex: null,
        customTextHex: null,
      });
      return;
    }
    const pageBg = next.pageBgColor || '';
    // Always apply this store_id’s fonts + page colors — empty clears previous tenant leak
    setBrand({
      ...(next.fontAr ? { fontAr: next.fontAr, font: next.fontAr } : {}),
      ...(next.fontWeight ? { fontWeight: next.fontWeight } : {}),
      customFontFamilyAr: next.customFontFamilyAr || '',
      customFontUrlAr: next.customFontUrlAr || '',
      fontSizePx: typeof next.fontSizePx === 'number' ? next.fontSizePx : 16,
      customBgHex: pageBg || null,
      customTextHex: next.pageTextColor || null,
    });
  };

  useEffect(() => {
    let stop = false;
    const cached = readChromeCache(activeStore.id);
    setChrome(cached);
    setChromeDirty(false);
    bindStoreChrome(activeStore.id, cached);
    hydrateStoreTypography(cached);
    const seen = currentChromeRevision();
    void loadStoreChrome(activeStore.id).then((next) => {
      // Skip if merchant already painted a newer chrome (upload / slider) during fetch
      if (stop || currentChromeRevision() !== seen) return;
      // Only apply when load enriched wallpaper/CDN URL or timestamp — avoid visual snap-back
      const sameDesign =
        next.palette === cached.palette &&
        next.fill === cached.fill &&
        next.customColor === cached.customColor &&
        next.gradientFrom === cached.gradientFrom &&
        next.gradientTo === cached.gradientTo &&
        next.sidebarDesign === cached.sidebarDesign &&
        next.shellWallpaperPreset === cached.shellWallpaperPreset &&
        next.shellWallpaperBlur === cached.shellWallpaperBlur &&
        next.shellWallpaperOpacity === cached.shellWallpaperOpacity &&
        next.shellWallpaper === cached.shellWallpaper &&
        next.bgImage === cached.bgImage &&
        next.pageBgColor === cached.pageBgColor &&
        next.pageTextColor === cached.pageTextColor &&
        next.dashboardLookId === cached.dashboardLookId &&
        next.fontAr === cached.fontAr &&
        next.fontWeight === cached.fontWeight &&
        next.fontSizePx === cached.fontSizePx;
      if (sameDesign) return;
      setChrome(next);
      bindStoreChrome(activeStore.id, next);
      hydrateStoreTypography(next);
    });
    return () => {
      stop = true;
    };
  }, [activeStore.id, appearanceUnlocked, fontsUnlocked]);

  useEffect(() => {
    const onRemote = (ev: Event) => {
      const detail = (ev as CustomEvent<{ storeId?: string; chrome?: StoreChromeBrand }>).detail;
      if (!detail?.chrome || detail.storeId !== activeStore.id) return;
      if (chromeDirty) return;
      setChrome(detail.chrome);
      bindStoreChrome(activeStore.id, detail.chrome);
      hydrateStoreTypography(detail.chrome);
    };
    window.addEventListener(STORE_CHROME_SYNC_EVENT, onRemote);
    return () => window.removeEventListener(STORE_CHROME_SYNC_EVENT, onRemote);
  }, [activeStore.id, chromeDirty, appearanceUnlocked, fontsUnlocked]);

  useEffect(() => {
    setStoreAppearanceCustomizeAllowed(activeStore.id, appearanceUnlocked);
  }, [activeStore.id, appearanceUnlocked]);

  const updateChrome = (next: StoreChromeBrand) => {
    // Master OFF: colors stay Holst. Fonts may still change while STORE_FONTS_CUSTOMIZE_OPEN.
    if (!appearanceUnlocked) {
      const fontOnly: StoreChromeBrand = {
        ...chrome,
        fontAr: next.fontAr,
        fontWeight: next.fontWeight,
        customFontFamilyAr: next.customFontFamilyAr,
        customFontUrlAr: next.customFontUrlAr,
        fontSizePx: next.fontSizePx,
      };
      const fontsChanged =
        (fontOnly.fontAr || '') !== (chrome.fontAr || '') ||
        (fontOnly.fontWeight || '') !== (chrome.fontWeight || '') ||
        (fontOnly.customFontFamilyAr || '') !== (chrome.customFontFamilyAr || '') ||
        (fontOnly.customFontUrlAr || '') !== (chrome.customFontUrlAr || '') ||
        (fontOnly.fontSizePx || 16) !== (chrome.fontSizePx || 16);
      if (fontsUnlocked && fontsChanged) {
        next = fontOnly;
      } else {
        const clearingOnly =
          !(next.pageBgColor || '').trim() &&
          !(next.pageTextColor || '').trim() &&
          !(next.pageModalColor || '').trim() &&
          !(next.pageModalHeaderColor || '').trim() &&
          !(next.pageSidebarColor || '').trim() &&
          !(next.pageHoverTextColor || '').trim() &&
          !(next.pageScrollbarColor || '').trim();
        if (!clearingOnly) return;
      }
    }
    const pageBgRaw = (next.pageBgColor || '').trim();
    const normalized: StoreChromeBrand = {
      ...next,
      pageBgColor: pageBgRaw,
      shellWallpaperBlur:
        typeof next.shellWallpaperBlur === 'number' ? next.shellWallpaperBlur : 10,
      shellWallpaperOpacity:
        typeof next.shellWallpaperOpacity === 'number' ? next.shellWallpaperOpacity : 0.92,
      updatedAt: Date.now(),
    };
    // Empty wallpaper = solid color mode (clear any previous photo, including platform default)
    const prevShell = (chrome.shellWallpaper || '').trim();
    const nextShell = (normalized.shellWallpaper || '').trim();
    const clearedShell = !nextShell && Boolean(prevShell);
    const clearedBg = !normalized.bgImage && Boolean(chrome.bgImage);
    if (clearedShell) {
      markChromeImageCleared(activeStore.id, 'shellWallpaper', true);
      void deleteChromeImage(activeStore.id, 'shellWallpaper');
      void import('../../i18n/shellWallpaperLuma').then(({ clearShellWallpaperLumaCache }) => {
        clearShellWallpaperLumaCache();
      });
    } else if (nextShell && !isDefaultShellWallpaper(nextShell)) {
      markChromeImageCleared(activeStore.id, 'shellWallpaper', false);
    } else if (isDefaultShellWallpaper(nextShell)) {
      markChromeImageCleared(activeStore.id, 'shellWallpaper', true);
    }
    if (clearedBg) {
      markChromeImageCleared(activeStore.id, 'bgImage', true);
      void deleteChromeImage(activeStore.id, 'bgImage');
    } else if (normalized.bgImage) {
      markChromeImageCleared(activeStore.id, 'bgImage', false);
    }

    const onlyWallpaperFx =
      nextShell === prevShell &&
      (normalized.bgImage || '') === (chrome.bgImage || '') &&
      (normalized.pageBgColor || '') === (chrome.pageBgColor || '') &&
      (normalized.pageTextColor || '') === (chrome.pageTextColor || '') &&
      (normalized.fontAr || '') === (chrome.fontAr || '') &&
      (normalized.fontWeight || '') === (chrome.fontWeight || '') &&
      (normalized.fontSizePx || 16) === (chrome.fontSizePx || 16) &&
      (normalized.shellWallpaperBlur !== chrome.shellWallpaperBlur ||
        normalized.shellWallpaperOpacity !== chrome.shellWallpaperOpacity);

    setChrome(normalized);
    setChromeDirty(true);
    rememberPendingChrome(activeStore.id, normalized);
    if (normalized.fill === 'custom' && !/^#[0-9a-fA-F]{6}$/.test(normalized.customColor)) return;
    if (onlyWallpaperFx) {
      patchShellWallpaperFx(normalized.shellWallpaperBlur, normalized.shellWallpaperOpacity);
      scheduleCacheStoreChrome(activeStore.id, normalized);
    } else {
      scheduleBindStoreChrome(activeStore.id, normalized);
      scheduleCacheStoreChrome(activeStore.id, normalized);
    }
    // Glass wallpaper / sidebar bg remove must hit live MySQL immediately (local OK, live was restoring)
    if (clearedShell || clearedBg) {
      flushBindStoreChrome();
      flushCacheStoreChrome();
      void saveStoreChrome(activeStore.id, normalized).then(() => {
        setChromeDirty(false);
      });
    }
  };

  const chromeSaveTimer = useRef<number | null>(null);

  const saveChromeAppearance = async (quiet = false) => {
    if (chromeSaving) return;
    setChromeSaving(true);
    try {
      flushBindStoreChrome();
      flushCacheStoreChrome();
      const latest = readPendingChrome(activeStore.id) || chrome;
      const startedAt = latest.updatedAt || 0;
      await saveStoreChrome(activeStore.id, latest);
      const newer = readPendingChrome(activeStore.id);
      if (newer && (newer.updatedAt || 0) > startedAt) {
        setChrome(newer);
        bindStoreChrome(activeStore.id, newer);
        setChromeDirty(true);
        return;
      }
      const confirmed = await loadStoreChrome(activeStore.id);
      setChrome(confirmed);
      bindStoreChrome(activeStore.id, confirmed);
      hydrateStoreTypography(confirmed);
      setChromeDirty(false);
      if (!quiet) {
        toast(isAr ? 'تم حفظ مظهر هذا المتجر' : 'This store appearance was saved', 'success');
      }
    } catch {
      toast(
        isAr ? 'تعذر حفظ المظهر. الخلفية ما زالت على هذا الجهاز.' : 'Could not save appearance. Wallpaper stays on this device.',
        'error',
      );
    } finally {
      setChromeSaving(false);
    }
  };

  // Color / font / image change persists for this store_id without waiting on Save.
  useEffect(() => {
    if (!chromeDirty || chromeSaving) return;
    if (!appearanceUnlocked && !fontsUnlocked) return;
    if (chromeSaveTimer.current) window.clearTimeout(chromeSaveTimer.current);
    chromeSaveTimer.current = window.setTimeout(() => {
      chromeSaveTimer.current = null;
      void saveChromeAppearance(true);
    }, 700);
    return () => {
      if (chromeSaveTimer.current) window.clearTimeout(chromeSaveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce on dirty chrome stamp
  }, [chromeDirty, chrome.updatedAt, appearanceUnlocked, fontsUnlocked, activeStore.id]);

  // null = settings hub (big buttons); set = open that section
  const [activeTab, setActiveTab] = useState<SettingsTab | null>(null);
  const closeSettingsInner = useCallback(() => setActiveTab(null), []);
  const { requestClose: requestCloseSettingsInner } = useAdminInnerLayer(
    activeTab !== null,
    closeSettingsInner,
  );

  /** Sidebar deep-link: Appearance / Payments only (Search/WhatsApp/Plan removed from Settings page) */
  useEffect(() => {
    const applyView = (view: string | null | undefined) => {
      if (view === 'appearance') {
        setActiveTab('appearance');
        return;
      }
      if (view === 'payments') {
        setActiveTab('payments');
      }
    };
    try {
      applyView(sessionStorage.getItem('unityteck-settings-view'));
      sessionStorage.removeItem('unityteck-settings-view');
    } catch {
      /* storage may be unavailable */
    }
    const onView = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      applyView(detail);
    };
    window.addEventListener('unityteck-settings-view', onView);
    return () => window.removeEventListener('unityteck-settings-view', onView);
  }, []);

  // General Settings State
  const storeIdentity = useMemo(() => {
    return readStoreIdentity(activeStore.id, activeStore);
  }, [activeStore.id, activeStore]);

  const splitName = splitStoreName(storeIdentity);
  const [storeNameEn, setStoreNameEn] = useState(splitName.storeNameEn);
  const [storeNameAr, setStoreNameAr] = useState(splitName.storeNameAr);
  const [taglineEn, setTaglineEn] = useState(storeIdentity.taglineEn || '');
  const [taglineAr, setTaglineAr] = useState(storeIdentity.taglineAr || '');
  const [storeEmail, setStoreEmail] = useState(storeIdentity.email || '');
  const [storePhone, setStorePhone] = useState(storeIdentity.phone || '');
  const [logoUrl, setLogoUrl] = useState(
    storeIdentity.logoUrl || activeStore.logo || ''
  );
  const [faviconUrl, setFaviconUrl] = useState(
    storeIdentity.faviconUrl || activeStore.favicon || '',
  );
  const [customDomain, setCustomDomain] = useState(
    activeStore.custom_domain || activeStore.domain || `${activeStore.slug}.saudi-stores.com`,
  );
  // Regional Settings State
  const [timezone, setTimezone] = useState('Asia/Riyadh');

  // Contact WhatsApp + Instagram on General identity (not separate WhatsApp hub)
  const [whatsappNumber, setWhatsappNumber] = useState(storeIdentity.whatsapp || '');
  const [socialLinks, setSocialLinks] = useState({
    instagram: { enabled: Boolean(storeIdentity.instagram), url: storeIdentity.instagram || '' },
  });
  const [generalSaving, setGeneralSaving] = useState(false);
  const [paymentViewSerial, setPaymentViewSerial] = useState(() =>
    readCachedPaymentViewSerial(activeStore?.id || ''),
  );
  const [paymentSerialPersisted, setPaymentSerialPersisted] = useState(() =>
    Boolean(readCachedPaymentViewSerial(activeStore?.id || '').trim()),
  );
  const [paymentSerialSaving, setPaymentSerialSaving] = useState(false);

  const applyIdentityToForm = (next: StoreIdentitySettings) => {
    const names = splitStoreName(next);
    setStoreNameEn(names.storeNameEn);
    setStoreNameAr(names.storeNameAr);
    setTaglineEn(next.taglineEn || '');
    setTaglineAr(next.taglineAr || '');
    setStoreEmail(next.email || '');
    setStorePhone(next.phone || '');
    setLogoUrl(next.logoUrl || '');
    setFaviconUrl(next.faviconUrl || '');
    setWhatsappNumber(next.whatsapp || '');
    setSocialLinks((prev) => ({
      ...prev,
      instagram: {
        enabled: Boolean(String(next.instagram || '').trim()),
        url: String(next.instagram || '').trim(),
      },
    }));
  };

  // Keep form in sync when switching stores — local paint then Hostinger hydrate (isolated)
  useEffect(() => {
    let cancelled = false;
    const local = readStoreIdentity(activeStore.id, activeStore);
    applyIdentityToForm(local);
    setCustomDomain(
      activeStore.custom_domain || activeStore.domain || `${activeStore.slug}.saudi-stores.com`,
    );
    const cached = readCachedPaymentViewSerial(activeStore.id);
    setPaymentViewSerial(cached);
    setPaymentSerialPersisted(Boolean(cached));
    void hydrateStoreIdentityFromApi(activeStore.id, activeStore).then((remote) => {
      if (cancelled) return;
      applyIdentityToForm(remote);
      applyPortalHead({
        portal: 'store',
        storeName: resolveStoreDisplayName(remote, isAr, activeStore.name),
        faviconUrl: remote.faviconUrl || null,
        logoUrl: remote.logoUrl || activeStore.logo || null,
      });
    });
    void loadPaymentViewSerial(activeStore.id).then((serial) => {
      if (cancelled) return;
      setPaymentViewSerial(serial);
      setPaymentSerialPersisted(Boolean(serial.trim()));
    });
    return () => {
      cancelled = true;
    };
  }, [activeStore.id]);

  const handleSavePaymentViewSerial = async () => {
    if (paymentSerialSaving) return;
    const next = paymentViewSerial.trim();
    if (next.length < 4) {
      toast(
        isAr ? 'الرقم التسلسلي يجب أن يكون 4 أحرف على الأقل' : 'Serial must be at least 4 characters',
        'error',
      );
      return;
    }
    setPaymentSerialSaving(true);
    try {
      await savePaymentViewSerial(activeStore.id, next);
      setPaymentSerialPersisted(true);
      toast(
        isAr
          ? 'تم حفظ رقم فتح المدفوعات — الآن افتح صفحة المدفوعات واضغط إظهار'
          : 'Payment serial saved — open Payments and tap Show',
        'success',
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      toast(
        code === 'serial_too_short'
          ? isAr
            ? 'الرقم التسلسلي قصير جداً'
            : 'Serial is too short'
          : isAr
            ? 'تعذر حفظ الرقم التسلسلي'
            : 'Could not save payment serial',
        'error',
      );
    } finally {
      setPaymentSerialSaving(false);
    }
  };

  // Purge cache state
  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generalSaving) return;
    setGeneralSaving(true);
    const enName = storeNameEn.trim();
    const arName = storeNameAr.trim();
    const logoForSave = bustMediaUrl(logoUrl);
    const faviconForSave = bustMediaUrl(faviconUrl);
    const baseIdentity = readStoreIdentity(activeStore.id, activeStore);
    const identityWithBust: StoreIdentitySettings = {
      ...baseIdentity,
      storeNameEn: enName,
      storeNameAr: arName,
      // Primary name keeps EN when set; otherwise AR — never wipe the other language
      storeName: enName || arName || baseIdentity.storeName,
      taglineEn,
      taglineAr,
      logoUrl: logoForSave || logoUrl || '',
      // Empty favicon → same-store logo (browser tab matches store brand)
      faviconUrl: faviconForSave || faviconUrl || logoForSave || logoUrl || '',
      email: storeEmail,
      phone: storePhone,
      whatsapp: whatsappNumber,
      instagram: socialLinks.instagram?.url || '',
      updatedAt: new Date().toISOString(),
    };
    try {
      const currThemeSettings = readAllThemeSettings(activeStore.id, activeStore);
      const nextHeader = currThemeSettings.customHeader
        ? {
            ...currThemeSettings.customHeader,
            logo: {
              ...(currThemeSettings.customHeader.logo || {}),
              ...(enName ? { titleEn: enName } : {}),
              ...(arName ? { titleAr: arName } : {}),
              ...(identityWithBust.logoUrl ? { imageUrl: identityWithBust.logoUrl } : {}),
              applyTitle: true,
            },
          }
        : currThemeSettings.customHeader;
      await persistAllThemeSettingsNow(activeStore.id, {
        ...currThemeSettings,
        identity: identityWithBust,
        ...(nextHeader ? { customHeader: nextHeader } : {}),
      });
      if (logoForSave && logoForSave !== logoUrl) setLogoUrl(logoForSave);
      if (faviconForSave && faviconForSave !== faviconUrl) setFaviconUrl(faviconForSave);
      bumpStore(activeStore.id, 'settings');
      bumpStore(activeStore.id, 'theme');
      window.dispatchEvent(
        new CustomEvent('unityteck-store-updated', {
          detail: {
            storeId: activeStore.id,
            name: enName || arName,
            nameEn: enName,
            nameAr: arName,
            logo: identityWithBust.logoUrl,
            favicon: identityWithBust.faviconUrl || identityWithBust.logoUrl || '',
          },
        }),
      );
      applyPortalHead({
        portal: 'store',
        storeName: resolveStoreDisplayName(identityWithBust, isAr, enName || arName),
        faviconUrl: identityWithBust.faviconUrl || null,
        logoUrl: identityWithBust.logoUrl || null,
      });
      toast(
        isAr
          ? 'تم حفظ إعدادات هذا المتجر في قاعدة البيانات'
          : 'This store’s settings were saved to the database',
        'success',
      );
    } catch {
      toast(
        isAr
          ? 'تعذر الحفظ على الخادم. راجع الاتصال وحاول مرة أخرى.'
          : 'Could not save to the server. Check connection and try again.',
        'error',
      );
    } finally {
      setGeneralSaving(false);
    }
  };


  // Morning Settings keep: Identity + Language/SAR + Theme/Colors/Fonts only
  const tabs: { id: SettingsTab; label: string; desc: string; icon: LucideIcon }[] = [
    {
      id: 'general',
      label: isAr ? 'الهوية والمتجر' : 'General & Identity',
      desc: isAr ? 'الاسم والشعار والأيقونة' : 'Name, logo & favicon',
      icon: Settings,
    },
    {
      id: 'localization',
      label: isAr ? 'اللغة والعملة والتوقيت' : 'Language & Currency',
      desc: isAr ? 'العربية والإنجليزية والريال السعودي' : 'AR / EN locales & Saudi Riyal',
      icon: Coins,
    },
    {
      id: 'appearance',
      label: isAr ? 'المظهر والألوان والخطوط' : 'Theme, Colors & Fonts',
      desc: isAr ? 'ألوان وهوية لوحة التحكم' : 'Admin chrome colors & fonts',
      icon: Palette,
    },
  ];

  /** 5th hub button → Employees & Permissions module */
  const employeesHub = {
    label: isAr ? 'الموظفون والصلاحيات' : 'Employees & Permissions',
    desc: isAr ? 'الفريق والأدوار وصلاحيات الوصول' : 'Team, roles & access permissions',
    icon: UsersRound,
  };

  const activeTabMeta = activeTab ? tabs.find((t) => t.id === activeTab) : null;

  return (
    <div className="u-page p-4 sm:p-6 space-y-6 max-w-[1400px] mx-auto min-w-0 w-full" style={{ color: 'var(--text)' }}>
      {/* Title lives in StoreTabPageHeader (chrome row on every settings page). */}

      {/* ── Settings hub: Identity / Locale / Appearance + Employees (5th) ── */}
      {activeTab === null ? (
        <div className="u-equal-sections grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {tabs.map((tab) => (
            <PortalHubCard
              key={tab.id}
              icon={tab.icon}
              title={tab.label}
              description={tab.desc}
              onClick={() => setActiveTab(tab.id)}
              isAr={isAr}
            />
          ))}
          <PortalHubCard
            icon={employeesHub.icon}
            title={employeesHub.label}
            description={employeesHub.desc}
            onClick={() => onNavigateTab?.('employees')}
            isAr={isAr}
          />
        </div>
      ) : (
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => requestCloseSettingsInner()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer shadow-xs transition-colors hover:opacity-95"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} aria-hidden />
            {isAr ? 'كل الإعدادات' : 'All settings'}
          </button>
          {activeTab === 'payments' ? (
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center"
                style={{
                  background: 'var(--portal-cta)',
                  color: '#fff',
                }}
                aria-hidden
              >
                <CreditCard className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold truncate" style={{ color: 'var(--text)' }}>
                  {isAr ? 'المدفوعات والحساب البنكي' : 'Payments & bank account'}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'بوابات الدفع، التحويل البنكي، والمعاملات الحية لهذا المتجر'
                    : 'Gateways, bank transfer IBAN, and live transactions for this store'}
                </p>
              </div>
            </div>
          ) : activeTabMeta ? (
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center"
                style={{
                  background: 'var(--portal-cta)',
                  color: '#fff',
                }}
                aria-hidden
              >
                {React.createElement(activeTabMeta.icon, { className: 'w-4 h-4' })}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold truncate" style={{ color: 'var(--text)' }}>
                  {activeTabMeta.label}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                  {activeTabMeta.desc}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {activeTab === 'payments' && <StorePayments />}

      {/* ── TAB 1: General & Identity ── */}
      {activeTab === 'general' && (
        <form onSubmit={handleSaveGeneral} className="space-y-6">
          <div className="space-y-6">
            {/* Logo & Favicon Card — compact strip, not a tall empty column */}
            <div
              className="p-5 rounded-2xl border shadow-xs space-y-4"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <h3 className="font-extrabold text-sm flex items-center gap-2">
                <ImageIcon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>{isAr ? 'شعار المتجر والأيقونة' : 'Store Logo & Favicon'}</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <MediaUploadField
                  label={isAr ? 'شعار المتجر' : 'Store Logo'}
                  value={logoUrl}
                  onChange={(url) => {
                    const next = (url || '').trim();
                    setLogoUrl(next);
                    // Empty dedicated favicon → logo becomes tab icon immediately
                    if (!faviconUrl.trim() && next) {
                      applyPortalHead({
                        portal: 'store',
                        storeName: resolveStoreDisplayName(
                          { storeName: storeNameEn || storeNameAr, storeNameEn, storeNameAr },
                          isAr,
                          storeNameEn || storeNameAr,
                        ),
                        faviconUrl: null,
                        logoUrl: next,
                      });
                    }
                    // Live sidebar/avatar paint — do not wait for Save
                    window.dispatchEvent(
                      new CustomEvent('unityteck-store-updated', {
                        detail: {
                          storeId: activeStore.id,
                          name: storeNameEn || storeNameAr,
                          nameEn: storeNameEn,
                          nameAr: storeNameAr,
                          logo: next,
                          favicon: faviconUrl.trim() || next || '',
                        },
                      }),
                    );
                  }}
                  recommendedSize="200 × 200 px"
                  aspectRatio="square"
                  initialFolder="branding"
                />

                <div className="min-w-0">
                  <MediaUploadField
                    label={isAr ? 'أيقونة المتصفح' : 'Favicon Icon'}
                    value={faviconUrl || logoUrl}
                    onChange={(url) => {
                      const next = (url || '').trim();
                      setFaviconUrl(next);
                      // Live tab icon — empty falls back to store logo
                      applyPortalHead({
                        portal: 'store',
                        storeName: resolveStoreDisplayName(
                          { storeName: storeNameEn || storeNameAr, storeNameEn, storeNameAr },
                          isAr,
                          storeNameEn || storeNameAr,
                        ),
                        faviconUrl: next || null,
                        logoUrl: logoUrl || null,
                      });
                      window.dispatchEvent(
                        new CustomEvent('unityteck-store-updated', {
                          detail: {
                            storeId: activeStore.id,
                            favicon: next || logoUrl || '',
                            logo: logoUrl || '',
                          },
                        }),
                      );
                    }}
                    recommendedSize="64 × 64 px SVG/PNG"
                    aspectRatio="square"
                    initialFolder="branding"
                  />
                </div>
              </div>
            </div>

            {/* Basic Info Details */}
            <div
              className="p-5 rounded-2xl border shadow-xs space-y-4"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <h3 className="font-extrabold text-sm flex items-center gap-2">
                <Settings className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>{isAr ? 'معلومات المتجر الأساسية' : 'Store Details'}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'اسم المتجر بالإنجليزية' : 'Store name (English)'}
                  </label>
                  <input
                    type="text"
                    value={storeNameEn}
                    onChange={(e) => setStoreNameEn(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs rounded-xl border focus:outline-none"
                    style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'اسم المتجر بالعربية' : 'Store name (Arabic)'}
                  </label>
                  <input
                    type="text"
                    value={storeNameAr}
                    onChange={(e) => setStoreNameAr(e.target.value)}
                    dir="rtl"
                    className="w-full px-3 py-2 text-xs rounded-xl border focus:outline-none"
                    style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'رمز المتجر التعريفي' : 'Store Slug'}
                  </label>
                  <input
                    type="text"
                    value={activeStore.slug}
                    disabled
                    className="w-full px-3 py-2 text-xs rounded-xl border opacity-60 font-mono"
                    style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'الوصف بالإنجليزية' : 'Tagline (English)'}
                  </label>
                  <input
                    type="text"
                    value={taglineEn}
                    onChange={(e) => setTaglineEn(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-xs rounded-xl border focus:outline-none"
                    style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'الوصف بالعربية' : 'Tagline (Arabic)'}
                  </label>
                  <input
                    type="text"
                    value={taglineAr}
                    onChange={(e) => setTaglineAr(e.target.value)}
                    dir="rtl"
                    className="w-full px-3 py-2 text-xs rounded-xl border focus:outline-none"
                    style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'البريد الإلكتروني الرسمي' : 'Support Email'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 opacity-50" />
                    <input
                      type="email"
                      value={storeEmail}
                      onChange={(e) => setStoreEmail(e.target.value)}
                      className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border focus:outline-none"
                      style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'رقم الهاتف وخدمة العملاء' : 'Support Phone'}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 opacity-50" />
                    <input
                      type="tel"
                      value={storePhone}
                      onChange={(e) => setStorePhone(e.target.value)}
                      className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border focus:outline-none"
                      style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'رقم الواتساب للأعمال والطلبات المخصصة' : 'WhatsApp Business Number'}
                  </label>
                  <div className="relative">
                    <MessageSquare className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-emerald-500" />
                    <input
                      type="tel"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="+966 54 987 6543"
                      className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border focus:outline-none"
                      style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'النطاق المخصص' : 'Custom Domain'}
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Globe className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 opacity-50" />
                      <input
                        type="text"
                        value={customDomain}
                        onChange={(e) => setCustomDomain(e.target.value)}
                        className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border focus:outline-none"
                        style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                      />
                    </div>
                    <span className="px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5" style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)', color: customDomain?.trim() ? 'var(--accent)' : 'var(--muted)' }}>
                      {customDomain?.trim() ? <Check className="w-3.5 h-3.5" /> : null}
                      <span>
                        {customDomain?.trim()
                          ? isAr
                            ? 'شهادة الأمان نشطة'
                            : 'SSL Active'
                          : isAr
                            ? 'بانتظار النطاق'
                            : 'Waiting for Domain'}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Payment page unlock serial — this store_id only */}
                <div className="sm:col-span-2 pt-3 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                      <KeyRound className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>
                        {isAr
                          ? 'الرقم التسلسلي لصفحة المدفوعات'
                          : 'Payments page unlock serial'}
                      </span>
                    </label>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        paymentSerialPersisted
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      {paymentSerialPersisted
                        ? isAr
                          ? 'محفوظ'
                          : 'Saved'
                        : isAr
                          ? 'غير محفوظ'
                          : 'Not saved'}
                    </span>
                  </div>
                  <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'اكتب الرقم ثم اضغط حفظ. بعد الحفظ فقط يعمل زر إظهار/إخفاء في صفحة المدفوعات. كل متجر برقم مستقل.'
                      : 'Type the serial, then press Save. Only after Save will Show/Hide work on the Payments page. Each store has its own serial.'}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                    <div className="flex-1 min-w-0">
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                        {isAr ? 'الرقم التسلسلي' : 'Serial number'}
                      </label>
                      <input
                        type="text"
                        value={paymentViewSerial}
                        onChange={(e) => {
                          setPaymentViewSerial(e.target.value);
                          setPaymentSerialPersisted(false);
                        }}
                        autoComplete="off"
                        dir="ltr"
                        placeholder={isAr ? 'مثال: 4829' : 'e.g. 4829'}
                        className="w-full px-3 py-2 text-xs rounded-xl border focus:outline-none font-mono tracking-widest"
                        style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={paymentSerialSaving || paymentViewSerial.trim().length < 4}
                      onClick={() => void handleSavePaymentViewSerial()}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs cursor-pointer hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                      style={{ background: 'var(--portal-cta)' }}
                    >
                      {paymentSerialSaving
                        ? isAr
                          ? 'جاري الحفظ...'
                          : 'Saving...'
                        : isAr
                          ? 'حفظ رقم المدفوعات'
                          : 'Save payment serial'}
                    </button>
                  </div>
                </div>

                {/* Store Display Language Option */}
                <div className="sm:col-span-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--text)' }}>
                      <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{isAr ? 'لغة واجهة المتجر ولوحة التحكم' : 'Store & Dashboard Display Language'}</span>
                    </label>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                      {locale === 'ar' ? 'العربية نشطة' : 'English Active'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setLocale('ar');
                        toast('تم تفعيل اللغة العربية للمتجر ولوحة التحكم', 'success');
                      }}
                      className={`p-3 rounded-xl border text-start cursor-pointer transition-all flex items-center justify-between ${
                        locale === 'ar' ? 'ring-2 font-bold shadow-xs' : 'hover:border-slate-400 opacity-80'
                      }`}
                      style={{
                        background: locale === 'ar' ? 'var(--active-bg)' : 'var(--bg)',
                        borderColor: locale === 'ar' ? 'var(--accent)' : 'var(--border)',
                        color: locale === 'ar' ? 'var(--active-fg)' : 'var(--text)',
                      }}
                    >
                      <div>
                        <div className="text-xs font-bold">{isAr ? 'العربية' : 'Arabic'}</div>
                        <div className="text-[10px] opacity-75 mt-0.5">{isAr ? 'واجهة كاملة من اليمين لليسار' : 'Full right-to-left interface'}</div>
                      </div>
                      {locale === 'ar' && <Check className="w-4 h-4 text-emerald-600" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setLocale('en');
                        toast('Store language set to English (LTR)', 'success');
                      }}
                      className={`p-3 rounded-xl border text-start cursor-pointer transition-all flex items-center justify-between ${
                        locale === 'en' ? 'ring-2 font-bold shadow-xs' : 'hover:border-slate-400 opacity-80'
                      }`}
                      style={{
                        background: locale === 'en' ? 'var(--active-bg)' : 'var(--bg)',
                        borderColor: locale === 'en' ? 'var(--accent)' : 'var(--border)',
                        color: locale === 'en' ? 'var(--active-fg)' : 'var(--text)',
                      }}
                    >
                      <div>
                        <div className="text-xs font-bold">{isAr ? 'الإنجليزية' : 'English'}</div>
                        <div className="text-[10px] opacity-75 mt-0.5">{isAr ? 'واجهة إنجليزية كاملة من اليسار لليمين' : 'Full English left-to-right interface'}</div>
                      </div>
                      {locale === 'en' && <Check className="w-4 h-4 text-emerald-600" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-3 flex justify-end">
                <button
                  type="submit"
                  disabled={generalSaving}
                  aria-busy={generalSaving || undefined}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-xs cursor-pointer hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: 'var(--portal-cta)' }}
                >
                  {generalSaving
                    ? isAr
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : isAr
                      ? 'حفظ التغييرات'
                      : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ── TAB 2: Language, Timezone & Currency ── */}
      {activeTab === 'localization' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Multi-Currency Selection Card */}
          <div
            className="p-5 rounded-2xl border shadow-xs space-y-4"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <h3 className="font-extrabold text-sm">
                  {isAr ? 'العملة وطريقة العرض' : 'Currency & Pricing Display'}
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md" style={{ background: 'var(--hover-bg)', color: 'var(--accent)' }}>
                {isAr ? `نشط: ${currency}` : `Active: ${currency}`}
              </span>
            </div>

            <p className="text-xs opacity-75">
              {isAr
                ? 'عملة لوحة التحكم والمتجر: الريال السعودي فقط.'
                : 'Dashboard and store catalog display Saudi Riyal only.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(Object.keys(CURRENCIES) as DisplayCurrency[]).map((curKey) => {
                const cur = CURRENCIES[curKey];
                const active = currency === curKey;
                const label = isAr ? cur.labelAr : cur.label;
                const symbol = isAr ? cur.symbolAr : cur.symbol;

                return (
                  <button
                    key={curKey}
                    type="button"
                    onClick={() => {
                      setCurrency(curKey);
                      toast(
                        isAr ? 'تم تغيير العملة' : 'Currency updated',
                        'success'
                      );
                    }}
                    className={`p-3 rounded-xl border text-start cursor-pointer transition-all duration-150 flex items-center justify-between gap-3 ${
                      active ? 'ring-2 shadow-xs' : 'hover:border-slate-400'
                    }`}
                    style={{
                      background: active ? 'var(--active-bg)' : 'var(--bg)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? 'var(--active-fg)' : 'var(--text)',
                    }}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-sm">{symbol}</span>
                        <span className="text-[10px] uppercase font-mono opacity-80">({curKey})</span>
                      </div>
                      <div className="text-[11px] opacity-80 mt-0.5">{label}</div>
                    </div>
                    {active && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {/* Currency Preview Live Example */}
            <div className="p-4 rounded-xl border mt-4 flex items-center justify-between" style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}>
              <span className="text-xs font-bold opacity-80">
                {isAr ? 'معاينة السعر الحي:' : 'Live Price Preview:'}
              </span>
              <span className="text-base font-extrabold font-mono" style={{ color: 'var(--accent)' }}>
                {money(1610)}
              </span>
            </div>
          </div>

          {/* Language & Timezone Card */}
          <div
            className="p-5 rounded-2xl border shadow-xs space-y-4"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
              <Globe className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <h3 className="font-extrabold text-sm">
                {isAr ? 'اللغة والمنطقة الزمنية' : 'Language & Regional Timezone'}
              </h3>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-bold" style={{ color: 'var(--muted)' }}>
                {isAr ? 'لغة النظام والواجهة' : 'Interface Language'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'en' as const, label: isAr ? 'الإنجليزية' : 'English', desc: isAr ? 'إنجليزي بالكامل' : 'Full English' },
                  { id: 'ar' as const, label: isAr ? 'العربية' : 'Arabic', desc: isAr ? 'عربي بالكامل' : 'Full Arabic' },
                ]
                  .filter((item) => allowedLocales.includes(item.id))
                  .map((item) => {
                    const active = locale === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setLocale(item.id);
                          toast(
                            item.id === 'ar' ? 'تم تحويل النظام إلى العربية' : 'Language set to English',
                            'success'
                          );
                        }}
                        className={`p-3 rounded-xl border text-center cursor-pointer transition-all duration-150 ${
                          active ? 'ring-2 font-bold' : 'hover:border-slate-400'
                        }`}
                        style={{
                          background: active ? 'var(--active-bg)' : 'var(--bg)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          color: active ? 'var(--active-fg)' : 'var(--text)',
                        }}
                      >
                        <div className="text-xs font-bold">{item.label}</div>
                        <div className="text-[10px] opacity-75 mt-0.5">{item.desc}</div>
                      </button>
                    );
                  })}
              </div>
              <p className="text-[11px] opacity-70 mt-1">
                {isAr
                  ? 'تبديل لغة لوحة التحكم فوري لكل المتاجر (عربي / إنجليزي بالكامل). لغات واجهة المتجر العامة تُدار من المنصة.'
                  : 'Admin chrome language switches instantly for every store (full Arabic / English). Public storefront languages are managed from the platform.'}
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
              <label className="block text-xs font-bold" style={{ color: 'var(--muted)' }}>
                {isAr ? 'المنطقة الزمنية' : 'Store Timezone'}
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 opacity-50" />
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border focus:outline-none"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
                >
                  <option value="Asia/Riyadh">{isAr ? 'الرياض (توقيت +3) · المملكة العربية السعودية' : 'Riyadh (GMT+3) · Saudi Arabia'}</option>
                  <option value="Asia/Dubai">{isAr ? 'دبي (توقيت +4) · الإمارات العربية المتحدة' : 'Dubai (GMT+4) · United Arab Emirates'}</option>
                  <option value="Asia/Karachi">{isAr ? 'كراتشي (توقيت +5) · باكستان' : 'Karachi (GMT+5) · Pakistan'}</option>
                  <option value="Africa/Cairo">{isAr ? 'القاهرة (توقيت +2) · مصر' : 'Cairo (GMT+2) · Egypt'}</option>
                  <option value="Europe/London">{isAr ? 'لندن (توقيت 0) · المملكة المتحدة' : 'London (GMT+0) · United Kingdom'}</option>
                  <option value="America/New_York">{isAr ? 'نيويورك (توقيت -5) · الساحل الشرقي' : 'New York (GMT-5) · US Eastern'}</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: Theme, Colors & Fonts ── */}
      {activeTab === 'appearance' && (
        <div className="space-y-5 pb-24 sm:pb-6 max-w-6xl mx-auto w-full">
          <div
            className="u-card p-4 sm:p-5 rounded-[1.25rem] border"
            style={{
              borderColor: 'var(--border)',
              background: 'var(--surface)',
              color: 'var(--text)',
            }}
          >
            <h2 className="text-base sm:text-lg font-black tracking-tight">
              {isAr ? 'المظهر والألوان والخطوط' : 'Theme, Colors & Fonts'}
            </h2>
            <p className="text-[11px] sm:text-xs mt-1.5" style={{ color: 'var(--muted)' }}>
              {isAr
                ? '١) ألوان الصفحة · ٢) الخطوط · ٣) خلفية اللوحة/الشريط — ثم حفظ المظهر لهذا المتجر فقط.'
                : '1) Page colors · 2) Fonts · 3) Dashboard / sidebar background — then Save for this store only.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { n: '1', en: 'Colors', ar: 'الألوان' },
                { n: '2', en: 'Fonts', ar: 'الخطوط' },
                { n: '3', en: 'Backgrounds', ar: 'الخلفيات' },
              ].map((step) => (
                <span
                  key={step.n}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold border"
                  style={{
                    borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                    background: 'color-mix(in srgb, var(--accent) 10%, var(--surface))',
                    color: 'var(--accent)',
                  }}
                >
                  <span
                    className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[10px] text-white"
                    style={{ background: 'var(--accent)' }}
                  >
                    {step.n}
                  </span>
                  {isAr ? step.ar : step.en}
                </span>
              ))}
            </div>
          </div>

          <Suspense
            fallback={
              <div
                className="u-card p-8 rounded-[1.25rem] text-center text-sm"
                style={{ color: 'var(--muted)', background: 'var(--surface)' }}
              >
                {isAr ? 'جارٍ تحميل المظهر…' : 'Loading appearance…'}
              </div>
            }
          >
            <BrandingPanel
              storeScoped
              customizeEnabled={appearanceUnlocked}
              fontsEnabled={fontsUnlocked}
              colorHistoryKey={activeStore.id}
              activePalette={chrome.fill === 'palette' ? chrome.palette : null}
              onPaletteSelect={(id) => updateChrome({ ...chrome, palette: id, fill: 'palette', bgImage: chrome.fill === 'image' ? '' : chrome.bgImage })}
              onStoreColorsChange={(patch) =>
                updateChrome({
                  ...chrome,
                  ...(patch.bg !== undefined ? { pageBgColor: patch.bg || '' } : {}),
                  ...(patch.text !== undefined
                    ? {
                        pageTextColor: patch.text || '',
                        shellTextMode: patch.text ? 'custom' : 'auto',
                      }
                    : {}),
                  ...(patch.button !== undefined
                    ? {
                        customColor: patch.button || PLATFORM_CHROME_DEFAULTS.customColor,
                        fill: patch.button ? 'custom' : chrome.bgImage ? 'image' : 'custom',
                      }
                    : {}),
                  ...(patch.modal !== undefined ? { pageModalColor: patch.modal || '' } : {}),
                  ...(patch.modalHeader !== undefined
                    ? { pageModalHeaderColor: patch.modalHeader || '' }
                    : {}),
                  ...(patch.sidebar !== undefined ? { pageSidebarColor: patch.sidebar || '' } : {}),
                  ...(patch.hoverText !== undefined
                    ? { pageHoverTextColor: patch.hoverText || '' }
                    : {}),
                  ...(patch.scrollbar !== undefined
                    ? { pageScrollbarColor: patch.scrollbar || '' }
                    : {}),
                })
              }
              initialStoreUiColors={{
                bg: chrome.pageBgColor || null,
                text: chrome.pageTextColor || null,
                // Platform Holst / legacy navy = null so BrandingPanel shows Holst button default
                button: (() => {
                  const c = (chrome.customColor || '').trim().toLowerCase();
                  if (!c || c === PLATFORM_CHROME_DEFAULTS.customColor.toLowerCase() || c === '#1e293b') {
                    return null;
                  }
                  return chrome.customColor;
                })(),
                modal: chrome.pageModalColor || null,
                modalHeader: chrome.pageModalHeaderColor || null,
                sidebar: chrome.pageSidebarColor || null,
                hoverText: chrome.pageHoverTextColor || null,
                scrollbar: chrome.pageScrollbarColor || null,
              }}
              initialStoreTypography={{
                fontAr: chrome.fontAr,
                fontWeight: chrome.fontWeight,
                customFontFamilyAr: chrome.customFontFamilyAr,
                customFontUrlAr: chrome.customFontUrlAr,
                fontSizePx: chrome.fontSizePx,
              }}
              onStoreTypographyChange={(next) =>
                updateChrome({
                  ...chrome,
                  fontAr: next.fontAr ?? chrome.fontAr,
                  fontWeight: next.fontWeight ?? chrome.fontWeight,
                  customFontFamilyAr:
                    next.customFontFamilyAr !== undefined
                      ? next.customFontFamilyAr
                      : chrome.customFontFamilyAr,
                  customFontUrlAr:
                    next.customFontUrlAr !== undefined
                      ? next.customFontUrlAr
                      : chrome.customFontUrlAr,
                  fontSizePx:
                    next.fontSizePx !== undefined ? next.fontSizePx : chrome.fontSizePx,
                })
              }
              title={isAr ? 'الألوان والخطوط' : 'Colors & fonts'}
            />
            <div className="mt-5">
              <StoreChromeFields
                chrome={chrome}
                onChange={updateChrome}
                customizeEnabled={appearanceUnlocked}
              />
            </div>
          </Suspense>

          <div className="u-appearance-save-dock">
            <div
              className="u-card max-w-6xl mx-auto p-3.5 sm:p-5 rounded-[1.25rem] flex flex-col sm:flex-row sm:items-center gap-3 justify-between"
              style={{
                color: 'var(--text)',
                borderColor: 'var(--border)',
                background: 'var(--surface)',
              }}
            >
              <p className="text-[11px] sm:text-xs min-w-0" style={{ color: 'var(--muted)' }}>
                {!appearanceUnlocked
                  ? isAr
                    ? fontsUnlocked
                      ? 'الألوان مقفلة على هولست — الخطوط مفتوحة لهذا المتجر.'
                      : 'التخصيص مغلق من المشرف — المظهر الافتراضي (هولست) فقط.'
                    : fontsUnlocked
                      ? 'Colors stay Holst — fonts are open for this store.'
                      : 'Master locked customize — Holst default look only.'
                  : isAr
                    ? 'المعاينة فورية. اضغط حفظ لتثبيت المظهر لهذا المتجر.'
                    : 'Preview is live. Click Save to lock appearance for this store.'}
                {appearanceUnlocked && chromeDirty ? (
                  <span className="ms-1 font-bold" style={{ color: 'var(--accent)' }}>
                    {isAr ? '(غير محفوظ)' : '(Unsaved)'}
                  </span>
                ) : null}
              </p>
              <button
                type="button"
                disabled={
                  chromeSaving || !chromeDirty || (!appearanceUnlocked && !fontsUnlocked)
                }
                onClick={() => void saveChromeAppearance()}
                className="unity-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 w-full sm:w-auto"
                style={{ background: 'var(--portal-cta, var(--accent))' }}
                aria-busy={chromeSaving || undefined}
              >
                {chromeSaving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden />
                ) : (
                  <Save className="w-4 h-4" aria-hidden />
                )}
                <span>
                  {chromeSaving
                    ? isAr
                      ? 'جارٍ الحفظ…'
                      : 'Saving…'
                    : isAr
                      ? 'حفظ المظهر'
                      : 'Save appearance'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
