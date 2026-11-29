import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  Globe,
  Mail,
  Moon,
  Percent,
  Phone,
  ShieldCheck,
  Sparkles,
  Sun,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import {
  dismissTopBarForStore,
  formatTopBarNumerals,
  isTopBarDismissedForStore,
  isWithinTopBarSchedule,
  type SouqTopBarAnimationType,
  type SouqTopBarIconName,
  type SouqTopBarMessage,
  type SouqTopBarSettings,
} from '../topBarConfig';
import { contrastSafeForeground, readableOnBackground } from '../souqContrast';

export interface SouqTopBarSocialUrls {
  instagram?: string;
  x?: string;
  snapchat?: string;
  tiktok?: string;
  youtube?: string;
  facebook?: string;
}

/** Builder canvas hotspots (maps to Customize / Layers accordion keys). */
export type SouqTopBarBuilderRegion = 'utility' | 'messages' | 'cta' | 'design';

export interface SouqTopBarProps {
  storeId: string;
  settings: SouqTopBarSettings;
  locale: 'ar' | 'en';
  onToggleLocale?: () => void;
  /** Active display currency code (multi-currency chrome) */
  currencyCode?: string;
  /** Localized badge label e.g. ر.س / SAR / د.إ */
  currencyLabel?: string;
  /** Cycle or open currency picker when badge is clicked */
  onCycleCurrency?: () => void;
  isDark?: boolean;
  enableModeSwitch?: boolean;
  onToggleDark?: () => void;
  useArabicNumerals?: boolean;
  storePhone?: string;
  storeEmail?: string;
  socialUrls?: SouqTopBarSocialUrls;
  isHomePage?: boolean;
  /** Preview mode ignores localStorage dismissal when forced open and notifies caller on dismiss */
  forceVisible?: boolean;
  /** Builder/admin preview: no timers / no CSS marquees (keeps Page Builder ultra-light) */
  litePreview?: boolean;
  /** PowerPoint-style builder: click region → Layers / Inspector focus */
  onSelectRegion?: (region: SouqTopBarBuilderRegion) => void;
  focusRegion?: SouqTopBarBuilderRegion | null;
  /** Builder-only: dim non-selected regions */
  focusMode?: boolean;
  onDismissChange?: (dismissed: boolean) => void;
  onActionClick?: (url: string) => void;
}

function renderTopBarIcon(name: SouqTopBarIconName, className: string, color?: string) {
  const style = color ? { color } : undefined;
  switch (name) {
    case 'Gift':
      return <Gift className={className} style={style} aria-hidden="true" />;
    case 'Truck':
      return <Truck className={className} style={style} aria-hidden="true" />;
    case 'Percent':
      return <Percent className={className} style={style} aria-hidden="true" />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} style={style} aria-hidden="true" />;
    case 'Tag':
      return <Tag className={className} style={style} aria-hidden="true" />;
    case 'Sparkles':
    default:
      return <Sparkles className={className} style={style} aria-hidden="true" />;
  }
}

function SocialGlyph({
  network,
  className = 'w-3.5 h-3.5',
}: {
  network: 'instagram' | 'x' | 'snapchat' | 'tiktok';
  className?: string;
}) {
  if (network === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (network === 'x') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }
  if (network === 'tiktok') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.86 4.43v-7.15a8.16 8.16 0 0 0 5.73 2.36V11.9a4.85 4.85 0 0 1-3.77-1.82v-.02z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
      <path d="M12 3c-3.2 0-5.4 2.3-5.4 5.6 0 1.1.2 2.1.4 2.8-.4.2-1 .4-1.5.5-.5.1-.7.5-.5.9.3.5 1.1.8 1.8 1-.3.9-1.2 1.8-2.5 2.3-.5.2-.6.8-.1 1.1.9.6 2.2.8 3.3.9.4.8 1 1.4 2 1.4.9 0 1.5-.4 2.5-.4s1.6.4 2.5.4c1 0 1.6-.6 2-1.4 1.1-.1 2.4-.3 3.3-.9.5-.3.4-.9-.1-1.1-1.3-.5-2.2-1.4-2.5-2.3.7-.2 1.5-.5 1.8-1 .2-.4 0-.8-.5-.9-.5-.1-1.1-.3-1.5-.5.2-.7.4-1.7.4-2.8C17.4 5.3 15.2 3 12 3Z" />
    </svg>
  );
}

interface CountdownParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  expired: boolean;
}

function computeCountdownParts(targetMs: number, nowMs: number): CountdownParts {
  const diff = Math.max(0, targetMs - nowMs);
  if (diff <= 0) {
    return { days: '00', hours: '00', minutes: '00', seconds: '00', expired: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (v: number) => String(v).padStart(2, '0');
  return {
    days: pad(d),
    hours: pad(h),
    minutes: pad(m),
    seconds: pad(s),
    expired: false,
  };
}

export const SouqTopBar: React.FC<SouqTopBarProps> = ({
  storeId,
  settings,
  locale,
  onToggleLocale,
  currencyCode = 'SAR',
  currencyLabel,
  onCycleCurrency,
  isDark = false,
  enableModeSwitch = true,
  onToggleDark,
  useArabicNumerals = false,
  storePhone,
  storeEmail,
  socialUrls,
  isHomePage = true,
  forceVisible = false,
  litePreview = false,
  onSelectRegion,
  focusRegion = null,
  focusMode = false,
  onDismissChange,
  onActionClick,
}) => {
  const isAr = locale === 'ar';

  const builderRegionClass = (region: SouqTopBarBuilderRegion) => {
    if (!forceVisible || !onSelectRegion) return '';
    const selected = focusRegion === region;
    // PowerPoint: only the active layer rings — never all layers at once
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

  const selectRegion = (region: SouqTopBarBuilderRegion, e?: React.SyntheticEvent) => {
    if (!forceVisible || !onSelectRegion) return;
    e?.stopPropagation?.();
    e?.preventDefault?.();
    onSelectRegion(region);
  };

  const [dismissed, setDismissed] = useState<boolean>(() =>
    forceVisible ? false : isTopBarDismissedForStore(storeId),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mobileLinksOpen, setMobileLinksOpen] = useState(false);
  const [typedChars, setTypedChars] = useState(120);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (forceVisible) {
      setDismissed(false);
      return;
    }
    setDismissed(isTopBarDismissedForStore(storeId));
  }, [storeId, forceVisible]);

  const activeMessages = useMemo<SouqTopBarMessage[]>(
    () =>
      (settings.messages || []).filter((m) => {
        if (!m || m.active === false) return false;
        const text = isAr ? m.textAr : m.textEn;
        return Boolean(text && text.trim());
      }),
    [settings.messages, isAr],
  );

  useEffect(() => {
    if (activeIndex >= activeMessages.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, activeMessages.length]);

  // Countdown ticker (1s) — skipped in litePreview (builder)
  useEffect(() => {
    if (litePreview || !settings.enableCountdown) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [settings.enableCountdown, litePreview]);

  // Message auto-rotation — skipped in litePreview
  useEffect(() => {
    if (litePreview) return;
    if (
      !settings.autoRotate ||
      activeMessages.length <= 1 ||
      settings.animationType === 'marquee' ||
      (paused && settings.pauseOnHover)
    ) {
      return;
    }
    const ms = Math.max(2000, (settings.rotationIntervalSec || 4) * 1000);
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % activeMessages.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [
    litePreview,
    settings.autoRotate,
    settings.rotationIntervalSec,
    settings.animationType,
    settings.pauseOnHover,
    activeMessages.length,
    paused,
  ]);

  const currentMsg = activeMessages[activeIndex] || activeMessages[0];
  const currentDesktopText = currentMsg
    ? isAr
      ? currentMsg.textAr
      : currentMsg.textEn
    : '';
  const currentMobileText =
    settings.useMobileMessage &&
    (isAr ? settings.mobileMessageAr.trim() : settings.mobileMessageEn.trim())
      ? isAr
        ? settings.mobileMessageAr.trim()
        : settings.mobileMessageEn.trim()
      : currentDesktopText;

  // Typing animation support (P52) — skipped in litePreview
  useEffect(() => {
    if (litePreview) {
      setTypedChars(200);
      return;
    }
    const usesTyping =
      settings.animationType === 'typing' || settings.mobileAnimationType === 'typing';
    if (!usesTyping) {
      setTypedChars(200);
      return;
    }
    setTypedChars(0);
    const targetLen = Math.max(currentDesktopText.length, currentMobileText.length, 1);
    const stepMs =
      settings.animationSpeed === 'fast' ? 28 : settings.animationSpeed === 'slow' ? 65 : 42;
    const id = window.setInterval(() => {
      setTypedChars((c) => (c >= targetLen ? targetLen : c + 1));
    }, stepMs);
    return () => window.clearInterval(id);
  }, [
    litePreview,
    activeIndex,
    currentDesktopText,
    currentMobileText,
    settings.animationType,
    settings.mobileAnimationType,
    settings.animationSpeed,
  ]);

  const targetCountdownMs = useMemo(() => {
    if (!settings.enableCountdown || !settings.countdownEndDate) return 0;
    const parsed = Date.parse(settings.countdownEndDate);
    return Number.isFinite(parsed) ? parsed : 0;
  }, [settings.enableCountdown, settings.countdownEndDate]);

  const countdown = useMemo(
    () =>
      targetCountdownMs > 0
        ? computeCountdownParts(targetCountdownMs, nowMs)
        : { days: '00', hours: '00', minutes: '00', seconds: '00', expired: true },
    [targetCountdownMs, nowMs],
  );

  const effectivePhone = (storePhone || settings.contactPhone || '').trim();
  const effectiveEmail = (storeEmail || settings.contactEmail || '').trim();
  const activeQuickLinks = useMemo(
    () =>
      (settings.importantLinks || []).filter((l) => {
        if (l.active === false) return false;
        const label = (isAr ? l.labelAr : l.labelEn) || l.labelEn || l.labelAr;
        return Boolean(label && label.trim() && l.url && l.url.trim() && !l.url.startsWith('#'));
      }),
    [settings.importantLinks, isAr],
  );

  // Visibility gates — forceVisible = builder / Customize live preview (always show full bar)
  if (!forceVisible) {
    if (!settings.enabled) return null;
    if (!settings.desktopVersion && !settings.mobileVersion) return null;
    if (settings.displayScope === 'home' && !isHomePage) return null;
    if (!isWithinTopBarSchedule(settings)) return null;
    if (dismissed) return null;
  }

  const deviceVisibilityClass =
    settings.desktopVersion && settings.mobileVersion
      ? 'block'
      : settings.desktopVersion
        ? 'hidden md:block'
        : 'block md:hidden';

  const currencyBadgeText =
    (currencyLabel && currencyLabel.trim()) ||
    (isAr
      ? currencyCode === 'SAR'
        ? 'ر.س'
        : currencyCode
      : currencyCode || 'SAR');

  const handleDismiss = () => {
    setDismissed(true);
    dismissTopBarForStore(storeId, settings.rememberCloseChoice, settings.hideDurationDays);
    onDismissChange?.(true);
  };

  const handleNavigate = (url?: string) => {
    const clean = (url || '').trim();
    if (!clean) return;
    if (onActionClick) {
      onActionClick(clean);
      return;
    }
    if (/^https?:\/\//i.test(clean)) {
      window.open(clean, '_blank', 'noopener,noreferrer');
    }
  };

  const promoBackgroundStyle = (): React.CSSProperties => {
    if (settings.designOption === 'option-2-minimal-marquee' && settings.bgType === 'solid') {
      const bg = settings.bgColor || '#0b0f19';
      return {
        backgroundColor: bg,
        color: contrastSafeForeground(bg, settings.textColor || '#ffffff'),
      };
    }
    switch (settings.bgType) {
      case 'gradient':
        return {
          backgroundImage: `linear-gradient(90deg, ${settings.bgColor} 0%, ${settings.bgGradientEnd || settings.bgColor} 100%)`,
          color: contrastSafeForeground(settings.bgColor || '#2d0a4e', settings.textColor),
        };
      case 'glass':
        return {
          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.86)' : 'rgba(15, 23, 42, 0.92)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          color: contrastSafeForeground('#0f172a', settings.textColor),
        };
      case 'transparent':
        return {
          backgroundColor: isDark ? '#0f172a' : '#f1f5f9',
          color: isDark ? '#f8fafc' : '#0f172a',
          borderBottom: `1px solid ${isDark ? '#1e293b' : '#cbd5e1'}`,
        };
      case 'solid':
      default:
        return {
          backgroundColor: settings.bgColor,
          color: contrastSafeForeground(settings.bgColor || '#2d0a4e', settings.textColor),
        };
    }
  };

  const marqueeDurationSec =
    settings.animationSpeed === 'fast' ? 18 : settings.animationSpeed === 'slow' ? 38 : 26;
  const mobileMarqueeDurationSec =
    settings.mobileAnimationSpeed === 'fast'
      ? 15
      : settings.mobileAnimationSpeed === 'slow'
        ? 32
        : 22;

  const effectiveMobileAnimation: SouqTopBarAnimationType =
    settings.mobileAnimationType === 'inherit'
      ? settings.animationType
      : settings.mobileAnimationType;

  const showLiveCountdown = settings.enableCountdown && targetCountdownMs > 0 && !countdown.expired;

  const renderCountdownUnits = (compact = false) => {
    if (!showLiveCountdown) return null;
    const units: Array<{ key: string; val: string; labelAr: string; labelEn: string }> = [];
    if (settings.showDays) {
      units.push({
        key: 'd',
        val: formatTopBarNumerals(countdown.days, useArabicNumerals),
        labelAr: 'ي',
        labelEn: 'd',
      });
    }
    if (settings.showHours) {
      units.push({
        key: 'h',
        val: formatTopBarNumerals(countdown.hours, useArabicNumerals),
        labelAr: 'س',
        labelEn: 'h',
      });
    }
    if (settings.showMinutes) {
      units.push({
        key: 'm',
        val: formatTopBarNumerals(countdown.minutes, useArabicNumerals),
        labelAr: 'د',
        labelEn: 'm',
      });
    }
    if (settings.showSeconds) {
      units.push({
        key: 's',
        val: formatTopBarNumerals(countdown.seconds, useArabicNumerals),
        labelAr: 'ث',
        labelEn: 's',
      });
    }
    if (units.length === 0) return null;

    if (settings.countdownStyle === 'minimal') {
      return (
        <span
          dir="ltr"
          className={`inline-flex items-center gap-1 rounded-full bg-black/20 font-mono font-bold tracking-tight shrink-0 ${
            compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
          }`}
          aria-label={isAr ? 'الوقت المتبقي للعرض' : 'Offer time remaining'}
        >
          <Clock className="w-3 h-3 opacity-85" aria-hidden="true" />
          <span>{units.map((u) => u.val).join(':')}</span>
        </span>
      );
    }

    return (
      <div
        dir="ltr"
        className="inline-flex items-center gap-1 shrink-0"
        aria-label={isAr ? 'الوقت المتبقي للعرض' : 'Offer time remaining'}
      >
        {units.map((u, idx) => (
          <React.Fragment key={u.key}>
            <span
              className={`inline-flex items-center justify-center rounded-md bg-white text-slate-950 font-mono font-extrabold shadow-2xs leading-none ${
                compact
                  ? 'min-w-[22px] h-[22px] px-1 text-[11px]'
                  : 'min-w-[26px] h-[24px] px-1.5 text-xs'
              }`}
            >
              {u.val}
            </span>
            {idx < units.length - 1 && (
              <span className="text-[11px] font-bold opacity-80 select-none">:</span>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const renderCtaButton = (compact = false) => {
    if (!settings.showButton) return null;
    const label = isAr ? settings.buttonTextAr : settings.buttonTextEn;
    if (!label) return null;

    const sizeCls =
      compact || settings.buttonSize === 'sm'
        ? 'px-2.5 py-1 text-[11px]'
        : 'px-3.5 py-1.5 text-xs';

    const styleCls =
      settings.buttonStyle === 'outline'
        ? 'border border-white/80 text-white hover:bg-white/15'
        : 'bg-white text-slate-950 hover:bg-slate-100 shadow-2xs';

    return (
      <span
        data-souq-topbar-region="cta"
        className={`inline-flex shrink-0 ${builderRegionClass('cta')}`}
        onClick={(e) => selectRegion('cta', e)}
      >
        <button
          type="button"
          onClick={(e) => {
            if (forceVisible && onSelectRegion) {
              selectRegion('cta', e);
              return;
            }
            handleNavigate(settings.buttonLink || currentMsg?.linkUrl);
          }}
          className={`inline-flex items-center gap-1 rounded-full font-extrabold transition-all cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${sizeCls} ${styleCls}`}
        >
          <span>{label}</span>
          {isAr ? (
            <ArrowLeft className="w-3 h-3" aria-hidden="true" />
          ) : (
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          )}
        </button>
      </span>
    );
  };

  const utilityDark = settings.darkTopBar || isDark;
  const utilityBgRaw = String(settings.utilityBgColor || '').trim();
  const utilityBg =
    utilityBgRaw && !/^#(?:2d0a4e|5b21b6|4c1d95|581c87)$/i.test(utilityBgRaw)
      ? utilityBgRaw
      : utilityDark
        ? '#0f172a'
        : '#faf7f2';
  // LOCKED: dark bg → light text/icons (never dark-on-dark via global --souq-*)
  const utilityFg = readableOnBackground(utilityBg);
  const utilityText = contrastSafeForeground(
    utilityBg,
    settings.utilityTextColor || utilityFg.text,
  );
  const utilityMuted = utilityFg.muted;
  const utilityBorder = utilityFg.border;
  const utilityChipBg = utilityFg.chipBg;

  const containerWidthCls =
    settings.contentWidth === 'full'
      ? 'w-full px-3 sm:px-6 lg:px-10'
      : 'max-w-7xl mx-auto px-3 sm:px-6 lg:px-8';

  const textAlignmentCls =
    settings.textAlign === 'start'
      ? 'justify-start text-start'
      : settings.textAlign === 'end'
        ? 'justify-end text-end'
        : 'justify-center text-center';

  const socialItems = (
    [
      { key: 'instagram' as const, label: 'Instagram', href: (socialUrls?.instagram || '').trim() },
      { key: 'x' as const, label: 'X', href: (socialUrls?.x || '').trim() },
      { key: 'snapchat' as const, label: 'Snapchat', href: (socialUrls?.snapchat || '').trim() },
      { key: 'tiktok' as const, label: 'TikTok', href: (socialUrls?.tiktok || '').trim() },
    ] as const
  ).filter((s) => s.href && /^https?:\/\//i.test(s.href));

  // ============================================================================
  // OPTION 2: MINIMAL DARK CONTINUOUS MARQUEE BAR (Spec P50 · image33.png)
  // ============================================================================
  if (settings.designOption === 'option-2-minimal-marquee') {
    if (activeMessages.length === 0) {
      return (
        <div
          role="region"
          aria-label={isAr ? 'الشريط العلوي' : 'Top bar'}
          data-souq-topbar="option-2-empty"
          className={`w-full max-w-full overflow-x-clip ${deviceVisibilityClass} ${
            settings.stickyOnScroll ? 'sticky top-0 z-40' : 'relative z-30'
          }`}
        />
      );
    }
    const repeated = [...activeMessages, ...activeMessages, ...activeMessages, ...activeMessages];
    return (
      <div
        role="region"
        aria-label={isAr ? 'شريط الإعلانات العلوي' : 'Storefront Top Announcement Bar'}
        data-souq-topbar="option-2-minimal-marquee"
        className={`w-full max-w-full overflow-x-clip select-none isolate ${deviceVisibilityClass} ${
          settings.stickyOnScroll ? 'sticky top-0 z-40' : 'relative z-30'
        } ${settings.customCssClass || ''}`}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <style>{`
          @keyframes souqTopBarTickerLtr {
            0% { transform: translate3d(0, 0, 0); }
            100% { transform: translate3d(-50%, 0, 0); }
          }
          @media (prefers-reduced-motion: reduce) {
            .souq-topbar-marquee-track { animation: none !important; }
          }
        `}</style>
        <div
          style={promoBackgroundStyle()}
          className="w-full transition-colors"
        >
          {/* Desktop / tablet marquee */}
          <div className={`hidden md:flex ${containerWidthCls} min-h-[38px] py-1.5 items-center justify-between gap-2`}>
            <div className="flex-1 min-w-0 overflow-hidden relative">
              <div
                dir="ltr"
                className="souq-topbar-marquee-track flex items-center gap-8 w-max whitespace-nowrap"
                style={{
                  animation: `souqTopBarTickerLtr ${marqueeDurationSec}s linear infinite`,
                  animationPlayState: paused && settings.pauseOnHover ? 'paused' : 'running',
                  fontSize: `${settings.fontSizePx}px`,
                  fontWeight: Number(settings.fontWeight) || 600,
                  letterSpacing: settings.letterSpacing === 'wide' ? '0.03em' : 'normal',
                }}
              >
                {repeated.map((m, idx) => {
                  const msgLabel = isAr ? m.textAr : m.textEn;
                  return (
                    <span
                      key={`${m.id}-${idx}`}
                      dir={isAr ? 'rtl' : 'ltr'}
                      onClick={() => handleNavigate(m.linkUrl)}
                      className="inline-flex items-center gap-2.5 cursor-pointer hover:opacity-90"
                    >
                      {renderTopBarIcon(m.icon, 'w-3.5 h-3.5 shrink-0', settings.iconColor)}
                      <span>{formatTopBarNumerals(msgLabel, useArabicNumerals)}</span>
                      <span className="opacity-35 text-[10px]" aria-hidden="true">
                        ◆
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 ps-2 border-s border-white/15">
              {settings.showDarkModeToggle && enableModeSwitch && onToggleDark && (
                <button
                  type="button"
                  onClick={onToggleDark}
                  aria-label={isAr ? 'تبديل الوضع الداكن والفاتح' : 'Toggle dark and light mode'}
                  className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>
              )}

              {settings.showLanguageSwitcher && onToggleLocale && (
                <button
                  type="button"
                  onClick={onToggleLocale}
                  className="h-7 px-2.5 rounded-lg bg-white/12 hover:bg-white/20 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Globe className="w-3 h-3" aria-hidden="true" />
                  <span>{isAr ? 'الإنجليزية' : 'Arabic'}</span>
                </button>
              )}

              {settings.showCloseButton && (
                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label={isAr ? 'إغلاق الشريط العلوي' : 'Close top bar'}
                  className="w-7 h-7 rounded-lg inline-flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile Arabic-first marquee — touch 44px, no overlap */}
          <div className="md:hidden px-3 py-2 flex items-center justify-between gap-2 min-h-[48px] safe-pb">
            <div className="flex-1 min-w-0 overflow-hidden">
              <div
                dir="ltr"
                className="souq-topbar-marquee-track flex items-center gap-6 w-max whitespace-nowrap"
                style={{
                  animation: `souqTopBarTickerLtr ${mobileMarqueeDurationSec}s linear infinite`,
                  fontSize: `${settings.mobileFontSizePx}px`,
                  fontWeight: Number(settings.fontWeight) || 600,
                }}
              >
                {repeated.slice(0, Math.max(4, activeMessages.length * 2)).map((m, idx) => {
                  const msgLabel = isAr ? m.textAr : m.textEn;
                  return (
                    <span
                      key={`${m.id}-m-${idx}`}
                      dir={isAr ? 'rtl' : 'ltr'}
                      onClick={() => handleNavigate(m.linkUrl)}
                      className="inline-flex items-center gap-2 cursor-pointer"
                    >
                      {renderTopBarIcon(m.icon, 'w-3.5 h-3.5 shrink-0', settings.iconColor)}
                      <span>{formatTopBarNumerals(msgLabel, useArabicNumerals)}</span>
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {settings.showLanguageSwitcher && onToggleLocale && (
                <button
                  type="button"
                  onClick={onToggleLocale}
                  className="h-11 min-h-[44px] px-3 rounded-xl bg-white/15 text-[12px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isAr ? 'الإنجليزية' : 'Arabic'}</span>
                </button>
              )}
              {settings.showCloseButton && (
                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label={isAr ? 'إغلاق الشريط العلوي' : 'Close top bar'}
                  className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center hover:bg-white/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // OPTION 1 (SELECTED STRONGEST DEFAULT):
  // INTERACTIVE CONVERSION + COUNTDOWN + UTILITY TOP BAR
  // (Spec P9 Header Top Bar + P16 image8 + P51–P54 image34)
  // ============================================================================
  const desktopDisplayText =
    settings.animationType === 'typing'
      ? currentDesktopText.slice(0, typedChars)
      : currentDesktopText;
  const mobileDisplayText =
    effectiveMobileAnimation === 'typing'
      ? currentMobileText.slice(0, typedChars)
      : currentMobileText;

  const badgeText = currentMsg ? (isAr ? currentMsg.badgeAr : currentMsg.badgeEn) : '';

  const hasPromoStrip =
    activeMessages.length > 0 || showLiveCountdown || settings.showButton;
  const showBuilderEmptyHint =
    forceVisible && !settings.showUtilityBar && !hasPromoStrip;

  return (
    <div
      role="region"
      aria-label={isAr ? 'الشريط العلوي للمتجر والعروض' : 'Storefront Utility and Promotional Top Bar'}
      data-souq-topbar="option-1-conversion-utility"
      data-souq-lite-preview={litePreview ? '1' : undefined}
      data-souq-topbar-region="design"
      className={`w-full max-w-full overflow-x-clip isolate ${deviceVisibilityClass} ${
        settings.stickyOnScroll ? 'sticky top-0 z-40' : 'relative z-30'
      } ${settings.customCssClass || ''} ${
        forceVisible && onSelectRegion && focusRegion === 'design' ? 'ring-2 ring-emerald-400/80' : ''
      }`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onClick={(e) => {
        if (e.target === e.currentTarget) selectRegion('design', e);
      }}
    >
      <style>{`
        @keyframes souqTopBarFadeSlide {
          0% { opacity: 0; transform: translateY(4px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes souqTopBarSlideX {
          0% { opacity: 0; transform: translateX(12px); }
          100% { opacity: 1; transform: translateX(0); }
        }
        @keyframes souqTopBarTickerOpt1 {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .souq-topbar-anim { animation: none !important; transition: none !important; }
        }
        [data-souq-lite-preview="1"] .souq-topbar-anim,
        [data-souq-lite-preview="1"] .souq-topbar-marquee-track {
          animation: none !important;
          transform: none !important;
        }
      `}</style>

      {showBuilderEmptyHint && (
        <div
          className="w-full px-4 py-3 text-center text-[11px] font-bold border-b border-dashed"
          style={{
            background: 'color-mix(in srgb, var(--accent, #d4af37) 12%, #fff)',
            color: 'var(--muted, #64748b)',
            borderColor: 'var(--border, #e2e8f0)',
          }}
          data-souq-topbar-empty="1"
        >
          {isAr
            ? 'الشريط العلوي فارغ — فعّل شريط الخدمات أو أضف رسالة عرض من الإعدادات'
            : 'Top Bar is empty — enable Utility strip or add a promo message in settings'}
        </div>
      )}

      {/* 1. STORE UTILITY TOP STRIP (P9 Header Options + image8.jpeg) */}
      {settings.showUtilityBar && (
        <div
          role={forceVisible && onSelectRegion ? 'button' : undefined}
          tabIndex={forceVisible && onSelectRegion ? 0 : undefined}
          data-souq-topbar-region="utility"
          data-souq-utility-contrast={utilityDark ? 'dark' : 'light'}
          onClick={(e) => selectRegion('utility', e)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') selectRegion('utility', e);
          }}
          style={
            {
              backgroundColor: utilityBg,
              color: utilityText,
              borderBottom: `1px solid ${utilityBorder}`,
              // Isolate from global --souq-text / link (dark-on-dark ban)
              ['--souq-text' as string]: utilityText,
              ['--souq-link' as string]: utilityText,
              ['--souq-icon' as string]: utilityFg.icon,
              ['--souq-muted' as string]: utilityMuted,
            } as React.CSSProperties
          }
          className={`w-full text-xs transition-colors souq-utility-contrast ${builderRegionClass('utility')}`}
        >
          <style>{`
            [data-souq-utility-contrast] a,
            [data-souq-utility-contrast] button,
            [data-souq-utility-contrast] svg {
              color: inherit !important;
              stroke: currentColor;
            }
            [data-souq-utility-contrast="dark"] a,
            [data-souq-utility-contrast="dark"] button {
              color: ${utilityText} !important;
            }
          `}</style>
          {/* Desktop & Tablet Utility Strip (>=768px) — no overlap */}
          <div className={`hidden md:flex ${containerWidthCls} min-h-[34px] py-1 items-center justify-between gap-3`}>
            <div className="flex items-center gap-3 shrink-0 flex-wrap">
              {settings.showContactInfo && !effectivePhone && forceVisible && (
                <span
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[11px] font-semibold"
                  style={{ color: utilityMuted }}
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" style={{ color: utilityFg.icon }} />
                  <span>{isAr ? 'أضف رقم الهاتف' : 'Add phone'}</span>
                </span>
              )}
              {settings.showContactInfo && effectivePhone && (
                <a
                  href={`tel:${effectivePhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 hover:opacity-100 transition-opacity whitespace-nowrap shrink-0"
                  style={{ color: utilityText }}
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" style={{ color: utilityFg.icon }} />
                  <span dir="ltr" className="font-medium">
                    {formatTopBarNumerals(effectivePhone, useArabicNumerals)}
                  </span>
                </a>
              )}

              {settings.showContactInfo && effectiveEmail && (
                <a
                  href={`mailto:${effectiveEmail}`}
                  className="inline-flex items-center gap-1.5 hover:opacity-100 transition-opacity whitespace-nowrap shrink-0"
                  style={{ color: utilityText }}
                  title={effectiveEmail}
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" style={{ color: utilityFg.icon }} />
                  <span dir="ltr" className="whitespace-nowrap font-medium">
                    {effectiveEmail}
                  </span>
                </a>
              )}

              {!settings.hideSocialLinks && socialItems.length > 0 && (
                <div
                  className="hidden lg:flex items-center gap-2 ps-2 shrink-0"
                  style={{ borderInlineStart: `1px solid ${utilityBorder}` }}
                >
                  {socialItems.map((soc) => (
                    <a
                      key={soc.key}
                      href={soc.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={soc.label}
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:opacity-100 transition-all"
                      style={{ color: utilityFg.icon, backgroundColor: utilityChipBg }}
                    >
                      <SocialGlyph network={soc.key} className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink min-w-0">
              {!settings.hideImportantLinks && activeQuickLinks.length > 0 && (
                <nav
                  aria-label={isAr ? 'روابط سريعة' : 'Quick store links'}
                  className="hidden lg:flex items-center gap-2 pe-2 min-w-0"
                  style={{ borderInlineEnd: `1px solid ${utilityBorder}` }}
                >
                  {activeQuickLinks.map((lnk) => (
                    <a
                      key={lnk.id}
                      href={lnk.url}
                      className="hover:underline underline-offset-4 transition-opacity whitespace-nowrap font-semibold text-[11px] truncate max-w-[140px]"
                      style={{ color: utilityText }}
                    >
                      {isAr ? lnk.labelAr : lnk.labelEn}
                    </a>
                  ))}
                </nav>
              )}

              {settings.showCurrencyBadge && (
                <button
                  type="button"
                  onClick={() => onCycleCurrency?.()}
                  disabled={!onCycleCurrency}
                  title={currencyCode}
                  aria-label={isAr ? 'تبديل العملة' : 'Switch currency'}
                  className="px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors disabled:cursor-default"
                  style={{
                    color: utilityText,
                    border: `1px solid ${utilityBorder}`,
                    backgroundColor: utilityChipBg,
                  }}
                >
                  {currencyBadgeText}
                </button>
              )}

              {settings.showDarkModeToggle && enableModeSwitch && onToggleDark && (
                <button
                  type="button"
                  onClick={onToggleDark}
                  aria-label={isAr ? 'تبديل المظهر الداكن والفاتح' : 'Toggle dark and light mode'}
                  className="w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer"
                  style={{
                    color: utilityFg.icon,
                    border: `1px solid ${utilityBorder}`,
                    backgroundColor: utilityChipBg,
                  }}
                >
                  {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>
              )}

              {settings.showLanguageSwitcher && onToggleLocale && (
                <button
                  type="button"
                  onClick={onToggleLocale}
                  className="h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    color: utilityText,
                    border: `1px solid ${utilityBorder}`,
                    backgroundColor: utilityChipBg,
                  }}
                >
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isAr ? 'الإنجليزية' : 'Arabic'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Arabic-first utility (<768px) — 44px touch, RTL, zero overflow */}
          <div className="md:hidden px-3 py-2 space-y-2" data-souq-topbar-mobile-ar="1">
            <div className="min-h-[44px] flex items-center justify-between gap-2 overflow-hidden">
              <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                {settings.showContactInfo && effectivePhone && (
                  <a
                    href={`tel:${effectivePhone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 h-11 min-h-[44px] px-2.5 rounded-xl border border-current/10 text-[12px] font-bold opacity-95 truncate max-w-[48%]"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span dir="ltr" className="truncate">
                      {formatTopBarNumerals(effectivePhone, useArabicNumerals)}
                    </span>
                  </a>
                )}

                {!settings.hideImportantLinks && activeQuickLinks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMobileLinksOpen((o) => !o)}
                    aria-expanded={mobileLinksOpen}
                    className="h-11 min-h-[44px] px-3 rounded-xl border border-current/15 text-[12px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>{isAr ? 'روابط' : 'Links'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${mobileLinksOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {settings.showCurrencyBadge && (
                  <button
                    type="button"
                    onClick={() => onCycleCurrency?.()}
                    disabled={!onCycleCurrency}
                    title={currencyCode}
                    aria-label={isAr ? 'تبديل العملة' : 'Switch currency'}
                    className="h-11 min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-current/15 text-[11px] font-extrabold cursor-pointer hover:bg-current/10 disabled:cursor-default"
                  >
                    {currencyBadgeText}
                  </button>
                )}

                {settings.showDarkModeToggle && enableModeSwitch && onToggleDark && (
                  <button
                    type="button"
                    onClick={onToggleDark}
                    aria-label={isAr ? 'تبديل المظهر' : 'Toggle mode'}
                    className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-xl border border-current/15 inline-flex items-center justify-center cursor-pointer"
                  >
                    {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                )}

                {settings.showLanguageSwitcher && onToggleLocale && (
                  <button
                    type="button"
                    onClick={onToggleLocale}
                    className="h-11 min-h-[44px] px-3 rounded-xl border border-current/20 text-[12px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isAr ? 'الإنجليزية' : 'Arabic'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Expandable Mobile Quick Links & Social Tray */}
            {mobileLinksOpen && (
              <div
                className="pt-1.5 pb-1 border-t border-current/15 flex flex-wrap items-center justify-between gap-2 text-[11px]"
              >
                {!settings.hideImportantLinks && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {activeQuickLinks.map((lnk) => (
                      <a
                        key={lnk.id}
                        href={lnk.url}
                        onClick={(e) => {
                          if (lnk.url.startsWith('#')) {
                            e.preventDefault();
                            handleNavigate(lnk.url);
                          }
                          setMobileLinksOpen(false);
                        }}
                        className="font-medium underline-offset-2 hover:underline"
                      >
                        {isAr ? lnk.labelAr : lnk.labelEn}
                      </a>
                    ))}
                  </div>
                )}

                {!settings.hideSocialLinks && socialItems.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    {socialItems.map((soc) => (
                      <a
                        key={soc.key}
                        href={soc.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={soc.label}
                        className="w-7 h-7 rounded-full border border-current/15 inline-flex items-center justify-center"
                      >
                        <SocialGlyph network={soc.key} className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. PROMOTIONAL BAR — only when merchant has real messages / CTA / countdown */}
      {(activeMessages.length > 0 || showLiveCountdown || settings.showButton) && (
      <div
        role={forceVisible && onSelectRegion ? 'button' : undefined}
        tabIndex={forceVisible && onSelectRegion ? 0 : undefined}
        data-souq-topbar-region="messages"
        onClick={(e) => selectRegion('messages', e)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') selectRegion('messages', e);
        }}
        style={promoBackgroundStyle()}
        className={`w-full transition-colors overflow-x-clip ${builderRegionClass('messages')}`}
      >
        {/* DESKTOP & TABLET PROMO BAR (>=768px) */}
        <div
          className={`hidden md:flex ${containerWidthCls} min-h-[44px] py-1.5 items-center justify-between gap-4`}
          style={{
            fontSize: `${settings.fontSizePx}px`,
            fontWeight: Number(settings.fontWeight) || 600,
            letterSpacing: settings.letterSpacing === 'wide' ? '0.025em' : 'normal',
          }}
        >
          {/* Optional Prev/Next Message Controls when multiple messages exist */}
          {activeMessages.length > 1 && settings.animationType !== 'marquee' ? (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((p) => (p - 1 + activeMessages.length) % activeMessages.length)
                }
                aria-label={isAr ? 'الإعلان السابق' : 'Previous announcement'}
                className="w-6 h-6 rounded-full hover:bg-white/15 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {isAr ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((p) => (p + 1) % activeMessages.length)}
                aria-label={isAr ? 'الإعلان التالي' : 'Next announcement'}
                className="w-6 h-6 rounded-full hover:bg-white/15 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {isAr ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          ) : (
            <div className="hidden lg:block w-8 shrink-0" aria-hidden="true" />
          )}

          {/* Center / Primary Message Area */}
          {settings.animationType === 'marquee' ? (
            <div className="flex-1 min-w-0 overflow-hidden">
              <div
                dir="ltr"
                className="souq-topbar-anim flex items-center gap-10 w-max whitespace-nowrap"
                style={{
                  animation: `souqTopBarTickerOpt1 ${marqueeDurationSec}s linear infinite`,
                  animationPlayState: paused && settings.pauseOnHover ? 'paused' : 'running',
                }}
              >
                {[...activeMessages, ...activeMessages, ...activeMessages].map((m, idx) => (
                  <span
                    key={`${m.id}-${idx}`}
                    dir={isAr ? 'rtl' : 'ltr'}
                    onClick={() => handleNavigate(m.linkUrl)}
                    className="inline-flex items-center gap-2 cursor-pointer"
                  >
                    {renderTopBarIcon(m.icon, 'w-4 h-4 shrink-0', settings.iconColor)}
                    <span>{formatTopBarNumerals(isAr ? m.textAr : m.textEn, useArabicNumerals)}</span>
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div
              key={`${currentMsg?.id}-${activeIndex}`}
              className={`souq-topbar-anim flex-1 min-w-0 flex items-center gap-2.5 ${textAlignmentCls}`}
              style={{
                animation:
                  settings.animationType === 'slide-left' || settings.animationType === 'slide-right'
                    ? 'souqTopBarSlideX 280ms ease-out'
                    : 'souqTopBarFadeSlide 260ms ease-out',
              }}
            >
              {currentMsg &&
                renderTopBarIcon(currentMsg.icon, 'w-4 h-4 shrink-0', settings.iconColor)}

              {settings.showBadge && badgeText && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-extrabold tracking-wide shrink-0">
                  {badgeText}
                </span>
              )}

              <button
                type="button"
                onClick={() => handleNavigate(currentMsg?.linkUrl)}
                className="truncate cursor-pointer hover:underline underline-offset-4"
              >
                {formatTopBarNumerals(desktopDisplayText, useArabicNumerals)}
              </button>
            </div>
          )}

          {/* End: Countdown + CTA Pill + Close Button */}
          <div className="flex items-center gap-2.5 shrink-0">
            {renderCountdownUnits(false)}
            {renderCtaButton(false)}

            {settings.showCloseButton && (
              <button
                type="button"
                onClick={handleDismiss}
                aria-label={isAr ? 'إغلاق شريط العروض' : 'Dismiss promotional bar'}
                className="w-7 h-7 rounded-full hover:bg-white/15 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile — ONE compact row (no stacked empty gap / no overlap with Navbar) */}
        <div
          className="md:hidden px-3 py-2 flex items-center gap-2 min-h-[48px] max-h-[56px] overflow-hidden"
          data-souq-topbar-mobile-promo="1"
          style={{
            fontSize: `${Math.max(12, Math.min(14, settings.mobileFontSizePx || 13))}px`,
            fontWeight: Number(settings.fontWeight) || 600,
          }}
        >
          {String(mobileDisplayText || '').trim() ? (
            effectiveMobileAnimation === 'marquee' ? (
              <div className="flex-1 min-w-0 overflow-hidden">
                <div
                  dir="ltr"
                  className="souq-topbar-anim flex items-center gap-6 w-max whitespace-nowrap"
                  style={{
                    animation: `souqTopBarTickerOpt1 ${mobileMarqueeDurationSec}s linear infinite`,
                  }}
                >
                  {[0, 1].map((rep) => (
                    <span
                      key={rep}
                      dir={isAr ? 'rtl' : 'ltr'}
                      className="inline-flex items-center gap-1.5"
                    >
                      {currentMsg &&
                        renderTopBarIcon(currentMsg.icon, 'w-3.5 h-3.5 shrink-0', settings.iconColor)}
                      <span>{formatTopBarNumerals(mobileDisplayText, useArabicNumerals)}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate(currentMsg?.linkUrl)}
                className="flex-1 min-w-0 flex items-center gap-1.5 text-start cursor-pointer overflow-hidden"
              >
                {currentMsg &&
                  renderTopBarIcon(currentMsg.icon, 'w-3.5 h-3.5 shrink-0', settings.iconColor)}
                <span className="truncate font-bold leading-none">
                  {formatTopBarNumerals(mobileDisplayText, useArabicNumerals)}
                </span>
              </button>
            )
          ) : (
            <div className="flex-1 min-w-0" aria-hidden />
          )}

          {settings.showBadge && badgeText ? (
            <span className="hidden xs:inline-flex px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold shrink-0">
              {badgeText}
            </span>
          ) : null}
          {showLiveCountdown ? (
            <div className="shrink-0 scale-90 origin-center">{renderCountdownUnits(true)}</div>
          ) : null}
          {renderCtaButton(true)}
          {settings.showCloseButton ? (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={isAr ? 'إغلاق الشريط العلوي' : 'Close top bar'}
              className="w-10 h-10 min-h-[40px] min-w-[40px] rounded-xl hover:bg-white/15 inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </div>
      )}
    </div>
  );
};

/** Same-to-same foundation chrome (Top Bar + Navbar + Hero) — no alternate teal/slate shell. */
export { SouqFoundationShellSkeleton as SouqTopBarSkeleton } from './SouqFoundationShellSkeleton';
