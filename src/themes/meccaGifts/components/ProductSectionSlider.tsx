import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useTenant } from '../../../context/TenantContext';
import { isSouqCommonTenant } from '../../souqCommon/isSouqCommonTenant';
import { souqCardVariantForIndex } from '../../souqCommon/souqProductCardVariants';
import type { SouqProductCardVariant } from '../../souqCommon/souqProductCardVariants';
import { Product } from '../types';
import { ProductCard } from './ProductCard';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

interface ProductSectionSliderProps {
  title: string;
  titleEn?: string;
  subtitle?: string;
  subtitleEn?: string;
  products: Product[];
  categoryFilter?: string;
  categorySlug?: string;
  limit?: number;
  columns?: number;
  layout?: 'slider' | 'grid';
  badgeText?: string;
  badgeTextEn?: string;
  templateStyle?: string;
  cardVariantMode?: 'single' | 'mixed';
}

export const ProductSectionSlider: React.FC<ProductSectionSliderProps> = React.memo(({
  title,
  titleEn = title,
  subtitle,
  subtitleEn,
  products,
  categoryFilter,
  categorySlug,
  limit = 6,
  columns = 4,
  layout = 'slider',
  badgeText,
  badgeTextEn,
  cardVariantMode = 'single',
}) => {
  const { language, setCurrentPage, setSelectedCategory, builderDevice } = useApp();
  const { activeStore } = useTenant();
  const isSouq = isSouqCommonTenant(activeStore);
  const isMobileView = builderDevice === 'mobile';
  const gridCols =
    columns >= 4
      ? 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
      : columns === 3
        ? 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3'
        : 'sm:grid-cols-2 lg:grid-cols-2';
  const effectiveCategory = categoryFilter || categorySlug;
  const isAr = language === 'ar';

  const [activeMobileIdx, setActiveMobileIdx] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

  const items = useMemo(() => {
    return products.slice(0, limit);
  }, [products, limit]);

  const total = items.length;

  const touchStartX = useRef<number | null>(null);
  const touchDeltaX = useRef<number>(0);

  const handleViewAll = () => {
    if (effectiveCategory) {
      setSelectedCategory(effectiveCategory);
    }
    setCurrentPage('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const nextSlide = useCallback(() => {
    setActiveMobileIdx((prev) => (prev + 1) % total);
  }, [total]);

  const prevSlide = useCallback(() => {
    setActiveMobileIdx((prev) => (prev === 0 ? total - 1 : prev - 1));
  }, [total]);

  const desktopScrollRef = useRef<HTMLDivElement>(null);
  const mobileScrollRef = useRef<HTMLDivElement>(null);

  const scrollMobileTo = useCallback((idx: number) => {
    const clamped = ((idx % total) + total) % total;
    setActiveMobileIdx(clamped);
    const el = mobileScrollRef.current;
    if (!el) return;
    const child = el.children[clamped] as HTMLElement | undefined;
    if (child) {
      child.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [total]);

  const handleMobileScroll = useCallback(() => {
    const el = mobileScrollRef.current;
    if (!el || total <= 1) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i] as HTMLElement;
      const childCenter = child.offsetLeft + child.offsetWidth / 2;
      const d = Math.abs(childCenter - center);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    setActiveMobileIdx(bestIdx);
  }, [total]);

  const visibleCols = isSouq ? Math.min(3, Math.max(1, columns)) : columns;

  const syncScrollProgress = useCallback(() => {
    const el = desktopScrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) {
      setScrollProgress(0);
      return;
    }
    const ratio = Math.min(1, Math.max(0, el.scrollLeft / max));
    setScrollProgress(isAr ? 1 - ratio : ratio);
  }, [isAr]);

  useEffect(() => {
    const el = desktopScrollRef.current;
    if (!el) return;
    syncScrollProgress();
    el.addEventListener('scroll', syncScrollProgress, { passive: true });
    return () => el.removeEventListener('scroll', syncScrollProgress);
  }, [items.length, syncScrollProgress, layout]);

  const resolveCardVariant = useCallback(
    (idx: number): SouqProductCardVariant | undefined => {
      if (!isSouq || cardVariantMode !== 'mixed') return undefined;
      return souqCardVariantForIndex(idx);
    },
    [isSouq, cardVariantMode],
  );

  const nextDesktop = useCallback(() => {
    if (desktopScrollRef.current) {
      const cardStep =
        (desktopScrollRef.current.clientWidth - 24) / visibleCols + 16;
      desktopScrollRef.current.scrollBy({
        left: isAr ? -cardStep : cardStep,
        behavior: 'smooth',
      });
    }
  }, [isAr, visibleCols]);

  const prevDesktop = useCallback(() => {
    if (desktopScrollRef.current) {
      const cardStep =
        (desktopScrollRef.current.clientWidth - 24) / visibleCols + 16;
      desktopScrollRef.current.scrollBy({
        left: isAr ? cardStep : -cardStep,
        behavior: 'smooth',
      });
    }
  }, [isAr, visibleCols]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchDeltaX.current = 0;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    touchDeltaX.current = e.touches[0].clientX - touchStartX.current;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null) return;
    if (touchDeltaX.current > 40) {
      isAr ? nextSlide() : prevSlide();
    } else if (touchDeltaX.current < -40) {
      isAr ? prevSlide() : nextSlide();
    }
    touchStartX.current = null;
    touchDeltaX.current = 0;
  };

  if (items.length === 0) return null;

  return (
    <section className="py-10 md:py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto group/section section-reveal overflow-hidden">
      {/* Header: Uniform Site-wide Styling with Title, Subtitle, Arrows & View All */}
      <div className={`flex items-center justify-between mb-8 pb-3 border-b ${isSouq ? 'border-[#e5e7eb]' : 'border-[#ece7de]'}`}>
        <div>
          <h2
            className={`text-2xl sm:text-3xl font-bold ${
              isSouq
                ? 'text-[var(--souq-text,#111827)]'
                : 'font-serif text-[#102a1c]'
            }`}
            style={isSouq ? { fontFamily: 'var(--souq-font, Tajawal, sans-serif)' } : undefined}
          >
            {isAr ? title : titleEn}
          </h2>
          {(subtitle || subtitleEn) && (
            <p
              className={`text-xs sm:text-sm mt-1 font-light ${
                isSouq ? 'text-[var(--souq-text-muted,#64748b)]' : 'text-[#7a7164]'
              }`}
            >
              {isAr ? subtitle : subtitleEn}
            </p>
          )}
        </div>

        {/* View All & Desktop Navigation Controls */}
        <div className="flex items-center gap-3">
          {layout === 'slider' && items.length > visibleCols && (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={prevDesktop}
                className={`w-8 h-8 rounded-full border bg-white transition-colors shadow-2xs flex items-center justify-center cursor-pointer ${
                  isSouq
                    ? 'border-[color-mix(in_srgb,var(--souq-primary)_25%,#e5e7eb)] hover:bg-[var(--souq-primary)] hover:text-white'
                    : 'border-[#d6cfc0] hover:bg-[#102a1c] hover:text-white'
                }`}
                title={isAr ? 'السابق' : 'Previous'}
              >
                {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={nextDesktop}
                className={`w-8 h-8 rounded-full border bg-white transition-colors shadow-2xs flex items-center justify-center cursor-pointer ${
                  isSouq
                    ? 'border-[color-mix(in_srgb,var(--souq-primary)_25%,#e5e7eb)] hover:bg-[var(--souq-primary)] hover:text-white'
                    : 'border-[#d6cfc0] hover:bg-[#102a1c] hover:text-white'
                }`}
                title={isAr ? 'التالي' : 'Next'}
              >
                {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleViewAll}
            className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer group ${
              isSouq
                ? 'text-[var(--souq-primary)] hover:text-[var(--souq-accent)]'
                : 'text-[#102a1c] hover:text-[#b8860b]'
            }`}
          >
            <span>{isAr ? 'عرض الكل' : 'View All'}</span>
            {isAr ? (
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            ) : (
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            )}
          </button>
        </div>
      </div>

      {/* ── Desktop & Tablet Grid / Slider ──────────────── */}
      {!isMobileView && (
        layout === 'slider' && items.length > visibleCols ? (
          <div className="hidden sm:block relative overflow-hidden">
            <div
              ref={desktopScrollRef}
              className={`flex gap-4 sm:gap-6 overflow-x-auto pb-3 pt-1 snap-x scroll-smooth souq-product-slider-track ${
                isSouq ? 'souq-slider-scroll' : 'scrollbar-thin scrollbar-thumb-[#102a1c]/20'
              }`}
              style={
                isSouq
                  ? {
                      scrollSnapType: 'x mandatory',
                      WebkitOverflowScrolling: 'touch',
                    }
                  : undefined
              }
            >
              {items.map((product, idx) => (
                <div
                  key={product.id}
                  className="shrink-0 snap-start"
                  style={{
                    flex: `0 0 calc((100% - ${(visibleCols - 1) * 1.5}rem) / ${visibleCols})`,
                    maxWidth: `calc((100% - ${(visibleCols - 1) * 1.5}rem) / ${visibleCols})`,
                  }}
                >
                  <ProductCard product={product} cardVariant={resolveCardVariant(idx)} />
                </div>
              ))}
            </div>
            {isSouq && items.length > visibleCols && (
              <div
                className="mt-2 h-1.5 rounded-full bg-[color-mix(in_srgb,var(--souq-primary)_12%,#e5e7eb)] overflow-hidden"
                role="progressbar"
                aria-valuenow={Math.round(scrollProgress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-[var(--souq-primary)] transition-[width] duration-200 ease-out"
                  style={{ width: `${Math.max(8, scrollProgress * 100)}%` }}
                />
              </div>
            )}
          </div>
        ) : (
          <div className={`hidden sm:grid ${gridCols} gap-4 sm:gap-6`}>
            {items.map((product, idx) => (
              <ProductCard key={product.id} product={product} cardVariant={resolveCardVariant(idx)} />
            ))}
          </div>
        )
      )}

      {/* ── Mobile Native GPU Horizontal Scroll-Snap Carousel (Zero Lag on iOS/Android) */}
      <div className={`${isMobileView ? 'block' : 'block sm:hidden'} relative w-full`}>
        <div
          ref={mobileScrollRef}
          onScroll={handleMobileScroll}
          className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth souq-no-scrollbar pb-2 px-1 overscroll-x-contain transform-gpu"
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y pinch-zoom' }}
        >
          {items.map((product, idx) => (
            <div
              key={product.id}
              className="w-[82%] max-w-[310px] shrink-0 snap-center"
            >
              <ProductCard product={product} cardVariant={resolveCardVariant(idx)} />
            </div>
          ))}
        </div>

        {/* Mobile Navigation Controls: Prev/Next & Dots */}
        {total > 1 && (
          <div className="flex items-center justify-between mt-3 max-w-[320px] mx-auto px-2">
            {/* Prev Button */}
            <button
              type="button"
              onClick={() => scrollMobileTo(activeMobileIdx - 1)}
              aria-label={isAr ? "السابق" : "Previous"}
              className={`w-9 h-9 rounded-full shadow-sm flex items-center justify-center active:scale-90 transition-transform cursor-pointer touch-manipulation ${
                isSouq
                  ? 'bg-[var(--souq-primary)] text-white border border-[color-mix(in_srgb,var(--souq-accent)_40%,transparent)]'
                  : 'bg-[#102a1c] text-[#e6ca98] border border-[#d4af37]/40'
              }`}
            >
              <ChevronRight className="w-4 h-4 rtl:block ltr:hidden" />
              <ChevronLeft className="w-4 h-4 rtl:hidden ltr:block" />
            </button>

            {/* Pagination Indicator Dots */}
            <div className="flex items-center gap-1.5" aria-label="Slide indicators">
              {items.map((_, dotIdx) => (
                <button
                  key={dotIdx}
                  type="button"
                  onClick={() => scrollMobileTo(dotIdx)}
                  aria-label={`Go to slide ${dotIdx + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer touch-manipulation ${
                    dotIdx === activeMobileIdx
                      ? isSouq
                        ? 'w-6 bg-[var(--souq-primary)]'
                        : 'w-6 bg-[#d4af37]'
                      : isSouq
                        ? 'w-2 bg-[color-mix(in_srgb,var(--souq-primary)_30%,transparent)] hover:bg-[color-mix(in_srgb,var(--souq-primary)_55%,transparent)]'
                        : 'w-2 bg-[#d4af37]/30 hover:bg-[#d4af37]/60'
                  }`}
                />
              ))}
            </div>

            {/* Next Button */}
            <button
              type="button"
              onClick={() => scrollMobileTo(activeMobileIdx + 1)}
              aria-label={isAr ? "التالي" : "Next"}
              className={`w-9 h-9 rounded-full shadow-sm flex items-center justify-center active:scale-90 transition-transform cursor-pointer touch-manipulation ${
                isSouq
                  ? 'bg-[var(--souq-primary)] text-white border border-[color-mix(in_srgb,var(--souq-accent)_40%,transparent)]'
                  : 'bg-[#102a1c] text-[#e6ca98] border border-[#d4af37]/40'
              }`}
            >
              <ChevronLeft className="w-4 h-4 rtl:block ltr:hidden" />
              <ChevronRight className="w-4 h-4 rtl:hidden ltr:block" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
});
