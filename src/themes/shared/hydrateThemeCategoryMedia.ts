/**
 * Theme switch · category media hydrate (ALL merchants).
 * Prefer live MySQL `/storefront/categories` image_url — same store_id —
 * so category images follow the catalog like products (empty = empty).
 */
import { fetchWidgetCategories } from '../../api/tenantApi';

export type HydratedCategoryMediaItem = {
  id: string;
  slug?: string;
  parentId?: string | null;
  nameEn: string;
  nameAr: string;
  imageUrl: string;
  linkUrl: string;
};

function usableImage(url: unknown): boolean {
  const u = String(url || '').trim();
  if (!u || u.length < 4) return false;
  if (/souq-placeholder/i.test(u)) return false;
  if (/\/images\/souq-selia\//i.test(u)) return false;
  return /^(https?:\/\/|\/)/i.test(u);
}

export async function fetchStoreCategoryMedia(
  storeId: string,
): Promise<HydratedCategoryMediaItem[]> {
  if (!storeId) return [];
  try {
    const rows = await fetchWidgetCategories(storeId);
    const mapped = (rows || [])
      .map((c) => {
        const id = String(c.id || '').trim();
        if (!id) return null;
        const slug = String(c.slug || id).trim();
        const parentRaw = c.parent_id == null || c.parent_id === '' ? null : String(c.parent_id);
        const nameEn = String(c.name || '').trim();
        const nameAr = String(c.name_ar || c.name || '').trim();
        const imageUrl = String(c.image_url || '').trim();
        return {
          id,
          slug,
          parentId: parentRaw,
          nameEn,
          nameAr,
          imageUrl,
          linkUrl: slug ? `/category/${encodeURIComponent(slug)}` : `/category/${encodeURIComponent(id)}`,
        } satisfies HydratedCategoryMediaItem;
      })
      .filter((x): x is HydratedCategoryMediaItem => !!x);
    return fillMissingCategoryImagesFromDescendants(mapped);
  } catch {
    return [];
  }
}

/** Parent brand/category with empty image_url → first real child image from this store. */
export function fillMissingCategoryImagesFromDescendants(
  catalog: HydratedCategoryMediaItem[],
): HydratedCategoryMediaItem[] {
  if (!Array.isArray(catalog) || catalog.length === 0) return catalog;
  const byParent = new Map<string, HydratedCategoryMediaItem[]>();
  for (const c of catalog) {
    const pid = String(c.parentId || '').trim();
    if (!pid) continue;
    const list = byParent.get(pid) || [];
    list.push(c);
    byParent.set(pid, list);
  }
  const findImg = (id: string, depth = 0): string => {
    if (depth > 6) return '';
    for (const child of byParent.get(id) || []) {
      if (usableImage(child.imageUrl)) return child.imageUrl;
      const nested = findImg(child.id, depth + 1);
      if (nested) return nested;
    }
    return '';
  };
  return catalog.map((c) => {
    if (usableImage(c.imageUrl)) return c;
    const filled = findImg(c.id);
    return filled ? { ...c, imageUrl: filled } : c;
  });
}

/** Empty Selia category slots → this store's product image in that category (no stock invent). */
export function fillSeliaCategoryImagesFromProducts<T extends Record<string, any>>(
  featured: T | null | undefined,
  products: Array<{
    categoryId?: string;
    categorySlug?: string;
    parentCategorySlug?: string;
    primaryImage?: string;
    categoryLabel?: { en?: string; ar?: string };
  }>,
): T | null | undefined {
  if (!featured || typeof featured !== 'object') return featured;
  const items = Array.isArray((featured as any).items) ? [...(featured as any).items] : [];
  if (items.length === 0 || !Array.isArray(products) || products.length === 0) return featured;
  const imgByKey = new Map<string, string>();
  for (const p of products) {
    const img = String(p.primaryImage || '').trim();
    if (!usableImage(img)) continue;
    for (const key of [
      p.categoryId,
      p.categorySlug,
      p.parentCategorySlug,
      p.categoryLabel?.en,
      p.categoryLabel?.ar,
    ]) {
      const k = String(key || '').trim().toLowerCase();
      if (k && !imgByKey.has(k)) imgByKey.set(k, img);
    }
  }
  const next = items.map((item: any) => {
    const img = String(item?.image || item?.imageUrl || '').trim();
    if (usableImage(img)) return item;
    const filled =
      imgByKey.get(String(item?.id || '').trim().toLowerCase()) ||
      imgByKey.get(String(item?.slug || '').trim().toLowerCase()) ||
      imgByKey.get(String(item?.title?.en || item?.nameEn || '').trim().toLowerCase()) ||
      imgByKey.get(String(item?.title?.ar || item?.nameAr || '').trim().toLowerCase()) ||
      '';
    if (!filled) return item;
    return { ...item, image: filled, imageUrl: filled };
  });
  return { ...featured, items: next };
}

type SeliaCatalogMediaRow = {
  id?: string;
  primaryImage?: string;
  title?: { en?: string; ar?: string };
  categoryLabel?: { en?: string; ar?: string };
  subtitle?: { en?: string; ar?: string };
};

function catalogProductImages(products: SeliaCatalogMediaRow[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const p of products || []) {
    const img = String(p?.primaryImage || '').trim();
    if (!usableImage(img) || seen.has(img)) continue;
    seen.add(img);
    out.push(img);
  }
  return out;
}

function isPackHeroTitle(en?: string, ar?: string): boolean {
  const blob = `${en || ''} ${ar || ''}`;
  return /featured collection|quality essentials|new arrivals|التشكيلة المميزة|جودة عالية وتجربة/i.test(
    blob,
  );
}

/** Empty trust-strip slots → this store's real product images (no stock invent). */
export function fillSeliaTrustImagesFromProducts<T extends Record<string, any>>(
  trust: T | null | undefined,
  products: SeliaCatalogMediaRow[],
): T | null | undefined {
  if (!trust || typeof trust !== 'object') return trust;
  const items = Array.isArray((trust as any).items) ? [...(trust as any).items] : [];
  const imgs = catalogProductImages(products);
  if (items.length === 0 || imgs.length === 0) return trust;
  let i = 0;
  const next = items.map((item: any) => {
    const img = String(item?.image || '').trim();
    if (usableImage(img)) return item;
    const url = imgs[i % imgs.length];
    i += 1;
    return { ...item, image: url };
  });
  return { ...trust, items: next };
}

/** Pack hero titles/images → this store's real catalog names + photos. */
export function hydrateSeliaPackHeroFromProducts<T extends Record<string, any>>(
  hero: T | null | undefined,
  products: SeliaCatalogMediaRow[],
): T | null | undefined {
  if (!hero || typeof hero !== 'object') return hero;
  const slides = Array.isArray((hero as any).slides) ? [...(hero as any).slides] : [];
  const withImg = (products || []).filter((p) => usableImage(p?.primaryImage));
  if (slides.length === 0 || withImg.length === 0) return hero;
  const nextSlides = slides.map((slide: any, idx: number) => {
    const product = withImg[idx % withImg.length];
    const titleEn = String(slide?.title?.en || '').trim();
    const titleAr = String(slide?.title?.ar || '').trim();
    const img = String(slide?.desktopImage || slide?.mobileImage || '').trim();
    const packTitle = isPackHeroTitle(titleEn, titleAr);
    const packImg =
      !usableImage(img) || /\/images\/souq-selia\/|\/images\/souq-placeholder-hero/i.test(img);
    if (!packTitle && !packImg) return slide;
    const nameEn = String(product.title?.en || product.title?.ar || '').trim();
    const nameAr = String(product.title?.ar || product.title?.en || nameEn).trim();
    const catEn = String(product.categoryLabel?.en || product.categoryLabel?.ar || '').trim();
    const catAr = String(product.categoryLabel?.ar || product.categoryLabel?.en || catEn).trim();
    const patch = { ...slide };
    if (packImg && usableImage(product.primaryImage)) {
      patch.desktopImage = product.primaryImage;
      patch.mobileImage = product.primaryImage;
    }
    if (packTitle && (nameEn || nameAr)) {
      patch.title = { en: nameEn || nameAr, ar: nameAr || nameEn };
      if (catEn || catAr) {
        patch.subtitle = { en: catEn || catAr, ar: catAr || catEn };
      }
      patch.imageAlt = { en: nameEn || nameAr, ar: nameAr || nameEn };
    }
    return patch;
  });
  return { ...hero, slides: nextSlides };
}

/** Pack placeholder journal rows are not store content. */
export function isSeliaPackPlaceholderBlogItem(item: {
  id?: string;
  coverImage?: string;
  title?: { en?: string; ar?: string };
} | null | undefined): boolean {
  if (!item) return true;
  const id = String(item.id || '');
  const title = `${item.title?.en || ''} ${item.title?.ar || ''}`;
  return (
    id.startsWith('blog_placeholder') ||
    /welcome to our online store journal|how to choose the best products/i.test(title)
  );
}

/** Patch Selia-style featuredCategories.items from live catalog. */
export function mergeSeliaFeaturedCategoriesWithCatalog<T extends Record<string, any>>(
  featured: T | null | undefined,
  catalog: HydratedCategoryMediaItem[],
): T | null | undefined {
  if (!featured || typeof featured !== 'object' || catalog.length === 0) return featured;
  const items = Array.isArray((featured as any).items) ? [...(featured as any).items] : [];
  const toSeliaItem = (c: HydratedCategoryMediaItem) => ({
    id: c.id,
    slug: c.slug,
    parentId: c.parentId ?? null,
    title: { en: c.nameEn || c.nameAr || c.slug || c.id, ar: c.nameAr || c.nameEn || c.slug || c.id },
    subtitle: { en: '', ar: '' },
    itemCount: 0,
    startingPriceSar: 0,
    image: c.imageUrl,
    imageUrl: c.imageUrl,
    enabled: true,
    ctaText: { en: 'Explore', ar: 'استكشف' },
  });

  const byId = new Map(catalog.map((c) => [String(c.id), c]));
  const bySlug = new Map(
    catalog.map((c) => [String(c.slug || '').toLowerCase(), c]).filter(([k]) => !!k),
  );

  if (items.length === 0) {
    return {
      ...featured,
      enabled: (featured as any).enabled !== false,
      items: catalog.map(toSeliaItem),
    };
  }

  const allPack = items.length > 0 && items.every((item: any) => {
    const img = String(item?.image || item?.imageUrl || '').trim();
    return (
      !item?.id ||
      String(item.id).startsWith('cat_') ||
      /\/images\/souq-selia\//i.test(img) ||
      /^(abayas|dresses|bags|shoes|accessories)$/i.test(String(item?.slug || ''))
    );
  });
  if (allPack) {
    return {
      ...featured,
      enabled: (featured as any).enabled !== false,
      items: catalog.map(toSeliaItem),
    };
  }

  // Pack defaults (cat_abayas / souq-selia art) → always sync this store's MySQL categories
  const next = items.map((item: any, i: number) => {
    const matched =
      byId.get(String(item?.id || '')) ||
      bySlug.get(String(item?.slug || '').toLowerCase()) ||
      catalog[i];
    if (!matched) {
      return normalizeSeliaCategoryItem(item);
    }
    const img = String(item?.image || item?.imageUrl || '').trim();
    const packSlot =
      !item?.id ||
      String(item.id).startsWith('cat_') ||
      /\/images\/souq-selia\//i.test(img) ||
      /^(abayas|dresses|bags|shoes|accessories)$/i.test(String(item?.slug || ''));
    const patch: Record<string, unknown> = { ...item };
    patch.parentId = matched.parentId ?? item?.parentId ?? null;
    if ((!usableImage(img) || packSlot) && usableImage(matched.imageUrl)) {
      patch.image = matched.imageUrl;
      patch.imageUrl = matched.imageUrl;
    }
    if (packSlot) {
      patch.id = matched.id;
      patch.slug = matched.slug;
      patch.parentId = matched.parentId ?? null;
      patch.title = {
        en: matched.nameEn,
        ar: matched.nameAr || matched.nameEn,
      };
      patch.nameEn = matched.nameEn;
      patch.nameAr = matched.nameAr || matched.nameEn;
    } else {
      const titleEn = String(item?.title?.en || item?.nameEn || '').trim();
      if (!titleEn && matched.nameEn) {
        patch.title = { en: matched.nameEn, ar: matched.nameAr || matched.nameEn };
      }
    }
    return normalizeSeliaCategoryItem(patch);
  });

  // Always append any live catalog category missing from theme items (all 3 levels)
  {
    const seen = new Set(
      next
        .flatMap((it: any) => [String(it?.slug || '').toLowerCase(), String(it?.id || '').toLowerCase()])
        .filter(Boolean),
    );
    for (const c of catalog) {
      const slugKey = String(c.slug || '').toLowerCase();
      const idKey = String(c.id || '').toLowerCase();
      if ((slugKey && seen.has(slugKey)) || (idKey && seen.has(idKey))) continue;
      if (slugKey) seen.add(slugKey);
      if (idKey) seen.add(idKey);
      next.push(toSeliaItem(c));
    }
  }

  return { ...featured, items: next };
}

/** Guarantee bilingual + numeric fields so storefront never reads `.en` on undefined. */
function normalizeSeliaCategoryItem(item: any): Record<string, unknown> {
  if (!item || typeof item !== 'object') return item;
  const titleEn = String(item?.title?.en || item?.nameEn || item?.name || item?.slug || item?.id || '').trim();
  const titleAr = String(item?.title?.ar || item?.nameAr || item?.name_ar || titleEn).trim();
  const subEn = String(item?.subtitle?.en || '').trim();
  const subAr = String(item?.subtitle?.ar || subEn).trim();
  const ctaEn = String(item?.ctaText?.en || 'Explore').trim() || 'Explore';
  const ctaAr = String(item?.ctaText?.ar || 'استكشف').trim() || 'استكشف';
  const countRaw = Number(item?.itemCount);
  const priceRaw = Number(item?.startingPriceSar);
  const parentRaw = item.parentId ?? item.parent_id;
  const parentId =
    parentRaw == null || parentRaw === '' ? null : String(parentRaw);
  return {
    ...item,
    parentId,
    title: { en: titleEn, ar: titleAr || titleEn },
    subtitle: { en: subEn, ar: subAr },
    ctaText: { en: ctaEn, ar: ctaAr },
    itemCount: Number.isFinite(countRaw) ? countRaw : 0,
    startingPriceSar: Number.isFinite(priceRaw) ? priceRaw : 0,
    enabled: item.enabled !== false,
  };
}

/** Patch Souq common featuredCategories.items from live catalog. */
export function mergeSouqFeaturedCategoriesWithCatalog<T extends Record<string, any>>(
  featured: T | null | undefined,
  catalog: HydratedCategoryMediaItem[],
): T | null | undefined {
  if (!featured || typeof featured !== 'object' || catalog.length === 0) return featured;
  const items = Array.isArray((featured as any).items) ? [...(featured as any).items] : [];
  if (items.length === 0) {
    return {
      ...featured,
      enabled: (featured as any).enabled !== false,
      items: catalog.map((c) => ({
        id: c.id,
        nameEn: c.nameEn,
        nameAr: c.nameAr,
        imageUrl: c.imageUrl,
        linkUrl: c.linkUrl,
        active: true,
      })),
    };
  }
  const next = items.map((item: any, i: number) => {
    const cat = catalog[i];
    if (!cat) return item;
    const img = String(item?.imageUrl || item?.image_url || item?.image || '').trim();
    const patch = { ...item };
    if (!usableImage(img) && usableImage(cat.imageUrl)) {
      patch.imageUrl = cat.imageUrl;
      patch.image_url = cat.imageUrl;
      patch.image = cat.imageUrl;
    }
    return patch;
  });
  return { ...featured, items: next };
}
