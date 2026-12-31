/**
 * Per-store Canva-style designs — Laravel MySQL (not permanent localStorage).
 */

import { apiFetch, isApiEnabled, resolveApiBaseForStore } from '../api/client';

export type StudioEditorType = 'banner' | 'logo' | 'product_card';

export interface StoreStudioDesignRow {
  id: string;
  store_id: string;
  editor_type: StudioEditorType;
  category: string;
  title: string;
  width: number;
  height: number;
  design_json: Record<string, unknown>;
  /** Lean list meta — pack key / thumb path (never full layers) */
  pack_key?: string | null;
  layer_count?: number;
  preview_thumb?: string | null;
  preview_media_id?: string | null;
  source?: string;
  created_at?: string;
  updated_at?: string;
}

export interface StudioDesignsListMeta {
  page: number;
  per_page: number;
  total: number;
  has_more: boolean;
}

export interface StudioDesignsListResult {
  data: StoreStudioDesignRow[];
  meta: StudioDesignsListMeta;
}

export async function listStudioDesigns(
  storeId: string,
  editorType?: StudioEditorType,
  opts?: { page?: number; perPage?: number },
): Promise<StoreStudioDesignRow[]> {
  const result = await listStudioDesignsPaged(storeId, editorType, opts);
  return result.data;
}

/** Paginated lean list — never pulls full design_json layers. */
export async function listStudioDesignsPaged(
  storeId: string,
  editorType?: StudioEditorType,
  opts?: { page?: number; perPage?: number },
): Promise<StudioDesignsListResult> {
  const emptyMeta: StudioDesignsListMeta = {
    page: 1,
    per_page: opts?.perPage ?? 10,
    total: 0,
    has_more: false,
  };
  if (!isApiEnabled()) return { data: [], meta: emptyMeta };
  const page = Math.max(1, opts?.page ?? 1);
  const perPage = Math.min(50, Math.max(1, opts?.perPage ?? 10));
  const qs = new URLSearchParams();
  qs.set('page', String(page));
  qs.set('per_page', String(perPage));
  if (editorType) qs.set('editor_type', editorType);
  const res = await apiFetch<{ data: StoreStudioDesignRow[]; meta?: Partial<StudioDesignsListMeta> }>(
    `/studio-designs?${qs.toString()}`,
    { storeId },
  );
  const data = Array.isArray(res.data) ? res.data : [];
  const meta: StudioDesignsListMeta = {
    page: Number(res.meta?.page ?? page),
    per_page: Number(res.meta?.per_page ?? perPage),
    total: Number(res.meta?.total ?? data.length),
    has_more: Boolean(
      res.meta?.has_more ?? (Number(res.meta?.total ?? 0) > page * perPage),
    ),
  };
  return { data, meta };
}

/** Lean card preview — list omits large data-URL thumbs; this URL streams the saved image. */
export function studioDesignPreviewPath(storeId: string, id: string, updatedAt?: string | null): string {
  const qs = new URLSearchParams();
  qs.set('store_id', storeId);
  if (updatedAt) qs.set('v', updatedAt);
  return `/studio-designs/${encodeURIComponent(id)}/preview?${qs.toString()}`;
}

/** Browser <img> src for a saved-design thumb (data URL, http, or preview path). */
export function studioDesignThumbSrc(storeId: string, thumb?: string | null): string {
  const raw = String(thumb || '').trim();
  if (!raw) return '';
  if (/^(data:|blob:|https?:)/i.test(raw)) return raw;
  const base = resolveApiBaseForStore(storeId).replace(/\/$/, '');
  if (raw.startsWith('/api/')) {
    return base.endsWith('/api') ? `${base.slice(0, -4)}${raw}` : raw;
  }
  if (raw.startsWith('/studio-designs/')) return `${base}${raw}`;
  return raw;
}

export function savedDesignThumb(storeId: string, row: StoreStudioDesignRow): string {
  const listed =
    row.preview_thumb ||
    (typeof row.design_json?.previewDataUrl === 'string' ? String(row.design_json.previewDataUrl) : '');
  const resolved = studioDesignThumbSrc(storeId, listed);
  if (resolved) return resolved;
  if (!storeId || !row.id) return '';
  return studioDesignThumbSrc(storeId, studioDesignPreviewPath(storeId, row.id, row.updated_at));
}

/** Tiny html2canvas captures are not a finished Home card. Preview-route URLs stay lean. */
export function studioThumbNeedsHydrate(thumb?: string | null): boolean {
  const raw = String(thumb || '').trim();
  if (!raw) return true;
  if (raw.startsWith('data:image') && raw.length < 28000) return true;
  return false;
}

export function extractStudioDesignLayers(json?: Record<string, unknown> | null): unknown[] {
  if (!json) return [];
  if (Array.isArray(json.layers) && json.layers.length > 0) return json.layers;
  const pages = Array.isArray(json.pages) ? json.pages : [];
  const page0 = pages[0] && typeof pages[0] === 'object' ? (pages[0] as Record<string, unknown>) : null;
  if (page0 && Array.isArray(page0.layers) && page0.layers.length > 0) return page0.layers;
  if (Array.isArray(json.elements) && json.elements.length > 0) return json.elements;
  return [];
}

/** Full design row (layers included) — Hostinger list may omit layers for size. */
export async function getStudioDesign(
  storeId: string,
  id: string,
): Promise<StoreStudioDesignRow | null> {
  if (!isApiEnabled() || !storeId || !id) return null;
  try {
    const res = await apiFetch<{ data: StoreStudioDesignRow }>(`/studio-designs/${encodeURIComponent(id)}`, {
      storeId,
      timeoutMs: 45_000,
    });
    return res.data ?? null;
  } catch {
    return null;
  }
}

export async function saveStudioDesign(
  storeId: string,
  payload: {
    id?: string;
    editor_type: StudioEditorType;
    category?: string;
    title: string;
    width: number;
    height: number;
    design_json: Record<string, unknown>;
    preview_media_id?: string | null;
    source?: string;
  },
): Promise<StoreStudioDesignRow> {
  if (!isApiEnabled()) {
    throw new Error('API_DISABLED');
  }
  const serverId = String(payload.id || '');
  if (serverId.startsWith('dsd-')) {
    const res = await apiFetch<{ data: StoreStudioDesignRow }>(`/studio-designs/${serverId}`, {
      method: 'PUT',
      storeId,
      body: {
        title: payload.title,
        width: payload.width,
        height: payload.height,
        design_json: payload.design_json,
        preview_media_id: payload.preview_media_id,
      },
    });
    if (!res.data) throw new Error('SAVE_FAILED');
    return mergeSavedStudioRow(storeId, payload, res.data);
  }
  const res = await apiFetch<{ data: StoreStudioDesignRow }>('/studio-designs', {
    method: 'POST',
    storeId,
    body: {
      id: payload.id,
      editor_type: payload.editor_type,
      category: payload.category,
      title: payload.title,
      width: payload.width,
      height: payload.height,
      design_json: payload.design_json,
      preview_media_id: payload.preview_media_id,
      source: payload.source || 'studio',
    },
  });
  if (!res.data) throw new Error('SAVE_FAILED');
  return mergeSavedStudioRow(storeId, payload, res.data);
}

function mergeSavedStudioRow(
  storeId: string,
  payload: {
    editor_type: StudioEditorType;
    category?: string;
    title: string;
    width: number;
    height: number;
    design_json: Record<string, unknown>;
    source?: string;
  },
  row: StoreStudioDesignRow,
): StoreStudioDesignRow {
  const preview =
    typeof payload.design_json.previewDataUrl === 'string' ? payload.design_json.previewDataUrl : row.preview_thumb;
  return {
    ...row,
    store_id: row.store_id || storeId,
    editor_type: payload.editor_type || row.editor_type,
    category: payload.category || row.category || 'social',
    title: payload.title || row.title,
    width: payload.width || row.width,
    height: payload.height || row.height,
    design_json: payload.design_json || row.design_json || {},
    preview_thumb: preview || row.preview_thumb || null,
    source: payload.source || row.source,
  };
}

export async function deleteStudioDesign(storeId: string, id: string): Promise<void> {
  if (!isApiEnabled()) return;
  await apiFetch(`/studio-designs/${id}`, { method: 'DELETE', storeId });
}

export interface DailyTemplatePick {
  date: string;
  category: string;
  template_ids: string[];
  seed: string;
  store_id: string;
}

export async function fetchDailyDesignTemplates(
  storeId: string,
  category: 'banner' | 'logo' | 'product' | 'social' | 'category',
): Promise<DailyTemplatePick | null> {
  if (!isApiEnabled()) return null;
  const qs = new URLSearchParams({ category });
  const res = await apiFetch<{ data: DailyTemplatePick }>(`/design-templates/daily?${qs}`, { storeId });
  return res.data ?? null;
}
