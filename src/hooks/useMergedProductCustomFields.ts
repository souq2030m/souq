import { useEffect, useMemo, useState } from 'react';
import type { CategoryFieldDefinition, Product, ProductCustomField } from '../types';
import * as tenantApi from '../api/tenantApi';
import { isApiEnabled } from '../api/client';
import {
  mergeCategoryCustomFields,
  type MergedCustomField,
} from '../utils/mergeCategoryCustomFields';

const defsCache = new Map<string, { at: number; rows: CategoryFieldDefinition[] }>();
const catMapCache = new Map<string, { at: number; byKey: Map<string, string> }>();
const CACHE_MS = 60_000;

async function loadDefs(storeId: string): Promise<CategoryFieldDefinition[]> {
  const hit = defsCache.get(storeId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows;
  const rows = await tenantApi.fetchCategoryFieldDefinitions(storeId);
  const active = (rows || []).filter((d) => d.active !== false);
  defsCache.set(storeId, { at: Date.now(), rows: active });
  return active;
}

async function loadCategoryKeyMap(storeId: string): Promise<Map<string, string>> {
  const hit = catMapCache.get(storeId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.byKey;
  const list = await tenantApi.fetchCategories(storeId, { all: true });
  const byKey = new Map<string, string>();
  for (const c of list || []) {
    const id = String(c.id || '').trim();
    if (!id) continue;
    byKey.set(id, id);
    const name = String(c.name || '').trim();
    const nameAr = String(c.nameAr || '').trim();
    const slug = String(c.slug || '').trim();
    if (name) byKey.set(name, id);
    if (nameAr) byKey.set(nameAr, id);
    if (slug) byKey.set(slug, id);
  }
  catMapCache.set(storeId, { at: Date.now(), byKey });
  return byKey;
}

/** Category keys whose products ask the customer for input. */
export async function loadChoiceCategories(storeId: string): Promise<Set<string>> {
  const ids = new Set((await loadDefs(storeId)).filter((d) => d.categoryId && d.fieldType !== ('Content' as string)).map((d) => String(d.categoryId)));
  if (!ids.size) return ids;
  for (const [k, id] of await loadCategoryKeyMap(storeId)) if (ids.has(id)) ids.add(k);
  return ids;
}

/** Bust cache after Categories admin saves fields. */
export function invalidateCategoryFieldDefsCache(storeId?: string) {
  if (storeId) {
    defsCache.delete(storeId);
    catMapCache.delete(storeId);
  } else {
    defsCache.clear();
    catMapCache.clear();
  }
}

function productCategoryKeys(product: Product | null | undefined): string[] {
  if (!product) return [];
  const keys = new Set<string>();
  for (const c of product.categories || []) {
    const v = String(c || '').trim();
    if (v) keys.add(v);
  }
  const primary = String(product.category || '').trim();
  if (primary) keys.add(primary);
  return Array.from(keys);
}

function resolveCategoryIds(
  keys: string[],
  keyMap: Map<string, string>,
): string[] {
  const idSet = new Set<string>();
  for (const key of keys) {
    const id = keyMap.get(key) || key;
    if (id) idSet.add(id);
  }
  return Array.from(idSet);
}

export function useMergedProductCustomFields(
  storeId: string | null | undefined,
  product: Product | null | undefined,
): {
  fields: MergedCustomField[];
  categoryFields: MergedCustomField[];
  productFields: MergedCustomField[];
  loading: boolean;
} {
  const [defs, setDefs] = useState<CategoryFieldDefinition[]>([]);
  const [keyMap, setKeyMap] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!storeId || !isApiEnabled()) {
      setDefs([]);
      setKeyMap(new Map());
      return;
    }
    setLoading(true);
    Promise.all([loadDefs(storeId), loadCategoryKeyMap(storeId)])
      .then(([rows, map]) => {
        if (!cancelled) {
          setDefs(rows);
          setKeyMap(map);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDefs([]);
          setKeyMap(new Map());
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const merged = useMemo(() => {
    const keys = productCategoryKeys(product);
    const catIds = resolveCategoryIds(keys, keyMap);
    const productOwned = (product?.customFields || []) as ProductCustomField[];
    return mergeCategoryCustomFields(catIds, defs, productOwned);
  }, [product, defs, keyMap]);

  const categoryFields = useMemo(
    () => merged.filter((f) => f.source === 'category'),
    [merged],
  );
  const productFields = useMemo(
    () => merged.filter((f) => f.source !== 'category'),
    [merged],
  );

  return { fields: merged, categoryFields, productFields, loading };
}
