import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  type SouqHeroDesignOption,
  type SouqHeroSliderSettings,
  type SouqHeroSlide,
  listVisibleSouqHeroDesigns,
} from '../heroSliderConfig';
import { contrastSafeForeground } from '../souqContrast';
import { SOUQ_PLACEHOLDER_HERO } from '../souqMediaPlaceholders';
import { SOUQ_BRAND, remappedSouqBrandColor, resolveSouqGlobalButton } from '../souqBrandKit';
import { SouqFoundationShellSkeleton } from './SouqFoundationShellSkeleton';
import { ensureStoreGoogleFontLoaded } from '../../../data/storeGoogleFontsCatalog';

/** Split panel — royal ivory (layout only) */
const SPLIT_PANEL_BG = SOUQ_BRAND.surface;
const SPLIT_PANEL_FG = SOUQ_BRAND.primary;
/** Both designs: CTA follows global primary (Owner consistency) */
const DEFAULT_CTA_BG = SOUQ_BRAND.primary;
const DEFAULT_CTA_FG = SOUQ_BRAND.white;

export type SouqHeroBuilderRegion = 'slide' | 'title' | 'cta' | 'media' | 'design';

export interface SouqHeroSliderProps {
  storeId: string;
  settings: SouqHeroSliderSettings;
  locale: 'ar' | 'en';
  globalPrimary?: string;
  globalButtonBg?: string;
  globalButtonText?: string;
  /** Global store fonts — AR/EN (defaults = SOUQ_BRAND) */
  fontFamilyAr?: string;
  fontFamilyEn?: string;
  forceVisible?: boolean;
  litePreview?: boolean;
  /** Skip Top-2 dual stack — render only settings.designOption */
  singleDesignOnly?: boolean;
  onSelectRegion?: (region: SouqHeroBuilderRegion) => void;
  focusRegion?: SouqHeroBuilderRegion | null;
  focusMode?: boolean;
  onNavigate?: (url: string) => void;
}

/**
 * Top-2 (non-Navbar): both designs stack until Owner turns one off.
 * Navbar stays one chrome with two modes — not this pattern.
 */
export const SouqHeroSlider: React.FC<SouqHeroSliderProps> = (props) => {
  const { settings, forceVisible = false, singleDesignOnly = false, locale } = props;
  const isAr = locale === 'ar';

  if (!settings.enabled && !forceVisible) return null;

  const visible = singleDesignOnly
    ? ([settings.designOption] as SouqHeroDesignOption[])
    : listVisibleSouqHeroDesigns(settings);

  if (visible.length === 0) {
    if (!forceVisible) return null;
    return (
      <div
        className="w-full px-4 py-10 text-center text-xs font-bold border-b border-dashed"
        style={{ color: 'var(--muted, #64748b)' }}
        data-souq-hero-empty="1"
      >
        {isAr
          ? 'لا يوجد تصميم سلايدر مفعّل — فعّل تصميماً من الإعدادات'
          : 'No slider design enabled — turn one on in settings'}
      </div>
    );
  }

  if (visible.length === 1) {
    return (
      <SouqHeroSliderUnit
        {...props}
        settings={{ ...settings, designOption: visible[0], enabled: true }}
      />
    );
  }

  return (
    <div className="w-full flex flex-col overflow-x-clip" data-souq-hero-stack="top2">
      {visible.map((design, i) => (
        <SouqHeroStackSlot key={design} index={i} design={design} props={props} settings={settings} />
      ))}
    </div>
  );
};

const SouqHeroStackSlot: React.FC<{
  index: number;
  design: SouqHeroDesignOption;
  props: SouqHeroSliderProps;
  settings: SouqHeroSliderSettings;
}> = ({ index, design, props, settings }) => {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [armed, setArmed] = React.useState(index === 0);

  React.useEffect(() => {
    if (armed) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setArmed(true);
          io.disconnect();
        }
      },
      { root: null, rootMargin: '160px 0px', threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [armed]);

  return (
    <div
      ref={ref}
      className="w-full overflow-x-clip"
      style={
        {
          contentVisibility: index > 0 ? 'auto' : undefined,
          containIntrinsicSize: index > 0 ? 'auto 420px' : undefined,
          isolation: 'isolate',
          minHeight: armed ? undefined : 320,
        } as React.CSSProperties
      }
    >
      {armed ? (
        <SouqHeroSliderUnit
          {...props}
          settings={{ ...settings, designOption: design, enabled: true }}
        />
      ) : (
        <div className="w-full min-h-[320px] animate-pulse bg-neutral-100" aria-hidden />
      )}
    </div>
  );
};

const SouqHeroSliderUnit: React.FC<SouqHeroSliderProps> = ({
  settings,
  locale,
  globalPrimary = SOUQ_BRAND.primary,
  globalButtonBg,
  globalButtonText,
  fontFamilyAr = SOUQ_BRAND.fontAr,
  fontFamilyEn = SOUQ_BRAND.fontEn,
  forceVisible = false,
  litePreview = false,
  onSelectRegion,
  focusRegion = null,
  focusMode = false,
  onNavigate,
}) => {
  const isAr = locale === 'ar';
  const isSplit = settings.designOption === 'option-2-split-content';
  const fontUi = `'${isAr ? fontFamilyAr : fontFamilyEn}', system-ui, sans-serif`;
  const slides = useMemo(
    () => (settings.slides || []).filter((s) => s.active !== false),
    [settings.slides],
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    ensureStoreGoogleFontLoaded(fontFamilyAr);
    ensureStoreGoogleFontLoaded(fontFamilyEn);
  }, [fontFamilyAr, fontFamilyEn]);

  useEffect(() => {
    /** Split demo prefers lifestyle slide (doc 02); Classic starts at 0 (doc 01). */
    const split = settings.designOption === 'option-2-split-content';
    setIndex(split && slides.length > 1 ? 1 : 0);
  }, [slides.length, settings.designOption]);

  useEffect(() => {
    /** Lite/builder preview: no timers. Storefront: lifetime infinite modulo. */
    if (litePreview) return;
    if (!settings.autoplay || slides.length < 2 || paused) return;
    let intervalId = 0;
    /** Short delay so first paint wins (≤1s target). */
    const start = window.setTimeout(() => {
      intervalId = window.setInterval(() => {
        setIndex((i) => (i + 1) % slides.length);
      }, Math.max(2800, settings.autoplayMs || 5500));
    }, 220);
    return () => {
      window.clearTimeout(start);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [settings.autoplay, settings.autoplayMs, slides.length, paused, litePreview]);

  if (slides.length === 0) {
    if (!forceVisible) return null;
    return (
      <div
        className="w-full px-4 py-10 text-center text-xs font-bold border-b border-dashed"
        style={{ color: 'var(--muted, #64748b)' }}
        data-souq-hero-empty="1"
      >
        {isAr
          ? 'السلايدر فارغ — أضف شريحة من الإعدادات'
          : 'Slider empty — add a slide in settings'}
      </div>
    );
  }

  const slide = slides[Math.min(index, slides.length - 1)] as SouqHeroSlide;
  const title = isAr ? slide.titleAr || slide.titleEn : slide.titleEn || slide.titleAr;
  const subtitle = isAr
    ? slide.subtitleAr || slide.subtitleEn
    : slide.subtitleEn || slide.subtitleAr;
  const btnLabel = isAr
    ? slide.buttonTextAr || slide.buttonTextEn
    : slide.buttonTextEn || slide.buttonTextAr;

  const regionClass = (region: SouqHeroBuilderRegion) => {
    if (!forceVisible || !onSelectRegion) return '';
    const selected = focusRegion === region;
    const dim =
      (focusMode && focusRegion && !selected) ||
      (!!focusRegion && focusRegion !== 'design' && !selected);
    return [
      'relative cursor-pointer transition-[opacity,box-shadow] duration-150',
      selected ? 'ring-2 ring-emerald-500 ring-offset-2 z-[2]' : 'hover:ring-1 hover:ring-emerald-300/70',
      dim ? 'opacity-40' : '',
    ]
      .filter(Boolean)
      .join(' ');
  };

  const select = (region: SouqHeroBuilderRegion, e?: React.SyntheticEvent) => {
    if (!forceVisible || !onSelectRegion) return;
    e?.stopPropagation?.();
    e?.preventDefault?.();
    onSelectRegion(region);
  };

  const go = (url: string) => {
    const clean = String(url || '').trim();
    if (!clean) return;
    if (forceVisible && onSelectRegion) {
      select('cta');
      return;
    }
    if (onNavigate) {
      onNavigate(clean);
      return;
    }
    if (/^https?:\/\//i.test(clean)) {
      window.open(clean, '_blank', 'noopener,noreferrer');
    } else if (typeof window !== 'undefined') {
      window.location.assign(clean);
    }
  };

  const imgSrc =
    typeof window !== 'undefined' && window.innerWidth < 768
      ? slide.imageMobile || slide.imageDesktop || SOUQ_PLACEHOLDER_HERO
      : slide.imageDesktop || slide.imageMobile || SOUQ_PLACEHOLDER_HERO;

  /** Owner: overlay OFF by default — layered glass panel carries copy instead of dark scrim */
  const overlayOn = Number(settings.overlayOpacity) > 0.05;
  const opacity = Math.min(0.7, Math.max(0, Number(settings.overlayOpacity) || 0));
  const classicOverlay = overlayOn
    ? isAr
      ? `linear-gradient(270deg, rgba(45,10,78,${opacity}) 0%, rgba(45,10,78,${opacity * 0.35}) 50%, transparent 100%)`
      : `linear-gradient(90deg, rgba(45,10,78,${opacity}) 0%, rgba(45,10,78,${opacity * 0.35}) 50%, transparent 100%)`
    : null;
  const alignCls =
    settings.contentAlign === 'center'
      ? 'items-center text-center'
      : settings.contentAlign === 'end'
        ? 'items-end text-end'
        : 'items-start text-start';

  const deviceCls = [
    settings.desktopVersion ? 'md:flex' : 'md:hidden',
    settings.mobileVersion ? 'flex' : 'hidden',
  ].join(' ');

  const heightStyle: React.CSSProperties = {
    minHeight: `${settings.heightMobilePx || 400}px`,
  };

  const resolvedCta = resolveSouqGlobalButton(
    settings.useGlobalButtonColors !== false
      ? globalButtonBg || globalPrimary
      : settings.buttonBgColor || globalPrimary,
    settings.useGlobalButtonColors !== false
      ? globalButtonText
      : settings.buttonTextColor,
    DEFAULT_CTA_BG,
    DEFAULT_CTA_FG,
  );
  const ctaBg = resolvedCta.bg;
  const ctaFg =
    contrastSafeForeground(ctaBg, resolvedCta.text) || resolvedCta.text || DEFAULT_CTA_FG;

  const Cta = (
    <button
      type="button"
      onClick={(e) => {
        select('cta', e);
        if (!(forceVisible && onSelectRegion)) go(slide.buttonLink);
      }}
      className={`inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm font-bold cursor-pointer shrink-0 ${regionClass('cta')}`}
      style={{
        background: 'var(--souq-button-bg, var(--gf-primary, ' + ctaBg + '))',
        color: 'var(--souq-button-text, ' + ctaFg + ')',
        border: 'none',
        boxShadow: 'none',
        fontFamily: fontUi,
      }}
    >
      <span>{btnLabel || (isAr ? 'تسوق الآن' : 'Shop Now')}</span>
      <ArrowRight className={`w-4 h-4 shrink-0 ${isAr ? 'rotate-180' : ''}`} aria-hidden />
    </button>
  );

  const Media = (fit: 'cover' | 'contain' = 'cover') => (
    <div
      className={`absolute inset-0 overflow-hidden ${regionClass('media')}`}
      style={fit === 'contain' ? { background: SPLIT_PANEL_BG } : undefined}
      onClick={(e) => select('media', e)}
      data-souq-hero-region="media"
    >
      {slide.mediaType === 'video' && slide.videoUrl ? (
        <video
          className={`absolute inset-0 w-full h-full ${fit === 'contain' ? 'object-contain' : 'object-cover object-center'}`}
          src={slide.videoUrl}
          muted
          loop
          playsInline
          autoPlay={!litePreview}
        />
      ) : (
        <img
          src={imgSrc}
          alt=""
          className={`absolute inset-0 w-full h-full ${fit === 'contain' ? 'object-contain p-4 sm:p-6' : 'object-cover object-center'}`}
          loading="eager"
        />
      )}
      {classicOverlay ? (
        <div className="absolute inset-0" style={{ background: classicOverlay }} aria-hidden="true" />
      ) : null}
    </div>
  );

  /** Classic = glass panel on photo → dark brand text (white-on-glass was the contrast glitch). */
  const titleColor = remappedSouqBrandColor(globalPrimary, SPLIT_PANEL_FG);
  const subColor = 'rgba(45,10,78,0.72)';

  const TextBlock = (
    <div
      className={`relative z-[1] flex flex-col gap-3 sm:gap-4 w-full ${isSplit ? 'max-w-xl' : 'max-w-md'} min-w-0 ${alignCls} ${regionClass('title')}`}
      onClick={(e) => select('title', e)}
      data-souq-hero-region="title"
    >
      <h2
        className="text-xl sm:text-4xl lg:text-[2.6rem] font-extrabold leading-snug sm:leading-[1.15] break-words hyphens-auto"
        style={{ color: titleColor, fontFamily: fontUi }}
      >
        {title || (isAr ? 'عنوان الشريحة' : 'Slide title')}
      </h2>
      {subtitle ? (
        <p
          className="text-sm sm:text-base font-medium leading-relaxed max-w-md break-words"
          style={{ color: subColor, fontFamily: fontUi }}
        >
          {subtitle}
        </p>
      ) : null}
      {btnLabel || slide.buttonLink ? Cta : null}
    </div>
  );

  const NavChrome =
    slides.length > 1 ? (
      <>
        {settings.showArrows && (
          <>
            {/* Design ref: soft white circle arrows */}
            <button
              type="button"
              aria-label={isAr ? 'السابق' : 'Previous'}
              className="hidden sm:inline-flex absolute top-1/2 -translate-y-1/2 start-3 z-[3] w-10 h-10 rounded-full items-center justify-center cursor-pointer hover:opacity-95 shadow-md"
              style={{ background: 'rgba(255,255,255,0.92)', color: titleColor }}
              onClick={(e) => {
                e.stopPropagation();
                setIndex((i) => (i - 1 + slides.length) % slides.length);
              }}
            >
              {isAr ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
            <button
              type="button"
              aria-label={isAr ? 'التالي' : 'Next'}
              className="hidden sm:inline-flex absolute top-1/2 -translate-y-1/2 end-3 z-[3] w-10 h-10 rounded-full items-center justify-center cursor-pointer hover:opacity-95 shadow-md"
              style={{ background: 'rgba(255,255,255,0.92)', color: titleColor }}
              onClick={(e) => {
                e.stopPropagation();
                setIndex((i) => (i + 1) % slides.length);
              }}
            >
              {isAr ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
          </>
        )}
        {settings.showDots && (
          <div className="absolute bottom-3 sm:bottom-4 inset-x-0 z-[3] flex items-center justify-center gap-2 pointer-events-auto">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={isAr ? `الشريحة ${i + 1}` : `Slide ${i + 1}`}
                aria-current={i === index}
                className="h-2.5 rounded-full transition-all cursor-pointer"
                style={{
                  width: i === index ? 28 : 10,
                  background: i === index ? 'var(--souq-button-bg, ' + ctaBg + ')' : 'rgba(255,255,255,0.85)',
                  boxShadow: '0 0 0 1px rgba(45,10,78,0.12)',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex(i);
                }}
              />
            ))}
          </div>
        )}
      </>
    ) : null;

  const boxed = settings.contentWidth === 'boxed';

  return (
    <section
      role="region"
      aria-label={isAr ? 'سلايدر المتجر الرئيسي' : 'Store hero slider'}
      data-souq-hero={settings.designOption}
      data-souq-hero-region="design"
      data-souq-hero-width={boxed ? 'boxed' : 'full'}
      data-souq-hero-merge={settings.mergeWithHeader ? '1' : undefined}
      className={`w-full max-w-full overflow-hidden relative ${deviceCls} flex-col ${
        boxed ? 'px-3 sm:px-6 py-3 sm:py-4' : ''
      } ${regionClass('design')}`}
      style={
        {
          ...heightStyle,
          ['--souq-hero-min-md' as string]: `${settings.heightDesktopPx || 600}px`,
        } as React.CSSProperties
      }
      onMouseEnter={() => settings.pauseOnHover && setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onClick={(e) => {
        if (e.target === e.currentTarget) select('design', e);
      }}
    >
      {/* flex-1 + min-h-full: wrapper must fill section or absolute media collapses → white gap */}
      <div
        className={`w-full flex flex-col flex-1 min-h-0 ${boxed ? 'max-w-7xl mx-auto' : ''}`}
        style={{ minHeight: 'inherit' }}
      >
      <style>{`
        @media (min-width: 768px) {
          [data-souq-hero] { min-height: var(--souq-hero-min-md, 600px) !important; }
        }
        @keyframes souqHeroFade {
          from { opacity: 0.2; }
          to { opacity: 1; }
        }
        @keyframes souqHeroSlide {
          from { opacity: 0.25; transform: translate3d(18px, 0, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-souq-hero-slide] { animation: none !important; }
        }
      `}</style>

      {isSplit ? (
        /* Doc 02 Split — cream copy + clean product photo (no overlay) · square edges */
        <div
          className="relative w-full flex-1 grid md:grid-cols-2 min-h-[inherit] overflow-hidden rounded-none"
          data-souq-hero-slide={slide.id}
          onClick={(e) => select('slide', e)}
        >
          <div
            className={`relative z-[1] order-2 md:order-none flex flex-col justify-center gap-3 px-6 sm:px-10 lg:px-16 py-10 sm:py-14 min-w-0 w-full ${alignCls}`}
            style={{ background: SPLIT_PANEL_BG, color: SPLIT_PANEL_FG }}
          >
            {TextBlock}
          </div>
          <div
            className={`relative order-1 md:order-none min-h-[260px] md:min-h-full overflow-hidden ${regionClass('slide')}`}
          >
            {Media('cover')}
          </div>
          {NavChrome}
        </div>
      ) : (
        /* Doc 01 Layered Glass — full-bleed square · soft glass copy · NO dark overlay */
        <div
          className={`relative w-full flex-1 min-h-[inherit] overflow-hidden rounded-none ${regionClass('slide')}`}
          data-souq-hero-slide={slide.id}
          key={`${slide.id}-${index}-${settings.transition}`}
          style={{
            animation:
              settings.transition === 'slide'
                ? 'souqHeroSlide 620ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'souqHeroFade 520ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          onClick={(e) => select('slide', e)}
        >
          {Media('cover')}
          <div
            className={`relative z-[1] h-full min-h-[inherit] flex flex-col justify-end sm:justify-center px-4 sm:px-10 lg:px-14 pt-8 pb-12 sm:py-12 ${alignCls}`}
          >
            <div
              className="rounded-2xl sm:rounded-none p-4 sm:p-7 max-w-md w-full backdrop-blur-[8px]"
              style={{
                background: 'rgba(255,255,255,0.88)',
                color: titleColor,
                border: '1px solid rgba(255,255,255,0.6)',
                boxShadow: '0 8px 28px rgba(45,10,78,0.1)',
              }}
            >
              {TextBlock}
            </div>
          </div>
          {NavChrome}
        </div>
      )}
      </div>
    </section>
  );
};

export const SouqHeroSliderSkeleton: React.FC<{ locale?: 'ar' | 'en' }> = ({ locale = 'ar' }) => (
  <SouqFoundationShellSkeleton
    locale={locale}
    showTopBar={false}
    showNavbar={false}
    showHero
  />
);
