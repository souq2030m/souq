/**
 * Short storefront paths for Top Bar / Customize — every system page,
 * theme page, policy page, and blog post uses a lean `/{slug}` link.
 * Merchant can still type a custom short path anytime.
 */

export type SouqShortLinkGroup = 'system' | 'page' | 'post' | 'product';

export type SouqShortLinkOption = {
  path: string;
  labelEn: string;
  labelAr: string;
  group: SouqShortLinkGroup;
};

/** Builder + storefront system pages (short paths only). */
export const SOUQ_SYSTEM_SHORT_LINKS: SouqShortLinkOption[] = [
  { path: '/', labelEn: 'Home', labelAr: 'الرئيسية', group: 'system' },
  { path: '/shop', labelEn: 'Shop', labelAr: 'المتجر', group: 'system' },
  { path: '/product', labelEn: 'Product', labelAr: 'المنتج', group: 'system' },
  { path: '/cart', labelEn: 'Cart', labelAr: 'السلة', group: 'system' },
  { path: '/checkout', labelEn: 'Checkout', labelAr: 'إتمام الشراء', group: 'system' },
  { path: '/thankyou', labelEn: 'Thank you', labelAr: 'تأكيد الطلب', group: 'system' },
  { path: '/faq', labelEn: 'FAQ', labelAr: 'الأسئلة الشائعة', group: 'system' },
  { path: '/reviews', labelEn: 'Reviews', labelAr: 'التقييمات', group: 'system' },
  { path: '/about', labelEn: 'About', labelAr: 'من نحن', group: 'system' },
  { path: '/contact', labelEn: 'Contact', labelAr: 'اتصل بنا', group: 'system' },
  { path: '/track-order', labelEn: 'Track order', labelAr: 'تتبع الطلب', group: 'system' },
  { path: '/locations', labelEn: 'Store locator', labelAr: 'فروع المتجر', group: 'system' },
  { path: '/privacy', labelEn: 'Privacy', labelAr: 'الخصوصية', group: 'system' },
  { path: '/returns', labelEn: 'Returns', labelAr: 'الإرجاع', group: 'system' },
  { path: '/blog', labelEn: 'Blog', labelAr: 'المدونة', group: 'system' },
];

/** Normalize any URL / path to a short storefront path (or keep external https). */
export function toSouqShortPath(raw: string): string {
  const t = String(raw || '').trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t) || t.startsWith('mailto:') || t.startsWith('tel:')) return t;
  try {
    if (t.includes('://')) {
      const u = new URL(t);
      return `${u.pathname || '/'}${u.search || ''}` || '/';
    }
  } catch {
    /* fall through */
  }
  const path = t.startsWith('/') ? t : `/${t.replace(/^\/+/, '')}`;
  return path.replace(/\/{2,}/g, '/') || '/';
}

export function shortLinkGroupLabel(
  group: SouqShortLinkGroup,
  isAr: boolean,
): string {
  if (group === 'system') return isAr ? 'صفحات النظام' : 'System pages';
  if (group === 'page') return isAr ? 'صفحات المتجر' : 'Store pages';
  if (group === 'post') return isAr ? 'مقالات المدونة' : 'Blog posts';
  return isAr ? 'منتجات' : 'Products';
}

export function pathFromSlug(slug: string, kind: 'page' | 'post' | 'product' = 'page'): string {
  const clean = String(slug || '')
    .trim()
    .replace(/^\/+/, '')
    .toLowerCase();
  if (!clean) return '/';
  if (kind === 'post') return toSouqShortPath(`/blog/${clean}`);
  if (kind === 'product') return toSouqShortPath(`/product/${clean}`);
  // Known system aliases
  const alias: Record<string, string> = {
    home: '/',
    shop: '/shop',
    catalog: '/shop',
    'privacy-policy': '/privacy',
    'return-policy': '/returns',
    returns: '/returns',
    'order-tracking': '/track-order',
    'track-order': '/track-order',
    'store-locator': '/locations',
    locations: '/locations',
    'about-us': '/about',
    'contact-us': '/contact',
    'shipping-policy': '/shipping',
    'terms-and-conditions': '/terms',
  };
  if (alias[clean]) return alias[clean];
  return toSouqShortPath(`/${clean}`);
}
