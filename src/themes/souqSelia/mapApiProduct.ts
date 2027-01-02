import type { ProductItem } from './types/theme';
import type {
  ProductConditionalRuleDefinition,
  ProductCustomField,
  ProductOptionDefinition,
  ProductVariation,
} from '../../types';

/** Salla "no image" graphic. Not a product photo — merchant uploads the real file. */
export function isSallaMissingProductImage(url: unknown): boolean {
  const s = String(url || '');
  if (!s) return false;
  return (
    s.includes('re3CZ64qebIsjBVS2zEErigAfGS1pnOfOHL9cVNU') ||
    s.includes('b7jn7rEtzd2oA8aUxvNv0TNfSSbvaVUNAhzsn4un') ||
    s.includes('ffe521c6-0da7-4b44-b0f9-c0e222078299') ||
    s.includes('a89159af-b5c4-4dd3-8b09-a4504f68db25')
  );
}

const MEDIA_ORIGIN_CENTRAL = 'https://mieraf-ksa.com';
/** Flowers bouquet / hadaya media lives on giftshop Hostinger (not central). */
const MEDIA_ORIGIN_FLOWERS = 'https://giftshop-sa.com';

function isFlowersHostedPath(pathOrUrl: string): boolean {
  return /\/images\/(flowers_|hadaya_|gf\/)/i.test(pathOrUrl) || /flowers_fl-bq/i.test(pathOrUrl);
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
  const rawImage = String(
    row.image || row.imageUrl || row.image_url || (Array.isArray(row.images) ? row.images[0] : '') || '',
  );
  const image = isSallaMissingProductImage(rawImage) ? '' : absolutizeMediaUrl(rawImage);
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
        .filter((u) => Boolean(u) && !/souq-placeholder/i.test(u) && !isSallaMissingProductImage(u)),
    ),
  );
  const hover = galleryImages[1] || image;
  const stock = Number(row.stock ?? row.quantity ?? row.stock_qty ?? 0);
  const inStock = row.inStock !== false && row.in_stock !== false && (stock > 0 || row.stock == null);
  const catEn = String(row.categoryName || row.category_name || row.category || '').trim();
  const catAr = String(
    row.categoryNameAr || row.category_name_ar || row.categoryAr || row.category_ar || catEn,
  ).trim();
  const catList = Array.isArray(row.category_list)
    ? row.category_list
    : Array.isArray(row.categoryList)
      ? row.categoryList
      : Array.isArray(row.categories)
        ? row.categories
        : [];
  const categoryIds = Array.from(
    new Set(
      [
        String(row.categoryId || row.category_id || '').trim(),
        ...catList.map((c) =>
          c && typeof c === 'object' ? String((c as { id?: unknown }).id || '') : String(c || ''),
        ),
        ...(Array.isArray(row.salla_category_ids)
          ? row.salla_category_ids.map((id) => {
              const raw = String(id || '').trim();
              return raw.startsWith('salla-cat-') ? raw : raw ? `salla-cat-${raw}` : '';
            })
          : []),
      ]
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
  const catIdFromList = categoryIds.at(-1) || '';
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
    categoryId: String(row.categoryId || row.category_id || catIdFromList || ''),
    categoryIds,
    parentCategorySlug: String(row.parentCategorySlug || row.parent_category_slug || ''),
    brand: brand || undefined,
    weightKg: Number(row.weightKg ?? row.weight_kg) || undefined,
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

/** Bind live catalog rows to this store's MySQL category ids/slugs so shop filters count real products. */
export function bindSeliaCatalogToCategories(
  catalog: ProductItem[],
  items: Array<{ id?: string; slug?: string; parentId?: string | null; title?: { en?: string; ar?: string } }>,
): ProductItem[] {
  if (!Array.isArray(catalog) || catalog.length === 0 || !Array.isArray(items) || items.length === 0) {
    return catalog;
  }
  const byId = new Map(items.map((c) => [String(c.id || ''), c]).filter(([k]) => !!k));
  const byTitle = new Map<string, typeof items>();
  for (const c of items) {
    for (const raw of [c.title?.ar, c.title?.en, c.slug, c.id]) {
      const key = String(raw || '').trim().toLowerCase();
      if (!key) continue;
      const list = byTitle.get(key) || [];
      list.push(c);
      byTitle.set(key, list);
    }
  }
  return catalog.map((p) => {
    let cat = byId.get(String(p.categoryId || ''));
    if (!cat) {
      const label = String(p.categoryLabel?.ar || p.categoryLabel?.en || p.categorySlug || '')
        .trim()
        .toLowerCase();
      const hits = label ? byTitle.get(label) || [] : [];
      if (hits.length === 1) cat = hits[0];
    }
    if (!cat) return p;
    const parent = cat.parentId ? byId.get(String(cat.parentId)) : undefined;
    const categoryIds = Array.from(
      new Set([...(p.categoryIds || []), String(cat.id || ''), String(p.categoryId || '')].map((s) => String(s || '').trim()).filter(Boolean)),
    );
    return {
      ...p,
      categoryId: String(cat.id || p.categoryId || ''),
      categoryIds,
      categorySlug: String(cat.slug || cat.id || p.categorySlug || ''),
      parentCategorySlug: parent ? String(parent.slug || parent.id || '') : p.parentCategorySlug,
      categoryLabel: {
        en: String(cat.title?.en || p.categoryLabel?.en || ''),
        ar: String(cat.title?.ar || p.categoryLabel?.ar || ''),
      },
    };
  });
}
