import type {
  BrandsClientsBrandItem,
  BrandsClientsClientItem,
  BrandsClientsConfig,
  BrandsClientsShape,
  Locale,
  ThemeConfig,
} from '../types/theme';
import { localeText } from './formatters';

export function shapeClass(shape: BrandsClientsShape | string | undefined): string {
  switch (shape) {
    case 'rounded':
      return 'rounded-2xl';
    case 'soft':
      return 'rounded-xl';
    case 'square':
      return 'rounded-md';
    case 'circle':
    default:
      return 'rounded-full';
  }
}

function usableImg(url: unknown): boolean {
  const u = String(url || '').trim();
  if (!u || u.length < 4) return false;
  if (/souq-placeholder/i.test(u)) return false;
  return /^(https?:\/\/|\/|data:image\/)/i.test(u);
}

/** Resolve brands: theme items first; else active store brands from admin (same browser). */
export function resolveBrandItems(
  config: ThemeConfig,
  storeBrands?: Array<{
    id?: string;
    name?: string;
    nameEn?: string;
    nameAr?: string;
    logo?: string;
    status?: string;
    showInChannels?: boolean;
  }>,
): BrandsClientsBrandItem[] {
  const cfg = config.brandsClients;
  const fromTheme = (cfg?.brands || []).filter((b) => b && b.enabled !== false);
  if (fromTheme.length > 0) return fromTheme;

  const fromAdmin = (storeBrands || [])
    .filter((b) => b && b.status !== 'inactive' && b.showInChannels !== false)
    .map((b, i) => {
      const en = String(b.nameEn || b.name || '').trim();
      const ar = String(b.nameAr || b.name || en).trim();
      return {
        id: String(b.id || `brand_${i}`),
        title: { en: en || ar, ar: ar || en },
        subtitle: { en: '', ar: '' },
        image: String(b.logo || '').trim(),
        enabled: true,
      } satisfies BrandsClientsBrandItem;
    })
    .filter((b) => b.title.en || b.title.ar);

  if (fromAdmin.length > 0) return fromAdmin;

  // Catalog brand names (no invent logos — monogram tile if no image)
  const seen = new Set<string>();
  const fromCatalog: BrandsClientsBrandItem[] = [];
  for (const p of config.catalog || []) {
    const name = String(p.brand || '').trim();
    if (!name || name.toLowerCase() === 'all') continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    fromCatalog.push({
      id: `catbrand_${key.replace(/\s+/g, '_')}`,
      title: { en: name, ar: name },
      subtitle: { en: '', ar: '' },
      image: '',
      enabled: true,
    });
  }
  return fromCatalog;
}

/** Clients: theme brandsClients.clients, else enabled customerReviews with real images. */
export function resolveClientItems(config: ThemeConfig): BrandsClientsClientItem[] {
  const fromTheme = (config.brandsClients?.clients || []).filter((c) => c && c.enabled !== false);
  if (fromTheme.length > 0) return fromTheme;

  return (config.customerReviews?.items || [])
    .filter(
      (r) =>
        r &&
        r.enabled !== false &&
        usableImg(r.image) &&
        (localeText(r.author, 'en') || localeText(r.author, 'ar')),
    )
    .map((r) => ({
      id: r.id,
      name: r.author,
      city: r.city,
      quote: r.quote,
      image: r.image,
      productTitle: r.productTitle,
      enabled: true,
    }));
}

export function applyMax<T>(list: T[], max: number): T[] {
  const n = Math.min(24, Math.max(1, Number(max) || 8));
  return list.slice(0, n);
}

export function brandLabel(item: BrandsClientsBrandItem, locale: Locale): string {
  return localeText(item.title, locale, item.id);
}

export function brandSlugOf(item: BrandsClientsBrandItem): string {
  const fromTitle = String(item.title?.en || item.title?.ar || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/gi, '-')
    .replace(/^-+|-+$/g, '');
  if (fromTitle) return fromTitle;
  return String(item.id || '')
    .trim()
    .toLowerCase();
}

function normBrand(s: string): string {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

/** "HiBrew" ↔ "HiBrew KSA" · token-level match (min 3 chars). */
export function brandsLooseMatch(productBrand: string, ...needles: string[]): boolean {
  const pb = normBrand(productBrand);
  if (!pb) return false;
  for (const raw of needles) {
    const n = normBrand(raw);
    if (!n || n === 'all') continue;
    if (pb === n || pb.includes(n) || n.includes(pb)) return true;
    const pTokens = pb.split(' ').filter((t) => t.length >= 3);
    const nTokens = n.split(' ').filter((t) => t.length >= 3);
    if (nTokens.some((t) => pTokens.some((p) => p === t || p.includes(t) || t.includes(p)))) {
      return true;
    }
  }
  return false;
}

export function findBrandItem(
  items: BrandsClientsBrandItem[] | undefined | null,
  slugOrId: string,
): BrandsClientsBrandItem | undefined {
  const key = normBrand(slugOrId).replace(/\s+/g, '-');
  const keySpaced = normBrand(slugOrId);
  if (!key || key === 'all') return undefined;
  return (items || []).find((b) => {
    const id = normBrand(String(b.id || ''));
    const en = normBrand(String(b.title?.en || ''));
    const ar = normBrand(String(b.title?.ar || ''));
    const slug = brandSlugOf(b);
    return (
      id === keySpaced ||
      id === key ||
      en === keySpaced ||
      ar === keySpaced ||
      slug === key ||
      en.replace(/\s+/g, '-') === key ||
      brandsLooseMatch(en, keySpaced) ||
      brandsLooseMatch(ar, keySpaced)
    );
  });
}

/** Products for brand page — fuzzy match product.brand to brand titles / slug. */
export function productsForBrandPage(
  catalog: ThemeConfig['catalog'] | undefined | null,
  brand: BrandsClientsBrandItem | undefined,
  slugOrId: string,
): ThemeConfig['catalog'] {
  const list = Array.isArray(catalog) ? catalog : [];
  if (String(slugOrId).toLowerCase() === 'all') return list;

  const needles = [
    brand ? brandLabel(brand, 'en') : '',
    brand ? localeText(brand.title, 'ar') : '',
    brand?.id || '',
    slugOrId || '',
    brand ? brandSlugOf(brand).replace(/-/g, ' ') : '',
  ].filter(Boolean);

  if (needles.length === 0) return [];

  return list.filter((p) => brandsLooseMatch(String(p.brand || ''), ...needles));
}

export function defaultBrandsClientsPatch(
  partial?: Partial<BrandsClientsConfig>,
): BrandsClientsConfig {
  return {
    enabled: true,
    brandsTemplate: 'brands_marquee',
    clientsTemplate: 'clients_cards',
    brandShape: 'circle',
    clientShape: 'rounded',
    maxBrands: 8,
    maxClients: 4,
    mobileCarousel: true,
    brandsKicker: { en: 'Trusted Partners', ar: 'شركاؤنا المعتمدون' },
    brandsTitle: { en: 'Brands & Partners', ar: 'العلامات التجارية والشركاء' },
    clientsKicker: { en: 'Our Clients', ar: 'عملاؤنا' },
    clientsTitle: { en: 'Trusted by Our Customers', ar: 'آراء موثّقة من عملائنا' },
    showPaymentBadges: true,
    brands: [],
    clients: [],
    ...partial,
  };
}
