/**
 * Hydrate Master-distributed PPTX packs into per-store IndexedDB My Templates.
 * Source of truth: Hostinger `store_studio_designs` (store_id isolated).
 *
 * SPEED RULE: never download full layer JSON for every pack on home open.
 * Home = lean stubs (list API, page size 10). Click = fetch ONE full design by id.
 * Public `/pptx-studio-pack` (~200MB) is opt-in only — never auto on mount.
 */

import type { CanvaTemplateCategory } from '../data/ksaCanvaTemplates';
import type { ImportedStudioLayer } from './canvaPsdImport';
import { isApiEnabled } from '../api/client';
import { getStudioDesign, listStudioDesignsPaged, saveStudioDesign, type StudioEditorType } from './storeStudioDesigns';
import {
  adoptServerStudioDesignId,
  deleteMyCanvaTemplate,
  getMyCanvaTemplate,
  listMyCanvaTemplates,
  saveMyCanvaTemplate,
  saveManyMyCanvaTemplates,
  type CanvaMyTemplate,
} from './canvaMyTemplates';
import { MASTER_MEDIA_STORE_ID } from './masterCanvaDistribute';
import { optimizeHomeThumb, renderLayersToCompositeThumb } from './canvaStudioPreview';
import { resolveDesignTitle } from './canvaTemplateTitles';
import {
  fetchPptxPackJson,
  loadPptxPackIndex,
  matchPptxPackIndexItem,
  resolvePackThumbUrl,
} from './canvaPptxPackIndex';
import { designRowIdForPack, packKeyFromMyTemplateId } from './pptxPackIds';

const PACK_INDEX_URL = '/pptx-studio-pack/index.json';
const DEFAULT_HOME_PAGE_SIZE = 10;

type PackIndexItem = {
  packKey: string;
  nameEn: string;
  nameAr: string;
  width: number;
  height: number;
  category: CanvaTemplateCategory | string;
  layerCount: number;
  file: string;
};

type PackFile = {
  packKey: string;
  name?: string;
  nameEn?: string;
  nameAr?: string;
  width: number;
  height: number;
  category: CanvaTemplateCategory | string;
  layers: ImportedStudioLayer[];
  previewDataUrl?: string;
};

function asCategory(raw: string | undefined): CanvaTemplateCategory {
  const c = String(raw || 'social');
  if (c === 'banner' || c === 'social' || c === 'ads' || c === 'logo' || c === 'product' || c === 'category') {
    return c;
  }
  return 'social';
}

function templateIdFor(storeId: string, packKey: string): string {
  return `mytpl-pptx-${storeId}-${packKey}`.slice(0, 120);
}

function isPptxApiRow(row: {
  id: string;
  source?: string;
  design_json?: Record<string, unknown>;
}): boolean {
  const dj = row.design_json || {};
  return (
    Boolean(dj.fromPptxPack) ||
    row.source === 'master' ||
    row.source === 'pptx' ||
    String(row.id || '').startsWith('dsd-pptx-')
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${label}_TIMEOUT`)), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

async function upsertPack(
  storeId: string,
  pack: PackFile,
  fromMaster: boolean,
  fixedId?: string,
): Promise<boolean> {
  if (!storeId || !pack?.layers?.length) return false;
  const packKey = pack.packKey || 'pack';
  const id = fixedId || templateIdFor(storeId, packKey);
  const existing = await listMyCanvaTemplates(storeId);
  const already = existing.find((t) => t.id === id);
  if (already && already.layers?.length === pack.layers.length) {
    return false;
  }
  await saveMyCanvaTemplate({
    id,
    storeId,
    category: asCategory(pack.category),
    nameEn: resolveDesignTitle({ nameEn: pack.nameEn || pack.name, nameAr: pack.nameAr || pack.name, packKey }, false),
    nameAr: resolveDesignTitle({ nameEn: pack.nameEn || pack.name, nameAr: pack.nameAr || pack.name, packKey }, true),
    width: pack.width || 1080,
    height: pack.height || 1080,
    source: 'master',
    fromMaster: fromMaster || storeId !== MASTER_MEDIA_STORE_ID,
    layers: pack.layers.map((l, i) => ({
      ...l,
      id: l.id || `el-${storeId}-${i}`,
    })),
    previewDataUrl: await optimizeHomeThumb(
      pack.previewDataUrl || pack.layers.find((l) => l.imageUrl)?.imageUrl,
    ),
  });
  return true;
}

/** Lean stubs only — paginated, no design_json layers, no heavy thumb work on home. */
export async function hydratePptxPackStubsFromApi(
  storeId: string,
  opts?: { page?: number; perPage?: number },
): Promise<{ added: number; scanned: number; hasMore: boolean; page: number }> {
  if (!storeId) return { added: 0, scanned: 0, hasMore: false, page: 1 };
  let added = 0;
  let scanned = 0;
  const page = Math.max(1, opts?.page ?? 1);
  const perPage = Math.min(50, Math.max(1, opts?.perPage ?? DEFAULT_HOME_PAGE_SIZE));
  try {
    await loadPptxPackIndex().catch(() => []);
    const { data: rows, meta } = await withTimeout(
      listStudioDesignsPaged(storeId, undefined, { page, perPage }),
      12_000,
      'STUDIO_LIST',
    );
    const existing = await listMyCanvaTemplates(storeId);
    const byId = new Map(existing.map((t) => [t.id, t]));

    const toInsert: Array<Omit<CanvaMyTemplate, 'createdAt' | 'updatedAt'> & { id: string }> = [];
    for (const row of rows) {
      const dj = (row.design_json || {}) as Record<string, unknown>;
      if (!isPptxApiRow(row)) continue;
      scanned += 1;

      const already = byId.get(row.id);
      // Lean list strips layers[] — trust layerCount so we never re-stub a full design
      const alreadyHasLayers =
        (already?.layers?.length || 0) > 0 || (already?.layerCount || 0) > 0;

      const packKey =
        (typeof dj.packKey === 'string' && dj.packKey
          ? dj.packKey
          : typeof (row as { pack_key?: string }).pack_key === 'string'
            ? (row as { pack_key?: string }).pack_key
            : '') ||
        String(row.id || row.title || 'design')
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, '-')
          .slice(0, 72);

      const layerCount =
        typeof dj.layerCount === 'number' && dj.layerCount > 0
          ? dj.layerCount
          : typeof (row as { layer_count?: number }).layer_count === 'number'
            ? Number((row as { layer_count?: number }).layer_count)
            : Array.isArray(dj.layers)
              ? dj.layers.length
              : 0;

      const apiPreview =
        (typeof dj.previewDataUrl === 'string' && dj.previewDataUrl ? dj.previewDataUrl : undefined) ||
        (typeof (row as { preview_thumb?: string }).preview_thumb === 'string'
          ? (row as { preview_thumb?: string }).preview_thumb
          : undefined);

      const indexHit = matchPptxPackIndexItem({
        id: row.id,
        packKey,
        nameEn: row.title,
        nameAr: row.title,
        title: row.title,
        previewDataUrl: apiPreview,
      });

      // Thumbnail = real pack PNG artwork (same images as imported PPTX), never sparse SVG wireframe
      const nextPreview =
        resolvePackThumbUrl({
          id: row.id,
          packKey: indexHit?.packKey || packKey,
          nameEn: row.title,
          nameAr: row.title,
          title: row.title,
          previewDataUrl: apiPreview || already?.previewDataUrl,
        }) ||
        indexHit?.bgUrl ||
        (apiPreview && !apiPreview.includes('/pptx-studio-pack/previews/') ? apiPreview : undefined) ||
        already?.previewDataUrl;

      const needsThumbRefresh =
        !already ||
        !already.previewDataUrl ||
        already.previewDataUrl.includes('/pptx-studio-pack/previews/') ||
        (Boolean(nextPreview) && nextPreview !== already.previewDataUrl);

      // Full design already cached — only refresh thumb metadata; never clear layers
      if (alreadyHasLayers && !needsThumbRefresh) continue;

      toInsert.push({
        id: row.id,
        storeId,
        category: asCategory(
          (typeof dj.category === 'string' ? dj.category : row.category) || 'social',
        ),
        nameEn: resolveDesignTitle(
          { nameEn: row.title, nameAr: row.title, packKey: indexHit?.packKey || packKey, id: row.id },
          false,
        ),
        nameAr: resolveDesignTitle(
          { nameEn: row.title, nameAr: row.title, packKey: indexHit?.packKey || packKey, id: row.id },
          true,
        ),
        width: row.width || indexHit?.width || already?.width || 1080,
        height: row.height || indexHit?.height || already?.height || 1080,
        source: row.source === 'pptx' ? 'pptx' : 'master',
        fromMaster: true,
        // Empty array = stub; saveManyMyCanvaTemplates preserves any existing full layers
        layers: [],
        layerCount:
          already?.layerCount ||
          layerCount ||
          indexHit?.layerCount ||
          already?.layers?.length ||
          0,
        previewDataUrl: nextPreview,
      });
    }

    if (toInsert.length > 0) {
      await saveManyMyCanvaTemplates(storeId, toInsert);
      added = toInsert.length;
    }

    return {
      added,
      scanned,
      hasMore: Boolean(meta.has_more),
      page: meta.page,
    };
  } catch {
    return { added: 0, scanned: 0, hasMore: false, page };
  }
}

/**
 * On click: load ONE full design into IndexedDB (store_id isolated).
 */
function resolvePackKey(storeId: string, template: CanvaMyTemplate): string | undefined {
  const fromMy = packKeyFromMyTemplateId(storeId, String(template.id || ''));
  if (fromMy) return fromMy;
  const hit = matchPptxPackIndexItem(template);
  if (hit?.packKey) return hit.packKey;
  return undefined;
}

async function persistFullPptxTemplate(
  storeId: string,
  template: CanvaMyTemplate,
  layers: ImportedStudioLayer[],
  packKey: string | undefined,
  meta: { width?: number; height?: number; previewDataUrl?: string },
): Promise<CanvaMyTemplate> {
  const w = meta.width || template.width || 1080;
  const h = meta.height || template.height || 1080;
  // Fast open path: reuse existing PNG thumb — never block editor open on heavy canvas composite
  let preview: string | undefined;
  const existingThumb =
    meta.previewDataUrl ||
    template.previewDataUrl ||
    layers.find((l) => l.imageUrl)?.imageUrl;
  if (existingThumb) {
    try {
      preview = await optimizeHomeThumb(existingThumb);
    } catch {
      preview = existingThumb;
    }
  } else {
    try {
      preview = await withTimeout(
        renderLayersToCompositeThumb(layers, w, h),
        8_000,
        'PPTX_COMPOSITE',
      );
    } catch {
      preview = undefined;
    }
    if (preview) {
      preview = await optimizeHomeThumb(preview).catch(() => preview);
    }
  }
  const merchantSave =
    template.source === 'studio' || template.source === 'psd' || template.source === 'image';
  return saveMyCanvaTemplate({
    id: template.id,
    storeId,
    category: template.category,
    nameEn: merchantSave
      ? template.nameEn || 'Design'
      : resolveDesignTitle(
          { nameEn: template.nameEn, nameAr: template.nameAr, id: template.id, packKey },
          false,
        ),
    nameAr: merchantSave
      ? template.nameAr || template.nameEn || 'تصميم'
      : resolveDesignTitle(
          { nameEn: template.nameEn, nameAr: template.nameAr, id: template.id, packKey },
          true,
        ),
    width: w,
    height: h,
    source: merchantSave ? template.source : template.source === 'pptx' ? 'pptx' : 'master',
    fromMaster: merchantSave ? Boolean(template.fromMaster) : true,
    layers: layers.map((l, i) => ({ ...l, id: l.id || `el-${template.id}-${i}` })),
    layerCount: layers.length,
    previewDataUrl: preview,
  });
}

function extractLayersFromDesignJson(dj: Record<string, unknown>): ImportedStudioLayer[] {
  if (Array.isArray(dj.layers) && dj.layers.length) {
    return dj.layers as ImportedStudioLayer[];
  }
  if (Array.isArray(dj.elements) && dj.elements.length) {
    return dj.elements as ImportedStudioLayer[];
  }
  if (Array.isArray(dj.pages) && dj.pages.length > 0) {
    const pages = dj.pages as Array<Record<string, unknown>>;
    const activeId = typeof dj.activePageId === 'string' ? dj.activePageId : '';
    const active =
      (activeId && pages.find((p) => String(p.id || '') === activeId)) || pages[0];
    if (active) {
      if (Array.isArray(active.layers) && active.layers.length) {
        return active.layers as ImportedStudioLayer[];
      }
      if (Array.isArray(active.elements) && active.elements.length) {
        return active.elements as ImportedStudioLayer[];
      }
    }
  }
  return [];
}

export async function ensurePptxTemplateLayers(
  storeId: string,
  template: CanvaMyTemplate,
): Promise<CanvaMyTemplate> {
  if (!storeId || !template?.id) return template;
  if (template.layers && template.layers.length > 0) return template;

  await loadPptxPackIndex().catch(() => []);
  const packKey =
    resolvePackKey(storeId, template) ||
    matchPptxPackIndexItem(template)?.packKey;
  const indexHit = matchPptxPackIndexItem({ ...template, packKey });
  const pk = packKey || indexHit?.packKey;

  const apiIds = [
    String(template.id),
    packKey ? designRowIdForPack(storeId, packKey) : '',
  ].filter((id, i, arr) => id && arr.indexOf(id) === i);

  // Race API show + public pack JSON — first layers win (broken packs no longer hang 45s)
  const apiAttempt = (async (): Promise<CanvaMyTemplate | null> => {
    for (const apiId of apiIds) {
      const full = await withTimeout(getStudioDesign(storeId, apiId), 16_000, 'STUDIO_SHOW').catch(
        () => null,
      );
      if (!full) continue;
      const dj = (full.design_json || {}) as Record<string, unknown>;
      const layers = extractLayersFromDesignJson(dj);
      if (!layers.length) continue;
      const djPack =
        typeof dj.packKey === 'string' && dj.packKey ? dj.packKey : packKey;
      return persistFullPptxTemplate(storeId, template, layers, djPack, {
        width: full.width,
        height: full.height,
        previewDataUrl:
          typeof (dj as { previewDataUrl?: string }).previewDataUrl === 'string'
            ? (dj as { previewDataUrl?: string }).previewDataUrl
            : template.previewDataUrl,
      });
    }
    return null;
  })();

  const packAttempt = (async (): Promise<CanvaMyTemplate | null> => {
    if (!pk) return null;
    const pack = await withTimeout(
      fetchPptxPackJson(pk, indexHit?.file || (indexHit ? `${pk}.json` : undefined)),
      14_000,
      'PPTX_PACK_JSON',
    ).catch(() => null);
    const layers = pack?.layers as ImportedStudioLayer[] | undefined;
    if (!pack || !layers?.length) return null;
    return persistFullPptxTemplate(storeId, template, layers, pk, {
      width: pack.width,
      height: pack.height,
      previewDataUrl: pack.previewDataUrl || template.previewDataUrl,
    });
  })();

  const settled = await Promise.allSettled([apiAttempt, packAttempt]);
  for (const row of settled) {
    if (row.status === 'fulfilled' && row.value?.layers?.length) {
      return row.value;
    }
  }

  return template;
}

/** @deprecated Prefer stubs + ensurePptxTemplateLayers — kept for rare force-sync */
export async function hydratePptxPackFromApi(storeId: string): Promise<{ added: number; scanned: number }> {
  const r = await hydratePptxPackStubsFromApi(storeId, { page: 1, perPage: DEFAULT_HOME_PAGE_SIZE });
  return { added: r.added, scanned: r.scanned };
}

/**
 * Public pack fallback — OPT-IN only. Full pack is ~200MB; never call from home mount.
 */
export async function hydratePptxPackFromPublic(
  storeId: string,
  opts?: { maxFiles?: number },
): Promise<{ added: number; scanned: number }> {
  if (!storeId || typeof fetch === 'undefined') return { added: 0, scanned: 0 };
  let added = 0;
  let scanned = 0;
  const maxFiles = Math.max(1, opts?.maxFiles ?? 3);
  try {
    const idxRes = await fetch(`${PACK_INDEX_URL}?v=${Date.now()}`, { cache: 'no-store' });
    if (!idxRes.ok) return { added: 0, scanned: 0 };
    const idx = (await idxRes.json()) as { items?: PackIndexItem[] };
    const items = (Array.isArray(idx.items) ? idx.items : []).slice(0, maxFiles);
    for (const item of items) {
      scanned += 1;
      try {
        const fileRes = await fetch(`/pptx-studio-pack/${item.file}?v=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!fileRes.ok) continue;
        const pack = (await fileRes.json()) as PackFile;
        const ok = await upsertPack(
          storeId,
          {
            ...pack,
            packKey: pack.packKey || item.packKey,
            nameEn: pack.nameEn || item.nameEn,
            nameAr: pack.nameAr || item.nameAr,
            category: pack.category || item.category,
          },
          true,
        );
        if (ok) added += 1;
      } catch {
        /* skip one */
      }
    }
  } catch {
    return { added, scanned };
  }
  return { added, scanned };
}

/**
 * Fast path for Canva home / editor open: lean API stubs only (top page).
 * Never auto-downloads public pack or full layer payloads.
 */
export async function hydratePptxStudioPackForStore(
  storeId: string,
  opts?: {
    includePublic?: boolean;
    publicMaxFiles?: number;
    page?: number;
    perPage?: number;
  },
): Promise<{
  added: number;
  from: 'api' | 'public' | 'none' | 'api+public';
  hasMore: boolean;
  page: number;
}> {
  if (!storeId) return { added: 0, from: 'none', hasMore: false, page: 1 };
  const api = await hydratePptxPackStubsFromApi(storeId, {
    page: opts?.page ?? 1,
    perPage: opts?.perPage ?? DEFAULT_HOME_PAGE_SIZE,
  });
  if (api.scanned > 0 || api.added > 0) {
    return {
      added: api.added,
      from: 'api',
      hasMore: api.hasMore,
      page: api.page,
    };
  }
  if (opts?.includePublic) {
    const pub = await hydratePptxPackFromPublic(storeId, {
      maxFiles: opts.publicMaxFiles ?? 3,
    });
    if (pub.added > 0) {
      return { added: pub.added, from: 'public', hasMore: false, page: 1 };
    }
  }
  return {
    added: 0,
    from: api.scanned > 0 ? 'api' : 'none',
    hasMore: api.hasMore,
    page: api.page,
  };
}

function editorTypeForCategory(category: string | undefined): StudioEditorType {
  if (category === 'logo') return 'logo';
  if (category === 'product') return 'product_card';
  return 'banner';
}

function studioTwinKey(title: string, width: number, height: number): string {
  return `${String(title || '').trim().toLowerCase()}|${width}x${height}`;
}

async function listAllStudioDesignRows(storeId: string) {
  const rows: Awaited<ReturnType<typeof listStudioDesignsPaged>>['data'] = [];
  let page = 1;
  let hasMore = true;
  while (hasMore && page <= 4) {
    const result = await withTimeout(
      listStudioDesignsPaged(storeId, undefined, { page, perPage: 50 }),
      12_000,
      'STUDIO_LIST',
    );
    rows.push(...result.data);
    hasMore = Boolean(result.meta.has_more);
    page += 1;
  }
  return rows;
}

/** Pull MySQL studio saves into this browser so Continue designing matches live Hostinger. */
export async function hydrateStudioSavesFromApi(storeId: string): Promise<number> {
  if (!storeId || !isApiEnabled()) return 0;
  const remote = (await listAllStudioDesignRows(storeId)).filter(
    (row) => row.store_id === storeId && !isPptxApiRow(row),
  );
  if (remote.length === 0) return 0;
  const existing = await listMyCanvaTemplates(storeId);
  const byId = new Map(existing.map((row) => [row.id, row]));
  const inputs = remote.map((row) => {
    const already = byId.get(row.id);
    const preview =
      (typeof row.preview_thumb === 'string' && row.preview_thumb) ||
      (typeof row.design_json?.previewDataUrl === 'string' ? String(row.design_json.previewDataUrl) : '') ||
      already?.previewDataUrl;
    return {
      id: row.id,
      storeId,
      category: asCategory(row.category),
      nameEn: row.title || already?.nameEn || 'Design',
      nameAr: row.title || already?.nameAr || 'تصميم',
      width: row.width || already?.width || 1080,
      height: row.height || already?.height || 1080,
      source: 'studio' as const,
      layers: already?.layers?.length ? already.layers : [],
      layerCount: row.layer_count || already?.layerCount,
      previewDataUrl: preview || undefined,
    };
  });
  await saveManyMyCanvaTemplates(storeId, inputs);
  return inputs.length;
}

/** Upload IndexedDB-only studio drafts to MySQL, then drop local twins of server rows. */
export async function syncLocalStudioTemplatesToApi(storeId: string): Promise<number> {
  if (!storeId || !isApiEnabled()) return 0;
  const remote = (await listAllStudioDesignRows(storeId)).filter(
    (row) => row.store_id === storeId && !isPptxApiRow(row),
  );
  const remoteIds = new Set(remote.map((row) => row.id));
  const remoteTwins = new Set(
    remote.map((row) => studioTwinKey(row.title, row.width, row.height)),
  );
  const local = await listMyCanvaTemplates(storeId, 'all', { lean: false });
  let uploaded = 0;
  for (const tpl of local) {
    if (tpl.storeId !== storeId) continue;
    if (tpl.source === 'pptx' || tpl.source === 'master' || tpl.source === 'psd' || tpl.fromMaster) continue;
    if (remoteIds.has(tpl.id)) continue;
    const twin = studioTwinKey(tpl.nameEn || tpl.nameAr, tpl.width, tpl.height);
    if (String(tpl.id).startsWith('mytpl-') && remoteTwins.has(twin)) {
      await deleteMyCanvaTemplate(storeId, tpl.id);
      continue;
    }
    const full = (await getMyCanvaTemplate(storeId, tpl.id)) || tpl;
    if (!full.layers?.length && !full.previewDataUrl) continue;
    const saved = await saveStudioDesign(storeId, {
      id: full.id,
      editor_type: editorTypeForCategory(full.category),
      category: full.category,
      title: full.nameEn || full.nameAr || 'Design',
      width: full.width,
      height: full.height,
      design_json: {
        elements: full.layers || [],
        layers: full.layers || [],
        previewDataUrl: full.previewDataUrl || null,
        source: 'studio',
        width: full.width,
        height: full.height,
      },
      source: 'studio',
    });
    if (saved.id && saved.id !== full.id) {
      await adoptServerStudioDesignId(storeId, full.id, saved.id);
    }
    remoteIds.add(saved.id);
    remoteTwins.add(twin);
    uploaded += 1;
  }
  return uploaded;
}

export async function syncStudioSavesWithApi(storeId: string): Promise<void> {
  if (!storeId) return;
  await hydrateStudioSavesFromApi(storeId).catch(() => 0);
  await syncLocalStudioTemplatesToApi(storeId).catch(() => 0);
  await hydrateStudioSavesFromApi(storeId).catch(() => 0);
}
