import React, { useEffect, useState } from 'react';
import { X, Globe } from 'lucide-react';
import { CurrencyCode, Locale, ThemeConfig } from '../../types/theme';
import { formatNumerals, getCountdownParts } from '../../utils/formatters';

interface TopBarProps {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  onToggleLocale: () => void;
  onChangeCurrency: (c: CurrencyCode) => void;
  onTrackEvent: (type: string, label: string) => void;
  dismissed: boolean;
  onDismiss: () => void;
}

const TopBarInner: React.FC<TopBarProps> = ({
  config,
  locale,
  currency,
  isMobilePreview,
  onToggleLocale,
  onChangeCurrency,
  onTrackEvent,
  dismissed,
  onDismiss,
}) => {
  const { topBar, general } = config;
  const [countdown, setCountdown] = useState(() => getCountdownParts(topBar.countdownEndsAt));
  const [activeMsgIndex, setActiveMsgIndex] = useState(0);

  const shouldTickCountdown =
    topBar.enabled &&
    !dismissed &&
    topBar.selectedTemplate === 'topbar_marquee_countdown' &&
    topBar.countdownEnabled;

  useEffect(() => {
    if (!shouldTickCountdown) return;
    const interval = window.setInterval(() => {
      setCountdown(getCountdownParts(topBar.countdownEndsAt));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [shouldTickCountdown, topBar.countdownEndsAt]);

  useEffect(() => {
    if (
      !topBar.enabled ||
      dismissed ||
      topBar.selectedTemplate !== 'topbar_minimal' ||
      topBar.messages.length <= 1
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      setActiveMsgIndex((prev) => (prev + 1) % topBar.messages.length);
    }, 5500);
    return () => window.clearInterval(interval);
  }, [topBar.enabled, dismissed, topBar.selectedTemplate, topBar.messages.length]);

  if (!topBar.enabled || dismissed) return null;
  if (topBar.hideOnMobile && isMobilePreview) return null;

  const isDarkBar = topBar.darkMode;
  const barClasses = isDarkBar
    ? 'bg-[#110E10] text-[#F6F1EB] border-b border-white/10'
    : 'bg-[var(--theme-primary)] text-white border-b border-white/10';

  const currentMsg = topBar.messages[activeMsgIndex] ?? topBar.messages[0];
  const isRtl = locale === 'ar';

  const formattedCountdown = `${formatNumerals(countdown.days, general.useArabicNumerals)}d : ${formatNumerals(countdown.hours, general.useArabicNumerals)}h : ${formatNumerals(countdown.minutes, general.useArabicNumerals)}m : ${formatNumerals(countdown.seconds, general.useArabicNumerals)}s`;
  const formattedCountdownAr = `${formatNumerals(countdown.days, general.useArabicNumerals)}ي : ${formatNumerals(countdown.hours, general.useArabicNumerals)}س : ${formatNumerals(countdown.minutes, general.useArabicNumerals)}د : ${formatNumerals(countdown.seconds, general.useArabicNumerals)}ث`;

  const renderLocaleToggle = () => (
    <button
      type="button"
      dir="ltr"
      role="switch"
      aria-checked={locale === 'ar'}
      onClick={onToggleLocale}
      aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
      className="group relative inline-flex h-[26px] items-center rounded-full border border-white/22 bg-white/10 p-[2px] backdrop-blur-md shadow-[inset_0_1px_2px_rgba(0,0,0,0.28)] transition-all duration-300 hover:border-[#DDB677]/60 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#DDB677] shrink-0 cursor-pointer"
    >
      {/* Sliding Luminous Gold Pill */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-[2px] left-[2px] h-[20px] w-[42px] rounded-full bg-gradient-to-r from-[#F5DFB0] via-[#E5C384] to-[#D4A459] shadow-[0_2px_8px_rgba(221,182,119,0.45)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          locale === 'ar' ? 'translate-x-[42px]' : 'translate-x-0'
        }`}
      />
      <span
        className={`relative z-10 inline-flex h-[20px] w-[42px] items-center justify-center gap-1 rounded-full text-[10.5px] font-bold tracking-wider transition-colors duration-200 ${
          locale === 'en' ? 'text-[#1A120D]' : 'text-white/75 group-hover:text-white'
        }`}
      >
        <Globe className="h-2.5 w-2.5 shrink-0 opacity-85" aria-hidden="true" />
        <span>EN</span>
      </span>
      <span
        className={`relative z-10 inline-flex h-[20px] w-[42px] items-center justify-center rounded-full text-[10.5px] font-bold transition-colors duration-200 ${
          locale === 'ar' ? 'text-[#1A120D]' : 'text-white/75 group-hover:text-white'
        }`}
      >
        عربي
      </span>
    </button>
  );

  return (
    <div
      role="region"
      aria-label={locale === 'ar' ? 'شريط الإعلانات' : 'Store announcements'}
      className={`${barClasses} ${topBar.stickyOnScroll ? 'sticky top-0 z-40' : 'relative z-30'} ${
        topBar.hideOnMobile ? 'hidden md:block' : 'block'
      } h-9 text-[11.5px] transition-colors duration-200`}
    >
      {topBar.selectedTemplate === 'topbar_minimal' ? (
        /* Design 01: Luxury Minimal Editorial Top Bar */
        <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="hidden items-center gap-3 md:flex shrink-0">
            {renderLocaleToggle()}
            <span aria-hidden="true" className="opacity-30">
              ·
            </span>
            <select
              aria-label={locale === 'ar' ? 'اختر العملة' : 'Select currency'}
              value={currency}
              onChange={(e) => {
                onChangeCurrency(e.target.value as CurrencyCode);
                onTrackEvent('currency_change', `Currency changed to ${e.target.value}`);
              }}
              className="bg-transparent text-[11.5px] font-medium opacity-90 focus:outline-none cursor-pointer"
            >
              <option value="SAR" className="text-neutral-900">
                SAR
              </option>
            </select>
          </div>

          <a
            href={currentMsg?.link ?? '#hero'}
            onClick={() => onTrackEvent('topbar_click', currentMsg?.text[locale] ?? 'Announcement')}
            className="truncate text-center font-medium tracking-[0.04em] opacity-95 hover:opacity-100 hover:underline underline-offset-4"
          >
            {formatNumerals(currentMsg?.text[locale] ?? '', general.useArabicNumerals)}
          </a>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden lg:inline font-theme-mono text-[11px] opacity-80 whitespace-nowrap tabular-nums">
              {formatNumerals(config.identity.phone, general.useArabicNumerals)}
            </span>
            {topBar.showCloseButton && (
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onTrackEvent('topbar_dismiss', 'Dismissed announcement bar');
                }}
                aria-label={locale === 'ar' ? 'إغلاق الشريط' : 'Dismiss announcement'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full opacity-75 transition-opacity hover:opacity-100 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Design 02: Animated Marquee + Live Countdown Bar */
        <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {topBar.countdownEnabled && (
            <div className="hidden sm:flex items-center gap-2 shrink-0 whitespace-nowrap border-e border-current/15 pe-3">
              <span className="opacity-75 hidden md:inline">
                {locale === 'ar' ? 'ينتهي العرض:' : 'Season Offer:'}
              </span>
              <span className="font-theme-mono text-[11px] font-semibold tracking-tight tabular-nums">
                {locale === 'ar' ? formattedCountdownAr : formattedCountdown}
              </span>
            </div>
          )}

          <div
            className={`relative flex-1 overflow-hidden ${topBar.pauseOnHover ? 'pause-on-hover' : ''}`}
          >
            <div
              className={`flex w-max items-center gap-10 ${
                general.enableAnimations
                  ? isRtl
                    ? 'animate-marquee-rtl'
                    : 'animate-marquee-ltr'
                  : ''
              }`}
              style={
                {
                  '--marquee-duration': `${topBar.marqueeSpeedSeconds}s`,
                } as React.CSSProperties
              }
            >
              {[...topBar.messages, ...topBar.messages].map((msg, idx) => (
                <a
                  key={`${msg.id}_${idx}`}
                  href={msg.link}
                  onClick={() => onTrackEvent('topbar_click', msg.text[locale])}
                  className="inline-flex items-center gap-10 whitespace-nowrap font-medium tracking-wide opacity-90 hover:opacity-100"
                >
                  <span>{formatNumerals(msg.text[locale], general.useArabicNumerals)}</span>
                  <span aria-hidden="true" className="opacity-35">
                    ·
                  </span>
                </a>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 border-s border-current/15 ps-3">
            {renderLocaleToggle()}
            {topBar.showCloseButton && (
              <button
                type="button"
                onClick={() => {
                  onDismiss();
                  onTrackEvent('topbar_dismiss', 'Dismissed marquee announcement');
                }}
                aria-label={locale === 'ar' ? 'إغلاق الشريط' : 'Dismiss announcement'}
                className="inline-flex h-7 w-7 items-center justify-center rounded opacity-70 transition-opacity hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const TopBar = React.memo(TopBarInner);
