import type { FeaturedCategoriesConfig, FeaturedCategoryItem, ProductItem } from '../types/theme';

export type FeaturedCategoriesRailMode =
  | 'categories'
  | 'subcategories'
  | 'both'
  | 'custom';

export function isSubcategoryItem(item: FeaturedCategoryItem): boolean {
  const pid = item.parentId;
  return pid != null && String(pid).trim() !== '';
}

/** Home rail filter — Customize `railMode` + per-item `enabled`. */
export function filterFeaturedRailItems(
  items: FeaturedCategoryItem[] | undefined | null,
  railMode: FeaturedCategoriesRailMode | string | undefined,
): FeaturedCategoryItem[] {
  const list = Array.isArray(items) ? items : [];
  const mode = (railMode || 'categories') as FeaturedCategoriesRailMode;
  const enabled = list.filter((i) => i.enabled !== false);
  if (mode === 'custom') return enabled;
  if (mode === 'categories') return enabled.filter((i) => !isSubcategoryItem(i));
  if (mode === 'subcategories') return enabled.filter((i) => isSubcategoryItem(i));
  return enabled; // both
}

export function findCategoryItem(
  items: FeaturedCategoryItem[] | undefined | null,
  slugOrId: string,
): FeaturedCategoryItem | undefined {
  const key = String(slugOrId || '')
    .trim()
    .toLowerCase();
  if (!key) return undefined;
  return (items || []).find(
    (i) =>
      String(i.slug || '')
        .trim()
        .toLowerCase() === key ||
      String(i.id || '')
        .trim()
        .toLowerCase() === key,
  );
}

/** Children of a parent (by parent id or slug match). */
export function getSubcategoryItems(
  items: FeaturedCategoryItem[] | undefined | null,
  parent: FeaturedCategoryItem | undefined,
): FeaturedCategoryItem[] {
  if (!parent) return [];
  const pid = String(parent.id || '').trim();
  const pslug = String(parent.slug || '')
    .trim()
    .toLowerCase();
  return (items || []).filter((i) => {
    if (!isSubcategoryItem(i)) return false;
    const raw = String(i.parentId || '').trim();
    if (pid && raw === pid) return true;
    if (pslug && raw.toLowerCase() === pslug) return true;
    return false;
  });
}

export function childSlugsForParent(
  items: FeaturedCategoryItem[] | undefined | null,
  parent: FeaturedCategoryItem | undefined,
): string[] {
  return getSubcategoryItems(items, parent)
    .map((c) => String(c.slug || '').trim())
    .filter(Boolean);
}

/** All nested children (level 2 + 3 + …) under a category — same-size browse rail. */
export function getDescendantCategoryItems(
  items: FeaturedCategoryItem[] | undefined | null,
  parent: FeaturedCategoryItem | undefined,
): FeaturedCategoryItem[] {
  const direct = getSubcategoryItems(items, parent);
  if (direct.length === 0) return [];
  const out: FeaturedCategoryItem[] = [];
  for (const child of direct) {
    out.push(child);
    out.push(...getDescendantCategoryItems(items, child));
  }
  return out;
}

export function descendantSlugsForParent(
  items: FeaturedCategoryItem[] | undefined | null,
  parent: FeaturedCategoryItem | undefined,
): string[] {
  return getDescendantCategoryItems(items, parent)
    .map((c) => String(c.slug || '').trim().toLowerCase())
    .filter(Boolean);
}

/** Depth under roots in featured items (0 = root, 1 = sub, 2 = nested). */
export function featuredCategoryDepth(
  items: FeaturedCategoryItem[] | undefined | null,
  idOrSlug: string,
): number {
  const list = items || [];
  const byId = new Map(list.map((i) => [String(i.id), i]));
  const bySlug = new Map(
    list
      .map((i) => [String(i.slug || '').toLowerCase(), i] as const)
      .filter(([k]) => !!k),
  );
  let current =
    byId.get(String(idOrSlug)) || bySlug.get(String(idOrSlug).toLowerCase());
  let depth = 0;
  let guard = 0;
  while (current && isSubcategoryItem(current) && guard < 20) {
    depth++;
    const raw = String(current.parentId || '').trim();
    current = byId.get(raw) || bySlug.get(raw.toLowerCase());
    guard++;
  }
  return depth;
}

/** Products for category page — includes all descendant category slugs (3 levels). */
export function productsForCategoryPage(
  catalog: ProductItem[] | undefined | null,
  items: FeaturedCategoryItem[] | undefined | null,
  slugOrId: string,
): ProductItem[] {
  const list = Array.isArray(catalog) ? catalog : [];
  const cat = findCategoryItem(items, slugOrId);
  const targetSlug = String(cat?.slug || slugOrId || '')
    .trim()
    .toLowerCase();
  if (!targetSlug || targetSlug === 'all') return list;

  const kids = descendantSlugsForParent(items, cat);
  const kidIds = new Set(
    getDescendantCategoryItems(items, cat).map((c) => String(c.id || '').toLowerCase()).filter(Boolean),
  );

  return list.filter((p) => {
    const slug = String(p.categorySlug || '')
      .trim()
      .toLowerCase();
    const parentSlug = String(p.parentCategorySlug || '')
      .trim()
      .toLowerCase();
    const catId = String(p.categoryId || '')
      .trim()
      .toLowerCase();
    const listedIds = (p.categoryIds || []).map((id) => String(id || '').trim().toLowerCase()).filter(Boolean);
    if (slug === targetSlug || parentSlug === targetSlug) return true;
    if (cat?.id && catId === String(cat.id).toLowerCase()) return true;
    if (kids.includes(slug) || kids.includes(parentSlug)) return true;
    if (catId && kidIds.has(catId)) return true;
    if (cat?.id && listedIds.includes(String(cat.id).toLowerCase())) return true;
    if (listedIds.some((id) => kidIds.has(id))) return true;
    return false;
  });
}

export function resolveRailMode(
  cfg: Pick<FeaturedCategoriesConfig, 'railMode'> | null | undefined,
): FeaturedCategoriesRailMode {
  const m = String(cfg?.railMode || 'categories');
  if (m === 'subcategories' || m === 'both' || m === 'custom' || m === 'categories') return m;
  return 'categories';
}
