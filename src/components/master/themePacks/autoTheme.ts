import { packApi, packStatus, type AutoSettings } from '../../../api/themePacks';
import { payBanner } from '../../../themes/themePack/payBanner';
import { IMAGE_VARIANTS, THEME_PACK_SCHEMA, isSafeLink, validateThemePack, type Rule, type ThemePack } from '../../../themes/themePack/themePackSchema';
import { blobOf, formatRules, buildPrompt, draftFromText, examplePack, importImages, uploadDraft, type Draft, type Idea } from './packImport';
import { sharedPalette, type Reference } from './designReference';
import { completePack, followChrome, followOutline, outlineOf } from './completePack';

export const AUTO_DEFAULT: AutoSettings = { images: 'ai', max_images: 5, after: 'publish', price_sar: 0 };

const kebab = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '');
const ALIAS: Record<string, string> = { left: 'start', right: 'end', middle: 'center', center: 'middle', centre: 'center', circle: 'circles', round: 'circles',
  slider: 'carousel', carousel: 'slider', scroll: 'carousel', banner: 'banners', card: 'cards', tile: 'tiles', '5:2': '21:9', '5:1': '4:1', '3:2': '4:3', '2:3': '3:4' };
const TYPES: Record<string, string> = { slideshow: 'hero', slider: 'hero', collection: 'products', collections: 'categories', category: 'categories', product: 'products',
  testimonials: 'reviews', testimonial: 'reviews', features: 'trust_strip', trust: 'trust_strip', promo: 'banner', gallery: 'offers', offer: 'offers', ticker: 'marquee' };
const tidy = (list: any) => (Array.isArray(list) ? list : []).filter((s) => s && typeof s === 'object').map((s) => ({
  ...s, type: TYPES[s.type] || s.type, id: s.id || s.type,
  ...(s.type === 'hero' && !s.slides && s.image ? { slides: [s] } : {}),
}));
const NUMS: Record<string, number> = { limit: 8, columns: 3 };
const imagePath = (v: unknown) => `images/${kebab(String(v ?? '').split('/').pop()!.replace(/\.\w+$/, '')) || 'main'}.webp`;

/** Fits an AI answer to the schema: drops unknown or invalid optional fields and repairs required ones. */
let rights = false;
let keepDates = false;
let kept: Set<string> | null = null;
function fit(r: Rule, v: any, k: string, need: boolean, base?: any, depth = 0): any {
  const or = (d: any) => (need ? base ?? d : undefined);
  switch (r.t) {
    case 'text': return typeof v === 'string' && v.trim() ? v.replace(/<[^>]*>/g, '').replace(/</g, '').trim().slice(0, r.max) : or('');
    case 'num': { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(r.max, Math.max(r.min, Math.round(n))) : or(NUMS[k] ?? r.min); }
    case 'bool': return typeof v === 'boolean' ? v : v === 'true' || v === 'false' ? v === 'true' : or(true);
    case 'enum': {
      const s = String(v ?? '').toLowerCase().trim().replace(/(\d)\s*\/\s*(\d)/, '$1:$2');
      return r.v.find((o) => o.toLowerCase() === s) || (r.v.includes(ALIAS[s]) ? ALIAS[s] : or(r.v[0]));
    }
    case 're': return k === 'endsAt' ? (keepDates && new RegExp(r.re).test(v) ? v : undefined) : kebab(v) || 'item';
    case 'color': {
      const c = String(v ?? '').trim().replace(/^#(\w)(\w)(\w)$/, '#$1$1$2$2$3$3');
      return /^#[0-9a-f]{6}$/i.test(c) ? c : or('#888888');
    }
    case 'link': { const to = typeof v === 'string' ? v.trim().replace(/\s+/g, '-') : v; return isSafeLink(to) ? to : or('/products'); }
    case 'image': if (kept) return kept.has(v) ? v : or([...kept][0]);
      return typeof v === 'string' && v ? imagePath(v) : or('images/main.webp');
    case 'block': return depth < 5 ? fit(THEME_PACK_SCHEMA.block, v, k, need, undefined, depth + 1) : undefined;
    case 'list': {
      const out = (Array.isArray(v) ? v : []).map((x) => fit(r.of, x, k, false, undefined, depth)).filter((x) => x !== undefined).slice(0, r.max);
      return out.length >= Math.max(1, r.min) ? out : undefined;
    }
    case 'kind': return typeof v?.[r.key] === 'string' && Object.prototype.hasOwnProperty.call(r.kinds, v[r.key]) ? fit({ t: 'obj', f: r.kinds[v[r.key]] }, v, k, need, undefined, depth) : undefined;
    case 'obj': {
      const src = typeof v === 'string' && 'en' in r.f ? { en: v, ar: v } : v && typeof v === 'object' && !Array.isArray(v) ? v : need ? {} : null;
      if (!src) return undefined;
      const bi = 'en' in r.f;
      const out: Record<string, any> = {};
      for (const [raw, rule] of Object.entries(r.f)) {
        const key = raw.replace('?', '');
        const req = key === raw;
        let val = bi ? src[key] || src.en || src.ar : src[key];
        if (req && val == null && !need && ['text', 'image'].includes(rule.t) && key !== 'alt') return undefined;
        if (req && val == null && !need && rule.t === 'obj' && 'en' in rule.f && key !== 'alt') return undefined;
        if (!kept && (IMAGE_VARIANTS.includes(key) || (key === 'social' && !rights))) val = undefined;
        const got = fit(rule, val, key, req, base?.[key], depth);
        if (got !== undefined) out[key] = got;
        else if (req) return undefined;
      }
      return Object.keys(out).length || need ? out : undefined;
    }
  }
}

const unique = <T extends { id: string }>(list: T[]) => list.map((x, i) => (list.findIndex((o) => o.id === x.id) < i ? { ...x, id: `${x.id}-${i}` } : x));
const swap = (pack: ThemePack, map: (p: string) => string): ThemePack => JSON.parse(JSON.stringify(pack), (_, v) => (typeof v === 'string' && v.startsWith('images/') ? map(v) : v));

function repair(raw: any, max: number, exists: (id: string) => boolean, copied = false, grid = false, brief = ''): ThemePack {
  raw = { ...raw, sections: tidy(raw.sections) };
  const base = examplePack();
  const name = kebab(String((copied ? raw.name?.en : raw.id) || raw.name?.en || 'theme').replace(/^theme-pack-/, '').replace(/selia/gi, '')).slice(0, 26).replace(/-$/, '') || 'theme';
  let id = `theme-pack-${name}`;
  if (!keepDates && (exists(id) || id === base.id)) id += `-${Date.now().toString(36).slice(-5)}`;
  const { brand, ...rest } = raw;
  if (keepDates && brand) rest.brand = brand;
  const pack: ThemePack = fit(THEME_PACK_SCHEMA.root, { ...rest, preview: 'images/main.webp' }, '', true, { ...base, sections: undefined });
  if (!pack) throw new Error('empty');
  Object.assign(pack, { id, version: '1.0.0', sections: unique(pack.sections) });
  pack.sections = unique(followOutline(pack.sections, outlineOf(brief), pack.style.colors));
  followChrome(pack, brief);
  Object.assign(pack, completePack(pack, rights, copied, grid));
  if (pack.customPages) pack.customPages = unique(pack.customPages).map((p) => ({ ...p, sections: unique(p.sections) }));
  const used = validateThemePack({ ...pack, preview: '' }).images;
  if (!used.length) return pack;
  const kept = used.filter((p) => !p.startsWith('images/import-')).slice(0, max);
  const map = (p: string) => (p.startsWith('images/import-') || kept.includes(p) ? p : kept[used.indexOf(p) % kept.length] || used[0]);
  return swap({ ...pack, preview: used[0] }, map);
}

function ratioFor(pack: ThemePack, path: string) {
  const s = pack.sections.find((x) => JSON.stringify(x).includes(path));
  const r = s?.ratio || (s?.type === 'hero' || s?.type === 'banner' ? '16:9' : '4:3');
  return /^(2|3|4|6):1$/.test(r) ? '21:9' : r;
}

/** Abstract artwork in the theme colors, used when AI photos are off or unavailable. */
function artwork(pack: ThemePack, n: number, ratio: string): Promise<Blob> {
  const [a, b] = ratio.split(':').map(Number);
  const c = document.createElement('canvas');
  c.width = 1280;
  c.height = Math.round((1280 * b) / a);
  const g = c.getContext('2d')!;
  const { primary, accent, text } = pack.style.colors;
  const tones = [primary, accent, text];
  const fill = g.createLinearGradient(0, 0, c.width, c.height);
  fill.addColorStop(0, tones[n % 3]);
  fill.addColorStop(1, tones[(n + 1) % 3]);
  g.fillStyle = fill;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 6; i++) {
    const x = c.width * (((i * 37 + n * 23) % 100) / 100);
    const y = c.height * (((i * 61 + n * 41) % 100) / 100);
    g.beginPath();
    g.arc(x, y, c.height * (0.18 + ((i + n) % 4) * 0.12), 0, Math.PI * 2);
    g.fillStyle = g.strokeStyle = `rgba(255,255,255,${0.06 + (i % 3) * 0.04})`;
    g.lineWidth = 18;
    if ((i + n) % 2) g.stroke(); else g.fill();
  }
  return new Promise((ok, no) => c.toBlob((blob) => (blob ? ok(blob) : no(new Error('canvas'))), 'image/webp', 0.85));
}

/** Fills missing images. Returns whether AI photos failed and artwork was used. */
export async function fillImages(d: Draft, ai: boolean, notes: Record<string, string>, step: (n: number, of: number) => void) {
  const images = { ...d.images };
  const todo = d.wanted.filter((p) => !images[p]);
  const { primary, accent } = d.pack.style.colors;
  let failed = false;
  for (const [i, p] of todo.entries()) {
    step(i + 1, todo.length);
    const ratio = ratioFor(d.pack, p);
    if (ai && !failed) {
      const what = notes[p] || `${p.slice(7).replace(/\.\w+$|-/g, ' ')} for: ${d.pack.description.en}`;
      try {
        images[p] = blobOf(await packApi.admin.aiImage(`${what}. Color mood ${primary} and ${accent}.`.slice(0, 900), ratio));
        continue;
      } catch (e) {
        failed = [0, 429, 502, 503].includes(packStatus(e));
      }
    }
    images[p] = await artwork(d.pack, i, ratio);
  }
  return { images, failed };
}

const merge = (a: any, b: any): any => {
  if (!b || typeof b !== 'object' || Array.isArray(b) || !a || typeof a !== 'object' || Array.isArray(a)) return b;
  const out = { ...a };
  for (const k of Object.keys(b)) if (b[k] === null) delete out[k]; else out[k] = merge(a[k], b[k]);
  return out;
};

/** AI edits for the customizer: one section, a new section, or the whole design. */
export const packAi = {
  image: async (prompt: string) => blobOf(await packApi.admin.aiImage(`${prompt}.`, '16:9')),
  async edit(pack: ThemePack, ask: string, mode: 'section' | 'add' | 'design', current?: any) {
    const root = (THEME_PACK_SCHEMA.root as any).f;
    const images = validateThemePack(pack, pack.preview.startsWith('/')).images;
    const { style, topBar, header, footer, pages } = pack;
    const now = mode === 'design' ? { style, topBar, header, footer, pages } : mode === 'section' ? current : undefined;
    const task = mode === 'design' ? 'Return only the changed fields of the object below, in the same shape.'
      : mode === 'section' ? 'Return the complete edited section object. Keep its id and type. Use null to remove an optional field.'
      : 'Return one complete new section object.';
    const answer = await packApi.admin.aiEdit([
      `Store: ${pack.name.en}. ${pack.description.en}`, `Request: ${ask}`, task,
      'Every text needs both "en" and natural "ar". Change only what was asked. Do not invent discounts, prices, delivery promises or statistics unless the request states them.',
      `Colors now: ${JSON.stringify(style.colors)}`, `Use only these image paths: ${images.join(' ')}`,
      now ? `Current: ${JSON.stringify(now)}` : '', formatRules(),
    ].join('\n\n'));
    kept = new Set(images);
    keepDates = true;
    try {
      if (mode === 'design') {
        const next: any = { ...pack };
        for (const k of ['style', 'topBar', 'header', 'footer', 'pages'] as const) {
          if (answer[k]) next[k] = fit(root[k] || root[`${k}?`], merge((pack as any)[k], answer[k]), k, true, (pack as any)[k]) ?? (pack as any)[k];
          if (next[k] === undefined) delete next[k];
        }
        return next;
      }
      const raw = answer.section || answer.sections?.[0] || answer;
      const src = mode === 'section' ? { ...merge(current, raw), id: current.id, type: current.type } : { ...tidy([raw])[0], visible: true };
      const out = fit(root.sections.of, src, '', true, current);
      if (!out) throw new Error('empty');
      return out;
    } finally {
      kept = null;
      keepDates = false;
    }
  },
};

/** Pasted AI answers get the same repair as generated ones. */
export function pastedDraft(text: string) {
  const first = draftFromText(text);
  const raw = first.raw;
  if (!raw || !Array.isArray(raw.sections)) return first;
  rights = keepDates = true;
  try {
    const pack = first.draft ? completePack(first.draft.pack, true) : repair(raw, 80, () => false);
    const { errors, images } = validateThemePack(pack);
    return errors.length ? first : { draft: { pack, images: {}, wanted: images } as Draft, errors };
  } catch {
    return first;
  }
}

export type AutoStep = ['read' | 'build' | 'images' | 'upload', number?, number?];

/** Idea → theme → images → optionally saved. */
export async function autoTheme(idea: Idea, refs: Reference[], shots: string[], s: AutoSettings, exists: (id: string) => boolean, step: (...a: AutoStep) => void) {
  let full = idea;
  const matched = Boolean(refs.length || idea.link.trim());
  if ((idea.link.trim() && !idea.site) || (refs.length && !/^3\. /m.test(idea.text))) {
    step('read');
    try {
      const r = await packApi.admin.brief(idea.text, 'en', idea.link.trim(), { shots, palette: sharedPalette(refs), rights: idea.rights });
      if (!r?.brief) throw new Error('brief');
      full = { ...idea, site: r.site || idea.site, text: r.brief, category: idea.category || r.category };
    } catch (e) {
      if (!refs.length) throw e;
    }
  }
  step('build');
  const count = outlineOf(full.text).length;
  const prompt = `${buildPrompt({ ...full, refs })}${count ? `\n\nWrite exactly ${count} sections, one per bracketed section part, in that order. [type layout CxN] means C columns and N items.` : ''}\n\nUse at most ${s.max_images} images.${matched ? ' This overrides the image count in the matching rules.' : ''}`;
  const res = await packApi.admin.aiTheme(prompt, shots);
  rights = full.rights;
  keepDates = false;
  const copied = matched && !full.rights;
  const grid = /grid/i.test(idea.text) && !/^3\. /m.test(idea.text);
  const pack = repair(res.theme, s.max_images, exists, copied, grid, full.text);
  const drawn: Record<string, Blob> = {};
  for (const [i, sec] of pack.sections.entries()) {
    if (sec.type === 'banner' && (sec.payments ?? /pay|checkout/.test(sec.id))) {
      pack.sections[i] = await payBanner(pack, sec, async (b, name) => { drawn[`images/${name}.webp`] = b; return `images/${name}.webp`; });
    }
  }
  const { errors, images: wanted } = validateThemePack(pack);
  if (errors.length) throw new Error(errors[0]);
  const notes = Object.fromEntries(Object.entries(res.images || {}).map(([k, v]) => [imagePath(k), v]));
  const draft: Draft = { pack, wanted, images: drawn };
  if (full.rights && full.site) draft.images = { ...drawn, ...await importImages(draft, full.site, (n) => step('images', n, wanted.length)) };
  let failed = false;
  if (s.images !== 'manual') ({ images: draft.images, failed } = await fillImages(draft, s.images === 'ai', notes, (n, of) => step('images', n, of)));
  if (s.after === 'review' || wanted.some((p) => !draft.images[p])) return { draft, failed, saved: false };
  await uploadDraft(draft, false, (n) => step('upload', n, wanted.length), { price_sar: s.price_sar, status: s.after === 'publish' ? 'published' : 'draft' });
  return { draft, failed, saved: true };
}
