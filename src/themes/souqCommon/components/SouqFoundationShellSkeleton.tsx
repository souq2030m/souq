import React from 'react';
import { SOUQ_BRAND } from '../souqBrandKit';

/**
 * Souq Default loading chrome (Owner ref).
 * Pill/circle placeholders — Top Bar + Navbar + Hero (+ future section slots).
 * Target: ONE Suspense design-skeleton only → full page ≤ ~1s. No second boot skeleton.
 */
export const SouqFoundationShellSkeleton: React.FC<{
  locale?: 'ar' | 'en';
  showTopBar?: boolean;
  showNavbar?: boolean;
  showHero?: boolean;
  /** Extra section bone rows for future phases (products / cats / …) */
  extraSectionBones?: number;
  compact?: boolean;
}> = ({
  locale = 'ar',
  showTopBar = true,
  showNavbar = true,
  showHero = true,
  extraSectionBones = 0,
  compact = false,
}) => {
  const isAr = locale === 'ar';
  const bone = 'animate-pulse rounded-full';
  const boneRect = 'animate-pulse rounded-xl';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      lang={isAr ? 'ar' : 'en'}
      className="w-full max-w-full overflow-x-clip min-h-screen"
      style={{
        background: SOUQ_BRAND.surface,
        fontFamily: `'${isAr ? SOUQ_BRAND.fontAr : SOUQ_BRAND.fontEn}', system-ui, sans-serif`,
      }}
      data-souq-foundation-skeleton="1"
      data-souq-skeleton-target-ms="1000"
      aria-busy="true"
      role="status"
      aria-label={isAr ? 'جارٍ تحميل واجهة المتجر' : 'Loading storefront'}
    >
      {/* ── Top Bar — dark strip · pills L/R (Owner skeleton ref) ── */}
      {showTopBar ? (
        <div
          className="w-full px-3 sm:px-5 py-2"
          style={{ background: SOUQ_BRAND.primary }}
          data-souq-skel="topbar"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 min-h-[36px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`${bone} h-5 w-[72px] sm:w-[96px] bg-white/20`} />
              <span className={`${bone} h-5 w-[56px] sm:w-[72px] bg-white/12 hidden xs:block sm:block`} />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`${bone} h-5 w-10 bg-white/18`} />
              <span className={`${bone} h-5 w-12 bg-white/14`} />
              <span className={`${bone} h-5 w-14 bg-white/18`} />
            </div>
          </div>
        </div>
      ) : null}

      {/* ── Navbar — tinted bar · logo · long bone · icons · white CTA pill ── */}
      {showNavbar ? (
        <div
          className="w-full px-3 sm:px-5 py-2.5"
          style={{ background: SOUQ_BRAND.secondary }}
          data-souq-skel="navbar"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 min-h-[48px]">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <span className={`${bone} h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-white/20 shrink-0`} />
              <span
                className={`${boneRect} h-3.5 sm:h-4 flex-1 max-w-[140px] sm:max-w-[280px] md:max-w-[420px] bg-white/25`}
              />
            </div>
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <span className={`${bone} h-7 w-7 rounded-full bg-white/20 hidden sm:block`} />
              <span className={`${bone} h-7 w-7 rounded-full bg-white/20`} />
              <span className={`${bone} h-8 w-[72px] sm:w-[88px] bg-white shadow-sm`} />
              <span className={`${bone} h-7 w-7 rounded-full bg-white/20`} />
            </div>
          </div>
        </div>
      ) : null}

      {/* ── Hero — full-bleed bone (Phase 3) ── */}
      {showHero ? (
        <div
          className="relative w-full overflow-hidden"
          style={{
            minHeight: compact ? 280 : 400,
            background: `linear-gradient(135deg, ${SOUQ_BRAND.primary} 0%, ${SOUQ_BRAND.secondary} 55%, ${SOUQ_BRAND.accentDeep} 100%)`,
          }}
          data-souq-skel="hero"
          data-souq-hero-skeleton="1"
        >
          <style>{`
            @media (min-width: 768px) {
              [data-souq-hero-skeleton="1"] { min-height: ${compact ? 360 : 560}px !important; }
            }
          `}</style>
          <div
            className="absolute inset-0 opacity-25"
            style={{ background: 'radial-gradient(circle at 75% 40%, #22d3ee 0%, transparent 55%)' }}
          />
          <div className="relative z-[1] h-full min-h-[inherit] flex flex-col justify-center px-4 sm:px-10 lg:px-16 py-10 pb-14 max-w-xl">
            <span className={`${boneRect} h-8 sm:h-10 w-[85%] max-w-[320px] bg-white/25 mb-3`} />
            <span className={`${boneRect} h-3.5 w-[70%] max-w-[260px] bg-white/15 mb-5`} />
            <span className={`${bone} h-10 w-[120px] bg-white/90`} />
          </div>
          <span className="hidden sm:block absolute top-1/2 -translate-y-1/2 start-3 w-10 h-10 rounded-full bg-white/90" />
          <span className="hidden sm:block absolute top-1/2 -translate-y-1/2 end-3 w-10 h-10 rounded-full bg-white/90" />
          <div className="absolute bottom-4 inset-x-0 flex justify-center gap-2">
            <span className="h-2.5 w-7 rounded-full bg-white" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/50" />
          </div>
        </div>
      ) : null}

      {/* Future sections — same pill-bone language */}
      {extraSectionBones > 0
        ? Array.from({ length: extraSectionBones }).map((_, i) => (
            <div
              key={`skel-sec-${i}`}
              className="w-full px-3 sm:px-5 py-8 border-b"
              style={{ borderColor: '#e2e8f0' }}
              data-souq-skel={`section-${i + 1}`}
            >
              <div className="max-w-7xl mx-auto space-y-4">
                <span className={`${boneRect} h-5 w-40 bg-slate-200/90 block`} />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[1, 2, 3, 4].map((n) => (
                    <span key={n} className={`${boneRect} aspect-[4/5] w-full bg-slate-200/80 block`} />
                  ))}
                </div>
              </div>
            </div>
          ))
        : null}
    </div>
  );
};

export default SouqFoundationShellSkeleton;
