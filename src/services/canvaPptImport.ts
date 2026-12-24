/**
 * PowerPoint / Canva PPTX → editable Design Studio layers.
 * Master + Store share this via `importDesignFile` / CanvaImageStudioModal.
 *
 * PPTX = ZIP of OOXML. We parse slide 1 shapes + pictures into studio layers.
 * Canva “Download → PPTX” nests most content in `p:grpSp` — groups are flattened
 * with child→parent coordinate transforms so text/images stay editable.
 * Legacy binary `.ppt` is not supported — ask merchant to Save As `.pptx`.
 */

import type { ImportedStudioDesign, ImportedStudioLayer, ImportedStudioSlide } from './canvaPsdImport';
import { optimizeHomeThumb, renderLayersToCompositeThumb } from './canvaStudioPreview';

const MAX_PPTX_BYTES = 60 * 1024 * 1024;
const MAX_LAYERS = 160;
const MAX_SLIDES = 30;
/** EMU (English Metric Unit): 914400 per inch · studio uses ~96 CSS px/inch */
const EMU_PER_PX = 914400 / 96;

type ZipLike = {
  file: (path: string) => {
    async: (type: 'string' | 'arraybuffer' | 'uint8array') => Promise<string | ArrayBuffer | Uint8Array>;
  } | null;
  files: Record<string, { dir?: boolean; name: string }>;
};

type BoxPx = {
  x: number;
  y: number;
  w: number;
  h: number;
  rot?: number;
  flipH?: boolean;
  flipV?: boolean;
  rawCx?: number;
  rawCy?: number;
};

type GroupXfrm = {
  offX: number;
  offY: number;
  extCx: number;
  extCy: number;
  chOffX: number;
  chOffY: number;
  chExtCx: number;
  chExtCy: number;
  rot: number;
  flipH: boolean;
  flipV: boolean;
};

async function loadJSZip(): Promise<{ loadAsync: (data: ArrayBuffer) => Promise<ZipLike> }> {
  const mod = (await import('jszip')) as {
    default?: new () => { loadAsync: (data: ArrayBuffer) => Promise<ZipLike> };
    loadAsync?: (data: ArrayBuffer) => Promise<ZipLike>;
  };
  if (typeof mod.loadAsync === 'function') {
    return { loadAsync: mod.loadAsync.bind(mod) };
  }
  const Ctor = mod.default;
  if (typeof Ctor === 'function') {
    return new Ctor();
  }
  throw new Error('PPTX_LOADER_FAIL');
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function emuCoordToPx(emu: number): number {
  return Math.round(emu / EMU_PER_PX);
}

function emuToPx(emu: number): number {
  return Math.max(1, Math.round(emu / EMU_PER_PX));
}

function guessCategoryFromSize(width: number, height: number): ImportedStudioDesign['categoryHint'] {
  const ratio = width / Math.max(1, height);
  if (width >= 1400 && height <= 700) return 'banner';
  if (ratio > 1.6 && width >= 1000) return 'ads';
  if (height > width * 1.4) return 'social';
  if (width <= 600 && height <= 600) return 'logo';
  return 'product';
}

function attr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}="([^"]*)"`, 'i');
  const m = tag.match(re);
  return m ? m[1] : null;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/** Preserve paragraph breaks (Canva multi-line text boxes). */
function extractAllText(xmlChunk: string): string {
  const paragraphs: string[] = [];
  const pRe = /<a:p\b[\s\S]*?<\/a:p>/gi;
  let pMatch: RegExpExecArray | null;
  let foundP = false;
  while ((pMatch = pRe.exec(xmlChunk))) {
    foundP = true;
    const parts: string[] = [];
    const tRe = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/gi;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRe.exec(pMatch[0]))) {
      parts.push(decodeXmlEntities(tMatch[1] || ''));
    }
    const line = parts.join('').replace(/\s+/g, ' ').trim();
    if (line) paragraphs.push(line);
  }
  if (foundP) return paragraphs.join('\n').trim();

  const parts: string[] = [];
  const re = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xmlChunk))) {
    const t = decodeXmlEntities(m[1] || '').trim();
    if (t) parts.push(t);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

type FontMeta = {
  family?: string;
  weight?: number;
  italicHint?: boolean;
  boldHint?: boolean;
};

function extractFontMeta(xmlChunk: string, text: string): FontMeta {
  const arHint = /[\u0600-\u06FF]/.test(text);
  const cs = xmlChunk.match(/<a:cs[^>]*\btypeface="([^"]+)"/i)?.[1];
  const latin = xmlChunk.match(/<a:latin[^>]*\btypeface="([^"]+)"/i)?.[1];
  const ea = xmlChunk.match(/<a:ea[^>]*\btypeface="([^"]+)"/i)?.[1];
  const raw = (arHint ? cs || latin || ea : latin || cs || ea)?.trim();
  if (!raw) return {};

  const low = raw.toLowerCase();
  const italicHint = /italic|oblique/i.test(low);
  const ultraBold = /ultra[- ]?bold|black|heavy|extra[- ]?bold/i.test(low);
  const semiBold = /semi[- ]?bold|demi/i.test(low);
  const medium = /medium/i.test(low);
  const light = /light|thin/i.test(low);
  const boldWord = /\bbold\b/i.test(low);
  const boldHint = ultraBold || semiBold || boldWord;
  const weight = ultraBold ? 900 : boldWord ? 700 : semiBold ? 600 : medium ? 500 : light ? 300 : undefined;

  if (/anton/i.test(low)) return { family: "'Anton', 'Bebas Neue', 'Oswald', sans-serif", weight: 400, italicHint, boldHint: false };
  if (/bebas/i.test(low)) return { family: "'Bebas Neue', 'Oswald', sans-serif", weight: 400, italicHint, boldHint: false };
  if (/oswald/i.test(low)) return { family: "'Oswald', sans-serif", weight: weight || 700, italicHint, boldHint };
  if (/montserrat/i.test(low)) return { family: "'Montserrat', sans-serif", weight, italicHint, boldHint };
  if (/poppins/i.test(low)) return { family: "'Poppins', sans-serif", weight, italicHint, boldHint };
  if (/inter/i.test(low)) return { family: "'Inter', sans-serif", weight, italicHint, boldHint };
  if (/playfair/i.test(low)) return { family: "'Playfair Display', serif", weight, italicHint, boldHint };
  if (/edwardian|script|aprila|natalie|dancing/i.test(low)) return { family: "'Dancing Script', cursive", weight: weight || 700, italicHint, boldHint };
  if (/alexandria/i.test(low)) return { family: "'Alexandria', sans-serif", weight: weight || 700, italicHint, boldHint };
  if (/cairo/i.test(low)) return { family: "'Cairo', sans-serif", weight: weight || 700, italicHint, boldHint };
  if (/tajawal/i.test(low)) return { family: "'Tajawal', sans-serif", weight: weight || 700, italicHint, boldHint };
  if (/almarai/i.test(low)) return { family: "'Almarai', sans-serif", weight: weight || 700, italicHint, boldHint };
  if (/noto\s*kufi/i.test(low)) return { family: "'Noto Kufi Arabic', sans-serif", weight: weight || 700, italicHint, boldHint };
  if (/messiri/i.test(low)) return { family: "'El Messiri', sans-serif", weight: weight || 700, italicHint, boldHint };
  if (/amiri|lateef|nazanin|zarid|fedra\s*serif/i.test(low)) return { family: "'Amiri', 'Cairo', serif", weight: weight || 700, italicHint, boldHint };
  if (arHint || /bukra|din\s*arabic|fedra|feather|hajar|ithra|rayyan/i.test(low)) {
    return { family: "'Cairo', 'Alexandria', 'Tajawal', sans-serif", weight: weight || 700, italicHint, boldHint };
  }
  if (/canva\s*sans|codec|glacial|arimo/i.test(low)) {
    return { family: "'Montserrat', 'Inter', sans-serif", weight: weight || 600, italicHint, boldHint };
  }
  const clean = raw.replace(/\s+(ultra[- ]?bold|extra[- ]?bold|semi[- ]?bold|bold|medium|light|regular|italics?|italic)$/i, '').trim();
  return { family: `'${clean || raw}', sans-serif`, weight, italicHint, boldHint };
}

function extractFontSizePx(xmlChunk: string): number {
  // a:sz / sz is in hundredths of a point; 1 pt = 96/72 CSS px = 1.333333 px
  const m = xmlChunk.match(/<a:rPr[^>]*\bsz="(\d+)"/i) || xmlChunk.match(/<a:defRPr[^>]*\bsz="(\d+)"/i) || xmlChunk.match(/\bsz="(\d+)"/i);
  if (!m) return 24;
  const hundredths = Number(m[1]);
  if (!Number.isFinite(hundredths) || hundredths <= 0) return 24;
  return Math.max(4, Math.round((hundredths / 100) * (96 / 72) * 10) / 10);
}

function extractLineHeight(xmlChunk: string, fontSizePx = 24): number {
  const pct = xmlChunk.match(/<a:lnSpc>[\s\S]*?<a:spcPct[^>]*\bval="(\d+)"/i)?.[1];
  if (pct) {
    const ratio = Number(pct) / 100000;
    if (Number.isFinite(ratio) && ratio >= 0.8 && ratio <= 2.4) {
      return Math.round(ratio * 100) / 100;
    }
  }
  // Canva PPTX uses <a:spcPts val="..."/> in hundredths of a point
  const pts = xmlChunk.match(/<a:lnSpc>[\s\S]*?<a:spcPts[^>]*\bval="(\d+)"/i)?.[1];
  if (pts && fontSizePx > 0) {
    const lineHeightPx = (Number(pts) / 100) * (96 / 72);
    const ratio = lineHeightPx / fontSizePx;
    if (Number.isFinite(ratio) && ratio >= 0.85 && ratio <= 2.2) {
      return Math.round(Math.max(1.02, Math.min(1.75, ratio)) * 100) / 100;
    }
  }
  return 1.18;
}

function extractLetterSpacingPx(xmlChunk: string, text = '', fontSizePx = 24): number {
  // Never apply CSS letter-spacing to Arabic cursive script — it breaks ligatures and causes horizontal box overflow/overlap
  if (/[\u0600-\u06FF]/.test(text)) return 0;
  const m = xmlChunk.match(/<a:rPr[^>]*\bspc="(-?\d+)"/i)?.[1];
  if (!m) return 0;
  const hundredthsPt = Number(m);
  if (!Number.isFinite(hundredthsPt) || hundredthsPt === 0) return 0;
  const px = (hundredthsPt / 100) * (96 / 72);
  // Cap Canva's exaggerated OOXML tracking so Latin text stays cleanly inside its box
  const maxPx = Math.max(2, fontSizePx * 0.14);
  return Math.round(Math.max(-2, Math.min(maxPx, px)) * 10) / 10;
}

function extractVerticalAlign(xmlChunk: string): 'top' | 'middle' | 'bottom' {
  const anc = xmlChunk.match(/<a:bodyPr[^>]*\banchor="(t|ctr|b)"/i)?.[1]?.toLowerCase();
  if (anc === 't') return 'top';
  if (anc === 'b') return 'bottom';
  return 'middle';
}

function extractColorAlpha(xmlChunk: string): number {
  const m = xmlChunk.match(/<a:alpha[^>]*\bval="(\d+)"/i)?.[1];
  if (!m) return 1;
  const v = Number(m) / 100000;
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
}

const DEFAULT_THEME_COLORS: Record<string, string> = {
  dk1: '#0f172a',
  lt1: '#ffffff',
  dk2: '#1e293b',
  lt2: '#f1f5f9',
  accent1: '#7c3aed',
  accent2: '#db2777',
  accent3: '#059669',
  accent4: '#d97706',
  accent5: '#0284c7',
  accent6: '#4f46e5',
  hlink: '#2563eb',
  folhlink: '#7c3aed',
  tx1: '#0f172a',
  tx2: '#334155',
  bg1: '#ffffff',
  bg2: '#f8fafc',
};

function parseThemeColors(themeXml: string | null): Record<string, string> {
  const map: Record<string, string> = { ...DEFAULT_THEME_COLORS };
  if (!themeXml) return map;
  const schemeBlock = themeXml.match(/<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/i)?.[0];
  if (!schemeBlock) return map;
  const keys = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
  for (const k of keys) {
    const m = schemeBlock.match(new RegExp(`<a:${k}\\b[^>]*>([\\s\\S]*?)<\\/a:${k}>`, 'i'));
    if (!m) continue;
    const inner = m[1];
    const srgb = inner.match(/<a:srgbClr[^>]*\bval="([0-9A-Fa-f]{6})"/i)?.[1];
    const sys = inner.match(/<a:sysClr[^>]*\blastClr="([0-9A-Fa-f]{6})"/i)?.[1];
    const hex = srgb || sys;
    if (hex) map[k.toLowerCase()] = `#${hex.toLowerCase()}`;
  }
  map.tx1 = map.dk1;
  map.tx2 = map.dk2;
  map.bg1 = map.lt1;
  map.bg2 = map.lt2;
  return map;
}

function applyColorModifiers(hex: string, xmlChunk: string): string {
  const clean = hex.replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return hex;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  let changed = false;

  const tint = xmlChunk.match(/<a:tint[^>]*\bval="(\d+)"/i)?.[1];
  if (tint) {
    const f = Math.max(0, Math.min(1, Number(tint) / 100000));
    r = Math.round(r * f + 255 * (1 - f));
    g = Math.round(g * f + 255 * (1 - f));
    b = Math.round(b * f + 255 * (1 - f));
    changed = true;
  }
  const shade = xmlChunk.match(/<a:shade[^>]*\bval="(\d+)"/i)?.[1];
  if (shade) {
    const f = Math.max(0, Math.min(1, Number(shade) / 100000));
    r = Math.round(r * f);
    g = Math.round(g * f);
    b = Math.round(b * f);
    changed = true;
  }
  const lumMod = xmlChunk.match(/<a:lumMod[^>]*\bval="(\d+)"/i)?.[1];
  const lumOff = xmlChunk.match(/<a:lumOff[^>]*\bval="(-?\d+)"/i)?.[1];
  if (lumMod || lumOff) {
    const m = lumMod ? Number(lumMod) / 100000 : 1;
    const off = lumOff ? (Number(lumOff) / 100000) * 255 : 0;
    r = Math.max(0, Math.min(255, Math.round(r * m + off)));
    g = Math.max(0, Math.min(255, Math.round(g * m + off)));
    b = Math.max(0, Math.min(255, Math.round(b * m + off)));
    changed = true;
  }
  if (!changed) return `#${clean.toLowerCase()}`;
  const h = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function extractColor(
  xmlChunk: string,
  fallback = '#0f172a',
  themeColors: Record<string, string> = DEFAULT_THEME_COLORS,
): string {
  const srgbBlock = xmlChunk.match(/<a:srgbClr\b[^>]*\bval="([0-9A-Fa-f]{6})"[^>]*(?:\/>|>[\s\S]*?<\/a:srgbClr>)/i);
  if (srgbBlock) return applyColorModifiers(`#${srgbBlock[1].toLowerCase()}`, srgbBlock[0]);
  const schemeBlock = xmlChunk.match(/<a:schemeClr\b[^>]*\bval="([^"]+)"[^>]*(?:\/>|>[\s\S]*?<\/a:schemeClr>)/i);
  if (schemeBlock) {
    const key = schemeBlock[1].toLowerCase();
    const base = themeColors[key] || DEFAULT_THEME_COLORS[key];
    if (base) return applyColorModifiers(base, schemeBlock[0]);
  }
  return fallback;
}

function extractAlign(xmlChunk: string): 'left' | 'center' | 'right' {
  const m = xmlChunk.match(/<a:pPr[^>]*\balgn="(l|ctr|r|just)"/i);
  if (!m) return 'center';
  if (m[1] === 'l') return 'left';
  if (m[1] === 'r') return 'right';
  return 'center';
}

function isBold(xmlChunk: string): boolean {
  return /<a:b\b|\bb="(?:1|true)"|<a:latin[^>]*\bb="(?:1|true)"/i.test(xmlChunk);
}

function isItalic(xmlChunk: string): boolean {
  return /<a:i\b|\bi="(?:1|true)"/i.test(xmlChunk);
}

function parseXfrmBlock(xmlChunk: string): GroupXfrm | null {
  const xfrm = xmlChunk.match(/<a:xfrm\b[\s\S]*?<\/a:xfrm>/i)?.[0];
  if (!xfrm) {
    // self-closing off/ext only
    const offTag = xmlChunk.match(/<a:off\b[^>]*\/?>/i)?.[0];
    const extTag = xmlChunk.match(/<a:ext\b[^>]*\/?>/i)?.[0];
    if (!offTag || !extTag) return null;
    const xEmu = Number(attr(offTag, 'x'));
    const yEmu = Number(attr(offTag, 'y'));
    const cx = Number(attr(extTag, 'cx'));
    const cy = Number(attr(extTag, 'cy'));
    if (![xEmu, yEmu, cx, cy].every((n) => Number.isFinite(n))) return null;
    return {
      offX: xEmu,
      offY: yEmu,
      extCx: cx,
      extCy: cy,
      chOffX: xEmu,
      chOffY: yEmu,
      chExtCx: cx,
      chExtCy: cy,
      rot: 0,
      flipH: false,
      flipV: false,
    };
  }
  const openTag = xfrm.slice(0, xfrm.indexOf('>') + 1);
  const rotRaw = Number(attr(openTag, 'rot') || 0);
  const rot = Number.isFinite(rotRaw) ? Math.round((rotRaw / 60000) * 100) / 100 : 0;
  const flipH = attr(openTag, 'flipH') === '1' || attr(openTag, 'flipH') === 'true';
  const flipV = attr(openTag, 'flipV') === '1' || attr(openTag, 'flipV') === 'true';

  const offTag = xfrm.match(/<a:off\b[^>]*\/?>/i)?.[0];
  const extTag = xfrm.match(/<a:ext\b[^>]*\/?>/i)?.[0];
  if (!offTag || !extTag) return null;
  const xEmu = Number(attr(offTag, 'x'));
  const yEmu = Number(attr(offTag, 'y'));
  const cx = Number(attr(extTag, 'cx'));
  const cy = Number(attr(extTag, 'cy'));
  if (![xEmu, yEmu, cx, cy].every((n) => Number.isFinite(n))) return null;

  const chOffTag = xfrm.match(/<a:chOff\b[^>]*\/?>/i)?.[0];
  const chExtTag = xfrm.match(/<a:chExt\b[^>]*\/?>/i)?.[0];
  const chOffX = chOffTag ? Number(attr(chOffTag, 'x')) : xEmu;
  const chOffY = chOffTag ? Number(attr(chOffTag, 'y')) : yEmu;
  const chExtCx = chExtTag ? Number(attr(chExtTag, 'cx')) : cx;
  const chExtCy = chExtTag ? Number(attr(chExtTag, 'cy')) : cy;

  return {
    offX: xEmu,
    offY: yEmu,
    extCx: cx,
    extCy: cy,
    chOffX: Number.isFinite(chOffX) ? chOffX : xEmu,
    chOffY: Number.isFinite(chOffY) ? chOffY : yEmu,
    chExtCx: Number.isFinite(chExtCx) && chExtCx > 0 ? chExtCx : cx,
    chExtCy: Number.isFinite(chExtCy) && chExtCy > 0 ? chExtCy : cy,
    rot,
    flipH,
    flipV,
  };
}

/** Map child EMU box into absolute slide px using parent group transform (preserving negative bleed coords & rot/flip). */
function mapChildBoxThroughGroup(child: GroupXfrm, parent: GroupXfrm): BoxPx {
  const sx = parent.extCx / Math.max(1, parent.chExtCx);
  const sy = parent.extCy / Math.max(1, parent.chExtCy);
  const absX = parent.offX + (child.offX - parent.chOffX) * sx;
  const absY = parent.offY + (child.offY - parent.chOffY) * sy;
  const absW = child.extCx * sx;
  const absH = child.extCy * sy;
  return {
    x: emuCoordToPx(absX),
    y: emuCoordToPx(absY),
    w: Math.max(1, emuToPx(absW)),
    h: Math.max(1, emuToPx(absH)),
    rot: (parent.rot + child.rot) % 360,
    flipH: Boolean(parent.flipH !== child.flipH),
    flipV: Boolean(parent.flipV !== child.flipV),
    rawCx: absW,
    rawCy: absH,
  };
}

function parseRels(relsXml: string): Map<string, string> {
  const map = new Map<string, string>();
  const re = /<Relationship\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(relsXml))) {
    const tag = m[0];
    const id = attr(tag, 'Id');
    const target = attr(tag, 'Target');
    if (id && target) map.set(id, target.replace(/\\/g, '/'));
  }
  return map;
}

function resolveMediaPath(slideDir: string, target: string): string {
  if (target.startsWith('/')) return target.replace(/^\//, '');
  if (target.startsWith('../')) {
    const base = slideDir.replace(/\/?$/, '/');
    const parts = (base + target).split('/');
    const out: string[] = [];
    for (const p of parts) {
      if (!p || p === '.') continue;
      if (p === '..') out.pop();
      else out.push(p);
    }
    return out.join('/');
  }
  return `${slideDir.replace(/\/?$/, '/')}${target}`;
}

function mimeFromPath(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.emf') || lower.endsWith('.wmf')) return '';
  return 'image/png';
}

function uint8ToBase64(bytes: Uint8Array): string {
  // Node test / Buffer path
  const Buf = (globalThis as { Buffer?: { from: (b: Uint8Array) => { toString: (e: string) => string } } }).Buffer;
  if (Buf) return Buf.from(bytes).toString('base64');

  // Browser — chunked apply (no spread) so large Canva images don't hang
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    const sub = bytes.subarray(i, Math.min(i + chunk, bytes.length));
    binary += String.fromCharCode.apply(null, sub as unknown as number[]);
  }
  return btoa(binary);
}

async function readZipText(zip: ZipLike, path: string): Promise<string | null> {
  const f = zip.file(path);
  if (!f) return null;
  const data = await f.async('string');
  return typeof data === 'string' ? data : null;
}

async function readZipBytes(zip: ZipLike, path: string): Promise<Uint8Array | null> {
  const f = zip.file(path);
  if (!f) return null;
  const data = await f.async('uint8array');
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return null;
}

function findOrderedSlidePaths(
  presentationXml: string,
  presRelsXml: string,
  zip: ZipLike,
): string[] {
  const rels = parseRels(presRelsXml);
  const ordered: string[] = [];
  const seen = new Set<string>();
  const sldRe = /<p:sldId\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = sldRe.exec(presentationXml))) {
    const rid = attr(m[0], 'r:id') || attr(m[0], 'id');
    if (!rid) continue;
    const target = rels.get(rid);
    if (!target) continue;
    const resolved = resolveMediaPath('ppt', target);
    const hit = Object.keys(zip.files).find((k) => k.toLowerCase() === resolved.toLowerCase() && !zip.files[k]?.dir);
    if (hit && !seen.has(hit)) {
      seen.add(hit);
      ordered.push(hit);
    }
  }
  if (ordered.length > 0) return ordered.slice(0, MAX_SLIDES);

  const candidates = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n) && !zip.files[n]?.dir)
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)/i)?.[1] || 0);
      return na - nb;
    });
  return candidates.slice(0, MAX_SLIDES);
}

function parseSlideSize(presentationXml: string): { width: number; height: number } {
  const tag = presentationXml.match(/<p:sldSz\b[^>]*\/?>/i)?.[0];
  if (!tag) return { width: 1920, height: 1080 };
  const cx = Number(attr(tag, 'cx'));
  const cy = Number(attr(tag, 'cy'));
  if (![cx, cy].every((n) => Number.isFinite(n) && n > 0)) {
    return { width: 1920, height: 1080 };
  }
  return {
    width: Math.max(320, emuToPx(cx)),
    height: Math.max(240, emuToPx(cy)),
  };
}

type ShapeTag = 'p:sp' | 'p:pic' | 'p:cxnSp' | 'p:grpSp' | 'p:graphicFrame';

function matchShapeOpenAt(xml: string, i: number): ShapeTag | null {
  if (xml.charCodeAt(i) !== 60) return null;
  const head = xml.slice(i, i + 16).toLowerCase();
  if (head.startsWith('<p:graphicframe') && !/[a-z0-9]/i.test(xml[i + 15] || ' ')) return 'p:graphicFrame';
  if (head.startsWith('<p:grpsp') && !/[a-z0-9]/i.test(xml[i + 8] || ' ')) return 'p:grpSp';
  if (head.startsWith('<p:cxnsp') && !/[a-z0-9]/i.test(xml[i + 8] || ' ')) return 'p:cxnSp';
  if (head.startsWith('<p:pic') && !/[a-z0-9]/i.test(xml[i + 6] || ' ')) return 'p:pic';
  if (head.startsWith('<p:sp') && !/[a-z0-9]/i.test(xml[i + 5] || ' ')) {
    // exclude p:spTree / p:spLocks etc. — next char after p:sp must be space, >, or /
    const c = xml[i + 5];
    if (c === ' ' || c === '>' || c === '/' || c === '\n' || c === '\r' || c === '\t') return 'p:sp';
  }
  return null;
}

function isOpenTagAt(xml: string, i: number, tag: string): boolean {
  const lit = `<${tag}`;
  if (xml.slice(i, i + lit.length).toLowerCase() !== lit.toLowerCase()) return false;
  const c = xml[i + lit.length];
  return c === ' ' || c === '>' || c === '/' || c === '\n' || c === '\r' || c === '\t';
}

function isCloseTagAt(xml: string, i: number, tag: string): boolean {
  const lit = `</${tag}>`;
  return xml.slice(i, i + lit.length).toLowerCase() === lit.toLowerCase();
}

/**
 * Linear scanner — never use nested /[\s\S]*?<\/\1>/ (Canva PPTX hangs on deep groups).
 * Finds balanced top-level p:sp / p:pic / p:cxnSp / p:grpSp elements only.
 */
function splitTopLevelShapes(xml: string): string[] {
  const chunks: string[] = [];
  const n = xml.length;
  let i = 0;
  while (i < n) {
    const tag = matchShapeOpenAt(xml, i);
    if (!tag) {
      i += 1;
      continue;
    }
    let depth = 0;
    let j = i;
    let found = false;
    while (j < n) {
      if (xml.charCodeAt(j) !== 60) {
        j += 1;
        continue;
      }
      if (isCloseTagAt(xml, j, tag)) {
        depth -= 1;
        j += tag.length + 3; // </tag>
        if (depth === 0) {
          chunks.push(xml.slice(i, j));
          i = j;
          found = true;
          break;
        }
        continue;
      }
      if (isOpenTagAt(xml, j, tag)) {
        const gt = xml.indexOf('>', j);
        if (gt > j && xml[gt - 1] === '/') {
          j = gt + 1;
          continue;
        }
        depth += 1;
        j = gt > j ? gt + 1 : j + 1;
        continue;
      }
      j += 1;
    }
    if (!found) i += 1;
  }
  return chunks;
}

/** Children inside a group — strip the group's own property wrappers first. */
function splitGroupChildren(grpXml: string): string[] {
  let inner = grpXml.trim();
  // Remove outer <p:grpSp ...> ... </p:grpSp>
  const openEnd = inner.indexOf('>');
  if (openEnd > 0) inner = inner.slice(openEnd + 1);
  const closeIdx = inner.toLowerCase().lastIndexOf('</p:grpsp>');
  if (closeIdx >= 0) inner = inner.slice(0, closeIdx);

  // Strip nvGrpSpPr + grpSpPr without nested catastrophic regex — find first blocks by scan
  inner = stripFirstNamedBlock(inner, 'p:nvGrpSpPr');
  inner = stripFirstNamedBlock(inner, 'p:grpSpPr');
  return splitTopLevelShapes(inner);
}

/** Remove first balanced <name>...</name> block (linear). */
function stripFirstNamedBlock(xml: string, name: string): string {
  const openRe = new RegExp(`<${name}\\b`, 'i');
  const m = openRe.exec(xml);
  if (!m || m.index == null) return xml;
  const start = m.index;
  const closeTag = `</${name}>`;
  let depth = 0;
  let j = start;
  const n = xml.length;
  while (j < n) {
    if (xml.charCodeAt(j) !== 60) {
      j += 1;
      continue;
    }
    if (xml.slice(j, j + closeTag.length).toLowerCase() === closeTag.toLowerCase()) {
      depth -= 1;
      j += closeTag.length;
      if (depth === 0) {
        return xml.slice(0, start) + xml.slice(j);
      }
      continue;
    }
    if (new RegExp(`^<${name}\\b`, 'i').test(xml.slice(j, j + name.length + 3))) {
      const gt = xml.indexOf('>', j);
      if (gt > j && xml[gt - 1] === '/') {
        j = gt + 1;
        continue;
      }
      depth += 1;
      j = gt > j ? gt + 1 : j + 1;
      continue;
    }
    j += 1;
  }
  return xml;
}

function parseGroupXfrm(grpXml: string): GroupXfrm | null {
  const pr = grpXml.match(/<p:grpSpPr\b[\s\S]*?<\/p:grpSpPr>/i)?.[0] || grpXml;
  return parseXfrmBlock(pr);
}

export function isPptxFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith('.pptx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  );
}

export function isLegacyPptFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith('.ppt') ||
    file.type === 'application/vnd.ms-powerpoint'
  );
}

type ParseCtx = {
  zip: ZipLike;
  slideDir: string;
  rels: Map<string, string>;
  layers: ImportedStudioLayer[];
  themeColors: Record<string, string>;
};

/**
 * Canva / PowerPoint embeds SVGs inside `<a:blip r:embed="rIdPng">...<asvg:svgBlip r:embed="rIdSvg"/>...</a:blip>`.
 * Prefer ONLY the crisp `asvg:svgBlip` per blip so we never stack duplicate PNG + SVG layers on top of each other.
 */
function extractBlipEmbedIds(chunk: string): string[] {
  const ids: string[] = [];
  const blipRe = /<a:blip\b[\s\S]*?(?:\/>|<\/a:blip>)/gi;
  let bm: RegExpExecArray | null;
  let matchedBlip = false;
  while ((bm = blipRe.exec(chunk))) {
    matchedBlip = true;
    const blipXml = bm[0];
    const svgId = blipXml.match(/<[^>]*svgBlip[^>]*\br:embed="([^"]+)"/i)?.[1];
    const fallbackId = blipXml.match(/\br:embed="([^"]+)"/i)?.[1];
    const pick = svgId || fallbackId;
    if (pick && !ids.includes(pick)) ids.push(pick);
  }
  if (matchedBlip) return ids;

  const re = /r:embed="([^"]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(chunk))) {
    if (m[1] && !ids.includes(m[1])) ids.push(m[1]);
  }
  return ids;
}

function parseCustGeomPaths(spPrChunk: string, fallbackW: number, fallbackH: number): { w: number; h: number; ds: string[] } | null {
  const pathLst = spPrChunk.match(/<a:pathLst\b[\s\S]*?<\/a:pathLst>/i)?.[0];
  if (!pathLst) return null;
  const pathRe = /<a:path\b([^>]*)>([\s\S]*?)<\/a:path>/gi;
  let pm: RegExpExecArray | null;
  const ds: string[] = [];
  let maxW = 0;
  let maxH = 0;

  while ((pm = pathRe.exec(pathLst))) {
    const attrs = pm[1] || '';
    const inner = pm[2] || '';
    const pw = Number(attr(attrs, 'w') || 0) || fallbackW;
    const ph = Number(attr(attrs, 'h') || 0) || fallbackH;
    if (pw > maxW) maxW = pw;
    if (ph > maxH) maxH = ph;

    const cmdRe = /<a:(moveTo|lnTo|cubicBezTo|quadBezTo|close)\b[^>]*?(?:\/>|>([\s\S]*?)<\/a:\1>)/gi;
    let cm: RegExpExecArray | null;
    const parts: string[] = [];
    while ((cm = cmdRe.exec(inner))) {
      const cmd = cm[1].toLowerCase();
      if (cmd === 'close') {
        parts.push('Z');
        continue;
      }
      const body = cm[2] || '';
      const pts: [number, number][] = [];
      const ptRe = /<a:pt\b[^>]*>/gi;
      let tm: RegExpExecArray | null;
      while ((tm = ptRe.exec(body))) {
        const px = Number(attr(tm[0], 'x') || 0);
        const py = Number(attr(tm[0], 'y') || 0);
        if (Number.isFinite(px) && Number.isFinite(py)) pts.push([px, py]);
      }
      if (cmd === 'moveto' && pts.length >= 1) parts.push(`M${pts[0][0]} ${pts[0][1]}`);
      else if (cmd === 'lnto' && pts.length >= 1) parts.push(`L${pts[0][0]} ${pts[0][1]}`);
      else if (cmd === 'cubicbezto' && pts.length >= 3) {
        parts.push(`C${pts[0][0]} ${pts[0][1]} ${pts[1][0]} ${pts[1][1]} ${pts[2][0]} ${pts[2][1]}`);
      } else if (cmd === 'quadbezto' && pts.length >= 2) {
        parts.push(`Q${pts[0][0]} ${pts[0][1]} ${pts[1][0]} ${pts[1][1]}`);
      }
    }
    if (parts.length > 0) ds.push(parts.join(' '));
  }

  if (ds.length === 0 || maxW <= 0 || maxH <= 0) return null;
  return { w: maxW, h: maxH, ds };
}

function buildGradDef(
  gradXml: string,
  id: string,
  themeColors: Record<string, string> = DEFAULT_THEME_COLORS,
): string | null {
  const gsRe = /<a:gs\b[^>]*\bpos="(\d+)"[^>]*>([\s\S]*?)<\/a:gs>/gi;
  let m: RegExpExecArray | null;
  const stops: { offset: number; color: string; opacity: number }[] = [];
  while ((m = gsRe.exec(gradXml))) {
    const pos = Math.max(0, Math.min(100, Math.round(Number(m[1]) / 1000)));
    const color = extractColor(m[2], '', themeColors);
    if (!color) continue;
    stops.push({ offset: pos, color, opacity: extractColorAlpha(m[2]) });
  }
  if (stops.length === 0) return null;
  stops.sort((a, b) => a.offset - b.offset);
  const stopTags = stops
    .map((s) => `<stop offset="${s.offset}%" stop-color="${s.color}" stop-opacity="${s.opacity}"/>`)
    .join('');

  if (/<a:path\b/i.test(gradXml)) {
    const rectTag = gradXml.match(/<a:fillToRect\b[^>]*>/i)?.[0] || '';
    const l = Number(attr(rectTag, 'l') || 50000) / 1000;
    const t = Number(attr(rectTag, 't') || 50000) / 1000;
    const cx = Number.isFinite(l) ? Math.max(0, Math.min(100, l)) : 50;
    const cy = Number.isFinite(t) ? Math.max(0, Math.min(100, t)) : 50;
    return `<radialGradient id="${id}" cx="${cx}%" cy="${cy}%" r="100%">${stopTags}</radialGradient>`;
  }

  const linTag = gradXml.match(/<a:lin\b[^>]*>/i)?.[0] || '';
  const angDeg = Number(attr(linTag, 'ang') || 0) / 60000;
  const rad = (angDeg * Math.PI) / 180;
  const x1 = Math.round((50 - Math.cos(rad) * 50) * 10) / 10;
  const y1 = Math.round((50 - Math.sin(rad) * 50) * 10) / 10;
  const x2 = Math.round((50 + Math.cos(rad) * 50) * 10) / 10;
  const y2 = Math.round((50 + Math.sin(rad) * 50) * 10) / 10;
  return `<linearGradient id="${id}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stopTags}</linearGradient>`;
}

function buildPresetGeomSvgEl(
  prst: string,
  vw: number,
  vh: number,
  fillAttr: string,
  fillOpacityAttr: string,
  strokeAttr: string,
  sw: string,
  strokeWidthPx: number,
): string {
  const attrs = `fill="${fillAttr}"${fillOpacityAttr}${strokeAttr}${sw}`;
  switch (prst) {
    case 'ellipse':
      return `<ellipse cx="${vw / 2}" cy="${vh / 2}" rx="${vw / 2}" ry="${vh / 2}" ${attrs}/>`;
    case 'roundrect':
    case 'round2samerect':
    case 'round1rect':
    case 'snip1rect': {
      const rx = Math.round(Math.min(vw, vh) * 0.14);
      return `<rect x="0" y="0" width="${vw}" height="${vh}" rx="${rx}" ry="${rx}" ${attrs}/>`;
    }
    case 'line':
    case 'straightconnector1':
      return `<line x1="0" y1="${vh / 2}" x2="${vw}" y2="${vh / 2}"${strokeAttr || ` stroke="${fillAttr}"`} stroke-width="${Math.max(1, strokeWidthPx)}"/>`;
    case 'triangle':
      return `<polygon points="${vw / 2},0 ${vw},${vh} 0,${vh}" ${attrs}/>`;
    case 'rttriangle':
      return `<polygon points="0,0 ${vw},${vh} 0,${vh}" ${attrs}/>`;
    case 'diamond':
      return `<polygon points="${vw / 2},0 ${vw},${vh / 2} ${vw / 2},${vh} 0,${vh / 2}" ${attrs}/>`;
    case 'parallelogram':
      return `<polygon points="${vw * 0.2},0 ${vw},0 ${vw * 0.8},${vh} 0,${vh}" ${attrs}/>`;
    case 'trapezoid':
      return `<polygon points="${vw * 0.2},0 ${vw * 0.8},0 ${vw},${vh} 0,${vh}" ${attrs}/>`;
    case 'pentagon':
      return `<polygon points="${vw * 0.5},0 ${vw},${vh * 0.38} ${vw * 0.81},${vh} ${vw * 0.19},${vh} 0,${vh * 0.38}" ${attrs}/>`;
    case 'hexagon':
      return `<polygon points="${vw * 0.25},0 ${vw * 0.75},0 ${vw},${vh * 0.5} ${vw * 0.75},${vh} ${vw * 0.25},${vh} 0,${vh * 0.5}" ${attrs}/>`;
    case 'rightarrow':
      return `<polygon points="0,${vh * 0.25} ${vw * 0.65},${vh * 0.25} ${vw * 0.65},0 ${vw},${vh * 0.5} ${vw * 0.65},${vh} ${vw * 0.65},${vh * 0.75} 0,${vh * 0.75}" ${attrs}/>`;
    case 'leftarrow':
      return `<polygon points="${vw},${vh * 0.25} ${vw * 0.35},${vh * 0.25} ${vw * 0.35},0 0,${vh * 0.5} ${vw * 0.35},${vh} ${vw * 0.35},${vh * 0.75} ${vw},${vh * 0.75}" ${attrs}/>`;
    case 'uparrow':
      return `<polygon points="${vw * 0.5},0 ${vw},${vh * 0.35} ${vw * 0.75},${vh * 0.35} ${vw * 0.75},${vh} ${vw * 0.25},${vh} ${vw * 0.25},${vh * 0.35} 0,${vh * 0.35}" ${attrs}/>`;
    case 'downarrow':
      return `<polygon points="${vw * 0.25},0 ${vw * 0.75},0 ${vw * 0.75},${vh * 0.65} ${vw},${vh * 0.65} ${vw * 0.5},${vh} 0,${vh * 0.65} ${vw * 0.25},${vh * 0.65}" ${attrs}/>`;
    case 'star5':
      return `<polygon points="${vw * 0.5},0 ${vw * 0.618},${vh * 0.36} ${vw},${vh * 0.38} ${vw * 0.69},${vh * 0.61} ${vw * 0.81},${vh} ${vw * 0.5},${vh * 0.77} ${vw * 0.19},${vh} ${vw * 0.31},${vh * 0.61} 0,${vh * 0.38} ${vw * 0.382},${vh * 0.36}" ${attrs}/>`;
    case 'plus':
      return `<polygon points="${vw * 0.35},0 ${vw * 0.65},0 ${vw * 0.65},${vh * 0.35} ${vw},${vh * 0.35} ${vw},${vh * 0.65} ${vw * 0.65},${vh * 0.65} ${vw * 0.65},${vh} ${vw * 0.35},${vh} ${vw * 0.35},${vh * 0.65} 0,${vh * 0.65} 0,${vh * 0.35} ${vw * 0.35},${vh * 0.35}" ${attrs}/>`;
    case 'heart':
      return `<path d="M ${vw * 0.5} ${vh * 0.92} C ${vw * 0.1} ${vh * 0.62} 0 ${vh * 0.35} ${vw * 0.22} ${vh * 0.14} C ${vw * 0.35} ${vh * 0.02} ${vw * 0.48} ${vh * 0.12} ${vw * 0.5} ${vh * 0.24} C ${vw * 0.52} ${vh * 0.12} ${vw * 0.65} ${vh * 0.02} ${vw * 0.78} ${vh * 0.14} C ${vw} ${vh * 0.35} ${vw * 0.9} ${vh * 0.62} ${vw * 0.5} ${vh * 0.92} Z" ${attrs}/>`;
    case 'donut': {
      const rx = vw / 2;
      const ry = vh / 2;
      const irx = vw * 0.26;
      const iry = vh * 0.26;
      return `<path fill-rule="evenodd" d="M ${rx} 0 A ${rx} ${ry} 0 1 0 ${rx} ${vh} A ${rx} ${ry} 0 1 0 ${rx} 0 Z M ${rx} ${ry - iry} A ${irx} ${iry} 0 1 1 ${rx} ${ry + iry} A ${irx} ${iry} 0 1 1 ${rx} ${ry - iry} Z" ${attrs}/>`;
    }
    default:
      return `<rect x="0" y="0" width="${vw}" height="${vh}" ${attrs}/>`;
  }
}

function buildVectorShapeSvgDataUrl(
  spPrChunk: string,
  box: BoxPx,
  themeColors: Record<string, string> = DEFAULT_THEME_COLORS,
): string | null {
  if (!spPrChunk) return null;
  // Strip <a:ln> when checking fill so stroke's solidFill isn't mistaken for shape fill
  const lnBlock = spPrChunk.match(/<a:ln\b[^>]*>[\s\S]*?<\/a:ln>/i)?.[0] || '';
  const fillRegion = lnBlock ? spPrChunk.replace(lnBlock, '') : spPrChunk;

  const noFill = /<a:noFill\b/i.test(fillRegion);
  const gradFill = !noFill ? fillRegion.match(/<a:gradFill\b[\s\S]*?<\/a:gradFill>/i)?.[0] : null;
  const solidFill = !noFill && !gradFill ? fillRegion.match(/<a:solidFill\b[\s\S]*?<\/a:solidFill>/i)?.[0] : null;

  let fillAttr = 'none';
  let fillOpacityAttr = '';
  let defs = '';
  if (gradFill) {
    const def = buildGradDef(gradFill, 'g', themeColors);
    if (def) {
      defs = `<defs>${def}</defs>`;
      fillAttr = 'url(#g)';
    }
  } else if (solidFill) {
    const col = extractColor(solidFill, '', themeColors);
    if (col) {
      fillAttr = col;
      const alpha = extractColorAlpha(solidFill);
      if (alpha < 0.999) fillOpacityAttr = ` fill-opacity="${alpha}"`;
    }
  }

  let strokeAttr = '';
  let strokeWidthPx = 0;
  if (lnBlock && !/<a:noFill\b/i.test(lnBlock)) {
    const lnFill = lnBlock.match(/<a:solidFill\b[\s\S]*?<\/a:solidFill>/i)?.[0];
    const lnColor = lnFill ? extractColor(lnFill, '', themeColors) : '';
    if (lnColor) {
      const lnOpen = lnBlock.slice(0, lnBlock.indexOf('>') + 1);
      const wEmu = Number(attr(lnOpen, 'w') || 12700);
      strokeWidthPx = Math.max(1, wEmu / EMU_PER_PX);
      const lnAlpha = lnFill ? extractColorAlpha(lnFill) : 1;
      strokeAttr = ` stroke="${lnColor}"${lnAlpha < 0.999 ? ` stroke-opacity="${lnAlpha}"` : ''}`;
    }
  }

  if (fillAttr === 'none' && !strokeAttr) return null;

  const fallbackW = Math.max(1, Math.round(box.rawCx || box.w * EMU_PER_PX));
  const fallbackH = Math.max(1, Math.round(box.rawCy || box.h * EMU_PER_PX));
  const geom = parseCustGeomPaths(spPrChunk, fallbackW, fallbackH);

  let svg: string;
  if (geom) {
    const scaleFactor = geom.w / Math.max(1, box.w);
    const sw = strokeAttr ? ` stroke-width="${Math.max(1, Math.round(strokeWidthPx * scaleFactor))}" stroke-linejoin="round" stroke-linecap="round"` : '';
    const paths = geom.ds
      .map((d) => `<path d="${d}" fill="${fillAttr}"${fillOpacityAttr}${strokeAttr}${sw}/>`)
      .join('');
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${geom.w} ${geom.h}" preserveAspectRatio="none">${defs}${paths}</svg>`;
  } else {
    const prst = spPrChunk.match(/<a:prstGeom[^>]*\bprst="([^"]+)"/i)?.[1]?.toLowerCase() || 'rect';
    const vw = Math.max(1, box.w);
    const vh = Math.max(1, box.h);
    const sw = strokeAttr ? ` stroke-width="${Math.round(strokeWidthPx * 10) / 10}"` : '';
    const el = buildPresetGeomSvgEl(prst, vw, vh, fillAttr, fillOpacityAttr, strokeAttr, sw, strokeWidthPx);
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" preserveAspectRatio="none">${defs}${el}</svg>`;
  }

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function optimizeLargeRasterDataUrl(rawDataUrl: string, mime: string, byteLen: number): Promise<string> {
  if (
    mime === 'image/svg+xml' ||
    byteLen < 280 * 1024 ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined'
  ) {
    return rawDataUrl;
  }
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMG_OPT_FAIL'));
      el.src = rawDataUrl;
    });
    const maxEdge = 1400;
    const nw = img.naturalWidth || 1080;
    const nh = img.naturalHeight || 1080;
    const scale = Math.max(nw, nh) > maxEdge ? maxEdge / Math.max(nw, nh) : 1;
    const cw = Math.max(1, Math.round(nw * scale));
    const ch = Math.max(1, Math.round(nh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const c = canvas.getContext('2d');
    if (!c) return rawDataUrl;
    c.drawImage(img, 0, 0, cw, ch);
    // WebP preserves full alpha transparency for PNGs while shrinking 4MB cutouts to ~100KB
    const out = canvas.toDataURL('image/webp', 0.86);
    if (out.startsWith('data:image/webp') && out.length < rawDataUrl.length * 0.9) {
      return out;
    }
    if (mime === 'image/jpeg') {
      const jpg = canvas.toDataURL('image/jpeg', 0.84);
      if (jpg.length < rawDataUrl.length * 0.9) return jpg;
    }
  } catch {
    /* keep original */
  }
  return rawDataUrl;
}

async function pushPictureLayer(
  chunk: string,
  box: BoxPx,
  ctx: ParseCtx,
  embedId?: string,
): Promise<boolean> {
  if (ctx.layers.length >= MAX_LAYERS) return false;
  const embed =
    embedId ||
    chunk.match(/<[^>]*svgBlip[^>]*\br:embed="([^"]+)"/i)?.[1] ||
    chunk.match(/r:embed="([^"]+)"/i)?.[1] ||
    chunk.match(/Embed="([^"]+)"/i)?.[1];
  if (!embed) return false;
  const target = ctx.rels.get(embed);
  if (!target) return false;
  const mediaPath = resolveMediaPath(ctx.slideDir, target);
  const mime = mimeFromPath(mediaPath);
  if (!mime) return false;
  const bytes = await readZipBytes(ctx.zip, mediaPath);
  if (!bytes || bytes.length < 8) return false;
  const rawDataUrl = `data:${mime};base64,${uint8ToBase64(bytes)}`;
  const dataUrl = await optimizeLargeRasterDataUrl(rawDataUrl, mime, bytes.length);
  const nameHint =
    chunk.match(/<p:cNvPr[^>]*\bname="([^"]*)"/i)?.[1] ||
    mediaPath.split('/').pop() ||
    'Image';
  const alphaAmt = chunk.match(/<a:alphaModFix[^>]*\bamt="(\d+)"/i)?.[1];
  const opacity = alphaAmt ? Math.max(0, Math.min(1, Number(alphaAmt) / 100000)) : 1;

  ctx.layers.push({
    id: uid('img'),
    type: 'image',
    text: String(nameHint).slice(0, 48),
    imageUrl: dataUrl,
    x: Math.round(box.x + box.w / 2),
    y: Math.round(box.y + box.h / 2),
    width: box.w,
    height: box.h,
    rotation: box.rot || undefined,
    flipX: box.flipH || undefined,
    flipY: box.flipV || undefined,
    fontSize: 16,
    fontColor: '#0f172a',
    opacity,
  });
  return true;
}

async function pushTextOrShapeLayer(chunk: string, box: BoxPx, ctx: ParseCtx): Promise<void> {
  if (ctx.layers.length >= MAX_LAYERS) return;
  const centerX = Math.round(box.x + box.w / 2);
  const centerY = Math.round(box.y + box.h / 2);

  // Image fill on shape (Canva perfume ads etc.) — add as image layer first
  const embeds = extractBlipEmbedIds(chunk);
  let addedImage = false;
  for (const id of embeds) {
    const ok = await pushPictureLayer(chunk, box, ctx, id);
    if (ok) addedImage = true;
  }

  const spPrChunk = chunk.match(/<p:spPr\b[\s\S]*?<\/p:spPr>/i)?.[0] || '';
  const vectorSvg = !addedImage ? buildVectorShapeSvgDataUrl(spPrChunk, box, ctx.themeColors) : null;

  const text = extractAllText(chunk);
  if (vectorSvg) {
    ctx.layers.push({
      id: uid('shp'),
      type: 'shape',
      text: '',
      imageUrl: vectorSvg,
      x: centerX,
      y: centerY,
      width: box.w,
      height: box.h,
      rotation: box.rot || undefined,
      flipX: box.flipH || undefined,
      flipY: box.flipV || undefined,
      fontSize: 16,
      fontColor: '#0f172a',
      opacity: 1,
    });
  }

  if (text) {
    const txBodyChunk = chunk.match(/<p:txBody\b[\s\S]*?<\/p:txBody>/i)?.[0] || chunk;
    const fontSize = extractFontSizePx(txBodyChunk);
    const fontColor = extractColor(txBodyChunk, '#0f172a', ctx.themeColors);
    const fontMeta = extractFontMeta(txBodyChunk, text);
    const boldFlag = isBold(txBodyChunk) || Boolean(fontMeta.boldHint);
    const italicFlag = isItalic(txBodyChunk) || Boolean(fontMeta.italicHint);
    const lineHeight = extractLineHeight(txBodyChunk, fontSize);
    const letterSpacing = extractLetterSpacingPx(txBodyChunk, text, fontSize);
    const verticalAlign = extractVerticalAlign(txBodyChunk);

    ctx.layers.push({
      id: uid('txt'),
      type: fontSize >= 44 ? 'headline' : text.includes('\n') ? 'subtitle' : 'custom_text',
      text,
      x: centerX,
      y: centerY,
      width: Math.max(8, box.w),
      height: Math.max(8, box.h),
      fontSize,
      fontColor,
      fontFamily: fontMeta.family,
      fontWeight: fontMeta.weight || (boldFlag ? 700 : 400),
      isBold: boldFlag,
      isItalic: italicFlag,
      textAlign: extractAlign(txBodyChunk),
      verticalAlign,
      lineHeight,
      letterSpacing,
      rotation: box.rot || undefined,
      flipX: box.flipH || undefined,
      flipY: box.flipV || undefined,
      opacity: 1,
    });
    return;
  }

  if (addedImage || vectorSvg) return;

  const fill = spPrChunk.match(/<a:solidFill>[\s\S]*?<\/a:solidFill>/i)?.[0];
  if (fill) {
    const color = extractColor(fill, '', ctx.themeColors);
    if (color) {
      ctx.layers.push({
        id: uid('shp'),
        type: 'shape',
        text: '',
        x: centerX,
        y: centerY,
        width: box.w,
        height: box.h,
        rotation: box.rot || undefined,
        flipX: box.flipH || undefined,
        flipY: box.flipV || undefined,
        fontSize: 16,
        fontColor: '#0f172a',
        bgColor: color,
        opacity: extractColorAlpha(fill),
      });
    }
  }
}

/** Extract PowerPoint tables (<p:graphicFrame> / <a:tbl>) into editable cell shapes + text layers. */
function pushTableLayers(chunk: string, box: BoxPx, ctx: ParseCtx): void {
  const tbl = chunk.match(/<a:tbl\b[\s\S]*?<\/a:tbl>/i)?.[0];
  if (!tbl) return;

  const colWidthsPx: number[] = [];
  const colRe = /<a:gridCol\b[^>]*>/gi;
  let cm: RegExpExecArray | null;
  while ((cm = colRe.exec(tbl))) {
    const wEmu = Number(attr(cm[0], 'w') || 0);
    if (wEmu > 0) colWidthsPx.push(emuToPx(wEmu));
  }

  const rowBlocks: { h: number; xml: string }[] = [];
  const trRe = /<a:tr\b([^>]*)>([\s\S]*?)<\/a:tr>/gi;
  let rm: RegExpExecArray | null;
  while ((rm = trRe.exec(tbl))) {
    const hEmu = Number(attr(rm[1] || '', 'h') || 0);
    rowBlocks.push({ h: hEmu > 0 ? emuToPx(hEmu) : 44, xml: rm[2] || '' });
  }
  if (rowBlocks.length === 0) return;

  const totalColW = colWidthsPx.reduce((a, b) => a + b, 0) || box.w;
  const totalRowH = rowBlocks.reduce((a, b) => a + b.h, 0) || box.h;
  const scaleX = box.w / Math.max(1, totalColW);
  const scaleY = box.h / Math.max(1, totalRowH);

  let curY = box.y;
  for (let rIdx = 0; rIdx < rowBlocks.length; rIdx += 1) {
    const row = rowBlocks[rIdx];
    const rowH = Math.max(16, Math.round(row.h * scaleY));
    const cellRe = /<a:tc\b([^>]*)>([\s\S]*?)<\/a:tc>/gi;
    let tcMatch: RegExpExecArray | null;
    let colIdx = 0;
    let curX = box.x;
    while ((tcMatch = cellRe.exec(row.xml))) {
      if (ctx.layers.length >= MAX_LAYERS) return;
      const cellAttrs = tcMatch[1] || '';
      const cellXml = tcMatch[2] || '';
      const colSpan = Math.max(1, Number(attr(cellAttrs, 'gridSpan') || 1));
      const colBaseW =
        colWidthsPx.length > 0
          ? colWidthsPx.slice(colIdx, colIdx + colSpan).reduce((a, b) => a + b, 0) * scaleX
          : box.w / Math.max(1, colSpan);
      const cellW = Math.max(24, Math.round(colBaseW));

      const isMergedCont = attr(cellAttrs, 'hMerge') === '1' || attr(cellAttrs, 'vMerge') === '1';
      if (!isMergedCont) {
        const tcPr = cellXml.match(/<a:tcPr\b[\s\S]*?<\/a:tcPr>/i)?.[0] || '';
        const fillXml = tcPr.match(/<a:solidFill\b[\s\S]*?<\/a:solidFill>/i)?.[0];
        const cellBg = fillXml
          ? extractColor(fillXml, '', ctx.themeColors)
          : rIdx === 0
            ? '#f1f5f9'
            : '#ffffff';
        if (cellBg) {
          ctx.layers.push({
            id: uid('tblbg'),
            type: 'shape',
            text: '',
            x: Math.round(curX + cellW / 2),
            y: Math.round(curY + rowH / 2),
            width: Math.max(8, cellW - 2),
            height: Math.max(8, rowH - 2),
            fontSize: 16,
            fontColor: '#0f172a',
            bgColor: cellBg,
            opacity: fillXml ? extractColorAlpha(fillXml) : 0.92,
          });
        }

        const cellText = extractAllText(cellXml);
        if (cellText && ctx.layers.length < MAX_LAYERS) {
          const fontSize = Math.max(12, Math.min(48, extractFontSizePx(cellXml) || 18));
          const fontColor = extractColor(cellXml, '#0f172a', ctx.themeColors);
          const fontMeta = extractFontMeta(cellXml, cellText);
          const boldFlag = isBold(cellXml) || rIdx === 0 || Boolean(fontMeta.boldHint);
          ctx.layers.push({
            id: uid('tbltxt'),
            type: 'custom_text',
            text: cellText,
            x: Math.round(curX + cellW / 2),
            y: Math.round(curY + rowH / 2),
            width: Math.max(12, cellW - 10),
            height: Math.max(12, rowH - 6),
            fontSize,
            fontColor,
            fontFamily: fontMeta.family,
            fontWeight: fontMeta.weight || (boldFlag ? 700 : 400),
            isBold: boldFlag,
            isItalic: isItalic(cellXml) || Boolean(fontMeta.italicHint),
            textAlign: extractAlign(cellXml),
            verticalAlign: 'middle',
            lineHeight: 1.15,
            opacity: 1,
          });
        }
      }
      curX += cellW;
      colIdx += colSpan;
    }
    curY += rowH;
  }
}

async function parseShapeChunk(
  chunk: string,
  parentGroup: GroupXfrm | null,
  ctx: ParseCtx,
): Promise<void> {
  if (ctx.layers.length >= MAX_LAYERS) return;

  // Nested Canva groups — flatten recursively
  if (/^<p:grpSp\b/i.test(chunk.trim()) || /^<p:grpSp\b/i.test(chunk.slice(0, 20))) {
    const gxfrm = parseGroupXfrm(chunk);
    if (!gxfrm) return;
    // Compose with outer parent if already inside a group
    const absGroup: GroupXfrm = parentGroup
      ? (() => {
          const sx = parentGroup.extCx / Math.max(1, parentGroup.chExtCx);
          const sy = parentGroup.extCy / Math.max(1, parentGroup.chExtCy);
          return {
            offX: parentGroup.offX + (gxfrm.offX - parentGroup.chOffX) * sx,
            offY: parentGroup.offY + (gxfrm.offY - parentGroup.chOffY) * sy,
            extCx: gxfrm.extCx * sx,
            extCy: gxfrm.extCy * sy,
            chOffX: gxfrm.chOffX,
            chOffY: gxfrm.chOffY,
            chExtCx: gxfrm.chExtCx,
            chExtCy: gxfrm.chExtCy,
            rot: (parentGroup.rot + gxfrm.rot) % 360,
            flipH: Boolean(parentGroup.flipH !== gxfrm.flipH),
            flipV: Boolean(parentGroup.flipV !== gxfrm.flipV),
          };
        })()
      : gxfrm;
    for (const child of splitGroupChildren(chunk)) {
      await parseShapeChunk(child, absGroup, ctx);
    }
    return;
  }

  const local = parseXfrmBlock(chunk);
  if (!local) return;
  const box: BoxPx = parentGroup
    ? mapChildBoxThroughGroup(local, parentGroup)
    : {
        x: emuCoordToPx(local.offX),
        y: emuCoordToPx(local.offY),
        w: emuToPx(local.extCx),
        h: emuToPx(local.extCy),
        rot: local.rot,
        flipH: local.flipH,
        flipV: local.flipV,
        rawCx: local.extCx,
        rawCy: local.extCy,
      };
  if (box.w < 2 && box.h < 2) return;

  if (/^<p:graphicFrame\b/i.test(chunk.trim())) {
    pushTableLayers(chunk, box, ctx);
    return;
  }

  if (/^<p:pic\b/i.test(chunk.trim()) || /<p:pic\b/i.test(chunk.slice(0, 40))) {
    await pushPictureLayer(chunk, box, ctx);
    return;
  }

  await pushTextOrShapeLayer(chunk, box, ctx);
}

async function applyBackgroundChunk(
  bgChunk: string,
  docW: number,
  docH: number,
  ctx: ParseCtx,
): Promise<boolean> {
  const bgEmbeds = extractBlipEmbedIds(bgChunk);
  const fullBox: BoxPx = { x: 0, y: 0, w: docW, h: docH };
  for (const embedId of bgEmbeds) {
    const ok = await pushPictureLayer(bgChunk, fullBox, ctx, embedId);
    if (ok) {
      // Tag as background image layer
      const last = ctx.layers[ctx.layers.length - 1];
      if (last) last.id = uid('bg');
      return true;
    }
  }
  const bgGradSvg = buildVectorShapeSvgDataUrl(bgChunk, fullBox, ctx.themeColors);
  if (bgGradSvg) {
    ctx.layers.push({
      id: uid('bg'),
      type: 'shape',
      text: '',
      imageUrl: bgGradSvg,
      x: Math.round(docW / 2),
      y: Math.round(docH / 2),
      width: docW,
      height: docH,
      fontSize: 16,
      fontColor: '#0f172a',
      opacity: 1,
    });
    return true;
  }
  const bgFill = bgChunk.match(/<a:solidFill>[\s\S]*?<\/a:solidFill>/i)?.[0];
  if (bgFill) {
    const bgColor = extractColor(bgFill, '', ctx.themeColors);
    if (bgColor) {
      ctx.layers.push({
        id: uid('bg'),
        type: 'shape',
        text: '',
        x: Math.round(docW / 2),
        y: Math.round(docH / 2),
        width: docW,
        height: docH,
        fontSize: 16,
        fontColor: '#0f172a',
        bgColor,
        opacity: 1,
      });
      return true;
    }
  }
  return false;
}

async function parseSingleSlide(
  zip: ZipLike,
  slidePath: string,
  slideIdx: number,
  docW: number,
  docH: number,
  themeColors: Record<string, string>,
): Promise<ImportedStudioSlide | null> {
  const slideXml = await readZipText(zip, slidePath);
  if (!slideXml) return null;

  const slideDir = slidePath.replace(/\/[^/]+$/, '');
  const relsPath = `${slideDir}/_rels/${slidePath.split('/').pop()}.rels`;
  const relsXml = (await readZipText(zip, relsPath)) || '';
  const rels = parseRels(relsXml);

  const ctx: ParseCtx = { zip, slideDir, rels, layers: [], themeColors };

  // 1) Slide background (<p:bg>); fallback to layout / master background if missing
  const bgChunk = slideXml.match(/<p:bg\b[\s\S]*?<\/p:bg>/i)?.[0];
  let hasBg = false;
  if (bgChunk) {
    hasBg = await applyBackgroundChunk(bgChunk, docW, docH, ctx);
  }
  if (!hasBg) {
    // Try linked slideLayout background
    const layoutTarget = Array.from(rels.values()).find((t) => /slideLayouts\/slideLayout/i.test(t));
    if (layoutTarget) {
      const layoutPath = resolveMediaPath(slideDir, layoutTarget);
      const layoutXml = await readZipText(zip, layoutPath);
      const layoutBg = layoutXml?.match(/<p:bg\b[\s\S]*?<\/p:bg>/i)?.[0];
      if (layoutBg) {
        const layoutDir = layoutPath.replace(/\/[^/]+$/, '');
        const layoutRelsPath = `${layoutDir}/_rels/${layoutPath.split('/').pop()}.rels`;
        const layoutRels = parseRels((await readZipText(zip, layoutRelsPath)) || '');
        const bgCtx: ParseCtx = { zip, slideDir: layoutDir, rels: layoutRels, layers: ctx.layers, themeColors };
        hasBg = await applyBackgroundChunk(layoutBg, docW, docH, bgCtx);
      }
      if (!hasBg) {
        const layoutDir = layoutPath.replace(/\/[^/]+$/, '');
        const layoutRelsPath = `${layoutDir}/_rels/${layoutPath.split('/').pop()}.rels`;
        const layoutRels = parseRels((await readZipText(zip, layoutRelsPath)) || '');
        const masterTarget = Array.from(layoutRels.values()).find((t) => /slideMasters\/slideMaster/i.test(t));
        if (masterTarget) {
          const masterPath = resolveMediaPath(layoutDir, masterTarget);
          const masterXml = await readZipText(zip, masterPath);
          const masterBg = masterXml?.match(/<p:bg\b[\s\S]*?<\/p:bg>/i)?.[0];
          if (masterBg) {
            const masterDir = masterPath.replace(/\/[^/]+$/, '');
            const masterRelsPath = `${masterDir}/_rels/${masterPath.split('/').pop()}.rels`;
            const masterRels = parseRels((await readZipText(zip, masterRelsPath)) || '');
            const mCtx: ParseCtx = { zip, slideDir: masterDir, rels: masterRels, layers: ctx.layers, themeColors };
            await applyBackgroundChunk(masterBg, docW, docH, mCtx);
          }
        }
      }
    }
  }

  for (const chunk of splitTopLevelShapes(slideXml)) {
    await parseShapeChunk(chunk, null, ctx);
  }

  const firstText = ctx.layers.find((l) => l.text && !l.imageUrl)?.text?.split('\n')[0]?.trim();
  return {
    title: firstText ? firstText.slice(0, 48) : `Slide ${slideIdx + 1}`,
    layers: ctx.layers,
  };
}

/**
 * Parse PowerPoint / Canva / Google Slides PPTX (all slides, up to 30) into editable studio layers.
 */
export async function importPptxFile(file: File): Promise<ImportedStudioDesign> {
  if (isLegacyPptFile(file) && !isPptxFile(file)) {
    throw new Error('PPT_LEGACY');
  }
  if (file.size > MAX_PPTX_BYTES) {
    throw new Error('PPTX_TOO_LARGE');
  }

  const buffer = await file.arrayBuffer();
  let zip: ZipLike;
  try {
    const loader = await loadJSZip();
    zip = await loader.loadAsync(buffer);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'PPTX_LOADER_FAIL') throw err;
    throw new Error('PPTX_BAD_ARCHIVE');
  }

  const presentationXml =
    (await readZipText(zip, 'ppt/presentation.xml')) ||
    (await readZipText(zip, 'ppt/Presentation.xml'));
  if (!presentationXml) {
    throw new Error('PPTX_NO_SLIDES');
  }

  const presRelsXml =
    (await readZipText(zip, 'ppt/_rels/presentation.xml.rels')) ||
    (await readZipText(zip, 'ppt/_rels/Presentation.xml.rels')) ||
    '';

  // Parse presentation theme colors if present
  const themePath =
    Object.keys(zip.files).find((k) => /^ppt\/theme\/theme\d+\.xml$/i.test(k) && !zip.files[k]?.dir) ||
    'ppt/theme/theme1.xml';
  const themeXml = await readZipText(zip, themePath);
  const themeColors = parseThemeColors(themeXml);

  const { width: docW, height: docH } = parseSlideSize(presentationXml);
  const slidePaths = findOrderedSlidePaths(presentationXml, presRelsXml, zip);
  if (slidePaths.length === 0) {
    throw new Error('PPTX_NO_SLIDES');
  }

  const slides: ImportedStudioSlide[] = [];
  for (let idx = 0; idx < slidePaths.length; idx += 1) {
    const parsed = await parseSingleSlide(zip, slidePaths[idx], idx, docW, docH, themeColors);
    if (parsed && parsed.layers.length > 0) {
      slides.push(parsed);
    }
  }

  if (slides.length === 0) {
    throw new Error('PPTX_NO_LAYERS');
  }

  const primaryLayers = slides[0].layers;
  let previewDataUrl: string | undefined;
  try {
    previewDataUrl = await renderLayersToCompositeThumb(primaryLayers, docW, docH);
  } catch {
    /* fallback to photo layer */
  }
  if (!previewDataUrl) {
    const rawPhoto = primaryLayers.find((l) => l.imageUrl)?.imageUrl;
    previewDataUrl = await optimizeHomeThumb(rawPhoto);
  }
  slides[0].previewDataUrl = previewDataUrl;

  return {
    width: docW,
    height: docH,
    name: file.name.replace(/\.[^.]+$/, '') || 'Imported Presentation',
    source: 'pptx',
    layers: primaryLayers,
    slides,
    previewDataUrl,
    categoryHint: guessCategoryFromSize(docW, docH),
  };
}
