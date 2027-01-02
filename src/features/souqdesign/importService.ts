/**
 * SouqDesign Universal Design Importer (Local + Google Drive + Direct URL).
 * Supports:
 * - PowerPoint / Canva / Google Slides (.pptx) — full multi-slide editable layers
 * - OpenDocument Presentations (.odp) — editable slides, text & embedded images
 * - Photoshop (.psd / .psb) — editable text & raster layers
 * - Vector SVG (.svg) — exact canvas dimensions & crisp vector layer
 * - Raster Images (.png, .jpg, .jpeg, .webp, .gif, .bmp, .avif, .ico, .jfif)
 * - SouqDesign JSON (.json) — full pages & layers
 * - ZIP Archives (.zip) — auto-extracts first supported design file inside
 * - Google Drive OAuth file browser + Google Slides export + public Drive share links
 */

import { getAuthToken } from '../../auth/session';
import { importPptxFile, isLegacyPptFile, isPptxFile } from '../../services/canvaPptImport';
import { importPsdFile, isPsdFile, type ImportedStudioLayer } from '../../services/canvaPsdImport';
import { resolveApiBaseForStore } from '../../api/client';
import { getAuthToken } from '../../auth/session';
import { getStoredGoogleClientId, mapGoogleConnectError } from '../../utils/googleRealAuth';
import type { SouqDesignJson, SouqDesignLayer, SouqDesignPageState } from './types';

export const SUPPORTED_IMPORT_ACCEPT =
  '.pptx,.ppt,.odp,.psd,.psb,.json,.svg,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,.ico,.jfif,.zip,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.oasis.opendocument.presentation,image/*,application/json,application/zip';

export interface NormalizedImportResult {
  title: string;
  width: number;
  height: number;
  category: string;
  sourceFormat: 'pptx' | 'odp' | 'psd' | 'svg' | 'image' | 'json';
  pages: SouqDesignPageState[];
  previewDataUrl: string | null;
  designJsonPatch?: Partial<SouqDesignJson>;
}

export interface GoogleDriveItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  iconLink?: string;
  thumbnailLink?: string;
}

const DRIVE_TOKEN_KEY = 'souqdesign:gdrive_token';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

const DRIVE_GOOGLE_SLIDES_MIME = 'application/vnd.google-apps.presentation';
const DRIVE_GOOGLE_DRAWING_MIME = 'application/vnd.google-apps.drawing';
const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

function makePageId(idx: number): string {
  return `pg-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function mapImportedLayer(l: ImportedStudioLayer): SouqDesignLayer {
  return {
    id: l.id,
    type: l.type,
    text: l.text,
    x: l.x,
    y: l.y,
    width: l.width,
    height: l.height,
    fontSize: l.fontSize,
    fontColor: l.fontColor,
    bgColor: l.bgColor,
    isBold: l.isBold,
    isItalic: l.isItalic,
    fontWeight: l.fontWeight,
    textAlign: l.textAlign,
    verticalAlign: l.verticalAlign,
    lineHeight: l.lineHeight,
    letterSpacing: l.letterSpacing,
    rotation: l.rotation,
    flipX: l.flipX,
    flipY: l.flipY,
    opacity: l.opacity,
    imageUrl: l.imageUrl,
    fontFamily: l.fontFamily,
    locked: l.locked,
    fromPptx: true,
  };
}

function uint8ToBase64(bytes: Uint8Array): string {
  const Buf = (globalThis as { Buffer?: { from: (b: Uint8Array) => { toString: (e: string) => string } } }).Buffer;
  if (Buf) return Buf.from(bytes).toString('base64');
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    const sub = bytes.subarray(i, Math.min(i + chunk, bytes.length));
    binary += String.fromCharCode.apply(null, sub as unknown as number[]);
  }
  return btoa(binary);
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseCssLengthToPx(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const m = raw.trim().match(/^(-?\d+(?:\.\d+)?)(cm|mm|in|pt|px)?$/i);
  if (!m) return fallback;
  const val = Number(m[1]);
  const unit = (m[2] || 'px').toLowerCase();
  if (!Number.isFinite(val)) return fallback;
  if (unit === 'cm') return Math.round((val / 2.54) * 96);
  if (unit === 'mm') return Math.round((val / 25.4) * 96);
  if (unit === 'in') return Math.round(val * 96);
  if (unit === 'pt') return Math.round(val * (96 / 72));
  return Math.round(val);
}

async function loadJSZip() {
  const mod = (await import('jszip')) as {
    default?: new () => { loadAsync: (data: ArrayBuffer | Uint8Array) => Promise<import('jszip')> };
    loadAsync?: (data: ArrayBuffer | Uint8Array) => Promise<import('jszip')>;
  };
  if (typeof mod.loadAsync === 'function') return { loadAsync: mod.loadAsync.bind(mod) };
  if (typeof mod.default === 'function') return new mod.default();
  throw new Error('ZIP_LOADER_UNAVAILABLE');
}

/** Parse OpenDocument Presentation (.odp) into multi-slide editable studio pages. */
export async function importOdpFile(file: File): Promise<NormalizedImportResult> {
  const loader = await loadJSZip();
  const zip = await loader.loadAsync(await file.arrayBuffer());
  const contentXml = await zip.file('content.xml')?.async('string');
  if (!contentXml) throw new Error('ODP_INVALID');
  const stylesXml = (await zip.file('styles.xml')?.async('string')) || '';

  // Page size from styles.xml fo:page-width / fo:page-height
  const pwMatch = stylesXml.match(/fo:page-width="([^"]+)"/i)?.[1];
  const phMatch = stylesXml.match(/fo:page-height="([^"]+)"/i)?.[1];
  const width = Math.max(480, parseCssLengthToPx(pwMatch, 1280));
  const height = Math.max(360, parseCssLengthToPx(phMatch, 720));

  const pages: SouqDesignPageState[] = [];
  const pageRe = /<draw:page\b[^>]*>([\s\S]*?)<\/draw:page>/gi;
  let pm: RegExpExecArray | null;
  let slideIdx = 0;

  while ((pm = pageRe.exec(contentXml)) && slideIdx < 30) {
    const pageBody = pm[1] || '';
    const layers: SouqDesignLayer[] = [];
    const frameRe = /<draw:frame\b([^>]*)>([\s\S]*?)<\/draw:frame>/gi;
    let fm: RegExpExecArray | null;
    while ((fm = frameRe.exec(pageBody)) && layers.length < 120) {
      const attrs = fm[1] || '';
      const inner = fm[2] || '';
      const x = parseCssLengthToPx(attrs.match(/svg:x="([^"]+)"/i)?.[1], 40);
      const y = parseCssLengthToPx(attrs.match(/svg:y="([^"]+)"/i)?.[1], 40);
      const w = Math.max(24, parseCssLengthToPx(attrs.match(/svg:width="([^"]+)"/i)?.[1], 320));
      const h = Math.max(24, parseCssLengthToPx(attrs.match(/svg:height="([^"]+)"/i)?.[1], 80));

      const imgHref = inner.match(/<draw:image[^>]*xlink:href="([^"]+)"/i)?.[1];
      if (imgHref) {
        const cleanHref = imgHref.replace(/^\.\//, '');
        const f = zip.file(cleanHref);
        if (f) {
          const bytes = await f.async('uint8array');
          const lower = cleanHref.toLowerCase();
          const mime = lower.endsWith('.jpg') || lower.endsWith('.jpeg')
            ? 'image/jpeg'
            : lower.endsWith('.webp')
              ? 'image/webp'
              : lower.endsWith('.svg')
                ? 'image/svg+xml'
                : 'image/png';
          layers.push({
            id: uid('img'),
            type: 'image',
            text: cleanHref.split('/').pop() || 'Image',
            imageUrl: `data:${mime};base64,${uint8ToBase64(bytes)}`,
            x: Math.round(x + w / 2),
            y: Math.round(y + h / 2),
            width: w,
            height: h,
            fontSize: 16,
            fontColor: '#0f172a',
            opacity: 1,
            fromPptx: true,
          });
          continue;
        }
      }

      const paragraphs: string[] = [];
      const pRe = /<text:p\b[^>]*>([\s\S]*?)<\/text:p>/gi;
      let pMatch: RegExpExecArray | null;
      while ((pMatch = pRe.exec(inner))) {
        const stripped = decodeXmlEntities(pMatch[1].replace(/<[^>]+>/g, '')).trim();
        if (stripped) paragraphs.push(stripped);
      }
      const text = paragraphs.join('\n').trim();
      if (text) {
        layers.push({
          id: uid('txt'),
          type: slideIdx === 0 && layers.length === 0 ? 'headline' : 'custom_text',
          text,
          x: Math.round(x + w / 2),
          y: Math.round(y + h / 2),
          width: w,
          height: h,
          fontSize: layers.length === 0 ? 44 : 26,
          fontColor: '#111827',
          isBold: layers.length === 0,
          textAlign: 'center',
          verticalAlign: 'middle',
          lineHeight: 1.2,
          opacity: 1,
          fromPptx: true,
        });
      }
    }

    if (layers.length > 0) {
      const firstText = layers.find((l) => l.text && !l.imageUrl)?.text?.split('\n')[0] || `Slide ${slideIdx + 1}`;
      pages.push({
        id: makePageId(slideIdx),
        title: firstText.slice(0, 48),
        headline: firstText.slice(0, 80),
        subline: '',
        imageUrl: layers.find((l) => l.imageUrl)?.imageUrl || '',
        originalImageUrl: layers.find((l) => l.imageUrl)?.imageUrl || '',
        gradient: ['#ffffff', '#f8fafc'],
        layers,
        overlayText: false,
        showPptxLayers: true,
        hidden: false,
        locked: false,
      });
      slideIdx += 1;
    }
  }

  if (pages.length === 0) throw new Error('ODP_NO_LAYERS');
  const title = file.name.replace(/\.odp$/i, '') || 'Imported Presentation';
  return {
    title,
    width,
    height,
    category: 'social',
    sourceFormat: 'odp',
    pages,
    previewDataUrl: pages[0].imageUrl || null,
  };
}

/** Parse SVG file into exact-dimension editable vector layer. */
async function importSvgFile(file: File): Promise<NormalizedImportResult> {
  const svgText = await file.text();
  if (!/<svg\b/i.test(svgText)) throw new Error('SVG_INVALID');

  let width = 1080;
  let height = 1080;
  const vb = svgText.match(/\bviewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (vb) {
    const vw = Number(vb[1]);
    const vh = Number(vb[2]);
    if (vw > 0 && vh > 0) {
      width = Math.max(240, Math.min(2400, Math.round(vw)));
      height = Math.max(240, Math.min(2400, Math.round(vh)));
    }
  } else {
    const wAttr = svgText.match(/<svg[^>]*\bwidth=["']([^"']+)["']/i)?.[1];
    const hAttr = svgText.match(/<svg[^>]*\bheight=["']([^"']+)["']/i)?.[1];
    const pw = parseCssLengthToPx(wAttr, 0);
    const ph = parseCssLengthToPx(hAttr, 0);
    if (pw > 0 && ph > 0) {
      width = Math.max(240, Math.min(2400, pw));
      height = Math.max(240, Math.min(2400, ph));
    }
  }

  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
  const title = file.name.replace(/\.svg$/i, '') || 'Imported Vector';
  const layer: SouqDesignLayer = {
    id: uid('svg'),
    type: 'image',
    text: title,
    imageUrl: dataUrl,
    originalImageUrl: dataUrl,
    imageFit: 'contain',
    x: Math.round(width / 2),
    y: Math.round(height / 2),
    width,
    height,
    fontSize: 16,
    fontColor: '#0f172a',
    opacity: 1,
    fromPptx: true,
  };

  return {
    title,
    width,
    height,
    category: 'logo',
    sourceFormat: 'svg',
    previewDataUrl: dataUrl,
    pages: [
      {
        id: makePageId(0),
        title,
        headline: title,
        subline: '',
        imageUrl: dataUrl,
        originalImageUrl: dataUrl,
        gradient: ['#ffffff', '#f8fafc'],
        layers: [layer],
        overlayText: false,
        showPptxLayers: true,
        hidden: false,
        locked: false,
      },
    ],
  };
}

/** Parse raster image into full-canvas editable layer matching natural dimensions. */
async function importRasterFile(file: File): Promise<NormalizedImportResult> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('IMAGE_READ_FAIL'));
    reader.readAsDataURL(file);
  });

  let width = 1080;
  let height = 1080;
  if (typeof Image !== 'undefined') {
    try {
      const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth || 1080, h: img.naturalHeight || 1080 });
        img.onerror = () => reject(new Error('IMAGE_LOAD_FAIL'));
        img.src = dataUrl;
      });
      // Keep aspect ratio and clamp canvas max edge to 2400px for crisp fast rendering
      const maxEdge = Math.max(dims.w, dims.h);
      const scale = maxEdge > 2400 ? 2400 / maxEdge : 1;
      width = Math.max(240, Math.round(dims.w * scale));
      height = Math.max(240, Math.round(dims.h * scale));
    } catch {
      /* fallback 1080x1080 */
    }
  }

  const title = file.name.replace(/\.[^.]+$/, '') || 'Imported Image';
  const layer: SouqDesignLayer = {
    id: uid('img'),
    type: 'image',
    text: title,
    imageUrl: dataUrl,
    originalImageUrl: dataUrl,
    imageFit: 'contain',
    x: Math.round(width / 2),
    y: Math.round(height / 2),
    width,
    height,
    fontSize: 16,
    fontColor: '#0f172a',
    opacity: 1,
    fromPptx: true,
  };

  return {
    title,
    width,
    height,
    category: width >= 1400 && height <= 750 ? 'banner' : 'social',
    sourceFormat: 'image',
    previewDataUrl: dataUrl,
    pages: [
      {
        id: makePageId(0),
        title,
        headline: title,
        subline: '',
        imageUrl: dataUrl,
        originalImageUrl: dataUrl,
        gradient: ['#ffffff', '#f8fafc'],
        layers: [layer],
        overlayText: false,
        showPptxLayers: true,
        hidden: false,
        locked: false,
      },
    ],
  };
}

/** Extract the first supported design file from a ZIP archive (or detect if the ZIP itself is a PPTX/ODP). */
async function extractSupportedFileFromZip(file: File): Promise<File> {
  const loader = await loadJSZip();
  const zip = await loader.loadAsync(await file.arrayBuffer());
  const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir && !n.startsWith('__MACOSX/'));

  // If this ZIP is actually a renamed PPTX or ODP, return it with the proper extension
  if (names.some((n) => /^ppt\/presentation\.xml$/i.test(n))) {
    const base = file.name.replace(/\.zip$/i, '') || 'presentation';
    return new File([await file.arrayBuffer()], `${base}.pptx`, { type: PPTX_MIME });
  }
  if (names.includes('content.xml') && names.includes('mimetype')) {
    const mimeTxt = (await zip.file('mimetype')?.async('string')) || '';
    if (mimeTxt.includes('opendocument.presentation')) {
      const base = file.name.replace(/\.zip$/i, '') || 'presentation';
      return new File([await file.arrayBuffer()], `${base}.odp`, {
        type: 'application/vnd.oasis.opendocument.presentation',
      });
    }
  }

  // Priority order: pptx > odp > psd > json > svg > png/jpg/webp
  const priority = [/\.pptx$/i, /\.odp$/i, /\.psd$/i, /\.json$/i, /\.svg$/i, /\.(png|jpe?g|webp|gif|bmp|avif)$/i];
  for (const re of priority) {
    const hit = names.find((n) => re.test(n));
    if (hit) {
      const f = zip.file(hit);
      if (!f) continue;
      const bytes = await f.async('arraybuffer');
      const leaf = hit.split('/').pop() || 'imported';
      return new File([bytes], leaf);
    }
  }
  throw new Error('ZIP_NO_SUPPORTED_FILE');
}

/**
 * Inspect magic bytes & headers to assign a real filename + extension when downloading
 * from Google Drive or remote links without clear file extensions.
 */
export async function detectAndWrapRemoteBlob(
  blob: Blob,
  hintFilename: string,
  contentType: string,
): Promise<File> {
  const buf = await blob.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 64));
  const asciiHead = new TextDecoder('utf-8', { fatal: false }).decode(head).trimStart();

  // Reject HTML error pages (e.g. private Google Drive login screen)
  if (/^<!doctype\s+html|^<html\b/i.test(asciiHead) || /text\/html/i.test(contentType)) {
    throw new Error('DRIVE_LINK_PRIVATE_OR_HTML');
  }

  let ext = '';
  let mime = contentType.split(';')[0].trim();

  // Magic byte detection
  if (head[0] === 0x50 && head[1] === 0x4b && (head[2] === 0x03 || head[2] === 0x05)) {
    // ZIP container — check if PPTX, ODP, or generic ZIP
    try {
      const loader = await loadJSZip();
      const zip = await loader.loadAsync(buf);
      const keys = Object.keys(zip.files);
      if (keys.some((k) => /^ppt\/presentation\.xml$/i.test(k))) {
        ext = '.pptx';
        mime = PPTX_MIME;
      } else if (keys.includes('content.xml') && keys.includes('mimetype')) {
        ext = '.odp';
        mime = 'application/vnd.oasis.opendocument.presentation';
      } else {
        ext = '.zip';
        mime = 'application/zip';
      }
    } catch {
      ext = '.zip';
      mime = 'application/zip';
    }
  } else if (head[0] === 0x38 && head[1] === 0x42 && head[2] === 0x50 && head[3] === 0x53) {
    ext = '.psd';
    mime = 'image/vnd.adobe.photoshop';
  } else if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) {
    ext = '.png';
    mime = 'image/png';
  } else if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
    ext = '.jpg';
    mime = 'image/jpeg';
  } else if (asciiHead.startsWith('RIFF') && asciiHead.includes('WEBP')) {
    ext = '.webp';
    mime = 'image/webp';
  } else if (asciiHead.startsWith('GIF8')) {
    ext = '.gif';
    mime = 'image/gif';
  } else if (/^<\?xml|^<svg\b/i.test(asciiHead) && asciiHead.toLowerCase().includes('<svg')) {
    ext = '.svg';
    mime = 'image/svg+xml';
  } else if (asciiHead.startsWith('{') || asciiHead.startsWith('[')) {
    ext = '.json';
    mime = 'application/json';
  } else if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) {
    throw new Error('PPT_LEGACY');
  }

  let safeName = (hintFilename || 'imported-design').replace(/[\\/:*?"<>|]/g, '_').trim() || 'imported-design';
  if (ext && !safeName.toLowerCase().endsWith(ext)) {
    // Strip wrong/missing extension if detected magic differs
    safeName = safeName.replace(/\.(bin|download|tmp)$/i, '');
    if (!/\.[a-z0-9]{2,5}$/i.test(safeName) || ext === '.pptx' || ext === '.odp' || ext === '.psd') {
      safeName = `${safeName.replace(/\.[^.]+$/, '')}${ext}`;
    }
  }

  return new File([buf], safeName, { type: mime || 'application/octet-stream' });
}

/**
 * Universal local/downloaded File → NormalizedImportResult (pages + editable layers).
 */
export async function importDesignFromFile(inputFile: File): Promise<NormalizedImportResult> {
  const lower0 = inputFile.name.toLowerCase();
  if (lower0.endsWith('.rar')) throw new Error('RAR_UNSUPPORTED');
  if (isLegacyPptFile(inputFile) && !isPptxFile(inputFile)) throw new Error('PPT_LEGACY');

  const file = lower0.endsWith('.zip') ? await extractSupportedFileFromZip(inputFile) : inputFile;
  const lower = file.name.toLowerCase();

  // 1) PowerPoint / Canva / Google Slides (.pptx)
  if (isPptxFile(file)) {
    const imported = await importPptxFile(file);
    const slides = imported.slides && imported.slides.length > 0
      ? imported.slides
      : [{ title: imported.name, layers: imported.layers, previewDataUrl: imported.previewDataUrl }];

    const pages: SouqDesignPageState[] = slides.map((s, idx) => {
      const mapped = s.layers.map(mapImportedLayer);
      const slidePreview = s.previewDataUrl || mapped.find((l) => l.imageUrl)?.imageUrl || '';
      const firstText = mapped.find((l) => l.text && !l.imageUrl)?.text || '';
      return {
        id: makePageId(idx),
        title: s.title || `${imported.name} · ${idx + 1}`,
        headline: firstText.slice(0, 80),
        subline: '',
        imageUrl: slidePreview,
        originalImageUrl: slidePreview,
        gradient: ['#ffffff', '#f8fafc'],
        layers: mapped,
        overlayText: false,
        showPptxLayers: true,
        hidden: false,
        locked: false,
      };
    });

    return {
      title: imported.name || file.name.replace(/\.pptx$/i, ''),
      width: imported.width || 1080,
      height: imported.height || 1080,
      category: imported.categoryHint || 'social',
      sourceFormat: 'pptx',
      pages,
      previewDataUrl: imported.previewDataUrl || pages[0]?.imageUrl || null,
    };
  }

  // 2) OpenDocument Presentation (.odp)
  if (lower.endsWith('.odp') || file.type === 'application/vnd.oasis.opendocument.presentation') {
    return importOdpFile(file);
  }

  // 3) Photoshop (.psd / .psb)
  if (isPsdFile(file) || lower.endsWith('.psb')) {
    const imported = await importPsdFile(file);
    const mapped = imported.layers.map(mapImportedLayer);
    const preview = imported.previewDataUrl || mapped.find((l) => l.imageUrl)?.imageUrl || null;
    return {
      title: imported.name || file.name.replace(/\.(psd|psb)$/i, ''),
      width: imported.width || 1080,
      height: imported.height || 1080,
      category: imported.categoryHint || 'social',
      sourceFormat: 'psd',
      previewDataUrl: preview,
      pages: [
        {
          id: makePageId(0),
          title: imported.name || 'PSD',
          headline: mapped.find((l) => l.text && !l.imageUrl)?.text || '',
          subline: '',
          imageUrl: preview || '',
          originalImageUrl: preview || '',
          gradient: ['#ffffff', '#f8fafc'],
          layers: mapped,
          overlayText: false,
          showPptxLayers: true,
          hidden: false,
          locked: false,
        },
      ],
    };
  }

  // 4) SouqDesign JSON (.json)
  if (lower.endsWith('.json') || file.type === 'application/json') {
    const parsed = JSON.parse(await file.text()) as Partial<SouqDesignJson>;
    const w = Number(parsed.width) || 1080;
    const h = Number(parsed.height) || 1349;
    const title = file.name.replace(/\.json$/i, '') || 'Imported Design';
    const pages: SouqDesignPageState[] =
      Array.isArray(parsed.pages) && parsed.pages.length > 0
        ? parsed.pages
        : [
            {
              id: makePageId(0),
              title,
              headline: parsed.headline || '',
              subline: parsed.subline || '',
              imageUrl: parsed.imageUrl || '',
              originalImageUrl: parsed.imageUrl || '',
              gradient: parsed.gradient || ['#ffffff', '#f8fafc'],
              layers: Array.isArray(parsed.layers) ? parsed.layers : [],
              overlayText: !parsed.imageUrl && !(Array.isArray(parsed.layers) && parsed.layers.length > 0),
              showPptxLayers: Array.isArray(parsed.layers) && parsed.layers.length > 0,
              hidden: false,
              locked: false,
            },
          ];
    return {
      title,
      width: w,
      height: h,
      category: 'social',
      sourceFormat: 'json',
      pages,
      previewDataUrl: parsed.previewDataUrl || parsed.imageUrl || pages[0]?.imageUrl || null,
      designJsonPatch: parsed,
    };
  }

  // 5) Vector SVG (.svg)
  if (lower.endsWith('.svg') || file.type === 'image/svg+xml') {
    return importSvgFile(file);
  }

  // 6) All raster image formats
  if (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp|avif|ico|jfif)$/i.test(lower)
  ) {
    return importRasterFile(file);
  }

  throw new Error('UNSUPPORTED_FILE');
}

/**
 * Normalize Google Drive, Google Slides, Google Drawings, Dropbox, or direct HTTPS URLs
 * into a downloadable URL + suggested filename.
 */
export function normalizeImportUrl(rawUrl: string): {
  downloadUrl: string;
  filenameHint: string;
  isGoogleDrive: boolean;
  isGoogleSlides: boolean;
} {
  const clean = rawUrl.trim();
  if (!/^https?:\/\//i.test(clean)) {
    throw new Error('INVALID_URL');
  }

  // Google Slides: https://docs.google.com/presentation/d/{ID}/edit...
  const slidesMatch = clean.match(/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/i);
  if (slidesMatch?.[1]) {
    const id = slidesMatch[1];
    return {
      downloadUrl: `https://docs.google.com/presentation/d/${id}/export/pptx`,
      filenameHint: `google-slides-${id.slice(0, 8)}.pptx`,
      isGoogleDrive: true,
      isGoogleSlides: true,
    };
  }

  // Google Drawings: https://docs.google.com/drawings/d/{ID}/edit...
  const drawMatch = clean.match(/docs\.google\.com\/drawings\/d\/([a-zA-Z0-9_-]+)/i);
  if (drawMatch?.[1]) {
    const id = drawMatch[1];
    return {
      downloadUrl: `https://docs.google.com/drawings/d/${id}/export/svg`,
      filenameHint: `google-drawing-${id.slice(0, 8)}.svg`,
      isGoogleDrive: true,
      isGoogleSlides: false,
    };
  }

  // Google Drive file links (/file/d/ID, /open?id=ID, /uc?id=ID)
  if (/drive\.google\.com/i.test(clean)) {
    if (/\/folders\//i.test(clean)) {
      throw new Error('DRIVE_FOLDER_UNSUPPORTED');
    }
    const id =
      clean.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)?.[1] ||
      clean.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1] ||
      clean.match(/[?&]id=([a-zA-Z0-9_-]+)/)?.[1] ||
      '';
    if (!id) throw new Error('DRIVE_INVALID_LINK');
    return {
      downloadUrl: `https://drive.google.com/uc?export=download&id=${id}`,
      filenameHint: `drive-file-${id.slice(0, 8)}`,
      isGoogleDrive: true,
      isGoogleSlides: false,
    };
  }

  // Dropbox share links → force raw download
  if (/dropbox\.com/i.test(clean)) {
    const u = new URL(clean);
    u.searchParams.set('dl', '1');
    const leaf = decodeURIComponent(u.pathname.split('/').pop() || 'dropbox-file');
    return {
      downloadUrl: u.toString(),
      filenameHint: leaf,
      isGoogleDrive: false,
      isGoogleSlides: false,
    };
  }

  const u = new URL(clean);
  const leaf = decodeURIComponent(u.pathname.split('/').pop() || 'imported-design');
  return {
    downloadUrl: clean,
    filenameHint: leaf,
    isGoogleDrive: false,
    isGoogleSlides: false,
  };
}

/**
 * Download a file from Google Drive share link or any public URL via backend proxy
 * (to bypass browser CORS + handle Google Drive large-file confirm tokens), with direct fetch fallback.
 */
export async function fetchRemoteDesignFile(rawUrl: string): Promise<File> {
  const { downloadUrl, filenameHint, isGoogleDrive } = normalizeImportUrl(rawUrl);

  const apiBase = resolveApiBaseForStore().replace(/\/$/, '') || '/api';

  // 1) Try server proxy first for Google Drive or CORS-protected URLs
  let proxyErr: Error | null = null;
  try {
    const authToken = getAuthToken();
    const liveSanctum =
      Boolean(authToken) &&
      authToken!.includes('|') &&
      !authToken!.startsWith('mock-') &&
      !authToken!.startsWith('clerk-') &&
      !authToken!.startsWith('google-sso-');
    const res = await fetch(`${apiBase}/studio-designs/import-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(liveSanctum ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({ url: downloadUrl }),
    });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      const headerName = res.headers.get('x-imported-filename') || '';
      const blob = await res.blob();
      return await detectAndWrapRemoteBlob(blob, headerName || filenameHint, contentType);
    }
    const errBody = await res.json().catch(() => null);
    if (errBody?.code) {
      proxyErr = new Error(String(errBody.code));
    } else if (res.status === 403 || res.status === 401) {
      proxyErr = new Error('DRIVE_LINK_PRIVATE_OR_HTML');
    }
  } catch {
    /* fall through to direct fetch for non-Drive CORS-open URLs */
  }

  // 2) For non-Drive direct URLs (or if local proxy isn't mounted), try direct browser fetch
  if (!isGoogleDrive) {
    try {
      const direct = await fetch(downloadUrl);
      if (direct.ok) {
        const contentType = direct.headers.get('content-type') || '';
        const blob = await direct.blob();
        return await detectAndWrapRemoteBlob(blob, filenameHint, contentType);
      }
    } catch {
      /* ignore */
    }
  }

  throw proxyErr || new Error(isGoogleDrive ? 'DRIVE_FETCH_FAILED' : 'REMOTE_FETCH_FAILED');
}

// ---------------------------------------------------------------------------
// Real Google Drive OAuth + Drive API v3 File Browser
// ---------------------------------------------------------------------------

function getSavedDriveToken(): string | null {
  try {
    const raw = sessionStorage.getItem(DRIVE_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; expiresAt?: number };
    if (parsed.token && parsed.expiresAt && Date.now() < parsed.expiresAt - 30_000) {
      return parsed.token;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function saveDriveToken(token: string, expiresInSec = 3500): void {
  try {
    sessionStorage.setItem(
      DRIVE_TOKEN_KEY,
      JSON.stringify({ token, expiresAt: Date.now() + expiresInSec * 1000 }),
    );
  } catch {
    /* ignore */
  }
}

export function clearGoogleDriveToken(): void {
  try {
    sessionStorage.removeItem(DRIVE_TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function hasActiveGoogleDriveSession(): boolean {
  return Boolean(getSavedDriveToken());
}

async function ensureGisScriptLoaded(): Promise<void> {
  const g = (window as unknown as { google?: { accounts?: { oauth2?: unknown } } }).google;
  if (g?.accounts?.oauth2) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src*="accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('GIS_LOAD_FAILED')), { once: true });
      window.setTimeout(() => resolve(), 1800);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('GIS_LOAD_FAILED'));
    document.head.appendChild(script);
  });
}

export async function connectGoogleDrive(isAr: boolean): Promise<string> {
  const existing = getSavedDriveToken();
  if (existing) return existing;

  const clientId = getStoredGoogleClientId();
  if (!clientId) {
    throw new Error(
      isAr
        ? 'معرّف عميل جوجل غير مُعدّ. يمكنك استخدام رابط مشاركة Google Drive مباشرة أدناه.'
        : 'Google OAuth Client ID is not configured. You can still paste a Google Drive share link below.',
    );
  }

  await ensureGisScriptLoaded();
  const oauth2 = (
    window as unknown as {
      google?: {
        accounts?: {
          oauth2?: {
            initTokenClient: (cfg: {
              client_id: string;
              scope: string;
              callback: (resp: { access_token?: string; expires_in?: number; error?: string; error_description?: string }) => void;
              error_callback?: (err: { type?: string; message?: string }) => void;
            }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
          };
        };
      };
    }
  ).google?.accounts?.oauth2;

  if (!oauth2) {
    throw new Error(
      isAr
        ? 'تعذر تحميل خدمة تسجيل دخول جوجل.'
        : 'Could not load Google Sign-In client.',
    );
  }

  return await new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(mapGoogleConnectError(resp.error_description || resp.error || 'access_denied', isAr)));
          return;
        }
        saveDriveToken(resp.access_token, Number(resp.expires_in) || 3500);
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(mapGoogleConnectError(err.message || err.type || 'popup_closed', isAr)));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}

export type DriveFilterType = 'all' | 'pptx' | 'psd' | 'images' | 'other';

export async function listGoogleDriveFiles(
  token: string,
  search = '',
  filter: DriveFilterType = 'all',
): Promise<GoogleDriveItem[]> {
  const clauses: string[] = ['trashed = false'];

  if (filter === 'pptx') {
    clauses.push(
      `(mimeType = '${PPTX_MIME}' or mimeType = '${DRIVE_GOOGLE_SLIDES_MIME}' or mimeType = 'application/vnd.oasis.opendocument.presentation' or name contains '.pptx' or name contains '.odp')`,
    );
  } else if (filter === 'psd') {
    clauses.push(
      `(mimeType = 'image/vnd.adobe.photoshop' or mimeType = 'application/x-photoshop' or name contains '.psd')`,
    );
  } else if (filter === 'images') {
    clauses.push(`(mimeType contains 'image/' or mimeType = '${DRIVE_GOOGLE_DRAWING_MIME}')`);
  } else if (filter === 'other') {
    clauses.push(`(mimeType = 'application/json' or mimeType = 'application/zip' or name contains '.json' or name contains '.zip')`);
  } else {
    clauses.push(
      `(mimeType = '${PPTX_MIME}' or mimeType = '${DRIVE_GOOGLE_SLIDES_MIME}' or mimeType = '${DRIVE_GOOGLE_DRAWING_MIME}' or mimeType = 'application/vnd.oasis.opendocument.presentation' or mimeType contains 'image/' or mimeType = 'application/json' or mimeType = 'application/zip' or name contains '.pptx' or name contains '.psd' or name contains '.odp' or name contains '.svg')`,
    );
  }

  const trimmed = search.trim().replace(/'/g, "\\'");
  if (trimmed) {
    clauses.push(`name contains '${trimmed}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: '40',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,size,modifiedTime,iconLink,thumbnailLink)',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401) {
    clearGoogleDriveToken();
    throw new Error('DRIVE_SESSION_EXPIRED');
  }
  if (!res.ok) {
    throw new Error('DRIVE_LIST_FAILED');
  }
  const data = (await res.json()) as { files?: GoogleDriveItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function downloadGoogleDriveFile(token: string, item: GoogleDriveItem): Promise<File> {
  const isSlides = item.mimeType === DRIVE_GOOGLE_SLIDES_MIME;
  const isDrawing = item.mimeType === DRIVE_GOOGLE_DRAWING_MIME;

  const url = isSlides
    ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}/export?mimeType=${encodeURIComponent(PPTX_MIME)}`
    : isDrawing
      ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}/export?mimeType=${encodeURIComponent('image/svg+xml')}`
      : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}?alt=media`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    clearGoogleDriveToken();
    throw new Error('DRIVE_SESSION_EXPIRED');
  }
  if (!res.ok) {
    throw new Error('DRIVE_DOWNLOAD_FAILED');
  }

  const blob = await res.blob();
  const baseName = item.name || 'drive-design';
  const targetName = isSlides && !baseName.toLowerCase().endsWith('.pptx')
    ? `${baseName}.pptx`
    : isDrawing && !baseName.toLowerCase().endsWith('.svg')
      ? `${baseName}.svg`
      : baseName;

  return await detectAndWrapRemoteBlob(blob, targetName, res.headers.get('content-type') || item.mimeType);
}

export function formatImportError(err: unknown, isAr: boolean): string {
  const code = err instanceof Error ? err.message : String(err || '');
  switch (code) {
    case 'PPT_LEGACY':
      return isAr
        ? 'ملفات PowerPoint القديمة (.ppt) غير مدعومة — احفظ الملف بصيغة .pptx أو ارفعه إلى Google Slides واستورده من Google Drive.'
        : 'Legacy binary PowerPoint (.ppt) is not supported — Save As .pptx or upload to Google Slides and import via Google Drive.';
    case 'PPTX_TOO_LARGE':
      return isAr
        ? 'حجم ملف العرض التقديمي يتجاوز الحد الأقصى (60 ميجابايت).'
        : 'PPTX file exceeds the 60 MB limit.';
    case 'PPTX_BAD_ARCHIVE':
    case 'PPTX_NO_SLIDES':
    case 'PPTX_NO_LAYERS':
      return isAr
        ? 'تعذر قراءة الشرائح من ملف العرض التقديمي. تأكد أن الملف .pptx صالح وغير محمي بكلمة مرور.'
        : 'Could not read slides from this PPTX. Make sure it is a valid, unencrypted .pptx file.';
    case 'RAR_UNSUPPORTED':
      return isAr
        ? 'ملفات .rar المضغوطة لا تُفتح مباشرة — فك الضغط أولاً أو استخدم ملف .zip أو .pptx.'
        : 'RAR archives cannot be extracted directly in the browser — extract first or upload a .zip or .pptx.';
    case 'ZIP_NO_SUPPORTED_FILE':
      return isAr
        ? 'لم يتم العثور على ملف تصميم مدعوم داخل الأرشيف (.pptx / .psd / .odp / .svg / .json / صورة).'
        : 'No supported design file (.pptx, .psd, .odp, .svg, .json, or image) was found inside this ZIP.';
    case 'DRIVE_FOLDER_UNSUPPORTED':
      return isAr
        ? 'روابط المجلدات غير مدعومة — الصق رابط ملف محدد من Google Drive أو Google Slides.'
        : 'Folder links are not supported — paste a link to a specific file in Google Drive or Google Slides.';
    case 'DRIVE_INVALID_LINK':
    case 'INVALID_URL':
      return isAr
        ? 'الرابط غير صالح. الصق رابط Google Drive أو Google Slides أو رابط ملف مباشر يبدأ بـ https://.'
        : 'Invalid link. Paste a Google Drive / Google Slides link or a direct https:// file URL.';
    case 'DRIVE_LINK_PRIVATE_OR_HTML':
      return isAr
        ? 'هذا الملف خاص على Google Drive. اجعل مشاركة الرابط "أي شخص لديه الرابط" أو سجّل الدخول بـ Google Drive أعلاه.'
        : 'This Google Drive file is private. Set sharing to "Anyone with the link" or connect Google Drive above.';
    case 'DRIVE_SESSION_EXPIRED':
      return isAr
        ? 'انتهت جلسة Google Drive. اضغط على ربط Google Drive مرة أخرى.'
        : 'Google Drive session expired. Click Connect Google Drive again.';
    case 'DRIVE_FETCH_FAILED':
    case 'DRIVE_DOWNLOAD_FAILED':
      return isAr
        ? 'تعذر تنزيل الملف من Google Drive. تأكد من صلاحية الرابط أو الاتصال.'
        : 'Could not download the file from Google Drive. Check link sharing permissions and try again.';
    case 'REMOTE_FETCH_FAILED':
      return isAr
        ? 'تعذر تنزيل الملف من الرابط. تأكد أن الرابط مباشر ومتاح للعامة.'
        : 'Could not download file from that URL. Make sure the link is direct and publicly accessible.';
    case 'UNSUPPORTED_FILE':
      return isAr
        ? 'الصيغة غير مدعومة. الصيغ المدعومة: PPTX، Google Slides، ODP، PSD، SVG، PNG/JPG/WebP/GIF/AVIF، JSON، ZIP.'
        : 'Unsupported format. Supported: PPTX, Google Slides, ODP, PSD, SVG, PNG/JPG/WebP/GIF/AVIF, JSON, ZIP.';
    default:
      return code && code.length < 180
        ? code
        : isAr
          ? 'تعذر استيراد الملف. حاول مرة أخرى.'
          : 'Could not import this file. Please try again.';
  }
}
