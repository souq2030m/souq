import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  type SouqFeaturedCatDesignOption,
  type SouqFeaturedCategoriesSettings,
  type SouqFeaturedCategoryItem,
  listVisibleSouqFeaturedCatDesigns,
  SOUQ_FEATURED_CAT_DESIGN_LABELS,
} from '../featuredCategoriesConfig';
import {
  SOUQ_PLACEHOLDER_CAT_DRESSES,
  SOUQ_PLACEHOLDER_CAT_WATCHES,
} from '../souqMediaPlaceholders';
import { SOUQ_BRAND, resolveSouqGlobalButton } from '../souqBrandKit';
import { ensureStoreGoogleFontLoaded } from '../../../data/storeGoogleFontsCatalog';

/** Broken/missing src → known-good product placeholder (never show empty icon). */
function onCatImgError(e: React.SyntheticEvent<HTMLImageElement>) {
  const el = e.currentTarget;
  const fb = SOUQ_PLACEHOLDER_CAT_WATCHES;
  if (el.dataset.fb === '1') return;
  el.dataset.fb = '1';
  el.src = fb;
}

export type SouqFeaturedCatBuilderRegion = 'title' | 'item' | 'cta' | 'design';

export interface SouqFeaturedCategoriesProps {
  storeId: string;
  settings: SouqFeaturedCategoriesSettings;
  locale: 'ar' | 'en';
  globalPrimary?: string;
  globalAccent?: string;
  globalButtonBg?: string;
  globalButtonText?: string;
  globalBg?: string;
  globalText?: string;
  fontFamilyAr?: string;
  fontFamilyEn?: string;
  forceVisible?: boolean;
  litePreview?: boolean;
  /** Stack below-fold: start autoplay after short idle (keeps first paint ≤1s) */
  deferredAuto?: boolean;
  singleDesignOnly?: boolean;
  onSelectRegion?: (region: SouqFeaturedCatBuilderRegion) => void;
  onNavigate?: (url: string) => void;
}

type TrackMode = 'fill' | 'card';

/**
 * Lean infinite track — GPU transform, capped index, transitionend filtered,
 * pause off-screen (IntersectionObserver). No runaway translate = no page hang.
 */
function useSouqInfiniteTrack(opts: {
  enabled: boolean;
  autoplayMs: number;
  itemCount: number;
  litePreview: boolean;
  rtl: boolean;
  mode: TrackMode;
  fillVisible: number;
  cardWidthPx: number;
  gapPx?: number;
  startDelayMs?: number;
}) {
  const {
    enabled,
    autoplayMs,
    itemCount,
    litePreview,
    rtl,
    mode,
    fillVisible,
    cardWidthPx,
    gapPx = 0,
    startDelayMs = 0,
  } = opts;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const inViewRef = useRef(true);
  const animatingRef = useRef(false);
  const [index, setIndex] = useState(0);
  const [noAnim, setNoAnim] = useState(false);
  const [viewportW, setViewportW] = useState(0);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    setIndex(0);
    setNoAnim(true);
    animatingRef.current = false;
  }, [itemCount, fillVisible, mode, cardWidthPx]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth || 0;
      setViewportW((prev) => (prev === w ? prev : w));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              inViewRef.current = !!entry?.isIntersecting;
            },
            { root: null, threshold: 0.12, rootMargin: '40px' },
          )
        : null;
    io?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [itemCount, mode, fillVisible]);

  const slideW =
    mode === 'fill'
      ? Math.max(
          1,
          Math.round((viewportW - gapPx * Math.max(0, fillVisible - 1)) / Math.max(1, fillVisible)),
        )
      : Math.max(1, cardWidthPx);
  const slideStep = slideW + gapPx;

  const go = useCallback(
    (dir: 1 | -1) => {
      if (itemCount < 2 || animatingRef.current) return;
      animatingRef.current = true;
      setNoAnim(false);
      setIndex((i) => {
        const next = i + dir;
        /** Hard cap — never let translate explode */
        if (next > itemCount + 1) return itemCount;
        if (next < -1) return -1;
        return next;
      });
    },
    [itemCount],
  );

  const scrollByDir = useCallback(
    (dir: 1 | -1) => {
      go(dir);
    },
    [go],
  );

  useEffect(() => {
    if (!enabled || litePreview || itemCount < 2) return;
    const ms = Math.max(3200, autoplayMs || 4200);
    let intervalId = 0;
    const start = window.setTimeout(() => {
      intervalId = window.setInterval(() => {
        if (pausedRef.current || !inViewRef.current || animatingRef.current) return;
        go(1);
      }, ms);
    }, Math.max(0, startDelayMs));
    return () => {
      window.clearTimeout(start);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [enabled, autoplayMs, itemCount, litePreview, startDelayMs, go]);

  const onTransitionEnd = useCallback(
    (e: React.TransitionEvent<HTMLDivElement>) => {
      if (e.target !== e.currentTarget) return;
      if (e.propertyName && e.propertyName !== 'transform') return;
      if (itemCount < 2) {
        animatingRef.current = false;
        return;
      }
      if (index >= itemCount) {
        setNoAnim(true);
        setIndex((i) => i - itemCount);
      } else if (index < 0) {
        setNoAnim(true);
        setIndex((i) => i + itemCount);
      }
      animatingRef.current = false;
    },
    [index, itemCount],
  );

  useEffect(() => {
    if (!noAnim) return;
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setNoAnim(false);
        animatingRef.current = false;
      });
    });
    return () => cancelAnimationFrame(id);
  }, [noAnim, index]);

  /** Safety: if transitionend missed while index out of band, snap + unlock */
  useEffect(() => {
    if (itemCount < 2) return;
    if (index >= 0 && index < itemCount) return;
    const t = window.setTimeout(() => {
      animatingRef.current = false;
      setNoAnim(true);
      setIndex((i) => ((i % itemCount) + itemCount) % itemCount);
    }, 700);
    return () => window.clearTimeout(t);
  }, [index, itemCount]);

  const sign = rtl ? 1 : -1;
  const safeIndex = Math.min(itemCount + 1, Math.max(-1, index));
  const trackStyle: React.CSSProperties = {
    display: 'flex',
    gap: gapPx > 0 ? gapPx : undefined,
    transform:
      viewportW > 0 ? `translate3d(${sign * safeIndex * slideStep}px, 0, 0)` : 'translate3d(0,0,0)',
    transition:
      noAnim || viewportW <= 0 ? 'none' : 'transform 480ms cubic-bezier(0.25, 0.1, 0.25, 1)',
    backfaceVisibility: 'hidden',
  };

  const slideStyle: React.CSSProperties = {
    flex: `0 0 ${slideW}px`,
    width: slideW,
    minWidth: slideW,
    maxWidth: slideW,
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0]?.clientX ?? null;
    pausedRef.current = true;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchX.current;
    touchX.current = null;
    pausedRef.current = false;
    if (start == null) return;
    const end = e.changedTouches[0]?.clientX ?? start;
    const dx = end - start;
    if (Math.abs(dx) < 36) return;
    if (rtl) go(dx > 0 ? 1 : -1);
    else go(dx < 0 ? 1 : -1);
  };

  return {
    viewportRef,
    trackStyle,
    slideStyle,
    pausedRef,
    scrollByDir,
    onTransitionEnd,
    onTouchStart,
    onTouchEnd,
  };
}

/** Hero grid: rotate which category is large — infinite cycle with fade. */
function useHeroRotate(
  enabled: boolean,
  autoplayMs: number,
  itemCount: number,
  litePreview: boolean,
  startDelayMs = 0,
) {
  const [offset, setOffset] = useState(0);
  const [fadeKey, setFadeKey] = useState(0);
  const pausedRef = useRef(false);

  useEffect(() => {
    if (!enabled || litePreview || itemCount < 2) return;
    let intervalId = 0;
    const start = window.setTimeout(() => {
      intervalId = window.setInterval(() => {
        if (pausedRef.current) return;
        setOffset((o) => (o + 1) % itemCount);
        setFadeKey((k) => k + 1);
      }, Math.max(3200, autoplayMs || 4200));
    }, Math.max(0, startDelayMs));
    return () => {
      window.clearTimeout(start);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [enabled, autoplayMs, itemCount, litePreview, startDelayMs]);

  const step = useCallback(
    (dir: 1 | -1) => {
      if (itemCount < 2) return;
      setOffset((o) => (o + dir + itemCount) % itemCount);
      setFadeKey((k) => k + 1);
    },
    [itemCount],
  );

  const jumpTo = useCallback(
    (index: number) => {
      if (itemCount < 2) return;
      setOffset(((index % itemCount) + itemCount) % itemCount);
      setFadeKey((k) => k + 1);
    },
    [itemCount],
  );

  return { offset, fadeKey, pausedRef, step, jumpTo };
}

function useFillVisible(desktopCount: number, mobileCount: number) {
  const [n, setN] = useState(desktopCount);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const apply = () => setN(mq.matches ? desktopCount : mobileCount);
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, [desktopCount, mobileCount]);
  return n;
}

function useCardWidth() {
  const [w, setW] = useState(176);
  useEffect(() => {
    const apply = () => {
      const vw = window.innerWidth;
      if (vw >= 1024) setW(200);
      else if (vw >= 640) setW(176);
      else setW(148);
    };
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, []);
  return w;
}

export const SouqFeaturedCategories: React.FC<SouqFeaturedCategoriesProps> = (props) => {
  const { settings, forceVisible = false, singleDesignOnly = false, locale } = props;
  const isAr = locale === 'ar';

  if (!settings.enabled && !forceVisible) return null;

  const visible = singleDesignOnly
    ? ([settings.designOption] as SouqFeaturedCatDesignOption[])
    : listVisibleSouqFeaturedCatDesigns(settings);

  if (visible.length === 0) {
    if (!forceVisible) return null;
    return (
      <div
        className="w-full px-4 py-10 text-center text-xs font-bold border-b border-dashed"
        style={{ color: 'var(--muted, #64748b)' }}
      >
        {isAr ? 'لا يوجد تصميم تصنيفات مفعّل' : 'No category design enabled'}
      </div>
    );
  }

  if (visible.length === 1) {
    return (
      <SouqFeaturedCategoriesUnit
        {...props}
        settings={{ ...settings, designOption: visible[0], enabled: true }}
      />
    );
  }

  return (
    <div className="w-full flex flex-col gap-12 py-6 overflow-x-clip" data-souq-featured-cats-stack="top3">
      {visible.map((design, i) => (
        <SouqFeaturedCatStackSlot
          key={design}
          index={i}
          design={design}
          isAr={isAr}
          props={props}
          settings={settings}
        />
      ))}
    </div>
  );
};

/** Below-fold designs mount only when near viewport — kills mobile hang from 3× carousels. */
const SouqFeaturedCatStackSlot: React.FC<{
  index: number;
  design: SouqFeaturedCatDesignOption;
  isAr: boolean;
  props: SouqFeaturedCategoriesProps;
  settings: SouqFeaturedCategoriesSettings;
}> = ({ index, design, isAr, props, settings }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [armed, setArmed] = useState(index === 0);

  useEffect(() => {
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
      { root: null, rootMargin: '120px 0px', threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [armed]);

  return (
    <div
      ref={ref}
      className="w-full relative overflow-x-clip"
      style={
        {
          contentVisibility: index > 0 ? 'auto' : undefined,
          containIntrinsicSize: index > 0 ? 'auto 480px' : undefined,
          isolation: 'isolate',
          minHeight: armed ? undefined : 280,
        } as React.CSSProperties
      }
    >
      <div
        className="px-4 sm:px-6 mb-3 text-[10px] font-extrabold tracking-wide uppercase opacity-60"
        style={{ color: SOUQ_BRAND.muted }}
      >
        {isAr
          ? SOUQ_FEATURED_CAT_DESIGN_LABELS[design].titleAr
          : SOUQ_FEATURED_CAT_DESIGN_LABELS[design].titleEn}
      </div>
      {armed ? (
        <SouqFeaturedCategoriesUnit
          {...props}
          settings={{ ...settings, designOption: design, enabled: true }}
          deferredAuto={index > 0}
        />
      ) : (
        <div
          className="w-full h-[280px] sm:h-[360px] animate-pulse rounded-none"
          style={{ background: 'color-mix(in srgb, #ebe4da 70%, white)' }}
          aria-hidden
        />
      )}
    </div>
  );
};

const SHARED_MOTION_CSS = `
  @keyframes souqCatFadeUp {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes souqCatHeroSwap {
    from { opacity: 0.65; }
    to { opacity: 1; }
  }
  @keyframes souqStripFadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
  [data-souq-cat-carousel] { touch-action: pan-y; overflow: hidden; }
  @media (prefers-reduced-motion: reduce) {
    .souq-cat-anim,
    .souq-cat-circle-item,
    .souq-cat-strip,
    .souq-cat-hero-swap,
    .souq-cat-track { animation: none !important; transition: none !important; }
    .souq-cat-anim *,
    .souq-cat-circle-item *,
    .souq-cat-strip *,
    .souq-cat-hero-card * { transition: none !important; }
  }
`;

const SouqFeaturedCategoriesUnit: React.FC<SouqFeaturedCategoriesProps> = ({
  settings,
  locale,
  globalPrimary = SOUQ_BRAND.primary,
  globalAccent = SOUQ_BRAND.accent,
  globalButtonBg,
  globalButtonText,
  globalBg = SOUQ_BRAND.surface,
  globalText = SOUQ_BRAND.text,
  fontFamilyAr = SOUQ_BRAND.fontAr,
  fontFamilyEn = SOUQ_BRAND.fontEn,
  forceVisible = false,
  litePreview = false,
  deferredAuto = false,
  onSelectRegion,
  onNavigate,
}) => {
  const isAr = locale === 'ar';
  const Arrow = isAr ? ArrowLeft : ArrowRight;
  const fontUi = `'${isAr ? fontFamilyAr : fontFamilyEn}', system-ui, sans-serif`;
  const boxed = settings.contentWidth !== 'full';
  const shellCls = boxed ? 'max-w-7xl mx-auto px-4 sm:px-6' : 'w-full px-0 sm:px-0';
  const autoOn = settings.autoCarousel !== false;
  const design = settings.designOption;
  const autoDelayMs = deferredAuto ? 1600 : 280;

  useEffect(() => {
    ensureStoreGoogleFontLoaded(fontFamilyAr);
    ensureStoreGoogleFontLoaded(fontFamilyEn);
  }, [fontFamilyAr, fontFamilyEn]);

  const items = useMemo(
    () =>
      (settings.items || [])
        .filter((i) => i.active !== false)
        .slice(0, settings.maxItems || 6),
    [settings.items, settings.maxItems],
  );

  const loopItems = useMemo(() => {
    if (items.length < 2) return items;
    return [...items, ...items.map((it) => ({ ...it, id: `${it.id}__loop` }))];
  }, [items]);

  const lifestyleVisible = useFillVisible(4, 1);
  /** Circular: desktop 4 visible · tablet 3 · mobile 2 — arrows/auto move 1 at a time */
  const circularVisible = useFillVisible(4, 2);
  const [circTablet, setCircTablet] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');
    const apply = () => setCircTablet(mq.matches);
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);
  const circularFill = circTablet ? 3 : circularVisible;
  const heroMobileVisible = useFillVisible(1, 1);
  const cardW = useCardWidth();

  const trackMode: TrackMode = 'fill';
  const fillVisible =
    design === 'option-3-lifestyle-strips'
      ? lifestyleVisible
      : design === 'option-1-hero-grid'
        ? heroMobileVisible
        : 1;

  const {
    viewportRef,
    trackStyle,
    slideStyle,
    pausedRef,
    scrollByDir,
    onTransitionEnd,
    onTouchStart,
    onTouchEnd,
  } = useSouqInfiniteTrack({
    enabled: autoOn && design === 'option-3-lifestyle-strips',
    autoplayMs: settings.autoplayMs || 4200,
    itemCount: items.length,
    litePreview: !!litePreview,
    rtl: isAr,
    mode: trackMode,
    fillVisible: Math.max(1, fillVisible),
    cardWidthPx: cardW,
    gapPx: design === 'option-3-lifestyle-strips' ? 2 : 0,
    startDelayMs: autoDelayMs,
  });

  /** Circular icons — 4-up fill track · step 1 · infinite loop (replaces CSS marquee) */
  const circularFillSafe = Math.max(1, Math.min(circularFill, Math.max(1, items.length)));
  const circularTrack = useSouqInfiniteTrack({
    enabled: autoOn && design === 'option-2-circular-icons',
    autoplayMs: settings.autoplayMs || 4200,
    itemCount: items.length,
    litePreview: !!litePreview,
    rtl: isAr,
    mode: 'fill',
    fillVisible: circularFillSafe,
    cardWidthPx: cardW,
    gapPx: circularFillSafe >= 4 ? 20 : 16,
    startDelayMs: autoDelayMs,
  });

  /** Hero-grid mobile strip — separate track so desktop rotate + mobile carousel both work */
  const heroMobileTrack = useSouqInfiniteTrack({
    enabled: autoOn && design === 'option-1-hero-grid',
    autoplayMs: settings.autoplayMs || 4200,
    itemCount: items.length,
    litePreview: !!litePreview,
    rtl: isAr,
    mode: 'fill',
    fillVisible: 1,
    cardWidthPx: 300,
    gapPx: 12,
    startDelayMs: autoDelayMs,
  });

  const {
    offset: heroOffset,
    fadeKey,
    pausedRef: heroPausedRef,
    step: heroStep,
    jumpTo: heroJumpTo,
  } = useHeroRotate(
    autoOn && design === 'option-1-hero-grid',
    settings.autoplayMs || 4200,
    items.length,
    !!litePreview,
    autoDelayMs,
  );

  if (items.length === 0) {
    if (!forceVisible) return null;
    return (
      <div className="w-full px-4 py-8 text-center text-xs font-bold" style={{ color: SOUQ_BRAND.muted }}>
        {isAr ? 'لا توجد تصنيفات — أضف من الإعدادات أو لوحة التحكم' : 'No categories — add in settings or dashboard'}
      </div>
    );
  }

  const rawBg = settings.useGlobalColors ? globalBg : settings.backgroundColor || globalBg;
  const bg =
    rawBg && /^#(?:2d0a4e|5b21b6|4c1d95|3b0764|12041f|581c87)$/i.test(String(rawBg).trim())
      ? SOUQ_BRAND.surface
      : rawBg || SOUQ_BRAND.surface;
  const text = settings.useGlobalColors ? globalText : settings.textColor || globalText;
  const accent = settings.useGlobalColors
    ? globalPrimary || globalAccent
    : settings.accentColor || globalPrimary;

  const btn = resolveSouqGlobalButton(
    globalButtonBg || globalPrimary || accent,
    globalButtonText,
    globalPrimary || SOUQ_BRAND.primary,
    SOUQ_BRAND.white,
  );

  const title = isAr
    ? settings.sectionTitleAr || settings.sectionTitleEn
    : settings.sectionTitleEn || settings.sectionTitleAr;
  const subtitle = isAr
    ? settings.sectionSubtitleAr || settings.sectionSubtitleEn
    : settings.sectionSubtitleEn || settings.sectionSubtitleAr;
  const cta = isAr ? settings.ctaTextAr || settings.ctaTextEn : settings.ctaTextEn || settings.ctaTextAr;

  const go = (url: string) => {
    const clean = String(url || '').trim();
    if (!clean) return;
    if (forceVisible && onSelectRegion) {
      onSelectRegion('item');
      return;
    }
    if (onNavigate) {
      onNavigate(clean);
      return;
    }
    if (/^https?:\/\//i.test(clean)) window.open(clean, '_blank', 'noopener,noreferrer');
    else window.location.assign(clean);
  };

  const deviceCls = [
    settings.desktopVersion ? 'md:block' : 'md:hidden',
    settings.mobileVersion ? 'block' : 'hidden',
  ].join(' ');

  const nameOf = (it: SouqFeaturedCategoryItem) =>
    isAr ? it.nameAr || it.nameEn : it.nameEn || it.nameAr;
  const descOf = (it: SouqFeaturedCategoryItem) =>
    isAr ? it.descriptionAr || it.descriptionEn : it.descriptionEn || it.descriptionAr;
  const imgOf = (it: SouqFeaturedCategoryItem) => {
    const raw = String(it.imageUrl || '').trim();
    if (/souq_default_cat_watches\.jpg/i.test(raw)) return SOUQ_PLACEHOLDER_CAT_WATCHES;
    return raw || SOUQ_PLACEHOLDER_CAT_DRESSES;
  };

  const NavArrows = (dirHandler: (dir: 1 | -1) => void) =>
    settings.showNavArrows !== false && items.length > 1 ? (
      <div className="hidden md:flex items-center gap-2 shrink-0">
        <button
          type="button"
          aria-label={isAr ? 'السابق' : 'Previous'}
          className="w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer transition-all duration-300 ease-out hover:scale-110 active:scale-95 hover:shadow-md"
          style={{ border: `1.5px solid ${btn.bg}`, color: btn.bg, background: bg }}
          onClick={() => dirHandler(isAr ? 1 : -1)}
        >
          {isAr ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
        </button>
        <button
          type="button"
          aria-label={isAr ? 'التالي' : 'Next'}
          className="w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer transition-all duration-300 ease-out hover:scale-110 active:scale-95 hover:shadow-lg"
          style={{ background: btn.bg, color: btn.text }}
          onClick={() => dirHandler(isAr ? -1 : 1)}
        >
          {isAr ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
        </button>
      </div>
    ) : null;

  /* ── 01 Hero Grid — auto-rotate + mobile infinite strip ── */
  if (design === 'option-1-hero-grid') {
    const rotated = items.map((_, i) => items[(i + heroOffset) % items.length]);
    const hero = rotated[0];
    const side = rotated.slice(1, 4);

    return (
      <section
        className={`w-full max-w-full overflow-x-clip ${deviceCls}`}
        style={{ background: bg, color: text, fontFamily: fontUi }}
        data-souq-featured-cats="option-1-hero-grid"
        data-souq-width={boxed ? 'boxed' : 'full'}
        data-souq-builder-block="featured_categories"
        dir={isAr ? 'rtl' : 'ltr'}
        onMouseEnter={() => {
          heroPausedRef.current = true;
          heroMobileTrack.pausedRef.current = true;
        }}
        onMouseLeave={() => {
          heroPausedRef.current = false;
          heroMobileTrack.pausedRef.current = false;
        }}
      >
        <div className={`${shellCls} py-8 sm:py-12`}>
          <div className="flex items-end justify-between gap-3 mb-6 w-full">
            {title ? (
              <h2
                className="text-2xl sm:text-3xl font-black tracking-tight cursor-pointer min-w-0 flex-1 text-start souq-cat-anim"
                style={{
                  fontFamily: fontUi,
                  color: accent,
                  animation: litePreview ? undefined : 'souqCatFadeUp 480ms ease-out both',
                }}
                onClick={() => onSelectRegion?.('title')}
              >
                {title}
              </h2>
            ) : (
              <span />
            )}
            {NavArrows(heroStep)}
          </div>

          <div
            className="hidden md:grid grid-cols-2 gap-3 sm:gap-4 min-h-[420px] souq-cat-hero-swap"
            style={{
              animation: litePreview ? undefined : `souqCatHeroSwap 360ms ease-out both`,
            }}
            data-hero-fade={fadeKey}
          >
            <button
              type="button"
              onClick={() => {
                onSelectRegion?.('item');
                go(hero.linkUrl);
              }}
              className="souq-cat-hero-card relative group rounded-2xl overflow-hidden min-h-[320px] md:min-h-full text-start cursor-pointer shadow-sm ring-1 ring-black/5 transition-shadow duration-500 hover:shadow-xl"
            >
              <img
                src={imgOf(hero)}
                alt=""
                className="absolute inset-0 w-full h-full object-cover object-center"
                style={{ objectFit: 'cover', objectPosition: 'center' }}
                loading="lazy"
                decoding="async"
                onError={onCatImgError}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent transition-opacity duration-500 group-hover:opacity-95" />
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-white translate-y-1 transition-transform duration-500 ease-out group-hover:translate-y-0">
                <div className="text-xl sm:text-2xl font-black">{nameOf(hero)}</div>
                {descOf(hero) ? (
                  <div className="text-sm opacity-90 mt-1 font-semibold">{descOf(hero)}</div>
                ) : null}
                <span
                  className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-full text-xs font-extrabold transition-transform duration-300 group-hover:scale-105"
                  style={{ background: btn.bg, color: btn.text }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectRegion?.('cta');
                    go(hero.linkUrl);
                  }}
                >
                  {cta} <Arrow className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
            <div className="flex flex-col gap-3 sm:gap-4">
              {side.map((it, idx) => (
                <button
                  key={`side-${idx}`}
                  type="button"
                  onClick={() => {
                    onSelectRegion?.('item');
                    go(it.linkUrl);
                  }}
                  className="souq-cat-hero-card relative flex-1 min-h-[100px] rounded-2xl overflow-hidden group text-start cursor-pointer shadow-sm ring-1 ring-black/5"
                >
                  <img
                    src={imgOf(it)}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover object-center"
                    style={{ objectFit: 'cover', objectPosition: 'center' }}
                    loading="lazy"
                    decoding="async"
                    onError={onCatImgError}
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/25 to-transparent" />
                  <div className="absolute inset-y-0 start-0 flex items-center p-4 sm:p-5 text-white">
                    <span className="text-base sm:text-lg font-black drop-shadow">
                      {nameOf(it)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Mobile — infinite auto strip */}
          <div
            ref={heroMobileTrack.viewportRef}
            className="md:hidden w-full overflow-hidden"
            data-souq-cat-carousel="hero-mobile"
            onTouchStart={heroMobileTrack.onTouchStart}
            onTouchEnd={heroMobileTrack.onTouchEnd}
          >
            <div
              className="souq-cat-track"
              style={heroMobileTrack.trackStyle}
              onTransitionEnd={heroMobileTrack.onTransitionEnd}
            >
              {loopItems.map((it, idx) => (
                <button
                  key={`${it.id}-m-${idx}`}
                  type="button"
                  onClick={() => {
                    onSelectRegion?.('item');
                    go(it.linkUrl);
                  }}
                  className="souq-cat-anim relative shrink-0 h-[280px] rounded-2xl overflow-hidden group text-start shadow-md ring-1 ring-black/5"
                  style={heroMobileTrack.slideStyle}
                >
                  <img
                    src={imgOf(it)}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover object-center"
                    style={{ objectFit: 'cover', objectPosition: 'center' }}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    onError={onCatImgError}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    <div className="text-lg font-black">{nameOf(it)}</div>
                    {descOf(it) ? (
                      <div className="text-xs opacity-90 mt-0.5 font-semibold">{descOf(it)}</div>
                    ) : null}
                    <span
                      className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-full text-[10px] font-extrabold"
                      style={{ background: btn.bg, color: btn.text }}
                    >
                      {cta} <Arrow className="w-3 h-3" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {items.length > 1 && autoOn ? (
            <div className="hidden md:flex items-center justify-center gap-1.5 mt-5">
              {items.map((it, i) => (
                <button
                  key={it.id}
                  type="button"
                  aria-label={nameOf(it)}
                  className="h-1.5 rounded-full transition-all duration-300 cursor-pointer"
                  style={{
                    width: i === heroOffset % items.length ? 22 : 8,
                    background: i === heroOffset % items.length ? accent : `${accent}44`,
                  }}
                  onClick={() => heroJumpTo(i)}
                />
              ))}
            </div>
          ) : null}
        </div>
        <style>{SHARED_MOTION_CSS}</style>
      </section>
    );
  }

  /* ── 02 Circular Icons — 4 visible · step-1 infinite track · advanced hover ── */
  if (design === 'option-2-circular-icons') {
    const slidePx = Number.parseFloat(String(circularTrack.slideStyle.width || 0)) || 160;
    const circW = Math.min(200, Math.max(112, Math.round(slidePx * 0.82)));
    return (
      <section
        className={`w-full max-w-full overflow-x-clip isolation-isolate ${deviceCls}`}
        style={{ background: bg, color: text, fontFamily: fontUi }}
        data-souq-featured-cats="option-2-circular-icons"
        data-souq-width={boxed ? 'boxed' : 'full'}
        data-souq-builder-block="featured_categories"
        dir={isAr ? 'rtl' : 'ltr'}
        onMouseEnter={() => {
          circularTrack.pausedRef.current = true;
        }}
        onMouseLeave={() => {
          circularTrack.pausedRef.current = false;
        }}
      >
        <div className={`${shellCls} py-8 sm:py-12`}>
          <div className="flex items-end justify-between gap-4 mb-6 sm:mb-8 w-full">
            <div className="min-w-0 flex-1 text-start">
              {title ? (
                <h2
                  className="text-2xl sm:text-3xl font-black tracking-tight cursor-pointer souq-cat-anim"
                  style={{
                    fontFamily: fontUi,
                    color: accent,
                    animation: litePreview ? undefined : 'souqCatFadeUp 480ms ease-out both',
                  }}
                  onClick={() => onSelectRegion?.('title')}
                >
                  {title}
                </h2>
              ) : null}
              {subtitle ? (
                <p className="text-sm mt-2 opacity-70 font-semibold" style={{ fontFamily: fontUi }}>
                  {subtitle}
                </p>
              ) : null}
            </div>
            {NavArrows(circularTrack.scrollByDir)}
          </div>

          <div
            ref={circularTrack.viewportRef}
            className="w-full overflow-hidden pt-2 pb-4"
            data-souq-cat-carousel="circular"
            style={{ contain: 'layout paint' }}
            onTouchStart={circularTrack.onTouchStart}
            onTouchEnd={circularTrack.onTouchEnd}
          >
            <div
              className="souq-cat-track"
              style={circularTrack.trackStyle}
              onTransitionEnd={circularTrack.onTransitionEnd}
            >
              {loopItems.map((it, idx) => (
                <button
                  key={`${it.id}-circ-${idx}`}
                  type="button"
                  onClick={() => {
                    onSelectRegion?.('item');
                    go(it.linkUrl);
                  }}
                  className="souq-cat-circle-item flex flex-col items-center gap-3 cursor-pointer group"
                  style={circularTrack.slideStyle}
                >
                  <span
                    className="relative flex items-center justify-center shrink-0 rounded-full p-[3px] transition-all duration-300 ease-out group-hover:scale-[1.06] group-hover:shadow-lg"
                    style={{
                      width: circW,
                      height: circW,
                      background: accent,
                      boxShadow: `0 0 0 4px ${bg}, 0 10px 28px ${accent}22`,
                    }}
                  >
                    <span
                      className="relative block w-full h-full rounded-full overflow-hidden isolate"
                      style={{ background: SOUQ_BRAND.surfaceSoft }}
                    >
                      <img
                        src={imgOf(it)}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-110"
                        style={{ objectFit: 'cover', objectPosition: 'center' }}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        onError={onCatImgError}
                      />
                    </span>
                  </span>
                  <span
                    className="text-sm sm:text-base font-extrabold text-center leading-tight w-full truncate px-1 transition-colors duration-300"
                    style={{ color: text }}
                  >
                    {nameOf(it)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <style>{SHARED_MOTION_CSS}</style>
      </section>
    );
  }

  /* ── 03 Lifestyle Strips — Owner ref: 4 equal fashion panels + circle CTA ── */
  return (
    <section
      className={`w-full max-w-full overflow-x-clip isolation-isolate ${deviceCls}`}
      style={{ background: '#f3efe8', color: text, fontFamily: fontUi }}
      data-souq-featured-cats="option-3-lifestyle-strips"
      data-souq-width="full"
      data-souq-builder-block="featured_categories"
      dir={isAr ? 'rtl' : 'ltr'}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
    >
      <div className="w-full py-0">
        {(title || settings.showNavArrows !== false) && (
          <div className="flex items-end justify-between gap-3 mb-0 sm:mb-0 w-full px-4 sm:px-6 max-w-7xl mx-auto py-5 sm:py-6">
            {title ? (
              <h2
                className="text-2xl sm:text-3xl font-black tracking-tight min-w-0 flex-1 text-start cursor-pointer"
                style={{ fontFamily: fontUi, color: accent }}
                onClick={() => onSelectRegion?.('title')}
              >
                {title}
              </h2>
            ) : (
              <span />
            )}
            {NavArrows(scrollByDir)}
          </div>
        )}

        {/* Infinite auto track — desktop 4-up · mobile 1-up · lifetime loop */}
        <div
          ref={viewportRef}
          className="w-full overflow-hidden"
          data-souq-cat-carousel="lifestyle"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div
            className="souq-cat-track"
            style={{ ...trackStyle, background: '#fff' }}
            onTransitionEnd={onTransitionEnd}
          >
            {loopItems.map((it, idx) => (
              <button
                key={`${it.id}-ls-${idx}`}
                type="button"
                onClick={() => {
                  onSelectRegion?.('item');
                  go(it.linkUrl);
                }}
                className="souq-cat-strip relative overflow-hidden cursor-pointer group min-h-[420px] sm:min-h-[500px] md:min-h-[560px]"
                style={{
                  ...slideStyle,
                  background: '#ebe4da',
                }}
              >
                <img
                  src={imgOf(it)}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover object-center"
                  style={{ objectFit: 'cover', objectPosition: 'center' }}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  onError={onCatImgError}
                />
                {/* Soft bottom veil — matches fashion ref */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(0,0,0,0) 48%, rgba(0,0,0,0.18) 72%, rgba(0,0,0,0.55) 100%)',
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 pb-7 sm:pb-9 pt-16 px-3 text-white text-center flex flex-col items-center gap-3 translate-y-0.5 transition-transform duration-500 ease-out group-hover:translate-y-0">
                  <div
                    className="text-[15px] sm:text-lg md:text-xl font-bold tracking-wide drop-shadow-sm"
                    style={{ fontFamily: fontUi, textShadow: '0 1px 8px rgba(0,0,0,0.35)' }}
                  >
                    {nameOf(it)}
                  </div>
                  <span
                    className="inline-flex w-10 h-10 sm:w-11 sm:h-11 rounded-full items-center justify-center shadow-lg transition-all duration-500 ease-out group-hover:scale-110 group-hover:-translate-y-0.5"
                    style={{
                      background: btn.bg,
                      color: btn.text,
                      boxShadow: `0 8px 22px ${btn.bg}55`,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRegion?.('cta');
                      go(it.linkUrl);
                    }}
                  >
                    <Arrow className="w-4 h-4" strokeWidth={2.5} />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
      <style>{SHARED_MOTION_CSS}</style>
    </section>
  );
};

export default SouqFeaturedCategories;
