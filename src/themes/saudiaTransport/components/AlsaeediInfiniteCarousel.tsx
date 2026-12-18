import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type Props = {
  isAr?: boolean;
  children: React.ReactNode;
  /** Auto-advance interval in ms (0 = off) */
  autoMs?: number;
  className?: string;
  labelPrev?: string;
  labelNext?: string;
  showDots?: boolean;
};

/**
 * Ultra-smooth RTL/LTR horizontal luxury carousel.
 * - Uses native touch momentum without fighting CSS scroll-behavior during finger drag.
 * - Desktop hairline arrow controls; clean non-overlapping pill dots on mobile & desktop.
 */
export const AlsaeediInfiniteCarousel: React.FC<Props> = ({
  isAr = true,
  children,
  autoMs = 4800,
  className = '',
  labelPrev,
  labelNext,
  showDots = true,
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const touchActiveRef = useRef(false);
  const items = React.Children.toArray(children).filter(Boolean);

  // Accurate RTL/LTR active slide detection via bounding rects
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || items.length === 0) return;

    let rafId = 0;
    const updateActive = () => {
      const slides = Array.from(el.querySelectorAll<HTMLElement>('[data-alsaeedi-slide]'));
      if (slides.length === 0) return;
      const containerRect = el.getBoundingClientRect();
      let bestIdx = 0;
      let bestDist = Infinity;
      slides.forEach((slide, idx) => {
        const rect = slide.getBoundingClientRect();
        const dist = Math.abs(
          isAr ? containerRect.right - rect.right : rect.left - containerRect.left,
        );
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });
      setActiveIndex(bestIdx);
    };

    const handleScroll = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(updateActive);
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', handleScroll);
    };
  }, [items.length, isAr]);

  const scrollToSlide = useCallback(
    (index: number) => {
      const el = scrollerRef.current;
      if (!el) return;
      const slides = Array.from(el.querySelectorAll<HTMLElement>('[data-alsaeedi-slide]'));
      const clamped = Math.max(0, Math.min(slides.length - 1, index));
      const target = slides[clamped];
      if (!target) return;
      const containerRect = el.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const delta = isAr
        ? targetRect.right - containerRect.right
        : targetRect.left - containerRect.left;
      el.scrollBy({ left: delta, behavior: 'smooth' });
      setActiveIndex(clamped);
    },
    [isAr],
  );

  const scrollByCard = useCallback(
    (dir: 1 | -1) => {
      const el = scrollerRef.current;
      if (!el || touchActiveRef.current || items.length === 0) return;

      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const currentScroll = Math.abs(el.scrollLeft);
      const isAtEnd = currentScroll >= maxScroll - 12;
      const isAtStart = currentScroll <= 12;

      let nextIndex = activeIndex + dir;
      if (dir > 0 && (nextIndex >= items.length || isAtEnd)) {
        nextIndex = 0;
      } else if (dir < 0 && (nextIndex < 0 || isAtStart)) {
        nextIndex = items.length - 1;
      }

      scrollToSlide(nextIndex);
    },
    [activeIndex, items.length, scrollToSlide],
  );

  useEffect(() => {
    if (!autoMs || items.length < 2 || paused) return;
    const id = window.setInterval(() => {
      scrollByCard(1);
    }, autoMs);
    return () => window.clearInterval(id);
  }, [autoMs, items.length, paused, scrollByCard]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    let resumeTimer: number;
    const onTouchStart = () => {
      window.clearTimeout(resumeTimer);
      touchActiveRef.current = true;
      setPaused(true);
    };
    const onTouchEnd = () => {
      touchActiveRef.current = false;
      resumeTimer = window.setTimeout(() => setPaused(false), 3000);
    };
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      window.clearTimeout(resumeTimer);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [items.length]);

  if (items.length === 0) return null;

  const prevLabel = labelPrev || (isAr ? 'السابق' : 'Previous');
  const nextLabel = labelNext || (isAr ? 'التالي' : 'Next');

  return (
    <div
      className={`relative group/carousel ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false);
      }}
    >
      {/* Native smooth momentum touch scroller */}
      <div
        ref={scrollerRef}
        className="alsaeedi-chip-scroll flex snap-x snap-mandatory gap-3 sm:gap-4 overflow-x-auto overscroll-x-contain pb-2"
        style={{
          WebkitOverflowScrolling: 'touch',
          touchAction: 'pan-x pan-y pinch-zoom',
        }}
        role="region"
        aria-roledescription="carousel"
      >
        {items.map((child, i) => (
          <div
            key={(React.isValidElement(child) && child.key) || i}
            data-alsaeedi-slide
            className="w-[82%] shrink-0 snap-start sm:w-[47.5%] lg:w-[31.8%] xl:w-[23.8%]"
          >
            {child}
          </div>
        ))}
      </div>

      {/* Desktop clean hairline arrow buttons (hidden on mobile so cards are never covered) */}
      {items.length > 1 ? (
        <div className="pointer-events-none hidden sm:flex absolute inset-y-0 -start-2 -end-2 items-center justify-between z-20">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 border border-[var(--alsaeedi-border)] text-[var(--alsaeedi-text)] hover:bg-[var(--alsaeedi-accent)] hover:border-[var(--alsaeedi-accent)] hover:text-white active:scale-95 transition-all cursor-pointer"
            aria-label={prevLabel}
            title={prevLabel}
          >
            {isAr ? (
              <ChevronRight className="h-4 w-4 stroke-[2.2]" />
            ) : (
              <ChevronLeft className="h-4 w-4 stroke-[2.2]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 border border-[var(--alsaeedi-border)] text-[var(--alsaeedi-text)] hover:bg-[var(--alsaeedi-accent)] hover:border-[var(--alsaeedi-accent)] hover:text-white active:scale-95 transition-all cursor-pointer"
            aria-label={nextLabel}
            title={nextLabel}
          >
            {isAr ? (
              <ChevronLeft className="h-4 w-4 stroke-[2.2]" />
            ) : (
              <ChevronRight className="h-4 w-4 stroke-[2.2]" />
            )}
          </button>
        </div>
      ) : null}

      {/* Smooth interactive pagination bar (mobile + desktop) */}
      {showDots && items.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-3">
          {items.slice(0, 10).map((_, idx) => {
            const isCurrent = activeIndex === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => scrollToSlide(idx)}
                className="h-2 rounded-full transition-all duration-300 cursor-pointer"
                style={{
                  width: isCurrent ? '22px' : '7px',
                  backgroundColor: isCurrent ? 'var(--alsaeedi-accent)' : '#d6d0c8',
                }}
                aria-label={isAr ? `شريحة ${idx + 1}` : `Slide ${idx + 1}`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AlsaeediInfiniteCarousel;
