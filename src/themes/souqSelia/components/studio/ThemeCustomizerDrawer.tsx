import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Layout,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { uploadMediaFile } from '../../../../api/tenantApi';
import { autoBilingualPair } from '../../../../i18n/autoBilingual';
import { BRAND_COLOR_PRESETS, DEFAULT_THEME_CONFIG, HERO_IMAGES } from '../../data/defaultTheme';
import { AR_GOOGLE_FONTS, EN_BODY_FONTS, EN_DISPLAY_FONTS } from '../../data/googleFonts';
import {
  CartIconStyle,
  CommerceApiStatus,
  DeletedSectionRecord,
  DeviceDisplayConfig,
  HeroSlide,
  HeroSliderConfig,
  InteractionAnalytics,
  Locale,
  PageSectionInstance,
  ResponsiveImagePosition,
  SectionMotionEffect,
  ThemeConfig,
  UserRole,
  ViewportMode,
  WebVitalsSnapshot,
} from '../../types/theme';
import { getLaravelApiBase } from '../../services/apiClient';
import { formatNumerals } from '../../utils/formatters';
import { CustomizerTab } from './StudioBar';
import {
  DynamicBlogEditor,
  DynamicFaqEditor,
  WhatsAppFloatingButtonEditor,
} from './FaqBlogWhatsAppEditors';
import {
  DynamicTrustStripEditor,
  GlobalComponentLockBar,
  NotifyFn,
  VisualSectionManagerPanel,
} from './VisualSectionManagerPanel';
import { SECTION_MOTION_LABELS } from './VisualSectionWrapper';

interface ThemeCustomizerDrawerProps {
  open: boolean;
  activeTab: CustomizerTab;
  onChangeTab: (tab: CustomizerTab) => void;
  onClose: () => void;
  config: ThemeConfig;
  /** Live store_id — media uploads go to Hostinger Media Library when set. */
  storeId?: string;
  /** Scroll Customize panel to this block after merchant clicks a storefront section. */
  focusBlock?: string | null;
  updateConfig: (
    updater: (prev: ThemeConfig) => ThemeConfig,
    opts?: { label?: string; skipHistory?: boolean }
  ) => void;
  locale: Locale;
  isDark: boolean;
  role: UserRole;
  analytics: InteractionAnalytics;
  webVitals: WebVitalsSnapshot;
  commerceStatus?: CommerceApiStatus | null;
  selectedSectionId?: string | null;
  onSelectSection?: (id: string | null) => void;
  hasClipboard?: boolean;
  clipboardLabel?: string;
  deletedSections?: DeletedSectionRecord[];
  onCopySection?: (sec: PageSectionInstance) => void;
  onPasteAtBottom?: () => void;
  onDeleteSection?: (id: string) => void;
  onRestoreDeletedSection?: (record: DeletedSectionRecord) => void;
  onPurgeDeletedSection?: (recordId: string) => void;
  onSwitchViewport?: (vp: ViewportMode) => void;
  onResetAnalytics: () => void;
  onResetTheme: () => void;
  onImportJson: (raw: string) => boolean;
  onNotify?: NotifyFn;
  onSaveDraft?: () => Promise<void> | void;
  onPublishLive?: () => Promise<void> | void;
  saveBusy?: boolean;
  hasUnpublishedChanges?: boolean;
}

const ToggleRow: React.FC<{
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, description, checked, disabled, onChange }) => (
  <label
    className={`flex items-start justify-between gap-4 py-2 ${
      disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
    }`}
  >
    <div className="min-w-0">
      <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100">{label}</p>
      {description && (
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">{description}</p>
      )}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-[var(--theme-primary)]' : 'bg-neutral-300 dark:bg-neutral-700'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-1'
        }`}
      />
    </button>
  </label>
);

/** Collapsible content block — keeps Sections tab tidy (one expand at a time). */
const CollapsiblePanel: React.FC<{
  id: string;
  title: string;
  subtitle?: string;
  open: boolean;
  onToggle: (id: string) => void;
  children: React.ReactNode;
  className?: string;
}> = ({ id, title, subtitle, open, onToggle, children, className = '' }) => (
  <section
    className={`rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50 overflow-hidden ${className}`}
  >
    <button
      type="button"
      aria-expanded={open}
      onClick={() => onToggle(id)}
      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-start cursor-pointer hover:bg-neutral-100/70 dark:hover:bg-neutral-800/40"
    >
      <div className="min-w-0">
        <h3 className="text-xs font-semibold truncate">{title}</h3>
        {subtitle ? (
          <p className="text-[10px] text-neutral-500 truncate mt-0.5">{subtitle}</p>
        ) : null}
      </div>
      <ChevronDown
        className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform ${
          open ? 'rotate-180 text-[var(--theme-primary)]' : ''
        }`}
        aria-hidden="true"
      />
    </button>
    {open ? <div className="space-y-3 border-t border-neutral-200 dark:border-neutral-800 px-3 py-3">{children}</div> : null}
  </section>
);

export const ThemeCustomizerDrawer: React.FC<ThemeCustomizerDrawerProps> = ({
  open,
  activeTab,
  onChangeTab,
  onClose,
  config,
  storeId,
  focusBlock = null,
  updateConfig,
  locale,
  isDark,
  role,
  analytics,
  webVitals,
  commerceStatus,
  selectedSectionId = null,
  onSelectSection,
  hasClipboard = false,
  clipboardLabel,
  deletedSections = [],
  onCopySection,
  onPasteAtBottom,
  onDeleteSection,
  onRestoreDeletedSection,
  onPurgeDeletedSection,
  onSwitchViewport,
  onResetAnalytics,
  onResetTheme,
  onImportJson,
  onNotify,
  onSaveDraft,
  onPublishLive,
  saveBusy = false,
  hasUnpublishedChanges = false,
}) => {
  const [selectedSlideId, setSelectedSlideId] = useState<string>(
    config.hero.slides[0]?.id ?? ''
  );
  const [editLang, setEditLang] = useState<Locale>(locale);
  const [deviceTarget, setDeviceTarget] = useState<'mobile' | 'desktop'>('mobile');
  const [importError, setImportError] = useState<string | null>(null);
  /** Sections-tab content accordions — only one open keeps panel uncluttered. */
  const [openContentPanel, setOpenContentPanel] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const toggleContentPanel = (id: string) => {
    setOpenContentPanel((prev) => (prev === id ? null : id));
  };

  if (!open) return null;

  const activeDeviceCfg: DeviceDisplayConfig = config.responsive[deviceTarget];
  const updateDeviceCfg = (patch: Partial<DeviceDisplayConfig>) => {
    updateConfig((prev) => ({
      ...prev,
      responsive: {
        ...prev.responsive,
        [deviceTarget]: {
          ...prev.responsive[deviceTarget],
          ...patch,
        },
      },
    }));
  };
  const updateDeviceSectionToggle = (
    key: keyof DeviceDisplayConfig['showSections'],
    val: boolean
  ) => {
    updateConfig((prev) => ({
      ...prev,
      responsive: {
        ...prev.responsive,
        [deviceTarget]: {
          ...prev.responsive[deviceTarget],
          showSections: {
            ...prev.responsive[deviceTarget].showSections,
            [key]: val,
          },
        },
      },
    }));
  };

  const canEditDesignTokens =
    role === 'super_admin' ||
    (role === 'merchant_admin' && !config.rolePolicy.platformLockBrandColors);
  const canEditStructure = role === 'super_admin' || role === 'merchant_admin';
  const canEditCss = role === 'super_admin' || role === 'merchant_admin';

  const activeSlide =
    config.hero.slides.find((s) => s.id === selectedSlideId) ?? config.hero.slides[0];

  // Merchant clicked a storefront section → scroll Customize panel to matching media block
  useEffect(() => {
    if (!open || !focusBlock) return;
    const key = String(focusBlock).toLowerCase();
    const id =
      key === 'hero'
        ? 'selia-focus-hero'
        : key === 'categories' || key === 'category'
          ? 'selia-focus-categories'
          : key === 'products' || key === 'product_showcase'
            ? 'selia-focus-products'
            : key === 'offers' || key === 'offer_banners'
              ? 'selia-focus-offers'
              : key === 'videos' || key === 'product_videos'
                ? 'selia-focus-videos'
                : key === 'trust' || key === 'trust_strip'
                  ? 'selia-focus-trust'
                  : key === 'topbar' || key === 'top_bar'
                    ? 'selia-focus-topbar'
                    : key === 'header' || key === 'navigation'
                      ? 'selia-focus-header'
                      : key === 'footer'
                        ? 'selia-focus-footer'
                        : key === 'blog' || key === 'blog_articles'
                          ? 'selia-focus-blog'
                          : key === 'faq'
                            ? 'selia-focus-faq'
                            : `selia-focus-${key}`;
    const panelFromFocus =
      key === 'categories' || key === 'category'
        ? 'categories'
        : key === 'products' || key === 'product_showcase'
          ? 'products'
          : key === 'offers' || key === 'offer_banners'
            ? 'offers'
            : key === 'videos' || key === 'product_videos'
              ? 'videos'
              : key === 'trust' || key === 'trust_strip'
                ? 'trust'
                : key === 'blog' || key === 'blog_articles'
                  ? 'blog'
                  : key === 'faq'
                    ? 'faq'
                    : key === 'whatsapp'
                      ? 'whatsapp'
                      : key === 'topbar' || key === 'top_bar'
                        ? 'nav-topbar'
                        : key === 'header' || key === 'navigation'
                          ? 'nav-header'
                          : key === 'footer'
                            ? 'nav-footer'
                            : key === 'hero'
                              ? 'hero-layout'
                              : null;
    if (panelFromFocus) setOpenContentPanel(panelFromFocus);
    const t = window.setTimeout(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(t);
  }, [open, focusBlock, activeTab]);

  // Tab switch → open first accordion so panel never looks empty / mixed
  useEffect(() => {
    if (!open || focusBlock) return;
    const defaults: Record<string, string | null> = {
      brand: 'brand-identity',
      navigation: 'nav-topbar',
      hero: 'hero-layout',
      sections: null,
      roles: 'saas-tenant',
      analytics: 'metrics-hero',
    };
    setOpenContentPanel(defaults[activeTab] ?? null);
  }, [activeTab, open, focusBlock]);

  const handleImageFileRead = (file: File | undefined, onLoaded: (dataUrl: string) => void) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify?.(
        'error',
        locale === 'ar' ? 'نوع ملف غير مدعوم' : 'Invalid Image File',
        locale === 'ar'
          ? 'يرجى اختيار ملف صورة صالح (PNG, JPG, WEBP, SVG).'
          : 'Please choose a valid image file (PNG, JPG, WEBP, or SVG).',
        4200
      );
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      onNotify?.(
        'error',
        locale === 'ar' ? 'حجم الصورة كبير جداً' : 'Image Too Large (Max 4MB)',
        locale === 'ar'
          ? 'الحد الأقصى لحجم الصورة هو 4 ميجابايت لضمان سرعة المتجر.'
          : 'Please upload an image under 4MB to keep mobile storefront speed fast.',
        4500
      );
      return;
    }

    const applyLocalPreview = () => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onLoaded(reader.result);
          onNotify?.(
            'success',
            locale === 'ar' ? 'تم تحديث الصورة بنجاح' : 'Image Updated Successfully',
            locale === 'ar'
              ? `تم تطبيق "${file.name}" في المعاينة المباشرة.`
              : `"${file.name}" applied to live preview. Click Save Draft when ready.`,
            3400
          );
        } else {
          onNotify?.(
            'error',
            locale === 'ar' ? 'تعذر قراءة الصورة' : 'Image Read Failed',
            locale === 'ar'
              ? 'حدث خطأ أثناء معالجة الصورة، يرجى المحاولة مرة أخرى.'
              : 'Could not read the selected image file. Please try another file.',
            4000
          );
        }
      };
      reader.onerror = () => {
        onNotify?.(
          'error',
          locale === 'ar' ? 'فشل رفع الصورة' : 'Image Upload Failed',
          locale === 'ar'
            ? 'تعذر تحميل الصورة. يرجى المحاولة مجدداً.'
            : 'Failed to load image file. Please try again.',
          4000
        );
      };
      reader.readAsDataURL(file);
    };

    if (storeId) {
      void uploadMediaFile(storeId, file, { folder: 'themes', alt: file.name })
        .then((asset) => {
          const url =
            asset.webpUrl || asset.optimizedUrl || asset.originalUrl || asset.thumbnailUrl || '';
          if (!url) {
            applyLocalPreview();
            return;
          }
          onLoaded(url);
          onNotify?.(
            'success',
            locale === 'ar' ? 'تم رفع الصورة إلى الوسائط' : 'Uploaded to Media Library',
            locale === 'ar'
              ? `تم حفظ "${file.name}" في مكتبة الوسائط وتطبيقها.`
              : `"${file.name}" saved to Media Library and applied. Click Save Draft when ready.`,
            3400
          );
        })
        .catch(() => applyLocalPreview());
      return;
    }

    applyLocalPreview();
  };

  const updateSlide = (slideId: string, patch: Partial<HeroSlide>) => {
    updateConfig((prev) => ({
      ...prev,
      hero: {
        ...prev.hero,
        slides: prev.hero.slides.map((s) => (s.id === slideId ? { ...s, ...patch } : s)),
      },
    }));
  };

  const handleAddSlide = () => {
    const newId = `slide_${Date.now()}`;
    const newSlide: HeroSlide = {
      id: newId,
      kicker: { en: 'New Capsule · Exclusive', ar: 'إصدار جديد · حصري' },
      title: {
        en: 'Timeless Craftsmanship for Modern Spaces',
        ar: 'حرفية خالدة بتصميم عصري فاخر',
      },
      subtitle: {
        en: 'Curated seasonal pieces designed with natural materials and express Saudi delivery.',
        ar: 'قطع موسمية مختارة بعناية من خامات طبيعية مع توصيل سريع داخل المملكة.',
      },
      priceHook: {
        en: 'From 420 SAR · Free Returns',
        ar: 'ابتداءً من 420 ريال · استرجاع مجاني',
      },
      ctaText: { en: 'Shop Collection', ar: 'تسوق الآن' },
      secondaryCtaText: { en: 'View Lookbook', ar: 'عرض الكتالوج' },
      ctaHref: '#hero',
      buttonStyle: 'filled',
      desktopImage: HERO_IMAGES.couture,
      mobileImage: HERO_IMAGES.couture,
      imageAlt: { en: 'Luxury collection banner', ar: 'صورة تشكيلة فاخرة' },
      enabled: true,
      showOnDesktop: true,
      showOnMobile: true,
    };
    updateConfig((prev) => ({
      ...prev,
      hero: { ...prev.hero, slides: [...prev.hero.slides, newSlide] },
    }));
    setSelectedSlideId(newId);
    onNotify?.('success', 'Hero Slide Added', 'New slide added to your Hero Slider.', 3000);
  };

  const handleDuplicateSlide = (slide: HeroSlide) => {
    const copyId = `slide_${Date.now()}`;
    const copy: HeroSlide = {
      ...slide,
      id: copyId,
      title: { en: `${slide.title.en} (Copy)`, ar: `${slide.title.ar} (نسخة)` },
    };
    updateConfig((prev) => ({
      ...prev,
      hero: { ...prev.hero, slides: [...prev.hero.slides, copy] },
    }));
    setSelectedSlideId(copyId);
    onNotify?.('success', 'Hero Slide Duplicated', `Duplicated "${slide.title[locale]}".`, 3000);
  };

  const handleMoveSlide = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= config.hero.slides.length) return;
    updateConfig((prev) => {
      const next = [...prev.hero.slides];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, hero: { ...prev.hero, slides: next } };
    });
    onNotify?.('success', 'Slide Reordered', `Slide moved to position #${target + 1}.`, 2400);
  };

  const handleDeleteSlide = (slideId: string) => {
    if (config.hero.slides.length <= 1) {
      onNotify?.(
        'warning',
        'Cannot Delete Last Slide',
        'Hero Slider requires at least 1 active slide.',
        3000
      );
      return;
    }
    updateConfig((prev) => {
      const remaining = prev.hero.slides.filter((s) => s.id !== slideId);
      setSelectedSlideId(remaining[0]?.id ?? '');
      return { ...prev, hero: { ...prev.hero, slides: remaining } };
    });
    onNotify?.('success', 'Hero Slide Deleted', 'Slide removed from Hero Slider.', 2800);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${config.identity.tenantId}-selia-theme.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const tabs: { id: CustomizerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'brand', label: 'Brand', icon: Palette },
    { id: 'navigation', label: 'Header', icon: Layout },
    { id: 'hero', label: 'Hero', icon: ImageIcon },
    { id: 'sections', label: 'Sections', icon: Layers },
    { id: 'roles', label: 'SaaS', icon: Shield },
    { id: 'analytics', label: 'Metrics', icon: BarChart3 },
  ];

  // Aggregate CTR metrics
  const slideEntries = config.hero.slides.map((slide) => {
    const stat = analytics.slideStats[slide.id] ?? {
      impressions: 0,
      ctaClicks: 0,
      secondaryClicks: 0,
    };
    const totalClicks = stat.ctaClicks + stat.secondaryClicks;
    const ctr = stat.impressions > 0 ? Math.round((totalClicks / stat.impressions) * 1000) / 10 : 0;
    return { slide, stat, totalClicks, ctr };
  });

  const totalImpressions = slideEntries.reduce((sum, e) => sum + e.stat.impressions, 0);
  const totalHeroClicks = slideEntries.reduce((sum, e) => sum + e.totalClicks, 0);
  const avgCtr =
    totalImpressions > 0 ? Math.round((totalHeroClicks / totalImpressions) * 1000) / 10 : 0;

  return (
    <aside
      dir="ltr"
      aria-label="Theme Customizer & Analytics Panel"
      className="fixed top-12 right-0 bottom-0 z-40 flex w-full sm:w-[410px] flex-col border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#101113] text-neutral-900 dark:text-neutral-100 shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Theme Customizer</h2>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Isolated Tenant Schema · Role: {role.replace('_', ' ')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close customizer"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Modular 6-Tab Navigation */}
      <div className="grid grid-cols-6 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[var(--theme-primary)] text-[var(--theme-primary)] bg-white dark:bg-[#101113]'
                  : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 text-xs">
        {/* =================================================================
         * TAB 1: BRAND, GLOBAL COLORS & FONTS
         * =============================================================== */}
        {activeTab === 'brand' && (
          <>
            {!canEditDesignTokens && (
              <div className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-[11px] text-amber-900 dark:text-amber-200">
                Design tokens are locked for your current role ({role.replace('_', ' ')}). Switch to
                Super Admin or unlock in SaaS tab to modify global palette &amp; typography.
              </div>
            )}

            {/* Store Identity & Merchant Logo Upload */}
            <CollapsiblePanel
              id="brand-identity"
              title={locale === 'ar' ? 'هوية المتجر والشعارات' : 'Store Identity & Logos'}
              subtitle={locale === 'ar' ? 'الاسم · الشعار · أيقونة المتصفح' : 'Name · logo · favicon'}
              open={openContentPanel === 'brand-identity'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-3">

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Store Name (EN)</label>
                  <input
                    type="text"
                    value={config.identity.storeName.en}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        identity: {
                          ...prev.identity,
                          storeName: { ...prev.identity.storeName, en: e.target.value },
                        },
                      }))
                    }
                    onBlur={(e) => {
                      if (e.target.value.trim()) {
                        onNotify?.(
                          'success',
                          'Brand Name Updated',
                          `Store name synced live: "${e.target.value.trim()}"`,
                          1600
                        );
                      }
                    }}
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">اسم المتجر (AR)</label>
                  <input
                    type="text"
                    dir="rtl"
                    value={config.identity.storeName.ar}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        identity: {
                          ...prev.identity,
                          storeName: { ...prev.identity.storeName, ar: e.target.value },
                        },
                      }))
                    }
                    onBlur={(e) => {
                      if (e.target.value.trim()) {
                        onNotify?.(
                          'success',
                          'Arabic Brand Name Saved',
                          `Synced live: "${e.target.value.trim()}"`,
                          1600
                        );
                      }
                    }}
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateConfig((prev) => ({
                      ...prev,
                      identity: { ...prev.identity, logoType: 'text' },
                    }));
                    onNotify?.('success', 'Logo Style Updated', 'Switched to Wordmark Brand Name.', 1500);
                  }}
                  className={`rounded-md border py-1.5 font-medium cursor-pointer ${
                    config.identity.logoType === 'text'
                      ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                  }`}
                >
                  Wordmark Logo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateConfig((prev) => ({
                      ...prev,
                      identity: { ...prev.identity, logoType: 'image' },
                    }));
                    onNotify?.('success', 'Logo Style Updated', 'Switched to Uploaded Image Logo.', 1500);
                  }}
                  className={`rounded-md border py-1.5 font-medium cursor-pointer ${
                    config.identity.logoType === 'image'
                      ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                  }`}
                >
                  Uploaded Image Logo
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-neutral-300 dark:border-neutral-700 p-3 text-center hover:bg-neutral-50 dark:hover:bg-neutral-900 cursor-pointer">
                  <Upload className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                  <span className="text-[11px] font-medium">Store Logo</span>
                  <span className="text-[10px] text-neutral-400">
                    {config.identity.logoUrl ? 'Uploaded · Replace' : 'PNG / SVG · store only'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageFileRead(e.target.files?.[0], (url) => {
                        updateConfig((prev) => ({
                          ...prev,
                          identity: { ...prev.identity, logoUrl: url, logoType: 'image' },
                        }));
                        onNotify?.('success', 'Primary Logo Updated', 'Logo applied to Header & Footer.', 1700);
                      })
                    }
                  />
                </label>

                <label className="flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-neutral-300 dark:border-neutral-700 p-3 text-center hover:bg-neutral-50 dark:hover:bg-neutral-900 cursor-pointer">
                  <Upload className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                  <span className="text-[11px] font-medium">Alt White Logo</span>
                  <span className="text-[10px] text-neutral-400">
                    {config.identity.altWhiteLogoUrl ? 'Uploaded · Replace' : 'For Hero & Dark'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImageFileRead(e.target.files?.[0], (url) => {
                        updateConfig((prev) => ({
                          ...prev,
                          identity: { ...prev.identity, altWhiteLogoUrl: url, logoType: 'image' },
                        }));
                        onNotify?.('success', 'White Logo Updated', 'Synced for dark & transparent Hero headers.', 1700);
                      })
                    }
                  />
                </label>
              </div>

              {/* Favicon Upload (Live browser tab icon sync + instant popup) */}
              <div className="flex items-center justify-between gap-2 rounded-md border border-neutral-200 dark:border-neutral-800 px-2.5 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  {config.identity.faviconUrl ? (
                    <img
                      src={config.identity.faviconUrl}
                      alt="Store favicon"
                      className="h-6 w-6 rounded object-contain border border-neutral-200 dark:border-neutral-700"
                    />
                  ) : (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-[var(--theme-primary)]/15 text-[10px] font-bold text-[var(--theme-primary)]">
                      IC
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium truncate">Store Favicon</p>
                    <p className="text-[9.5px] text-neutral-500 truncate">
                      {config.identity.faviconUrl ? 'Synced to browser tab' : 'PNG / SVG / ICO'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {config.identity.faviconUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        updateConfig((prev) => ({
                          ...prev,
                          identity: { ...prev.identity, faviconUrl: null },
                        }));
                        onNotify?.('warning', 'Favicon Cleared', 'Default favicon restored.', 1500);
                      }}
                      className="rounded border border-neutral-200 dark:border-neutral-700 px-1.5 py-1 text-[10px] text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <label className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 px-2 py-1 text-[10px] font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0">
                    <Upload className="h-3 w-3" aria-hidden="true" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/png,image/svg+xml,image/x-icon,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        handleImageFileRead(e.target.files?.[0], (url) => {
                          updateConfig((prev) => ({
                            ...prev,
                            identity: { ...prev.identity, faviconUrl: url },
                          }));
                          onNotify?.('success', 'Favicon Updated!', 'New browser tab favicon synced live.', 1700);
                        })
                      }
                    />
                  </label>
                </div>
              </div>
            </section>
            </CollapsiblePanel>


            {/* Global Color Presets & Active Mode Tokens */}
            <CollapsiblePanel
              id="brand-colors"
              title={locale === 'ar' ? 'الألوان العامة' : 'Global Colors'}
              subtitle={locale === 'ar' ? (isDark ? 'لوحة الوضع الداكن' : 'لوحة الوضع الفاتح') : (isDark ? 'Dark palette' : 'Light palette')}
              open={openContentPanel === 'brand-colors'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-3">

              <div className="grid grid-cols-2 gap-2">
                {BRAND_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!canEditDesignTokens}
                    onClick={() => {
                      updateConfig((prev) => ({
                        ...prev,
                        colors: {
                          light: {
                            ...prev.colors.light,
                            primary: preset.primary,
                            promoAccent: preset.promoAccent,
                            background: preset.lightBg,
                          },
                          dark: {
                            ...prev.colors.dark,
                            primary: preset.primary,
                            promoAccent: preset.promoAccent,
                            background: preset.darkBg,
                          },
                        },
                      }));
                      onNotify?.(
                        'success',
                        'Global Brand Palette Applied',
                        `Applied "${preset.name}" across all sections & components.`,
                        2800
                      );
                    }}
                    className="flex items-center gap-2 rounded-md border border-neutral-200 dark:border-neutral-800 px-2.5 py-2 text-start hover:bg-neutral-50 dark:hover:bg-neutral-900 disabled:opacity-50 cursor-pointer"
                  >
                    <span
                      className="h-4 w-4 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: preset.primary }}
                    />
                    <span className="truncate font-medium">{preset.name.en}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                {(
                  [
                    { key: 'primary', label: 'Primary Accent' },
                    { key: 'promoAccent', label: 'Button / Promo Accent' },
                    { key: 'background', label: 'Canvas Background' },
                    { key: 'secondaryBackground', label: 'Secondary Surface' },
                    { key: 'headerBackground', label: 'Header Background' },
                    { key: 'headerText', label: 'Header Text' },
                    { key: 'text', label: 'Main Text' },
                    { key: 'mutedText', label: 'Muted Text' },
                    { key: 'skeletonColor', label: 'Skeleton Color' },
                    { key: 'scrollbarColor', label: 'Scrollbar Color' },
                  ] as const
                ).map((field) => {
                  const modeKey = isDark ? 'dark' : 'light';
                  const val = config.colors[modeKey][field.key] || config.colors[modeKey].primary;
                  return (
                    <div key={field.key}>
                      <label className="block text-[10.5px] text-neutral-500 mb-1">
                        {field.label}
                      </label>
                      <div className="flex items-center gap-2 rounded-md border border-neutral-200 dark:border-neutral-800 px-2 py-1">
                        <input
                          type="color"
                          disabled={!canEditDesignTokens}
                          value={val}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              colors: {
                                ...prev.colors,
                                [modeKey]: {
                                  ...prev.colors[modeKey],
                                  [field.key]: e.target.value,
                                },
                              },
                            }))
                          }
                          onBlur={(e) =>
                            onNotify?.(
                              'success',
                              `${field.label} Updated`,
                              `Global color set to ${e.target.value.toUpperCase()} across all sections.`,
                              1500
                            )
                          }
                          className="h-5 w-6 cursor-pointer bg-transparent border-0"
                        />
                        <span className="font-theme-mono text-[10.5px] uppercase">{val}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Global Default Section Scroll Motion (Step 3 Brand Pro) */}
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-1.5">
                <label className="block text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
                  Global Section Scroll Animation
                </label>
                <select
                  value={config.general.defaultSectionAnimation || 'reveal'}
                  onChange={(e) => {
                    const nextEff = e.target.value as SectionMotionEffect;
                    updateConfig((prev) => ({
                      ...prev,
                      general: {
                        ...prev.general,
                        defaultSectionAnimation: nextEff,
                        enableAnimations: nextEff !== 'none',
                      },
                    }));
                    onNotify?.(
                      'success',
                      'Scroll Animation Updated',
                      `Global section scroll motion set to ${SECTION_MOTION_LABELS[nextEff].en}.`,
                      1800
                    );
                  }}
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                >
                  {(Object.keys(SECTION_MOTION_LABELS) as SectionMotionEffect[]).map((k) => (
                    <option key={k} value={k} className="text-neutral-900">
                      {SECTION_MOTION_LABELS[k].en}
                    </option>
                  ))}
                </select>
              </div>
            </section>
            </CollapsiblePanel>


            {/* Global Bilingual Typography (22+ English & 22+ Arabic Google Fonts — Instant On-Demand Load) */}
            <CollapsiblePanel
              id="brand-fonts"
              title={locale === 'ar' ? 'خطوط جوجل العامة' : 'Global Google Fonts'}
              subtitle={locale === 'ar' ? 'عرض · نص · عربي' : 'Display · body · Arabic · Instant Live'}
              open={openContentPanel === 'brand-fonts'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-3">
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    English Display / Headings ({EN_DISPLAY_FONTS.length} Fonts)
                  </label>
                  <select
                    disabled={!canEditDesignTokens}
                    value={config.typography.enDisplayFont}
                    onChange={(e) => {
                      const nextFont = e.target.value;
                      updateConfig((prev) => ({
                        ...prev,
                        typography: { ...prev.typography, enDisplayFont: nextFont },
                      }));
                      onNotify?.(
                        'success',
                        'Display Font Applied',
                        `Loaded Google Font "${nextFont}" globally.`,
                        1600
                      );
                    }}
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  >
                    {EN_DISPLAY_FONTS.map((font) => (
                      <option key={font.family} value={font.family} className="text-neutral-900">
                        {font.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    English Body / UI Font ({EN_BODY_FONTS.length} Fonts)
                  </label>
                  <select
                    disabled={!canEditDesignTokens}
                    value={config.typography.enBodyFont}
                    onChange={(e) => {
                      const nextFont = e.target.value;
                      updateConfig((prev) => ({
                        ...prev,
                        typography: { ...prev.typography, enBodyFont: nextFont },
                      }));
                      onNotify?.(
                        'success',
                        'Body Font Applied',
                        `Loaded Google Font "${nextFont}" across storefront.`,
                        1600
                      );
                    }}
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  >
                    {EN_BODY_FONTS.map((font) => (
                      <option key={font.family} value={font.family} className="text-neutral-900">
                        {font.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    Arabic Google Font ({AR_GOOGLE_FONTS.length} Fonts)
                  </label>
                  <select
                    disabled={!canEditDesignTokens}
                    value={config.typography.arFont}
                    onChange={(e) => {
                      const nextFont = e.target.value;
                      updateConfig((prev) => ({
                        ...prev,
                        typography: { ...prev.typography, arFont: nextFont },
                      }));
                      onNotify?.(
                        'success',
                        'Arabic Font Applied',
                        `Loaded Arabic Google Font "${nextFont}" instantly.`,
                        1600
                      );
                    }}
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  >
                    {AR_GOOGLE_FONTS.map((font) => (
                      <option key={font.family} value={font.family} className="text-neutral-900">
                        {font.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>
            </CollapsiblePanel>


            {/* Dark Mode & Numerals (PDF §1.1 & §9.1) */}
            <CollapsiblePanel
              id="brand-display"
              title={locale === 'ar' ? 'العرض والأرقام' : 'Dark Mode & Numerals'}
              subtitle={locale === 'ar' ? 'الوضع الداكن · الأرقام العربية' : 'Dark mode · Arabic numerals'}
              open={openContentPanel === 'brand-display'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-1">
              <ToggleRow
                label="Use Arabic Numerals (١٢٣)"
                description="Format SAR prices, timers, and counters in Eastern Arabic numerals."
                checked={config.general.useArabicNumerals}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    general: { ...prev.general, useArabicNumerals: checked },
                  }))
                }
              />
              <ToggleRow
                label="Enable Customer Dark/Light Switch"
                description="Automatically disabled when Force Dark Mode is enabled (PDF §9.1)."
                checked={config.general.enableDarkModeSwitch && !config.general.forceDarkMode}
                disabled={config.general.forceDarkMode || !canEditDesignTokens}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    general: { ...prev.general, enableDarkModeSwitch: checked },
                  }))
                }
              />
              <ToggleRow
                label="Force Dark Mode"
                description="Lock storefront to luxury dark mode across all visitors."
                checked={config.general.forceDarkMode}
                disabled={!canEditDesignTokens}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    general: { ...prev.general, forceDarkMode: checked },
                  }))
                }
              />
              <ToggleRow
                label="Force Dark Footer"
                checked={config.general.forceDarkFooter}
                disabled={!canEditDesignTokens}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    general: { ...prev.general, forceDarkFooter: checked },
                  }))
                }
              />
            </section>
            </CollapsiblePanel>

          </>
        )}

        {/* =================================================================
         * TAB 2: TOP BAR, HEADER & GLOBAL FOOTER (LOCK / UNLOCK SYNCED)
         * =============================================================== */}
        {activeTab === 'navigation' && (
          <>
            {/* Top Bar Global Component Lock + Top 2 Templates */}
            <CollapsiblePanel
              id="nav-topbar"
              title={locale === 'ar' ? 'شريط الإعلان العلوي' : 'Announcement Top Bar'}
              subtitle={locale === 'ar' ? 'تصميمان · قفل · مؤقت' : '2 designs · lock · countdown'}
              open={openContentPanel === 'nav-topbar'}
              onToggle={toggleContentPanel}
            >
            <section id="selia-focus-topbar" className="space-y-3 scroll-mt-3">
              <GlobalComponentLockBar
                title="Global Top Announcement Bar"
                locked={config.globalLocks?.topBarLocked ?? true}
                onToggleLock={() => {
                  const nextLocked = !(config.globalLocks?.topBarLocked ?? true);
                  updateConfig((prev) => ({
                    ...prev,
                    globalLocks: {
                      ...prev.globalLocks,
                      topBarLocked: nextLocked,
                    },
                  }));
                  onNotify?.(
                    nextLocked ? 'warning' : 'success',
                    nextLocked ? 'Top Bar Locked' : 'Top Bar Unlocked',
                    nextLocked
                      ? 'Top Announcement Bar is now locked across all pages.'
                      : 'Top Announcement Bar unlocked — you can now edit it.',
                    2800
                  );
                }}
                onResetDefault={() => {
                  updateConfig((prev) => ({
                    ...prev,
                    topBar: { ...DEFAULT_THEME_CONFIG.topBar },
                  }));
                  onNotify?.('success', 'Top Bar Restored', 'Default Top Bar settings applied.', 2800);
                }}
              />

              <div
                className={
                  config.globalLocks?.topBarLocked
                    ? 'space-y-3 opacity-55 pointer-events-none select-none'
                    : 'space-y-3'
                }
              >
                <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
                  <h3 className="text-xs font-semibold">Announcement Top Bar (Top 2 Designs)</h3>
                </div>

                <ToggleRow
                  label="Enable Top Bar"
                  description="When hidden, language & currency automatically move to Footer (PDF §3.4)."
                  checked={config.topBar.enabled}
                  disabled={!canEditStructure || config.globalLocks?.topBarLocked}
                  onChange={(checked) =>
                    updateConfig((prev) => ({
                      ...prev,
                      topBar: { ...prev.topBar, enabled: checked },
                    }))
                  }
                />

                <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'topbar_minimal', title: '01. Minimal Utility', sub: 'Clean single row' },
                    {
                      id: 'topbar_marquee_countdown',
                      title: '02. Marquee + Timer',
                      sub: 'Scrolling offers',
                    },
                  ] as const
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={!canEditStructure}
                    onClick={() =>
                      updateConfig((prev) => ({
                        ...prev,
                        topBar: { ...prev.topBar, selectedTemplate: tpl.id },
                      }))
                    }
                    className={`rounded-md border p-2.5 text-start transition-colors cursor-pointer ${
                      config.topBar.selectedTemplate === tpl.id
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/5'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <p className="font-semibold text-[11px]">{tpl.title}</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5">{tpl.sub}</p>
                  </button>
                ))}
              </div>

              <ToggleRow
                label="Dark Top Bar Surface"
                checked={config.topBar.darkMode}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    topBar: { ...prev.topBar, darkMode: checked },
                  }))
                }
              />
              <ToggleRow
                label="Show Live Offer Countdown"
                checked={config.topBar.countdownEnabled}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    topBar: { ...prev.topBar, countdownEnabled: checked },
                  }))
                }
              />
                <ToggleRow
                  label="Hide Top Bar on Mobile"
                  checked={config.topBar.hideOnMobile}
                  onChange={(checked) =>
                    updateConfig((prev) => ({
                      ...prev,
                      topBar: { ...prev.topBar, hideOnMobile: checked },
                    }))
                  }
                />
              </div>
            </section>
            </CollapsiblePanel>


            {/* Header Global Component Lock + Top 2 Templates */}
            <CollapsiblePanel
              id="nav-header"
              title={locale === 'ar' ? 'رأس المتجر' : 'Storefront Header'}
              subtitle={locale === 'ar' ? 'تصميمان · قفل · أيقونات' : '2 designs · lock · icons'}
              open={openContentPanel === 'nav-header'}
              onToggle={toggleContentPanel}
            >
            <section id="selia-focus-header" className="space-y-3 scroll-mt-3">
              <GlobalComponentLockBar
                title="Global Storefront Header"
                locked={config.globalLocks?.headerLocked ?? true}
                onToggleLock={() => {
                  const nextLocked = !(config.globalLocks?.headerLocked ?? true);
                  updateConfig((prev) => ({
                    ...prev,
                    globalLocks: {
                      ...prev.globalLocks,
                      headerLocked: nextLocked,
                    },
                  }));
                  onNotify?.(
                    nextLocked ? 'warning' : 'success',
                    nextLocked ? 'Header Locked' : 'Header Unlocked',
                    nextLocked
                      ? 'Global Header is now protected across all pages.'
                      : 'Global Header unlocked — edits sync live everywhere.',
                    2800
                  );
                }}
                onResetDefault={() => {
                  updateConfig((prev) => ({
                    ...prev,
                    header: { ...DEFAULT_THEME_CONFIG.header },
                  }));
                  onNotify?.('success', 'Header Restored', 'Default Header layout restored.', 2800);
                }}
              />

              <div
                className={
                  config.globalLocks?.headerLocked
                    ? 'space-y-3 opacity-55 pointer-events-none select-none'
                    : 'space-y-3'
                }
              >
                <h3 className="text-xs font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-2">
                  Main Header Layout (Top 2 Designs)
                </h3>

                <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'header_centered',
                      title: '01. Editorial Centered',
                      sub: 'Luxury centered brand',
                    },
                    {
                      id: 'header_split',
                      title: '02. Split Left Brand',
                      sub: 'Center nav + actions',
                    },
                  ] as const
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={!canEditStructure}
                    onClick={() =>
                      updateConfig((prev) => ({
                        ...prev,
                        header: { ...prev.header, selectedTemplate: tpl.id },
                      }))
                    }
                    className={`rounded-md border p-2.5 text-start transition-colors cursor-pointer ${
                      config.header.selectedTemplate === tpl.id
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/5'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <p className="font-semibold text-[11px]">{tpl.title}</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5">{tpl.sub}</p>
                  </button>
                ))}
              </div>

              <ToggleRow
                label="Merge Header With Hero Slider"
                description="Transparent floating header over Classic Hero (PDF §10.1)."
                checked={config.header.mergeWithHero}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    header: { ...prev.header, mergeWithHero: checked },
                  }))
                }
              />
              <ToggleRow
                label="Dark Transparent Overlay on Hero"
                description="Automatically switches header content to crisp white (PDF §10.2)."
                checked={config.header.darkHeroOverlay}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    header: { ...prev.header, darkHeroOverlay: checked },
                  }))
                }
              />
              <ToggleRow
                label="Sticky Navigation on Scroll"
                checked={config.header.sticky}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    header: { ...prev.header, sticky: checked },
                  }))
                }
              />
              <ToggleRow
                label='Group Extra Categories Under "More"'
                checked={config.header.groupExtraCategories}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    header: { ...prev.header, groupExtraCategories: checked },
                  }))
                }
              />

              {config.header.groupExtraCategories && (
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-neutral-500">Categories before &quot;More&quot;</span>
                    <span className="font-theme-mono font-semibold">
                      {config.header.categoriesBeforeMore}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={7}
                    value={config.header.categoriesBeforeMore}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        header: { ...prev.header, categoriesBeforeMore: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[var(--theme-primary)]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">Cart Icon Style</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['bag', 'cart', 'basket'] as CartIconStyle[]).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          header: { ...prev.header, cartIconStyle: style },
                        }))
                      }
                      className={`rounded-md border py-1.5 capitalize font-medium cursor-pointer ${
                        config.header.cartIconStyle === style
                          ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>
              </div>
            </section>
            </CollapsiblePanel>


            {/* Global Footer Editor + Lock / Unlock (Phase 8) */}
            <CollapsiblePanel
              id="nav-footer"
              title={locale === 'ar' ? 'تذييل المتجر' : 'Global Footer'}
              subtitle={locale === 'ar' ? 'ألوان · نص · روابط' : 'Colors · text · links · lock'}
              open={openContentPanel === 'nav-footer'}
              onToggle={toggleContentPanel}
            >
            <section id="selia-focus-footer" className="space-y-3 scroll-mt-3">
              <GlobalComponentLockBar
                title="Global Storefront Footer"
                locked={config.globalLocks?.footerLocked ?? true}
                onToggleLock={() => {
                  const nextLocked = !(config.globalLocks?.footerLocked ?? true);
                  updateConfig((prev) => ({
                    ...prev,
                    globalLocks: {
                      ...prev.globalLocks,
                      footerLocked: nextLocked,
                    },
                  }));
                  onNotify?.(
                    nextLocked ? 'warning' : 'success',
                    nextLocked ? 'Footer Locked' : 'Footer Unlocked',
                    nextLocked
                      ? 'Global Footer is now protected across all pages.'
                      : 'Global Footer unlocked — edits sync live everywhere.',
                    2800
                  );
                }}
                onResetDefault={() => {
                  updateConfig((prev) => ({
                    ...prev,
                    footer: { ...DEFAULT_THEME_CONFIG.footer },
                  }));
                  onNotify?.('success', 'Footer Restored', 'Default Footer settings restored.', 2800);
                }}
              />

              <div
                className={
                  config.globalLocks?.footerLocked
                    ? 'space-y-3 opacity-55 pointer-events-none select-none'
                    : 'space-y-3'
                }
              >
                <ToggleRow
                  label="Show Global Footer"
                  checked={config.footer?.enabled ?? true}
                  onChange={(checked) =>
                    updateConfig((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, enabled: checked },
                    }))
                  }
                />
                <ToggleRow
                  label="Show Payment & Carrier Badges"
                  checked={config.footer?.showPaymentBadges ?? true}
                  onChange={(checked) =>
                    updateConfig((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, showPaymentBadges: checked },
                    }))
                  }
                />
                <ToggleRow
                  label="Show Legal & Policy Links"
                  checked={config.footer?.showPolicyLinks ?? true}
                  onChange={(checked) =>
                    updateConfig((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, showPolicyLinks: checked },
                    }))
                  }
                />

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-neutral-500 mb-1">Footer BG Color</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={config.footer?.backgroundColor || '#0E0F0F'}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            footer: { ...prev.footer, backgroundColor: e.target.value },
                          }))
                        }
                        className="h-6 w-7 rounded border border-neutral-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        placeholder="Auto"
                        value={config.footer?.backgroundColor || ''}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            footer: { ...prev.footer, backgroundColor: e.target.value },
                          }))
                        }
                        className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px] font-theme-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-neutral-500 mb-1">Footer Text Color</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={config.footer?.textColor || '#F5F4F0'}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            footer: { ...prev.footer, textColor: e.target.value },
                          }))
                        }
                        className="h-6 w-7 rounded border border-neutral-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        placeholder="Auto"
                        value={config.footer?.textColor || ''}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            footer: { ...prev.footer, textColor: e.target.value },
                          }))
                        }
                        className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px] font-theme-mono"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-neutral-500 mb-1">
                    Footer Tagline ({editLang.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                    value={config.footer?.tagline?.[editLang] || ''}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        footer: {
                          ...prev.footer,
                          tagline: { ...prev.footer.tagline, [editLang]: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-500 mb-1">
                    Copyright Text ({editLang.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                    value={config.footer?.copyrightText?.[editLang] || ''}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        footer: {
                          ...prev.footer,
                          copyrightText: {
                            ...prev.footer.copyrightText,
                            [editLang]: e.target.value,
                          },
                        },
                      }))
                    }
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </section>
            </CollapsiblePanel>

          </>
        )}

        {/* =================================================================
         * TAB 3: ADVANCED HERO SLIDER (ALL 4 LUXURY DESIGNS + 6 3D MOTIONS)
         * =============================================================== */}
        {activeTab === 'hero' && (
          <>
            <CollapsiblePanel
              id="hero-layout"
              title={locale === 'ar' ? 'تصميم السلايدر الرئيسي' : 'Hero Slider Layout'}
              subtitle={locale === 'ar' ? '٤ تصاميم · حركة · ارتفاع' : '4 designs · motion · height · overlay'}
              open={openContentPanel === 'hero-layout'}
              onToggle={toggleContentPanel}
            >
            <section id="selia-focus-hero" className="space-y-3 scroll-mt-3">

              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      id: 'hero_transparent_editorial',
                      title: '04. Transparent Navbar Editorial (Flagship)',
                      sub: 'Full-width warm beige & gold luxury slider with transparent floating navbar',
                    },
                    {
                      id: 'hero_layered_glass',
                      title: '01. Layered Glass Slider',
                      sub: 'Full-bleed couture + frosted glass card & shoppable hotspot',
                    },
                    {
                      id: 'hero_stacked_cards',
                      title: '02. Atelier Split + 3D Card Deck',
                      sub: 'Editorial stage + fanned clickable Saudi lookbook cards',
                    },
                    {
                      id: 'hero_carousel_multi',
                      title: '03. Multi-Banner 3D Carousel',
                      sub: 'Center spotlight + peeking banners & thumbnails',
                    },
                  ] as const
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      updateConfig((prev) => ({
                        ...prev,
                        hero: {
                          ...prev.hero,
                          selectedTemplate: tpl.id,
                          transparentHeaderOverlay:
                            tpl.id === 'hero_transparent_editorial'
                              ? true
                              : prev.hero.transparentHeaderOverlay,
                        },
                      }));
                      onNotify?.(
                        'success',
                        'Hero Slider Updated',
                        `Active layout: ${tpl.title}`,
                        2800
                      );
                    }}
                    className={`rounded-md border p-2.5 text-start transition-colors cursor-pointer ${
                      config.hero.selectedTemplate === tpl.id
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/8'
                        : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                    }`}
                  >
                    <p className="font-semibold text-[11px]">{tpl.title}</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5">{tpl.sub}</p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    3D / Motion Transition
                  </label>
                  <select
                    value={config.hero.transitionEffect}
                    onChange={(e) => {
                      const val = e.target.value as HeroSliderConfig['transitionEffect'];
                      updateConfig((prev) => ({
                        ...prev,
                        hero: {
                          ...prev.hero,
                          transitionEffect: val,
                        },
                      }));
                      onNotify?.(
                        'success',
                        '3D Transition Changed',
                        `Hero motion set to "${val.replace('_', ' ')}".`,
                        2400
                      );
                    }}
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1.5 text-xs"
                  >
                    <option value="cube_3d" className="text-neutral-900">
                      3D Perspective Cube
                    </option>
                    <option value="flip_3d" className="text-neutral-900">
                      3D Luxury Tilt Flip
                    </option>
                    <option value="zoom_depth" className="text-neutral-900">
                      Cinematic Zoom Depth
                    </option>
                    <option value="parallax_curtain" className="text-neutral-900">
                      Parallax Curtain Sweep
                    </option>
                    <option value="slide" className="text-neutral-900">
                      Directional Slide
                    </option>
                    <option value="fade" className="text-neutral-900">
                      Luxury Crossfade
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    Auto-Play ({config.hero.slideDurationSeconds}s)
                  </label>
                  <input
                    type="range"
                    min={3}
                    max={12}
                    value={config.hero.slideDurationSeconds}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, slideDurationSeconds: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[var(--theme-primary)] mt-2"
                  />
                </div>
              </div>

              {/* Independent Desktop & Mobile Banner Sizing across ALL 4 Sliders */}
              <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 p-2.5">
                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-neutral-500">Desktop Height</span>
                    <span className="font-theme-mono font-semibold">
                      {config.hero.desktopHeightPx ?? 680}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={460}
                    max={860}
                    step={10}
                    value={config.hero.desktopHeightPx ?? 680}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, desktopHeightPx: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[var(--theme-primary)]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-neutral-500">Mobile Height</span>
                    <span className="font-theme-mono font-semibold">
                      {config.hero.mobileHeightPx ?? 540}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={380}
                    max={720}
                    step={10}
                    value={config.hero.mobileHeightPx ?? 540}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, mobileHeightPx: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[var(--theme-primary)]"
                  />
                </div>
              </div>

              <ToggleRow
                label="Transparent Floating Navbar Over Slider"
                description="Floats header cleanly over Hero banner on top of page."
                checked={config.hero.transparentHeaderOverlay ?? true}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, transparentHeaderOverlay: checked },
                    header: { ...prev.header, mergeWithHero: checked },
                  }))
                }
              />
              <ToggleRow
                label="Auto-Play Slides"
                checked={config.hero.autoPlay}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, autoPlay: checked },
                  }))
                }
              />
              <ToggleRow
                label="Show Navigation Arrows"
                checked={config.hero.showArrows}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, showArrows: checked },
                  }))
                }
              />
              <ToggleRow
                label="Show Dots / Progress Bar / Thumbnails"
                checked={config.hero.showDots}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, showDots: checked },
                  }))
                }
              />
              <ToggleRow
                label="Interactive Product Hotspot Pin"
                description="Shoppable floating card on Layered Glass Slider."
                checked={config.hero.showHotspots}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, showHotspots: checked },
                  }))
                }
              />
              <ToggleRow
                label="Preload First Hero Image (LCP Boost)"
                checked={config.hero.preloadFirstSlide}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, preloadFirstSlide: checked },
                  }))
                }
              />
            </section>
            </CollapsiblePanel>


            {/* Slide List Manager */}
            <CollapsiblePanel
              id="hero-slides"
              title={locale === 'ar' ? 'إدارة الشرائح' : 'Slide List Manager'}
              subtitle={locale === 'ar' ? 'إضافة · ترتيب · حذف' : 'Add · reorder · delete slides'}
              open={openContentPanel === 'hero-slides'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold">
                  Slides ({config.hero.slides.length})
                </h3>
                <button
                  type="button"
                  onClick={handleAddSlide}
                  className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-800 px-2.5 py-1 text-[11px] font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>Add Slide</span>
                </button>
              </div>

              <div className="space-y-1.5">
                {config.hero.slides.map((slide, idx) => (
                  <div
                    key={slide.id}
                    className={`flex items-center gap-2 rounded-md border p-2 ${
                      activeSlide?.id === slide.id
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/5'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSlideId(slide.id)}
                      className="flex flex-1 items-center gap-2.5 min-w-0 text-start cursor-pointer"
                    >
                      <img
                        src={slide.desktopImage}
                        alt={slide.title.en}
                        referrerPolicy="no-referrer"
                        className="h-9 w-12 rounded object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold truncate">{slide.title[locale]}</p>
                        <p className="text-[10px] text-neutral-500 truncate">
                          {slide.ctaText[locale]}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveSlide(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move slide up"
                        className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSlide(idx, 1)}
                        disabled={idx === config.hero.slides.length - 1}
                        aria-label="Move slide down"
                        className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateSlide(slide)}
                        aria-label="Duplicate slide"
                        className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlide(slide.id)}
                        disabled={config.hero.slides.length <= 1}
                        aria-label="Delete slide"
                        className="p-1 text-neutral-500 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            </CollapsiblePanel>


            {/* Active Slide Content & Independent Merchant Image Upload */}
            {activeSlide && (
              <CollapsiblePanel
                id="hero-slide-content"
                title={locale === 'ar' ? 'محتوى الشريحة النشطة' : 'Active Slide Content'}
                subtitle={locale === 'ar' ? 'نص · أزرار · صورة · ألوان' : 'Text · buttons · image · colors'}
                open={openContentPanel === 'hero-slide-content'}
                onToggle={toggleContentPanel}
              >
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold">Edit Selected Slide</h3>
                  <div className="inline-flex rounded-md border border-neutral-200 dark:border-neutral-800 p-0.5">
                    {(['en', 'ar'] as Locale[]).map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setEditLang(l)}
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase cursor-pointer ${
                          editLang === l
                            ? 'bg-[var(--theme-primary)] text-white'
                            : 'text-neutral-500'
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    Kicker / Eyebrow ({editLang.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                    value={activeSlide.kicker[editLang]}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, {
                        kicker: { ...activeSlide.kicker, [editLang]: e.target.value },
                      })
                    }
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    Hook Headline ({editLang.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                    value={activeSlide.title[editLang]}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, {
                        title: { ...activeSlide.title, [editLang]: e.target.value },
                      })
                    }
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    Subtitle / Description ({editLang.toUpperCase()})
                  </label>
                  <textarea
                    rows={2}
                    dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                    value={activeSlide.subtitle[editLang]}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, {
                        subtitle: { ...activeSlide.subtitle, [editLang]: e.target.value },
                      })
                    }
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">
                    SAR Value / Price Hook ({editLang.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                    value={activeSlide.priceHook[editLang]}
                    onChange={(e) =>
                      updateSlide(activeSlide.id, {
                        priceHook: { ...activeSlide.priceHook, [editLang]: e.target.value },
                      })
                    }
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                  />
                </div>

                {/* Primary & Secondary Buttons + Custom Links */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-neutral-500 mb-1">
                      Primary Button ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                      value={activeSlide.ctaText[editLang]}
                      onChange={(e) =>
                        updateSlide(activeSlide.id, {
                          ctaText: { ...activeSlide.ctaText, [editLang]: e.target.value },
                        })
                      }
                      className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-neutral-500 mb-1">
                      Primary Link (/shop, #id)
                    </label>
                    <input
                      type="text"
                      value={activeSlide.ctaHref}
                      onChange={(e) => updateSlide(activeSlide.id, { ctaHref: e.target.value })}
                      placeholder="/shop or #products"
                      className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1.5 text-xs font-theme-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-neutral-500 mb-1">
                      Secondary Button ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                      value={activeSlide.secondaryCtaText[editLang]}
                      onChange={(e) =>
                        updateSlide(activeSlide.id, {
                          secondaryCtaText: {
                            ...activeSlide.secondaryCtaText,
                            [editLang]: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-neutral-500 mb-1">
                      Secondary Link (#videos, /cart)
                    </label>
                    <input
                      type="text"
                      value={activeSlide.secondaryCtaHref ?? '#videos'}
                      onChange={(e) =>
                        updateSlide(activeSlide.id, { secondaryCtaHref: e.target.value })
                      }
                      placeholder="#videos or /shop"
                      className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1.5 text-xs font-theme-mono"
                    />
                  </div>
                </div>

                {/* Background Mode, BG Color, Overlay, Text & Button Colors */}
                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-2.5 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-neutral-500 mb-1">
                        Background Mode
                      </label>
                      <select
                        value={activeSlide.backgroundMode ?? 'image_with_tint'}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, {
                            backgroundMode: e.target.value as
                              | 'image'
                              | 'color'
                              | 'image_with_tint',
                          })
                        }
                        className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
                      >
                        <option value="image_with_tint" className="text-neutral-900">
                          Image + Tint Scrim
                        </option>
                        <option value="image" className="text-neutral-900">
                          Pure Image
                        </option>
                        <option value="color" className="text-neutral-900">
                          Solid / Luxury Color BG
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-neutral-500 mb-1">
                        Button Style
                      </label>
                      <select
                        value={activeSlide.buttonStyle}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, {
                            buttonStyle: e.target.value as 'filled' | 'outline',
                          })
                        }
                        className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
                      >
                        <option value="filled" className="text-neutral-900">
                          Filled Primary
                        </option>
                        <option value="outline" className="text-neutral-900">
                          Outlined Luxury
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] text-neutral-500 mb-0.5">BG Color</label>
                      <input
                        type="color"
                        value={activeSlide.backgroundColor || '#2B2118'}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, { backgroundColor: e.target.value })
                        }
                        className="h-6 w-full rounded border border-neutral-300 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-neutral-500 mb-0.5">Overlay</label>
                      <input
                        type="color"
                        value={activeSlide.overlayColor || '#2B1F16'}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, { overlayColor: e.target.value })
                        }
                        className="h-6 w-full rounded border border-neutral-300 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-neutral-500 mb-0.5">Text</label>
                      <input
                        type="color"
                        value={activeSlide.textColor || '#FFFDF9'}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, { textColor: e.target.value })
                        }
                        className="h-6 w-full rounded border border-neutral-300 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-neutral-500 mb-0.5">Gold Accent</label>
                      <input
                        type="color"
                        value={activeSlide.accentColor || '#DDB677'}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, { accentColor: e.target.value })
                        }
                        className="h-6 w-full rounded border border-neutral-300 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-neutral-500 mb-0.5">Btn BG</label>
                      <input
                        type="color"
                        value={activeSlide.primaryButtonBg || '#DDB677'}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, { primaryButtonBg: e.target.value })
                        }
                        className="h-6 w-full rounded border border-neutral-300 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-neutral-500 mb-0.5">Btn Text</label>
                      <input
                        type="color"
                        value={activeSlide.primaryButtonText || '#1A1410'}
                        onChange={(e) =>
                          updateSlide(activeSlide.id, { primaryButtonText: e.target.value })
                        }
                        className="h-6 w-full rounded border border-neutral-300 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] mb-0.5">
                      <span className="text-neutral-500">Overlay Tint Strength</span>
                      <span className="font-theme-mono font-semibold">
                        {activeSlide.overlayOpacity ?? 45}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={90}
                      value={activeSlide.overlayOpacity ?? 45}
                      onChange={(e) =>
                        updateSlide(activeSlide.id, { overlayOpacity: Number(e.target.value) })
                      }
                      className="w-full accent-[var(--theme-primary)]"
                    />
                  </div>
                </div>

                {/* Independent Desktop & Mobile Image Sizing + Upload */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="space-y-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 p-2">
                    <label className="flex flex-col items-center justify-center gap-1 rounded border border-dashed border-neutral-300 dark:border-neutral-700 p-2 text-center hover:bg-neutral-50 dark:hover:bg-neutral-900 cursor-pointer">
                      <Upload className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                      <span className="text-[10px] font-semibold">Desktop Banner</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageFileRead(e.target.files?.[0], (url) =>
                            updateSlide(activeSlide.id, { desktopImage: url })
                          )
                        }
                      />
                    </label>
                    <select
                      aria-label="Desktop Image Fit"
                      value={activeSlide.desktopImageFit ?? 'cover'}
                      onChange={(e) =>
                        updateSlide(activeSlide.id, {
                          desktopImageFit: e.target.value as 'cover' | 'contain',
                        })
                      }
                      className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px]"
                    >
                      <option value="cover" className="text-neutral-900">Fit: Cover</option>
                      <option value="contain" className="text-neutral-900">Fit: Contain</option>
                    </select>
                    <select
                      aria-label="Desktop Image Focus"
                      value={activeSlide.desktopImagePosition ?? 'center'}
                      onChange={(e) =>
                        updateSlide(activeSlide.id, {
                          desktopImagePosition: e.target.value as ResponsiveImagePosition,
                        })
                      }
                      className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px]"
                    >
                      <option value="top" className="text-neutral-900">Focus: Top</option>
                      <option value="center" className="text-neutral-900">Focus: Center</option>
                      <option value="bottom" className="text-neutral-900">Focus: Bottom</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 p-2">
                    <label className="flex flex-col items-center justify-center gap-1 rounded border border-dashed border-neutral-300 dark:border-neutral-700 p-2 text-center hover:bg-neutral-50 dark:hover:bg-neutral-900 cursor-pointer">
                      <Upload className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                      <span className="text-[10px] font-semibold">Mobile Banner</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageFileRead(e.target.files?.[0], (url) =>
                            updateSlide(activeSlide.id, { mobileImage: url })
                          )
                        }
                      />
                    </label>
                    <select
                      aria-label="Mobile Image Fit"
                      value={activeSlide.mobileImageFit ?? 'cover'}
                      onChange={(e) =>
                        updateSlide(activeSlide.id, {
                          mobileImageFit: e.target.value as 'cover' | 'contain',
                        })
                      }
                      className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px]"
                    >
                      <option value="cover" className="text-neutral-900">Fit: Cover</option>
                      <option value="contain" className="text-neutral-900">Fit: Contain</option>
                    </select>
                    <select
                      aria-label="Mobile Image Focus"
                      value={activeSlide.mobileImagePosition ?? 'top'}
                      onChange={(e) =>
                        updateSlide(activeSlide.id, {
                          mobileImagePosition: e.target.value as ResponsiveImagePosition,
                        })
                      }
                      className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px]"
                    >
                      <option value="top" className="text-neutral-900">Focus: Top</option>
                      <option value="center" className="text-neutral-900">Focus: Center</option>
                      <option value="bottom" className="text-neutral-900">Focus: Bottom</option>
                    </select>
                  </div>
                </div>
              </section>
              </CollapsiblePanel>

            )}
          </>
        )}

        {/* =================================================================
         * TAB 4: STEP 2 MERCHANDISING SECTIONS (TOP 2 DESIGNS EACH)
         * =============================================================== */}
        {activeTab === 'sections' && (
          <>
            {/* -2. VISUAL SECTION MANAGER (DRAG & DROP + SCROLL MOTION + DELETED HISTORY RESTORE) */}
            <VisualSectionManagerPanel
              config={config}
              locale={locale}
              editLang={editLang}
              canEditStructure={canEditStructure}
              selectedSectionId={selectedSectionId}
              hasClipboard={hasClipboard}
              clipboardLabel={clipboardLabel}
              deletedSections={deletedSections}
              onSelectSection={(id) => {
                onSelectSection?.(id);
                if (!id) return;
                const sec = config.homeSections.find((s) => s.id === id);
                if (!sec) return;
                const typeToPanel: Record<string, string> = {
                  trust: 'trust',
                  categories: 'categories',
                  products: 'products',
                  offers: 'offers',
                  videos: 'videos',
                  faq: 'faq',
                  blog_articles: 'blog',
                  gift_cards: 'orders-popup',
                  reviews: 'trust',
                };
                const panel = typeToPanel[sec.type];
                if (panel) setOpenContentPanel(panel);
              }}
              onCopySection={onCopySection}
              onPasteAtBottom={onPasteAtBottom}
              onDeleteSection={onDeleteSection}
              onRestoreDeletedSection={onRestoreDeletedSection}
              onPurgeDeletedSection={onPurgeDeletedSection}
              updateConfig={updateConfig}
              onReadImageFile={handleImageFileRead}
              onNotify={onNotify}
            />

            {/* -1.5 MASTER DESIGN PICKER & LIVE SWITCHER ON/OFF (ALL SECTIONS & PAGES) */}
            <CollapsiblePanel
              id="design-controller"
              title={locale === 'ar' ? 'اختيار تصميم واحد لكل قسم وصفحة' : 'Active Design Controller (All Sections & Pages)'}
              subtitle={
                locale === 'ar'
                  ? 'اختر تصميماً واحداً لكل قسم وأخفِ أزرار التبديل عن العملاء بضغطة واحدة.'
                  : 'Pick 1 active design per section/page and toggle live switcher pills ON/OFF.'
              }
              open={openContentPanel === 'design-controller'}
              onToggle={toggleContentPanel}
            >
              <div className="space-y-3">

              <ToggleRow
                label={locale === 'ar' ? 'إظهار أزرار تبديل التصميم في المتجر' : 'Show Live Design Switcher Tabs on Storefront'}
                description={
                  locale === 'ar'
                    ? 'عند الإيقاف يرى العميل التصميم الواحد المختار فقط.'
                    : 'Turn OFF so visitors only see your single active design per section.'
                }
                checked={config.general.showDesignSwitchersOnStorefront !== false}
                disabled={!canEditStructure}
                onChange={(v) => {
                  updateConfig((prev) => ({
                    ...prev,
                    general: { ...prev.general, showDesignSwitchersOnStorefront: v },
                  }));
                  onNotify?.(
                    'success',
                    v ? 'Design Switchers Enabled' : 'Single-Design Mode Active',
                    v
                      ? 'Live multi-design switcher buttons are visible on storefront.'
                      : 'Storefront locked to your 1 chosen design per section.'
                  );
                }}
              />

              {/* Compact 1-Click Active Design Matrix */}
              <div className="space-y-2 pt-1">
                {/* Shop Page */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'صفحة المتجر' : 'Shop Page'}</span>
                  <div className="inline-flex gap-1">
                    {(
                      [
                        { id: 'shop_classic_grid', label: '01' },
                        { id: 'shop_luxury_atelier', label: '02' },
                      ] as const
                    ).map((d) => {
                      const active = (config.shopPage?.selectedTemplate ?? 'shop_luxury_atelier') === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() => {
                            updateConfig((prev) => ({
                              ...prev,
                              shopPage: {
                                selectedTemplate: d.id,
                                layoutMode: prev.shopPage?.layoutMode ?? 'sidebar',
                                desktopColumns: prev.shopPage?.desktopColumns ?? 3,
                                showSearchBox: prev.shopPage?.showSearchBox ?? true,
                                showCategoryFilter: prev.shopPage?.showCategoryFilter ?? true,
                                showColorFilter: prev.shopPage?.showColorFilter ?? true,
                                showPriceRange: prev.shopPage?.showPriceRange ?? true,
                                showInStockToggle: prev.shopPage?.showInStockToggle ?? true,
                                showGridSwitcher: prev.shopPage?.showGridSwitcher ?? true,
                              },
                            }));
                            onNotify?.('success', 'Shop Design Active', `Shop Page switched to Design ${d.label}.`);
                          }}
                          className={`h-6 min-w-[28px] rounded px-1.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-primary)] text-white'
                              : 'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Single Product Page (3 Designs) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'صفحة المنتج' : 'Single Product'}</span>
                  <div className="inline-flex gap-1">
                    {(
                      [
                        { id: 'pdp_360_media_studio', label: '01' },
                        { id: 'pdp_stacked_cards_gallery', label: '02' },
                        { id: 'pdp_hologram_podium', label: '03' },
                      ] as const
                    ).map((d) => {
                      const active = config.productShowcase.productDetailTemplate === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() => {
                            updateConfig((prev) => ({
                              ...prev,
                              productShowcase: { ...prev.productShowcase, productDetailTemplate: d.id },
                            }));
                            onNotify?.('success', 'Product Design Active', `Single Product Page set to Design ${d.label}.`);
                          }}
                          className={`h-6 min-w-[28px] rounded px-1.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-primary)] text-white'
                              : 'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Offer Banners (3 Designs) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'بنرات العروض' : 'Offer Banners'}</span>
                  <div className="inline-flex gap-1">
                    {(
                      [
                        { id: 'offers_diagonal_panels', label: '01' },
                        { id: 'offers_capsule_arches', label: '02' },
                        { id: 'offers_countdown_cinema', label: '03' },
                      ] as const
                    ).map((d) => {
                      const active = config.offerBanners.selectedTemplate === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() => {
                            updateConfig((prev) => ({
                              ...prev,
                              offerBanners: { ...prev.offerBanners, selectedTemplate: d.id },
                            }));
                            onNotify?.('success', 'Offer Banner Active', `Offer Banners set to Design ${d.label}.`);
                          }}
                          className={`h-6 min-w-[28px] rounded px-1.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-primary)] text-white'
                              : 'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hero Slider (4 Designs) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'السلايدر الرئيسي' : 'Hero Slider'}</span>
                  <div className="inline-flex gap-1">
                    {(
                      [
                        { id: 'hero_layered_glass', label: '01' },
                        { id: 'hero_stacked_cards', label: '02' },
                        { id: 'hero_carousel_multi', label: '03' },
                        { id: 'hero_transparent_editorial', label: '04' },
                      ] as const
                    ).map((d) => {
                      const active = config.hero.selectedTemplate === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() => {
                            updateConfig((prev) => ({
                              ...prev,
                              hero: { ...prev.hero, selectedTemplate: d.id },
                            }));
                            onNotify?.('success', 'Hero Design Active', `Hero Slider set to Design ${d.label}.`);
                          }}
                          className={`h-6 min-w-[26px] rounded px-1.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-primary)] text-white'
                              : 'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Trust Strip (2 Designs) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'شريط الثقة' : 'Trust Strip'}</span>
                  <div className="inline-flex gap-1">
                    {(
                      [
                        { id: 'trust_arch_cards', label: '01' },
                        { id: 'trust_boutique_bag_strip', label: '02' },
                      ] as const
                    ).map((d) => {
                      const active = config.trustStrip.selectedTemplate === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() => {
                            updateConfig((prev) => ({
                              ...prev,
                              trustStrip: { ...prev.trustStrip, selectedTemplate: d.id },
                            }));
                            onNotify?.('success', 'Trust Strip Active', `Trust Strip set to Design ${d.label}.`);
                          }}
                          className={`h-6 min-w-[28px] rounded px-1.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-primary)] text-white'
                              : 'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Categories (4 Designs — 04 = Flowers circle carousel) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'الأقسام المميزة' : 'Categories'}</span>
                  <div className="inline-flex gap-1">
                    {(
                      [
                        { id: 'categories_rolling_3d', label: '01' },
                        { id: 'categories_lifestyle_banner', label: '02' },
                        { id: 'categories_vertical_explore', label: '03' },
                        { id: 'categories_circle_carousel', label: '04' },
                      ] as const
                    ).map((d) => {
                      const active = config.featuredCategories.selectedTemplate === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() => {
                            updateConfig((prev) => ({
                              ...prev,
                              featuredCategories: { ...prev.featuredCategories, selectedTemplate: d.id },
                            }));
                            onNotify?.('success', 'Categories Active', `Categories set to Design ${d.label}.`);
                          }}
                          className={`h-6 min-w-[28px] rounded px-1.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-primary)] text-white'
                              : 'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Product Showcase — home stacks 01–04 (50 unique each by default) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'معرض المنتجات' : 'Product Showcase'}</span>
                  <span className="text-[10px] text-neutral-500">
                    {locale === 'ar' ? '٤ تصاميم · ٥٠ منتج / صف' : '4 stacked · 50 / row'}
                  </span>
                </div>

                {/* Product Videos (3 Designs) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'فيديوهات المنتجات' : 'Product Videos'}</span>
                  <div className="inline-flex gap-1">
                    {(
                      [
                        { id: 'videos_reels_stage', label: '01' },
                        { id: 'videos_split_shop', label: '02' },
                        { id: 'videos_story_banner', label: '03' },
                      ] as const
                    ).map((d) => {
                      const active = config.productVideos.selectedTemplate === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() => {
                            updateConfig((prev) => ({
                              ...prev,
                              productVideos: { ...prev.productVideos, selectedTemplate: d.id },
                            }));
                            onNotify?.('success', 'Videos Design Active', `Product Videos set to Design ${d.label}.`);
                          }}
                          className={`h-6 min-w-[28px] rounded px-1.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-primary)] text-white'
                              : 'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* FAQ Section (3 Designs) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'الأسئلة الشائعة' : 'FAQ Section'}</span>
                  <div className="inline-flex gap-1">
                    {(
                      [
                        { id: 'faq_editorial_concierge', label: '01' },
                        { id: 'faq_luxury_cards', label: '02' },
                        { id: 'faq_minimal_showcase', label: '03' },
                      ] as const
                    ).map((d) => {
                      const active = config.faq.selectedTemplate === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() => {
                            updateConfig((prev) => ({
                              ...prev,
                              faq: { ...prev.faq, selectedTemplate: d.id },
                            }));
                            onNotify?.('success', 'FAQ Design Active', `FAQ switched to Design ${d.label}.`);
                          }}
                          className={`h-6 min-w-[28px] rounded px-1.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-primary)] text-white'
                              : 'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Blog Section (2 Designs) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium">{locale === 'ar' ? 'المقالات والمدونة' : 'Blog Journal'}</span>
                  <div className="inline-flex gap-1">
                    {(
                      [
                        { id: 'blog_magazine_featured', label: '01' },
                        { id: 'blog_editorial_grid', label: '02' },
                      ] as const
                    ).map((d) => {
                      const active = config.blog.selectedTemplate === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() => {
                            updateConfig((prev) => ({
                              ...prev,
                              blog: { ...prev.blog, selectedTemplate: d.id },
                            }));
                            onNotify?.('success', 'Blog Design Active', `Blog Journal set to Design ${d.label}.`);
                          }}
                          className={`h-6 min-w-[28px] rounded px-1.5 text-[10px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[var(--theme-primary)] text-white'
                              : 'border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              </div>
            </CollapsiblePanel>

            {/* -1. SEPARATE MOBILE & DESKTOP / LAPTOP STUDIO */}
            <CollapsiblePanel
              id="device-studio"
              title={locale === 'ar' ? 'استوديو الجوال وسطح المكتب' : 'Mobile & Desktop Studio'}
              subtitle={
                locale === 'ar'
                  ? 'حجم النص وملاءمة الصورة وإظهار الأقسام حسب الجهاز'
                  : 'Text size, image fit, focus & show/hide per device'
              }
              open={openContentPanel === 'device-studio'}
              onToggle={toggleContentPanel}
            >
              <div className="space-y-3">
              <div className="flex items-center justify-end gap-2">
                <div className="inline-flex rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-0.5">
                  {(['mobile', 'desktop'] as const).map((dev) => (
                    <button
                      key={dev}
                      type="button"
                      onClick={() => {
                        setDeviceTarget(dev);
                        onSwitchViewport?.(dev);
                      }}
                      className={`rounded-md px-2.5 py-1 text-[10px] font-semibold capitalize cursor-pointer ${
                        deviceTarget === dev
                          ? 'bg-[var(--theme-primary)] text-white'
                          : 'text-neutral-500'
                      }`}
                    >
                      {dev}
                    </button>
                  ))}
                </div>
              </div>

              {/* Text Size Scale */}
              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">
                  {deviceTarget === 'mobile' ? 'Mobile' : 'Desktop'} Text Size
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['compact', 'normal', 'large'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updateDeviceCfg({ textScale: sz })}
                      className={`rounded-md border py-1 text-[11px] font-medium capitalize cursor-pointer ${
                        activeDeviceCfg.textScale === sz
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Image Fit & Hero Height */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Image BG Fit</label>
                  <select
                    value={activeDeviceCfg.imageFit}
                    onChange={(e) =>
                      updateDeviceCfg({ imageFit: e.target.value as 'cover' | 'contain' })
                    }
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 py-1.5 text-[11px]"
                  >
                    <option value="cover">Cover (Full Bleed)</option>
                    <option value="contain">Contain (Show Full)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Image Focus</label>
                  <select
                    value={activeDeviceCfg.imagePosition}
                    onChange={(e) =>
                      updateDeviceCfg({
                        imagePosition: e.target.value as DeviceDisplayConfig['imagePosition'],
                      })
                    }
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 py-1.5 text-[11px]"
                  >
                    <option value="model_focus">Model Focus (Saudi Portrait)</option>
                    <option value="center">Center</option>
                    <option value="top">Top</option>
                    <option value="right">Right</option>
                    <option value="left">Left</option>
                    <option value="bottom">Bottom</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">
                  {deviceTarget === 'mobile' ? 'Mobile' : 'Desktop'} Hero Height
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['compact', 'standard', 'tall'] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => updateDeviceCfg({ heroHeight: h })}
                      className={`rounded-md border py-1 text-[11px] font-medium capitalize cursor-pointer ${
                        activeDeviceCfg.heroHeight === h
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>

              {/* Per-Device Section Show / Hide */}
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-0.5">
                <p className="text-[11px] font-semibold mb-1">
                  Show / Hide Sections on {deviceTarget === 'mobile' ? 'Mobile' : 'Desktop'}
                </p>
                {(
                  [
                    { key: 'topBar', label: 'Top Announcement Bar' },
                    { key: 'hero', label: 'Hero Slider' },
                    { key: 'trustStrip', label: 'Store Assurances (4 Cards)' },
                    { key: 'categories', label: 'Featured Categories' },
                    { key: 'products', label: 'Product Showcase' },
                    { key: 'offers', label: 'Offer Banners & Timer' },
                    { key: 'videos', label: 'Shoppable Videos / Reels' },
                    { key: 'giftCardsLoyalty', label: 'Gift Cards & Loyalty Club' },
                    { key: 'clientsBrands', label: 'Brands, Reviews & FAQ' },
                  ] as const
                ).map((item) => (
                  <ToggleRow
                    key={item.key}
                    label={item.label}
                    checked={activeDeviceCfg.showSections[item.key]}
                    onChange={(val) => updateDeviceSectionToggle(item.key, val)}
                  />
                ))}
              </div>
              </div>
            </CollapsiblePanel>

            {/* 0. Store Assurances — 2 Clean Global-Theme Luxury Designs */}
            <div id="selia-focus-trust" className="scroll-mt-3">
              <CollapsiblePanel
                id="trust"
                title={locale === 'ar' ? 'ضمانات المتجر' : 'Store Assurances'}
                subtitle={locale === 'ar' ? 'تصميمان · أيقونات ونص وصور' : '2 designs · icons, text & images'}
                open={openContentPanel === 'trust'}
                onToggle={toggleContentPanel}
              >
                <DynamicTrustStripEditor
                  config={config}
                  locale={locale}
                  editLang={editLang}
                  canEditStructure={canEditStructure}
                  updateConfig={updateConfig}
                  onReadImageFile={handleImageFileRead}
                  onNotify={onNotify}
                />
              </CollapsiblePanel>
            </div>

            {/* 0.5 Recent Orders Live Popup Customizer (Last 3 Real DB Orders) */}
            <CollapsiblePanel
              id="orders-popup"
              title={locale === 'ar' ? 'نافذة الطلبات الأخيرة' : 'Recent Orders Live Popup'}
              subtitle={locale === 'ar' ? 'طلبات حقيقية من قاعدة البيانات فقط' : 'Real DB orders only — never fake'}
              open={openContentPanel === 'orders-popup'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-2.5">
              <ToggleRow
                label="Show Last 3 Real Orders Popup on Home"
                description="Only displays verified DB orders with product image (never fake)."
                checked={config.recentOrdersPopup.enabled}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    recentOrdersPopup: { ...prev.recentOrdersPopup, enabled: checked },
                  }))
                }
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateConfig((prev) => ({
                      ...prev,
                      recentOrdersPopup: { ...prev.recentOrdersPopup, position: 'start' },
                    }))
                  }
                  className={`rounded-md border py-1.5 text-[11px] font-medium cursor-pointer ${
                    config.recentOrdersPopup.position === 'start'
                      ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                  }`}
                >
                  Bottom Left
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateConfig((prev) => ({
                      ...prev,
                      recentOrdersPopup: { ...prev.recentOrdersPopup, position: 'end' },
                    }))
                  }
                  className={`rounded-md border py-1.5 text-[11px] font-medium cursor-pointer ${
                    config.recentOrdersPopup.position === 'end'
                      ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                  }`}
                >
                  Bottom Right
                </button>
              </div>
            </section>
            </CollapsiblePanel>

            {/* 0.6 Floating WhatsApp Phone Number, Icon Picker & Custom Link */}
            <CollapsiblePanel
              id="whatsapp"
              title={locale === 'ar' ? 'زر واتساب العائم' : 'Floating WhatsApp'}
              subtitle={locale === 'ar' ? 'رقم · أيقونة · رابط' : 'Number · icon · link'}
              open={openContentPanel === 'whatsapp'}
              onToggle={toggleContentPanel}
            >
              <WhatsAppFloatingButtonEditor
                config={config}
                editLang={editLang}
                updateConfig={updateConfig}
                onReadImageFile={handleImageFileRead}
                onNotify={onNotify}
              />
            </CollapsiblePanel>

            {/* 0.7 Storefront AI Concierge — hide / name / colors (locale-isolated) */}
            <CollapsiblePanel
              id="ai-assistant"
              title={locale === 'ar' ? 'مساعد المتجر الذكي' : 'Store AI Assistant'}
              subtitle={locale === 'ar' ? 'إظهار · الاسم · الألوان' : 'Show · name · colors'}
              open={openContentPanel === 'ai-assistant'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-3">
              <ToggleRow
                label={locale === 'ar' ? 'إظهار المساعد الذكي' : 'Show AI assistant'}
                description={
                  locale === 'ar'
                    ? 'إخفاء الزر العائم من واجهة المتجر عند الإيقاف'
                    : 'Hide the floating assistant from the storefront when off'
                }
                checked={config.aiSupportChat?.enabled !== false}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    aiSupportChat: {
                      ...(prev.aiSupportChat || DEFAULT_THEME_CONFIG.aiSupportChat),
                      enabled: checked,
                    },
                  }))
                }
              />
              <div>
                <label className="block text-[10.5px] text-neutral-500 mb-1">
                  {locale === 'ar' ? 'اسم المساعد (إنجليزي أو عربي)' : 'Assistant name (EN or AR)'}
                </label>
                <input
                  type="text"
                  value={
                    locale === 'ar'
                      ? config.aiSupportChat?.name?.ar || config.aiSupportChat?.name?.en || ''
                      : config.aiSupportChat?.name?.en || config.aiSupportChat?.name?.ar || ''
                  }
                  onChange={(e) => {
                    const pair = autoBilingualPair(e.target.value);
                    updateConfig((prev) => ({
                      ...prev,
                      aiSupportChat: {
                        ...(prev.aiSupportChat || DEFAULT_THEME_CONFIG.aiSupportChat),
                        name: { en: pair.en, ar: pair.ar },
                      },
                    }));
                  }}
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-neutral-500 mb-1">
                  {locale === 'ar' ? 'النص الفرعي' : 'Subtitle'}
                </label>
                <input
                  type="text"
                  value={
                    locale === 'ar'
                      ? config.aiSupportChat?.subtitle?.ar ||
                        config.aiSupportChat?.subtitle?.en ||
                        ''
                      : config.aiSupportChat?.subtitle?.en ||
                        config.aiSupportChat?.subtitle?.ar ||
                        ''
                  }
                  onChange={(e) => {
                    const pair = autoBilingualPair(e.target.value);
                    updateConfig((prev) => ({
                      ...prev,
                      aiSupportChat: {
                        ...(prev.aiSupportChat || DEFAULT_THEME_CONFIG.aiSupportChat),
                        subtitle: { en: pair.en, ar: pair.ar },
                      },
                    }));
                  }}
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-neutral-500 mb-1">
                    {locale === 'ar' ? 'لون الرأس / الزر' : 'Header / button color'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={config.aiSupportChat?.primaryColor || '#593342'}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          aiSupportChat: {
                            ...(prev.aiSupportChat || DEFAULT_THEME_CONFIG.aiSupportChat),
                            primaryColor: e.target.value,
                          },
                        }))
                      }
                      className="h-6 w-7 rounded border border-neutral-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={config.aiSupportChat?.primaryColor || '#593342'}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          aiSupportChat: {
                            ...(prev.aiSupportChat || DEFAULT_THEME_CONFIG.aiSupportChat),
                            primaryColor: e.target.value,
                          },
                        }))
                      }
                      className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px] font-theme-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-500 mb-1">
                    {locale === 'ar' ? 'لون نص الرأس' : 'Header text color'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={config.aiSupportChat?.headerTextColor || '#FFFFFF'}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          aiSupportChat: {
                            ...(prev.aiSupportChat || DEFAULT_THEME_CONFIG.aiSupportChat),
                            headerTextColor: e.target.value,
                          },
                        }))
                      }
                      className="h-6 w-7 rounded border border-neutral-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={config.aiSupportChat?.headerTextColor || '#FFFFFF'}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          aiSupportChat: {
                            ...(prev.aiSupportChat || DEFAULT_THEME_CONFIG.aiSupportChat),
                            headerTextColor: e.target.value,
                          },
                        }))
                      }
                      className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px] font-theme-mono"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['end', 'start'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() =>
                      updateConfig((prev) => ({
                        ...prev,
                        aiSupportChat: {
                          ...(prev.aiSupportChat || DEFAULT_THEME_CONFIG.aiSupportChat),
                          position: pos,
                        },
                      }))
                    }
                    className={`rounded-md border py-1.5 text-[11px] font-medium cursor-pointer ${
                      (config.aiSupportChat?.position || 'end') === pos
                        ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                    }`}
                  >
                    {pos === 'end'
                      ? locale === 'ar'
                        ? 'يمين / نهاية'
                        : 'Bottom end'
                      : locale === 'ar'
                        ? 'يسار / بداية'
                        : 'Bottom start'}
                  </button>
                ))}
              </div>
            </section>
            </CollapsiblePanel>

            {/* 1. Featured Categories (luxury + Flowers circle rail) */}
            <CollapsiblePanel
              id="categories"
              title={locale === 'ar' ? 'الأقسام المميزة' : 'Featured Categories'}
              subtitle={locale === 'ar' ? 'تصاميم · صور · عدد البطاقات' : 'Designs · images · card count'}
              open={openContentPanel === 'categories'}
              onToggle={toggleContentPanel}
            >
            <section id="selia-focus-categories" className="space-y-3 scroll-mt-3">
              <ToggleRow
                label="Show Featured Categories Section"
                checked={config.featuredCategories.enabled}
                disabled={!canEditStructure}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    featuredCategories: { ...prev.featuredCategories, enabled: checked },
                  }))
                }
              />

              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      id: 'categories_rolling_3d' as const,
                      title: '01. Interactive Rolling 3D',
                      sub: 'Curved rotating showcase + stage glow',
                    },
                    {
                      id: 'categories_lifestyle_banner' as const,
                      title: '02. Lifestyle Diagonal Banner',
                      sub: '5-panel angled interactive scenes',
                    },
                    {
                      id: 'categories_vertical_explore' as const,
                      title: '03. Vertical Explore Pills',
                      sub: 'Split editorial + stacked photo bars',
                    },
                    {
                      id: 'categories_circle_carousel' as const,
                      title: locale === 'ar' ? '04. دوائر التصنيفات' : '04. Circle Categories Carousel',
                      sub:
                        locale === 'ar'
                          ? 'حتى ٥٠ تصنيفاً · حركة سلسة · دوائر'
                          : '40–50 categories · smooth rail · circular icons (Flowers)',
                    },
                  ]
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={!canEditStructure}
                    onClick={() =>
                      updateConfig((prev) => ({
                        ...prev,
                        featuredCategories: {
                          ...prev.featuredCategories,
                          selectedTemplate: tpl.id,
                        },
                      }))
                    }
                    className={`rounded-md border p-2.5 text-start transition-colors cursor-pointer ${
                      config.featuredCategories.selectedTemplate === tpl.id
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/8'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <p className="font-semibold text-[11px]">{tpl.title}</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5">{tpl.sub}</p>
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <p className="text-[10px] font-medium text-neutral-500">
                  {locale === 'ar'
                    ? 'فلتر الشريط · رئيسية / فرعية / الكل'
                    : 'Rail filter · parents / subs / all'}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      {
                        id: 'categories' as const,
                        label: locale === 'ar' ? 'رئيسية فقط' : 'Parents only',
                      },
                      {
                        id: 'subcategories' as const,
                        label: locale === 'ar' ? 'فرعية فقط' : 'Subs only',
                      },
                      {
                        id: 'both' as const,
                        label: locale === 'ar' ? 'الكل · ٣ مستويات' : 'All · 3 levels',
                      },
                      {
                        id: 'custom' as const,
                        label: locale === 'ar' ? 'مخصص' : 'Custom picks',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = (config.featuredCategories.railMode || 'categories') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!canEditStructure}
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            featuredCategories: {
                              ...prev.featuredCategories,
                              railMode: opt.id,
                            },
                          }))
                        }
                        className={`rounded-md border py-2 px-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                            : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {(config.featuredCategories.railMode || 'categories') === 'custom' ? (
                <div className="space-y-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5 max-h-52 overflow-y-auto">
                  <p className="text-[10px] font-medium text-neutral-500">
                    {locale === 'ar'
                      ? 'تفعيل التصنيفات (رئيسية · فرعية · متداخلة)'
                      : 'Toggle categories (root · sub · nested)'}
                  </p>
                  {config.featuredCategories.items.map((cat) => {
                    const depth = (() => {
                      let d = 0;
                      let pid = cat.parentId;
                      const byId = new Map(
                        config.featuredCategories.items.map((i) => [String(i.id), i]),
                      );
                      let guard = 0;
                      while (pid && guard < 8) {
                        d++;
                        pid = byId.get(String(pid))?.parentId ?? null;
                        guard++;
                      }
                      return d;
                    })();
                    const levelHint =
                      depth <= 0
                        ? locale === 'ar'
                          ? 'مستوى ١'
                          : 'L1'
                        : depth === 1
                          ? locale === 'ar'
                            ? 'مستوى ٢'
                            : 'L2'
                          : locale === 'ar'
                            ? 'مستوى ٣'
                            : 'L3';
                    return (
                      <label
                        key={`rail_en_${cat.id}`}
                        className="flex items-center gap-2 py-1 cursor-pointer"
                        style={{ paddingInlineStart: Math.min(depth, 2) * 12 }}
                      >
                        <input
                          type="checkbox"
                          checked={cat.enabled !== false}
                          disabled={!canEditStructure}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              featuredCategories: {
                                ...prev.featuredCategories,
                                items: prev.featuredCategories.items.map((item) =>
                                  item.id === cat.id
                                    ? { ...item, enabled: e.target.checked }
                                    : item,
                                ),
                              },
                            }))
                          }
                          className="rounded border-neutral-300"
                        />
                        <span className="text-[11px] font-medium truncate min-w-0 flex-1">
                          {cat.title?.[locale] || cat.title?.en || cat.slug}
                        </span>
                        <span className="text-[9px] text-neutral-400 shrink-0">{levelHint}</span>
                      </label>
                    );
                  })}
                </div>
              ) : null}

              <div className="space-y-3">
                <p className="text-[11px] font-medium text-neutral-500">
                  {locale === 'ar'
                    ? 'عدد التصنيفات · سطح المكتب والجوال'
                    : 'Categories to show · Desktop & Mobile'}
                </p>
                <p className="text-[10px] text-neutral-500 leading-relaxed">
                  {locale === 'ar'
                    ? 'اختر عدداً جاهزاً أو اكتب رقماً مخصصاً (١–٥٠) لكل جهاز.'
                    : 'Pick a preset or type a custom number (1–50) per device.'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-medium text-neutral-500">
                      {locale === 'ar' ? 'سطح المكتب' : 'Desktop'}
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {([10, 20, 30, 40] as const).map((n) => {
                        const active = Number(config.featuredCategories.maxDisplayCount) === n;
                        return (
                          <button
                            key={`desk_cap_${n}`}
                            type="button"
                            disabled={!canEditStructure}
                            onClick={() =>
                              updateConfig((prev) => ({
                                ...prev,
                                featuredCategories: {
                                  ...prev.featuredCategories,
                                  maxDisplayCount: n,
                                },
                              }))
                            }
                            className={`rounded-md border py-2 text-[12px] font-semibold tabular-nums cursor-pointer transition-colors ${
                              active
                                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                                : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      disabled={!canEditStructure}
                      value={Number(config.featuredCategories.maxDisplayCount) || 20}
                      onChange={(e) => {
                        const n = Math.min(50, Math.max(1, Number(e.target.value) || 1));
                        updateConfig((prev) => ({
                          ...prev,
                          featuredCategories: {
                            ...prev.featuredCategories,
                            maxDisplayCount: n,
                          },
                        }));
                      }}
                      className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-[11px] tabular-nums"
                      placeholder={locale === 'ar' ? 'رقم مخصص' : 'Custom number'}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-medium text-neutral-500">
                      {locale === 'ar' ? 'الجوال' : 'Mobile'}
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {([6, 8, 10, 12] as const).map((n) => {
                        const active =
                          Number(config.featuredCategories.maxDisplayCountMobile) === n;
                        return (
                          <button
                            key={`mob_cap_${n}`}
                            type="button"
                            disabled={!canEditStructure}
                            onClick={() =>
                              updateConfig((prev) => ({
                                ...prev,
                                featuredCategories: {
                                  ...prev.featuredCategories,
                                  maxDisplayCountMobile: n,
                                },
                              }))
                            }
                            className={`rounded-md border py-2 text-[12px] font-semibold tabular-nums cursor-pointer transition-colors ${
                              active
                                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                                : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      disabled={!canEditStructure}
                      value={
                        Number(config.featuredCategories.maxDisplayCountMobile) ||
                        Number(config.featuredCategories.maxDisplayCount) ||
                        12
                      }
                      onChange={(e) => {
                        const n = Math.min(50, Math.max(1, Number(e.target.value) || 1));
                        updateConfig((prev) => ({
                          ...prev,
                          featuredCategories: {
                            ...prev.featuredCategories,
                            maxDisplayCountMobile: n,
                          },
                        }));
                      }}
                      className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 text-[11px] tabular-nums"
                      placeholder={locale === 'ar' ? 'رقم مخصص' : 'Custom number'}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="text-[10px] font-medium text-neutral-500">
                    {locale === 'ar'
                      ? 'أعمدة التصنيفات في الصف (جوال)'
                      : 'Categories per row (mobile)'}
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([1, 2, 3, 4] as const).map((n) => {
                      const active = Number(config.featuredCategories.mobileColumns) === n;
                      return (
                        <button
                          key={`mob_cols_${n}`}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() =>
                            updateConfig((prev) => ({
                              ...prev,
                              featuredCategories: {
                                ...prev.featuredCategories,
                                mobileColumns: n,
                              },
                            }))
                          }
                          className={`rounded-md border py-2 text-[12px] font-semibold tabular-nums cursor-pointer transition-colors ${
                            active
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                              : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="text-[10px] font-medium text-neutral-500">
                    {locale === 'ar'
                      ? 'أعمدة التصنيفات في الصف (سطح المكتب)'
                      : 'Categories per row (desktop)'}
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([1, 2, 3, 4] as const).map((n) => {
                      const active = Number(config.featuredCategories.desktopColumns) === n;
                      return (
                        <button
                          key={`desk_cols_${n}`}
                          type="button"
                          disabled={!canEditStructure}
                          onClick={() =>
                            updateConfig((prev) => ({
                              ...prev,
                              featuredCategories: {
                                ...prev.featuredCategories,
                                desktopColumns: n,
                              },
                            }))
                          }
                          className={`rounded-md border py-2 text-[12px] font-semibold tabular-nums cursor-pointer transition-colors ${
                            active
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                              : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {config.featuredCategories.selectedTemplate === 'categories_circle_carousel' && (
                <div className="space-y-3 rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                  <p className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
                    {locale === 'ar' ? 'دوائر التصنيفات · الحجم والشكل' : 'Circle rail · Size & shape'}
                  </p>
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-medium text-neutral-500">
                      {locale === 'ar' ? 'الحجم' : 'Size'}
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'sm' as const, en: 'S', ar: 'ص' },
                          { id: 'md' as const, en: 'M', ar: 'م' },
                          { id: 'lg' as const, en: 'L', ar: 'ك' },
                          { id: 'xl' as const, en: 'XL', ar: 'XL' },
                        ] as const
                      ).map((opt) => {
                        const active =
                          (config.featuredCategories.railIconSize || 'lg') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!canEditStructure}
                            onClick={() =>
                              updateConfig((prev) => ({
                                ...prev,
                                featuredCategories: {
                                  ...prev.featuredCategories,
                                  railIconSize: opt.id,
                                },
                              }))
                            }
                            className={`rounded-md border py-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                              active
                                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                                : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                            }`}
                          >
                            {locale === 'ar' ? opt.ar : opt.en}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-medium text-neutral-500">
                      {locale === 'ar' ? 'الشكل' : 'Shape'}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          {
                            id: 'circle' as const,
                            en: 'Circle',
                            ar: 'دائرة',
                            preview: 'rounded-full',
                          },
                          {
                            id: 'rounded' as const,
                            en: 'Rounded',
                            ar: 'مستدير',
                            preview: 'rounded-2xl',
                          },
                          {
                            id: 'soft' as const,
                            en: 'Soft oval',
                            ar: 'بيضاوي ناعم',
                            preview: 'rounded-[32%]',
                          },
                          {
                            id: 'square' as const,
                            en: 'Square',
                            ar: 'مربع',
                            preview: 'rounded-md',
                          },
                        ] as const
                      ).map((opt) => {
                        const active =
                          (config.featuredCategories.railIconShape || 'circle') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!canEditStructure}
                            onClick={() =>
                              updateConfig((prev) => ({
                                ...prev,
                                featuredCategories: {
                                  ...prev.featuredCategories,
                                  railIconShape: opt.id,
                                },
                              }))
                            }
                            className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-start cursor-pointer transition-colors ${
                              active
                                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
                                : 'border-neutral-200 dark:border-neutral-800'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-7 w-7 shrink-0 border border-neutral-300 dark:border-neutral-600 bg-neutral-100 dark:bg-neutral-800 ${opt.preview}`}
                            />
                            <span
                              className={`text-[11px] font-medium ${
                                active
                                  ? 'text-[var(--theme-primary)]'
                                  : 'text-neutral-600 dark:text-neutral-300'
                              }`}
                            >
                              {locale === 'ar' ? opt.ar : opt.en}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <ToggleRow
                label="Hide Buttons (Full Card Clickable)"
                description="Cleaner photography with full-card category links (PDF p. 33)."
                checked={config.featuredCategories.hideButtonsFullClickable}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    featuredCategories: {
                      ...prev.featuredCategories,
                      hideButtonsFullClickable: checked,
                    },
                  }))
                }
              />
              <ToggleRow
                label="Enable Luxury Hover Zoom"
                checked={config.featuredCategories.hoverZoom}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    featuredCategories: { ...prev.featuredCategories, hoverZoom: checked },
                  }))
                }
              />

              <div className="grid grid-cols-2 gap-2">
                {(['cover', 'contain'] as const).map((fit) => (
                  <button
                    key={fit}
                    type="button"
                    onClick={() =>
                      updateConfig((prev) => ({
                        ...prev,
                        featuredCategories: { ...prev.featuredCategories, imageFit: fit },
                      }))
                    }
                    className={`rounded-md border py-1.5 capitalize font-medium cursor-pointer ${
                      config.featuredCategories.imageFit === fit
                        ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                    }`}
                  >
                    Image: {fit}
                  </button>
                ))}
              </div>

              {/* Merchant Zero-Data-Loss Category Image Replacement — desktop + mobile */}
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-medium text-neutral-500">
                  {locale === 'ar'
                    ? 'صور التصنيفات · سطح المكتب والجوال'
                    : 'Category images · Desktop & Mobile'}
                </p>
                {config.featuredCategories.items.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-md border border-neutral-200 dark:border-neutral-800 px-2.5 py-2 space-y-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={cat.image}
                        alt={cat.title.en}
                        referrerPolicy="no-referrer"
                        className="h-8 w-8 rounded object-cover shrink-0"
                      />
                      <span className="text-[11px] font-medium truncate">{cat.title[locale]}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <label className="inline-flex items-center justify-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 px-2 py-1.5 text-[10px] font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer">
                        <Upload className="h-3 w-3" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'سطح المكتب' : 'Desktop'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleImageFileRead(e.target.files?.[0], (url) =>
                              updateConfig((prev) => ({
                                ...prev,
                                featuredCategories: {
                                  ...prev.featuredCategories,
                                  items: prev.featuredCategories.items.map((item) =>
                                    item.id === cat.id ? { ...item, image: url } : item
                                  ),
                                },
                              }))
                            )
                          }
                        />
                      </label>
                      <label className="inline-flex items-center justify-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 px-2 py-1.5 text-[10px] font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer">
                        <Upload className="h-3 w-3" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'الجوال' : 'Mobile'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleImageFileRead(e.target.files?.[0], (url) =>
                              updateConfig((prev) => ({
                                ...prev,
                                featuredCategories: {
                                  ...prev.featuredCategories,
                                  items: prev.featuredCategories.items.map((item) =>
                                    item.id === cat.id
                                      ? { ...item, mobileImage: url }
                                      : item
                                  ),
                                },
                              }))
                            )
                          }
                        />
                      </label>
                    </div>
                    {cat.mobileImage ? (
                      <p className="text-[9px] text-neutral-400 truncate" dir="ltr">
                        Mobile: {cat.mobileImage.slice(0, 48)}
                        {cat.mobileImage.length > 48 ? '…' : ''}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
            </CollapsiblePanel>

            {/* 2. Product Showcase — home stacks 4 designs (50 unique products each by default) */}
            <CollapsiblePanel
              id="products"
              title={locale === 'ar' ? 'معرض المنتجات' : 'Product Showcase'}
              subtitle={locale === 'ar' ? 'تصاميم الصفوف · العدد · البطاقات' : 'Row designs · counts · cards'}
              open={openContentPanel === 'products'}
              onToggle={toggleContentPanel}
            >
            <section id="selia-focus-products" className="space-y-3 scroll-mt-3">
              <ToggleRow
                label="Show Product Showcase Section"
                checked={config.productShowcase.enabled}
                disabled={!canEditStructure}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    productShowcase: { ...prev.productShowcase, enabled: checked },
                  }))
                }
              />

              {/* Independent Top Selling Banner + Bottom Products Controls (Store-Isolated) */}
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 p-3 space-y-2.5">
                <p className="text-[11px] font-semibold text-neutral-800 dark:text-neutral-200">
                  {locale === 'ar'
                    ? 'تحكم مستقل: بنر الأكثر مبيعاً (أعلى) والمنتجات (أسفل)'
                    : 'Top Selling Banner (Top) & Products (Bottom) — Independent'}
                </p>

                <ToggleRow
                  label={locale === 'ar' ? 'إظهار البنر العلوي (Top Banner)' : 'Show Top Selling Banner (Top)'}
                  checked={config.productShowcase.showTopSellingBanner !== false}
                  disabled={!canEditStructure}
                  onChange={(checked) =>
                    updateConfig((prev) => ({
                      ...prev,
                      productShowcase: { ...prev.productShowcase, showTopSellingBanner: checked },
                    }))
                  }
                />

                <ToggleRow
                  label={locale === 'ar' ? 'إظهار قسم المنتجات السفلي' : 'Show Top Selling Products Row (Bottom)'}
                  checked={config.productShowcase.showTopSellingProducts !== false}
                  disabled={!canEditStructure}
                  onChange={(checked) =>
                    updateConfig((prev) => ({
                      ...prev,
                      productShowcase: { ...prev.productShowcase, showTopSellingProducts: checked },
                    }))
                  }
                />

                {config.productShowcase.showTopSellingBanner !== false && (
                  <div className="pt-1 space-y-2.5 border-t border-neutral-200/80 dark:border-neutral-800">
                    <div>
                      <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                        {locale === 'ar' ? 'لون خلفية البنر' : 'Banner Background Color'}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={config.productShowcase.topSellingBannerBgColor || '#2B1722'}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              productShowcase: {
                                ...prev.productShowcase,
                                topSellingBannerBgColor: e.target.value,
                              },
                            }))
                          }
                          className="h-7 w-9 rounded border border-neutral-200 dark:border-neutral-700 bg-transparent cursor-pointer"
                        />
                        <input
                          type="text"
                          value={config.productShowcase.topSellingBannerBgColor || ''}
                          placeholder="#241710"
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              productShowcase: {
                                ...prev.productShowcase,
                                topSellingBannerBgColor: e.target.value,
                              },
                            }))
                          }
                          className="flex-1 rounded border border-neutral-200 dark:border-neutral-700 bg-transparent px-2 py-1 text-[11px]"
                        />
                        {config.productShowcase.topSellingBannerBgColor && (
                          <button
                            type="button"
                            onClick={() =>
                              updateConfig((prev) => ({
                                ...prev,
                                productShowcase: {
                                  ...prev.productShowcase,
                                  topSellingBannerBgColor: '',
                                },
                              }))
                            }
                            className="rounded border border-neutral-200 dark:border-neutral-700 px-2 py-1 text-[10px] text-neutral-500 hover:text-neutral-900 cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                        {locale === 'ar' ? 'صورة خلفية البنر (اختياري)' : 'Banner Background Image (Optional)'}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <label className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 px-2.5 py-1.5 text-[10px] font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0">
                          <Upload className="h-3 w-3" aria-hidden="true" />
                          <span>{locale === 'ar' ? 'رفع صورة' : 'Upload BG'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleImageFileRead(e.target.files?.[0], (url) =>
                                updateConfig((prev) => ({
                                  ...prev,
                                  productShowcase: {
                                    ...prev.productShowcase,
                                    topSellingBannerBgImage: url,
                                  },
                                }))
                              )
                            }
                          />
                        </label>
                        <input
                          type="text"
                          value={config.productShowcase.topSellingBannerBgImage || ''}
                          placeholder="/images/..."
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              productShowcase: {
                                ...prev.productShowcase,
                                topSellingBannerBgImage: e.target.value,
                              },
                            }))
                          }
                          className="flex-1 min-w-0 rounded border border-neutral-200 dark:border-neutral-700 bg-transparent px-2 py-1 text-[11px]"
                        />
                        {config.productShowcase.topSellingBannerBgImage && (
                          <button
                            type="button"
                            onClick={() =>
                              updateConfig((prev) => ({
                                ...prev,
                                productShowcase: {
                                  ...prev.productShowcase,
                                  topSellingBannerBgImage: '',
                                },
                              }))
                            }
                            className="rounded border border-neutral-200 dark:border-neutral-700 px-2 py-1 text-[10px] text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                          >
                            {locale === 'ar' ? 'حذف' : 'Clear'}
                          </button>
                        )}
                      </div>
                    </div>

                    {config.productShowcase.topSellingBannerBgImage && (
                      <div>
                        <div className="flex items-center justify-between text-[10px] text-neutral-500 mb-1">
                          <span>{locale === 'ar' ? 'تعتيم الخلفية' : 'Banner Image Overlay'}</span>
                          <span>{config.productShowcase.topSellingBannerOverlayOpacity ?? 55}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={90}
                          value={config.productShowcase.topSellingBannerOverlayOpacity ?? 55}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              productShowcase: {
                                ...prev.productShowcase,
                                topSellingBannerOverlayOpacity: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-full accent-[var(--theme-primary)]"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <p className="text-[10px] text-neutral-500 leading-relaxed rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/40 px-2.5 py-2">
                {locale === 'ar'
                  ? 'اختر تصميماً واحداً من التصاميم الأربعة لعرضه في صف المنتجات، ويمكنك تغيير شكل بطاقات المنتجات من الأسفل.'
                  : 'Select 1 of the 4 distinct product designs for this row. Switch designs or change the product card shape live below.'}
              </p>

              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      id: 'products_top_selling' as const,
                      title: locale === 'ar' ? '01. الأكثر مبيعاً' : '01. Top Selling Products',
                      sub:
                        locale === 'ar'
                          ? 'بنر علوي فخم + بطاقات منتجات منظمة'
                          : 'Luminous arched banner + luxury cards',
                    },
                    {
                      id: 'products_new_arrivals' as const,
                      title: locale === 'ar' ? '02. وصل حديثاً' : '02. New Arrivals',
                      sub:
                        locale === 'ar'
                          ? 'إطارات فاخرة ملوّنة + شارة جديد'
                          : 'Sculpted tinted frames + New badge',
                    },
                    {
                      id: 'products_deals_of_day' as const,
                      title: locale === 'ar' ? '03. عرض ثلاثي للمنتجات' : '03. Rolling 3D Products',
                      sub:
                        locale === 'ar'
                          ? 'عرض زجاجي ثلاثي الأبعاد بدون حدود مع حركة ناعمة'
                          : 'Borderless frosted glass 3D coverflow stage',
                    },
                    {
                      id: 'products_boutique_rail' as const,
                      title: locale === 'ar' ? '04. رِيل البوتيك' : '04. Boutique Editorial Rail',
                      sub:
                        locale === 'ar'
                          ? 'عمود تحريري مجلة + بطاقات مسطحة أنيقة'
                          : 'Split magazine editorial column + clean cards',
                    },
                  ] as const
                ).map((tpl) => {
                  const isSelected = config.productShowcase.selectedTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      disabled={!canEditStructure}
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          productShowcase: {
                            ...prev.productShowcase,
                            selectedTemplate: tpl.id,
                          },
                        }))
                      }
                      className={`w-full rounded-lg border p-2.5 text-start transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 ring-1 ring-[var(--theme-primary)]/30 shadow-xs'
                          : 'border-neutral-200 dark:border-neutral-800 hover:border-[var(--theme-primary)]/50 hover:bg-neutral-50 dark:hover:bg-neutral-900/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className={`font-semibold text-[11px] ${isSelected ? 'text-[var(--theme-primary)]' : ''}`}>
                          {tpl.title}
                        </p>
                        {isSelected && (
                          <span className="rounded-full bg-[var(--theme-primary)] px-2 py-0.5 text-[9px] font-semibold text-white shrink-0">
                            {locale === 'ar' ? 'نشط' : 'Active'}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-neutral-500 mt-0.5">{tpl.sub}</p>
                    </button>
                  );
                })}
              </div>

              {/* Product Card Shape Selector — applies across all 4 designs (isolated per store) */}
              <div>
                <label className="block text-[11px] font-medium text-neutral-600 dark:text-neutral-300 mb-1.5">
                  {locale === 'ar' ? 'شكل بطاقة المنتج (Card Shape)' : 'Product Card Shape'}
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      {
                        id: 'rounded' as const,
                        label: locale === 'ar' ? 'ناعم' : 'Rounded',
                        previewClass: 'rounded-[7px]',
                      },
                      {
                        id: 'sharp' as const,
                        label: locale === 'ar' ? 'حاد' : 'Sharp',
                        previewClass: 'rounded-none',
                      },
                      {
                        id: 'arch' as const,
                        label: locale === 'ar' ? 'قوس' : 'Arch',
                        previewClass: 'rounded-t-full rounded-b-[4px]',
                      },
                      {
                        id: 'pill' as const,
                        label: locale === 'ar' ? 'كبسولة' : 'Capsule',
                        previewClass: 'rounded-[13px]',
                      },
                      {
                        id: 'angled' as const,
                        label: locale === 'ar' ? 'ورقة' : 'Sculpted',
                        previewClass: 'rounded-tl-[12px] rounded-br-[12px] rounded-tr-[2px] rounded-bl-[2px]',
                      },
                    ] as const
                  ).map((shape) => {
                    const active = (config.productShowcase.cardShape || 'rounded') === shape.id;
                    return (
                      <button
                        key={shape.id}
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            productShowcase: {
                              ...prev.productShowcase,
                              cardShape: shape.id,
                            },
                          }))
                        }
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border px-1 py-2 text-[10px] font-medium transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)] shadow-xs'
                            : 'border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:border-[var(--theme-primary)]/50'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`block h-6 w-5 border-2 ${shape.previewClass} ${
                            active
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/20'
                              : 'border-neutral-400/70 bg-neutral-200/50 dark:bg-neutral-800'
                          }`}
                        />
                        <span className="truncate max-w-full leading-none">{shape.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">
                  Product pool (dashboard catalog)
                </label>
                <select
                  value={config.productShowcase.productPool || 'auto'}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      productShowcase: {
                        ...prev.productShowcase,
                        productPool: e.target.value as typeof prev.productShowcase.productPool,
                      },
                    }))
                  }
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-2 text-[11px]"
                >
                  <option value="auto">Auto (follow design)</option>
                  <option value="all">All products</option>
                  <option value="top_selling">Top selling / featured</option>
                  <option value="best_selling">Best selling</option>
                  <option value="new_arrivals">New arrivals</option>
                  <option value="upcoming">Upcoming / latest</option>
                  <option value="deals">Deals / on sale</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">
                  Display system
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { id: 'carousel' as const, label: 'Carousel' },
                    { id: 'grid' as const, label: 'Grid' },
                  ]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          productShowcase: { ...prev.productShowcase, displayMode: opt.id },
                        }))
                      }
                      className={`rounded-md border py-1.5 text-[11px] font-medium cursor-pointer ${
                        (config.productShowcase.displayMode || 'carousel') === opt.id
                          ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">
                  {locale === 'ar' ? 'أقصى منتجات في كل صف' : 'Max products per stacked row'}
                </label>
                <select
                  value={String(config.productShowcase.maxProducts || 50)}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      productShowcase: {
                        ...prev.productShowcase,
                        maxProducts: Number(e.target.value) || 50,
                      },
                    }))
                  }
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-2 text-[11px]"
                >
                  {[4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 50, 60, 80, 100].map((n) => (
                    <option key={n} value={n}>
                      {n} products
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">
                  {locale === 'ar' ? 'منتجات في الصف (سطح المكتب)' : 'Products per row (desktop)'}
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {([2, 3, 4, 5, 6] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          productShowcase: { ...prev.productShowcase, productsPerRowDesktop: cols },
                        }))
                      }
                      className={`rounded-md border py-1.5 font-theme-mono text-[11px] font-medium cursor-pointer ${
                        config.productShowcase.productsPerRowDesktop === cols
                          ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                      }`}
                    >
                      {cols}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">
                  {locale === 'ar' ? 'منتجات في الصف (الجوال)' : 'Products per row (mobile)'}
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {([1, 2, 3, 4] as const).map((cols) => (
                    <button
                      key={`prod_mob_${cols}`}
                      type="button"
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          productShowcase: {
                            ...prev.productShowcase,
                            productsPerRowMobile: cols,
                          },
                        }))
                      }
                      className={`rounded-md border py-1.5 font-theme-mono text-[11px] font-medium cursor-pointer ${
                        Number(config.productShowcase.productsPerRowMobile) === cols
                          ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                      }`}
                    >
                      {cols}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">
                  {locale === 'ar' ? 'الحد الأقصى للمنتجات (رقم مخصص)' : 'Max products (custom number)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={Number(config.productShowcase.maxProducts) || 50}
                  onChange={(e) => {
                    const n = Math.min(200, Math.max(1, Number(e.target.value) || 1));
                    updateConfig((prev) => ({
                      ...prev,
                      productShowcase: { ...prev.productShowcase, maxProducts: n },
                    }));
                  }}
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-2 text-[11px] tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">
                  {locale === 'ar' ? 'نطاق التصنيفات / العلامة' : 'Categories / brand scope'}
                </label>
                <select
                  value={config.productShowcase.categoryMode || 'all'}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      productShowcase: {
                        ...prev.productShowcase,
                        categoryMode: e.target.value as typeof prev.productShowcase.categoryMode,
                      },
                    }))
                  }
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-2 text-[11px] mb-2"
                >
                  <option value="all">
                    {locale === 'ar' ? 'كل التصنيفات معاً' : 'All categories together'}
                  </option>
                  <option value="one">
                    {locale === 'ar' ? 'تصنيف واحد (٣ مستويات)' : 'Just one category (3 levels)'}
                  </option>
                  <option value="brand">
                    {locale === 'ar' ? 'علامة واحدةحدة (+ تصنيفاتها)' : 'One brand (+ its categories)'}
                  </option>
                </select>

                {(config.productShowcase.categoryMode || 'all') === 'one' && (
                  <div className="space-y-2">
                    <select
                      value={config.productShowcase.categorySlug || ''}
                      onChange={(e) =>
                        updateConfig((prev) => ({
                          ...prev,
                          productShowcase: {
                            ...prev.productShowcase,
                            categorySlug: e.target.value,
                          },
                        }))
                      }
                      className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-2 text-[11px]"
                    >
                      <option value="">
                        {locale === 'ar' ? 'اختر التصنيف…' : 'Select category…'}
                      </option>
                      {(() => {
                        const feat = config.featuredCategories?.items || [];
                        const byId = new Map(feat.map((i) => [String(i.id), i]));
                        const depthOf = (item: (typeof feat)[number]) => {
                          let d = 0;
                          let pid = item.parentId;
                          let guard = 0;
                          while (pid && guard < 8) {
                            d++;
                            pid = byId.get(String(pid))?.parentId ?? null;
                            guard++;
                          }
                          return d;
                        };
                        const opts =
                          feat.length > 0
                            ? [...feat]
                                .sort((a, b) => depthOf(a) - depthOf(b) || String(a.slug).localeCompare(String(b.slug)))
                                .map((c) => {
                                  const d = depthOf(c);
                                  const label = c.title?.[locale] || c.title?.en || c.slug;
                                  const prefix = d > 0 ? `${'— '.repeat(Math.min(d, 2))}` : '';
                                  return {
                                    slug: c.slug,
                                    label: `${prefix}${label}`,
                                  };
                                })
                            : Array.from(
                                new Map(
                                  (config.catalog || [])
                                    .filter((p) => p.categorySlug && p.categorySlug !== 'all')
                                    .map((p) => [
                                      p.categorySlug,
                                      p.categoryLabel?.[locale] ||
                                        p.categoryLabel?.en ||
                                        p.categoryLabel?.ar ||
                                        p.categorySlug,
                                    ]),
                                ).entries(),
                              ).map(([slug, label]) => ({ slug, label: String(label) }));
                        return opts.map((o) => (
                          <option key={o.slug} value={o.slug}>
                            {o.label}
                          </option>
                        ));
                      })()}
                    </select>
                    <ToggleRow
                      label={
                        locale === 'ar'
                          ? 'تضمين التصنيفات الفرعية والمتداخلة'
                          : 'Include subcategories & nested'
                      }
                      checked={config.productShowcase.includeSubcategories !== false}
                      onChange={(checked) =>
                        updateConfig((prev) => ({
                          ...prev,
                          productShowcase: {
                            ...prev.productShowcase,
                            includeSubcategories: checked,
                          },
                        }))
                      }
                    />
                  </div>
                )}

                {(config.productShowcase.categoryMode || 'all') === 'brand' && (
                  <select
                    value={config.productShowcase.brandFilter || ''}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        productShowcase: {
                          ...prev.productShowcase,
                          brandFilter: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-2 text-[11px]"
                  >
                    <option value="">Select brand…</option>
                    {Array.from(
                      new Set(
                        (config.catalog || [])
                          .map((p) => String(p.brand || '').trim())
                          .filter(Boolean),
                      ),
                    )
                      .sort((a, b) => a.localeCompare(b))
                      .map((brand) => (
                        <option key={brand} value={brand}>
                          {brand}
                        </option>
                      ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">Sort by</label>
                <select
                  value={config.productShowcase.sortBy || 'id'}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      productShowcase: {
                        ...prev.productShowcase,
                        sortBy: e.target.value as typeof prev.productShowcase.sortBy,
                      },
                    }))
                  }
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-2 text-[11px]"
                >
                  <option value="id">ID (ascending)</option>
                  <option value="id_desc">ID (descending)</option>
                  <option value="newest">Newest</option>
                  <option value="featured">Featured first</option>
                  <option value="price_asc">Price: low → high</option>
                  <option value="price_desc">Price: high → low</option>
                </select>
              </div>

              <ToggleRow
                label="Hover Second Image Swap"
                checked={config.productShowcase.hoverImageSwap}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    productShowcase: { ...prev.productShowcase, hoverImageSwap: checked },
                  }))
                }
              />
              <ToggleRow
                label="Show Color Swatches & Ratings"
                checked={config.productShowcase.showVariants}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    productShowcase: {
                      ...prev.productShowcase,
                      showVariants: checked,
                      showRatings: checked,
                    },
                  }))
                }
              />
              <ToggleRow
                label="WhatsApp Product Inquiry Button"
                description="Auto-fills product name, price & SKU (PDF p. 150)."
                checked={config.productShowcase.showWhatsAppButton}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    productShowcase: { ...prev.productShowcase, showWhatsAppButton: checked },
                  }))
                }
              />
              <ToggleRow
                label='"Notify Me" on Out-of-Stock Pieces'
                description="Turns sold-out cards into restock waitlist capture (PDF §1.6)."
                checked={config.productShowcase.showNotifyMeOutOfStock}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    productShowcase: {
                      ...prev.productShowcase,
                      showNotifyMeOutOfStock: checked,
                    },
                  }))
                }
              />
            </section>
            </CollapsiblePanel>

            {/* 2.5 Promotional Offer Banners (Top 3 Luxury Designs) */}
            <CollapsiblePanel
              id="offers"
              title={locale === 'ar' ? 'بنرات العروض والحملات' : 'Offer Banners & Campaigns'}
              subtitle={locale === 'ar' ? '٣ تصاميم فاخرة' : 'Top 3 luxury designs'}
              open={openContentPanel === 'offers'}
              onToggle={toggleContentPanel}
            >
            <section id="selia-focus-offers" className="space-y-3 scroll-mt-3">
              <ToggleRow
                label="Show Promotional Offer Banners"
                checked={config.offerBanners.enabled}
                disabled={!canEditStructure}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    offerBanners: { ...prev.offerBanners, enabled: checked },
                  }))
                }
              />

              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      id: 'offers_diagonal_panels',
                      title: '01. Diagonal Slanted Panels',
                      sub: '5 diagonal editorial photos + center hook box',
                    },
                    {
                      id: 'offers_capsule_arches',
                      title: '02. 5-Arch Capsule Lookbook',
                      sub: 'Centered headline + 5 tall rounded arch cards',
                    },
                    {
                      id: 'offers_countdown_cinema',
                      title: '03. Cinema Flash Offer',
                      sub: 'Full-width global banner + live countdown',
                    },
                  ] as const
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={!canEditStructure}
                    onClick={() => {
                      updateConfig((prev) => ({
                        ...prev,
                        offerBanners: { ...prev.offerBanners, selectedTemplate: tpl.id },
                      }));
                      onNotify?.('success', 'Offer Banner Switched', `Active: ${tpl.title}`, 1600);
                    }}
                    className={`rounded-md border p-2.5 text-start transition-colors cursor-pointer ${
                      config.offerBanners.selectedTemplate === tpl.id
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/8'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <p className="font-semibold text-[11px]">{tpl.title}</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5">{tpl.sub}</p>
                  </button>
                ))}
              </div>

              <ToggleRow
                label="Show Campaign Countdown Timer"
                checked={config.offerBanners.showCountdown}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    offerBanners: { ...prev.offerBanners, showCountdown: checked },
                  }))
                }
              />

              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-neutral-500">
                  Replace Offer Banner Imagery (Merchant Uploads)
                </p>
                {config.offerBanners.items.map((offer) => (
                  <div
                    key={offer.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={offer.image}
                        alt={offer.title.en}
                        referrerPolicy="no-referrer"
                        className="h-8 w-10 rounded object-cover shrink-0"
                      />
                      <span className="text-[11px] font-medium truncate">{offer.title[locale]}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <label className="inline-flex items-center gap-1 rounded border border-neutral-200 dark:border-neutral-700 px-2 py-1 text-[10px] font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer">
                        <Upload className="h-3 w-3" aria-hidden="true" />
                        <span>Desktop</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleImageFileRead(e.target.files?.[0], (url) =>
                              updateConfig((prev) => ({
                                ...prev,
                                offerBanners: {
                                  ...prev.offerBanners,
                                  items: prev.offerBanners.items.map((item) =>
                                    item.id === offer.id ? { ...item, image: url } : item
                                  ),
                                },
                              }))
                            )
                          }
                        />
                      </label>
                      <label className="inline-flex items-center gap-1 rounded border border-[var(--theme-primary)]/40 px-2 py-1 text-[10px] font-medium text-[var(--theme-primary)] hover:bg-[var(--theme-primary)]/10 cursor-pointer">
                        <Upload className="h-3 w-3" aria-hidden="true" />
                        <span>Mobile</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleImageFileRead(e.target.files?.[0], (url) =>
                              updateConfig((prev) => ({
                                ...prev,
                                offerBanners: {
                                  ...prev.offerBanners,
                                  items: prev.offerBanners.items.map((item) =>
                                    item.id === offer.id ? { ...item, mobileImage: url } : item
                                  ),
                                },
                              }))
                            )
                          }
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            </CollapsiblePanel>

            {/* 3. Shoppable Product Videos (Top 3 Luxury Designs) */}
            <CollapsiblePanel
              id="videos"
              title={locale === 'ar' ? 'فيديوهات ومنتجات قابلة للشراء' : 'Shoppable Videos / Reels'}
              subtitle={locale === 'ar' ? '٣ تصاميم · فيديو وصورة' : '3 designs · video & media'}
              open={openContentPanel === 'videos'}
              onToggle={toggleContentPanel}
            >
            <section id="selia-focus-videos" className="space-y-3 scroll-mt-3">
              <h3 className="text-xs font-semibold border-b border-neutral-200 dark:border-neutral-800 pb-2">
                Product Videos &amp; Reels (Top 3 Luxury Designs)
              </h3>
              <ToggleRow
                label="Show Product Videos Section"
                checked={config.productVideos.enabled}
                disabled={!canEditStructure}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    productVideos: { ...prev.productVideos, enabled: checked },
                  }))
                }
              />

              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      id: 'videos_reels_stage',
                      title: '01. Reels Center Stage',
                      sub: 'Elevated vertical reel + side previews + actions',
                    },
                    {
                      id: 'videos_split_shop',
                      title: '02. Split Video & Shop Details',
                      sub: 'Cinema player + live swatches, sizes & cart',
                    },
                    {
                      id: 'videos_story_banner',
                      title: '03. Story Carousel & Banner',
                      sub: 'Circular video stories + cinema hero strip',
                    },
                  ] as const
                ).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={!canEditStructure}
                    onClick={() =>
                      updateConfig((prev) => ({
                        ...prev,
                        productVideos: { ...prev.productVideos, selectedTemplate: tpl.id },
                      }))
                    }
                    className={`rounded-md border p-2.5 text-start transition-colors cursor-pointer ${
                      config.productVideos.selectedTemplate === tpl.id
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/8'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <p className="font-semibold text-[11px]">{tpl.title}</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5">{tpl.sub}</p>
                  </button>
                ))}
              </div>

              {/* Single Product Details Page (3 Luxury Designs) */}
              <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                <p className="text-[11px] font-semibold">
                  Single Product Page Layout (3 Signature Designs)
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      {
                        id: 'pdp_360_media_studio',
                        title: '01. 360° Curved Media Studio',
                        sub: 'Photos/Video/3D/360° rail + curved preview strip + highlights card',
                      },
                      {
                        id: 'pdp_stacked_cards_gallery',
                        title: '02. Stacked Cards Gallery',
                        sub: '5-card fanned 3D deck + counter pill + bottom 4-mode media dock',
                      },
                      {
                        id: 'pdp_hologram_podium',
                        title: '03. 3D Podium Showcase',
                        sub: 'Luminous 3D light-ring podium + angled glass wings + 5 pill tabs',
                      },
                    ] as const
                  ).map((pdp) => (
                    <button
                      key={pdp.id}
                      type="button"
                      disabled={!canEditStructure}
                      onClick={() => {
                        updateConfig((prev) => ({
                          ...prev,
                          productShowcase: {
                            ...prev.productShowcase,
                            productDetailTemplate: pdp.id,
                          },
                        }));
                        onNotify?.('success', 'Product Page Layout', `Active layout set to ${pdp.title}.`);
                      }}
                      className={`rounded-md border p-2.5 text-start transition-colors cursor-pointer ${
                        config.productShowcase.productDetailTemplate === pdp.id
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/8'
                          : 'border-neutral-200 dark:border-neutral-800'
                      }`}
                    >
                      <p className="font-semibold text-[11px]">{pdp.title}</p>
                      <p className="text-[10px] text-neutral-500 mt-0.5">{pdp.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-neutral-500 mb-1.5">
                  Reel Aspect Ratio (PDF p. 38)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['portrait', 'square', 'landscape'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() =>
                        updateConfig((prev) => ({
                          ...prev,
                          productVideos: { ...prev.productVideos, aspectRatio: ratio },
                        }))
                      }
                      className={`rounded-md border py-1.5 capitalize font-medium cursor-pointer ${
                        config.productVideos.aspectRatio === ratio
                          ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-500'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              <ToggleRow
                label="Display Linked Product Overlay Inside Video"
                description="Off displays the product card cleanly beneath the reel (PDF p. 37)."
                checked={config.productVideos.displayProductOverlay}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    productVideos: { ...prev.productVideos, displayProductOverlay: checked },
                  }))
                }
              />
            </section>
            </CollapsiblePanel>

            {/* Brands & Clients — 4+4 layouts · shapes · count · mobile carousel */}
            <CollapsiblePanel
              id="brands-clients"
              title={locale === 'ar' ? 'العلامات والعملاء' : 'Brands & Clients'}
              subtitle={
                locale === 'ar'
                  ? '٤ تصاميم · شكل · عدد · كاروسيل جوال'
                  : '4+4 designs · shape · count · mobile carousel'
              }
              open={openContentPanel === 'brands-clients'}
              onToggle={toggleContentPanel}
            >
            <section id="selia-focus-brands-clients" className="space-y-3 scroll-mt-3">
              <ToggleRow
                label={locale === 'ar' ? 'إظهار قسم العلامات والعملاء' : 'Show Brands & Clients section'}
                checked={config.brandsClients?.enabled !== false}
                disabled={!canEditStructure}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    brandsClients: {
                      ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                      enabled: checked,
                    },
                  }))
                }
              />
              <ToggleRow
                label={locale === 'ar' ? 'كاروسيل على الجوال' : 'Mobile carousel'}
                checked={config.brandsClients?.mobileCarousel !== false}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    brandsClients: {
                      ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                      mobileCarousel: checked,
                    },
                  }))
                }
              />

              <div className="space-y-1.5">
                <p className="text-[10px] font-medium text-neutral-500">
                  {locale === 'ar' ? 'تصميم العلامات (٤)' : 'Brands layout (4)'}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'brands_marquee' as const, en: '01 Marquee', ar: '٠١ شريط متحرك' },
                      { id: 'brands_grid' as const, en: '02 Grid', ar: '٠٢ شبكة' },
                      { id: 'brands_spotlight' as const, en: '03 Spotlight', ar: '٠٣ بطاقات' },
                      { id: 'brands_pills' as const, en: '04 Pills', ar: '٠٤ دوائر' },
                    ] as const
                  ).map((opt) => {
                    const active = (config.brandsClients?.brandsTemplate || 'brands_marquee') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!canEditStructure}
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            brandsClients: {
                              ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                              brandsTemplate: opt.id,
                            },
                          }))
                        }
                        className={`rounded-md border py-2 text-[11px] font-semibold cursor-pointer ${
                          active
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                            : 'border-neutral-200 dark:border-neutral-800'
                        }`}
                      >
                        {locale === 'ar' ? opt.ar : opt.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[10px] font-medium text-neutral-500">
                  {locale === 'ar' ? 'تصميم العملاء (٤)' : 'Clients layout (4)'}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'clients_cards' as const, en: '01 Cards', ar: '٠١ بطاقات' },
                      { id: 'clients_carousel' as const, en: '02 Carousel', ar: '٠٢ كاروسيل' },
                      { id: 'clients_quotes' as const, en: '03 Quotes', ar: '٠٣ اقتباسات' },
                      { id: 'clients_avatars' as const, en: '04 Avatars', ar: '٠٤ صور' },
                    ] as const
                  ).map((opt) => {
                    const active = (config.brandsClients?.clientsTemplate || 'clients_cards') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!canEditStructure}
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            brandsClients: {
                              ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                              clientsTemplate: opt.id,
                            },
                          }))
                        }
                        className={`rounded-md border py-2 text-[11px] font-semibold cursor-pointer ${
                          active
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                            : 'border-neutral-200 dark:border-neutral-800'
                        }`}
                      >
                        {locale === 'ar' ? opt.ar : opt.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <p className="text-[10px] text-neutral-500">
                    {locale === 'ar' ? 'شكل شعار العلامة' : 'Brand logo shape'}
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {(['circle', 'rounded', 'soft', 'square'] as const).map((sh) => (
                      <button
                        key={`bsh_${sh}`}
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            brandsClients: {
                              ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                              brandShape: sh,
                            },
                          }))
                        }
                        className={`rounded-md border py-1.5 text-[10px] font-semibold capitalize cursor-pointer ${
                          (config.brandsClients?.brandShape || 'circle') === sh
                            ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                            : 'border-neutral-200 dark:border-neutral-800'
                        }`}
                      >
                        {sh}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] text-neutral-500">
                    {locale === 'ar' ? 'شكل صورة العميل' : 'Client photo shape'}
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {(['circle', 'rounded', 'soft', 'square'] as const).map((sh) => (
                      <button
                        key={`csh_${sh}`}
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            brandsClients: {
                              ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                              clientShape: sh,
                            },
                          }))
                        }
                        className={`rounded-md border py-1.5 text-[10px] font-semibold capitalize cursor-pointer ${
                          (config.brandsClients?.clientShape || 'rounded') === sh
                            ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                            : 'border-neutral-200 dark:border-neutral-800'
                        }`}
                      >
                        {sh}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-neutral-500 mb-1">
                    {locale === 'ar' ? 'عدد العلامات' : 'Brands to show'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={Number(config.brandsClients?.maxBrands) || 8}
                    onChange={(e) => {
                      const n = Math.min(24, Math.max(1, Number(e.target.value) || 1));
                      updateConfig((prev) => ({
                        ...prev,
                        brandsClients: {
                          ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                          maxBrands: n,
                        },
                      }));
                    }}
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1.5 text-[11px] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-neutral-500 mb-1">
                    {locale === 'ar' ? 'عدد العملاء' : 'Clients to show'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={Number(config.brandsClients?.maxClients) || 4}
                    onChange={(e) => {
                      const n = Math.min(24, Math.max(1, Number(e.target.value) || 1));
                      updateConfig((prev) => ({
                        ...prev,
                        brandsClients: {
                          ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                          maxClients: n,
                        },
                      }));
                    }}
                    className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1.5 text-[11px] tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-[11px] font-semibold">
                    {locale === 'ar' ? 'شعارات العلامات + صور' : 'Brand logos + images'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!canEditStructure}
                      onClick={() => {
                        void import('../../../../components/store/StoreBrandsView').then(
                          ({ getStoreBrands }) => {
                            const sid = String(config.identity?.tenantId || '');
                            const rows = getStoreBrands(sid).filter(
                              (b) => b.status !== 'inactive' && b.showInChannels !== false,
                            );
                            if (rows.length === 0) {
                              onNotify?.(
                                'info',
                                locale === 'ar' ? 'العلامات' : 'Brands',
                                locale === 'ar'
                                  ? 'لا توجد علامات في صفحة العلامات'
                                  : 'No brands on Brands page yet',
                              );
                              return;
                            }
                            updateConfig((prev) => ({
                              ...prev,
                              brandsClients: {
                                ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                                brands: rows.map((b) => ({
                                  id: b.id,
                                  title: {
                                    en: b.nameEn || b.name,
                                    ar: b.nameAr || b.name,
                                  },
                                  subtitle: { en: '', ar: '' },
                                  image: b.logo || '',
                                  enabled: true,
                                })),
                              },
                            }));
                            onNotify?.(
                              'success',
                              locale === 'ar' ? 'العلامات' : 'Brands',
                              locale === 'ar' ? 'تم استيراد العلامات' : 'Brands imported',
                            );
                          },
                        );
                      }}
                      className="text-[10px] font-semibold text-neutral-500 cursor-pointer"
                    >
                      {locale === 'ar' ? 'استيراد من العلامات' : 'Import from Brands'}
                    </button>
                    <button
                      type="button"
                      disabled={!canEditStructure}
                      onClick={() =>
                        updateConfig((prev) => {
                          const base = prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients;
                          const id = `brand_${Date.now()}`;
                          return {
                            ...prev,
                            brandsClients: {
                              ...base,
                              brands: [
                                ...(base.brands || []),
                                {
                                  id,
                                  title: { en: 'New brand', ar: 'علامة جديدة' },
                                  subtitle: { en: '', ar: '' },
                                  image: '',
                                  enabled: true,
                                },
                              ],
                            },
                          };
                        })
                      }
                      className="text-[10px] font-semibold text-[var(--theme-primary)] cursor-pointer"
                    >
                      + {locale === 'ar' ? 'إضافة' : 'Add'}
                    </button>
                  </div>
                </div>
                {(config.brandsClients?.brands || []).map((b) => (
                  <div
                    key={b.id}
                    className="rounded border border-neutral-200 dark:border-neutral-800 p-2 space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      {b.image ? (
                        <img src={b.image} alt="" className="h-8 w-8 rounded object-cover shrink-0" />
                      ) : (
                        <span className="h-8 w-8 rounded bg-neutral-100 dark:bg-neutral-800 shrink-0" />
                      )}
                      <input
                        value={b.title?.[locale] || b.title?.en || ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          updateConfig((prev) => ({
                            ...prev,
                            brandsClients: {
                              ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                              brands: (prev.brandsClients?.brands || []).map((item) =>
                                item.id === b.id
                                  ? {
                                      ...item,
                                      title: {
                                        en: locale === 'en' ? v : item.title?.en || v,
                                        ar: locale === 'ar' ? v : item.title?.ar || v,
                                      },
                                    }
                                  : item,
                              ),
                            },
                          }));
                        }}
                        className="flex-1 min-w-0 rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
                        placeholder={locale === 'ar' ? 'اسم العلامة' : 'Brand name'}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            brandsClients: {
                              ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                              brands: (prev.brandsClients?.brands || []).filter((x) => x.id !== b.id),
                            },
                          }))
                        }
                        className="text-[10px] text-rose-500 cursor-pointer shrink-0"
                      >
                        {locale === 'ar' ? 'حذف' : 'Del'}
                      </button>
                    </div>
                    <label className="inline-flex items-center gap-1 text-[10px] cursor-pointer">
                      <Upload className="h-3 w-3" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'رفع صورة' : 'Upload image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageFileRead(e.target.files?.[0], (url) =>
                            updateConfig((prev) => ({
                              ...prev,
                              brandsClients: {
                                ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                                brands: (prev.brandsClients?.brands || []).map((item) =>
                                  item.id === b.id ? { ...item, image: url } : item,
                                ),
                              },
                            }))
                          )
                        }
                      />
                    </label>
                  </div>
                ))}
              </div>

              <div className="space-y-2 rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold">
                    {locale === 'ar' ? 'العملاء + صور' : 'Clients + photos'}
                  </p>
                  <button
                    type="button"
                    disabled={!canEditStructure}
                    onClick={() =>
                      updateConfig((prev) => {
                        const base = prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients;
                        const id = `client_${Date.now()}`;
                        return {
                          ...prev,
                          brandsClients: {
                            ...base,
                            clients: [
                              ...(base.clients || []),
                              {
                                id,
                                name: { en: 'Client', ar: 'عميل' },
                                city: { en: '', ar: '' },
                                quote: { en: '', ar: '' },
                                image: '',
                                productTitle: { en: '', ar: '' },
                                enabled: true,
                              },
                            ],
                          },
                        };
                      })
                    }
                    className="text-[10px] font-semibold text-[var(--theme-primary)] cursor-pointer"
                  >
                    + {locale === 'ar' ? 'إضافة' : 'Add'}
                  </button>
                </div>
                {(config.brandsClients?.clients || []).map((c) => (
                  <div
                    key={c.id}
                    className="rounded border border-neutral-200 dark:border-neutral-800 p-2 space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      {c.image ? (
                        <img src={c.image} alt="" className="h-8 w-8 rounded object-cover shrink-0" />
                      ) : (
                        <span className="h-8 w-8 rounded bg-neutral-100 dark:bg-neutral-800 shrink-0" />
                      )}
                      <input
                        value={c.name?.[locale] || c.name?.en || ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          updateConfig((prev) => ({
                            ...prev,
                            brandsClients: {
                              ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                              clients: (prev.brandsClients?.clients || []).map((item) =>
                                item.id === c.id
                                  ? {
                                      ...item,
                                      name: {
                                        en: locale === 'en' ? v : item.name?.en || v,
                                        ar: locale === 'ar' ? v : item.name?.ar || v,
                                      },
                                    }
                                  : item,
                              ),
                            },
                          }));
                        }}
                        className="flex-1 min-w-0 rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
                        placeholder={locale === 'ar' ? 'اسم العميل' : 'Client name'}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig((prev) => ({
                            ...prev,
                            brandsClients: {
                              ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                              clients: (prev.brandsClients?.clients || []).filter((x) => x.id !== c.id),
                            },
                          }))
                        }
                        className="text-[10px] text-rose-500 cursor-pointer shrink-0"
                      >
                        {locale === 'ar' ? 'حذف' : 'Del'}
                      </button>
                    </div>
                    <textarea
                      value={c.quote?.[locale] || c.quote?.en || ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        updateConfig((prev) => ({
                          ...prev,
                          brandsClients: {
                            ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                            clients: (prev.brandsClients?.clients || []).map((item) =>
                              item.id === c.id
                                ? {
                                    ...item,
                                    quote: {
                                      en: locale === 'en' ? v : item.quote?.en || v,
                                      ar: locale === 'ar' ? v : item.quote?.ar || v,
                                    },
                                  }
                                : item,
                            ),
                          },
                        }));
                      }}
                      rows={2}
                      className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
                      placeholder={locale === 'ar' ? 'اقتباس العميل' : 'Client quote'}
                    />
                    <label className="inline-flex items-center gap-1 text-[10px] cursor-pointer">
                      <Upload className="h-3 w-3" aria-hidden="true" />
                      <span>{locale === 'ar' ? 'رفع صورة' : 'Upload photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleImageFileRead(e.target.files?.[0], (url) =>
                            updateConfig((prev) => ({
                              ...prev,
                              brandsClients: {
                                ...(prev.brandsClients || DEFAULT_THEME_CONFIG.brandsClients),
                                clients: (prev.brandsClients?.clients || []).map((item) =>
                                  item.id === c.id ? { ...item, image: url } : item,
                                ),
                              },
                            }))
                          )
                        }
                      />
                    </label>
                  </div>
                ))}
              </div>
            </section>
            </CollapsiblePanel>

            {/* 5. Dynamic FAQ Section Editor (2 Global-Theme Designs) */}
            <div id="selia-focus-faq" className="scroll-mt-3">
              <CollapsiblePanel
                id="faq"
                title={locale === 'ar' ? 'الأسئلة الشائعة' : 'FAQ Section'}
                subtitle={locale === 'ar' ? 'تصميمان · أسئلة وأجوبة' : '2 designs · Q&A content'}
                open={openContentPanel === 'faq'}
                onToggle={toggleContentPanel}
              >
              <DynamicFaqEditor
                config={config}
                editLang={editLang}
                updateConfig={updateConfig}
                onReadImageFile={handleImageFileRead}
                onNotify={onNotify}
              />
              </CollapsiblePanel>
            </div>

            {/* 6. Dynamic Blog & Editorial Articles Editor (2 Global-Theme Designs) */}
            <div id="selia-focus-blog" className="scroll-mt-3">
              <CollapsiblePanel
                id="blog"
                title={locale === 'ar' ? 'المدونة والمقالات' : 'Blog & Editorial'}
                subtitle={locale === 'ar' ? 'تصميمان · مقالات وصور' : '2 designs · articles & images'}
                open={openContentPanel === 'blog'}
                onToggle={toggleContentPanel}
              >
              <DynamicBlogEditor
                config={config}
                editLang={editLang}
                updateConfig={updateConfig}
                onReadImageFile={handleImageFileRead}
                onNotify={onNotify}
              />
              </CollapsiblePanel>
            </div>
          </>
        )}

        {/* =================================================================
         * TAB 5: ROLES, TENANT ISOLATION & SAAS DB JSON SYNC
         * =============================================================== */}
        {activeTab === 'roles' && (
          <>
            <CollapsiblePanel
              id="saas-tenant"
              title={locale === 'ar' ? 'عزل المستأجر والأدوار' : 'Multi-Tenant Isolation & Roles'}
              subtitle={locale === 'ar' ? 'معرّف المتجر · قفل الألوان' : 'Tenant ID · brand lock · sync'}
              open={openContentPanel === 'saas-tenant'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-3">
              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">
                  Isolated Tenant ID (Hostinger / SaaS DB Key)
                </label>
                <input
                  type="text"
                  value={config.identity.tenantId}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      identity: { ...prev.identity, tenantId: e.target.value },
                    }))
                  }
                  className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent px-2.5 py-1.5 font-theme-mono text-[11px]"
                />
              </div>

              <ToggleRow
                label="Lock Brand Colors for Merchants (Super Admin)"
                description="Enforces SaaS platform brand guardrails while allowing merchants to edit content & images."
                checked={config.rolePolicy.platformLockBrandColors}
                disabled={role !== 'super_admin'}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    rolePolicy: { ...prev.rolePolicy, platformLockBrandColors: checked },
                  }))
                }
              />

              <ToggleRow
                label="Auto-Sync Theme Capabilities by Role"
                checked={config.rolePolicy.autoSyncOnRoleChange}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    rolePolicy: { ...prev.rolePolicy, autoSyncOnRoleChange: checked },
                  }))
                }
              />
            </section>
            </CollapsiblePanel>


            {/* Live Hostinger Cloud MySQL & Payment/Shipping API Connector Status */}
            <CollapsiblePanel
              id="saas-connectors"
              title={locale === 'ar' ? 'اتصال قاعدة البيانات وواجهات البرمجة' : 'Hostinger MySQL & Live APIs'}
              subtitle={locale === 'ar' ? 'حالة الدفع والشحن' : 'Payments · shipping · API status'}
              open={openContentPanel === 'saas-connectors'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-2.5">
              <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Active Database</span>
                  <span className="font-theme-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    {commerceStatus?.database?.message || 'Local SQLite (Hostinger MySQL Ready)'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Payment Gateways</span>
                  <span className="font-theme-mono">
                    {commerceStatus?.payments?.moyasar || commerceStatus?.payments?.stripe
                      ? 'Live Connected'
                      : 'COD Active (Add API Keys)'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">Hostinger Laravel API</span>
                  <span className="font-theme-mono text-[10.5px] truncate max-w-[190px] text-emerald-600 dark:text-emerald-400">
                    {getLaravelApiBase() || 'Same-Origin /api/* (Static Ready)'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Deleted Sections History</span>
                  <span className="font-theme-mono">
                    {deletedSections.length} logged in DB
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Shipping Carriers</span>
                  <span className="font-theme-mono">
                    {commerceStatus?.shipping?.smsa || commerceStatus?.shipping?.aramex
                      ? 'SMSA / Aramex Live'
                      : 'KSA Rate Engine Ready'}
                  </span>
                </div>
              </div>
            </section>
            </CollapsiblePanel>


            <CollapsiblePanel
              id="saas-schema"
              title={locale === 'ar' ? 'مخطط الثيم القابل للنقل' : 'Portable Theme Schema'}
              subtitle={locale === 'ar' ? 'تصدير · استيراد · إعادة ضبط' : 'Export · import · reset'}
              open={openContentPanel === 'saas-schema'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-3">
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                Export or import this isolated JSON schema directly to your existing SaaS database
                or Hostinger cloud storage.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 py-2 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-900 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => jsonInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 py-2 font-medium hover:bg-neutral-50 dark:hover:bg-neutral-900 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const ok = onImportJson(String(reader.result ?? ''));
                      setImportError(ok ? null : 'Invalid theme JSON schema.');
                    };
                    reader.readAsText(file);
                  }}
                />
              </div>

              {importError && <p className="text-[11px] text-red-600">{importError}</p>}

              <button
                type="button"
                onClick={onResetTheme}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-red-200 dark:border-red-900/60 py-2 text-red-600 dark:text-red-400 font-medium hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset to Default Selia Theme</span>
              </button>
            </section>
            </CollapsiblePanel>


            {/* Custom Scoped CSS (PDF §13.1) */}
            <CollapsiblePanel
              id="saas-css"
              title={locale === 'ar' ? 'تنسيقات مخصصة للمتجر' : 'Custom Storefront CSS'}
              subtitle={locale === 'ar' ? 'تجاوزات آمنة لتخطيط الصفحة' : 'CLS-safe scoped overrides'}
              open={openContentPanel === 'saas-css'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-2">
              <textarea
                rows={4}
                disabled={!canEditCss}
                value={config.general.customCss}
                onChange={(e) =>
                  updateConfig((prev) => ({
                    ...prev,
                    general: { ...prev.general, customCss: e.target.value },
                  }))
                }
                placeholder="/* Scoped storefront overrides */"
                className="w-full rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent p-2.5 font-theme-mono text-[11px]"
              />
            </section>
            </CollapsiblePanel>

          </>
        )}

        {/* =================================================================
         * TAB 5: PERFORMANCE ANALYTICS & USER INTERACTION MANAGEMENT
         * =============================================================== */}
        {activeTab === 'analytics' && (
          <>
            {/* Live Hero Conversion & CTR Breakdown */}
            <CollapsiblePanel
              id="metrics-hero"
              title={locale === 'ar' ? 'تفاعل السلايدر المباشر' : 'Live Hero CTR & Engagement'}
              subtitle={locale === 'ar' ? 'مشاهدات · نقرات · معدل التحويل' : 'Views · clicks · conversion'}
              open={openContentPanel === 'metrics-hero'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-3">
              <div className="flex items-center justify-end border-b border-neutral-200 dark:border-neutral-800 pb-2">
                <button
                  type="button"
                  onClick={onResetAnalytics}
                  className="text-[11px] text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                >
                  Clear Session
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                  <p className="text-[10px] text-neutral-500">Hero Views</p>
                  <p className="font-theme-mono text-base font-semibold tabular-nums mt-0.5">
                    {formatNumerals(totalImpressions, config.general.useArabicNumerals)}
                  </p>
                </div>
                <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                  <p className="text-[10px] text-neutral-500">CTA Clicks</p>
                  <p className="font-theme-mono text-base font-semibold tabular-nums mt-0.5">
                    {formatNumerals(totalHeroClicks, config.general.useArabicNumerals)}
                  </p>
                </div>
                <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                  <p className="text-[10px] text-neutral-500">Avg CTR</p>
                  <p className="font-theme-mono text-base font-semibold text-[var(--theme-primary)] tabular-nums mt-0.5">
                    {formatNumerals(avgCtr, config.general.useArabicNumerals)}%
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-800">
                {slideEntries.map(({ slide, stat, totalClicks, ctr }) => (
                  <div key={slide.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium truncate">{slide.title[locale]}</p>
                      <p className="text-[10px] text-neutral-500 font-theme-mono tabular-nums">
                        {stat.impressions} views · {totalClicks} clicks
                      </p>
                    </div>
                    <span className="font-theme-mono text-xs font-semibold tabular-nums shrink-0">
                      {ctr}%
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="flex items-center justify-between rounded border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5">
                  <span className="text-neutral-500">Category Clicks</span>
                  <span className="font-theme-mono font-semibold tabular-nums">
                    {formatNumerals(analytics.categoryClicks, config.general.useArabicNumerals)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5">
                  <span className="text-neutral-500">Quick Views</span>
                  <span className="font-theme-mono font-semibold tabular-nums">
                    {formatNumerals(analytics.productQuickViews, config.general.useArabicNumerals)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5">
                  <span className="text-neutral-500">Add to Bag</span>
                  <span className="font-theme-mono font-semibold text-[var(--theme-primary)] tabular-nums">
                    {formatNumerals(analytics.addToCarts, config.general.useArabicNumerals)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5">
                  <span className="text-neutral-500">Video Plays</span>
                  <span className="font-theme-mono font-semibold tabular-nums">
                    {formatNumerals(analytics.videoPlays, config.general.useArabicNumerals)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5">
                  <span className="text-neutral-500">Wishlist / Alerts</span>
                  <span className="font-theme-mono font-semibold tabular-nums">
                    {formatNumerals(analytics.wishlistSaves, config.general.useArabicNumerals)} /{' '}
                    {formatNumerals(analytics.notifyRequests, config.general.useArabicNumerals)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5">
                  <span className="text-neutral-500">Search / Bag</span>
                  <span className="font-theme-mono font-semibold tabular-nums">
                    {formatNumerals(analytics.searchOpens, config.general.useArabicNumerals)} /{' '}
                    {formatNumerals(analytics.cartOpens, config.general.useArabicNumerals)}
                  </span>
                </div>
              </div>
            </section>
            </CollapsiblePanel>


            {/* Real Browser Web Vitals */}
            <CollapsiblePanel
              id="metrics-vitals"
              title={locale === 'ar' ? 'مؤشرات أداء المتصفح' : 'Real Browser Web Vitals'}
              subtitle={locale === 'ar' ? 'سرعة التحميل والتفاعل' : 'LCP · INP · CLS live'}
              open={openContentPanel === 'metrics-vitals'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold">Measured Performance (Browser API)</h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                  <p className="text-[10px] text-neutral-500">First Contentful Paint</p>
                  <p className="font-theme-mono text-sm font-semibold tabular-nums mt-0.5">
                    {webVitals.fcpMs !== null ? `${webVitals.fcpMs} ms` : 'Measuring…'}
                  </p>
                </div>
                <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                  <p className="text-[10px] text-neutral-500">Cumulative Layout Shift</p>
                  <p className="font-theme-mono text-sm font-semibold tabular-nums mt-0.5">
                    {webVitals.clsScore.toFixed(3)}
                  </p>
                </div>
                <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                  <p className="text-[10px] text-neutral-500">DOM Interactive</p>
                  <p className="font-theme-mono text-sm font-semibold tabular-nums mt-0.5">
                    {webVitals.domReadyMs !== null ? `${webVitals.domReadyMs} ms` : 'Measuring…'}
                  </p>
                </div>
                <div className="rounded-md border border-neutral-200 dark:border-neutral-800 p-2.5">
                  <p className="text-[10px] text-neutral-500">Initial Document</p>
                  <p className="font-theme-mono text-sm font-semibold tabular-nums mt-0.5">
                    {webVitals.transferKb !== null ? `${webVitals.transferKb} KB` : 'Cached'}
                  </p>
                </div>
              </div>
            </section>
            </CollapsiblePanel>


            {/* User Interaction & WhatsApp / Icon / Custom Link Button Settings */}
            <WhatsAppFloatingButtonEditor
              config={config}
              editLang={editLang}
              updateConfig={updateConfig}
              onReadImageFile={handleImageFileRead}
              onNotify={onNotify}
            />

            <CollapsiblePanel
              id="metrics-interactions"
              title={locale === 'ar' ? 'تفاعل المستخدم والأزرار' : 'User Interactions & Buttons'}
              subtitle={locale === 'ar' ? 'واتساب · أيقونات · روابط' : 'WhatsApp · icons · custom links'}
              open={openContentPanel === 'metrics-interactions'}
              onToggle={toggleContentPanel}
            >
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold">User Interaction &amp; Content Guard</h3>

              <ToggleRow
                label="Enable Motion & Transitions"
                checked={config.general.enableAnimations}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    general: { ...prev.general, enableAnimations: checked },
                  }))
                }
              />
              <ToggleRow
                label="Prevent Product Image Downloads"
                description="Disables image context-menu & drag saving (PDF §1.2)."
                checked={config.general.preventImageDownload}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    general: { ...prev.general, preventImageDownload: checked },
                  }))
                }
              />
              <ToggleRow
                label="Prevent Description Text Copying"
                checked={config.general.preventTextCopy}
                onChange={(checked) =>
                  updateConfig((prev) => ({
                    ...prev,
                    general: { ...prev.general, preventTextCopy: checked },
                  }))
                }
              />
            </section>
            </CollapsiblePanel>


            {/* Live Interaction Stream */}
            {analytics.recentEvents.length > 0 && (
              <CollapsiblePanel
                id="metrics-stream"
                title={locale === 'ar' ? 'بث التفاعل المباشر' : 'Live Interaction Stream'}
                subtitle={locale === 'ar' ? 'أحداث الجلسة الحالية' : 'Current session events'}
                open={openContentPanel === 'metrics-stream'}
                onToggle={toggleContentPanel}
              >
              <section className="space-y-2">
                <h3 className="text-xs font-semibold">Recent Interactions</h3>
                <ul className="space-y-1.5">
                  {analytics.recentEvents.slice(0, 6).map((evt) => (
                    <li
                      key={evt.id}
                      className="flex items-center justify-between gap-2 text-[11px] text-neutral-600 dark:text-neutral-400"
                    >
                      <span className="truncate">{evt.label}</span>
                      <span className="font-theme-mono text-[10px] opacity-70 shrink-0 tabular-nums">
                        {evt.timestamp}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
              </CollapsiblePanel>

            )}
          </>
        )}
      </div>

      {/* Sticky Save Draft & Publish Live Action Footer (Instant DB Persistence + Popup Alerts) */}
      {(onSaveDraft || onPublishLive) && (
        <div className="border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/95 dark:bg-[#141519] px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-neutral-700 dark:text-neutral-200 truncate">
              {hasUnpublishedChanges ? 'Unsaved draft edits' : 'All changes synced'}
            </p>
            <p className="text-[9px] text-neutral-500 truncate">
              Live preview active · Safe DB checkpoints
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onSaveDraft && (
              <button
                type="button"
                disabled={saveBusy}
                onClick={() => onSaveDraft()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 text-[11px] font-semibold text-neutral-800 dark:text-neutral-100 hover:border-[var(--theme-primary)] disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saveBusy ? 'Saving…' : 'Save Draft'}</span>
              </button>
            )}
            {onPublishLive && (
              <button
                type="button"
                disabled={saveBusy}
                onClick={() => onPublishLive()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--theme-primary)] px-3 text-[11px] font-semibold text-white hover:brightness-110 disabled:opacity-50 cursor-pointer shadow-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Publish</span>
              </button>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
