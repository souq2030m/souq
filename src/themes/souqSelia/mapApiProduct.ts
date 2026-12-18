import type { ProductItem } from './types/theme';
import type {
  ProductConditionalRuleDefinition,
  ProductCustomField,
  ProductOptionDefinition,
  ProductVariation,
} from '../../types';

const MEDIA_ORIGIN_CENTRAL = 'https://mieraf-ksa.com';
/** Flowers bouquet / hadaya media lives on giftshop Hostinger (not central). */
const MEDIA_ORIGIN_FLOWERS = 'https://giftshop-sa.com';

function isFlowersHostedPath(pathOrUrl: string): boolean {
  return /\/images\/(flowers_|hadaya_)/i.test(pathOrUrl) || /flowers_fl-bq/i.test(pathOrUrl);
}

/** Absolute media URL so tenant subdomains never break relative /images paths. */
function absolutizeMediaUrl(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('data:') || s.startsWith('blob:')) return s;
  if (s.startsWith('//')) return `https:${s}`;
  // Already absolute — rewrite wrong central host for Flowers-only assets
  if (/^https?:\/\//i.test(s)) {
    if (isFlowersHostedPath(s) && /mieraf-ksa\.com/i.test(s)) {
      return s.replace(/https?:\/\/(?:www\.)?mieraf-ksa\.com/i, MEDIA_ORIGIN_FLOWERS);
    }
    return s;
  }
  const path = s.startsWith('/') ? s : `/${s.replace(/^\/+/, '')}`;
  if (isFlowersHostedPath(path)) return `${MEDIA_ORIGIN_FLOWERS}${path}`;
  if (
    typeof window !== 'undefined' &&
    path.startsWith('/images/') &&
    !/\/images\/uploads\//i.test(path)
  ) {
    const h = window.location.hostname.toLowerCase();
    if (h === 'localhost' || h.startsWith('127.') || h.endsWith('.local')) {
      return path;
    }
  }
  return `${MEDIA_ORIGIN_CENTRAL}${path}`;
}

/** Map Souq storefront/catalog row → Selia ProductItem (no invent ratings). */
export function mapSouqCatalogRowToSeliaProduct(row: Record<string, unknown>): ProductItem {
  const id = String(row.id || row.sku || '');
  const nameEn = String(row.nameEn || row.name_en || row.name || '');
  const nameAr = String(row.nameAr || row.name_ar || row.name || nameEn);
  const price = Number(row.price ?? row.storefront_price ?? 0) || 0;
  const compare = Number(row.originalPrice ?? row.original_price ?? row.storefront_original_price ?? 0) || 0;
  const image = absolutizeMediaUrl(
    String(
      row.image || row.imageUrl || row.image_url || (Array.isArray(row.images) ? row.images[0] : '') || '',
    ),
  );
  const rawGallery: unknown[] = [
    ...(Array.isArray(row.galleryUrls) ? row.galleryUrls : []),
    ...(Array.isArray(row.gallery_urls) ? row.gallery_urls : []),
    ...(Array.isArray(row.images) ? row.images : []),
    ...(Array.isArray(row.additionalImages) ? row.additionalImages : []),
    ...(Array.isArray(row.additional_images) ? row.additional_images : []),
  ];
  const galleryImages = Array.from(
    new Set(
      [image, ...rawGallery.map((u) => absolutizeMediaUrl(String(u || '')))]
        .map((u) => u.trim())
        .filter((u) => Boolean(u) && !/souq-placeholder/i.test(u)),
    ),
  );
  const hover = galleryImages[1] || image;
  const stock = Number(row.stock ?? row.quantity ?? row.stock_qty ?? 0);
  const inStock = row.inStock !== false && row.in_stock !== false && (stock > 0 || row.stock == null);
  const catEn = String(row.categoryName || row.category_name || row.category || '').trim();
  const catAr = String(
    row.categoryNameAr || row.category_name_ar || row.categoryAr || row.category_ar || catEn,
  ).trim();
  const cat = String(row.categorySlug || row.category_slug || catEn || 'all');
  const brand = String(row.brand || row.brand_name || '').trim();
  const createdAt = String(row.createdAt || row.created_at || row.updatedAt || row.updated_at || '');
  const discountEnd = String(row.discountEndsAt || row.discount_end_at || '');

  const customFieldsRaw = row.customFields ?? row.custom_fields;
  const productOptionsRaw = row.productOptions ?? row.product_options;
  const conditionalRulesRaw = row.conditionalRules ?? row.conditional_rules;
  const variationsRaw = row.variations;

  return {
    id,
    storeId: String(row.storeId || row.store_id || ''),
    sku: String(row.sku || id),
    categorySlug: cat,
    categoryLabel: { en: catEn, ar: catAr },
    categoryId: String(row.categoryId || row.category_id || ''),
    parentCategorySlug: String(row.parentCategorySlug || row.parent_category_slug || ''),
    brand: brand || undefined,
    isFeatured: Boolean(row.isFeatured || row.is_featured || row.featured || row.isBestSeller || row.is_best_seller),
    createdAt: createdAt || undefined,
    title: { en: nameEn, ar: nameAr },
    subtitle: {
      en: String(row.subtitleEn || row.subtitle_en || row.short_description || ''),
      ar: String(row.subtitleAr || row.subtitle_ar || row.short_description_ar || ''),
    },
    description: {
      en: String(row.descriptionEn || row.description_en || row.description || ''),
      ar: String(row.descriptionAr || row.description_ar || row.description || ''),
    },
    priceSar: price,
    compareAtSar: compare > price ? compare : undefined,
    // Real API only — never invent stars/reviews
    rating: Math.max(0, Math.min(5, Number(row.rating ?? row.avg_rating ?? row.average_rating ?? 0) || 0)),
    reviewCount: Math.max(
      0,
      Number(row.reviewCount ?? row.reviews_count ?? row.reviewsCount ?? row.reviews ?? 0) || 0,
    ),
    inStock: Boolean(inStock),
    stockLeft: Math.max(0, stock),
    colors: [],
    sizes: Array.isArray(row.sizes) ? (row.sizes as string[]).map(String) : [],
    primaryImage: image || absolutizeMediaUrl('/images/souq-placeholder-product.svg'),
    hoverImage: hover || image || absolutizeMediaUrl('/images/souq-placeholder-product.svg'),
    galleryImages:
      galleryImages.length > 0
        ? galleryImages
        : image
          ? [image]
          : [absolutizeMediaUrl('/images/souq-placeholder-product.svg')],
    discountEndsAt: discountEnd || undefined,
    customFields: Array.isArray(customFieldsRaw)
      ? (customFieldsRaw as ProductCustomField[])
      : undefined,
    productOptions: Array.isArray(productOptionsRaw)
      ? (productOptionsRaw as ProductOptionDefinition[])
      : undefined,
    conditionalRules: Array.isArray(conditionalRulesRaw)
      ? (conditionalRulesRaw as ProductConditionalRuleDefinition[])
      : undefined,
    variations: Array.isArray(variationsRaw) ? (variationsRaw as ProductVariation[]) : undefined,
  };
}
