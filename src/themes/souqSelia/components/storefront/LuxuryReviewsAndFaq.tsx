import React, { useState } from 'react';
import { AnimatePresence, motion, PanInfo, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Quote,
  RotateCw,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { FaqCategoryId, FaqTemplateId, Locale, ProductItem, ThemeConfig } from '../../types/theme';
import { CATEGORY_IMAGES, HERO_IMAGES, PRODUCT_IMAGES } from '../../data/defaultTheme';
import { formatNumerals } from '../../utils/formatters';
import { getActiveDeviceConfig, getHeadingScaleClass } from '../../utils/responsiveStyles';
import { WhatsAppBrandIcon } from './BrandIconsAndClients';

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

export type ReviewLayoutMode = 'swipe_deck' | 'flip_cards_3d' | 'flip_bento_editorial';
export type FaqLayoutMode = FaqTemplateId;

interface LuxuryReview {
  id: string;
  author: { en: string; ar: string };
  city: { en: string; ar: string };
  role: { en: string; ar: string };
  productId: string;
  productTitle: { en: string; ar: string };
  image: string;
  rating: number;
  fitRating: { en: string; ar: string };
  fabricScore: string;
  dateLabel: { en: string; ar: string };
  quote: { en: string; ar: string };
  verifiedBadge: { en: string; ar: string };
}

export const LUXURY_REVIEWS: LuxuryReview[] = [
  {
    id: 'rev_1',
    author: { en: 'Verified Customer 01', ar: 'عميل موثق 01' },
    city: { en: 'Saudi Arabia', ar: 'المملكة العربية السعودية' },
    role: { en: 'Verified Shopper', ar: 'مشتري موثق' },
    productId: '',
    productTitle: { en: 'Featured Store Item', ar: 'منتج مميز من المتجر' },
    image: '/images/souq-placeholder-product.svg',
    rating: 5,
    fitRating: { en: 'Excellent Quality', ar: 'جودة ممتازة' },
    fabricScore: '5.0 / 5.0',
    dateLabel: { en: 'Verified Purchase', ar: 'شراء موثق' },
    quote: {
      en: 'Fast delivery, neat packaging, and great product quality from order to doorstep.',
      ar: 'توصيل سريع وتغليف ممتاز وجودة عالية للمنتج من لحظة الطلب حتى التوصيل.',
    },
    verifiedBadge: { en: 'Verified Order', ar: 'طلب موثق' },
  },
  {
    id: 'rev_2',
    author: { en: 'Verified Customer 02', ar: 'عميل موثق 02' },
    city: { en: 'Saudi Arabia', ar: 'المملكة العربية السعودية' },
    role: { en: 'Verified Shopper', ar: 'مشتري موثق' },
    productId: '',
    productTitle: { en: 'Popular Store Selection', ar: 'اختيار شائع من المتجر' },
    image: '/images/souq-placeholder-product.svg',
    rating: 5,
    fitRating: { en: 'Smooth Checkout', ar: 'إتمام طلب سلس' },
    fabricScore: '5.0 / 5.0',
    dateLabel: { en: 'Verified Purchase', ar: 'شراء موثق' },
    quote: {
      en: 'Ordering was simple and customer support answered all my questions promptly. Highly recommended.',
      ar: 'تجربة الطلب سهلة جداً وفريق خدمة العملاء متعاون وسريع في الرد. أنصح بالتعامل معهم.',
    },
    verifiedBadge: { en: 'Verified Order', ar: 'طلب موثق' },
  },
  {
    id: 'rev_3',
    author: { en: 'Verified Customer 03', ar: 'عميل موثق 03' },
    city: { en: 'Saudi Arabia', ar: 'المملكة العربية السعودية' },
    role: { en: 'Verified Shopper', ar: 'مشتري موثق' },
    productId: '',
    productTitle: { en: 'New Arrival Highlight', ar: 'أحدث المنتجات' },
    image: '/images/souq-placeholder-product.svg',
    rating: 5,
    fitRating: { en: 'Fast Delivery', ar: 'توصيل سريع' },
    fabricScore: '5.0 / 5.0',
    dateLabel: { en: 'Verified Purchase', ar: 'شراء موثق' },
    quote: {
      en: 'Everything arrived exactly as described with clear order tracking from dispatch to delivery.',
      ar: 'وصل الطلب مطابقاً تماماً للوصف مع تتبع واضح للشحنة من التجهيز حتى التوصيل.',
    },
    verifiedBadge: { en: 'Verified Order', ar: 'طلب موثق' },
  },
];

/* ============================================================================
 * 1. CUSTOMER REVIEWS — SWIPE CARD DECK + 2 MODERN LUXURY 3D FLIP DESIGNS
 * ========================================================================== */
interface LuxuryReviewsSectionProps {
  config: ThemeConfig;
  locale: Locale;
  isMobilePreview: boolean;
  showDesignSwitchers?: boolean;
  onSelectProductById?: (productId: string) => void;
}

export const LuxuryReviewsSection: React.FC<LuxuryReviewsSectionProps> = React.memo(
  function LuxuryReviewsSection({
    config,
    locale,
    isMobilePreview,
    showDesignSwitchers = false,
    onSelectProductById,
  }) {
    const [mode, setMode] = useState<ReviewLayoutMode>('swipe_deck');
    const [activeIdx, setActiveIdx] = useState(0);
    const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({});
    const prefersReducedMotion = useReducedMotion();
    const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;
    const deviceCfg = getActiveDeviceConfig(config, isMobilePreview);
    const isRtl = locale === 'ar';

    const storeReviews = (config.customerReviews?.items || []).filter(
      (item) => item && item.enabled !== false && item.image,
    ) as LuxuryReview[];
    const reviewList: LuxuryReview[] =
      config.customerReviews?.enabled !== false && storeReviews.length > 0
        ? storeReviews
        : LUXURY_REVIEWS;

    const count = reviewList.length;
    const goNext = () => setActiveIdx((prev) => (prev + 1) % Math.max(count, 1));
    const goPrev = () => setActiveIdx((prev) => (prev - 1 + Math.max(count, 1)) % Math.max(count, 1));

    const handleDragEnd = (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      if (info.offset.x < -55) {
        isRtl ? goPrev() : goNext();
      } else if (info.offset.x > 55) {
        isRtl ? goNext() : goPrev();
      }
    };

    const toggleFlip = (id: string) => {
      setFlippedMap((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
    const NextIcon = isRtl ? ChevronLeft : ChevronRight;
    const ShopArrow = isRtl ? ArrowLeft : ArrowRight;

    if (count === 0) return null;

    const currentReview = reviewList[activeIdx];
    const nextReview = reviewList[(activeIdx + 1) % count];
    const thirdReview = reviewList[(activeIdx + 2) % count];

    return (
      <section
        id="reviews"
        aria-labelledby="luxury-reviews-heading"
        className="perf-section w-full bg-[var(--theme-bg)] py-14 sm:py-20 border-b border-[var(--theme-border)] overflow-x-clip"
      >
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          {/* Header + Top 3 Switcher */}
          <div
            className={`mb-8 flex ${
              isMobilePreview ? 'flex-col items-start gap-3' : 'flex-col md:flex-row md:items-end justify-between gap-4'
            }`}
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-primary)] mb-1.5">
                {locale === 'ar'
                  ? `آراء عملاء ${config.identity?.storeName?.ar || 'المتجر'} الموثّقة · 4.9 / 5.0`
                  : 'Verified Saudi Client Reviews · 4.9 / 5.0'}
              </p>
              <h2
                id="luxury-reviews-heading"
                className={`font-theme-display font-semibold tracking-tight text-[var(--theme-text)] ${getHeadingScaleClass(
                  deviceCfg.textScale,
                  isMobilePreview
                )}`}
              >
                {locale === 'ar' ? 'آراء وتجارب عملائنا' : 'What Our Customers Say'}
              </h2>
            </div>

            {showDesignSwitchers && (
              <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-1 shadow-xs">
                {(
                  [
                    { id: 'swipe_deck', en: '01 Swipe Deck', ar: '01 سحب الكروت' },
                    { id: 'flip_cards_3d', en: '02 3D Flip Cards', ar: '02 كروت قلب 3D' },
                    { id: 'flip_bento_editorial', en: '03 Bento Grid', ar: '03 بينتو تفاعلي' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      mode === item.id
                        ? 'bg-[var(--theme-primary)] text-white shadow-xs'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {locale === 'ar' ? item.ar : item.en}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* =================================================================
           * DESIGN 01: INTERACTIVE SWIPE CARD DECK (Drag Left/Right + Depth Stack)
           * =============================================================== */}
          {mode === 'swipe_deck' && (
            <div
              className={`grid grid-cols-1 ${
                isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 gap-8 items-center'
              }`}
            >
              {/* Left Editorial Summary & Controls */}
              <div className={isMobilePreview ? '' : 'lg:col-span-5 space-y-5'}>
                <div className="rounded-[24px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-6 sm:p-7 shadow-[0_18px_42px_-28px_rgba(36,22,26,0.22)]">
                  <div className="flex items-center gap-1 text-amber-500 mb-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-current" aria-hidden="true" />
                    ))}
                    <span className="ms-2 font-theme-mono text-sm font-bold text-[var(--theme-text)] tabular-nums">
                      {formatNumerals('4.96', config.general.useArabicNumerals)} / 5
                    </span>
                  </div>
                  <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                    {locale === 'ar'
                      ? 'اسحب الكرت يميناً أو يساراً لاستعراض تقييمات العملاء الموثّقة.'
                      : 'Swipe the review card left or right — or use the arrows below — to browse verified customer reviews.'}
                  </p>

                  <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t border-[var(--theme-border)]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={goPrev}
                        aria-label={locale === 'ar' ? 'التقييم السابق' : 'Previous review'}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)] transition-colors cursor-pointer"
                      >
                        <PrevIcon className="h-5 w-5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={goNext}
                        aria-label={locale === 'ar' ? 'التقييم التالي' : 'Next review'}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--theme-primary)] text-white hover:brightness-110 transition-all cursor-pointer shadow-md"
                      >
                        <NextIcon className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </div>
                    <span className="font-theme-mono text-xs text-[var(--theme-text-muted)] tabular-nums">
                      {formatNumerals(String(activeIdx + 1).padStart(2, '0'), config.general.useArabicNumerals)} /{' '}
                      {formatNumerals(String(count).padStart(2, '0'), config.general.useArabicNumerals)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Interactive Draggable Swipe Card Stack */}
              <div className={`${isMobilePreview ? 'min-h-[430px]' : 'lg:col-span-7 min-h-[400px]'} relative flex items-center justify-center py-4`}>
                {/* Background Depth Card 3 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-[88%] max-w-[560px] h-[340px] rounded-[28px] border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/85 translate-y-6 scale-[0.91] opacity-60"
                >
                  <span className="sr-only">{thirdReview.author[locale]}</span>
                </div>

                {/* Background Depth Card 2 */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-[94%] max-w-[590px] h-[355px] rounded-[28px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] translate-y-3 scale-[0.96] opacity-85 shadow-md"
                >
                  <span className="sr-only">{nextReview.author[locale]}</span>
                </div>

                {/* Active Draggable Front Card */}
                <AnimatePresence mode="wait">
                  <motion.article
                    key={currentReview.id}
                    drag={motionEnabled ? 'x' : false}
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.45}
                    onDragEnd={handleDragEnd}
                    initial={motionEnabled ? { opacity: 0, x: isRtl ? -40 : 40, scale: 0.96, rotate: -1 } : false}
                    animate={{ opacity: 1, x: 0, scale: 1, rotate: 0 }}
                    exit={motionEnabled ? { opacity: 0, x: isRtl ? 60 : -60, scale: 0.94, rotate: 2 } : { opacity: 0 }}
                    transition={{ duration: 0.42, ease: LUXURY_EASE }}
                    whileTap={motionEnabled ? { cursor: 'grabbing', scale: 0.99 } : undefined}
                    className="relative z-10 w-full max-w-[620px] rounded-[28px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] shadow-[0_26px_65px_-28px_rgba(36,22,26,0.34)] overflow-hidden cursor-grab select-none"
                  >
                    <div className={`grid grid-cols-1 ${isMobilePreview ? '' : 'sm:grid-cols-12'}`}>
                      <div className={`${isMobilePreview ? 'h-[190px]' : 'sm:col-span-5 min-h-[340px]'} relative bg-[#1C1418]`}>
                        <img
                          src={currentReview.image}
                          alt={currentReview.productTitle[locale]}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-top pointer-events-none"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />
                        <div className="absolute bottom-3 inset-x-3 text-white">
                          <p className="text-[10px] uppercase tracking-wider text-[#EED7BE]">
                            {currentReview.verifiedBadge[locale]}
                          </p>
                          <p className="text-xs font-semibold line-clamp-1">
                            {currentReview.productTitle[locale]}
                          </p>
                        </div>
                      </div>

                      <div className={`${isMobilePreview ? 'p-5' : 'sm:col-span-7 p-6 sm:p-7'} flex flex-col justify-between`}>
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="flex items-center gap-0.5 text-amber-500">
                              {Array.from({ length: currentReview.rating }).map((_, i) => (
                                <Star key={i} className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              ))}
                            </div>
                            <Quote className="h-5 w-5 text-[var(--theme-primary)]/35" aria-hidden="true" />
                          </div>

                          <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--theme-text)] mb-4">
                            “{currentReview.quote[locale]}”
                          </p>

                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--theme-text-muted)]">
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {currentReview.fitRating[locale]}
                            </span>
                            <span>·</span>
                            <span>{currentReview.fabricScore}</span>
                          </div>
                        </div>

                        <div className="mt-5 pt-4 border-t border-[var(--theme-border)] flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[var(--theme-text)]">
                              {currentReview.author[locale]}
                            </p>
                            <p className="text-[11px] text-[var(--theme-text-muted)]">
                              {currentReview.city[locale]}
                            </p>
                          </div>
                          {onSelectProductById && (
                            <button
                              type="button"
                              onClick={() => onSelectProductById(currentReview.productId)}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--theme-primary)]/10 px-3 py-1.5 text-[11px] font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <span>{locale === 'ar' ? 'تسوقي القطعة' : 'Shop Piece'}</span>
                              <ShopArrow className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.article>
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* =================================================================
           * DESIGN 02: MODERN LUXURY 3D FLIP CARDS (Hover or Tap to Flip 180°)
           * =============================================================== */}
          {mode === 'flip_cards_3d' && (
            <div
              className={`grid grid-cols-1 ${
                isMobilePreview ? 'gap-5' : 'sm:grid-cols-2 lg:grid-cols-4 gap-5'
              }`}
            >
              {reviewList.map((rev, idx) => {
                const isFlipped = Boolean(flippedMap[rev.id]);
                return (
                  <motion.div
                    key={rev.id}
                    initial={motionEnabled ? { opacity: 0, y: 20 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.48, delay: idx * 0.08, ease: LUXURY_EASE }}
                    onClick={() => toggleFlip(rev.id)}
                    style={{ perspective: '1200px' }}
                    className="group relative h-[390px] cursor-pointer"
                  >
                    <motion.div
                      animate={{ rotateY: isFlipped ? 180 : 0 }}
                      whileHover={!isMobilePreview && motionEnabled && !isFlipped ? { rotateY: 180 } : undefined}
                      transition={{ duration: 0.65, ease: LUXURY_EASE }}
                      style={{ transformStyle: 'preserve-3d' }}
                      className="relative h-full w-full"
                    >
                      {/* FRONT FACE: Editorial Portrait + Rating */}
                      <div
                        style={{ backfaceVisibility: 'hidden' }}
                        className="absolute inset-0 overflow-hidden rounded-[26px] border border-[var(--theme-border)] bg-[#1A1216] text-white shadow-[0_22px_50px_-28px_rgba(36,22,26,0.42)]"
                      >
                        <img
                          src={rev.image}
                          alt={rev.productTitle[locale]}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160E12]/95 via-[#160E12]/35 to-black/15" />

                        <div className="absolute top-4 inset-x-4 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/45 backdrop-blur-md px-2.5 py-1 text-[10px] font-semibold text-[#EED7BE]">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                            <span>5.0</span>
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-md px-2.5 py-1 text-[10px] text-white">
                            <RotateCw className="h-3 w-3" aria-hidden="true" />
                            <span>{locale === 'ar' ? 'اقلبي الكرت' : 'Flip'}</span>
                          </span>
                        </div>

                        <div className="absolute bottom-5 inset-x-5">
                          <p className="text-[10px] uppercase tracking-[0.14em] text-[#EED7BE] mb-1">
                            {rev.city[locale]}
                          </p>
                          <h3 className="font-theme-display text-2xl font-semibold leading-tight">
                            {rev.author[locale]}
                          </h3>
                          <p className="text-xs text-white/80 mt-1 line-clamp-1">
                            {rev.productTitle[locale]}
                          </p>
                        </div>
                      </div>

                      {/* BACK FACE: Full Luxury Review Quote + Verified Details + Shop CTA */}
                      <div
                        style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                        className="absolute inset-0 flex flex-col justify-between rounded-[26px] border border-[var(--theme-primary)]/40 bg-gradient-to-br from-[#23151B] via-[#341D27] to-[#1A1115] p-6 text-white shadow-[0_24px_60px_-24px_rgba(89,51,66,0.5)]"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-0.5 text-amber-400">
                              {Array.from({ length: rev.rating }).map((_, i) => (
                                <Star key={i} className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              ))}
                            </div>
                            <Quote className="h-5 w-5 text-[#EED7BE]/50" aria-hidden="true" />
                          </div>

                          <p className="text-sm leading-relaxed text-white/92 mb-4">
                            “{rev.quote[locale]}”
                          </p>

                          <div className="space-y-1.5 rounded-xl bg-white/8 p-3 text-[11px] text-white/85">
                            <p className="font-semibold text-[#EED7BE]">{rev.fitRating[locale]}</p>
                            <p>{rev.fabricScore}</p>
                            <p className="opacity-75">{rev.dateLabel[locale]}</p>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-white/15 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold">{rev.author[locale]}</p>
                            <p className="text-[10px] text-white/65">{rev.role[locale]}</p>
                          </div>
                          {onSelectProductById && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectProductById(rev.productId);
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-[#23151B] hover:bg-[#EED7BE] transition-colors cursor-pointer"
                            >
                              <span>{locale === 'ar' ? 'تسوقي' : 'Shop'}</span>
                              <ShopArrow className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* =================================================================
           * DESIGN 03: COUTURE FLIP BENTO (Featured Spotlight + Flippable Tiles)
           * =============================================================== */}
          {mode === 'flip_bento_editorial' && (
            <div
              className={`grid grid-cols-1 ${
                isMobilePreview ? 'gap-4' : 'lg:grid-cols-12 gap-5'
              }`}
            >
              {/* Left Flagship Atelier Proof Card */}
              <div
                className={`${
                  isMobilePreview ? 'p-6' : 'lg:col-span-5 p-8'
                } relative overflow-hidden rounded-[26px] bg-[#1A1216] text-white flex flex-col justify-between min-h-[320px]`}
              >
                <img
                  src={HERO_IMAGES.diriyahAbaya}
                  alt=""
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160E12] via-[#160E12]/75 to-transparent" />

                <div className="relative z-10">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#EED7BE]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'تقييم عميلات الخليج' : 'GCC Client Satisfaction'}</span>
                  </span>
                  <p className="font-theme-mono text-5xl sm:text-6xl font-bold mt-3 tabular-nums">
                    {formatNumerals('99.2%', config.general.useArabicNumerals)}
                  </p>
                  <p className="text-xs sm:text-sm text-white/80 mt-2 leading-relaxed">
                    {locale === 'ar'
                      ? `عملاؤنا يثقون بـ ${config.identity.storeName.ar} لجودة المنتجات وسرعة التوصيل وخدمة العملاء.`
                      : `Verified shoppers trust ${config.identity.storeName.en} for product quality, fast delivery, and reliable service.`}
                  </p>
                </div>

                <div className="relative z-10 mt-6 grid grid-cols-3 gap-2 pt-4 border-t border-white/15 text-center">
                  <div>
                    <p className="font-theme-mono text-lg font-bold tabular-nums">4.96★</p>
                    <p className="text-[10px] text-white/70">{locale === 'ar' ? 'التقييم' : 'Rating'}</p>
                  </div>
                  <div>
                    <p className="font-theme-mono text-lg font-bold tabular-nums">18h</p>
                    <p className="text-[10px] text-white/70">{locale === 'ar' ? 'متوسط التوصيل' : 'Avg Riyadh'}</p>
                  </div>
                  <div>
                    <p className="font-theme-mono text-lg font-bold tabular-nums">100%</p>
                    <p className="text-[10px] text-white/70">{locale === 'ar' ? 'أصالة' : 'Authentic'}</p>
                  </div>
                </div>
              </div>

              {/* Right Interactive Flip Grid */}
              <div
                className={`${
                  isMobilePreview ? 'grid grid-cols-1 gap-4' : 'lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4'
                }`}
              >
                {reviewList.map((rev) => {
                  const flipped = Boolean(flippedMap[`bento_${rev.id}`]);
                  return (
                    <div
                      key={rev.id}
                      onClick={() => toggleFlip(`bento_${rev.id}`)}
                      style={{ perspective: '1000px' }}
                      className="h-[210px] cursor-pointer"
                    >
                      <motion.div
                        animate={{ rotateX: flipped ? 180 : 0 }}
                        transition={{ duration: 0.55, ease: LUXURY_EASE }}
                        style={{ transformStyle: 'preserve-3d' }}
                        className="relative h-full w-full"
                      >
                        {/* Front */}
                        <div
                          style={{ backfaceVisibility: 'hidden' }}
                          className="absolute inset-0 rounded-[22px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5 flex flex-col justify-between hover:border-[var(--theme-primary)]/45 transition-colors"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2.5">
                              <div className="flex items-center gap-0.5 text-amber-500">
                                {Array.from({ length: rev.rating }).map((_, i) => (
                                  <Star key={i} className="h-3 w-3 fill-current" aria-hidden="true" />
                                ))}
                              </div>
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--theme-primary)]">
                                <RotateCw className="h-3 w-3" aria-hidden="true" />
                                {locale === 'ar' ? 'التفاصيل' : 'Flip'}
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[var(--theme-text)] line-clamp-3">
                              “{rev.quote[locale]}”
                            </p>
                          </div>

                          <div className="flex items-center gap-3 pt-2 border-t border-[var(--theme-border)]">
                            <img
                              src={rev.image}
                              alt={rev.author[locale]}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="h-9 w-9 rounded-full object-cover object-top shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--theme-text)] truncate">
                                {rev.author[locale]}
                              </p>
                              <p className="text-[10px] text-[var(--theme-text-muted)] truncate">
                                {rev.city[locale]}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Back */}
                        <div
                          style={{ backfaceVisibility: 'hidden', transform: 'rotateX(180deg)' }}
                          className="absolute inset-0 rounded-[22px] border border-[var(--theme-primary)] bg-[var(--theme-primary)] p-5 text-white flex flex-col justify-between"
                        >
                          <div>
                            <p className="text-[10px] uppercase tracking-widest text-[#EED7BE] mb-1">
                              {rev.verifiedBadge[locale]}
                            </p>
                            <p className="font-theme-display text-lg font-semibold leading-snug">
                              {rev.productTitle[locale]}
                            </p>
                            <p className="text-xs text-white/85 mt-2">
                              {rev.fitRating[locale]} · {rev.fabricScore}
                            </p>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-white/20">
                            <span className="text-[10px] text-white/80">{rev.dateLabel[locale]}</span>
                            {onSelectProductById && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectProductById(rev.productId);
                                }}
                                className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#23151B] cursor-pointer"
                              >
                                {locale === 'ar' ? 'عرض القطعة' : 'View Piece'}
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }
);

/* ============================================================================
 * 2. LUXURY FAQ — TOP 3 MODERN MOTION ANIMATION LAYOUTS
 * ========================================================================== */
interface FaqEntry {
  id: string;
  category: 'shipping' | 'payments' | 'sizing' | 'returns';
  question: { en: string; ar: string };
  answer: { en: string; ar: string };
}

const FAQ_ITEMS: FaqEntry[] = [
  {
    id: 'faq_1',
    category: 'shipping',
    question: {
      en: 'How does shipping and delivery work?',
      ar: 'كيف تتم عملية الشحن والتوصيل؟',
    },
    answer: {
      en: 'Shipping rates and delivery timelines are calculated automatically at checkout based on your city and the store’s active shipping zones.',
      ar: 'يتم احتساب تكلفة الشحن ومدة التوصيل تلقائياً عند إتمام الطلب بناءً على مدينتك ومناطق الشحن المفعلة في المتجر.',
    },
  },
  {
    id: 'faq_2',
    category: 'payments',
    question: {
      en: 'Which payment methods are accepted?',
      ar: 'ما هي طرق الدفع المتاحة؟',
    },
    answer: {
      en: 'All connected payment methods for this store are displayed securely at checkout.',
      ar: 'تظهر جميع طرق الدفع المفعلة في هذا المتجر بشكل آمن عند إتمام الطلب.',
    },
  },
  {
    id: 'faq_3',
    category: 'returns',
    question: {
      en: 'What is the return and exchange policy?',
      ar: 'ما هي سياسة الاستبدال والاسترجاع؟',
    },
    answer: {
      en: 'Please review the store’s Return & Refund Policy or reach out to customer support with your order ID for assistance.',
      ar: 'يرجى مراجعة صفحة سياسة الاستبدال والاسترجاع في المتجر أو التواصل مع خدمة العملاء برقم الطلب.',
    },
  },
  {
    id: 'faq_4',
    category: 'shipping',
    question: {
      en: 'How can I track my order?',
      ar: 'كيف يمكنني تتبع طلبي؟',
    },
    answer: {
      en: 'Open the Track Order page and enter your order number to view live fulfillment and delivery updates.',
      ar: 'افتح صفحة تتبع الطلب وأدخل رقم طلبك للاطلاع على حالة التجهيز والتوصيل بشكل فوري.',
    },
  },
];

interface LuxuryFaqSectionProps {
  config: ThemeConfig;
  locale: Locale;
  isMobilePreview: boolean;
  onSelectTemplate?: (template: FaqTemplateId) => void;
  onOpenWhatsApp?: () => void;
}

export const LuxuryFaqSection: React.FC<LuxuryFaqSectionProps> = React.memo(
  function LuxuryFaqSection({ config, locale, isMobilePreview, onSelectTemplate, onOpenWhatsApp }) {
    const faqCfg = config.faq;
    const allItems =
      faqCfg?.items && faqCfg.items.length > 0
        ? faqCfg.items.filter((i) => i.enabled)
        : FAQ_ITEMS.map((i) => ({ ...i, enabled: true }));

    const [openId, setOpenId] = useState<string>(allItems[0]?.id || 'faq_1');
    const [activeCat, setActiveCat] = useState<'all' | FaqCategoryId>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const prefersReducedMotion = useReducedMotion();
    const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;
    const deviceCfg = getActiveDeviceConfig(config, isMobilePreview);

    if (faqCfg && !faqCfg.enabled) return null;

    const layout: FaqTemplateId =
      faqCfg?.selectedTemplate === 'faq_luxury_cards'
        ? 'faq_luxury_cards'
        : faqCfg?.selectedTemplate === 'faq_minimal_showcase'
          ? 'faq_minimal_showcase'
          : 'faq_editorial_concierge';

    const filteredFaq = allItems.filter((item) => {
      if (activeCat !== 'all' && item.category !== activeCat) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        item.question.en.toLowerCase().includes(q) ||
        item.question.ar.includes(searchQuery.trim()) ||
        item.answer.en.toLowerCase().includes(q) ||
        item.answer.ar.includes(searchQuery.trim())
      );
    });

    const categories: { id: 'all' | FaqCategoryId; en: string; ar: string }[] = [
      { id: 'all', en: 'All', ar: 'الكل' },
      { id: 'shipping', en: 'Shipping', ar: 'الشحن' },
      { id: 'payments', en: 'Payments', ar: 'الدفع' },
      { id: 'sizing', en: 'Sizing', ar: 'المقاسات' },
      { id: 'returns', en: 'Returns', ar: 'الاسترجاع' },
    ];

    const kickerText =
      faqCfg?.kicker?.[locale] ||
      (locale === 'ar' ? 'الأسئلة الشائعة · خدمة الكونسيرج' : 'Atelier Concierge FAQ');
    const headingText =
      faqCfg?.heading?.[locale] ||
      (locale === 'ar' ? 'كل ما تودّين معرفته قبل الطلب' : 'Everything You Need to Know');
    const subtitleText =
      faqCfg?.subtitle?.[locale] ||
      (locale === 'ar'
        ? 'إجابات واضحة حول التوصيل السريع والتقسيط وتفصيل المقاسات.'
        : 'Clear answers on express courier delivery, installments, tailoring, and complimentary returns.');

    return (
      <section
        id="faq"
        aria-labelledby="luxury-faq-heading"
        className="perf-section w-full bg-[var(--theme-bg-secondary)]/55 py-14 sm:py-20 border-b border-[var(--theme-border)]"
      >
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          {/* Header + 3-Design Switcher */}
          <div
            className={`mb-10 flex ${
              isMobilePreview
                ? 'flex-col items-start gap-4'
                : 'flex-col md:flex-row md:items-end justify-between gap-6'
            }`}
          >
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--theme-primary)] mb-2">
                {kickerText}
              </p>
              <h2
                id="luxury-faq-heading"
                className={`font-theme-display font-semibold tracking-tight text-[var(--theme-text)] ${getHeadingScaleClass(
                  deviceCfg.textScale,
                  isMobilePreview
                )}`}
              >
                {headingText}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--theme-text-muted)]">
                {subtitleText}
              </p>
            </div>

            {onSelectTemplate && (
              <div
                role="tablist"
                aria-label={locale === 'ar' ? 'تصميم الأسئلة الشائعة' : 'FAQ layout'}
                className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-1 shrink-0"
              >
                {(
                  [
                    {
                      id: 'faq_editorial_concierge',
                      en: '01 Concierge Split',
                      ar: '01 أكورديون فاخر',
                    },
                    {
                      id: 'faq_luxury_cards',
                      en: '02 Luxury Cards',
                      ar: '02 شبكة بطاقات',
                    },
                    {
                      id: 'faq_minimal_showcase',
                      en: '03 Atelier Index',
                      ar: '03 فهرس حديث',
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={layout === item.id}
                    onClick={() => onSelectTemplate(item.id)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      layout === item.id
                        ? 'bg-[var(--theme-primary)] text-white'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {locale === 'ar' ? item.ar : item.en}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* =================================================================
           * DESIGN 01: EDITORIAL CONCIERGE SPLIT + NUMBERED HAIRLINE ACCORDION
           * =============================================================== */}
          {layout === 'faq_editorial_concierge' && (
            <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 gap-10'}`}>
              {/* Left Sticky Concierge Filter & Direct Support Panel */}
              <div className={isMobilePreview ? '' : 'lg:col-span-4'}>
                <div className="lg:sticky lg:top-24 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5 sm:p-6 space-y-5">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--theme-text-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        locale === 'ar'
                          ? 'ابحثي في الأسئلة...'
                          : 'Search shipping, Tabby, sizing...'
                      }
                      className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] ps-10 pe-3.5 text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                    />
                  </div>

                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-text-muted)] mb-2.5">
                      {locale === 'ar' ? 'تصفية حسب الموضوع' : 'Filter by Topic'}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {categories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setActiveCat(cat.id)}
                          className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                            activeCat === cat.id
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                              : 'border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                          }`}
                        >
                          {locale === 'ar' ? cat.ar : cat.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[var(--theme-border)] space-y-3">
                    <div className="flex items-start gap-2.5">
                      <HelpCircle
                        className="h-4 w-4 text-[var(--theme-primary)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
                        {locale === 'ar'
                          ? 'هل لديك استفسار حول المنتجات أو الشحن أو طلبك؟ فريق خدمة العملاء بانتظارك.'
                          : 'Have a question about our products, delivery, or your order? Our customer support team is ready to help.'}
                      </p>
                    </div>
                    {onOpenWhatsApp && (
                      <button
                        type="button"
                        onClick={onOpenWhatsApp}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--theme-primary)] px-4 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer"
                      >
                        <WhatsAppBrandIcon className="h-4 w-4" />
                        <span>
                          {locale === 'ar' ? 'تحدث مع خدمة العملاء' : 'Contact Support'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Hairline Numbered Accordion List */}
              <div
                className={`${
                  isMobilePreview ? '' : 'lg:col-span-8'
                } border-t border-[var(--theme-border)] divide-y divide-[var(--theme-border)]`}
              >
                {filteredFaq.map((item, idx) => {
                  const isOpen = openId === item.id;
                  return (
                    <div key={item.id} className="transition-colors">
                      <button
                        type="button"
                        onClick={() => setOpenId(isOpen ? '' : item.id)}
                        aria-expanded={isOpen}
                        className="flex w-full min-h-[64px] items-center justify-between gap-4 py-5 text-start cursor-pointer group"
                      >
                        <div className="flex items-baseline gap-4 min-w-0">
                          <span className="font-theme-mono text-xs font-semibold text-[var(--theme-primary)] tabular-nums shrink-0">
                            {formatNumerals(
                              String(idx + 1).padStart(2, '0'),
                              config.general.useArabicNumerals
                            )}
                          </span>
                          <span className="font-theme-display text-lg sm:text-xl font-semibold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors">
                            {item.question[locale]}
                          </span>
                        </div>
                        <motion.span
                          animate={{ rotate: isOpen ? 180 : 0 }}
                          transition={{ duration: 0.22 }}
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            isOpen
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                              : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                          }`}
                        >
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        </motion.span>
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={motionEnabled ? { height: 0, opacity: 0 } : false}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={motionEnabled ? { height: 0, opacity: 0 } : { opacity: 0 }}
                            transition={{ duration: 0.28, ease: LUXURY_EASE }}
                            className="overflow-hidden"
                          >
                            <div className="pb-6 ps-9 sm:ps-10 pe-6 text-sm leading-relaxed text-[var(--theme-text-muted)]">
                              {item.answer[locale]}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
                {filteredFaq.length === 0 && (
                  <p className="py-10 text-center text-sm text-[var(--theme-text-muted)]">
                    {locale === 'ar'
                      ? 'لا توجد نتائج مطابقة — تواصلي معنا مباشرة عبر واتساب.'
                      : 'No matching questions found — ask our Concierge directly.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
           * DESIGN 02: GLOBAL-THEME LUXURY 2-COLUMN EXPANDABLE CARD GRID
           * =============================================================== */}
          {layout === 'faq_luxury_cards' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--theme-text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      locale === 'ar'
                        ? 'ابحثي في الأسئلة الشائعة...'
                        : 'Search questions...'
                    }
                    className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] ps-10 pe-4 text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCat(cat.id)}
                      className={`min-h-[38px] rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                        activeCat === cat.id
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                          : 'border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                      }`}
                    >
                      {locale === 'ar' ? cat.ar : cat.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className={`grid grid-cols-1 ${isMobilePreview ? 'gap-4' : 'md:grid-cols-2 gap-5'}`}>
                {filteredFaq.map((item, idx) => {
                  const isOpen = openId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border bg-[var(--theme-header-bg)] p-5 sm:p-6 transition-all ${
                        isOpen
                          ? 'border-[var(--theme-primary)]/60 shadow-[0_14px_34px_-24px_rgba(36,22,26,0.25)]'
                          : 'border-[var(--theme-border)] hover:border-[var(--theme-primary)]/35'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenId(isOpen ? '' : item.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-start justify-between gap-3 text-start cursor-pointer"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <span className="block font-theme-mono text-[11px] font-semibold tracking-wider text-[var(--theme-primary)] tabular-nums">
                            {formatNumerals(
                              String(idx + 1).padStart(2, '0'),
                              config.general.useArabicNumerals
                            )}
                          </span>
                          <h3 className="font-theme-display text-lg font-semibold leading-snug text-[var(--theme-text)]">
                            {item.question[locale]}
                          </h3>
                        </div>
                        <motion.span
                          animate={{ rotate: isOpen ? 180 : 0 }}
                          transition={{ duration: 0.22 }}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--theme-border)] text-[var(--theme-text-muted)]"
                        >
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        </motion.span>
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={motionEnabled ? { height: 0, opacity: 0 } : false}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={motionEnabled ? { height: 0, opacity: 0 } : { opacity: 0 }}
                            transition={{ duration: 0.26, ease: LUXURY_EASE }}
                            className="overflow-hidden"
                          >
                            <p className="mt-4 pt-4 border-t border-[var(--theme-border)] text-xs sm:text-sm leading-relaxed text-[var(--theme-text-muted)]">
                              {item.answer[locale]}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
                {filteredFaq.length === 0 && (
                  <p className="col-span-full py-10 text-center text-sm text-[var(--theme-text-muted)]">
                    {locale === 'ar'
                      ? 'لا توجد نتائج مطابقة.'
                      : 'No matching questions found.'}
                  </p>
                )}
              </div>

              {onOpenWhatsApp && (
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] px-6 py-4">
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
                    {locale === 'ar'
                      ? 'لم تجدي إجابة سؤالك؟ تحدثي مباشرة مع فريق خدمة العملاء.'
                      : 'Still have a question? Chat directly with our concierge team.'}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenWhatsApp}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white hover:brightness-110 shrink-0 cursor-pointer"
                  >
                    <WhatsAppBrandIcon className="h-4 w-4" />
                    <span>{locale === 'ar' ? 'تواصل عبر واتساب' : 'Message Concierge'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
           * DESIGN 03: MODERN ATELIER ARCHITECTURAL INDEX (Centered Minimal Luxe)
           * =============================================================== */}
          {layout === 'faq_minimal_showcase' && (
            <div className="mx-auto max-w-4xl">
              {/* Top Minimal Filter Rail + Search */}
              <div className="mb-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-[var(--theme-border)] pb-5">
                <div className="flex flex-wrap items-center gap-4">
                  {categories.map((cat) => {
                    const active = activeCat === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCat(cat.id)}
                        className={`relative pb-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                          active
                            ? 'text-[var(--theme-primary)] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[var(--theme-primary)]'
                            : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                        }`}
                      >
                        {locale === 'ar' ? cat.ar : cat.en}
                      </button>
                    );
                  })}
                </div>

                <div className="relative sm:w-64">
                  <Search
                    className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--theme-text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={locale === 'ar' ? 'ابحثي بسرعة...' : 'Filter questions...'}
                    className="w-full min-h-[38px] rounded-lg border border-[var(--theme-border)] bg-[var(--theme-header-bg)] ps-9 pe-3 text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                </div>
              </div>

              {/* Clean Architectural Accordion Rows (Zero Layout Jitter CSS Grid) */}
              <div className="divide-y divide-[var(--theme-border)] border-b border-[var(--theme-border)]">
                {filteredFaq.map((item, idx) => {
                  const isOpen = openId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`transition-colors ${
                        isOpen ? 'bg-[var(--theme-header-bg)]/70' : 'hover:bg-[var(--theme-header-bg)]/35'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenId(isOpen ? '' : item.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-4 px-3 sm:px-5 py-5 text-start cursor-pointer"
                      >
                        <div className="flex items-baseline gap-4 min-w-0">
                          <span className="font-theme-mono text-[11px] font-semibold text-[var(--theme-primary)] tabular-nums shrink-0">
                            {formatNumerals(String(idx + 1).padStart(2, '0'), config.general.useArabicNumerals)}.
                          </span>
                          <span className="font-theme-display text-lg sm:text-[22px] font-semibold text-[var(--theme-text)] leading-snug">
                            {item.question[locale]}
                          </span>
                        </div>
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-transform duration-200 ${
                            isOpen
                              ? 'rotate-180 border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                              : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                          }`}
                        >
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </button>

                      <div
                        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <p className="px-3 sm:px-5 ps-11 sm:ps-14 pb-6 text-sm leading-relaxed text-[var(--theme-text-muted)] max-w-3xl">
                            {item.answer[locale]}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {filteredFaq.length === 0 && (
                  <p className="py-10 text-center text-sm text-[var(--theme-text-muted)]">
                    {locale === 'ar' ? 'لا توجد نتائج مطابقة.' : 'No matching questions found.'}
                  </p>
                )}
              </div>

              {onOpenWhatsApp && (
                <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 px-2">
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
                    {locale === 'ar'
                      ? 'تحتاجين مساعدة شخصية في المقاسات أو الطلبات الخاصة؟'
                      : 'Need bespoke sizing guidance or private event styling?'}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenWhatsApp}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <WhatsAppBrandIcon className="h-4 w-4" />
                    <span>{locale === 'ar' ? 'استشارة فورية عبر واتساب' : 'Speak with Concierge'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }
);
