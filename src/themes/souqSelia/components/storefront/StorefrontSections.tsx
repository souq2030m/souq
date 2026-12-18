import React, { useState } from 'react';
import {
  ExternalLink,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
  Clock,
  CreditCard,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { isExternalHref, sanitizeSafeHref } from '../../services/apiClient';
import {
  CartItem,
  CurrencyCode,
  Locale,
  ProductItem,
  StorePageRoute,
  ThemeConfig,
  TrustStripTemplateId,
  UserRole,
} from '../../types/theme';
import { CATEGORY_IMAGES, HERO_IMAGES, PRODUCT_IMAGES } from '../../data/defaultTheme';
import { formatCurrency, formatNumerals } from '../../utils/formatters';
import {
  getActiveDeviceConfig,
  getBodyScaleClass,
  getHeadingScaleClass,
  getImageFitClass,
  getImagePositionClass,
} from '../../utils/responsiveStyles';
import { PaymentAndCarrierBadges, WhatsAppBrandIcon } from './BrandIconsAndClients';
import {
  TRUST_TEMPLATE_OPTIONS,
  TrustArchCardsDesign,
  TrustBoutiqueBagStripDesign,
} from './TrustStripDesigns';

/* ---------------------------------------------------------------------------
 * 1. Luxury Store Assurances — ONLY 2 Clean Global-Theme Switchable Designs
 *    01: Arch Gallery (5 Arch-Top Photo Cards + Centered White Icons)
 *    02: Boutique Bag & Feature Strip (Luxury Bag Pedestal + 5 Vertical-Divided Icons)
 *    100% synced to Global Brand Colors (--theme-*) & Global Fonts (font-theme-*)
 * ------------------------------------------------------------------------- */
interface TrustStripProps {
  config: ThemeConfig;
  locale: Locale;
  isMobilePreview: boolean;
  onSelectTemplate?: (template: TrustStripTemplateId) => void;
}

export const TrustStrip: React.FC<TrustStripProps> = React.memo(function TrustStrip({
  config,
  locale,
  isMobilePreview,
  onSelectTemplate,
}) {
  const { trustStrip } = config;
  const deviceCfg = getActiveDeviceConfig(config, isMobilePreview);

  if (!trustStrip.enabled) return null;

  const dynamicSource = (trustStrip.items || []).filter((it) => it.enabled !== false);
  const items =
    dynamicSource.length > 0
      ? dynamicSource
      : [
          {
            id: 'trust_shipping',
            icon: 'truck' as const,
            image: HERO_IMAGES.diriyahAbaya,
            title: { en: 'Fast Shipping', ar: 'شحن سريع' },
            desc: {
              en: 'Complimentary 24h Riyadh delivery over 350 SAR',
              ar: 'توصيل مجاني خلال 24 ساعة في الرياض فوق 350 ر.س',
            },
            meta: { en: 'SMSA · Aramex · 24h', ar: 'سمسا · أرامكس · 24 ساعة' },
            enabled: true,
          },
          {
            id: 'trust_payment',
            icon: 'shield' as const,
            image: CATEGORY_IMAGES.bags,
            title: { en: 'Secure Payment', ar: 'دفع آمن' },
            desc: {
              en: 'Mada, Apple Pay & 4 interest-free installments',
              ar: 'مدى وأبل باي و4 دفعات بدون فوائد',
            },
            meta: { en: '0% APR · Mada · Apple Pay', ar: 'بدون فوائد · مدى · أبل باي' },
            enabled: true,
          },
          {
            id: 'trust_returns',
            icon: 'box' as const,
            image: PRODUCT_IMAGES.pearlAbaya,
            title: { en: 'Easy Returns', ar: 'استرجاع سهل' },
            desc: {
              en: '14-day hassle-free exchange & doorstep pickup',
              ar: 'استبدال واسترجاع مرن خلال 14 يوماً',
            },
            meta: { en: '14-Day Free Pickup', ar: 'استلام مجاني 14 يوماً' },
            enabled: true,
          },
          {
            id: 'trust_support',
            icon: 'headset' as const,
            image: HERO_IMAGES.alulaCouture,
            title: { en: '24/7 Support', ar: 'دعم 24/7' },
            desc: {
              en: 'Dedicated Arabic & English VIP concierge',
              ar: 'فريق عناية بالعملاء بالعربية والإنجليزية',
            },
            meta: { en: '24/7 · WhatsApp VIP', ar: '24/7 · واتساب VIP' },
            enabled: true,
          },
          {
            id: 'trust_offers',
            icon: 'gift' as const,
            image: CATEGORY_IMAGES.accessories,
            title: { en: 'Exclusive Offers', ar: 'عروض حصرية' },
            desc: {
              en: 'Seasonal VIP privileges & complimentary gift box',
              ar: 'عروض موسمية حصرية وتغليف هدايا فاخر',
            },
            meta: { en: 'VIP Rewards · Gift Box', ar: 'مكافآت VIP · تغليف فاخر' },
            enabled: true,
          },
        ];

  return (
    <section
      id="trust"
      aria-label={locale === 'ar' ? 'مميزات وضمانات المتجر' : 'Store assurances'}
      className="perf-section w-full bg-[var(--theme-bg)] py-8 sm:py-12 border-b border-[var(--theme-border)] overflow-hidden"
    >
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {onSelectTemplate && (
          <div
            className={`mb-5 flex ${
              isMobilePreview
                ? 'flex-col items-start gap-3'
                : 'flex-col sm:flex-row sm:items-end justify-between gap-4'
            }`}
          >
            <div>
              <p className="font-theme-body text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-primary)] mb-1">
                {locale === 'ar' ? 'ضمانات ومعايير المتجر' : 'Store Assurances'}
              </p>
              <h2
                className={`font-theme-display font-semibold tracking-tight text-[var(--theme-text)] ${getHeadingScaleClass(
                  deviceCfg.textScale,
                  isMobilePreview
                )}`}
              >
                {trustStrip.heading?.[locale] ||
                  (locale === 'ar' ? 'تسوقي بكل ثقة' : 'Shop with Confidence')}
              </h2>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-1 shadow-xs">
              {TRUST_TEMPLATE_OPTIONS.map((tpl) => {
                const active = trustStrip.selectedTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    className={`rounded-lg px-3 py-1.5 font-theme-body text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[var(--theme-primary)] text-white shadow-sm'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {locale === 'ar' ? tpl.ar : tpl.en}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {trustStrip.selectedTemplate === 'trust_boutique_bag_strip' ? (
          <TrustBoutiqueBagStripDesign
            config={config}
            locale={locale}
            isMobilePreview={isMobilePreview}
            items={items}
          />
        ) : (
          <TrustArchCardsDesign
            config={config}
            locale={locale}
            isMobilePreview={isMobilePreview}
            items={items}
          />
        )}
      </div>
    </section>
  );
});

/* ---------------------------------------------------------------------------
 * 2. Clean Storefront Footer Shell (Shows Lang/Currency if TopBar Hidden - PDF §3.4)
 * ------------------------------------------------------------------------- */
interface FooterShellProps {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  topBarHidden: boolean;
  isMobilePreview: boolean;
  onNavigate?: (route: StorePageRoute) => void;
  onToggleLocale: () => void;
  onChangeCurrency: (c: CurrencyCode) => void;
}

export const StorefrontFooterShell: React.FC<FooterShellProps> = React.memo(function StorefrontFooterShell({
  config,
  locale,
  currency,
  topBarHidden,
  isMobilePreview,
  onNavigate,
  onToggleLocale,
  onChangeCurrency,
}) {
  const { identity, general, footer } = config;
  const [vipEmail, setVipEmail] = useState('');
  const [vipJoined, setVipJoined] = useState(false);

  if (footer && !footer.enabled) return null;
  const darkFooter = general.forceDarkFooter;

  const activeFooterLogo =
    darkFooter && identity.altWhiteLogoUrl ? identity.altWhiteLogoUrl : identity.logoUrl;

  const handleJoinVip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vipEmail.trim()) return;
    setVipJoined(true);
    setVipEmail('');
  };

  return (
    <footer
      id="footer"
      style={{
        backgroundColor: footer?.backgroundColor || undefined,
        color: footer?.textColor || undefined,
      }}
      className={`perf-section w-full border-t border-[var(--theme-border)] transition-colors ${
        darkFooter
          ? 'bg-[#0F0C0E] text-[#F5F1EC]'
          : 'bg-[var(--theme-bg-secondary)] text-[var(--theme-text)]'
      }`}
    >
      <div className="mx-auto max-w-[1380px] px-5 sm:px-6 lg:px-8 pt-12 sm:pt-14 pb-24 sm:pb-10">
        {/* Top Architectural Brand + VIP Concierge Newsletter Strip */}
        <div
          className={`grid grid-cols-1 ${
            isMobilePreview ? 'gap-8' : 'lg:grid-cols-12 gap-10'
          } pb-12 border-b ${darkFooter ? 'border-white/10' : 'border-[var(--theme-border)]'}`}
        >
          {/* Brand Column */}
          <div className={isMobilePreview ? '' : 'lg:col-span-4 space-y-4'}>
            {identity.logoType === 'image' && activeFooterLogo ? (
              !darkFooter && identity.altWhiteLogoUrl && identity.logoUrl && identity.altWhiteLogoUrl !== identity.logoUrl ? (
                <>
                  <img
                    src={identity.logoUrl}
                    alt={identity.storeName[locale]}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    style={{ height: `${Math.min(44, Math.max(24, identity.logoHeightPx))}px` }}
                    className="selia-logo-img bg-transparent w-auto max-w-[180px] object-contain dark:hidden"
                  />
                  <img
                    src={identity.altWhiteLogoUrl}
                    alt={identity.storeName[locale]}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    style={{ height: `${Math.min(44, Math.max(24, identity.logoHeightPx))}px` }}
                    className="selia-logo-img bg-transparent w-auto max-w-[180px] object-contain hidden dark:block"
                  />
                </>
              ) : (
                <img
                  src={activeFooterLogo}
                  alt={identity.storeName[locale]}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  style={{ height: `${Math.min(44, Math.max(24, identity.logoHeightPx))}px` }}
                  className="selia-logo-img bg-transparent w-auto max-w-[180px] object-contain"
                />
              )
            ) : (
              <p className="font-theme-display text-2xl sm:text-[28px] font-semibold tracking-[0.14em] leading-none">
                {identity.storeName[locale]}
              </p>
            )}
            <p
              className={`text-sm leading-relaxed max-w-sm ${
                darkFooter ? 'text-white/70' : 'text-[var(--theme-text-muted)]'
              }`}
            >
              {footer?.tagline?.[locale] || identity.tagline[locale]}
            </p>

            {/* Private Atelier Dispatch Form */}
            <form onSubmit={handleJoinVip} className="pt-2 max-w-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-primary)] mb-2">
                {locale === 'ar' ? 'اشترك في النشرة البريدية' : 'Store Newsletter'}
              </p>
              {vipJoined ? (
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {locale === 'ar'
                    ? 'تم تسجيلك بنجاح — ستصلك أحدث المنتجات والعروض الحصرية.'
                    : 'Subscribed — new arrivals and exclusive store offers will arrive in your inbox.'}
                </p>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="email"
                    required
                    value={vipEmail}
                    onChange={(e) => setVipEmail(e.target.value)}
                    placeholder={locale === 'ar' ? 'بريدك الإلكتروني...' : 'Your email address...'}
                    className={`min-h-[40px] flex-1 rounded-lg border px-3 text-xs bg-transparent focus:outline-none focus:border-[var(--theme-primary)] ${
                      darkFooter ? 'border-white/20 placeholder:text-white/45' : 'border-[var(--theme-border)]'
                    }`}
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-lg bg-[var(--theme-primary)] px-4 text-xs font-semibold text-white hover:brightness-110 transition-all whitespace-nowrap cursor-pointer"
                  >
                    {locale === 'ar' ? 'اشتراك' : 'Join'}
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Storefront & Collections Column */}
          {footer?.showPolicyLinks !== false && (
            <>
              <div className={isMobilePreview ? '' : 'lg:col-span-3'}>
                <h3 className="text-[11px] font-semibold tracking-[0.16em] uppercase opacity-65 mb-4">
                  {locale === 'ar' ? 'التسوق والخدمات' : 'Shop & Care'}
                </h3>
                <ul className="space-y-2.5 text-sm">
                  {(
                    [
                      { route: 'shop', en: 'Shop Complete Collection', ar: 'المتجر الكامل' },
                      { route: 'tracking', en: 'Order & Shipment Tracking', ar: 'تتبع الطلب والشحن' },
                      { route: 'profile', en: 'Client Account & Rewards', ar: 'حساب العميل ونقاط الولاء' },
                      { route: 'cart', en: 'Shopping Bag', ar: 'حقيبة التسوق' },
                    ] as const
                  ).map((item) => (
                    <li key={item.route}>
                      <button
                        type="button"
                        onClick={() => onNavigate?.(item.route)}
                        className="opacity-80 hover:opacity-100 hover:text-[var(--theme-primary)] transition-colors text-start cursor-pointer"
                      >
                        {locale === 'ar' ? item.ar : item.en}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={isMobilePreview ? '' : 'lg:col-span-2'}>
                <h3 className="text-[11px] font-semibold tracking-[0.16em] uppercase opacity-65 mb-4">
                  {locale === 'ar' ? 'السياسات' : 'Policies'}
                </h3>
                <ul className="space-y-2.5 text-sm">
                  {(
                    [
                      { route: 'policy_refund', en: 'Returns & Exchanges', ar: 'الاستبدال والاسترجاع' },
                      { route: 'policy_privacy', en: 'Privacy Policy', ar: 'سياسة الخصوصية' },
                      { route: 'policy_terms', en: 'Terms of Service', ar: 'الشروط والأحكام' },
                    ] as const
                  ).map((item) => (
                    <li key={item.route}>
                      <button
                        type="button"
                        onClick={() => onNavigate?.(item.route)}
                        className="opacity-80 hover:opacity-100 hover:text-[var(--theme-primary)] transition-colors text-start cursor-pointer"
                      >
                        {locale === 'ar' ? item.ar : item.en}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {/* Store Contact */}
          <div className={isMobilePreview ? '' : 'lg:col-span-3'}>
            <h3 className="text-[11px] font-semibold tracking-[0.16em] uppercase opacity-65 mb-4">
              {locale === 'ar' ? 'تواصل معنا' : 'Contact & Support'}
            </h3>
            <div className="space-y-2.5 text-sm opacity-85">
              {identity.email ? <p className="break-all">{identity.email}</p> : null}
              {identity.phone ? (
                <p className="font-theme-mono text-xs tabular-nums">
                  {formatNumerals(identity.phone, general.useArabicNumerals)}
                </p>
              ) : null}
              {identity.crNumber ? (
                <p className="font-theme-mono text-xs opacity-70 tabular-nums">
                  {formatNumerals(identity.crNumber, general.useArabicNumerals)}
                </p>
              ) : null}
              <p className="text-xs opacity-65 pt-1">
                {locale === 'ar'
                  ? 'شحن سريع وتوصيل موثوق لكافة المناطق'
                  : 'Fast & reliable delivery across all regions'}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright + Payment Badges + Locale/Currency */}
        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs opacity-85">
          <p>
            {footer?.copyrightText?.[locale]
              ? formatNumerals(footer.copyrightText[locale], general.useArabicNumerals)
              : `© ${formatNumerals(new Date().getFullYear(), general.useArabicNumerals)} ${identity.storeName[locale]}. ${locale === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}`}
          </p>

          <div className="flex flex-wrap items-center gap-4">
            {footer?.showPaymentBadges !== false && (
              <PaymentAndCarrierBadges locale={locale} compact />
            )}

            {topBarHidden && (
              <div className="flex items-center gap-2 border-s border-current/20 ps-4">
                <button
                  type="button"
                  onClick={onToggleLocale}
                  className="font-medium underline-offset-4 hover:underline cursor-pointer"
                >
                  {locale === 'ar' ? 'English' : 'العربية'}
                </button>
                <span aria-hidden="true">·</span>
                <select
                  aria-label={locale === 'ar' ? 'العملة' : 'Currency'}
                  value={currency}
                  onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                  className="bg-transparent font-medium cursor-pointer"
                >
                  <option value="SAR" className="text-neutral-900">
                    SAR
                  </option>
                </select>
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
});

/* ---------------------------------------------------------------------------
 * 3. Instant Catalog Search Modal (Zero Dead Clicks)
 * ------------------------------------------------------------------------- */
interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  onSelectProduct: (product: ProductItem) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  onClose,
  config,
  locale,
  currency,
  onSelectProduct,
}) => {
  const [query, setQuery] = useState('');
  if (!open) return null;

  const trimmed = query.trim().toLowerCase();
  const matches = config.catalog.filter((p) => {
    if (!trimmed) return true;
    return (
      p.title.en.toLowerCase().includes(trimmed) ||
      p.title.ar.includes(query.trim()) ||
      p.subtitle.en.toLowerCase().includes(trimmed) ||
      p.subtitle.ar.includes(query.trim()) ||
      p.categoryLabel.en.toLowerCase().includes(trimmed) ||
      p.categoryLabel.ar.includes(query.trim()) ||
      p.sku.toLowerCase().includes(trimmed)
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 backdrop-blur-xs pt-20 px-4"
      role="dialog"
      aria-modal="true"
      aria-label={locale === 'ar' ? 'البحث في المتجر' : 'Search Storefront'}
    >
      <div className="w-full max-w-xl rounded-lg border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 border-b border-[var(--theme-border)] px-4 py-3.5">
          <Search className="h-4 w-4 text-[var(--theme-text-muted)] shrink-0" aria-hidden="true" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === 'ar'
                ? 'ابحث عن المنتجات أو التصنيفات أو رمز المنتج...'
                : 'Search products, categories, or SKU...'
            }
            className="w-full bg-transparent text-sm focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'ar' ? 'إغلاق البحث' : 'Close search'}
            className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 max-h-[380px] overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-medium text-[var(--theme-text-muted)]">
              {trimmed
                ? locale === 'ar'
                  ? `نتائج البحث (${formatNumerals(matches.length, config.general.useArabicNumerals)})`
                  : `Matching Pieces (${matches.length})`
                : locale === 'ar'
                  ? 'قطع الدار المختارة'
                  : 'Curated Atelier Pieces'}
            </p>
            {trimmed && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-[11px] text-[var(--theme-primary)] hover:underline cursor-pointer"
              >
                {locale === 'ar' ? 'مسح' : 'Clear'}
              </button>
            )}
          </div>
          {matches.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--theme-text-muted)]">
              {locale === 'ar' ? 'لا توجد منتجات مطابقة لبحثك.' : 'No matching pieces found.'}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--theme-border)]">
              {matches.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProduct(product);
                      onClose();
                    }}
                    className="flex w-full items-center gap-3.5 py-2.5 text-start hover:bg-[var(--theme-bg-secondary)] px-2 rounded transition-colors cursor-pointer"
                  >
                    <img
                      src={product.primaryImage}
                      alt={product.title[locale]}
                      referrerPolicy="no-referrer"
                      className="h-14 w-12 rounded object-cover shrink-0 bg-[var(--theme-bg-secondary)]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{product.title[locale]}</p>
                      <p className="text-xs text-[var(--theme-text-muted)] truncate">
                        {product.categoryLabel[locale]} ·{' '}
                        <span className="font-theme-mono text-[11px]">{product.sku}</span>
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="font-theme-mono text-xs font-semibold tabular-nums">
                        {formatCurrency(
                          product.priceSar,
                          currency,
                          locale,
                          config.general.useArabicNumerals
                        )}
                      </p>
                      {!product.inStock && (
                        <p className="text-[10px] text-[var(--theme-text-muted)]">
                          {locale === 'ar' ? 'نفدت الكمية' : 'Waitlist'}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------------------
 * 4. Slide-Over Shopping Bag Drawer (Zero Dead Clicks)
 * ------------------------------------------------------------------------- */
interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  items: CartItem[];
  onUpdateQty: (id: string, delta: number) => void;
  onViewFullCart?: () => void;
  onCheckoutNotice: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  config,
  locale,
  currency,
  items,
  onUpdateQty,
  onViewFullCart,
  onCheckoutNotice,
}) => {
  if (!open) return null;

  const subtotalSar = items.reduce((sum, item) => sum + item.priceSar * item.qty, 0);
  const freeShippingThreshold = 350;
  const qualifiesFreeShipping = subtotalSar >= freeShippingThreshold;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={locale === 'ar' ? 'سلة التسوق' : 'Shopping Bag'}
    >
      <button
        type="button"
        aria-label="Close bag backdrop"
        onClick={onClose}
        className="flex-1 cursor-default"
      />
      <div className="flex h-full w-full max-w-md flex-col bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--theme-border)] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[var(--theme-primary)]" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              {locale === 'ar' ? 'حقيبة التسوق' : 'Shopping Bag'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'ar' ? 'إغلاق السلة' : 'Close bag'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] px-6 py-2.5 text-xs text-[var(--theme-text-muted)]">
          {qualifiesFreeShipping
            ? locale === 'ar'
              ? 'مبروك — طلبك مؤهل للتوصيل السريع المجاني.'
              : 'Complimentary GCC Express Delivery unlocked.'
            : locale === 'ar'
              ? `أضف ${formatCurrency(freeShippingThreshold - subtotalSar, currency, locale, config.general.useArabicNumerals)} للحصول على توصيل مجاني.`
              : `Add ${formatCurrency(freeShippingThreshold - subtotalSar, currency, locale, config.general.useArabicNumerals)} more for complimentary delivery.`}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm text-[var(--theme-text-muted)]">
                {locale === 'ar' ? 'حقيبة التسوق فارغة حالياً.' : 'Your shopping bag is currently empty.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--theme-border)]">
              {items.map((item) => (
                <li key={item.id} className="flex gap-4 py-4">
                  <img
                    src={item.image}
                    alt={item.title[locale]}
                    referrerPolicy="no-referrer"
                    className="h-20 w-16 rounded object-cover shrink-0 bg-[var(--theme-bg-secondary)]"
                  />
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <p className="text-sm font-medium truncate">{item.title[locale]}</p>
                      <p className="text-xs text-[var(--theme-text-muted)] truncate">
                        {item.subtitle[locale]}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <div className="inline-flex items-center rounded border border-[var(--theme-border)]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, -1)}
                          aria-label="Decrease quantity"
                          className="inline-flex h-7 w-7 items-center justify-center hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <span className="px-2.5 font-theme-mono text-xs tabular-nums">
                          {formatNumerals(item.qty, config.general.useArabicNumerals)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, 1)}
                          aria-label="Increase quantity"
                          className="inline-flex h-7 w-7 items-center justify-center hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="font-theme-mono text-sm font-semibold tabular-nums">
                        {formatCurrency(
                          item.priceSar * item.qty,
                          currency,
                          locale,
                          config.general.useArabicNumerals
                        )}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-[var(--theme-border)] p-6 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--theme-text-muted)]">
              {locale === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}
            </span>
            <span className="font-theme-mono text-base font-semibold tabular-nums">
              {formatCurrency(subtotalSar, currency, locale, config.general.useArabicNumerals)}
            </span>
          </div>
          <button
            type="button"
            disabled={items.length === 0}
            onClick={onCheckoutNotice}
            className="w-full min-h-[46px] rounded-full bg-[var(--theme-primary)] text-white text-sm font-semibold transition-all hover:brightness-110 disabled:opacity-40 cursor-pointer"
          >
            {locale === 'ar' ? 'إتمام الطلب السريع' : 'Proceed to Checkout'}
          </button>
          {onViewFullCart && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewFullCart();
              }}
              className="w-full min-h-[40px] rounded-full border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
            >
              {locale === 'ar' ? 'عرض صفحة السلة الكاملة' : 'View Full Shopping Bag'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------------------------------------------------------------------------
 * 5. Floating WhatsApp Concierge Button & Sheet (PDF §6 & Product Inquiry p. 150)
 * ------------------------------------------------------------------------- */
interface WhatsAppWidgetProps {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  inquiryProduct: ProductItem | null;
  onClearInquiry: () => void;
  onTrackOpen: () => void;
}

export const WhatsAppConcierge: React.FC<
  WhatsAppWidgetProps & { onNavigateHref?: (href: string) => void }
> = ({
  config,
  locale,
  currency,
  inquiryProduct,
  onClearInquiry,
  onTrackOpen,
  onNavigateHref,
}) => {
  const [manualOpen, setManualOpen] = useState(false);
  const { whatsapp, identity, general } = config;
  if (!whatsapp.enabled && !inquiryProduct) return null;

  const isOpen = manualOpen || Boolean(inquiryProduct);
  const posClass = whatsapp.position === 'start' ? 'start-3 sm:start-5' : 'end-3 sm:end-5';
  const isCustomLinkMode = whatsapp.linkMode === 'custom_url' && !inquiryProduct;
  const safeCustomHref = sanitizeSafeHref(whatsapp.customUrl);

  const formattedPrice = inquiryProduct
    ? formatCurrency(inquiryProduct.priceSar, currency, locale, general.useArabicNumerals)
    : '';

  const composedMessage = inquiryProduct
    ? locale === 'ar'
      ? `مرحباً ${identity.storeName.ar}، أود الاستفسار عن قطعة "${inquiryProduct.title.ar}" (${inquiryProduct.sku}) بسعر ${formattedPrice}.`
      : `Hello ${identity.storeName.en}, I would like to inquire about "${inquiryProduct.title.en}" (SKU: ${inquiryProduct.sku}) priced at ${formattedPrice}.`
    : whatsapp.prefillMessage[locale];

  const cleanPhone = (whatsapp.phoneNumber || '').replace(/[^0-9]/g, '');
  const waHref = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(composedMessage)}`;
  const activeActionHref = isCustomLinkMode && safeCustomHref ? safeCustomHref : waHref;
  const activeActionExternal = isExternalHref(activeActionHref);
  const buttonTitle =
    whatsapp.buttonLabel?.[locale]?.trim() ||
    (locale === 'ar' ? 'خدمة العملاء عبر واتساب' : 'WhatsApp Concierge');

  const handleClose = () => {
    setManualOpen(false);
    if (inquiryProduct) onClearInquiry();
  };

  return (
    <div className={`fixed bottom-4 sm:bottom-5 ${posClass} z-40 flex flex-col items-end`}>
      {isOpen && (
        <div className="mb-3 w-80 max-w-[calc(100vw-2.5rem)] rounded-lg border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-xl overflow-hidden">
          <div className="flex items-center justify-between bg-[#0F5132] px-4 py-3 text-white">
            <div>
              <p className="text-xs font-semibold">{identity.storeName[locale]}</p>
              <p className="text-[11px] opacity-85">
                {inquiryProduct
                  ? locale === 'ar'
                    ? 'استفسار فوري عن المنتج'
                    : 'Direct Product Inquiry'
                  : buttonTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close concierge"
              className="inline-flex h-7 w-7 items-center justify-center rounded hover:bg-white/15 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="p-4 space-y-3">
            {inquiryProduct && (
              <div className="flex items-center gap-3 rounded border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] p-2">
                <img
                  src={inquiryProduct.primaryImage}
                  alt={inquiryProduct.title[locale]}
                  referrerPolicy="no-referrer"
                  className="h-12 w-10 rounded object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{inquiryProduct.title[locale]}</p>
                  <p className="font-theme-mono text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                    {inquiryProduct.sku} · {formattedPrice}
                  </p>
                </div>
              </div>
            )}
            <p className="text-xs leading-relaxed text-[var(--theme-text-muted)]">
              {isCustomLinkMode && safeCustomHref
                ? locale === 'ar'
                  ? `رابط مخصص: ${safeCustomHref}`
                  : `Direct link: ${safeCustomHref}`
                : composedMessage}
            </p>
            {!isCustomLinkMode && cleanPhone && (
              <p className="font-theme-mono text-[11px] text-[var(--theme-text-muted)]">
                +{cleanPhone}
              </p>
            )}
            {activeActionExternal ? (
              <a
                href={activeActionHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md bg-[#16A34A] px-4 text-xs font-semibold text-white hover:brightness-105"
              >
                {isCustomLinkMode ? (
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <WhatsAppBrandIcon className="h-4 w-4" />
                )}
                <span>
                  {inquiryProduct
                    ? locale === 'ar'
                      ? 'إرسال الاستفسار عبر واتساب'
                      : 'Send Product Inquiry on WhatsApp'
                    : isCustomLinkMode
                      ? locale === 'ar'
                        ? 'فتح الرابط المخصص'
                        : 'Open Custom Link'
                      : locale === 'ar'
                        ? 'بدء المحادثة'
                        : 'Open WhatsApp Chat'}
                </span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onNavigateHref?.(activeActionHref);
                  handleClose();
                }}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md bg-[#16A34A] px-4 text-xs font-semibold text-white hover:brightness-105 cursor-pointer"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>{locale === 'ar' ? 'الانتقال للرابط' : 'Go to Link'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {whatsapp.enabled && (
        <button
          type="button"
          onClick={() => {
            if (!isOpen) onTrackOpen();
            if (inquiryProduct) {
              onClearInquiry();
              setManualOpen(false);
            } else {
              setManualOpen((prev) => !prev);
            }
          }}
          aria-label={buttonTitle}
          title={buttonTitle}
          className="inline-flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center overflow-hidden rounded-full bg-[#16A34A] text-white shadow-lg transition-transform duration-150 hover:scale-105 cursor-pointer"
        >
          {(() => {
            const style = whatsapp.iconStyle || (isCustomLinkMode ? 'link' : 'whatsapp');
            if (style === 'custom' && whatsapp.customIconUrl) {
              return (
                <img
                  src={whatsapp.customIconUrl}
                  alt={buttonTitle}
                  className="h-7 w-7 rounded-full object-cover"
                />
              );
            }
            if (style === 'phone') return <Phone className="h-5 w-5" aria-hidden="true" />;
            if (style === 'chat') return <MessageCircle className="h-5 w-5" aria-hidden="true" />;
            if (style === 'link') return <ExternalLink className="h-5 w-5" aria-hidden="true" />;
            if (style === 'sparkles') return <Sparkles className="h-5 w-5" aria-hidden="true" />;
            return <WhatsAppBrandIcon className="h-6 w-6" />;
          })()}
        </button>
      )}
    </div>
  );
};

/* ---------------------------------------------------------------------------
 * 6. Account / Role Quick Modal
 * ------------------------------------------------------------------------- */
interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  role: UserRole;
  onChangeRole: (role: UserRole) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  onClose,
  locale,
  role,
  onChangeRole,
}) => {
  if (!open) return null;

  const roles: { id: UserRole; labelEn: string; labelAr: string; descEn: string; descAr: string }[] = [
    {
      id: 'super_admin',
      labelEn: 'Super Admin (SaaS Owner)',
      labelAr: 'المشرف العام للمنصة',
      descEn: 'Can lock platform colors, edit global CSS & sync tenant defaults.',
      descAr: 'تحكم كامل بقفل ألوان المنصة وتحديث الثيم تلقائياً للتجار.',
    },
    {
      id: 'merchant_admin',
      labelEn: 'Merchant Admin (Store Owner)',
      labelAr: 'تاجر المتجر (المدير)',
      descEn: 'Full theme customization, image replacement & CTR analytics.',
      descAr: 'تخصيص كامل للثيم وتغيير الصور ومتابعة إحصائيات التفاعل.',
    },
    {
      id: 'store_editor',
      labelEn: 'Store Editor (Content Team)',
      labelAr: 'محرر المحتوى',
      descEn: 'Edit hero titles, Arabic copy, and slide media without breaking tokens.',
      descAr: 'تعديل نصوص وصور السلايدر بدون تغيير الألوان أو البنية الأساسية.',
    },
    {
      id: 'customer',
      labelEn: 'Live Customer (Shopper)',
      labelAr: 'عميل المتجر (عرض مباشر)',
      descEn: 'Pure distraction-free storefront experience with zero admin UI.',
      descAr: 'تجربة تسوق نقية بدون أي أزرار أو أشرطة إدارية.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={locale === 'ar' ? 'الحساب وصلاحيات الدور' : 'Account & Role Sync'}
    >
      <div className="w-full max-w-md rounded-lg border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--theme-border)] px-5 py-4">
          <h2 className="text-base font-semibold">
            {locale === 'ar' ? 'حساب المتجر وصلاحيات الدور' : 'Store Account & SaaS Role Sync'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-5 space-y-2.5">
          {roles.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                onChangeRole(r.id);
                onClose();
              }}
              className={`w-full rounded-md border p-3.5 text-start transition-colors cursor-pointer ${
                role === r.id
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-bg-secondary)]'
                  : 'border-[var(--theme-border)] hover:bg-[var(--theme-bg-secondary)]/60'
              }`}
            >
              <p className="text-sm font-semibold">
                {locale === 'ar' ? r.labelAr : r.labelEn}
              </p>
              <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                {locale === 'ar' ? r.descAr : r.descEn}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
