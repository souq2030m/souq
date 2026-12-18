import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  Heart,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  LayoutGrid,
  X,
} from 'lucide-react';
import {
  CurrencyCode,
  Locale,
  ProductCardShapeId,
  ProductItem,
  ProductShowcaseTemplateId,
  ThemeConfig,
} from '../../types/theme';
import { formatCurrency, formatNumerals, localeText } from '../../utils/formatters';
import {
  getActiveDeviceConfig,
  getHeadingScaleClass,
  getImageFitClass,
  getImagePositionClass,
} from '../../utils/responsiveStyles';
import { WhatsAppBrandIcon } from './BrandIconsAndClients';
import { ShimmerImage } from './StorefrontSkeleton';
import {
  chunkCatalogForStackedShowcase,
  filterShowcaseProducts,
  showcaseGridColsClass,
} from '../../utils/filterShowcaseProducts';

interface ProductShowcaseProps {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  activeCategorySlug: string;
  onChangeCategorySlug: (slug: string) => void;
  wishlistIds: string[];
  notifiedProductIds: string[];
  onToggleWishlist: (product: ProductItem) => void;
  onQuickAdd: (product: ProductItem, selectedColor?: string, selectedSize?: string) => void;
  onOpenQuickView: (product: ProductItem) => void;
  onOpenProductPage?: (product: ProductItem) => void;
  onViewAllShop?: () => void;
  onSelectTemplate?: (template: ProductShowcaseTemplateId) => void;
  onAskWhatsApp: (product: ProductItem) => void;
  onNotifyMe: (product: ProductItem) => void;
  /** Home stack: force one of the 3 designs with a unique product slice. */
  forcedTemplate?: ProductShowcaseTemplateId;
  itemsOverride?: ProductItem[];
  showStyleSwitcher?: boolean;
  sectionDomId?: string;
}

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

function isTransparentPngUrl(url?: string | null): boolean {
  return Boolean(url && /\.png(?:$|\?)/i.test(String(url).trim()));
}

const DIAMOND_TINTS = [
  'from-[#EFE6F7] via-[#F9F5FC] to-[#E5D8F2] dark:from-[#2C2136] dark:via-[#221A2A] dark:to-[#1B1522]',
  'from-[#F9E8EE] via-[#FDF5F7] to-[#F2D5DF] dark:from-[#362029] dark:via-[#291920] dark:to-[#1F141A]',
  'from-[#F8EDE2] via-[#FDF8F2] to-[#EED9C4] dark:from-[#33271D] dark:via-[#261E17] dark:to-[#1D1712]',
  'from-[#E8F1F8] via-[#F4F9FD] to-[#D6E6F2] dark:from-[#1E2A35] dark:via-[#18222B] dark:to-[#131B22]',
];

/* ============================================================================
 * Zero-Scrollbar Infinite Auto-Smooth Swipe & Button Carousel (Mobile + Desktop)
 * - overflow-hidden: 100% impossible for browser horizontal/vertical scrollbars to appear
 * - Auto-glides infinitely with seamless triple-buffer loop
 * - Supports mobile finger swipe AND desktop mouse drag (with vertical scroll safety)
 * - Always provides crisp < > navigation buttons on both mobile & desktop
 * ========================================================================== */
function InfiniteProductCarousel({
  items,
  isRtl,
  isMobilePreview,
  autoPlayEnabled,
  locale,
  renderCard,
  showSideArrows = true,
  showProgressBar = false,
  footerRight,
  columns = 4,
}: {
  items: ProductItem[];
  isRtl: boolean;
  isMobilePreview: boolean;
  autoPlayEnabled: boolean;
  locale: Locale;
  renderCard: (product: ProductItem, baseIdx: number, isDragging: boolean) => React.ReactNode;
  showSideArrows?: boolean;
  showProgressBar?: boolean;
  footerRight?: React.ReactNode;
  columns?: number;
}) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);

  // Ensure smooth seamless looping even when a category has < 4 products
  const baseItems = useMemo(() => {
    if (items.length === 0) return [];
    if (items.length >= 4) return items;
    const expanded: ProductItem[] = [];
    while (expanded.length < 4) {
      expanded.push(...items);
    }
    return expanded;
  }, [items]);

  const count = baseItems.length;
  const tripled = useMemo(
    () => (count > 0 ? [...baseItems, ...baseItems, ...baseItems] : []),
    [baseItems, count]
  );

  const [trackIndex, setTrackIndex] = useState(count);
  const [animateTransition, setAnimateTransition] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lockedAxis: 'x' | 'y' | null;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, lockedAxis: null, moved: false });

  // Reset track position cleanly when category filter changes
  useEffect(() => {
    setAnimateTransition(false);
    setTrackIndex(count);
    const raf = window.requestAnimationFrame(() => setAnimateTransition(true));
    return () => window.cancelAnimationFrame(raf);
  }, [count, items]);

  // Measure viewport width via ResizeObserver (no polling, zero reflow thrash)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => setViewportWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Final look: readable card separation (mobile still compact 2-up; 5+ cols use sleeker gap)
  const gap = isMobilePreview || viewportWidth < 768 ? 10 : columns >= 5 ? 14 : 22;
  const cardWidth = useMemo(() => {
    const cols = Math.min(6, Math.max(1, columns || 5));
    const vw = Math.max(0, viewportWidth);
    if (vw <= 0) return isMobilePreview ? 168 : 230;
    if (isMobilePreview || vw < 768) {
      const mCols = Math.min(4, Math.max(1, cols));
      if (mCols <= 1) return Math.max(220, vw - 8);
      // Exact fit — full modern 2-up edge to edge inside stage
      return Math.max(140, Math.floor((vw - gap * (mCols - 1)) / mCols));
    }
    if (vw < 820) {
      const midCols = Math.min(3, cols);
      return Math.floor((vw - gap * (midCols - 1)) / midCols);
    }
    return Math.floor((vw - gap * (cols - 1)) / cols);
  }, [columns, gap, isMobilePreview, viewportWidth]);

  const stepPx = cardWidth + gap;

  const [inViewport, setInViewport] = useState(true);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => setInViewport(Boolean(entry?.isIntersecting)),
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const stepBy = useCallback(
    (delta: number) => {
      if (count === 0) return;
      setAnimateTransition(true);
      setTrackIndex((prev) => {
        const next = prev + delta;
        // Strict clamp prevents runaway off-screen blank boxes if transitionEnd is skipped
        if (next > count * 2) return count + 1;
        if (next < 0) return count - 1;
        return next;
      });
    },
    [count]
  );

  // Seamless infinite auto-glide (only when visible & active tab)
  useEffect(() => {
    if (!autoPlayEnabled || isPaused || isDragging || !inViewport || count <= 1) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setAnimateTransition(true);
      setTrackIndex((prev) => {
        if (prev >= count * 2) return count;
        return prev + 1;
      });
    }, 3400);
    return () => window.clearInterval(timer);
  }, [autoPlayEnabled, count, inViewport, isDragging, isPaused]);

  // Invisible wrap-around once slide transition completes
  const handleTransitionEnd = useCallback(() => {
    if (count === 0) return;
    if (trackIndex >= count * 2) {
      setAnimateTransition(false);
      setTrackIndex(count + (trackIndex % count));
    } else if (trackIndex < count) {
      setAnimateTransition(false);
      setTrackIndex(count + (((trackIndex % count) + count) % count));
    }
  }, [count, trackIndex]);

  // Safety fallback wrap timer in case browser throttles transitionend
  useEffect(() => {
    if (count === 0) return;
    if (trackIndex >= count * 2 || trackIndex < count) {
      const fallback = window.setTimeout(handleTransitionEnd, 620);
      return () => window.clearTimeout(fallback);
    }
  }, [count, handleTransitionEnd, trackIndex]);

  // Re-enable transition on next frame after silent wrap
  useEffect(() => {
    if (animateTransition) return;
    const raf = window.requestAnimationFrame(() => setAnimateTransition(true));
    return () => window.cancelAnimationFrame(raf);
  }, [animateTransition]);

  // Touch (mobile hand swipe) handlers — preserves vertical page scroll
  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    dragStateRef.current = {
      active: true,
      startX: t.clientX,
      startY: t.clientY,
      lockedAxis: null,
      moved: false,
    };
    setIsPaused(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const state = dragStateRef.current;
    const t = e.touches[0];
    if (!state.active || !t) return;
    const dx = t.clientX - state.startX;
    const dy = t.clientY - state.startY;
    if (!state.lockedAxis) {
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        state.lockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        // Vertical page scroll — release carousel so swipe-up never hangs
        if (state.lockedAxis === 'y') {
          state.active = false;
          setIsDragging(false);
          setDragOffset(0);
          setIsPaused(false);
          return;
        }
      }
    }
    if (state.lockedAxis === 'y') return;
    if (state.lockedAxis === 'x') {
      state.moved = true;
      setIsDragging(true);
      setDragOffset(dx);
    }
  };

  const finishSwipe = (dx: number) => {
    const threshold = Math.min(55, stepPx * 0.22);
    if (Math.abs(dx) > threshold) {
      const visualShift = isRtl ? dx : -dx;
      const cardsDelta = Math.max(1, Math.round(Math.abs(dx) / stepPx));
      stepBy(visualShift > 0 ? cardsDelta : -cardsDelta);
    }
    setDragOffset(0);
    window.setTimeout(() => {
      setIsDragging(false);
      setIsPaused(false);
    }, 60);
  };

  const handleTouchEnd = () => {
    const state = dragStateRef.current;
    if (!state.active) return;
    const dx = dragOffset;
    state.active = false;
    state.lockedAxis = null;
    finishSwipe(dx);
  };

  // Mouse drag handlers for desktop grab-and-swipe
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a')) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lockedAxis: 'x',
      moved: false,
    };
    setIsPaused(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const state = dragStateRef.current;
    if (!state.active) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 6) {
      state.moved = true;
      setIsDragging(true);
      setDragOffset(dx);
    }
  };

  const handleMouseUpOrLeave = () => {
    const state = dragStateRef.current;
    if (!state.active) return;
    const dx = dragOffset;
    state.active = false;
    finishSwipe(dx);
  };

  if (count === 0) return null;

  const safeTrackIndex = Math.max(0, Math.min(count * 2, trackIndex));
  const activeNormalized = ((safeTrackIndex % count) + count) % count;
  const dirMultiplier = isRtl ? 1 : -1;
  const translateX = dirMultiplier * (safeTrackIndex * stepPx) + dragOffset;
  const PrevChevron = isRtl ? ChevronRight : ChevronLeft;
  const NextChevron = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      className="relative select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        if (dragStateRef.current.active) {
          handleMouseUpOrLeave();
        } else {
          setIsPaused(false);
        }
      }}
    >
      {/* Floating Side Prev/Next Arrows (Desktop + Tablet) */}
      {showSideArrows && !isMobilePreview && (
        <>
          <button
            type="button"
            onClick={() => stepBy(-1)}
            aria-label={locale === 'ar' ? 'السابق' : 'Previous products'}
            className="inline-flex absolute start-0 sm:-start-2 top-[18%] sm:top-[22%] z-30 h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-md transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
          >
            <PrevChevron className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => stepBy(1)}
            aria-label={locale === 'ar' ? 'التالي' : 'Next products'}
            className="inline-flex absolute end-0 sm:-end-2 top-[18%] sm:top-[22%] z-30 h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-md transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
          >
            <NextChevron className="h-4 w-4" aria-hidden="true" />
          </button>
        </>
      )}

      {/* Strictly Overflow-Hidden Swipeable Stage (ZERO native scrollbars ever!) */}
      <div
        ref={viewportRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        style={{ touchAction: 'pan-y' }}
        className={`overflow-x-clip overflow-y-visible no-scrollbar max-w-full pt-3 pb-4 sm:pt-5 sm:pb-6 ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <div
          onTransitionEnd={handleTransitionEnd}
          style={{
            transform: `translate3d(${translateX}px, 0, 0)`,
            transition:
              animateTransition && !isDragging
                ? 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)'
                : 'none',
            gap: `${gap}px`,
            willChange: 'transform',
          }}
          className="flex items-stretch"
        >
          {tripled.map((product, idx) => (
            <div
              key={`${product.id}_${idx}`}
              style={{ width: `${cardWidth}px`, minWidth: `${cardWidth}px`, maxWidth: `${cardWidth}px` }}
              className="shrink-0 min-w-0 overflow-visible"
            >
              {renderCard(product, idx % count, isDragging)}
            </div>
          ))}
        </div>
      </div>

      {/* Sleek Mobile + Desktop Navigation Controls & Infinite Progress Indicator */}
      <div className="mt-3 flex items-center justify-between gap-3">
        {showProgressBar ? (
          <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--theme-primary)]/14">
            <div
              className="h-full rounded-full bg-[var(--theme-primary)] transition-all duration-300"
              style={{ width: `${Math.max(18, Math.round(((activeNormalized + 1) / count) * 100))}%` }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Carousel pages">
            {baseItems.slice(0, Math.min(count, 8)).map((item, dotIdx) => {
              const isCurrent = activeNormalized % Math.min(count, 8) === dotIdx;
              return (
                <button
                  key={`${item.id}_dot_${dotIdx}`}
                  type="button"
                  onClick={() => {
                    setAnimateTransition(true);
                    setTrackIndex(count + dotIdx);
                  }}
                  aria-label={`${locale === 'ar' ? 'انتقل إلى' : 'Go to item'} ${dotIdx + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    isCurrent
                      ? 'w-7 bg-[var(--theme-primary)]'
                      : 'w-2 bg-[var(--theme-primary)]/25 hover:bg-[var(--theme-primary)]/50'
                  }`}
                />
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2">
          {footerRight}
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepBy(-1)}
              aria-label={locale === 'ar' ? 'السابق' : 'Previous'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-xs transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
            >
              <PrevChevron className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => stepBy(1)}
              aria-label={locale === 'ar' ? 'التالي' : 'Next'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-xs transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
            >
              <NextChevron className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Merchant displayMode: grid cards OR carousel — same card renderer. */
function ProductDisplayShell({
  mode,
  columns,
  items,
  isMobilePreview,
  isRtl,
  autoPlayEnabled,
  locale,
  renderCard,
  showSideArrows = true,
  showProgressBar = false,
  footerRight,
}: {
  mode: 'grid' | 'carousel';
  columns: number;
  items: ProductItem[];
  isMobilePreview: boolean;
  isRtl: boolean;
  autoPlayEnabled: boolean;
  locale: Locale;
  renderCard: (product: ProductItem, baseIdx: number, isDragging: boolean) => React.ReactNode;
  showSideArrows?: boolean;
  showProgressBar?: boolean;
  footerRight?: React.ReactNode;
}) {
  if (mode === 'grid') {
    return (
      <div className={`grid ${showcaseGridColsClass(columns, isMobilePreview, columns)}`}>
        {items.map((product, idx) => (
          <div key={product.id} className="min-w-0">
            {renderCard(product, idx, false)}
          </div>
        ))}
      </div>
    );
  }
  return (
    <InfiniteProductCarousel
      items={items}
      isRtl={isRtl}
      isMobilePreview={isMobilePreview}
      autoPlayEnabled={autoPlayEnabled}
      locale={locale}
      columns={columns}
      showSideArrows={showSideArrows}
      showProgressBar={showProgressBar}
      footerRight={footerRight}
      renderCard={renderCard}
    />
  );
}

const STACK_TEMPLATES: ProductShowcaseTemplateId[] = [
  'products_top_selling',
  'products_new_arrivals',
  'products_deals_of_day',
  'products_boutique_rail',
];

/** 5-star row — fill from real API rating (0 reviews = empty amber outlines, never invent). */
function FiveStarRow({
  rating,
  reviewCount,
  useArabicNumerals,
  compact,
}: {
  rating: number;
  reviewCount: number;
  useArabicNumerals: boolean;
  compact?: boolean;
}) {
  const score = Math.max(0, Math.min(5, Number(rating) || 0));
  const filled = Math.round(score);
  const starCls = compact ? 'h-3 w-3' : 'h-4 w-4';
  return (
    <div
      className="inline-flex items-center gap-px min-w-0 overflow-hidden"
      aria-label={`${score.toFixed(1)} / 5 · ${reviewCount || 0}`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${starCls} shrink-0 ${
            n <= filled
              ? 'fill-amber-400 text-amber-400'
              : 'fill-amber-400/15 text-amber-500'
          }`}
          aria-hidden="true"
        />
      ))}
      {/* Compact (2-up mobile) = stars only — score text collides with WA/cart */}
      {!compact ? (
        <>
          <span className="font-theme-mono ms-1 text-[11px] font-semibold text-[var(--theme-text)] tabular-nums leading-none">
            {formatNumerals(score.toFixed(1), useArabicNumerals)}
          </span>
          <span className="font-theme-mono text-[10px] text-[var(--theme-text-muted)] tabular-nums leading-none">
            ({formatNumerals(reviewCount || 0, useArabicNumerals)})
          </span>
        </>
      ) : null}
    </div>
  );
}

/**
 * Card info — tight 3 rows: Category+SKU · Title+Price · 5★ + actions.
 */
function ProductCardInfoFooter({
  product,
  locale,
  currency,
  useArabicNumerals,
  showRatings,
  actions,
  onOpenTitle,
}: {
  product: ProductItem;
  locale: Locale;
  currency: CurrencyCode;
  useArabicNumerals: boolean;
  showRatings: boolean;
  actions: React.ReactNode;
  onOpenTitle?: () => void;
}) {
  const cat = localeText(product.categoryLabel, locale).trim();
  const sku = String(product.sku || '').trim();
  const meta =
    cat && sku ? `${cat} · ${sku}` : cat || (sku ? (locale === 'ar' ? `رمز المنتج ${sku}` : `SKU ${sku}`) : '');

  return (
    <div className="mt-auto flex min-h-0 flex-col gap-0.5 p-2 sm:p-3">
      <div className="min-w-0 space-y-0.5">
        {/* Row 1 — category + SKU */}
        {meta ? (
          <p className="text-start text-[9px] sm:text-[10px] font-medium text-[var(--theme-text-muted)] line-clamp-1 leading-tight">
            {meta}
          </p>
        ) : null}
        {/* Row 2 — title + price */}
        {onOpenTitle ? (
          <button
            type="button"
            onClick={onOpenTitle}
            className="text-start text-[12px] sm:text-[13px] font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] line-clamp-2 cursor-pointer transition-colors w-full leading-snug"
          >
            {localeText(product.title, locale)}
          </button>
        ) : (
          <h3 className="text-start text-[12px] sm:text-[13px] font-semibold text-[var(--theme-text)] line-clamp-2 leading-snug">
            {localeText(product.title, locale)}
          </h3>
        )}
        <p className="font-theme-mono text-[12px] sm:text-[13px] font-bold text-[var(--theme-text)] tabular-nums leading-tight">
          {formatCurrency(product.priceSar, currency, locale, useArabicNumerals)}
          {product.compareAtSar && product.compareAtSar > product.priceSar ? (
            <span className="ms-1 text-[9px] sm:text-[10px] font-medium text-[var(--theme-text-muted)] line-through tabular-nums">
              {formatCurrency(product.compareAtSar, currency, locale, useArabicNumerals)}
            </span>
          ) : null}
        </p>
      </div>

      {/* Row 3 — 5 stars + WA / cart (no overlap on narrow 2-up cards) */}
      <div className="mt-0.5 flex items-center justify-between gap-1.5 pt-1 border-t border-[var(--theme-border)]/60 min-w-0">
        {showRatings ? (
          <div className="min-w-0 flex-1 overflow-hidden">
            <FiveStarRow
              rating={product.rating}
              reviewCount={product.reviewCount}
              useArabicNumerals={useArabicNumerals}
              compact
            />
          </div>
        ) : (
          <span className="min-w-0 flex-1 text-[11px] text-[var(--theme-text-muted)] line-clamp-1">
            {meta}
          </span>
        )}
        <div className="flex items-center gap-1 shrink-0 ms-auto">{actions}</div>
      </div>
    </div>
  );
}

/** Resolves card & media corner/silhouette classes across all 4 Product Showcase designs. */
function getProductCardShapeClasses(
  shape: ProductCardShapeId | undefined,
  isMobile: boolean,
): {
  card: string;
  media: string;
  frameOuter: string;
  frameInner: string;
  rollingCard: string;
} {
  switch (shape) {
    case 'sharp':
      return {
        card: 'rounded-none',
        media: 'rounded-none',
        frameOuter: 'rounded-none',
        frameInner: 'rounded-none',
        rollingCard: 'rounded-none',
      };
    case 'arch':
      return {
        card: 'rounded-t-[999px] rounded-b-[18px]',
        media: 'rounded-t-[999px]',
        frameOuter: 'rounded-t-[999px] rounded-b-[18px]',
        frameInner: 'rounded-t-[999px] rounded-b-[14px]',
        rollingCard: 'rounded-t-[150px] rounded-b-[24px]',
      };
    case 'pill':
      return {
        card: isMobile ? 'rounded-[24px]' : 'rounded-[32px]',
        media: isMobile ? 'rounded-t-[24px]' : 'rounded-t-[32px]',
        frameOuter: isMobile ? 'rounded-[28px]' : 'rounded-[36px]',
        frameInner: isMobile ? 'rounded-[24px]' : 'rounded-[31px]',
        rollingCard: 'rounded-[36px] sm:rounded-[42px]',
      };
    case 'angled':
      return {
        card: 'rounded-tl-[30px] rounded-br-[30px] rounded-tr-[6px] rounded-bl-[6px]',
        media: 'rounded-tl-[28px] rounded-tr-[4px]',
        frameOuter: 'rounded-tl-[34px] rounded-br-[34px] rounded-tr-[8px] rounded-bl-[8px]',
        frameInner: 'rounded-tl-[29px] rounded-br-[29px] rounded-tr-[5px] rounded-bl-[5px]',
        rollingCard: 'rounded-tl-[36px] rounded-br-[36px] rounded-tr-[10px] rounded-bl-[10px]',
      };
    case 'rounded':
    default:
      return {
        card: isMobile ? 'rounded-[12px]' : 'rounded-[20px]',
        media: '',
        frameOuter: 'rounded-[18px] sm:rounded-[22px]',
        frameInner: isMobile ? 'rounded-[13px]' : 'rounded-[15px] sm:rounded-[18px]',
        rollingCard: 'rounded-[24px] sm:rounded-[28px]',
      };
  }
}

/**
 * Design 03 — same coverflow as Featured Categories Rolling 3D, but for products.
 * Card chrome matches Design 01 (white footer · title · price · rating · WA + cart).
 */
const ProductRolling3DStage: React.FC<{
  items: ProductItem[];
  locale: Locale;
  currency: CurrencyCode;
  isRtl: boolean;
  isMobilePreview: boolean;
  motionEnabled: boolean;
  useArabicNumerals: boolean;
  imgClass: string;
  cardShape?: ProductCardShapeId;
  hoverZoom: boolean;
  showRatings: boolean;
  showWhatsApp: boolean;
  wishlistIds: string[];
  onOpen: (product: ProductItem) => void;
  onQuickAdd: (product: ProductItem) => void;
  onToggleWishlist: (product: ProductItem) => void;
  onAskWhatsApp: (product: ProductItem) => void;
}> = ({
  items,
  locale,
  currency,
  isRtl,
  isMobilePreview,
  motionEnabled,
  useArabicNumerals,
  imgClass,
  cardShape,
  hoverZoom,
  showRatings,
  showWhatsApp,
  wishlistIds,
  onOpen,
  onQuickAdd,
  onToggleWishlist,
  onAskWhatsApp,
}) => {
  const shapeCls = getProductCardShapeClasses(cardShape, isMobilePreview);
  const count = items.length;
  // Start on middle card so coverflow opens with 5 images (2 | center | 2)
  const [activeIndex, setActiveIndex] = useState(count >= 5 ? 2 : count >= 3 ? 1 : 0);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number; axis: 'x' | 'y' | null } | null>(null);
  const safeIndex = count > 0 ? ((activeIndex % count) + count) % count : 0;
  const PrevChevron = isRtl ? ChevronRight : ChevronLeft;
  const NextChevron = isRtl ? ChevronLeft : ChevronRight;

  const goNext = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  // Smooth auto-glide 3D motion (pauses cleanly on hover or hidden tab)
  useEffect(() => {
    if (!motionEnabled || isHovered || count <= 1) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setActiveIndex((prev) => (prev + 1) % count);
    }, 4200);
    return () => window.clearInterval(id);
  }, [motionEnabled, isHovered, count]);

  const getRelativeOffset = (idx: number) => {
    let diff = idx - safeIndex;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    return diff;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    setIsHovered(true);
    touchStartRef.current = { x: t.clientX, y: t.clientY, axis: null };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    const t = e.touches[0];
    if (!start || !t || start.axis) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) <= 6 && Math.abs(dy) <= 6) return;
    start.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    if (start.axis === 'y') {
      touchStartRef.current = null;
      setIsHovered(false);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.axis === 'y') return;
    const delta = e.changedTouches[0].clientX - start.x;
    if (Math.abs(delta) > 36) {
      if (delta < 0) {
        isRtl ? goPrev() : goNext();
      } else {
        isRtl ? goNext() : goPrev();
      }
    }
    window.setTimeout(() => setIsHovered(false), 3000);
  };

  if (count === 0) return null;

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{ touchAction: 'pan-y' }}
      className="relative rounded-[28px] bg-gradient-to-b from-[var(--theme-bg-secondary)]/55 via-[var(--theme-bg)]/30 to-transparent px-0 sm:px-4 pt-3 sm:pt-5 pb-3 sm:pb-4 overflow-x-clip overflow-y-visible"
    >
      {/* Ambient Animated Frosted Glass Aurora Glow Behind Center Stage */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]">
        <motion.div
          animate={
            motionEnabled
              ? { scale: [1, 1.12, 1], opacity: [0.42, 0.62, 0.42] }
              : { scale: 1, opacity: 0.45 }
          }
          transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 h-[270px] w-[360px] sm:h-[340px] sm:w-[540px] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, color-mix(in srgb, var(--theme-primary) 24%, #DDB677 32%) 0%, transparent 72%)',
          }}
        />
        <motion.div
          animate={
            motionEnabled
              ? { x: [-28, 28, -28], opacity: [0.22, 0.36, 0.22] }
              : { x: 0, opacity: 0.25 }
          }
          transition={{ duration: 8.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-1/2 bottom-2 -translate-x-1/2 h-[120px] w-[300px] sm:w-[460px] rounded-full bg-[#DDB677]/25 blur-3xl"
        />
      </div>

      <div
        className={`relative mx-auto flex items-center justify-center ${
          isMobilePreview ? 'h-[365px] w-full' : 'h-[385px] sm:h-[420px] lg:h-[445px] w-full'
        }`}
        style={{ perspective: isMobilePreview ? '950px' : '1250px' }}
      >
        {items.map((product, idx) => {
          const offset = getRelativeOffset(idx);
          const absOffset = Math.abs(offset);
          const isCenter = offset === 0;
          const isVisible = absOffset <= 2;
          const dirSign = isRtl ? -1 : 1;
          const title = localeText(product.title, locale);
          const isWishlisted = wishlistIds.includes(product.id);
          const xPos = isMobilePreview
            ? offset === 0
              ? 0
              : absOffset === 1
                ? offset * 140 * dirSign
                : offset * 124 * dirSign
            : offset === 0
              ? 0
              : absOffset === 1
                ? offset * 212 * dirSign
                : offset * 190 * dirSign;
          const scaleVal = isCenter
            ? 1.02
            : absOffset === 1
              ? isMobilePreview
                ? 0.78
                : 0.82
              : isMobilePreview
                ? 0.62
                : 0.66;
          const rotateYVal = isCenter
            ? 0
            : absOffset === 1
              ? -offset * 14 * dirSign
              : -offset * 22 * dirSign;
          const yVal = isCenter ? -6 : absOffset === 1 ? 8 : 16;
          const opacityVal = !isVisible ? 0 : isCenter ? 1 : absOffset === 1 ? 0.86 : 0.64;
          const pct =
            product.compareAtSar && product.compareAtSar > product.priceSar
              ? Math.round(
                  ((product.compareAtSar - product.priceSar) / product.compareAtSar) * 100,
                )
              : 0;
          const isPng = isTransparentPngUrl(product.primaryImage);

          return (
            <motion.article
              key={product.id}
              initial={false}
              animate={{
                x: xPos,
                y: yVal,
                scale: scaleVal,
                rotateY: rotateYVal,
                opacity: opacityVal,
                zIndex: 30 - absOffset * 8,
              }}
              whileHover={
                motionEnabled && isVisible
                  ? { y: isCenter ? -12 : yVal - 4, scale: isCenter ? 1.04 : scaleVal * 1.03 }
                  : undefined
              }
              transition={
                motionEnabled
                  ? { type: 'spring', stiffness: 235, damping: 26, mass: 0.9 }
                  : { duration: 0 }
              }
              onClick={() => {
                if (isCenter) onOpen(product);
                else setActiveIndex(idx);
              }}
              role="button"
              tabIndex={isVisible ? 0 : -1}
              aria-label={
                isCenter
                  ? `${locale === 'ar' ? 'عرض المنتج' : 'Open'} ${title}`
                  : `${locale === 'ar' ? 'عرض منتج' : 'Focus'} ${title}`
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (isCenter) onOpen(product);
                  else setActiveIndex(idx);
                }
              }}
              className={`group absolute flex flex-col overflow-hidden ${shapeCls.rollingCard} border-0 select-none cursor-pointer will-change-transform ${
                isMobilePreview
                  ? 'w-[200px] h-[338px]'
                  : 'w-[218px] sm:w-[248px] lg:w-[272px] xl:w-[286px] h-[358px] sm:h-[392px] lg:h-[418px]'
              } ${
                isCenter
                  ? 'bg-white/62 dark:bg-[#191518]/66 backdrop-blur-2xl shadow-[0_34px_75px_-22px_rgba(36,20,14,0.28),inset_0_1px_1px_rgba(255,255,255,0.9)] dark:shadow-[0_34px_75px_-22px_rgba(0,0,0,0.68),inset_0_1px_1px_rgba(255,255,255,0.16)]'
                  : 'bg-white/44 dark:bg-[#171316]/46 backdrop-blur-xl shadow-[0_22px_48px_-22px_rgba(36,20,14,0.18),inset_0_1px_1px_rgba(255,255,255,0.6)] dark:shadow-[0_22px_48px_-22px_rgba(0,0,0,0.52),inset_0_1px_1px_rgba(255,255,255,0.1)]'
              }`}
              style={{ pointerEvents: isVisible ? 'auto' : 'none' }}
            >
              {/* Luminous Top Glass Edge Reflection */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 z-30 h-px bg-gradient-to-r from-transparent via-white/95 dark:via-white/35 to-transparent"
              />
              {/* Animated Glass Light Sweep on Hover */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 -translate-x-full bg-gradient-to-r from-transparent via-white/30 dark:via-white/10 to-transparent skew-x-[-20deg] transition-transform duration-1000 ease-out group-hover:translate-x-[200%]"
              />

              {/* Borderless Frosted Glass Image Stage with Floating Product Motion */}
              <div className="relative aspect-square sm:aspect-[4/4.1] w-full shrink-0 overflow-hidden bg-gradient-to-b from-white/30 via-[var(--theme-bg-secondary)]/30 to-transparent dark:from-white/[0.04] dark:via-transparent dark:to-transparent flex items-center justify-center">
                {product.primaryImage ? (
                  <>
                    <motion.div
                      animate={
                        isCenter && motionEnabled && isPng
                          ? { y: [0, -7, 0] }
                          : { y: 0 }
                      }
                      transition={
                        isCenter && motionEnabled && isPng
                          ? { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }
                          : { duration: 0.3 }
                      }
                      className="h-full w-full flex items-center justify-center"
                    >
                      <img
                        src={product.primaryImage}
                        alt={title}
                        referrerPolicy="no-referrer"
                        loading={absOffset <= 1 ? 'eager' : 'lazy'}
                        decoding="async"
                        className={`h-full w-full ${
                          isPng
                            ? 'object-contain object-center p-3.5 sm:p-5 selia-png-fit drop-shadow-[0_18px_22px_rgba(24,14,9,0.2)]'
                            : `${imgClass} object-center`
                        } ${
                          motionEnabled && hoverZoom && isCenter
                            ? 'transition-transform duration-700 ease-out group-hover:scale-[1.06]'
                            : ''
                        }`}
                      />
                    </motion.div>
                    {/* Synchronized Floating Pedestal Shadow for PNG Cutouts */}
                    {isPng && (
                      <motion.div
                        aria-hidden="true"
                        animate={
                          isCenter && motionEnabled
                            ? { scaleX: [1, 0.88, 1], opacity: [0.3, 0.16, 0.3] }
                            : { scaleX: 1, opacity: 0.18 }
                        }
                        transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
                        className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 h-3 w-3/5 rounded-full bg-black/35 blur-md"
                      />
                    )}
                  </>
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[var(--theme-text-muted)]">
                    <ShoppingBag className="h-8 w-8" aria-hidden="true" />
                  </div>
                )}

                {pct > 0 && (
                  <span className="absolute top-3.5 start-3.5 z-20 rounded-full bg-[#E11D48]/90 backdrop-blur-md px-2.5 py-0.5 font-theme-mono text-[11px] font-bold text-white shadow-[0_8px_18px_-4px_rgba(225,29,72,0.55)] tabular-nums">
                    -{formatNumerals(pct, useArabicNumerals)}%
                  </span>
                )}

                {!product.inStock && (
                  <span className="absolute top-3.5 start-3.5 z-20 rounded-full bg-black/65 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-semibold text-white">
                    {locale === 'ar' ? 'نفدت الكمية' : 'Sold Out'}
                  </span>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWishlist(product);
                  }}
                  aria-label={locale === 'ar' ? 'المفضلة' : 'Toggle wishlist'}
                  className={`absolute top-3.5 end-3.5 z-30 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/75 dark:bg-black/45 backdrop-blur-md shadow-md transition-all hover:scale-110 cursor-pointer ${
                    isWishlisted
                      ? 'text-rose-500'
                      : 'text-neutral-700 dark:text-white hover:text-rose-500'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} aria-hidden="true" />
                </button>
              </div>

              {/* Seamless Translucent Frosted Glass Footer */}
              <div className="flex-1 bg-white/65 dark:bg-[#141013]/72 backdrop-blur-md">
                <ProductCardInfoFooter
                  product={product}
                  locale={locale}
                  currency={currency}
                  useArabicNumerals={useArabicNumerals}
                  showRatings={showRatings}
                  onOpenTitle={() => onOpen(product)}
                  actions={
                    <>
                      {showWhatsApp && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAskWhatsApp(product);
                          }}
                          aria-label={locale === 'ar' ? 'استفسار واتساب' : 'Ask on WhatsApp'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#16A34A]/12 text-[#16A34A] hover:bg-[#16A34A] hover:text-white transition-all hover:scale-105 cursor-pointer"
                        >
                          <WhatsAppBrandIcon className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (product.inStock) onQuickAdd(product);
                        }}
                        aria-label={locale === 'ar' ? 'أضف إلى السلة' : 'Add to bag'}
                        disabled={!product.inStock}
                        className="inline-flex h-7 w-8 items-center justify-center rounded-full bg-[var(--theme-primary)] text-white shadow-[0_6px_14px_-4px_rgba(74,51,42,0.5)] hover:brightness-110 hover:scale-105 active:scale-95 transition-all cursor-pointer disabled:opacity-40"
                      >
                        <ShoppingCart className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </>
                  }
                />
              </div>
            </motion.article>
          );
        })}

        {count > 1 && (
          <>
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              onClick={goPrev}
              aria-label={locale === 'ar' ? 'المنتج السابق' : 'Previous product'}
              className="absolute start-1 sm:start-3 top-[42%] -translate-y-1/2 z-40 inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white/75 dark:bg-[#1E191D]/70 backdrop-blur-xl text-[#24181D] dark:text-white shadow-[0_12px_28px_-8px_rgba(0,0,0,0.22)] transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
            >
              <PrevChevron className="h-5 w-5" aria-hidden="true" />
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              onClick={goNext}
              aria-label={locale === 'ar' ? 'المنتج التالي' : 'Next product'}
              className="absolute end-1 sm:end-3 top-[42%] -translate-y-1/2 z-40 inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white/75 dark:bg-[#1E191D]/70 backdrop-blur-xl text-[#24181D] dark:text-white shadow-[0_12px_28px_-8px_rgba(0,0,0,0.22)] transition-colors hover:bg-[var(--theme-primary)] hover:text-white cursor-pointer"
            >
              <NextChevron className="h-5 w-5" aria-hidden="true" />
            </motion.button>
          </>
        )}
      </div>

      {count > 1 && count <= 24 && (
        <div className="mt-3 flex items-center justify-center gap-1.5 px-2 py-1 mx-auto w-fit max-w-full overflow-x-auto">
          {items.map((product, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={`prod_roll_dot_${product.id}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={localeText(product.title, locale)}
                className="p-0.5 cursor-pointer shrink-0"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    isActive
                      ? 'w-6 bg-[var(--theme-primary)]'
                      : 'w-1.5 bg-[var(--theme-text)]/22 hover:bg-[var(--theme-text)]/45'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/** Home: renders all 4 Product Showcase designs (01–04) stacked, 5 products per row. */
export const StackedProductShowcases: React.FC<
  Omit<ProductShowcaseProps, 'forcedTemplate' | 'itemsOverride' | 'sectionDomId'>
> = memo(function StackedProductShowcases(props) {
  const catalog = props.config.catalog || [];
  const chunks = useMemo(
    () => chunkCatalogForStackedShowcase(catalog, 5, STACK_TEMPLATES.length),
    [catalog],
  );
  if (!props.config.productShowcase?.enabled) return null;
  if (catalog.length === 0) {
    const isAr = props.locale === 'ar';
    return (
      <section
        id="products"
        aria-label={isAr ? 'معرض المنتجات' : 'Featured Products'}
        className="perf-section w-full bg-[var(--theme-bg)] py-10 sm:py-14 border-b border-[var(--theme-border)]"
      >
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-primary)] mb-1">
                {props.config.productShowcase.sectionKicker?.[props.locale] ||
                  (isAr ? 'مختارات مميزة' : 'Featured Picks')}
              </p>
              <h2 className="font-theme-display text-2xl sm:text-3xl font-semibold text-[var(--theme-text)]">
                {props.config.productShowcase.sectionTitle?.[props.locale] ||
                  (isAr ? 'منتجات مميزة' : 'Featured Products')}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
              {isAr
                ? 'لا توجد منتجات بعد — أضف منتجاتك من لوحة تحكم المتجر لتظهر هنا تلقائياً'
                : 'No products yet — add products from your Store Dashboard to display them here automatically'}
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-5">
            {[1, 2, 3, 4, 5].map((slot) => (
              <div
                key={slot}
                className="overflow-hidden rounded-2xl border border-dashed border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-3 sm:p-4"
              >
                <div className="aspect-[4/5] w-full overflow-hidden rounded-xl bg-[var(--theme-bg-secondary)] mb-3">
                  <img
                    src="/images/souq-placeholder-product.svg"
                    alt={isAr ? `مساحة منتج ${slot}` : `Product slot ${slot}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover opacity-80"
                  />
                </div>
                <p className="text-xs sm:text-sm font-semibold text-[var(--theme-text)] truncate">
                  {isAr ? `مساحة منتج افتراضية 0${slot}` : `Product Placeholder 0${slot}`}
                </p>
                <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5 truncate">
                  {isAr ? 'يتم تحديثه تلقائياً من لوحة التحكم' : 'Syncs automatically from Dashboard'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      {STACK_TEMPLATES.map((tpl, idx) => {
        const items = chunks[idx] || [];
        if (items.length === 0) return null;
        return (
          <ProductShowcase
            key={tpl}
            {...props}
            forcedTemplate={tpl}
            itemsOverride={items}
            showStyleSwitcher={false}
            sectionDomId={idx === 0 ? 'products' : `products-${tpl}`}
          />
        );
      })}
    </>
  );
});

export const ProductShowcase: React.FC<ProductShowcaseProps> = memo(function ProductShowcase({
  config,
  locale,
  currency,
  isMobilePreview,
  activeCategorySlug,
  onChangeCategorySlug,
  wishlistIds,
  notifiedProductIds,
  onToggleWishlist,
  onQuickAdd,
  onOpenQuickView,
  onOpenProductPage,
  onViewAllShop,
  onSelectTemplate,
  onAskWhatsApp,
  onNotifyMe,
  forcedTemplate,
  itemsOverride,
  showStyleSwitcher = true,
  sectionDomId,
}) {
  const { productShowcase, featuredCategories, catalog, general, whatsapp, identity } = config;
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = general.enableAnimations && !prefersReducedMotion;
  const isRtl = locale === 'ar';
  const activeTemplate = forcedTemplate || productShowcase.selectedTemplate;

  const filteredProducts = useMemo(() => {
    if (Array.isArray(itemsOverride)) return itemsOverride;
    return filterShowcaseProducts(catalog, productShowcase, activeCategorySlug);
  }, [itemsOverride, catalog, productShowcase, activeCategorySlug]);

  const displayMode = productShowcase.displayMode === 'grid' ? 'grid' : 'carousel';
  const perRowDesktop = forcedTemplate
    ? Math.max(5, productShowcase.productsPerRowDesktop || 5)
    : productShowcase.productsPerRowDesktop || 5;
  // Live phones often keep viewport=desktop — detect real narrow width too
  const [narrowPhone, setNarrowPhone] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const apply = () => setNarrowPhone(Boolean(mq.matches));
    apply();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    mq.addListener(apply);
    return () => mq.removeListener(apply);
  }, []);
  const isMobileUi = isMobilePreview || narrowPhone;
  // Mobile Owner order: always clean 2-up (mazeed better)
  const perRowMobile = 2;
  const perRow = isMobileUi ? perRowMobile : perRowDesktop;
  // Mobile: 2-up carousel (swipe) — responsive, no section overlap
  const mobileDisplayMode: 'grid' | 'carousel' = isMobileUi ? 'carousel' : displayMode;
  // Stacked home blocks: hide noisy category pills (40–50 cats flood the row)
  const showCategoryTabs =
    showStyleSwitcher && !forcedTemplate && (productShowcase.categoryMode || 'all') === 'all';

  if (!productShowcase.enabled || catalog.length === 0) return null;
  if (filteredProducts.length === 0) return null;

  const deviceCfg = getActiveDeviceConfig(config, isMobilePreview);
  const cardImgClass = `${getImageFitClass(
    productShowcase.imageFit === 'contain' || deviceCfg.imageFit === 'contain' ? 'contain' : 'cover'
  )} ${getImagePositionClass(deviceCfg.imagePosition)}`;
  const sectionHeadingClass = getHeadingScaleClass(deviceCfg.textScale, isMobilePreview);
  const cardShapeCls = getProductCardShapeClasses(productShowcase.cardShape, isMobileUi);

  const ViewArrow = isRtl ? ArrowLeft : ArrowRight;

  const featuredTabs = featuredCategories.items
    .filter((c) => c.enabled)
    .map((c) => ({ slug: c.slug, label: c.title }));
  const packTab =
    featuredTabs.length > 0 &&
    featuredTabs.every((c) =>
      /^(abayas|dresses|bags|shoes|accessories)$/i.test(String(c.slug || '')),
    );
  const catalogTabs: { slug: string; label: { en: string; ar: string } }[] = [];
  if (packTab || featuredTabs.length === 0) {
    const seen = new Set<string>();
    for (const p of catalog) {
      const slug = String(p.categorySlug || '').trim();
      if (!slug || slug === 'all') continue;
      const key = slug.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      catalogTabs.push({
        slug,
        label: {
          en: p.categoryLabel?.en || slug,
          ar: p.categoryLabel?.ar || p.categoryLabel?.en || slug,
        },
      });
      if (catalogTabs.length >= 12) break;
    }
  }
  const tabs = [
    { slug: 'all', label: { en: 'All', ar: 'الكل' } },
    ...((packTab || featuredTabs.length === 0) && catalogTabs.length > 0
      ? catalogTabs
      : featuredTabs),
  ];

  const openDetails = (product: ProductItem) => {
    if (onOpenProductPage) {
      onOpenProductPage(product);
    } else {
      onOpenQuickView(product);
    }
  };

  /* Inline quick showcase style switcher — hidden on stacked home blocks */
  const renderStyleSwitcher = () => {
    if (!showStyleSwitcher) return null;
    const visibleTabs = tabs.slice(0, 9);
    return (
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        {showCategoryTabs ? (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label={locale === 'ar' ? 'تصفية المنتجات' : 'Filter products by category'}
          >
            {visibleTabs.map((tab) => {
              const isActive = activeCategorySlug === tab.slug;
              return (
                <button
                  key={tab.slug}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onChangeCategorySlug(tab.slug)}
                  className={`min-h-[34px] rounded-full px-3.5 text-xs font-medium whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-[var(--theme-primary)] text-white shadow-xs'
                      : 'border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  {localeText(tab.label, locale)}
                </button>
              );
            })}
          </div>
        ) : (
          <div />
        )}

        {onSelectTemplate && !forcedTemplate && (
          <div
            className={`inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-1 shadow-xs ${
              isMobilePreview ? 'w-full justify-between' : ''
            }`}
          >
            {(
              [
                { id: 'products_top_selling', en: '01 Top Selling', ar: '01 الأكثر مبيعاً' },
                { id: 'products_new_arrivals', en: '02 New Arrivals', ar: '02 وصل حديثاً' },
                { id: 'products_deals_of_day', en: '03 Rolling 3D', ar: '03 عرض ثلاثي' },
                { id: 'products_boutique_rail', en: '04 Boutique Rail', ar: '04 رِيل البوتيك' },
              ] as const
            ).map((mode) => {
              const active = activeTemplate === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onSelectTemplate(mode.id)}
                  className={`rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    isMobilePreview ? 'flex-1 text-center' : ''
                  } ${
                    active
                      ? 'bg-[var(--theme-primary)] text-white shadow-xs'
                      : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  {locale === 'ar' ? mode.ar : mode.en}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  /* =========================================================================
   * DESIGN 01: TOP SELLING PRODUCTS — Separate Banner + Separate Products Card
   * (Both independently show/hide, custom BG color & custom BG image per store)
   * ======================================================================= */
  if (activeTemplate === 'products_top_selling') {
    const showBanner = productShowcase.showTopSellingBanner !== false;
    const showProductsRow = productShowcase.showTopSellingProducts !== false;
    if (!showBanner && !showProductsRow) return null;

    const bannerBgColor = String(productShowcase.topSellingBannerBgColor || '').trim();
    const bannerBgImage = String(productShowcase.topSellingBannerBgImage || '').trim();
    const bannerOverlayPct =
      typeof productShowcase.topSellingBannerOverlayOpacity === 'number'
        ? Math.max(0, Math.min(90, productShowcase.topSellingBannerOverlayOpacity))
        : 55;

    return (
      <section
        id={sectionDomId || 'products'}
        aria-labelledby="products-top-selling-heading"
        className="perf-section w-full max-w-full overflow-x-clip bg-[var(--theme-bg)] py-4 sm:py-7 border-b border-[var(--theme-border)]"
      >
        <div className={`mx-auto max-w-[1380px] space-y-4 sm:space-y-6 ${isMobileUi ? 'px-1.5' : 'px-4 sm:px-6 lg:px-8'}`}>
          {renderStyleSwitcher()}

          {/* SECTION A (TOP): Independent Top Selling Banner (Custom BG Color + BG Image + Hideable) */}
          {showBanner && (
            <div
              style={
                bannerBgColor
                  ? { backgroundColor: bannerBgColor }
                  : undefined
              }
              className={`relative overflow-hidden border border-[var(--theme-border)] text-white shadow-[0_24px_60px_-30px_rgba(36,22,26,0.28)] ${
                bannerBgColor
                  ? ''
                  : 'bg-gradient-to-br from-[#2B1722] via-[var(--theme-primary)] to-[#442334]'
              } ${isMobileUi ? 'rounded-[14px] px-4 py-6' : 'rounded-[26px] px-6 py-8 sm:px-10 sm:py-11'}`}
            >
              {/* Optional Custom Background Image */}
              {bannerBgImage && (
                <>
                  <img
                    src={bannerBgImage}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                  />
                  <div
                    aria-hidden="true"
                    style={{
                      backgroundColor: bannerBgColor || '#1C1410',
                      opacity: bannerOverlayPct / 100,
                    }}
                    className="pointer-events-none absolute inset-0"
                  />
                </>
              )}

              {/* Illuminated Golden Arch Halo (Desktop/Tablet only so mobile stays clean) */}
              <div
                aria-hidden="true"
                className="hidden sm:block pointer-events-none absolute end-[6%] sm:end-[10%] top-4 h-64 w-64 sm:h-80 sm:w-80 rounded-full border-[3px] border-[#F8DFB4]/75 shadow-[0_0_55px_rgba(248,223,180,0.45),inset_0_0_40px_rgba(248,223,180,0.22)] opacity-85"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 start-1/3 h-64 w-64 rounded-full bg-white/10 blur-3xl"
              />

              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
                {/* Left Editorial Copy + Crown + View All — Mobile keeps only essential readable heading + CTA */}
                <motion.div
                  initial={motionEnabled ? { opacity: 0, y: 14 } : false}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, ease: LUXURY_EASE }}
                  className="max-w-lg"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 mb-2 sm:mb-2.5">
                    <span className="inline-flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F7D794] to-[#C89B49] text-[#2B1722] shadow-md shrink-0">
                      <Crown className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                    </span>
                    <span className={`${isMobilePreview ? 'hidden' : 'hidden sm:inline'} text-xs font-medium tracking-[0.14em] uppercase text-white/80`}>
                      {productShowcase.sectionKicker[locale]}
                    </span>
                    <h2
                      id="products-top-selling-heading"
                      className={`${isMobilePreview ? 'block' : 'sm:hidden'} font-theme-display text-lg font-semibold leading-tight tracking-tight text-white`}
                    >
                      {locale === 'ar' ? 'المنتجات الأكثر مبيعاً' : 'Top Selling Products'}
                    </h2>
                  </div>

                  <h2
                    className={`${isMobilePreview ? 'hidden' : 'hidden sm:block'} font-theme-display text-3xl lg:text-[44px] font-semibold leading-[1.08] tracking-tight text-white mb-2.5`}
                  >
                    {locale === 'ar' ? 'المنتجات الأكثر مبيعاً' : 'Top Selling Products'}
                  </h2>

                  <p className={`${isMobilePreview ? 'hidden' : 'hidden sm:block'} text-sm text-white/85 leading-relaxed mb-5 max-w-md`}>
                    {locale === 'ar'
                      ? `تسوق المنتجات الأكثر طلباً في ${identity.storeName.ar} والمفضلة لدى عملائنا.`
                      : `Shop the most popular products from ${identity.storeName.en} loved by our customers.`}
                  </p>

                  {productShowcase.showViewAllLink && (
                    <button
                      type="button"
                      onClick={() => onViewAllShop?.()}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-5 text-xs font-semibold text-[#2B1722] shadow-md transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
                    >
                      <span>{locale === 'ar' ? 'عرض الكل' : 'View All'}</span>
                      <ViewArrow className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </motion.div>

                {/* Right Luxury Boutique Gift Vignette (Desktop/Tablet) */}
                {!isMobilePreview && (
                  <div className="hidden md:flex items-end gap-4 pe-4">
                    <div className="relative rounded-2xl border border-white/25 bg-white/14 backdrop-blur-sm px-5 py-4 text-center shadow-xl">
                      <Crown className="mx-auto h-6 w-6 text-[#F7D794] mb-1.5" aria-hidden="true" />
                      <p className="font-theme-display text-base font-semibold tracking-wider text-white">
                        {identity.storeName[locale]}
                      </p>
                      <p className="text-[11px] text-white/80 mt-0.5">
                        {locale === 'ar' ? 'تغليف هدايا فاخر مجاني' : 'Complimentary Luxury Gift Box'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION B (BOTTOM): Independent Top Selling Products Showcase */}
          {showProductsRow && (
            <div className={`relative overflow-x-clip max-w-full border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] shadow-[0_20px_50px_-30px_rgba(36,22,26,0.22)] ${isMobileUi ? 'rounded-[14px] p-2' : 'rounded-[26px] px-4 py-5 sm:px-8 sm:py-7'}`}>
              <ProductDisplayShell
                mode={mobileDisplayMode}
                columns={perRow}
                items={filteredProducts}
                isRtl={isRtl}
                isMobilePreview={isMobileUi}
                autoPlayEnabled={motionEnabled && productShowcase.autoPlaySlider !== false}
                locale={locale}
                showSideArrows={!isMobileUi}
                showProgressBar={!isMobileUi}
                renderCard={(product, _baseIdx, dragging) => {
                  const isWishlisted = wishlistIds.includes(product.id);
                  const isNotified = notifiedProductIds.includes(product.id);
                  return (
                    <article className={`group flex h-full min-w-0 flex-col overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-header-bg)] shadow-[0_14px_34px_-22px_rgba(36,22,26,0.28)] transition-transform duration-300 hover:-translate-y-1 hover:shadow-[0_22px_45px_-20px_rgba(36,22,26,0.38)] ${cardShapeCls.card}`}>
                      {/* Clean Luxury Image Stage */}
                      <div className={`relative aspect-square sm:aspect-[4/4.2] w-full overflow-hidden bg-gradient-to-b from-[var(--theme-bg-secondary)]/55 to-[var(--theme-bg-secondary)] ${cardShapeCls.media}`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (!dragging) openDetails(product);
                          }}
                          className="block h-full w-full cursor-pointer"
                          aria-label={localeText(product.title, locale)}
                        >
                          <ShimmerImage
                            src={product.primaryImage}
                            alt={localeText(product.title, locale)}
                            draggable={false}
                            wrapperClassName="h-full w-full"
                            className={`h-full w-full ${
                              isTransparentPngUrl(product.primaryImage)
                                ? 'object-contain object-center p-3 sm:p-4 lg:p-5 selia-png-fit drop-shadow-[0_14px_18px_rgba(24,14,9,0.12)]'
                                : cardImgClass
                            } ${
                              productShowcase.hoverZoom && general.enableAnimations
                                ? 'transition-transform duration-700 ease-out group-hover:scale-[1.06]'
                                : ''
                            }`}
                          />
                          {productShowcase.hoverImageSwap &&
                            product.hoverImage &&
                            product.hoverImage !== product.primaryImage && (
                              <img
                                src={product.hoverImage}
                                alt=""
                                aria-hidden="true"
                                referrerPolicy="no-referrer"
                                loading="eager"
                                decoding="async"
                                draggable={false}
                                className={`pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500 group-hover:opacity-100 ${
                                  isTransparentPngUrl(product.hoverImage)
                                    ? 'object-contain object-center p-3 sm:p-4 lg:p-5 selia-png-fit bg-[var(--theme-bg-secondary)]'
                                    : 'object-cover object-center'
                                }`}
                              />
                            )}
                        </button>

                        {/* Top-End Wishlist & Quick View */}
                        <div className="absolute top-3 end-3 flex flex-col gap-1.5 z-10">
                          <button
                            type="button"
                            onClick={() => onToggleWishlist(product)}
                            aria-label={locale === 'ar' ? 'المفضلة' : 'Toggle wishlist'}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 dark:bg-black/70 shadow-sm transition-colors cursor-pointer ${
                              isWishlisted ? 'text-rose-500' : 'text-neutral-700 dark:text-white hover:text-rose-500'
                            }`}
                          >
                            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenQuickView(product)}
                            aria-label={locale === 'ar' ? 'معاينة سريعة' : 'Quick view'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 dark:bg-black/70 text-neutral-700 dark:text-white shadow-sm opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity hover:text-[var(--theme-primary)] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        {!product.inStock && (
                          <span className="absolute top-3 start-3 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                            {locale === 'ar' ? 'نفدت الكمية' : 'Sold Out'}
                          </span>
                        )}
                      </div>

                      {/* Card Details Footer — Category+SKU · Title+Price · 5★ + actions */}
                      <ProductCardInfoFooter
                        product={product}
                        locale={locale}
                        currency={currency}
                        useArabicNumerals={general.useArabicNumerals}
                        showRatings={Boolean(productShowcase.showRatings)}
                        onOpenTitle={() => {
                          if (!dragging) openDetails(product);
                        }}
                        actions={
                          <>
                            {productShowcase.showWhatsAppButton && whatsapp.enabled && (
                              <button
                                type="button"
                                onClick={() => onAskWhatsApp(product)}
                                aria-label={locale === 'ar' ? 'استفسار واتساب' : 'Ask on WhatsApp'}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#16A34A]/35 text-[#16A34A] hover:bg-[#16A34A] hover:text-white transition-colors cursor-pointer"
                              >
                                <WhatsAppBrandIcon className="h-3.5 w-3.5" />
                              </button>
                            )}

                            {product.inStock ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onQuickAdd(
                                    product,
                                    localeText((product.colors ?? [])[0]?.name, locale),
                                    product.sizes[0],
                                  )
                                }
                                aria-label={locale === 'ar' ? 'أضف إلى السلة' : 'Add to bag'}
                                className="inline-flex h-7 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--theme-primary)] text-white shadow-xs hover:brightness-110 active:scale-95 transition-transform cursor-pointer"
                              >
                                <ShoppingCart className="h-3 w-3" aria-hidden="true" />
                              </button>
                            ) : (
                              productShowcase.showNotifyMeOutOfStock && (
                                <button
                                  type="button"
                                  onClick={() => onNotifyMe(product)}
                                  aria-label={locale === 'ar' ? 'نبهني عند التوفر' : 'Notify me'}
                                  className="inline-flex h-8 w-9 items-center justify-center rounded-lg border border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)] cursor-pointer"
                                >
                                  {isNotified ? (
                                    <BellRing className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
                                  ) : (
                                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>
                              )
                            )}
                          </>
                        }
                      />
                    </article>
                  );
                }}
              />
            </div>
          )}
        </div>
      </section>
    );
  }

  /* =========================================================================
   * DESIGN 02: NEW ARRIVALS — Sculpted Diamond Rotated-Frame Luxury Showcase
   * ======================================================================= */
  if (activeTemplate === 'products_new_arrivals') {
    const arrivalItems = filteredProducts;

    return (
      <section
        id={sectionDomId || 'products'}
        aria-labelledby="products-new-arrivals-heading"
        className="perf-section w-full max-w-full overflow-x-clip bg-[var(--theme-bg)] py-4 sm:py-7 border-b border-[var(--theme-border)]"
      >
        <div className={`mx-auto max-w-[1380px] ${isMobileUi ? 'px-1.5' : 'px-4 sm:px-6 lg:px-8'}`}>
          {renderStyleSwitcher()}

          {/* Soft Luxury Stage — overflow-y visible so diamond tips/borders never clip on laptop */}
          <div className={`relative overflow-x-clip max-w-full border border-[var(--theme-border)] bg-gradient-to-b from-[var(--theme-header-bg)] via-[var(--theme-bg)] to-[var(--theme-bg-secondary)] shadow-[0_20px_50px_-30px_rgba(36,22,26,0.2)] ${isMobileUi ? 'rounded-[14px] px-1.5 py-4' : 'rounded-[26px] px-3 pt-8 pb-10 sm:px-10 sm:pt-12 sm:pb-14'}`}>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[var(--theme-primary)]/10 to-transparent"
            />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-10">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl bg-amber-400/18 text-amber-500 shrink-0 mt-0.5">
                  <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="products-new-arrivals-heading"
                    className="font-theme-display text-[20px] sm:text-3xl lg:text-4xl font-semibold leading-snug tracking-tight text-[var(--theme-text)]"
                  >
                    {locale === 'ar' ? 'وصل حديثاً' : 'New Arrivals'}
                  </h2>
                  <p className="text-[11px] sm:text-sm text-[var(--theme-text-muted)] mt-0.5 line-clamp-2">
                    {locale === 'ar'
                      ? `اكتشف أحدث المنتجات المضافة حديثاً في ${identity.storeName.ar}`
                      : `Discover the latest new arrivals added to ${identity.storeName.en}`}
                  </p>
                </div>
              </div>

              {productShowcase.showViewAllLink && (
                <button
                  type="button"
                  onClick={() => onViewAllShop?.()}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 cursor-pointer shrink-0"
                >
                  <span>{locale === 'ar' ? 'عرض الكل' : 'View All'}</span>
                  <ViewArrow className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Mobile = 2-col grid; desktop keeps Customize displayMode */}
            <div className="relative z-10">
              <ProductDisplayShell
                mode={mobileDisplayMode}
                columns={perRow}
                items={arrivalItems}
                isRtl={isRtl}
                isMobilePreview={isMobileUi}
                autoPlayEnabled={motionEnabled && productShowcase.autoPlaySlider !== false}
                locale={locale}
                showSideArrows={!isMobileUi}
                showProgressBar={!isMobileUi}
                renderCard={(product, idx) => {
                const isWishlisted = wishlistIds.includes(product.id);
                const tint = DIAMOND_TINTS[idx % DIAMOND_TINTS.length];
                // Same diamond UI as laptop — mobile only shrinks + 2-up (ALL merchants)
                return (
                  <motion.article
                    key={product.id}
                    initial={motionEnabled ? { opacity: 0, y: 20 } : false}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.5, delay: Math.min(idx, 8) * 0.06, ease: LUXURY_EASE }}
                    whileHover={motionEnabled && !isMobileUi ? { y: -6 } : undefined}
                    className="group flex flex-col items-center text-center w-full min-w-0 px-0.5"
                  >
                    <div
                      className={`relative flex items-center justify-center w-full ${
                        isMobileUi ? 'mb-4 pt-1 pb-3' : 'mb-5 pt-2 pb-4'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openDetails(product)}
                        aria-label={localeText(product.title, locale)}
                        className={`relative w-full aspect-square sm:aspect-[4/4.25] overflow-hidden ${cardShapeCls.frameOuter} bg-gradient-to-br ${tint} p-[4px] sm:p-[5px] shadow-[0_12px_28px_-16px_rgba(89,51,66,0.34)] ring-2 ring-white/90 dark:ring-white/10 transition-transform duration-500 group-hover:scale-[1.02] cursor-pointer`}
                      >
                        <div
                          className={`relative h-full w-full overflow-hidden bg-gradient-to-b from-[var(--theme-header-bg)] to-[var(--theme-bg-secondary)]/85 dark:from-[#1B1719] dark:to-[#131012] flex items-center justify-center ${cardShapeCls.frameInner}`}
                        >
                          <ShimmerImage
                            src={product.primaryImage}
                            alt={localeText(product.title, locale)}
                            wrapperClassName="h-full w-full"
                            className={`h-full w-full transition-transform duration-500 group-hover:scale-[1.04] ${
                              isTransparentPngUrl(product.primaryImage)
                                ? 'object-contain object-center p-3 sm:p-4 lg:p-5 selia-png-fit drop-shadow-[0_12px_18px_rgba(24,14,9,0.12)]'
                                : 'object-cover object-center'
                            }`}
                          />
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product)}
                        aria-label={locale === 'ar' ? 'المفضلة' : 'Wishlist'}
                        className={`absolute z-20 inline-flex items-center justify-center rounded-xl bg-[var(--theme-header-bg)]/95 shadow-sm transition-colors cursor-pointer ${
                          isMobileUi
                            ? 'top-2.5 end-2.5 h-7 w-7'
                            : 'top-3.5 end-3.5 h-8 w-8'
                        } ${
                          isWishlisted ? 'text-rose-500' : 'text-[var(--theme-text-muted)] hover:text-rose-500'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-current' : ''}`} aria-hidden="true" />
                      </button>

                      <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 z-20 rounded-full bg-[var(--theme-primary)] px-2.5 sm:px-4 py-0.5 text-[9px] sm:text-[11px] font-semibold text-white shadow-md whitespace-nowrap">
                        {locale === 'ar' ? 'جديد' : 'New'}
                      </span>
                    </div>

                    <p className="text-[9px] sm:text-[10px] font-medium text-[var(--theme-text-muted)] line-clamp-1 w-full px-0.5 mb-0.5">
                      {product.sku || localeText(product.categoryLabel, locale)}
                    </p>
                    <button
                      type="button"
                      onClick={() => openDetails(product)}
                      className="text-[11px] sm:text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] line-clamp-2 w-full px-0.5 cursor-pointer transition-colors leading-snug min-h-[2.4em]"
                    >
                      {localeText(product.title, locale)}
                    </button>

                    <p className="font-theme-mono text-[11px] sm:text-sm font-bold text-[var(--theme-text)] tabular-nums mt-0.5">
                      {formatCurrency(product.priceSar, currency, locale, general.useArabicNumerals)}
                    </p>

                    {productShowcase.showRatings && (
                      <div className="mt-1 flex justify-center scale-90 sm:scale-100 origin-center">
                        <FiveStarRow
                          rating={product.rating}
                          reviewCount={product.reviewCount}
                          useArabicNumerals={general.useArabicNumerals}
                          compact
                        />
                      </div>
                    )}

                    <div className="mt-1.5 sm:mt-2 flex items-center justify-center gap-1 sm:gap-2">
                      <motion.button
                        type="button"
                        whileTap={motionEnabled ? { scale: 0.92 } : undefined}
                        disabled={!product.inStock}
                        onClick={() =>
                          onQuickAdd(product, localeText((product.colors ?? [])[0]?.name, locale), product.sizes[0])
                        }
                        aria-label={locale === 'ar' ? 'إضافة للسلة' : 'Add to cart'}
                        className="inline-flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-primary)] shadow-xs transition-colors hover:bg-[var(--theme-primary)] hover:text-white hover:border-[var(--theme-primary)] disabled:opacity-40 cursor-pointer"
                      >
                        <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                      </motion.button>

                      <button
                        type="button"
                        onClick={() => onOpenQuickView(product)}
                        aria-label={locale === 'ar' ? 'معاينة سريعة' : 'Quick view'}
                        className="inline-flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text-muted)] shadow-xs hover:text-[var(--theme-text)] cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                      </button>

                      {productShowcase.showWhatsAppButton && whatsapp.enabled && (
                        <button
                          type="button"
                          onClick={() => onAskWhatsApp(product)}
                          aria-label={locale === 'ar' ? 'استفسار واتساب' : 'WhatsApp inquiry'}
                          className="inline-flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-[#16A34A]/35 bg-[var(--theme-header-bg)] text-[#16A34A] shadow-xs hover:bg-[#16A34A] hover:text-white transition-colors cursor-pointer"
                        >
                          <WhatsAppBrandIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        </button>
                      )}
                    </div>
                  </motion.article>
                );
              }}
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* =========================================================================
   * DESIGN 03: ROLLING 3D PRODUCTS — same coverflow as Categories Design 01
   * ======================================================================= */
  if (activeTemplate === 'products_deals_of_day') {
    return (
      <section
        id={sectionDomId || 'products'}
        aria-labelledby="products-rolling-3d-heading"
        className="perf-section w-full max-w-full overflow-x-clip bg-[var(--theme-bg)] py-4 sm:py-7 border-b border-[var(--theme-border)]"
      >
        <div className={`mx-auto max-w-[1380px] ${isMobileUi ? 'px-1.5' : 'px-4 sm:px-6 lg:px-8'}`}>
          {renderStyleSwitcher()}

          <div className="flex items-center sm:items-end justify-between gap-2 mb-3 sm:mb-4 px-1 sm:px-0">
            <div className="min-w-0">
              <p className="hidden sm:block text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--theme-text-muted)] mb-1">
                {locale === 'ar' ? 'مختارات مميزة' : 'Curated Selection'}
              </p>
              <h2
                id="products-rolling-3d-heading"
                className={`font-theme-display ${sectionHeadingClass} font-semibold tracking-tight text-[var(--theme-text)]`}
              >
                {locale === 'ar' ? 'منتجات مميزة' : 'Featured Products'}
              </h2>
              <p className="hidden sm:block text-sm text-[var(--theme-text-muted)] mt-0.5 max-w-md">
                {locale === 'ar'
                  ? 'اسحب أو استخدم الأسهم لاستكشاف أبرز المنتجات.'
                  : 'Swipe or use arrows to explore our featured selection.'}
              </p>
            </div>
            {productShowcase.showViewAllLink && (
              <button
                type="button"
                onClick={() => onViewAllShop?.()}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 cursor-pointer shrink-0"
              >
                <span>{locale === 'ar' ? 'عرض الكل' : 'View All'}</span>
                <ViewArrow className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Same Rolling 3D UI as laptop — mobile + desktop (ALL merchants) */}
          <ProductRolling3DStage
            items={filteredProducts}
            locale={locale}
            currency={currency}
            isRtl={isRtl}
            isMobilePreview={isMobileUi}
            motionEnabled={motionEnabled}
            useArabicNumerals={general.useArabicNumerals}
            imgClass={cardImgClass}
            cardShape={productShowcase.cardShape}
            hoverZoom={Boolean(productShowcase.hoverZoom && general.enableAnimations)}
            showRatings={Boolean(productShowcase.showRatings)}
            showWhatsApp={Boolean(productShowcase.showWhatsAppButton && whatsapp.enabled)}
            wishlistIds={wishlistIds}
            onOpen={openDetails}
            onQuickAdd={(product) =>
              onQuickAdd(
                product,
                localeText((product.colors ?? [])[0]?.name, locale),
                product.sizes[0],
              )
            }
            onToggleWishlist={onToggleWishlist}
            onAskWhatsApp={onAskWhatsApp}
          />
        </div>
      </section>
    );
  }

  /* =========================================================================
   * DESIGN 04: BOUTIQUE EDITORIAL RAIL — flat magazine strip (≠ arch / diamond / 3D)
   * ======================================================================= */
  if (activeTemplate === 'products_boutique_rail') {
    return (
      <section
        id={sectionDomId || 'products'}
        aria-labelledby="products-boutique-rail-heading"
        className="perf-section w-full max-w-full overflow-x-clip bg-[var(--theme-bg)] py-4 sm:py-7 border-b border-[var(--theme-border)]"
      >
        <div className={`mx-auto max-w-[1380px] ${isMobileUi ? 'px-1.5' : 'px-4 sm:px-6 lg:px-8'}`}>
          {renderStyleSwitcher()}

          <div
            className={`relative overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-header-bg)] ${
              isMobileUi ? 'rounded-[14px]' : 'rounded-[22px]'
            }`}
          >
            <div
              className={`grid ${
                isMobileUi ? 'grid-cols-1' : 'lg:grid-cols-[230px_minmax(0,1fr)]'
              }`}
            >
              {/* Left editorial column */}
              <div
                className={`relative flex flex-col justify-between gap-4 border-[var(--theme-border)] bg-gradient-to-b from-[var(--theme-bg-secondary)] to-[var(--theme-header-bg)] ${
                  isMobileUi
                    ? 'border-b px-4 py-5'
                    : 'lg:border-e px-6 py-8 sm:px-8 sm:py-10'
                }`}
              >
                <div>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-primary)] mb-3">
                    <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--theme-text-muted)] mb-1.5">
                    {locale === 'ar' ? 'مجموعة البوتيك' : 'Boutique Collection'}
                  </p>
                  <h2
                    id="products-boutique-rail-heading"
                    className={`font-theme-display ${sectionHeadingClass} font-semibold tracking-tight text-[var(--theme-text)]`}
                  >
                    {locale === 'ar' ? 'مختارات الدار' : 'House Picks'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-2 leading-relaxed max-w-xs">
                    {locale === 'ar'
                      ? 'صف رابع بتصميم مجلة أنيق — منتجات فريدة بدون تكرار مع الصفوف السابقة.'
                      : 'Fourth row · clean magazine rail — unique products, no overlap with rows above.'}
                  </p>
                </div>
                {productShowcase.showViewAllLink && (
                  <button
                    type="button"
                    onClick={() => onViewAllShop?.()}
                    className="inline-flex min-h-[38px] w-fit items-center gap-2 rounded-full border border-[var(--theme-primary)] px-4 text-xs font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                  >
                    <span>{locale === 'ar' ? 'عرض الكل' : 'View All'}</span>
                    <ViewArrow className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Right product rail — flat cards */}
              <div className={`${isMobileUi ? 'px-1.5 py-3' : 'px-4 py-5 sm:px-6 sm:py-7'}`}>
                <ProductDisplayShell
                  mode={mobileDisplayMode}
                  columns={perRow}
                  items={filteredProducts}
                  isRtl={isRtl}
                  isMobilePreview={isMobileUi}
                  autoPlayEnabled={motionEnabled && productShowcase.autoPlaySlider !== false}
                  locale={locale}
                  showSideArrows={!isMobileUi}
                  showProgressBar={!isMobileUi}
                  renderCard={(product, _baseIdx, dragging) => {
                    const isWishlisted = wishlistIds.includes(product.id);
                    const isNotified = notifiedProductIds.includes(product.id);
                    return (
                      <article className={`group flex h-full min-w-0 flex-col overflow-hidden ${cardShapeCls.card} border border-[var(--theme-border)]/80 bg-[var(--theme-bg)] transition-colors hover:border-[var(--theme-primary)]/40`}>
                        <div className={`relative aspect-[3/3.6] w-full overflow-hidden bg-[var(--theme-bg-secondary)] ${cardShapeCls.media}`}>
                          <button
                            type="button"
                            onClick={() => {
                              if (!dragging) openDetails(product);
                            }}
                            className="block h-full w-full cursor-pointer"
                            aria-label={localeText(product.title, locale)}
                          >
                            <ShimmerImage
                              src={product.primaryImage}
                              alt={localeText(product.title, locale)}
                              draggable={false}
                              wrapperClassName="h-full w-full"
                              className={`h-full w-full ${
                                isTransparentPngUrl(product.primaryImage)
                                  ? 'object-contain object-center p-3 sm:p-4 selia-png-fit drop-shadow-[0_12px_16px_rgba(24,14,9,0.12)]'
                                  : cardImgClass
                              } ${
                                productShowcase.hoverZoom && general.enableAnimations
                                  ? 'transition-transform duration-500 group-hover:scale-[1.04]'
                                  : ''
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleWishlist(product)}
                            aria-label={locale === 'ar' ? 'المفضلة' : 'Toggle wishlist'}
                            className={`absolute top-2 end-2 inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/95 dark:bg-black/70 shadow-sm cursor-pointer ${
                              isWishlisted ? 'text-rose-500' : 'text-neutral-700 dark:text-white'
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-current' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                          {!product.inStock && (
                            <span className="absolute top-2 start-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                              {locale === 'ar' ? 'نفدت الكمية' : 'Sold Out'}
                            </span>
                          )}
                        </div>
                        <ProductCardInfoFooter
                          product={product}
                          locale={locale}
                          currency={currency}
                          useArabicNumerals={general.useArabicNumerals}
                          showRatings={Boolean(productShowcase.showRatings)}
                          onOpenTitle={() => {
                            if (!dragging) openDetails(product);
                          }}
                          actions={
                            <>
                              {productShowcase.showWhatsAppButton && whatsapp.enabled && (
                                <button
                                  type="button"
                                  onClick={() => onAskWhatsApp(product)}
                                  aria-label={locale === 'ar' ? 'استفسار واتساب' : 'Ask on WhatsApp'}
                                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#16A34A]/35 text-[#16A34A] cursor-pointer"
                                >
                                  <WhatsAppBrandIcon className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {product.inStock ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onQuickAdd(
                                      product,
                                      localeText((product.colors ?? [])[0]?.name, locale),
                                      product.sizes[0],
                                    )
                                  }
                                  aria-label={locale === 'ar' ? 'أضف إلى السلة' : 'Add to bag'}
                                  className="inline-flex h-7 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--theme-primary)] text-white cursor-pointer"
                                >
                                  <ShoppingCart className="h-3 w-3" aria-hidden="true" />
                                </button>
                              ) : (
                                productShowcase.showNotifyMeOutOfStock && (
                                  <button
                                    type="button"
                                    onClick={() => onNotifyMe(product)}
                                    aria-label={locale === 'ar' ? 'نبهني عند التوفر' : 'Notify me'}
                                    className="inline-flex h-7 w-8 items-center justify-center rounded-md border border-[var(--theme-border)] cursor-pointer"
                                  >
                                    {isNotified ? (
                                      <BellRing className="h-3.5 w-3.5 text-[var(--theme-primary)]" />
                                    ) : (
                                      <Bell className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                )
                              )}
                            </>
                          }
                        />
                      </article>
                    );
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return null;
});

/* ---------------------------------------------------------------------------
 * Luxury Quick View Modal (With Direct Link to Full Product Details Page)
 * ------------------------------------------------------------------------- */
interface QuickViewModalProps {
  product: ProductItem | null;
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isNotified: boolean;
  onClose: () => void;
  onAddToCart: (product: ProductItem, color?: string, size?: string) => void;
  onOpenProductPage?: (product: ProductItem) => void;
  onAskWhatsApp: (product: ProductItem) => void;
  onNotifyMe: (product: ProductItem) => void;
}

export const ProductQuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  config,
  locale,
  currency,
  isNotified,
  onClose,
  onAddToCart,
  onOpenProductPage,
  onAskWhatsApp,
  onNotifyMe,
}) => {
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product?.sizes[0] ?? '');
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;

  const activeColor = product ? (product.colors ?? [])[selectedColorIdx] ?? (product.colors ?? [])[0] : undefined;
  const activeSize = product ? selectedSize || product.sizes[0] : '';

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          initial={motionEnabled ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={motionEnabled ? { opacity: 0 } : undefined}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/62 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={localeText(product.title, locale)}
        >
          <motion.div
            initial={motionEnabled ? { opacity: 0, scale: 0.95, y: 14 } : false}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={motionEnabled ? { opacity: 0, scale: 0.96, y: 10 } : undefined}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="relative grid w-full max-w-3xl grid-cols-1 md:grid-cols-2 overflow-hidden rounded-[22px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-2xl max-h-[90vh]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={locale === 'ar' ? 'إغلاق المعاينة' : 'Close quick view'}
              className="absolute top-3.5 end-3.5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 dark:bg-black/70 text-neutral-900 dark:text-white shadow-sm cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="relative aspect-square md:aspect-auto bg-gradient-to-b from-[var(--theme-bg-secondary)]/55 to-[var(--theme-bg-secondary)] flex items-center justify-center">
              <img
                src={product.primaryImage}
                alt={localeText(product.title, locale)}
                referrerPolicy="no-referrer"
                decoding="async"
                className={`h-full w-full ${
                  isTransparentPngUrl(product.primaryImage)
                    ? 'object-contain object-center p-6 sm:p-8 selia-png-fit drop-shadow-[0_14px_22px_rgba(24,14,9,0.14)]'
                    : 'object-cover object-center'
                }`}
              />
            </div>

            <div className="flex flex-col justify-between p-6 sm:p-7 overflow-y-auto">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-medium tracking-[0.12em] uppercase text-[var(--theme-text-muted)]">
                    {localeText(product.categoryLabel, locale)} · {product.sku}
                  </span>
                  <FiveStarRow
                    rating={product.rating}
                    reviewCount={product.reviewCount}
                    useArabicNumerals={config.general.useArabicNumerals}
                    compact
                  />
                </div>

                <h2 className="font-theme-display text-[20px] sm:text-2xl lg:text-3xl font-medium leading-snug mb-2">
                  {localeText(product.title, locale)}
                </h2>

                <div className="flex items-baseline gap-2.5 mb-3">
                  <span className="font-theme-mono text-lg font-semibold tabular-nums text-[var(--theme-primary)]">
                    {formatCurrency(product.priceSar, currency, locale, config.general.useArabicNumerals)}
                  </span>
                  {product.compareAtSar && (
                    <span className="font-theme-mono text-xs text-[var(--theme-text-muted)] line-through tabular-nums">
                      {formatCurrency(product.compareAtSar, currency, locale, config.general.useArabicNumerals)}
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm leading-relaxed text-[var(--theme-text-muted)] mb-5">
                  {product.description[locale]}
                </p>

                {(product.colors ?? []).length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-medium mb-2">
                      {locale === 'ar' ? 'اللون' : 'Shade'}:{' '}
                      <span className="text-[var(--theme-text-muted)]">{activeColor?.name[locale]}</span>
                    </p>
                    <div className="flex items-center gap-2">
                      {(product.colors ?? []).map((c, idx) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setSelectedColorIdx(idx)}
                          aria-label={c.name[locale]}
                          className={`h-7 w-7 rounded-full border-2 p-0.5 cursor-pointer ${
                            idx === selectedColorIdx ? 'border-[var(--theme-primary)]' : 'border-transparent'
                          }`}
                        >
                          <span
                            className="block h-full w-full rounded-full border border-black/15"
                            style={{ backgroundColor: c.hex }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {product.sizes.length > 0 && (
                  <div className="mb-5">
                    <p className="text-xs font-medium mb-2">
                      {locale === 'ar' ? 'المقاس' : 'Size'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {product.sizes.map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setSelectedSize(size)}
                          className={`min-w-[44px] min-h-[36px] rounded-lg border px-3 text-xs font-medium cursor-pointer transition-colors ${
                            activeSize === size
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                              : 'border-[var(--theme-border)] hover:border-[var(--theme-primary)]'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[var(--theme-border)]">
                {product.inStock ? (
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product, activeColor?.name[locale], activeSize);
                      onClose();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'إضافة إلى الحقيبة' : 'Add to Shopping Bag'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNotifyMe(product)}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] px-5 text-xs font-semibold hover:border-[var(--theme-primary)] cursor-pointer"
                  >
                    {isNotified ? (
                      <>
                        <Check className="h-4 w-4 text-[var(--theme-primary)]" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'تم التسجيل بنجاح' : 'Restock Alert Confirmed'}</span>
                      </>
                    ) : (
                      <>
                        <Bell className="h-4 w-4" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'أبلغني عند التوفر' : 'Notify Me When Available'}</span>
                      </>
                    )}
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {onOpenProductPage && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenProductPage(product);
                      }}
                      className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[var(--theme-border)] px-3 text-xs font-medium hover:bg-[var(--theme-bg-secondary)] cursor-pointer"
                    >
                      <span>{locale === 'ar' ? 'صفحة المنتج الكاملة' : 'Full Product Page'}</span>
                    </button>
                  )}

                  {config.whatsapp.enabled && (
                    <button
                      type="button"
                      onClick={() => onAskWhatsApp(product)}
                      className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[#16A34A]/40 px-3 text-xs font-medium text-[#16A34A] hover:bg-[#16A34A] hover:text-white transition-colors cursor-pointer ${
                        !onOpenProductPage ? 'col-span-2' : ''
                      }`}
                    >
                      <WhatsAppBrandIcon className="h-4 w-4" />
                      <span>{locale === 'ar' ? 'واتساب' : 'WhatsApp'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
