import React, { useEffect, useRef, useState } from 'react';

/* ---------------------------------------------------------------------------
 * ShimmerImage — progressive decode without layout shift
 * ------------------------------------------------------------------------- */
interface ShimmerImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  wrapperClassName?: string;
  priority?: boolean;
}

export const ShimmerImage: React.FC<ShimmerImageProps> = ({
  wrapperClassName = '',
  className = '',
  priority = false,
  onLoad,
  onError,
  alt = '',
  src,
  ...rest
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
      return;
    }
    setLoaded(false);
    const safety = window.setTimeout(() => setLoaded(true), 900);
    return () => window.clearTimeout(safety);
  }, [src]);

  return (
    <div className={`relative overflow-hidden ${!loaded ? 'selia-skel-bone animate-pulse' : ''} ${wrapperClassName}`}>
      <img
        ref={imgRef}
        src={src}
        {...rest}
        alt={alt}
        loading={priority ? 'eager' : rest.loading ?? 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onLoad={(e) => {
          setLoaded(true);
          onLoad?.(e);
        }}
        onError={(e) => {
          setLoaded(true);
          onError?.(e);
        }}
        className={`${className} transition-opacity duration-200 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};

const bone = 'selia-skel-bone animate-pulse rounded-full bg-neutral-200/90 dark:bg-neutral-800/90';
const boneRect = 'selia-skel-bone animate-pulse rounded-xl bg-neutral-200/90 dark:bg-neutral-800/90';

/**
 * Selia Maison same-to-same boot skeleton (Owner lock).
 * Used as Suspense fallback + optional in-app boot — NOT old SkeletonPage / foundation splash.
 */
interface StorefrontBootSkeletonProps {
  isMobilePreview?: boolean;
}

export const StorefrontBootSkeleton: React.FC<StorefrontBootSkeletonProps> = ({
  isMobilePreview = false,
}) => {
  return (
    <div
      aria-busy="true"
      role="status"
      aria-label="Loading storefront"
      data-selia-boot-skeleton="1"
      className="w-full min-h-screen bg-[#FAF7F2] text-neutral-900 select-none"
      style={{
        // Match Selia light luxury surface even before theme CSS vars hydrate
        background: 'var(--theme-bg, #FAF7F2)',
        color: 'var(--theme-text, #1a1a1a)',
      }}
    >
      {/* Top announcement — dark strip + pills */}
      <div
        className="h-9 w-full flex items-center justify-center px-4 gap-3"
        style={{ background: 'var(--theme-text, #1D1619)' }}
      >
        <span className={`${bone} h-2.5 w-16 bg-white/20`} />
        <span className={`${bone} h-2.5 w-40 sm:w-64 bg-white/25`} />
        <span className={`${bone} h-2.5 w-14 bg-white/15 hidden sm:block`} />
      </div>

      {/* Navbar — logo · links · icons · CTA pill */}
      <div
        className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 border-b"
        style={{ borderColor: 'var(--theme-border, #e8e0d8)' }}
      >
        <div className="hidden md:flex items-center gap-4">
          <span className={`${bone} h-2.5 w-12`} />
          <span className={`${bone} h-2.5 w-16`} />
          <span className={`${bone} h-2.5 w-14`} />
          <span className={`${bone} h-2.5 w-16`} />
        </div>
        <span className={`${boneRect} h-5 w-36 sm:w-44`} />
        <div className="flex items-center gap-2.5">
          <span className={`${bone} h-8 w-8 rounded-full`} />
          <span className={`${bone} h-8 w-8 rounded-full`} />
          <span className={`${bone} h-8 w-[72px] bg-white shadow-sm border border-neutral-200/80`} />
        </div>
      </div>

      {/* Hero — full-bleed editorial bone */}
      <div
        className={`relative w-full overflow-hidden border-b ${
          isMobilePreview ? 'min-h-[420px]' : 'min-h-[520px] lg:min-h-[580px]'
        }`}
        style={{
          borderColor: 'var(--theme-border, #e8e0d8)',
          background:
            'linear-gradient(135deg, var(--theme-primary, #1D1619) 0%, var(--theme-secondary, #3D2E35) 55%, #5c4a3a 100%)',
        }}
      >
        <div className="relative z-[1] mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className={`${bone} h-3 w-36 bg-white/25`} />
            <span className={`${boneRect} h-10 sm:h-12 w-[85%] max-w-md bg-white/30 block`} />
            <span className={`${boneRect} h-10 sm:h-12 w-[60%] max-w-sm bg-white/22 block`} />
            <span className={`${bone} h-2.5 w-full max-w-md bg-white/18 block`} />
            <span className={`${bone} h-2.5 w-4/5 max-w-sm bg-white/14 block`} />
            <div className="flex gap-3 pt-3">
              <span className={`${bone} h-11 w-40 bg-white/90`} />
              <span className={`${bone} h-11 w-36 bg-white/20`} />
            </div>
          </div>
          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <span className={`${boneRect} w-full max-w-md aspect-[4/3] bg-white/15 block`} />
          </div>
        </div>
        <div className="absolute bottom-4 inset-x-0 flex justify-center gap-2">
          <span className="h-2.5 w-7 rounded-full bg-white" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/45" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/35" />
        </div>
      </div>

      {/* Trust / categories pill row */}
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-10 border-b border-neutral-200/80">
        <div className="flex flex-col items-center gap-2 mb-6">
          <span className={`${bone} h-2.5 w-28`} />
          <span className={`${boneRect} h-6 w-52`} />
        </div>
        <div
          className={`grid ${
            isMobilePreview ? 'grid-cols-2 gap-3' : 'grid-cols-2 md:grid-cols-5 gap-4'
          }`}
        >
          {[0, 1, 2, 3, 4].map((idx) => (
            <span
              key={idx}
              className={`${boneRect} aspect-[3/4] rounded-t-full rounded-b-2xl block ${
                idx > 1 && isMobilePreview ? 'hidden' : ''
              }`}
            />
          ))}
        </div>
      </div>

      {/* Product rail bones */}
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div className="space-y-2">
            <span className={`${bone} h-2.5 w-28 block`} />
            <span className={`${boneRect} h-7 w-56 block`} />
          </div>
          <span className={`${bone} h-9 w-40 hidden sm:block`} />
        </div>
        <div
          className={`grid ${
            isMobilePreview ? 'grid-cols-2 gap-3' : 'grid-cols-2 lg:grid-cols-4 gap-5'
          }`}
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-neutral-200/80 bg-white p-3 space-y-3"
            >
              <span className={`${boneRect} aspect-[4/5] w-full block`} />
              <span className={`${bone} h-2.5 w-16 block`} />
              <span className={`${boneRect} h-3.5 w-4/5 block`} />
              <div className="flex items-center justify-between pt-1">
                <span className={`${bone} h-3.5 w-20`} />
                <span className={`${bone} h-8 w-8 rounded-full`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default StorefrontBootSkeleton;
