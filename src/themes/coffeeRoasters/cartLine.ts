import type { CartItem } from './types';
import { buildCartLineSelectedOptions } from '../../utils/storefrontPurchase';

/** Locale title for cart / checkout / drawer — AR prefers nameAr. */
export function cartProductTitle(
  item: Pick<CartItem, 'productName' | 'productNameAr'>,
  isAr: boolean,
  catalog?: { name?: string; nameAr?: string } | null,
): string {
  if (isAr) {
    return String(item.productNameAr || catalog?.nameAr || item.productName || catalog?.name || '').trim();
  }
  return String(catalog?.name || item.productName || item.productNameAr || catalog?.nameAr || '').trim();
}

function localeChoiceValue(value: string, isAr: boolean): string {
  if (!isAr) return value;
  return value
    .replace(/\bMakkah\b/gi, 'مكة المكرمة')
    .replace(/\bMecca\b/gi, 'مكة المكرمة')
    .replace(/\bJeddah\b/gi, 'جدة')
    .replace(/\bRiyadh\b/gi, 'الرياض');
}

/** Unique custom-field / option rows (no duplicate purchaseNotes / warranty). */
export function cartChoiceEntries(item: CartItem, isAr: boolean): Array<{ label: string; value: string }> {
  const selected = buildCartLineSelectedOptions(item, isAr);
  const entries = Object.entries(selected)
    .map(([label, value]) => ({
      label: String(label || '').trim(),
      value: localeChoiceValue(String(value || '').trim(), isAr),
    }))
    .filter((e) => e.label && e.value);
  if (entries.length) return entries;
  if (item.optionSummary) {
    return [{ label: isAr ? 'الخيارات' : 'Options', value: String(item.optionSummary).trim() }];
  }
  const color = isAr && item.selectedColor?.nameAr ? item.selectedColor.nameAr : item.selectedColor?.name || '';
  const storage = item.selectedStorage?.capacity || '';
  const fallback: Array<{ label: string; value: string }> = [];
  if (color) fallback.push({ label: isAr ? 'اللون' : 'Color', value: color });
  if (storage) fallback.push({ label: isAr ? 'الإصدار' : 'Edition', value: storage });
  return fallback;
}

/** Short line under cart/checkout product name — every customer choice (deduped). */
export function cartChoiceLine(item: CartItem, isAr: boolean): string {
  return cartChoiceEntries(item, isAr)
    .map((e) => `${e.label}: ${e.value}`)
    .join(' · ');
}
