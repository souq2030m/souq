/**
 * Lean public pack index (`/pptx-studio-pack/index.json`) — real bg + preview layers
 * for Canva home thumbnails without downloading multi‑MB design_json.
 */

import { optimizeHomeThumb, renderLayersToCompositeThumb } from './canvaStudioPreview';
import {
  cleanRawTitle,
  hasArabicChars,
  inferPackKeyFromTemplate,
  resolveDesignTitle,
} from './canvaTemplateTitles';

export type PptxPackPreviewLayer = {
  type?: string;
  text?: string;
  imageUrl?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fontSize?: number;
  fontColor?: string;
  bgColor?: string;
  borderRadius?: number;
  isBold?: boolean;
  isItalic?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  opacity?: number;
};

export type PptxPackIndexItem = {
  id?: string;
  packKey: string;
  nameEn: string;
  nameAr: string;
  width: number;
  height: number;
  layerCount?: number;
  bgUrl?: string;
  previewUrl?: string;
  previewLayers?: PptxPackPreviewLayer[];
  category?: string;
  file?: string;
};

type PackIndexFile = {
  items?: PptxPackIndexItem[];
};

const PACK_INDEX_URL = '/pptx-studio-pack/index.json';

export type PptxPackFilePayload = {
  packKey: string;
  name?: string;
  nameEn?: string;
  nameAr?: string;
  width: number;
  height: number;
  category?: string;
  layers: PptxPackPreviewLayer[];
  previewDataUrl?: string;
};

let indexPromise: Promise<PptxPackIndexItem[]> | null = null;
let indexCache: PptxPackIndexItem[] = [];
const compositeCache = new Map<string, string>();

function norm(s: string): string {
  return cleanRawTitle(String(s || ''))
    .toLowerCase()
    .replace(/[_\s]+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

async function fetchIndex(bust = false): Promise<PptxPackIndexItem[]> {
  if (typeof fetch === 'undefined') return [];
  try {
    const res = await fetch(`${PACK_INDEX_URL}?v=${bust ? Date.now() : 5}`, {
      cache: bust ? 'no-store' : 'force-cache',
    });
    if (!res.ok) return [];
    const json = (await res.json()) as PackIndexFile;
    const items = Array.isArray(json.items) ? json.items : [];
    return items
      .filter((it) => it && (it.packKey || it.nameEn || it.nameAr))
      .map((it) => ({
        ...it,
        packKey: String(it.packKey || ''),
        nameEn: String(it.nameEn || it.packKey || ''),
        nameAr: String(it.nameAr || it.nameEn || it.packKey || ''),
        width: Number(it.width) || 1080,
        height: Number(it.height) || 1080,
        bgUrl: typeof it.bgUrl === 'string' ? it.bgUrl : undefined,
        previewUrl: typeof it.previewUrl === 'string' ? it.previewUrl : undefined,
        previewLayers: Array.isArray(it.previewLayers) ? it.previewLayers : [],
      }));
  } catch {
    return [];
  }
}

/** Full editable pack JSON (layers + images) — lean deploy keeps these under /templates/. */
export async function fetchPptxPackJson(packKey: string, fileHint?: string): Promise<PptxPackFilePayload | null> {
  if (!packKey || typeof fetch === 'undefined') return null;
  const file = fileHint || `${packKey}.json`;
  const paths = file.includes('/')
    ? [`/pptx-studio-pack/${file}`, `/pptx-studio-pack/templates/${packKey}.json`]
    : [`/pptx-studio-pack/templates/${file}`, `/pptx-studio-pack/${file}`];
  for (const p of paths) {
    try {
      const res = await fetch(`${p}?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) continue;
      const json = (await res.json()) as PptxPackFilePayload;
      if (json && Array.isArray(json.layers) && json.layers.length > 0) return json;
    } catch {
      /* try next path */
    }
  }
  return null;
}

/** Load once — shared by Canva home + hydrate. */
export function loadPptxPackIndex(force = false): Promise<PptxPackIndexItem[]> {
  if (!force && indexCache.length) return Promise.resolve(indexCache);
  if (!force && indexPromise) return indexPromise;
  indexPromise = fetchIndex(force).then((items) => {
    indexCache = items;
    return items;
  });
  return indexPromise;
}

export function matchPptxPackIndexItem(tpl: {
  id?: string;
  packKey?: string;
  nameEn?: string;
  nameAr?: string;
  title?: string;
  previewDataUrl?: string;
}): PptxPackIndexItem | undefined {
  if (!indexCache.length) return undefined;
  const packKey = inferPackKeyFromTemplate(tpl) || String(tpl.packKey || '').trim();
  if (packKey) {
    const byKey = indexCache.find((it) => it.packKey === packKey || norm(it.packKey) === norm(packKey));
    if (byKey) return byKey;
  }

  const candidates = [
    tpl.nameEn,
    tpl.nameAr,
    tpl.title,
    packKey,
    resolveDesignTitle(
      { nameEn: tpl.nameEn, nameAr: tpl.nameAr, title: tpl.title, packKey: packKey || tpl.packKey, id: tpl.id },
      false,
    ),
    resolveDesignTitle(
      { nameEn: tpl.nameEn, nameAr: tpl.nameAr, title: tpl.title, packKey: packKey || tpl.packKey, id: tpl.id },
      true,
    ),
  ]
    .map((s) => norm(String(s || '')))
    .filter(Boolean);

  for (const c of candidates) {
    const hit = indexCache.find(
      (it) =>
        norm(it.packKey) === c ||
        norm(it.nameEn) === c ||
        norm(it.nameAr) === c ||
        norm(it.nameEn).includes(c) ||
        c.includes(norm(it.nameEn)) ||
        norm(resolveDesignTitle({ packKey: it.packKey, nameEn: it.nameEn, nameAr: it.nameAr }, false)) === c,
    );
    if (hit) return hit;
  }

  // Arabic title stored raw on API row
  const rawAr = String(tpl.nameAr || tpl.title || '');
  if (hasArabicChars(rawAr)) {
    const dashed = rawAr.trim().replace(/[_\s]+/g, '-');
    const hit = indexCache.find((it) => it.packKey === dashed || it.nameAr === rawAr.trim());
    if (hit) return hit;
  }

  return undefined;
}

/**
 * Prefer real background artwork, then composite data thumbs, then SVG wireframe.
 * Never invent commerce metrics — only pack assets.
 */
export function resolvePackThumbUrl(tpl: {
  id?: string;
  packKey?: string;
  nameEn?: string;
  nameAr?: string;
  title?: string;
  previewDataUrl?: string;
  source?: string;
}): string | undefined {
  const prev = tpl.previewDataUrl;
  const item = matchPptxPackIndexItem(tpl);
  const id = String(tpl.id || '');
  const isPack =
    tpl.source === 'pptx' ||
    tpl.source === 'master' ||
    Boolean(item) ||
    id.startsWith('mytpl-pptx-') ||
    id.startsWith('dsd-pptx-');

  // Home / For you: always prefer index ASCII bgUrl (pack-bg-*) over legacy Arabic image paths
  if (isPack && item?.bgUrl) {
    if (!prev || !prev.startsWith('data:image/')) return item.bgUrl;
    if (prev.length < 180_000) return item.bgUrl;
  }

  // Studio Continue: sharp merchant composite wins
  if (prev && prev.startsWith('data:image/')) return prev;

  // Pack artwork when no saved composite yet (fixes blank SVG wireframes)
  if (item?.bgUrl) return item.bgUrl;

  if (prev) {
    // Legacy Arabic / non pack-bg image paths → rewrite via index when possible
    if (prev.includes('/pptx-studio-pack/images/')) {
      if (/\/pptx-studio-pack\/images\/pack-bg-\d+\./i.test(prev)) return prev;
      // Prefer matched ASCII bg; never keep broken Arabic basenames on live Hostinger
      if (item?.bgUrl) return item.bgUrl;
      return undefined;
    }
    if (prev.startsWith('http') && !prev.includes('/pptx-studio-pack/previews/')) return prev;
    if (prev.startsWith('/') && !prev.includes('/pptx-studio-pack/previews/')) return prev;
  }

  if (item?.previewUrl) return item.previewUrl;
  if (prev) return prev;
  return undefined;
}

/** Canvas composite: bg artwork + text/shapes from lean previewLayers. */
export async function renderPackIndexCompositeThumb(
  item: PptxPackIndexItem,
): Promise<string | undefined> {
  const cacheKey = item.packKey || item.id || item.nameEn;
  if (cacheKey && compositeCache.has(cacheKey)) return compositeCache.get(cacheKey);

  const layers: PptxPackPreviewLayer[] = [];
  if (item.bgUrl) {
    layers.push({
      type: 'image',
      imageUrl: item.bgUrl,
      x: (item.width || 1080) / 2,
      y: (item.height || 1080) / 2,
      width: item.width || 1080,
      height: item.height || 1080,
      opacity: 1,
    });
  }
  if (item.previewLayers?.length) {
    layers.push(...item.previewLayers);
  }
  if (!layers.length) {
    return item.bgUrl || item.previewUrl;
  }

  const thumb = await renderLayersToCompositeThumb(
    layers,
    item.width || 1080,
    item.height || 1080,
  );
  const optimized = thumb ? await optimizeHomeThumb(thumb) : item.bgUrl || item.previewUrl;
  if (cacheKey && optimized) compositeCache.set(cacheKey, optimized);
  return optimized;
}
