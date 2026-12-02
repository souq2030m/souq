import React from 'react';
import {
  Clock,
  CreditCard,
  Gift,
  Headphones,
  Package,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Locale,
  ThemeConfig,
  TrustStripIconKey,
  TrustStripItem,
  TrustStripTemplateId,
} from '../../types/theme';
import { formatNumerals } from '../../utils/formatters';

export function getTrustIconComponent(key: TrustStripIconKey) {
  switch (key) {
    case 'truck':
      return Truck;
    case 'shield':
      return ShieldCheck;
    case 'box':
      return Package;
    case 'headset':
      return Headphones;
    case 'card':
      return CreditCard;
    case 'clock':
      return Clock;
    case 'gift':
      return Gift;
    case 'sparkles':
      return Sparkles;
    default:
      return ShieldCheck;
  }
}

export const TRUST_TEMPLATE_OPTIONS: {
  id: TrustStripTemplateId;
  en: string;
  ar: string;
  descEn: string;
  descAr: string;
}[] = [
  {
    id: 'trust_arch_cards',
    en: '01 Arch Gallery (5 Cards)',
    ar: '01 أقواس فاخرة (5 بطاقات)',
    descEn: '5 architectural arch-top photography cards with centered white icons & global typography',
    descAr: '5 بطاقات صور بتصميم أقواس معمارية وأيقونات بيضاء وخطوط المتجر العالمية',
  },
  {
    id: 'trust_boutique_bag_strip',
    en: '02 Boutique Bag & Feature Strip',
    ar: '02 شريط حقيبة البوتيك والمزايا',
    descEn: 'Luxury boutique shopping bag showcase paired with 5 clean vertical-divided feature icons',
    descAr: 'عرض حقيبة بوتيك فاخرة بجانب 5 أيقونات مزايا مفصولة بخطوط عمودية أنيقة',
  },
];

const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

interface TrustDesignProps {
  config: ThemeConfig;
  locale: Locale;
  isMobilePreview: boolean;
  items: TrustStripItem[];
}

/* ============================================================================
 * DESIGN 01: ARCHITECTURAL ARCH PHOTO GALLERY (Reference 06)
 * 100% Global Brand Colors (--theme-primary, --theme-bg-secondary, --theme-border)
 * & Global Store Fonts (font-theme-display, font-theme-body, font-theme-mono)
 * ========================================================================== */
export const TrustArchCardsDesign: React.FC<TrustDesignProps> = ({
  config,
  locale,
  isMobilePreview,
  items,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;
  const visibleItems = items.slice(0, 5);

  return (
    <div className="relative rounded-[26px] border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/85 p-4 sm:p-6 lg:p-8 shadow-[0_24px_60px_-38px_rgba(0,0,0,0.22)]">
      {/* Subtle Top-Start Design Badge synced to Global Primary Color */}
      {config.trustStrip.showIndexNumbers && (
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="inline-flex h-7 min-w-[42px] items-center justify-center rounded-full bg-[var(--theme-primary)] px-3 font-theme-mono text-[11px] font-bold tracking-wider text-white shadow-sm">
            {formatNumerals(
              config.trustStrip.badgeNumber || '01',
              config.general.useArabicNumerals
            )}
          </span>
          {config.trustStrip.subtitle?.[locale] && (
            <p className="hidden sm:block text-xs font-theme-body text-[var(--theme-text-muted)]">
              {config.trustStrip.subtitle[locale]}
            </p>
          )}
        </div>
      )}

      {/* 5 Arch-Top Photography Cards — Pixel-Perfect Responsive Grid */}
      <div
        className={`grid ${
          isMobilePreview
            ? 'grid-cols-2 gap-3'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4 lg:gap-5'
        }`}
      >
        {visibleItems.map((item, idx) => {
          const Icon = getTrustIconComponent(item.icon);
          const isLastOddOnMobile =
            visibleItems.length % 2 === 1 && idx === visibleItems.length - 1;

          return (
            <motion.article
              key={item.id}
              initial={motionEnabled ? { opacity: 0, y: 24, scale: 0.96 } : false}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.18 }}
              whileHover={motionEnabled ? { y: -7 } : undefined}
              transition={{ duration: 0.5, delay: idx * 0.06, ease: MOTION_EASE }}
              className={`group relative overflow-hidden rounded-t-[150px] rounded-b-[18px] border border-[var(--theme-border)] bg-[var(--theme-primary)] shadow-[0_20px_44px_-24px_rgba(0,0,0,0.45)] transition-all duration-300 hover:border-[var(--theme-primary)] hover:shadow-[0_26px_54px_-22px_rgba(0,0,0,0.55)] ${
                isMobilePreview
                  ? isLastOddOnMobile
                    ? 'col-span-2 aspect-[16/10] rounded-t-[80px]'
                    : 'aspect-[3/4.1]'
                  : isLastOddOnMobile
                    ? 'col-span-2 sm:col-span-1 aspect-[16/10] sm:aspect-[3/4.2] rounded-t-[90px] sm:rounded-t-[150px]'
                    : 'aspect-[3/4.2]'
              }`}
            >
              {/* Full-Bleed Customizable Arch Image */}
              <img
                src={item.image}
                alt={item.title[locale]}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-110"
              />

              {/* Rich Bottom Editorial Gradient Scrim for Effortless White Contrast */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/48 to-black/10 transition-opacity duration-300 group-hover:from-black/95"
              />

              {/* Subtle Global Primary Color Ambient Glow on Hover */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-25"
                style={{
                  background:
                    'linear-gradient(180deg, transparent 35%, var(--theme-primary) 100%)',
                }}
              />

              {/* Centered Minimalist White Icon + 2-Line Global Font Title */}
              <div className="relative z-10 flex h-full flex-col items-center justify-end px-3 pb-5 sm:px-4 sm:pb-6 text-center">
                <motion.div
                  whileHover={motionEnabled ? { scale: 1.12, y: -2 } : undefined}
                  transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                  className="mb-2.5 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
                >
                  <Icon className="h-8 w-8 sm:h-9 sm:w-9 stroke-[1.65]" aria-hidden="true" />
                </motion.div>

                <h3 className="font-theme-display text-base sm:text-lg lg:text-[19px] font-semibold leading-tight tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
                  {item.title[locale]}
                </h3>

                {item.meta?.[locale] && (
                  <p className="mt-1.5 font-theme-body text-[10px] sm:text-[11px] leading-snug text-white/75 line-clamp-1">
                    {formatNumerals(item.meta[locale], config.general.useArabicNumerals)}
                  </p>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * DESIGN 02: BOUTIQUE SHOPPING BAG SHOWCASE + 5 VERTICAL-DIVIDED FEATURE STRIP
 * Reference 07 — 100% Global Brand Colors & Global Store Fonts
 * ========================================================================== */
const GlobalBoutiqueBagSculpture: React.FC<{ motionEnabled: boolean }> = ({
  motionEnabled,
}) => (
  <motion.div
    initial={motionEnabled ? { opacity: 0, y: 12 } : false}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.25 }}
    transition={{ duration: 0.55, ease: MOTION_EASE }}
    className="relative mx-auto flex h-[156px] w-[220px] items-end justify-center select-none"
    aria-hidden="true"
  >
    {/* Subtle Soft Botanical Leaves Silhouette Behind Bag */}
    <svg
      viewBox="0 0 220 160"
      className="h-full w-full overflow-visible drop-shadow-[0_14px_26px_rgba(0,0,0,0.12)]"
      fill="none"
    >
      <defs>
        <linearGradient id="bagBodyGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--theme-primary)" stopOpacity="1" />
          <stop offset="100%" stopColor="var(--theme-primary)" stopOpacity="0.78" />
        </linearGradient>
        <linearGradient id="bagSideGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--theme-primary)" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.38" />
        </linearGradient>
        <linearGradient id="marbleTopGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--theme-bg-secondary)" />
          <stop offset="50%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="var(--theme-bg-secondary)" />
        </linearGradient>
        <linearGradient id="marbleRimGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#D6CFC7" />
          <stop offset="45%" stopColor="#EFECE7" />
          <stop offset="100%" stopColor="#C9C0B6" />
        </linearGradient>
        <linearGradient id="tagCraftGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F5E4D0" />
          <stop offset="100%" stopColor="#DFC2A1" />
        </linearGradient>
      </defs>

      {/* Soft Foliage Accent Behind Left */}
      <g opacity="0.28">
        <ellipse cx="42" cy="78" rx="18" ry="8" transform="rotate(-35 42 78)" fill="var(--theme-primary)" />
        <ellipse cx="32" cy="96" rx="16" ry="7" transform="rotate(-15 32 96)" fill="var(--theme-primary)" />
        <ellipse cx="52" cy="64" rx="15" ry="6" transform="rotate(-58 52 64)" fill="var(--theme-primary)" />
      </g>

      {/* Circular Travertine Marble Pedestal */}
      <ellipse cx="110" cy="144" rx="92" ry="13" fill="rgba(0,0,0,0.08)" />
      <path d="M22 132 L22 141 C22 148 61 154 110 154 C159 154 198 148 198 141 L198 132 Z" fill="url(#marbleRimGrad)" />
      <ellipse cx="110" cy="132" rx="88" ry="12" fill="url(#marbleTopGrad)" stroke="var(--theme-border)" strokeWidth="1" />

      {/* Ground Shadow under Shopping Bag */}
      <ellipse cx="106" cy="132" rx="54" ry="7" fill="rgba(0,0,0,0.16)" />

      {/* Back Twisted Rope Handle */}
      <path
        d="M84 56 C84 22, 128 22, 128 56"
        stroke="#C7A275"
        strokeWidth="4.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Left Gusset Side of Luxury Shopping Bag */}
      <polygon points="56,58 70,53 70,126 52,131" fill="url(#bagSideGrad)" />

      {/* Front Panel of Luxury Shopping Bag (Global Primary Color) */}
      <path
        d="M70 53 L148 53 L152 131 L66 131 Z"
        fill="url(#bagBodyGrad)"
      />
      {/* Subtle Top Fold Lip */}
      <path
        d="M70 53 L148 53 L148 61 L70 61 Z"
        fill="rgba(255,255,255,0.12)"
      />
      {/* Subtle Diagonal Satin Sheen */}
      <path
        d="M70 53 L112 53 L88 131 L66 131 Z"
        fill="rgba(255,255,255,0.08)"
      />

      {/* Front Twisted Rope Handle + Brass Eyelets */}
      <circle cx="88" cy="65" r="3" fill="#D5B285" />
      <circle cx="130" cy="65" r="3" fill="#D5B285" />
      <path
        d="M88 65 C88 26, 130 26, 130 65"
        stroke="#DDB98C"
        strokeWidth="4.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Hanging Craft Gift Tag with Global-Primary Cart Mark */}
      <g transform="translate(132, 62) rotate(14)">
        <line x1="0" y1="-4" x2="14" y2="8" stroke="#C7A275" strokeWidth="1.8" />
        <path
          d="M8 6 L28 4 L46 22 L38 52 L14 52 L6 24 Z"
          fill="url(#tagCraftGrad)"
          stroke="rgba(0,0,0,0.08)"
          strokeWidth="1"
        />
        <circle cx="20" cy="14" r="2.6" fill="#FFFFFF" />
        {/* Crisp Minimalist Cart Icon inside Tag */}
        <path
          d="M16 27 L20 27 L23 39 L34 39 L37 30 L21 30"
          stroke="var(--theme-primary)"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="24" cy="43" r="1.7" fill="var(--theme-primary)" />
        <circle cx="33" cy="43" r="1.7" fill="var(--theme-primary)" />
      </g>
    </svg>
  </motion.div>
);

export const TrustBoutiqueBagStripDesign: React.FC<TrustDesignProps> = ({
  config,
  locale,
  isMobilePreview,
  items,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;
  const visibleItems = items.slice(0, 5);
  const customShowcase = config.trustStrip.showcaseImage?.trim();

  return (
    <div className="relative overflow-hidden rounded-[26px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] shadow-[0_22px_55px_-34px_rgba(0,0,0,0.2)]">
      {/* Subtle Top-Start Design Badge synced to Global Primary Color */}
      {config.trustStrip.showIndexNumbers && (
        <span className="absolute top-3.5 start-3.5 z-10 inline-flex h-6 min-w-[38px] items-center justify-center rounded-full bg-[var(--theme-primary)] px-2.5 font-theme-mono text-[10px] font-bold tracking-wider text-white shadow-sm">
          {formatNumerals(
            config.trustStrip.secondaryBadgeNumber || '02',
            config.general.useArabicNumerals
          )}
        </span>
      )}

      <div
        className={`grid items-center ${
          isMobilePreview ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
        }`}
      >
        {/* Left Boutique Shopping Bag Pedestal Showcase (~26% width on desktop) */}
        <div
          className={`relative flex items-center justify-center px-5 py-6 sm:py-7 bg-gradient-to-br from-[var(--theme-bg-secondary)]/75 via-[var(--theme-header-bg)] to-[var(--theme-header-bg)] border-b border-[var(--theme-border)] ${
            isMobilePreview ? '' : 'lg:col-span-3 lg:border-b-0 lg:border-e'
          }`}
        >
          {customShowcase ? (
            <motion.div
              initial={motionEnabled ? { opacity: 0, scale: 0.96 } : false}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: MOTION_EASE }}
              className="h-[150px] w-full max-w-[230px] overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] shadow-sm"
            >
              <img
                src={customShowcase}
                alt={config.trustStrip.heading?.[locale] || 'Store showcase'}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </motion.div>
          ) : (
            <GlobalBoutiqueBagSculpture motionEnabled={motionEnabled} />
          )}
        </div>

        {/* Right 5-Feature Vertical-Divided Clean Strip */}
        <div
          className={`grid ${
            isMobilePreview
              ? 'grid-cols-2 divide-y divide-[var(--theme-border)]'
              : 'lg:col-span-9 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 lg:divide-x rtl:lg:divide-x-reverse lg:divide-[var(--theme-border)]'
          }`}
        >
          {visibleItems.map((item, idx) => {
            const Icon = getTrustIconComponent(item.icon);
            const isLastOddOnMobile =
              visibleItems.length % 2 === 1 && idx === visibleItems.length - 1;

            return (
              <motion.div
                key={item.id}
                initial={motionEnabled ? { opacity: 0, y: 16 } : false}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                whileHover={motionEnabled ? { y: -4 } : undefined}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: MOTION_EASE }}
                className={`group flex flex-col items-center justify-center px-3.5 py-6 sm:px-4 sm:py-8 text-center transition-colors duration-200 hover:bg-[var(--theme-bg-secondary)]/55 ${
                  isMobilePreview
                    ? isLastOddOnMobile
                      ? 'col-span-2'
                      : ''
                    : isLastOddOnMobile
                      ? 'col-span-2 sm:col-span-1'
                      : ''
                }`}
              >
                <motion.div
                  whileHover={motionEnabled ? { scale: 1.12, rotate: -3 } : undefined}
                  transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                  className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl text-[var(--theme-primary)] transition-colors duration-200 group-hover:bg-[var(--theme-primary)]/10"
                >
                  <Icon className="h-9 w-9 sm:h-10 sm:w-10 stroke-[1.6]" aria-hidden="true" />
                </motion.div>

                <h3 className="font-theme-display text-sm sm:text-base font-semibold leading-snug tracking-tight text-[var(--theme-text)]">
                  {item.title[locale]}
                </h3>

                {item.meta?.[locale] && (
                  <p className="mt-1 font-theme-body text-[10px] sm:text-[11px] text-[var(--theme-text-muted)] line-clamp-1">
                    {formatNumerals(item.meta[locale], config.general.useArabicNumerals)}
                  </p>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
