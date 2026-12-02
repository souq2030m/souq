import { CurrencyCode, Locale, LocalizedText } from '../types/theme';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Safe bilingual pick — never crash on missing `{ en, ar }` (live catalog hydrate).
 */
export function localeText(
  value: Partial<LocalizedText> | string | null | undefined,
  locale: Locale,
  fallback = '',
): string {
  if (value == null) return fallback;
  if (typeof value === 'string') return value || fallback;
  const primary = value[locale];
  if (typeof primary === 'string' && primary.trim()) return primary;
  const secondary = value[locale === 'ar' ? 'en' : 'ar'];
  if (typeof secondary === 'string' && secondary.trim()) return secondary;
  return fallback;
}

/**
 * Converts Western digits 0-9 into Eastern Arabic-Indic numerals when enabled (PDF §1.1)
 */
export function formatNumerals(value: string | number | null | undefined, useArabicNumerals: boolean): string {
  if (value == null || (typeof value === 'number' && !Number.isFinite(value))) return '';
  const str = String(value);
  if (!useArabicNumerals) return str;
  return str.replace(/\d/g, (digit) => ARABIC_DIGITS[Number(digit)] ?? digit);
}

const CURRENCY_RATES: Record<CurrencyCode, number> = {
  SAR: 1,
  AED: 0.98,
  USD: 0.266,
};

export function formatCurrency(
  amountSar: number | null | undefined,
  currency: CurrencyCode,
  locale: Locale,
  useArabicNumerals: boolean
): string {
  const n = Number(amountSar);
  if (!Number.isFinite(n)) return '';
  const converted = Math.round(n * CURRENCY_RATES[currency]);
  const formattedNumber = converted.toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US');
  const localizedNumber = formatNumerals(formattedNumber, useArabicNumerals);

  if (currency === 'SAR') {
    return locale === 'ar' ? `${localizedNumber} ر.س` : `${localizedNumber} SAR`;
  }
  if (currency === 'AED') {
    return locale === 'ar' ? `${localizedNumber} د.إ` : `${localizedNumber} AED`;
  }
  return `$${localizedNumber}`;
}

export function getCountdownParts(targetIso: string): {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
} {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}
