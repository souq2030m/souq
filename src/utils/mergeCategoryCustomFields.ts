/**
 * Merge category field definitions into product custom fields (runtime).
 * Category defs = source of truth for shared questions; product fields stay additive.
 */
import type { CategoryFieldDefinition, ProductCustomField } from '../types';
import { normalizeCustomFieldType } from './customFieldTypes';

export type MergedCustomField = ProductCustomField & {
  /** Present when field comes from a category definition (not product JSON). */
  source?: 'category' | 'product';
  categoryId?: string | null;
};

export function categoryDefToProductField(
  def: CategoryFieldDefinition,
): MergedCustomField {
  const type = normalizeCustomFieldType(def.fieldType);
  return {
    id: def.id,
    name: def.nameEn || def.nameAr || 'Field',
    nameAr: def.nameAr || undefined,
    description: def.description || undefined,
    type,
    required: Boolean(def.required),
    extraPrice: Number(def.extraPrice ?? 0) || 0,
    options: def.options ?? [],
    contentEn: def.contentEn || undefined,
    contentAr: def.contentAr || undefined,
    conditions: def.conditions ?? undefined,
    conditionJoin: def.conditionJoin === 'OR' ? 'OR' : 'AND',
    conditionalRule: def.conditionalRule || undefined,
    source: 'category',
    categoryId: def.categoryId,
  };
}

/**
 * @param categoryIds product's category id list (multi-category OK)
 * @param defs all active category field definitions for the store (or prefiltered)
 * @param productFields product-owned custom_fields JSON
 */
export function mergeCategoryCustomFields(
  categoryIds: string[] | null | undefined,
  defs: CategoryFieldDefinition[] | null | undefined,
  productFields: ProductCustomField[] | null | undefined,
): MergedCustomField[] {
  const catIds = new Set(
    (categoryIds || []).map((id) => String(id || '').trim()).filter(Boolean),
  );
  const fromCategory: MergedCustomField[] = [];
  const seen = new Set<string>();

  for (const def of defs || []) {
    if (!def || def.active === false) continue;
    const defCat = def.categoryId ? String(def.categoryId) : '';
    // Null category_id = store-wide template — include only if explicitly needed later.
    // For now only attach defs bound to one of the product's categories.
    if (!defCat || !catIds.has(defCat)) continue;
    if (seen.has(def.id)) continue;
    seen.add(def.id);
    fromCategory.push(categoryDefToProductField(def));
  }

  // Stable sort: category sort then name
  fromCategory.sort((a, b) => {
    const da = defs?.find((d) => d.id === a.id);
    const db = defs?.find((d) => d.id === b.id);
    const sa = da?.sort ?? 0;
    const sb = db?.sort ?? 0;
    if (sa !== sb) return sa - sb;
    return String(a.name).localeCompare(String(b.name));
  });

  const fromProduct: MergedCustomField[] = (productFields || [])
    .filter((f) => f && f.id && !seen.has(f.id))
    .map((f) => ({ ...f, source: 'product' as const }));

  return [...fromCategory, ...fromProduct];
}
