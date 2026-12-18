import React from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import {
  DeviceDisplayConfig,
  ResponsiveHeroHeight,
  ResponsiveImagePosition,
  ResponsiveTextScale,
  ThemeConfig,
} from '../types/theme';

export const DEFAULT_DESKTOP_DISPLAY: DeviceDisplayConfig = {
  textScale: 'normal',
  imageFit: 'cover',
  imagePosition: 'center',
  heroHeight: 'standard',
  showSections: {
    topBar: true,
    hero: true,
    trustStrip: true,
    categories: true,
    products: true,
    offers: true,
    videos: true,
    giftCardsLoyalty: true,
    clientsBrands: true,
  },
};

export const DEFAULT_MOBILE_DISPLAY: DeviceDisplayConfig = {
  textScale: 'compact',
  imageFit: 'cover',
  imagePosition: 'model_focus',
  heroHeight: 'standard',
  showSections: {
    topBar: true,
    hero: true,
    trustStrip: true,
    categories: true,
    products: true,
    offers: true,
    videos: true,
    giftCardsLoyalty: true,
    clientsBrands: true,
  },
};

export function getActiveDeviceConfig(
  config: ThemeConfig,
  isMobilePreview: boolean
): DeviceDisplayConfig {
  if (isMobilePreview) {
    return config.responsive?.mobile ?? DEFAULT_MOBILE_DISPLAY;
  }
  return config.responsive?.desktop ?? DEFAULT_DESKTOP_DISPLAY;
}

export function getImageFitClass(fit: 'cover' | 'contain'): string {
  return fit === 'contain' ? 'object-contain' : 'object-cover';
}

export function getImagePositionClass(position: ResponsiveImagePosition): string {
  switch (position) {
    case 'model_focus':
      return 'object-[75%_18%]';
    case 'top':
      return 'object-top';
    case 'bottom':
      return 'object-bottom';
    case 'left':
      return 'object-left';
    case 'right':
      return 'object-right';
    case 'center':
    default:
      return 'object-center';
  }
}

/** Section H2 — mobile = normal readable size (no one-word-per-line tower). ALL Selia merchants. */
export function getHeadingScaleClass(scale: ResponsiveTextScale, isMobilePreview: boolean): string {
  if (isMobilePreview) {
    if (scale === 'compact') return 'text-[17px] leading-snug';
    if (scale === 'large') return 'text-[21px] leading-snug';
    return 'text-[19px] leading-snug';
  }
  if (scale === 'compact') return 'text-[17px] sm:text-2xl lg:text-3xl leading-snug';
  if (scale === 'large') return 'text-[21px] sm:text-4xl lg:text-5xl leading-snug sm:leading-[1.08]';
  return 'text-[19px] sm:text-3xl lg:text-4xl leading-snug sm:leading-[1.1]';
}

export function getHeroTitleScaleClass(scale: ResponsiveTextScale, isMobilePreview: boolean): string {
  if (isMobilePreview) {
    if (scale === 'compact') return 'text-[20px] leading-snug';
    if (scale === 'large') return 'text-[25px] leading-[1.12]';
    return 'text-[22px] leading-snug';
  }
  if (scale === 'compact') return 'text-[20px] sm:text-4xl lg:text-[44px] leading-snug sm:leading-[1.08]';
  if (scale === 'large') return 'text-[25px] sm:text-5xl lg:text-[62px] leading-[1.12] sm:leading-[1.02]';
  return 'text-[22px] sm:text-5xl lg:text-[52px] leading-snug sm:leading-[1.05]';
}

export function getBodyScaleClass(scale: ResponsiveTextScale): string {
  if (scale === 'compact') return 'text-[11px] sm:text-xs';
  if (scale === 'large') return 'text-sm sm:text-base';
  return 'text-xs sm:text-sm';
}

export function getHeroHeightClass(height: ResponsiveHeroHeight, isMobilePreview: boolean): string {
  if (isMobilePreview) {
    if (height === 'compact') return 'h-[260px]';
    if (height === 'tall') return 'h-[400px]';
    return 'h-[325px]';
  }
  if (height === 'compact') return 'h-[460px] lg:h-[520px]';
  if (height === 'tall') return 'h-[620px] lg:h-[720px]';
  return 'h-[540px] lg:h-[620px]';
}

/* ---------------------------------------------------------------------------
 * GPU-Only Smooth Scroll Reading Progress Ribbon (0 Layout Reflow)
 * ------------------------------------------------------------------------- */
export const SmoothScrollProgress: React.FC<{ enabled: boolean }> = React.memo(
  function SmoothScrollProgress({ enabled }) {
    const prefersReducedMotion = useReducedMotion();
    // Skip scroll-linked spring on narrow/mobile — main-thread tax during theme scroll
    const narrow =
      typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches;
    const { scrollYProgress } = useScroll();
    const scaleX = useSpring(scrollYProgress, {
      stiffness: 220,
      damping: 36,
      restDelta: 0.002,
    });

    if (!enabled || prefersReducedMotion || narrow) return null;

    return (
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="pointer-events-none fixed top-0 inset-x-0 z-50 h-[2.5px] origin-left rtl:origin-right bg-gradient-to-r from-[var(--theme-primary)] via-[#D4AF7A] to-[var(--theme-primary)] will-change-transform"
      />
    );
  }
);

/* ---------------------------------------------------------------------------
 * Smooth Compositor-Only Scroll Reveal Container for All Pages & Sections
 * ------------------------------------------------------------------------- */
interface SmoothRevealProps {
  children: React.ReactNode;
  enabled?: boolean;
  delay?: number;
  y?: number;
  className?: string;
}

export const SmoothReveal: React.FC<SmoothRevealProps> = ({
  children,
  enabled = true,
  delay = 0,
  y = 12,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldAnimate = enabled && !prefersReducedMotion;

  if (!shouldAnimate) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      /* Never opacity:0 — blank gaps while fast scroll (lifetime) */
      initial={{ opacity: 1, y: Math.min(8, y) }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.01, margin: '120px 0px' }}
      transition={{ duration: 0.24, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
