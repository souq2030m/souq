/**
 * Selia product showcase — real dashboard catalog only.
 * Filters: pool (new/upcoming/top/best/deals) · category/brand · sort · limit.
 * Empty catalog → empty (zero mock).
 */

import type { ProductItem, ProductShowcaseConfig } from '../types/theme';

export type ShowcaseProductPool =
  | 'auto'
  | 'all'
  | 'top_selling'
  | 'best_selling'
  | 'new_arrivals'
  | 'upcoming'
  | 'deals';

export type ShowcaseDisplayMode = 'grid' | 'carousel';

export type ShowcaseCategoryMode = 'all' | 'one' | 'brand';

export type ShowcaseSortBy =
  | 'id'
  | 'id_desc'
  | 'newest'
  | 'featured'
  | 'price_asc'
  | 'price_desc';

function resolvePool(
  cfg: Pick<ProductShowcaseConfig, 'productPool' | 'selectedTemplate'>,
): Exclude<ShowcaseProductPool, 'auto'> {
  const pool = cfg.productPool || 'auto';
  if (pool !== 'auto') return pool;
  if (cfg.selectedTemplate === 'products_new_arrivals') return 'new_arrivals';
  if (cfg.selectedTemplate === 'products_deals_of_day') return 'deals';
  return 'top_selling';
}

function hasDeal(p: ProductItem): boolean {
  return Boolean(p.compareAtSar && p.compareAtSar > p.priceSar);
}

function byIdAsc(a: ProductItem, b: ProductItem): number {
  return String(a.id || '').localeCompare(String(b.id || ''), undefined, { numeric: true });
}

function byIdDesc(a: ProductItem, b: ProductItem): number {
  return byIdAsc(b, a);
}

function byNewest(a: ProductItem, b: ProductItem): number {
  const ta = Date.parse(String(a.createdAt || '')) || 0;
  const tb = Date.parse(String(b.createdAt || '')) || 0;
  if (tb !== ta) return tb - ta;
  return byIdDesc(a, b);
}

function applyPool(list: ProductItem[], pool: Exclude<ShowcaseProductPool, 'auto'>): ProductItem[] {
  if (pool === 'all') return list;
  if (pool === 'deals') {
    const deals = list.filter(hasDeal);
    return deals.length > 0 ? deals : list;
  }
  if (pool === 'top_selling' || pool === 'best_selling') {
    const flagged = list.filter((p) => Boolean(p.isFeatured));
    if (flagged.length === 0) return list;
    // Featured first, then fill from the rest so maxProducts (e.g. 12) is reachable.
    const seen = new Set(flagged.map((p) => String(p.id || '')));
    const rest = list.filter((p) => !seen.has(String(p.id || '')));
    return [...flagged, ...rest];
  }
  if (pool === 'new_arrivals' || pool === 'upcoming') {
    return [...list].sort(byNewest);
  }
  return list;
}

function applyCategoryBrand(
  list: ProductItem[],
  cfg: Pick<
    ProductShowcaseConfig,
    'categoryMode' | 'categorySlug' | 'includeSubcategories' | 'brandFilter'
  >,
  activeCategorySlug?: string,
): ProductItem[] {
  let out = list;
  const mode = cfg.categoryMode || 'all';
  const brand = String(cfg.brandFilter || '').trim().toLowerCase();

  if (mode === 'brand' && brand) {
    out = out.filter((p) => String(p.brand || '').trim().toLowerCase() === brand);
  }

  const merchantSlug = String(cfg.categorySlug || '').trim().toLowerCase();
  if (mode === 'one' && merchantSlug) {
    out = out.filter((p) => {
      const slug = String(p.categorySlug || '').toLowerCase();
      const parent = String(p.parentCategorySlug || '').toLowerCase();
      const id = String(p.categoryId || '').toLowerCase();
      if (slug === merchantSlug || id === merchantSlug) return true;
      if (cfg.includeSubcategories && parent === merchantSlug) return true;
      return false;
    });
  }

  const tab = String(activeCategorySlug || 'all').trim().toLowerCase();
  if (tab && tab !== 'all' && mode === 'all') {
    const tabbed = out.filter((p) => String(p.categorySlug || '').toLowerCase() === tab);
    if (tabbed.length > 0) out = tabbed;
  }

  return out;
}

function applySort(list: ProductItem[], sortBy: ShowcaseSortBy): ProductItem[] {
  const copy = [...list];
  if (sortBy === 'id') return copy.sort(byIdAsc);
  if (sortBy === 'id_desc') return copy.sort(byIdDesc);
  if (sortBy === 'newest') return copy.sort(byNewest);
  if (sortBy === 'featured') {
    return copy.sort((a, b) => {
      const fa = a.isFeatured ? 1 : 0;
      const fb = b.isFeatured ? 1 : 0;
      if (fb !== fa) return fb - fa;
      return byIdDesc(a, b);
    });
  }
  if (sortBy === 'price_asc') return copy.sort((a, b) => a.priceSar - b.priceSar);
  if (sortBy === 'price_desc') return copy.sort((a, b) => b.priceSar - a.priceSar);
  return copy;
}

export function filterShowcaseProducts(
  catalog: ProductItem[],
  cfg: ProductShowcaseConfig,
  activeCategorySlug = 'all',
): ProductItem[] {
  if (!Array.isArray(catalog) || catalog.length === 0) return [];
  const pool = resolvePool(cfg);
  let list = applyPool(catalog, pool);
  list = applyCategoryBrand(list, cfg, activeCategorySlug);
  list = applySort(list, (cfg.sortBy || 'id') as ShowcaseSortBy);
  const limit = Math.min(60, Math.max(1, Number(cfg.maxProducts) || 12));
  return list.slice(0, limit);
}

/**
 * Home stack: Design 01 / 02 / 03 — Owner wants **5 images per row**.
 * Sequential slices of 5; short last row pads by wrap so coverflow always shows 5 when catalog ≥ 5.
 */
export function chunkCatalogForStackedShowcase(
  catalog: ProductItem[],
  size = 5,
  blocks = 3,
): ProductItem[][] {
  if (!Array.isArray(catalog) || catalog.length === 0) {
    return Array.from({ length: blocks }, () => []);
  }
  const sorted = applySort([...catalog], 'newest');
  const seen = new Set<string>();
  const unique: ProductItem[] = [];
  for (const p of sorted) {
    const id = String(p?.id || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    unique.push(p);
  }
  const n = unique.length;
  const per = Math.min(5, Math.max(1, size));
  const out: ProductItem[][] = [];
  for (let b = 0; b < blocks; b += 1) {
    const start = b * per;
    if (start >= n && n > 0) {
      // Extra blocks: wrap from start so row still paints 5
      const chunk: ProductItem[] = [];
      for (let j = 0; j < per; j += 1) chunk.push(unique[j % n]);
      out.push(chunk);
      continue;
    }
    const chunk = unique.slice(start, Math.min(start + per, n));
    // Pad to 5 images when store has ≥5 SKUs (last row was 4 with 14 products)
    if (chunk.length > 0 && chunk.length < per && n >= per) {
      let k = 0;
      while (chunk.length < per) {
        const next = unique[k % n];
        k += 1;
        if (chunk.some((p) => p.id === next.id)) {
          if (k > n * 2) break;
          continue;
        }
        chunk.push(next);
      }
      // If still short (tiny unique set), allow wrap duplicates for coverflow fill
      while (chunk.length < per && n > 0) {
        chunk.push(unique[chunk.length % n]);
      }
    }
    out.push(chunk);
  }
  return out;
}

export function showcaseGridColsClass(
  cols: number,
  isMobilePreview: boolean,
  mobileCols?: number,
): string {
  if (isMobilePreview) {
    const m = Math.min(4, Math.max(1, mobileCols || 2));
    if (m === 1) return 'grid-cols-1 gap-3';
    if (m === 3) return 'grid-cols-3 gap-2';
    if (m === 4) return 'grid-cols-4 gap-1.5';
    // Default 2-up — tighter + no overflow on phones
    return 'grid-cols-2 gap-2.5';
  }
  const n = Math.min(6, Math.max(2, cols || 4));
  if (n <= 2) return 'grid-cols-2 gap-4 sm:gap-5';
  if (n === 3) return 'grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5';
  if (n === 4) return 'grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5';
  if (n === 5) return 'grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4';
  return 'grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4';
}

export function uniqueCatalogCategories(
  catalog: ProductItem[],
): Array<{ slug: string; label: string }> {
  const map = new Map<string, string>();
  for (const p of catalog) {
    const slug = String(p.categorySlug || '').trim();
    if (!slug || slug === 'all') continue;
    if (!map.has(slug)) {
      map.set(slug, p.categoryLabel?.en || p.categoryLabel?.ar || slug);
    }
  }
  return Array.from(map.entries())
    .map(([slug, label]) => ({ slug, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function uniqueCatalogBrands(catalog: ProductItem[]): string[] {
  const set = new Set<string>();
  for (const p of catalog) {
    const b = String(p.brand || '').trim();
    if (b) set.add(b);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
