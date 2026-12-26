import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CurrencyCode,
  HeroSlide,
  Locale,
  ProductItem,
  ThemeConfig,
} from '../../types/theme';
import { formatCurrency, formatNumerals } from '../../utils/formatters';
import {
  getActiveDeviceConfig,
  getBodyScaleClass,
  getHeroHeightClass,
  getHeroTitleScaleClass,
  getImageFitClass,
  getImagePositionClass,
} from '../../utils/responsiveStyles';

interface HeroSliderProps {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  onPrimaryAction: (slide: HeroSlide) => void;
  onSecondaryAction: (slide: HeroSlide) => void;
  onSlideImpression: (slide: HeroSlide) => void;
  onQuickAddProduct?: (product: ProductItem) => void;
  onOpenQuickView?: (product: ProductItem) => void;
}

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

export const HeroSlider: React.FC<HeroSliderProps> = React.memo(function HeroSlider({
  config,
  locale,
  currency,
  isMobilePreview,
  onPrimaryAction,
  onSecondaryAction,
  onSlideImpression,
  onQuickAddProduct,
  onOpenQuickView,
}) {
  const { hero, general, header, catalog } = config;
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = general.enableAnimations && !prefersReducedMotion;

  const activeSlides = hero.slides.filter((s) => {
    if (!s.enabled) return false;
    if (isMobilePreview && !s.showOnMobile) return false;
    if (!isMobilePreview && !s.showOnDesktop) return false;
    return true;
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState(false);
  const [hotspotOpen, setHotspotOpen] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);
  const lastTrackedSlideRef = useRef<string | null>(null);

  const slideCount = activeSlides.length;
  const safeIndex = slideCount > 0 ? ((currentIndex % slideCount) + slideCount) % slideCount : 0;
  const currentSlide = activeSlides[safeIndex];
  const isRtl = locale === 'ar';

  useEffect(() => {
    if (!currentSlide) return;
    setHotspotOpen(false);
    if (lastTrackedSlideRef.current !== currentSlide.id) {
      lastTrackedSlideRef.current = currentSlide.id;
      onSlideImpression(currentSlide);
    }
  }, [currentSlide, onSlideImpression]);

  const goToIndex = useCallback(
    (targetIdx: number) => {
      if (slideCount <= 1) return;
      const normalized = ((targetIdx % slideCount) + slideCount) % slideCount;
      setDirection(normalized >= safeIndex ? 1 : -1);
      setCurrentIndex(normalized);
    },
    [safeIndex, slideCount]
  );

  const goNext = useCallback(() => {
    if (slideCount <= 1) return;
    setDirection(1);
    setCurrentIndex((prev) => (prev + 1) % slideCount);
  }, [slideCount]);

  const goPrev = useCallback(() => {
    if (slideCount <= 1) return;
    setDirection(-1);
    setCurrentIndex((prev) => (prev - 1 + slideCount) % slideCount);
  }, [slideCount]);

  useEffect(() => {
    if (!hero.autoPlay || isPaused || hotspotOpen || slideCount <= 1 || !motionEnabled) {
      return;
    }
    const timer = window.setInterval(
      goNext,
      Math.max(2500, hero.slideDurationSeconds * 1000)
    );
    return () => window.clearInterval(timer);
  }, [
    hero.autoPlay,
    isPaused,
    hotspotOpen,
    slideCount,
    hero.slideDurationSeconds,
    motionEnabled,
    goNext,
  ]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      isRtl ? goPrev() : goNext();
    } else if (e.key === 'ArrowLeft') {
      isRtl ? goNext() : goPrev();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > 40) {
      if (delta < 0) {
        isRtl ? goPrev() : goNext();
      } else {
        isRtl ? goNext() : goPrev();
      }
    }
    touchStartX.current = null;
  };

  if (!hero.enabled || slideCount === 0 || !currentSlide) {
    return null;
  }

  /** Local Vite often SPA-falls `/images/*.jpg|webp` → HTML; giftshop absolute URL keeps pics visible. */
  const resolveSlideMediaUrl = (raw: string | null | undefined): string => {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s) || s.startsWith('data:') || s.startsWith('blob:')) {
      // Prefer JPG (webp path also fine on giftshop; jpg is safest)
      return s.replace(/flowers_slider_ai_0(\d+)\.webp(\?|$)/i, 'flowers_slider_ai_0$1.jpg$2');
    }
    if (s.startsWith('//')) return `https:${s}`;
    const pathOnly = s.startsWith('/') ? s : `/${s}`;
    // Flowers AI sliders + bouquet assets live on giftshop Hostinger
    if (/\/images\/flowers_/i.test(pathOnly) || /\/images\/hadaya_/i.test(pathOnly)) {
      return `https://giftshop-sa.com${pathOnly.replace(/\.webp(\?|$)/i, '.jpg$1')}`;
    }
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}${pathOnly}`;
    }
    return pathOnly;
  };

  const getSlideImage = (slide: HeroSlide) =>
    resolveSlideMediaUrl(
      isMobilePreview && slide.mobileImage ? slide.mobileImage : slide.desktopImage,
    );

  const markBroken = (key: string) =>
    setBrokenImages((prev) => ({ ...prev, [key]: true }));

  const CtaArrow = isRtl ? ArrowLeft : ArrowRight;
  const PrevChevron = isRtl ? ChevronRight : ChevronLeft;
  const NextChevron = isRtl ? ChevronLeft : ChevronRight;

  const deviceCfg = getActiveDeviceConfig(config, isMobilePreview);
  const slideFit = isMobilePreview
    ? currentSlide.mobileImageFit ?? deviceCfg.imageFit
    : currentSlide.desktopImageFit ?? deviceCfg.imageFit;
  const slidePos = isMobilePreview
    ? currentSlide.mobileImagePosition ?? deviceCfg.imagePosition
    : currentSlide.desktopImagePosition ?? deviceCfg.imagePosition;

  const heroImgClass = `${getImageFitClass(slideFit)} ${getImagePositionClass(slidePos)}`;
  const heroTitleClass = getHeroTitleScaleClass(deviceCfg.textScale, isMobilePreview);
  const heroBodyClass = getBodyScaleClass(deviceCfg.textScale);
  const heroStageHeightClass = getHeroHeightClass(deviceCfg.heroHeight, isMobilePreview);
  const customHeightPx = isMobilePreview
    ? hero.mobileHeightPx && hero.mobileHeightPx >= 300
      ? hero.mobileHeightPx
      : undefined
    : hero.desktopHeightPx && hero.desktopHeightPx >= 360
      ? hero.desktopHeightPx
      : undefined;

  const linkedProduct: ProductItem | undefined =
    catalog.find((p) => p.id === currentSlide.linkedProductId) ?? catalog[safeIndex % catalog.length];

  const isSlideNoShade = (slide: HeroSlide) =>
    slide.backgroundMode === 'image' || slide.overlayOpacity === 0;

  const slideShift = isRtl ? -direction : direction;

  const get3DTransition = () => {
    if (!motionEnabled) {
      return {
        initial: false as const,
        animate: { opacity: 1, x: 0, scale: 1, rotateY: 0, rotateX: 0 },
        exit: { opacity: 0 },
      };
    }
    switch (hero.transitionEffect) {
      case 'cube_3d':
        return {
          initial: { opacity: 0, x: slideShift * 72, rotateY: slideShift * 18, scale: 0.94 },
          animate: { opacity: 1, x: 0, rotateY: 0, scale: 1 },
          exit: { opacity: 0, x: slideShift * -72, rotateY: slideShift * -18, scale: 0.94 },
        };
      case 'flip_3d':
        return {
          initial: { opacity: 0, rotateX: -14, scale: 0.96, y: 24 },
          animate: { opacity: 1, rotateX: 0, scale: 1, y: 0 },
          exit: { opacity: 0, rotateX: 14, scale: 0.96, y: -24 },
        };
      case 'zoom_depth':
        return {
          initial: { opacity: 0, scale: 1.12 },
          animate: { opacity: 1, scale: 1 },
          exit: { opacity: 0, scale: 0.92 },
        };
      case 'parallax_curtain':
        return {
          initial: { opacity: 0, x: slideShift * 95, scale: 1.04 },
          animate: { opacity: 1, x: 0, scale: 1 },
          exit: { opacity: 0, x: slideShift * -45, scale: 0.98 },
        };
      case 'slide':
        return {
          initial: { opacity: 0, x: slideShift * 64 },
          animate: { opacity: 1, x: 0 },
          exit: { opacity: 0, x: slideShift * -64 },
        };
      default:
        return {
          initial: { opacity: 0, scale: 1.04 },
          animate: { opacity: 1, scale: 1 },
          exit: { opacity: 0 },
        };
    }
  };

  const renderStyledHeadline = (text: string, accent: string) => {
    const parts = text.split(/(\s&\s|\sو\s)/);
    return parts.map((part, i) =>
      part === ' & ' || part === ' و ' ? (
        <span key={i} style={{ color: accent }} className="italic font-normal">
          {part}
        </span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  };

  const triggerSlideLink = (_href: string | undefined, fallback: () => void) => {
    fallback();
  };

  const renderFallback = (slide: HeroSlide) => (
    <div
      style={{ backgroundColor: slide.backgroundColor || '#2B2118' }}
      className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2B2024] via-[#3F2A33] to-[#171215] text-white/65"
    >
      <Sparkles className="h-9 w-9 mb-3 opacity-60" aria-hidden="true" />
      <span className="font-theme-display text-2xl tracking-wider">{slide.title[locale]}</span>
    </div>
  );

  /* =========================================================================
   * DESIGN 04: TRANSPARENT NAVBAR LUXURY EDITORIAL HERO (Full-Width Warm Beige
   * & Gold Flagship Slider with 3D Motion Transitions & Full Color/BG Controls)
   * ======================================================================= */
  if (hero.selectedTemplate === 'hero_transparent_editorial') {
    const imgSrc = getSlideImage(currentSlide);
    const imgKey = `${currentSlide.id}_${imgSrc}`;
    const isBroken = brokenImages[imgKey];
    const bgMode = currentSlide.backgroundMode ?? 'image_with_tint';
    const bgColor = currentSlide.backgroundColor || '#2B2118';
    const overlayColor = currentSlide.overlayColor || '#2B1F16';
    const overlayOpacity =
      bgMode === 'image'
        ? 0
        : typeof currentSlide.overlayOpacity === 'number'
          ? Math.max(0, Math.min(95, currentSlide.overlayOpacity)) / 100
          : 0.48;
    const isLightNoShade = bgMode === 'image' || overlayOpacity === 0;
    const textColor = currentSlide.textColor || (isLightNoShade ? '#1B100A' : '#FFFDF9');
    const accentColor = currentSlide.accentColor || (isLightNoShade ? '#7A4424' : '#DDB677');
    const primaryBtnBg = currentSlide.primaryButtonBg || (isLightNoShade ? '#23140D' : '#DDB677');
    const primaryBtnText = currentSlide.primaryButtonText || (isLightNoShade ? '#FFFDF9' : '#1A1410');
    const transitionMotion = get3DTransition();

    return (
      <section
        id="hero"
        aria-roledescription="carousel"
        aria-label={
          locale === 'ar' ? 'سلايدر الفخامة بعرض كامل وشفاف' : 'Transparent Editorial Luxury Slider'
        }
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => hero.pauseOnHover && setIsPaused(true)}
        onMouseLeave={() => hero.pauseOnHover && setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{
          minHeight: customHeightPx
            ? `${isMobilePreview ? Math.min(customHeightPx, 460) : Math.min(customHeightPx, 640)}px`
            : isMobilePreview
              ? '420px'
              : '600px',
          backgroundColor: bgColor,
          perspective: '1200px',
        }}
        className="relative w-full overflow-hidden focus:outline-none flex items-center"
      >
        {/* 3D Animated Full-Bleed Background Stage */}
        <AnimatePresence initial={false} mode="sync">
          <motion.div
            key={`ed4_bg_${currentSlide.id}_${hero.transitionEffect}`}
            initial={transitionMotion.initial}
            animate={transitionMotion.animate}
            exit={transitionMotion.exit}
            transition={{ duration: 0.72, ease: LUXURY_EASE }}
            style={{
              backgroundColor: bgColor,
              transformStyle: 'preserve-3d',
            }}
            className="absolute inset-0"
          >
            {bgMode !== 'color' && !isBroken && imgSrc ? (
              <img
                src={imgSrc}
                alt={currentSlide.imageAlt[locale]}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const el = e.currentTarget;
                  const src = String(el.src || '');
                  if (/\.webp(\?|$)/i.test(src)) {
                    el.src = src.replace(/\.webp(\?|$)/i, '.jpg$1');
                    return;
                  }
                  markBroken(imgKey);
                }}
                loading={hero.preloadFirstSlide && safeIndex === 0 ? 'eager' : 'lazy'}
                fetchPriority={hero.preloadFirstSlide && safeIndex === 0 ? 'high' : 'auto'}
                decoding="async"
                className={`h-full w-full ${heroImgClass}`}
              />
            ) : bgMode === 'color' ? (
              <div
                aria-hidden="true"
                style={{
                  background: `radial-gradient(circle at 78% 35%, ${accentColor}38 0%, ${bgColor} 62%)`,
                }}
                className="h-full w-full"
              />
            ) : (
              renderFallback(currentSlide)
            )}

            {/* Editorial Directional Legibility Scrim — completely omitted when overlayOpacity === 0 / pure image mode */}
            {bgMode !== 'color' && !isLightNoShade && (
              <>
                <div
                  aria-hidden="true"
                  style={{
                    background: isRtl
                      ? `linear-gradient(270deg, ${overlayColor} 0%, ${overlayColor}E0 46%, ${overlayColor}55 82%, transparent 100%)`
                      : `linear-gradient(90deg, ${overlayColor} 0%, ${overlayColor}E0 46%, ${overlayColor}55 82%, transparent 100%)`,
                    opacity: Math.min(0.95, overlayOpacity + 0.36),
                  }}
                  className="pointer-events-none absolute inset-0"
                />
                {/* Mobile Full-Width Soft Readability Veil so text never washes out on dark-overlay heroes */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/68 via-black/48 to-black/38 sm:hidden"
                />
                {/* Top Scrim for Transparent Navbar Clarity */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/55 via-black/22 to-transparent"
                />
                {/* Bottom Scrim for Carousel Indicator Clarity */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/50 to-transparent"
                />
              </>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Outer Circular Translucent Arrows (Left / Right) */}
        {hero.showArrows && slideCount > 1 && !isMobilePreview && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label={locale === 'ar' ? 'الشريحة السابقة' : 'Previous slide'}
              className={`hidden sm:inline-flex absolute start-4 sm:start-6 top-1/2 -translate-y-1/2 z-20 h-11 w-11 items-center justify-center rounded-full backdrop-blur-md transition-all hover:scale-105 cursor-pointer ${
                isLightNoShade
                  ? 'bg-white/75 text-[#1B100A] hover:bg-white'
                  : 'border border-white/40 bg-black/20 text-white hover:bg-black/40'
              }`}
            >
              <PrevChevron className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={locale === 'ar' ? 'الشريحة التالية' : 'Next slide'}
              className={`hidden sm:inline-flex absolute end-4 sm:end-6 top-1/2 -translate-y-1/2 z-20 h-11 w-11 items-center justify-center rounded-full backdrop-blur-md transition-all hover:scale-105 cursor-pointer ${
                isLightNoShade
                  ? 'bg-white/75 text-[#1B100A] hover:bg-white'
                  : 'border border-white/40 bg-black/20 text-white hover:bg-black/40'
              }`}
            >
              <NextChevron className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}

        {/* Foreground Editorial Copy + Buttons */}
        <div
          dir={isRtl ? 'ltr' : undefined}
          className={`relative z-10 mx-auto w-full max-w-[1380px] ${
            isMobilePreview
              ? 'px-5 pt-24 pb-16'
              : 'px-5 sm:px-16 lg:px-24 pt-24 sm:pt-28 pb-20'
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`ed4_copy_${currentSlide.id}`}
              initial={motionEnabled ? { opacity: 0, y: 20 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: -12 } : undefined}
              transition={{ duration: 0.5, ease: LUXURY_EASE }}
              style={{ color: textColor }}
              dir={isRtl ? 'rtl' : undefined}
              className={`${isMobilePreview ? 'max-w-full' : 'max-w-xl'} ${
                isRtl ? 'max-sm:max-w-[min(100%,18rem)] sm:max-lg:max-w-[min(100%,22rem)]' : ''
              }`}
            >
              {/* Gold Hairline + Kicker */}
              <div className="mb-4 flex items-center gap-3">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: accentColor }}
                  className="h-[1.5px] w-8 shrink-0"
                />
                <p
                  style={{ color: accentColor }}
                  className="text-[11px] sm:text-xs font-medium tracking-[0.14em] uppercase"
                >
                  {currentSlide.kicker[locale]}
                </p>
              </div>

              {/* Grand Serif Editorial Headline */}
              <h1
                className={`font-theme-display font-semibold leading-[1.12] sm:leading-[1.06] tracking-tight mb-4 ${
                  isLightNoShade ? '' : 'drop-shadow-xs'
                } ${heroTitleClass}`}
              >
                {renderStyledHeadline(currentSlide.title[locale], accentColor)}
              </h1>

              {/* Subtitle */}
              <p
                className={`${heroBodyClass} leading-relaxed ${isLightNoShade ? 'font-medium opacity-95' : 'opacity-90'} max-w-md mb-7`}
              >
                {currentSlide.subtitle[locale]}
              </p>

              {/* Warm Gold Primary Pill CTA + Secondary Pill CTA */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    triggerSlideLink(currentSlide.ctaHref, () => onPrimaryAction(currentSlide))
                  }
                  style={{
                    backgroundColor:
                      currentSlide.buttonStyle === 'outline' ? 'transparent' : primaryBtnBg,
                    color:
                      currentSlide.buttonStyle === 'outline' ? textColor : primaryBtnText,
                    borderColor: isLightNoShade ? 'transparent' : primaryBtnBg,
                  }}
                  className={`inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 sm:px-7 text-xs sm:text-sm font-semibold transition-all hover:brightness-105 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap ${
                    isLightNoShade ? 'border-0 shadow-none' : 'border shadow-[0_14px_30px_-10px_rgba(0,0,0,0.45)]'
                  }`}
                >
                  <span>{currentSlide.ctaText[locale]}</span>
                  <CtaArrow className="h-4 w-4" aria-hidden="true" />
                </button>

                {currentSlide.secondaryCtaText[locale]?.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      triggerSlideLink(currentSlide.secondaryCtaHref, () =>
                        onSecondaryAction(currentSlide)
                      )
                    }
                    style={{
                      color: textColor,
                      borderColor: isLightNoShade ? 'transparent' : 'rgba(255,255,255,0.55)',
                    }}
                    className={`inline-flex min-h-[46px] items-center gap-2 rounded-full backdrop-blur-md px-6 text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      isLightNoShade
                        ? 'border-0 bg-white/75 hover:bg-white shadow-none'
                        : 'border bg-white/10 hover:bg-white/20'
                    }`}
                  >
                    <span>{currentSlide.secondaryCtaText[locale]}</span>
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom-Left Elongated Active Progress Bar + Carousel Dots */}
        {hero.showDots && slideCount > 1 && (
          <div
            className={`absolute bottom-5 sm:bottom-7 start-5 sm:start-10 lg:start-14 z-20 flex items-center gap-2.5`}
          >
            {activeSlides.map((s, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  aria-label={`Slide ${idx + 1}: ${s.title[locale]}`}
                  aria-current={active ? 'true' : undefined}
                  style={{
                    backgroundColor: active
                      ? isLightNoShade
                        ? textColor
                        : '#FFFFFF'
                      : idx === (safeIndex + 1) % slideCount
                        ? accentColor
                        : isLightNoShade
                          ? 'rgba(27,16,10,0.32)'
                          : 'rgba(255,255,255,0.48)',
                  }}
                  className={`transition-all duration-300 rounded-full cursor-pointer ${
                    active ? 'h-[2.5px] w-14 sm:w-16' : 'h-2 w-2 hover:scale-125'
                  }`}
                />
              );
            })}
            {isMobilePreview && hero.showArrows && (
              <div className="ms-3 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm cursor-pointer ${
                    isLightNoShade
                      ? 'bg-white/75 text-[#1B100A]'
                      : 'border border-white/40 bg-black/25 text-white'
                  }`}
                >
                  <PrevChevron className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm cursor-pointer ${
                    isLightNoShade
                      ? 'bg-white/75 text-[#1B100A]'
                      : 'border border-white/40 bg-black/25 text-white'
                  }`}
                >
                  <NextChevron className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  /* =========================================================================
   * DESIGN 01: ENHANCED LAYERED GLASS SLIDER (Desktop Full-Stage + Mobile
   * Unobstructed Split-Sheet Glass Architecture)
   * ======================================================================= */
  if (hero.selectedTemplate === 'hero_layered_glass') {
    const isMerged = header.mergeWithHero && !isMobilePreview;
    const imgSrc = getSlideImage(currentSlide);
    const imgKey = `${currentSlide.id}_${imgSrc}`;
    const isBroken = brokenImages[imgKey];

    return (
      <section
        id="hero"
        aria-roledescription="carousel"
        aria-label={locale === 'ar' ? 'السلايدر الزجاجي الفاخر' : 'Layered Glass Luxury Slider'}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => hero.pauseOnHover && setIsPaused(true)}
        onMouseLeave={() => hero.pauseOnHover && setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`w-full bg-[var(--theme-bg)] focus:outline-none ${
          isMerged ? '' : 'py-3 sm:py-6'
        }`}
      >
        <div
          className={
            isMerged ? 'w-full' : 'mx-auto max-w-[1400px] px-3 sm:px-6 lg:px-8'
          }
        >
          {/* MOBILE-FIRST DEDICATED SPLIT-SHEET LAYERED GLASS LAYOUT (< md or Mobile Preview) */}
          <div className={isMobilePreview ? 'block' : 'block md:hidden'}>
            <div
              style={{ backgroundColor: currentSlide.backgroundColor || undefined }}
              className="relative overflow-hidden rounded-[22px] bg-[#E8DCCF] dark:bg-[#191518] shadow-[0_22px_55px_-22px_rgba(36,22,26,0.3)]"
            >
              {/* Top Unobstructed Editorial Photography Frame — landscape-balanced so wide banners never slice off on mobile */}
              <div
                style={{
                  perspective: '1100px',
                }}
                className="relative aspect-[16/10] sm:aspect-[16/9] min-h-[220px] max-h-[340px] w-full overflow-hidden"
              >
                <AnimatePresence initial={false} mode="sync">
                  <motion.div
                    key={`mob_img_${currentSlide.id}_${hero.transitionEffect}`}
                    initial={get3DTransition().initial}
                    animate={get3DTransition().animate}
                    exit={get3DTransition().exit}
                    transition={{ duration: 0.65, ease: LUXURY_EASE }}
                    style={{
                      backgroundColor: currentSlide.backgroundColor || undefined,
                      transformStyle: 'preserve-3d',
                    }}
                    className="absolute inset-0"
                  >
                    {currentSlide.backgroundMode === 'color' ? (
                      <div
                        aria-hidden="true"
                        style={{
                          background: `radial-gradient(circle at 70% 35%, ${currentSlide.accentColor || '#DDB677'}40 0%, ${currentSlide.backgroundColor || '#2B2118'} 65%)`,
                        }}
                        className="h-full w-full"
                      />
                    ) : !isBroken && imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={currentSlide.imageAlt[locale]}
                        referrerPolicy="no-referrer"
                        loading={safeIndex === 0 && hero.preloadFirstSlide ? 'eager' : 'lazy'}
                        onError={() => markBroken(imgKey)}
                        className={`h-full w-full ${heroImgClass} ${
                          isRtl ? '-scale-x-100' : ''
                        }`}
                      />
                    ) : (
                      renderFallback(currentSlide)
                    )}
                    {!isSlideNoShade(currentSlide) && currentSlide.backgroundMode !== 'color' && (
                      <div
                        style={
                          currentSlide.overlayColor
                            ? {
                                backgroundColor: currentSlide.overlayColor,
                                opacity:
                                  typeof currentSlide.overlayOpacity === 'number'
                                    ? Math.max(0, Math.min(90, currentSlide.overlayOpacity)) / 100
                                    : 0.25,
                              }
                            : undefined
                        }
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15"
                      />
                    )}
                  </motion.div>
                </AnimatePresence>

                {/* Top Minimal Location Line & Slide Counter */}
                <div
                  className={`absolute top-3.5 inset-x-4 z-20 flex items-center justify-between text-[11px] ${
                    isSlideNoShade(currentSlide) ? 'text-[#1B100A]' : 'text-white/95'
                  }`}
                >
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      isSlideNoShade(currentSlide)
                        ? 'rounded-full bg-white/80 backdrop-blur-sm px-2.5 py-0.5'
                        : 'drop-shadow-sm'
                    }`}
                  >
                    <MapPin className="h-3 w-3 opacity-85" aria-hidden="true" />
                    <span>
                      {currentSlide.locationLabel
                        ? currentSlide.locationLabel[locale]
                        : currentSlide.kicker[locale]}
                    </span>
                  </span>
                  <span
                    className={`font-theme-mono tabular-nums backdrop-blur-sm px-2 py-0.5 rounded-full ${
                      isSlideNoShade(currentSlide)
                        ? 'bg-white/80 text-[#1B100A]'
                        : 'bg-black/35 text-white'
                    }`}
                  >
                    {formatNumerals(String(safeIndex + 1).padStart(2, '0'), general.useArabicNumerals)}
                    {' / '}
                    {formatNumerals(String(slideCount).padStart(2, '0'), general.useArabicNumerals)}
                  </span>
                </div>

                {/* Floating Compact Mobile Arrows */}
                {hero.showArrows && slideCount > 1 && (
                  <div className="absolute bottom-14 end-3.5 z-20 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label={locale === 'ar' ? 'الشريحة السابقة' : 'Previous slide'}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#24181D] shadow-md backdrop-blur-sm cursor-pointer"
                    >
                      <PrevChevron className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label={locale === 'ar' ? 'الشريحة التالية' : 'Next slide'}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#24181D] shadow-md backdrop-blur-sm cursor-pointer"
                    >
                      <NextChevron className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {/* Overlapping Frosted Glass Sheet Below Model */}
              <div className="relative z-20 -mt-10 px-3 pb-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`mob_glass_${currentSlide.id}_${locale}`}
                    initial={motionEnabled ? { opacity: 0, y: 12 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.4, ease: LUXURY_EASE }}
                    className="rounded-[18px] border border-white/80 dark:border-white/15 bg-[#FAF6F1]/96 dark:bg-[#191518]/96 p-5 shadow-xl text-[#24181D] dark:text-[#F7F3EE]"
                  >
                    <p className="text-[11px] font-medium tracking-[0.1em] text-[var(--theme-primary)] mb-1.5">
                      {formatNumerals(currentSlide.kicker[locale], general.useArabicNumerals)}
                    </p>
                    <h1
                      className={`font-theme-display ${heroTitleClass} font-semibold leading-[1.1] text-[#24181D] dark:text-white mb-2`}
                      style={{ textWrap: 'balance' }}
                    >
                      {currentSlide.title[locale]}
                    </h1>
                    <p className={`${heroBodyClass} leading-relaxed text-[#524349] dark:text-white/75 mb-3 line-clamp-2`}>
                      {formatNumerals(currentSlide.subtitle[locale], general.useArabicNumerals)}
                    </p>
                    <p className="font-theme-mono text-[11px] font-semibold text-[var(--theme-primary)] tabular-nums mb-4">
                      {formatNumerals(currentSlide.priceHook[locale], general.useArabicNumerals)}
                    </p>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onPrimaryAction(currentSlide)}
                        className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white shadow-md hover:brightness-110 cursor-pointer"
                      >
                        <span>{currentSlide.ctaText[locale]}</span>
                        <CtaArrow className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSecondaryAction(currentSlide)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--theme-border)] px-4 text-xs font-medium text-[#24181D] dark:text-white hover:bg-black/5 cursor-pointer whitespace-nowrap"
                      >
                        {currentSlide.secondaryCtaText[locale]}
                      </button>
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Mobile Dots Bar */}
                {hero.showDots && slideCount > 1 && (
                  <div className="mt-3.5 flex items-center justify-center gap-2">
                    {activeSlides.map((slide, idx) => (
                      <button
                        key={`mob_dot_${slide.id}`}
                        type="button"
                        onClick={() => goToIndex(idx)}
                        aria-label={`Slide ${idx + 1}`}
                        className="py-1 cursor-pointer"
                      >
                        <span
                          className={`block h-1.5 rounded-full transition-all duration-300 ${
                            idx === safeIndex
                              ? 'w-7 bg-[var(--theme-primary)]'
                              : 'w-2 bg-[#24181D]/25 dark:bg-white/30'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* DESKTOP & TABLET ELEVATED LAYERED GLASS CINEMA STAGE (>= md) */}
          <div className={isMobilePreview ? 'hidden' : 'hidden md:block'}>
            <div
              style={{
                minHeight: customHeightPx ? `${customHeightPx}px` : undefined,
                backgroundColor: currentSlide.backgroundColor || undefined,
                perspective: '1200px',
              }}
              className={`relative w-full overflow-hidden bg-[#E9DDD1] dark:bg-[#191518] ${
                isMerged
                  ? 'min-h-[650px] lg:min-h-[720px]'
                  : 'min-h-[590px] lg:min-h-[660px] rounded-[26px] shadow-[0_32px_80px_-28px_rgba(36,22,26,0.32)] ring-1 ring-black/5 dark:ring-white/10'
              }`}
            >
              {/* Animated Saudi Couture Background Layer */}
              <AnimatePresence initial={false} mode="sync" custom={slideShift}>
                <motion.div
                  key={`${currentSlide.id}_${hero.transitionEffect}`}
                  custom={slideShift}
                  initial={get3DTransition().initial}
                  animate={get3DTransition().animate}
                  exit={get3DTransition().exit}
                  transition={{ duration: motionEnabled ? 0.72 : 0, ease: LUXURY_EASE }}
                  style={{
                    backgroundColor: currentSlide.backgroundColor || undefined,
                    transformStyle: 'preserve-3d',
                  }}
                  className="absolute inset-0"
                >
                  {currentSlide.backgroundMode === 'color' ? (
                    <div
                      aria-hidden="true"
                      style={{
                        background: `radial-gradient(circle at 75% 40%, ${currentSlide.accentColor || '#DDB677'}42 0%, ${currentSlide.backgroundColor || '#2B2118'} 64%)`,
                      }}
                      className="h-full w-full"
                    />
                  ) : !isBroken && imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={currentSlide.imageAlt[locale]}
                      referrerPolicy="no-referrer"
                      loading={safeIndex === 0 && hero.preloadFirstSlide ? 'eager' : 'lazy'}
                      fetchPriority={safeIndex === 0 ? 'high' : 'auto'}
                      onError={() => markBroken(imgKey)}
                      className={`h-full w-full ${heroImgClass} ${
                        isRtl ? '-scale-x-100' : ''
                      }`}
                    />
                  ) : (
                    renderFallback(currentSlide)
                  )}
                  {!isSlideNoShade(currentSlide) && currentSlide.backgroundMode !== 'color' && (
                    <div
                      style={
                        currentSlide.overlayColor
                          ? {
                              backgroundColor: currentSlide.overlayColor,
                              opacity:
                                typeof currentSlide.overlayOpacity === 'number'
                                  ? Math.max(0, Math.min(90, currentSlide.overlayOpacity)) / 100
                                  : 0.25,
                            }
                          : undefined
                      }
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/42 via-transparent to-black/12"
                    />
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Top-Right Architectural Location Stamp */}
              {currentSlide.locationLabel && (
                <motion.div
                  key={`loc_${currentSlide.id}`}
                  initial={motionEnabled ? { opacity: 0, y: -8 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: LUXURY_EASE }}
                  className={`absolute ${
                    isMerged ? 'top-24' : 'top-6'
                  } end-6 z-20 inline-flex items-center gap-2 rounded-full backdrop-blur-md px-3.5 py-1.5 text-[11px] font-medium ${
                    isSlideNoShade(currentSlide)
                      ? 'bg-white/80 text-[#1B100A]'
                      : 'bg-black/32 text-white/95 border border-white/15'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5 opacity-85" aria-hidden="true" />
                  <span>{currentSlide.locationLabel[locale]}</span>
                </motion.div>
              )}

              {/* Specular Frosted Glass Editorial Card */}
              <div
                className={`relative z-20 flex h-full items-center ${
                  isMerged ? 'pt-28 pb-16 min-h-[650px] lg:min-h-[720px]' : 'py-16 min-h-[590px] lg:min-h-[660px]'
                } px-14 lg:px-20`}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`glass_${currentSlide.id}_${locale}`}
                    initial={motionEnabled ? { opacity: 0, y: 20, scale: 0.98 } : false}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={motionEnabled ? { opacity: 0, y: -12, scale: 0.99 } : { opacity: 0 }}
                    transition={{ duration: 0.52, ease: LUXURY_EASE }}
                    aria-live="polite"
                    className="relative w-full max-w-[460px] rounded-[22px] border border-white/80 dark:border-white/15 bg-[#FAF6F1]/95 dark:bg-[#171316]/94 p-9 lg:p-10 shadow-[0_24px_60px_-20px_rgba(32,18,22,0.28)] text-[#24181D] dark:text-[#F7F3EE]"
                  >
                    {/* Delicate Inner Specular Top Rim */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-8 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/90 to-transparent"
                    />

                    {/* Card Header: Kicker + Editorial Counter */}
                    <motion.div
                      initial={motionEnabled ? { opacity: 0, x: isRtl ? 10 : -10 } : false}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.42, delay: 0.06, ease: LUXURY_EASE }}
                      className="flex items-center justify-between gap-3 mb-5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className="h-[1px] w-6 bg-[var(--theme-primary)] shrink-0"
                        />
                        <p className="text-xs font-medium tracking-[0.08em] text-[#5A454E] dark:text-white/75 truncate">
                          {formatNumerals(currentSlide.kicker[locale], general.useArabicNumerals)}
                        </p>
                      </div>
                      <span className="font-theme-mono text-[11px] text-[#6B575F] dark:text-white/60 tabular-nums shrink-0">
                        {formatNumerals(String(safeIndex + 1).padStart(2, '0'), general.useArabicNumerals)}
                        {' / '}
                        {formatNumerals(String(slideCount).padStart(2, '0'), general.useArabicNumerals)}
                      </span>
                    </motion.div>

                    {/* Display Serif Headline */}
                    <motion.h1
                      initial={motionEnabled ? { opacity: 0, y: 14 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: 0.12, ease: LUXURY_EASE }}
                      className={`font-theme-display ${heroTitleClass} font-semibold leading-[1.06] tracking-tight text-[#24181D] dark:text-white mb-4`}
                      style={{ textWrap: 'balance' }}
                    >
                      {currentSlide.title[locale]}
                    </motion.h1>

                    {/* Editorial Body Copy */}
                    <motion.p
                      initial={motionEnabled ? { opacity: 0, y: 10 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.48, delay: 0.18, ease: LUXURY_EASE }}
                      className={`${heroBodyClass} leading-relaxed text-[#4D3D43] dark:text-white/80 mb-5`}
                    >
                      {formatNumerals(currentSlide.subtitle[locale], general.useArabicNumerals)}
                    </motion.p>

                    {/* SAR Price / Installment Hook */}
                    <motion.p
                      initial={motionEnabled ? { opacity: 0 } : false}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.45, delay: 0.24 }}
                      className="font-theme-mono text-xs font-semibold text-[var(--theme-primary)] tabular-nums mb-7"
                    >
                      {formatNumerals(currentSlide.priceHook[locale], general.useArabicNumerals)}
                    </motion.p>

                    {/* Magnetic CTA Row */}
                    <motion.div
                      initial={motionEnabled ? { opacity: 0, y: 8 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, delay: 0.28, ease: LUXURY_EASE }}
                      className="flex flex-wrap items-center gap-3.5"
                    >
                      <motion.button
                        type="button"
                        whileHover={motionEnabled ? { y: -2 } : undefined}
                        whileTap={motionEnabled ? { scale: 0.97 } : undefined}
                        onClick={() => onPrimaryAction(currentSlide)}
                        className={`group inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full px-7 py-2.5 text-sm font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                          currentSlide.buttonStyle === 'outline'
                            ? 'border border-[#24181D] dark:border-white text-[#24181D] dark:text-white hover:bg-[var(--theme-primary)] hover:border-[var(--theme-primary)] hover:text-white'
                            : 'bg-[var(--theme-primary)] text-white shadow-[0_12px_26px_-8px_rgba(89,51,66,0.55)] hover:brightness-110'
                        }`}
                      >
                        <span>{currentSlide.ctaText[locale]}</span>
                        <CtaArrow
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 rtl:group-hover:-translate-x-1"
                          aria-hidden="true"
                        />
                      </motion.button>

                      <button
                        type="button"
                        onClick={() => onSecondaryAction(currentSlide)}
                        className="inline-flex min-h-[44px] items-center justify-center px-3 py-2 text-sm font-medium text-[#3C2B32] dark:text-white/85 underline-offset-4 hover:text-[var(--theme-primary)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {currentSlide.secondaryCtaText[locale]}
                      </button>
                    </motion.div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Interactive Shoppable Hotspot Pin */}
              {hero.showHotspots && linkedProduct && (
                <div className="absolute top-[48%] end-[23%] z-25">
                  <motion.button
                    type="button"
                    whileHover={motionEnabled ? { scale: 1.1 } : undefined}
                    whileTap={motionEnabled ? { scale: 0.94 } : undefined}
                    onClick={() => setHotspotOpen((prev) => !prev)}
                    aria-expanded={hotspotOpen}
                    aria-label={
                      locale === 'ar'
                        ? `عرض تفاصيل ${linkedProduct.title.ar}`
                        : `Inspect featured piece: ${linkedProduct.title.en}`
                    }
                    className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#24181D] shadow-xl ring-4 ring-white/35 transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
                  >
                    <motion.span
                      animate={{ rotate: hotspotOpen ? 45 : 0 }}
                      transition={{ duration: 0.22 }}
                      className="flex items-center justify-center"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </motion.span>
                  </motion.button>

                  <AnimatePresence>
                    {hotspotOpen && (
                      <motion.div
                        initial={motionEnabled ? { opacity: 0, y: 10, scale: 0.95 } : false}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={motionEnabled ? { opacity: 0, y: 8, scale: 0.96 } : { opacity: 0 }}
                        transition={{ duration: 0.24, ease: LUXURY_EASE }}
                        className="absolute top-12 end-0 w-72 rounded-xl border border-white/75 dark:border-white/15 bg-white/96 dark:bg-[#191518]/96 backdrop-blur-xl p-3.5 shadow-2xl text-[#24181D] dark:text-[#F7F3EE]"
                      >
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <span className="text-[11px] font-medium text-[var(--theme-text-muted)]">
                            {linkedProduct.categoryLabel[locale]}
                          </span>
                          <button
                            type="button"
                            onClick={() => setHotspotOpen(false)}
                            aria-label="Close hotspot card"
                            className="p-0.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenQuickView?.(linkedProduct)}
                            className="h-18 w-14 shrink-0 overflow-hidden rounded-lg bg-[var(--theme-bg-secondary)] cursor-pointer"
                          >
                            <img
                              src={linkedProduct.primaryImage}
                              alt={linkedProduct.title[locale]}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          </button>
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => onOpenQuickView?.(linkedProduct)}
                              className="text-xs font-semibold text-start hover:underline line-clamp-2 cursor-pointer"
                            >
                              {linkedProduct.title[locale]}
                            </button>
                            <p className="font-theme-mono text-xs font-semibold text-[var(--theme-primary)] tabular-nums mt-1">
                              {formatCurrency(
                                linkedProduct.priceSar,
                                currency,
                                locale,
                                general.useArabicNumerals
                              )}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                onQuickAddProduct?.(linkedProduct);
                                setHotspotOpen(false);
                              }}
                              className="mt-2 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-[var(--theme-primary)] px-3 text-[11px] font-semibold text-white hover:brightness-110 cursor-pointer"
                            >
                              <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                              <span>{locale === 'ar' ? 'أضف للحقيبة' : 'Add to Cart'}</span>
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Circular White Edge Arrows */}
              {hero.showArrows && slideCount > 1 && (
                <>
                  <motion.button
                    type="button"
                    whileHover={motionEnabled ? { scale: 1.08 } : undefined}
                    whileTap={motionEnabled ? { scale: 0.93 } : undefined}
                    onClick={goPrev}
                    aria-label={locale === 'ar' ? 'الشريحة السابقة' : 'Previous slide'}
                    className="inline-flex absolute start-5 top-1/2 -translate-y-1/2 z-30 h-11 w-11 items-center justify-center rounded-full bg-white/94 dark:bg-[#1E191D]/90 text-[#24181D] dark:text-white shadow-xl backdrop-blur-sm transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
                  >
                    <PrevChevron className="h-5 w-5" aria-hidden="true" />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={motionEnabled ? { scale: 1.08 } : undefined}
                    whileTap={motionEnabled ? { scale: 0.93 } : undefined}
                    onClick={goNext}
                    aria-label={locale === 'ar' ? 'الشريحة التالية' : 'Next slide'}
                    className="inline-flex absolute end-5 top-1/2 -translate-y-1/2 z-30 h-11 w-11 items-center justify-center rounded-full bg-white/94 dark:bg-[#1E191D]/90 text-[#24181D] dark:text-white shadow-xl backdrop-blur-sm transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
                  >
                    <NextChevron className="h-5 w-5" aria-hidden="true" />
                  </motion.button>
                </>
              )}

              {/* Bottom Centered Animated Progress Dots */}
              {hero.showDots && slideCount > 1 && (
                <div
                  className="absolute inset-x-0 bottom-5 z-30 flex items-center justify-center gap-2"
                  role="tablist"
                  aria-label="Slides"
                >
                  {activeSlides.map((slide, idx) => {
                    const isActive = idx === safeIndex;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`${locale === 'ar' ? 'الشريحة' : 'Slide'} ${idx + 1}`}
                        onClick={() => goToIndex(idx)}
                        className="p-1.5 cursor-pointer"
                      >
                        <span
                          className={`relative block h-2 overflow-hidden rounded-full transition-all duration-300 ${
                            isActive ? 'w-8 bg-white/40' : 'w-2 bg-white/65 hover:bg-white/95'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              key={`dot_progress_${safeIndex}_${hero.autoPlay}_${isPaused}`}
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{
                                duration:
                                  hero.autoPlay && !isPaused && !hotspotOpen && motionEnabled
                                    ? hero.slideDurationSeconds
                                    : 0.3,
                                ease: 'linear',
                              }}
                              style={{ transformOrigin: isRtl ? 'right' : 'left' }}
                              className="absolute inset-0 bg-white rounded-full"
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* =========================================================================
   * DESIGN 02: REDESIGNED ATELIER SPLIT + 3D FANNED CARD DECK SLIDER
   * Balanced 12-column luxury editorial stage on desktop + clean swipeable
   * 3D stacked card deck above crisp typography on mobile.
   * ======================================================================= */
  if (hero.selectedTemplate === 'hero_stacked_cards') {
    const visibleDepth = Math.min(slideCount, 4);

    return (
      <section
        id="hero"
        aria-roledescription="carousel"
        aria-label={locale === 'ar' ? 'سلايدر الأتيليه ثلاثي الأبعاد' : 'Atelier 3D Card Deck Slider'}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => hero.pauseOnHover && setIsPaused(true)}
        onMouseLeave={() => hero.pauseOnHover && setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{ backgroundColor: currentSlide.backgroundMode === 'color' ? currentSlide.backgroundColor : undefined }}
        className="w-full bg-[var(--theme-bg-secondary)] border-b border-[var(--theme-border)] py-7 sm:py-12 lg:py-16 overflow-hidden focus:outline-none"
      >
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          <div
            className={`grid grid-cols-1 ${
              isMobilePreview ? 'gap-7' : 'lg:grid-cols-12 items-center gap-8 lg:gap-12'
            }`}
          >
            {/* RIGHT ON DESKTOP / TOP ON MOBILE: Sculptural 3D Fanned Card Deck */}
            <div
              className={`${
                isMobilePreview
                  ? 'order-1'
                  : 'order-1 lg:order-2 lg:col-span-7'
              } relative`}
            >
              <div
                className={`relative mx-auto w-full ${
                  isMobilePreview
                    ? 'aspect-[16/10] min-h-[220px] max-h-[300px]'
                    : 'aspect-[16/10] sm:aspect-[16/10] min-h-[250px] sm:min-h-[340px] lg:min-h-[400px] max-h-[460px]'
                }`}
              >
                {activeSlides.map((slide, idx) => {
                  const offset = (idx - safeIndex + slideCount) % slideCount;
                  const isFront = offset === 0;
                  const isVisible = offset < visibleDepth;
                  const imgSrc = getSlideImage(slide);
                  const imgKey = `deck_${slide.id}_${imgSrc}`;
                  const isBroken = brokenImages[imgKey];
                  const noShade = isSlideNoShade(slide);

                  const dirMultiplier = isRtl ? -1 : 1;
                  const xStep = isMobilePreview ? 14 : 28;
                  const xOffset = isVisible ? offset * xStep * dirMultiplier : (visibleDepth - 1) * xStep * dirMultiplier;
                  const yOffset = isVisible ? offset * 8 : 22;
                  const rotDeg = isVisible ? offset * 1.8 * dirMultiplier : 5 * dirMultiplier;
                  const scaleVal = isVisible ? 1 - offset * 0.055 : 0.8;
                  const opacityVal = isVisible ? (isFront ? 1 : Math.max(0.75, 1 - offset * 0.12)) : 0;

                  return (
                    <motion.div
                      key={slide.id}
                      initial={false}
                      animate={{
                        x: xOffset,
                        y: yOffset,
                        rotate: rotDeg,
                        scale: scaleVal,
                        opacity: opacityVal,
                        zIndex: slideCount - offset,
                      }}
                      whileHover={
                        !isFront && isVisible && motionEnabled
                          ? { x: xOffset + 10 * dirMultiplier, scale: scaleVal + 0.02 }
                          : undefined
                      }
                      transition={
                        motionEnabled
                          ? { type: 'spring', stiffness: 240, damping: 26, mass: 0.9 }
                          : { duration: 0 }
                      }
                      onClick={!isFront ? () => goToIndex(idx) : undefined}
                      style={{
                        transformOrigin: isRtl ? 'left center' : 'right center',
                      }}
                      className={`absolute top-0 bottom-3 start-0 ${
                        isMobilePreview ? 'w-[90%]' : 'w-[89%] sm:w-[88%]'
                      } overflow-hidden rounded-[22px] bg-[var(--theme-bg)] ring-2 ring-white/90 dark:ring-[#121012] ${
                        isFront
                          ? 'shadow-[0_32px_70px_-20px_rgba(30,18,22,0.42)]'
                          : 'shadow-[0_18px_40px_-16px_rgba(30,18,22,0.26)] cursor-pointer'
                      }`}
                    >
                      {!isBroken && imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={slide.imageAlt[locale]}
                          referrerPolicy="no-referrer"
                          loading={idx === 0 && hero.preloadFirstSlide ? 'eager' : 'lazy'}
                          onError={() => markBroken(imgKey)}
                          className={`h-full w-full ${heroImgClass} ${
                            isRtl ? '-scale-x-100' : ''
                          }`}
                        />
                      ) : (
                        renderFallback(slide)
                      )}

                      {/* Bottom Location & Collection Strip on Front Card (clean light glass on no-shade slides) */}
                      {!noShade && (
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/78 via-black/30 to-transparent" />
                      )}
                      {isFront && (
                        <div
                          className={`absolute inset-x-4 sm:inset-x-5 bottom-3.5 sm:bottom-4 z-10 flex items-end justify-between gap-3 ${
                            noShade
                              ? 'rounded-2xl bg-white/82 backdrop-blur-md px-3.5 py-2.5 text-[#1B100A]'
                              : 'text-white'
                          }`}
                        >
                          <div className="min-w-0">
                            {slide.locationLabel && (
                              <p
                                className={`inline-flex items-center gap-1.5 text-[11px] font-medium mb-0.5 ${
                                  noShade ? 'text-[#7A4424]' : 'text-white/85'
                                }`}
                              >
                                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span className="truncate">{slide.locationLabel[locale]}</span>
                              </p>
                            )}
                            <p className="font-theme-display text-sm sm:text-lg font-semibold truncate">
                              {slide.title[locale]}
                            </p>
                          </div>
                          <span
                            className={`font-theme-mono text-[11px] sm:text-xs tabular-nums shrink-0 backdrop-blur-sm px-2.5 py-1 rounded-full ${
                              noShade
                                ? 'bg-[#1B100A]/10 text-[#1B100A]'
                                : 'bg-black/35 text-white/90'
                            }`}
                          >
                            {formatNumerals(String(idx + 1).padStart(2, '0'), general.useArabicNumerals)}
                            {' / '}
                            {formatNumerals(String(slideCount).padStart(2, '0'), general.useArabicNumerals)}
                          </span>
                        </div>
                      )}

                      {/* Peeking Card Index Stamp */}
                      {!isFront && isVisible && (
                        <div
                          className={`pointer-events-none absolute top-3.5 end-3 font-theme-mono text-[11px] font-semibold backdrop-blur-sm px-2 py-0.5 rounded-full tabular-nums ${
                            noShade
                              ? 'bg-white/85 text-[#1B100A]'
                              : 'bg-black/45 text-white'
                          }`}
                        >
                          {formatNumerals(String(idx + 1).padStart(2, '0'), general.useArabicNumerals)}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* LEFT ON DESKTOP / BOTTOM ON MOBILE: Refined Editorial Copy & Controls */}
            <div
              className={`${
                isMobilePreview
                  ? 'order-2'
                  : 'order-2 lg:order-1 lg:col-span-5'
              } flex flex-col justify-center`}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`deck_copy_${currentSlide.id}_${locale}`}
                  initial={motionEnabled ? { opacity: 0, y: 16 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={motionEnabled ? { opacity: 0, y: -10 } : { opacity: 0 }}
                  transition={{ duration: 0.45, ease: LUXURY_EASE }}
                  aria-live="polite"
                >
                  <div className="flex items-center gap-3 mb-4">
                    <span className="h-[1px] w-8 bg-[var(--theme-primary)]" aria-hidden="true" />
                    <p className="text-xs font-medium tracking-[0.12em] text-[var(--theme-text-muted)]">
                      {formatNumerals(currentSlide.kicker[locale], general.useArabicNumerals)}
                    </p>
                  </div>

                  <h1
                    className={`font-theme-display ${
                      isMobilePreview
                        ? 'text-[22px]'
                        : 'text-[22px] sm:text-4xl lg:text-[50px]'
                    } font-semibold leading-[1.14] sm:leading-[1.08] tracking-tight text-[var(--theme-text)] mb-4`}
                    style={{ textWrap: 'balance' }}
                  >
                    {currentSlide.title[locale]}
                  </h1>

                  <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--theme-text-muted)] mb-5 max-w-[44ch]">
                    {formatNumerals(currentSlide.subtitle[locale], general.useArabicNumerals)}
                  </p>

                  <p className="font-theme-mono text-xs sm:text-[13px] font-semibold text-[var(--theme-primary)] tabular-nums mb-7">
                    {formatNumerals(currentSlide.priceHook[locale], general.useArabicNumerals)}
                  </p>

                  <div className="flex flex-wrap items-center gap-3.5">
                    <motion.button
                      type="button"
                      whileHover={motionEnabled ? { y: -2 } : undefined}
                      whileTap={motionEnabled ? { scale: 0.97 } : undefined}
                      onClick={() => onPrimaryAction(currentSlide)}
                      className={`group inline-flex min-h-[48px] ${
                        isMobilePreview ? 'flex-1' : ''
                      } items-center justify-center gap-2.5 rounded-full bg-[var(--theme-primary)] px-7 py-2.5 text-sm font-semibold text-white shadow-[0_12px_26px_-8px_rgba(89,51,66,0.45)] transition-all hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer`}
                    >
                      <span>{currentSlide.ctaText[locale]}</span>
                      <CtaArrow
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 rtl:group-hover:-translate-x-1"
                        aria-hidden="true"
                      />
                    </motion.button>

                    <button
                      type="button"
                      onClick={() => onSecondaryAction(currentSlide)}
                      className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[var(--theme-border)] px-5 text-xs sm:text-sm font-medium text-[var(--theme-text)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {currentSlide.secondaryCtaText[locale]}
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Interactive Deck Controls & Progress Strip */}
              {slideCount > 1 && (
                <div className="mt-8 pt-6 border-t border-[var(--theme-border)] flex items-center justify-between gap-4">
                  {hero.showDots && (
                    <div className="flex items-center gap-2" role="tablist" aria-label="Slides">
                      {activeSlides.map((slide, idx) => {
                        const isActive = idx === safeIndex;
                        return (
                          <button
                            key={`deck_dot_${slide.id}`}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            aria-label={`${locale === 'ar' ? 'الشريحة' : 'Slide'} ${idx + 1}`}
                            onClick={() => goToIndex(idx)}
                            className="py-2 cursor-pointer"
                          >
                            <span
                              className={`block h-[3px] rounded-full transition-all duration-300 ${
                                isActive
                                  ? 'w-9 bg-[var(--theme-primary)]'
                                  : 'w-3 bg-[var(--theme-text)]/22 hover:bg-[var(--theme-text)]/50'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {hero.showArrows && (
                    <div className="flex items-center gap-2 shrink-0">
                      <motion.button
                        type="button"
                        whileHover={motionEnabled ? { scale: 1.07 } : undefined}
                        whileTap={motionEnabled ? { scale: 0.93 } : undefined}
                        onClick={goPrev}
                        aria-label={locale === 'ar' ? 'الشريحة السابقة' : 'Previous slide'}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--theme-header-bg)] text-[var(--theme-text)] border border-[var(--theme-border)] shadow-sm hover:bg-[var(--theme-primary)] hover:text-white hover:border-[var(--theme-primary)] transition-colors cursor-pointer"
                      >
                        <PrevChevron className="h-4 w-4" aria-hidden="true" />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileHover={motionEnabled ? { scale: 1.07 } : undefined}
                        whileTap={motionEnabled ? { scale: 0.93 } : undefined}
                        onClick={goNext}
                        aria-label={locale === 'ar' ? 'الشريحة التالية' : 'Next slide'}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--theme-header-bg)] text-[var(--theme-text)] border border-[var(--theme-border)] shadow-sm hover:bg-[var(--theme-primary)] hover:text-white hover:border-[var(--theme-primary)] transition-colors cursor-pointer"
                      >
                        <NextChevron className="h-4 w-4" aria-hidden="true" />
                      </motion.button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* =========================================================================
   * DESIGN 03: MULTI-BANNER 3D CAROUSEL + THUMBNAIL RAIL (Desktop & Mobile)
   * ======================================================================= */
  const prevIndex = (safeIndex - 1 + slideCount) % slideCount;
  const nextIndex = (safeIndex + 1) % slideCount;
  const prevSlide = activeSlides[prevIndex];
  const nextSlide = activeSlides[nextIndex];

  return (
    <section
      id="hero"
      aria-roledescription="carousel"
      aria-label={locale === 'ar' ? 'كاروسيل العروض متعدد البنرات' : 'Multi-Banner 3D Carousel'}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => hero.pauseOnHover && setIsPaused(true)}
      onMouseLeave={() => hero.pauseOnHover && setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="w-full bg-[var(--theme-bg)] border-b border-[var(--theme-border)] py-5 sm:py-10 overflow-hidden focus:outline-none"
    >
      <div className="mx-auto max-w-[1440px] px-3 sm:px-6">
        <div
          style={{
            height: customHeightPx
              ? `${Math.max(340, Math.min(540, customHeightPx - (isMobilePreview ? 140 : 120)))}px`
              : undefined,
            perspective: '1200px',
          }}
          className={`relative flex items-center justify-center ${
            customHeightPx
              ? ''
              : isMobilePreview
                ? 'h-[360px]'
                : 'h-[380px] sm:h-[450px] lg:h-[510px]'
          }`}
        >
          {/* Peeking Start Side Banner */}
          {!isMobilePreview && slideCount > 1 && prevSlide && (
            <motion.button
              type="button"
              key={`peek_prev_${prevSlide.id}`}
              initial={motionEnabled ? { opacity: 0, scale: 0.82 } : false}
              animate={{ opacity: 0.9, scale: 0.86 }}
              whileHover={motionEnabled ? { scale: 0.89, opacity: 1 } : undefined}
              transition={{ duration: 0.45, ease: LUXURY_EASE }}
              onClick={goPrev}
              aria-label={`${locale === 'ar' ? 'عرض' : 'View'} ${prevSlide.title[locale]}`}
              className="hidden md:block absolute start-0 lg:start-2 top-1/2 -translate-y-1/2 z-10 w-[26%] lg:w-[24%] h-[82%] rounded-[20px] overflow-hidden shadow-xl cursor-pointer focus:outline-none"
            >
              <img
                src={getSlideImage(prevSlide)}
                alt={prevSlide.imageAlt[locale]}
                referrerPolicy="no-referrer"
                loading="eager"
                className="h-full w-full object-cover object-center"
              />
              {!isSlideNoShade(prevSlide) && (
                <div className="absolute inset-0 bg-black/22 transition-opacity hover:opacity-0" />
              )}
            </motion.button>
          )}

          {/* Peeking End Side Banner */}
          {!isMobilePreview && slideCount > 1 && nextSlide && (
            <motion.button
              type="button"
              key={`peek_next_${nextSlide.id}`}
              initial={motionEnabled ? { opacity: 0, scale: 0.82 } : false}
              animate={{ opacity: 0.9, scale: 0.86 }}
              whileHover={motionEnabled ? { scale: 0.89, opacity: 1 } : undefined}
              transition={{ duration: 0.45, ease: LUXURY_EASE }}
              onClick={goNext}
              aria-label={`${locale === 'ar' ? 'عرض' : 'View'} ${nextSlide.title[locale]}`}
              className="hidden md:block absolute end-0 lg:end-2 top-1/2 -translate-y-1/2 z-10 w-[26%] lg:w-[24%] h-[82%] rounded-[20px] overflow-hidden shadow-xl cursor-pointer focus:outline-none"
            >
              <img
                src={getSlideImage(nextSlide)}
                alt={nextSlide.imageAlt[locale]}
                referrerPolicy="no-referrer"
                loading="eager"
                className="h-full w-full object-cover object-center"
              />
              {!isSlideNoShade(nextSlide) && (
                <div className="absolute inset-0 bg-black/22 transition-opacity hover:opacity-0" />
              )}
            </motion.button>
          )}

          {/* Focal Center Luxury Hero Card */}
          <div
            className={`relative z-20 h-full ${
              isMobilePreview ? 'w-full' : 'w-full md:w-[76%] lg:w-[72%]'
            }`}
          >
            <div
              style={{
                backgroundColor: currentSlide.backgroundColor || '#181517',
                perspective: '1200px',
              }}
              className="relative h-full w-full overflow-hidden rounded-[22px] bg-[#181517] shadow-[0_28px_65px_-20px_rgba(20,14,16,0.42)]"
            >
              <AnimatePresence initial={false} mode="sync" custom={slideShift}>
                <motion.div
                  key={`carousel_${currentSlide.id}_${hero.transitionEffect}`}
                  custom={slideShift}
                  initial={get3DTransition().initial}
                  animate={get3DTransition().animate}
                  exit={get3DTransition().exit}
                  transition={{ duration: motionEnabled ? 0.65 : 0, ease: LUXURY_EASE }}
                  style={{
                    backgroundColor: currentSlide.backgroundColor || undefined,
                    transformStyle: 'preserve-3d',
                  }}
                  className="absolute inset-0"
                >
                  {currentSlide.backgroundMode === 'color' ? (
                    <div
                      aria-hidden="true"
                      style={{
                        background: `radial-gradient(circle at 75% 35%, ${currentSlide.accentColor || '#DDB677'}42 0%, ${currentSlide.backgroundColor || '#181517'} 65%)`,
                      }}
                      className="h-full w-full"
                    />
                  ) : !brokenImages[`car_${currentSlide.id}`] && getSlideImage(currentSlide) ? (
                    <img
                      src={getSlideImage(currentSlide)}
                      alt={currentSlide.imageAlt[locale]}
                      referrerPolicy="no-referrer"
                      loading={safeIndex === 0 && hero.preloadFirstSlide ? 'eager' : 'lazy'}
                      fetchPriority={safeIndex === 0 ? 'high' : 'auto'}
                      onError={() => markBroken(`car_${currentSlide.id}`)}
                      className={`h-full w-full ${heroImgClass} ${
                        isRtl ? '-scale-x-100' : ''
                      }`}
                    />
                  ) : (
                    renderFallback(currentSlide)
                  )}

                  {/* Responsive Scrim: Omitted on pure no-shade slides so bright images stay 100% clear */}
                  {currentSlide.backgroundMode !== 'color' && !isSlideNoShade(currentSlide) && (
                    <div
                      style={
                        currentSlide.overlayColor
                          ? {
                              backgroundColor: currentSlide.overlayColor,
                              opacity:
                                typeof currentSlide.overlayOpacity === 'number'
                                  ? Math.max(0, Math.min(90, currentSlide.overlayOpacity)) / 100
                                  : 0.35,
                            }
                          : undefined
                      }
                      className={`pointer-events-none absolute inset-0 ${
                        isMobilePreview
                          ? 'bg-gradient-to-t from-[#141113]/92 via-[#141113]/42 to-black/15'
                          : isRtl
                            ? 'bg-gradient-to-t md:bg-gradient-to-l from-[#141213]/88 via-[#141213]/48 to-transparent'
                            : 'bg-gradient-to-t md:bg-gradient-to-r from-[#141213]/88 via-[#141213]/48 to-transparent'
                      }`}
                    />
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Center Banner Typography & Rounded Outlined/Primary CTA */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={`car_copy_${currentSlide.id}_${locale}`}
                  initial={motionEnabled ? { opacity: 0, y: 14 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={motionEnabled ? { opacity: 0, y: -10 } : { opacity: 0 }}
                  transition={{ duration: 0.45, ease: LUXURY_EASE }}
                  aria-live="polite"
                  className={`relative z-10 flex h-full max-w-md flex-col ${
                    isMobilePreview ? 'justify-end p-5 pb-6' : 'justify-end md:justify-center p-7 sm:p-10 lg:p-12'
                  } ${isSlideNoShade(currentSlide) ? 'text-[#1B100A]' : 'text-white'}`}
                >
                  <p
                    className={`text-[11px] sm:text-xs font-medium tracking-[0.12em] mb-2.5 ${
                      isSlideNoShade(currentSlide) ? 'text-[#7A4424]' : 'text-white/80'
                    }`}
                  >
                    {formatNumerals(currentSlide.kicker[locale], general.useArabicNumerals)}
                  </p>

                  <h1
                    className={`font-theme-display ${
                      isMobilePreview ? 'text-[22px]' : 'text-[22px] sm:text-4xl lg:text-5xl'
                    } font-semibold leading-[1.14] sm:leading-[1.08] mb-3 ${
                      isSlideNoShade(currentSlide) ? 'text-[#1B100A]' : 'text-white'
                    }`}
                    style={{ textWrap: 'balance' }}
                  >
                    {currentSlide.title[locale]}
                  </h1>

                  <p
                    className={`text-xs sm:text-sm leading-relaxed mb-3.5 max-w-[38ch] line-clamp-2 sm:line-clamp-none ${
                      isSlideNoShade(currentSlide) ? 'text-[#3A271D] font-medium' : 'text-white/85'
                    }`}
                  >
                    {formatNumerals(currentSlide.subtitle[locale], general.useArabicNumerals)}
                  </p>

                  <p
                    className={`font-theme-mono text-[11px] sm:text-xs tabular-nums mb-5 sm:mb-7 ${
                      isSlideNoShade(currentSlide) ? 'text-[#7A4424] font-semibold' : 'text-white/95'
                    }`}
                  >
                    {formatNumerals(currentSlide.priceHook[locale], general.useArabicNumerals)}
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <motion.button
                      type="button"
                      whileHover={motionEnabled ? { y: -1 } : undefined}
                      whileTap={motionEnabled ? { scale: 0.96 } : undefined}
                      onClick={() => onPrimaryAction(currentSlide)}
                      className={`group inline-flex min-h-[44px] ${
                        isMobilePreview ? 'flex-1' : ''
                      } items-center justify-center gap-2.5 rounded-full px-6 sm:px-7 py-2.5 text-xs sm:text-sm font-semibold backdrop-blur-sm transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                        isSlideNoShade(currentSlide)
                          ? 'bg-[#23140D] text-[#FFFDF9] hover:brightness-110'
                          : 'border border-white/75 bg-[#181416]/75 text-white hover:bg-[var(--theme-primary)] hover:border-[var(--theme-primary)]'
                      }`}
                    >
                      <span>{currentSlide.ctaText[locale]}</span>
                      <CtaArrow
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 rtl:group-hover:-translate-x-1"
                        aria-hidden="true"
                      />
                    </motion.button>

                    <button
                      type="button"
                      onClick={() => onSecondaryAction(currentSlide)}
                      className={`inline-flex min-h-[44px] items-center justify-center px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSlideNoShade(currentSlide)
                          ? 'bg-white/75 text-[#1B100A] hover:bg-white'
                          : 'text-white/85 hover:text-white hover:underline underline-offset-4'
                      }`}
                    >
                      {currentSlide.secondaryCtaText[locale]}
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Edge-Mounted Circular White Arrows */}
            {hero.showArrows && slideCount > 1 && (
              <>
                <motion.button
                  type="button"
                  whileHover={motionEnabled ? { scale: 1.09 } : undefined}
                  whileTap={motionEnabled ? { scale: 0.92 } : undefined}
                  onClick={goPrev}
                  aria-label={locale === 'ar' ? 'الشريحة السابقة' : 'Previous slide'}
                  className={`inline-flex absolute ${
                    isMobilePreview ? 'top-4 end-14 h-9 w-9' : 'start-2 sm:-start-5 top-1/2 -translate-y-1/2 h-11 w-11'
                  } z-30 items-center justify-center rounded-full bg-white/94 dark:bg-[#231D20] text-[#24181D] dark:text-white shadow-xl border border-black/5 dark:border-white/10 hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer`}
                >
                  <PrevChevron className={isMobilePreview ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={motionEnabled ? { scale: 1.09 } : undefined}
                  whileTap={motionEnabled ? { scale: 0.92 } : undefined}
                  onClick={goNext}
                  aria-label={locale === 'ar' ? 'الشريحة التالية' : 'Next slide'}
                  className={`inline-flex absolute ${
                    isMobilePreview ? 'top-4 end-3.5 h-9 w-9' : 'end-2 sm:-end-5 top-1/2 -translate-y-1/2 h-11 w-11'
                  } z-30 items-center justify-center rounded-full bg-white/94 dark:bg-[#231D20] text-[#24181D] dark:text-white shadow-xl border border-black/5 dark:border-white/10 hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer`}
                >
                  <NextChevron className={isMobilePreview ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
                </motion.button>
              </>
            )}
          </div>
        </div>

        {/* Centered Preview Thumbnail Rail */}
        {hero.showDots && slideCount > 1 && (
          <div
            className="mt-5 sm:mt-6 flex items-center justify-center gap-2.5 sm:gap-3 overflow-x-auto overflow-y-hidden no-scrollbar py-1.5 px-2"
            role="tablist"
            aria-label={locale === 'ar' ? 'معاينة الشرائح' : 'Slide preview thumbnails'}
          >
            {activeSlides.map((slide, idx) => {
              const isActive = idx === safeIndex;
              return (
                <motion.button
                  key={`thumb_${slide.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`${locale === 'ar' ? 'عرض' : 'Show'} ${slide.title[locale]}`}
                  animate={{ y: isActive ? -3 : 0 }}
                  transition={{ duration: 0.25, ease: LUXURY_EASE }}
                  onClick={() => goToIndex(idx)}
                  className={`relative h-11 w-16 sm:h-14 sm:w-20 shrink-0 overflow-hidden rounded-lg transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'ring-2 ring-[var(--theme-primary)] ring-offset-2 ring-offset-[var(--theme-bg)] opacity-100 shadow-md'
                      : 'opacity-55 hover:opacity-90 border border-[var(--theme-border)]'
                  }`}
                >
                  <img
                    src={getSlideImage(slide)}
                    alt={slide.title[locale]}
                    referrerPolicy="no-referrer"
                    loading="eager"
                    className="h-full w-full object-cover"
                  />
                </motion.button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
});
