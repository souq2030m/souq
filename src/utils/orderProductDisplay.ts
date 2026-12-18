import type { Product } from '../types';
import { getLocalizedItemName } from './storeLocalization';
import { sanitizeProductImageUrl } from './imageFallback';
import { absolutizeMediaUrl } from './mediaUrl';

type OrderLineLike = {
  id?: string;
  productId?: string;
  sku?: string;
  name?: string;
  nameAr?: string;
  nameEn?: string;
  image?: string;
} | null | undefined;

const ARABIC_RE = /[\u0600-\u06FF]/;

function norm(value?: string | null): string {
  return String(value || '').trim().toLowerCase();
}

function productImage(product?: Product | null): string {
  if (!product) return '';
  const raw =
    product.image ||
    product.galleryUrls?.[0] ||
    (product as Product & { image_url?: string; main_image_url?: string }).image_url ||
    (product as Product & { main_image_url?: string }).main_image_url ||
    '';
  return sanitizeProductImageUrl(raw);
}

/** Match an order line (or lean list summary) to this store's catalog row. */
export function findCatalogProduct(
  products: Product[] | undefined,
  item?: OrderLineLike,
  summary?: string | null,
): Product | null {
  const list = Array.isArray(products) ? products : [];
  if (!list.length) return null;

  const id = norm(item?.productId || item?.id);
  const sku = norm(item?.sku);
  const names = [item?.name, item?.nameAr, item?.nameEn, summary]
    .map((v) => norm(v))
    .filter(Boolean);

  for (const product of list) {
    if (id && (norm(product.id) === id || norm(product.sku) === id)) return product;
    if (sku && norm(product.sku) === sku) return product;
  }

  for (const product of list) {
    const keys = [product.name, product.nameAr, product.nameEn, product.sku].map((v) => norm(v)).filter(Boolean);
    if (names.some((name) => keys.some((key) => name === key || name.includes(key) || key.includes(name)))) {
      return product;
    }
  }
  return null;
}

export function resolveOrderProductImage(
  products: Product[] | undefined,
  item?: OrderLineLike,
  summary?: string | null,
  storeId?: string,
): string {
  const fromLine = sanitizeProductImageUrl(item?.image);
  const catalog = findCatalogProduct(products, item, summary);
  const fromCatalog = productImage(catalog);
  const chosen = fromLine || fromCatalog;
  if (!chosen) return '';
  return absolutizeMediaUrl(chosen, storeId) || chosen;
}

export function resolveOrderProductName(
  products: Product[] | undefined,
  item: OrderLineLike,
  locale: string,
  summary?: string | null,
): string {
  const catalog = findCatalogProduct(products, item, summary);
  const nameEn = item?.nameEn || catalog?.nameEn || (catalog?.name && !ARABIC_RE.test(catalog.name) ? catalog.name : undefined);
  const nameAr = item?.nameAr || catalog?.nameAr;
  return (
    getLocalizedItemName(
      {
        name: item?.name || summary || catalog?.name || '',
        nameAr,
        nameEn,
        sku: item?.sku || catalog?.sku,
      },
      locale,
    ) ||
    item?.name ||
    summary ||
    ''
  );
}

function optionLabel(raw: string | { label?: string; labelAr?: string }, locale: string): string {
  if (typeof raw === 'string') return raw;
  if (locale === 'ar') return raw.labelAr || raw.label || '';
  if (raw.label && !ARABIC_RE.test(raw.label)) return raw.label;
  return raw.label || raw.labelAr || '';
}

export function resolveOrderProductMeta(
  products: Product[] | undefined,
  item: OrderLineLike & { brand?: string | null; category?: string | null },
  locale: string,
): string {
  const catalog = findCatalogProduct(products, item);
  const brandRaw = String(item?.brand || catalog?.brand || '').trim();
  const brand =
    locale === 'ar' && /hi\s*brew/i.test(brandRaw)
      ? 'هاي برو'
      : brandRaw;
  const category =
    locale === 'ar'
      ? String(catalog?.categoryAr || item?.category || catalog?.category || '').trim()
      : String(catalog?.categoryEn || catalog?.category || item?.category || '').trim();
  return [brand, category].filter(Boolean).join(' · ');
}

const PLACE_PAIRS: Array<[string, string]> = [
  ['طريق الملك عبدالعزيز', 'King Abdulaziz Road'],
  ['طريق الملك عبد العزيز', 'King Abdulaziz Road'],
  ['المملكة العربية السعودية', 'Saudi Arabia'],
  ['توصيل محلي داخل مكة', 'Local delivery inside Makkah'],
  ['مكة المكرمة', 'Makkah'],
  ['العزيزية', 'Al Aziziyah'],
  ['السعودية', 'Saudi Arabia'],
  ['فيلا', 'Villa'],
  ['طريق', 'Road'],
  ['مكة', 'Makkah'],
];

const NOTE_LABELS: Array<[string, string]> = [
  ['المسافة بالكيلومتر', 'Distance km'],
  ['المدينة', 'City'],
  ['الشارع', 'Street'],
  ['الشحن', 'Shipping'],
  ['قسيمة', 'Coupon'],
  ['الموقع', 'Location'],
  ['الحي', 'District'],
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Keep the saved address, but show known place words in the active locale. */
export function localizeOrderPlaceText(raw: string | null | undefined, locale: string): string {
  let out = String(raw || '').trim();
  if (!out) return '';
  const pairs = [...PLACE_PAIRS].sort((a, b) =>
    locale === 'ar' ? b[1].length - a[1].length : b[0].length - a[0].length,
  );
  for (const [ar, en] of pairs) {
    if (locale === 'ar') out = out.replace(new RegExp(escapeRegExp(en), 'gi'), ar);
    else out = out.split(ar).join(en);
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

/** Localize saved order-note labels and place words without inventing new note text. */
export function localizeOrderNotesText(raw: string | null | undefined, locale: string): string {
  let out = localizeOrderPlaceText(raw, locale);
  if (!out) return '';
  if (locale === 'ar') {
    out = out.replace(/\bDistanceKm\b/gi, 'المسافة بالكيلومتر');
    out = out.replace(/\bGeo\b/gi, 'الموقع');
    out = out.replace(/\bLED\b/g, 'إضاءة');
  } else {
    const labels = [...NOTE_LABELS].sort((a, b) => b[0].length - a[0].length);
    for (const [ar, en] of labels) out = out.split(ar).join(en);
    out = out.replace(/\bDistanceKm\b/gi, 'Distance km');
  }
  return out;
}

/** Show saved option snapshot in the active locale when the catalog has both labels. */
export function localizeOrderOptionPair(
  product: Product | null | undefined,
  key: string,
  value: unknown,
  locale: string,
): { key: string; value: string } {
  const rawValue = Array.isArray(value) ? value.map(String).join(', ') : String(value ?? '');
  const fields = product?.customFields || [];
  const keyTrim = String(key).trim();
  const matches = fields.filter((f) => {
    const names = [f.name, f.nameAr, f.id].map((v) => String(v || '').trim()).filter(Boolean);
    return names.includes(keyTrim);
  });
  const field = matches.find((f) => Array.isArray(f.options) && f.options.length > 0) || matches[0];

  let nextKey = key;
  if (field) {
    if (locale === 'ar') nextKey = field.nameAr || field.name || key;
    else nextKey = field.name && !ARABIC_RE.test(field.name) ? field.name : field.name || key;
  }
  if (locale === 'ar') nextKey = nextKey.replace(/\bHEX\b/g, 'رمز اللون');
  else nextKey = nextKey.replace(/رمز اللون/g, 'HEX');

  let nextValue = rawValue;
  const options = field?.options || [];
  const parts = Array.isArray(value)
    ? value.map(String)
    : rawValue.includes(',')
      ? rawValue.split(',').map((part) => part.trim()).filter(Boolean)
      : [rawValue.trim()];
  const mapped = parts.map((part) => {
    for (const opt of options) {
      const labels =
        typeof opt === 'string'
          ? [opt]
          : [opt.label, opt.labelAr].map((v) => String(v || '').trim()).filter(Boolean);
      if (labels.includes(part)) return optionLabel(opt, locale) || part;
    }
    return part;
  });
  if (mapped.length) nextValue = mapped.join(locale === 'ar' ? '، ' : ', ');
  nextValue = localizeOrderPlaceText(nextValue, locale) || nextValue;
  if (locale === 'ar') nextValue = nextValue.replace(/\bLED\b/g, 'إضاءة');
  else nextValue = nextValue.replace(/إضاءة/g, 'LED');
  const stamp = nextValue.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2})?$/);
  if (stamp) nextValue = locale === 'ar' ? `${stamp[1]} · ${stamp[2]}` : `${stamp[1]} ${stamp[2]}`;

  return { key: nextKey, value: nextValue };
}
