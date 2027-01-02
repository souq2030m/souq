/**
 * Souq theme pack format. Spec: docs/51-souq-theme-pack-format.md
 * One schema drives the ZIP check, the customizer and (generated) server validation.
 * After editing run: npx tsx scripts/themes/theme-pack.ts schema
 */
import { isRemovedThemeId } from '../../auth/defaultTheme';
import { AR_GOOGLE_FONTS, EN_BODY_FONTS, EN_DISPLAY_FONTS } from '../souqSelia/data/googleFonts';

export type BiText = { en: string; ar: string };
type Colors = Record<string, string>;

export type ThemePackBlock = { kind: string; [key: string]: any; children?: ThemePackBlock[] };
export type ThemePackSection = {
  id: string;
  type: string;
  layout?: string;
  visible: boolean;
  title?: BiText;
  subtitle?: BiText;
  colors?: Colors;
  [key: string]: any;
};

type ThemePackPage = { id: string; title: BiText; inMenu?: boolean; sections: ThemePackSection[] };

export type MenuLink = { label: BiText; link: string; highlight?: boolean; dropdown?: MenuLink[] };

export type ThemePack = {
  format: number;
  id: string;
  version: string;
  name: BiText;
  description: BiText;
  category: string;
  preview: string;
  style: {
    colors: Colors;
    fonts: { headingEn: string; bodyEn: string; headingAr: string; bodyAr: string };
    radius: number;
    spacing: string;
    buttonShape: string;
    productCard: string;
    contentWidth: number;
    headingAlign?: string;
    headingSize?: string;
    cardButton?: string;
    cardRatio?: string;
    bannerButton?: string;
    frame?: string;
    motion?: { reveal?: string; speed?: string; hover?: string; heroEffect?: string; parallax?: boolean; smoothScroll?: boolean };
  };
  brand?: { logo?: string };
  topBar?: { visible: boolean; text: BiText; link?: string; colors?: Colors; endsAt?: string; countdown?: boolean; links?: MenuLink[]; social?: { network: string; link: string }[] };
  header: { layout: string; sticky: boolean; colors?: Colors; menu?: MenuLink[]; searchBar?: boolean; showCategories?: boolean };
  footer: { layout: string; payments?: boolean; about?: BiText; colors?: Colors; groups?: { title: BiText; links: MenuLink[] }[]; help?: { title: BiText; text?: BiText; button?: MenuLink } };
  pages?: { shopLayout?: string; shopFilters?: boolean; shopColumns?: number; productLayout?: string; productDelivery?: boolean; productPayments?: boolean; productTogether?: boolean; productReviews?: boolean; productTrust?: boolean };
  sections: ThemePackSection[];
  customPages?: ThemePackPage[];
};

export type Rule =
  | { t: 'text'; max: number }
  | { t: 'num'; min: number; max: number }
  | { t: 'bool' | 'color' | 'link' | 'image' | 'block' }
  | { t: 'enum'; v: string[] }
  | { t: 're'; re: string; msg: string }
  | { t: 'obj'; f: Shape }
  | { t: 'list'; of: Rule; min: number; max: number }
  | { t: 'kind'; key: string; kinds: Record<string, Shape> };
/** Keys ending in "?" are optional. Unknown keys are rejected. */
export type Shape = Record<string, Rule>;

const text = (max: number): Rule => ({ t: 'text', max });
const num = (min: number, max: number): Rule => ({ t: 'num', min, max });
const bool: Rule = { t: 'bool' };
const oneOf = (list: string | string[]): Rule => ({ t: 'enum', v: typeof list === 'string' ? list.split(' ') : list });
const match = (re: string, msg: string): Rule => ({ t: 're', re, msg });
const obj = (f: Shape): Rule => ({ t: 'obj', f });
const list = (of: Rule, min: number, max: number): Rule => ({ t: 'list', of, min, max });
const byKind = (key: string, kinds: Record<string, Shape>, common: Shape = {}): Rule => ({
  t: 'kind',
  key,
  kinds: Object.fromEntries(Object.entries(kinds).map(([k, f]) => [k, { [key]: oneOf([k]), ...common, ...f }])),
});

const color: Rule = { t: 'color' };
const link: Rule = { t: 'link' };
const image: Rule = { t: 'image' };
const block: Rule = { t: 'block' };
const bi = (max = 160) => obj({ en: text(max), ar: text(max) });
/** Optional extra versions of an `image`. */
export const IMAGE_VARIANTS = ['mobileImage', 'imageAr', 'mobileImageAr', 'mobileBackgroundImage'];
export const COLOR_KEYS = ['primary', 'onPrimary', 'accent', 'background', 'surface', 'text', 'muted', 'border'];
const colorSet = (opt: string): Rule => obj(Object.fromEntries(COLOR_KEYS.map((k) => [k + opt, color])));
const colors = colorSet('?');
const button = obj({ label: bi(60), link });
const align = oneOf('start center end');
const source = oneOf('latest featured on_sale');
const columns = num(1, 6);
const limit = num(1, 24);
const id = match('^[a-z0-9]+(-[a-z0-9]+)*$', 'lowercase-kebab id');
const ratio = oneOf('1:1 4:3 3:4 4:5 16:9 2:1 21:9 3:1 4:1 6:1');
const gap = num(0, 64);
const mobileColumns = num(1, 3);
const reveal = oneOf('none fade fade-up zoom slide stagger');

const box: Shape = {
  'gap?': num(0, 96),
  'padding?': num(0, 160),
  'align?': align,
  'background?': color,
  'backgroundImage?': image,
  'mobileBackgroundImage?': image,
  'radius?': num(0, 64),
  'grow?': num(1, 6),
  children: list(block, 1, 24),
};
const blockRule = byKind(
  'kind',
  {
    row: { 'stackOnMobile?': bool, ...box },
    column: box,
    grid: { columns, 'mobileColumns?': num(1, 3), ...box },
    heading: { text: bi(), 'size?': oneOf('sm md lg xl'), 'color?': color, 'align?': align },
    text: { text: bi(1200), 'color?': color, 'align?': align },
    image: { image, 'mobileImage?': image, 'imageAr?': image, 'mobileImageAr?': image, alt: bi(), 'ratio?': ratio, 'radius?': num(0, 64), 'link?': link },
    button: { label: bi(60), link, 'variant?': oneOf('solid outline link') },
    products: { source, limit, 'columns?': columns },
    categories: { limit, 'columns?': columns },
  },
  { 'hideOn?': oneOf('mobile desktop') },
);

const slide = obj({ image, 'mobileImage?': image, 'imageAr?': image, 'mobileImageAr?': image, 'alt?': bi(), 'title?': bi(), 'subtitle?': bi(300), 'button?': button, 'align?': align,
  'highlight?': bi(40), 'valign?': oneOf('top middle bottom'), 'link?': link, 'shade?': num(0, 90), 'textColor?': color });
const section = byKind(
  'type',
  {
    hero: { layout: oneOf('slider split fullscreen boxed'), 'ratio?': ratio, slides: list(slide, 1, 8) },
    banner: { 'highlight?': bi(40), 'button?': button, 'image?': image, 'mobileImage?': image, 'imageAr?': image, 'mobileImageAr?': image, 'align?': align, 'size?': oneOf('sm md lg'), 'payments?': bool },
    trust_strip: {
      layout: oneOf('row cards'),
      items: list(obj({ icon: oneOf('truck shield refresh headset gift card star clock'), title: bi(80), 'text?': bi() }), 1, 6),
    },
    categories: { layout: oneOf('circles cards carousel tiles bubbles'), limit, 'flow?': oneOf('scroll grid'), 'columns?': columns, 'mobileColumns?': mobileColumns, 'gap?': gap },
    products: {
      layout: oneOf('grid carousel spotlight'), source, limit, 'columns?': columns, 'button?': button, 'tabs?': bool, 'gap?': gap,
      'bar?': obj({ background: color, color, 'button?': button }),
    },
    offers: { layout: oneOf('banners bento strip circles carousel'), 'columns?': columns, 'mobileColumns?': mobileColumns, 'ratio?': ratio, 'gap?': gap, items: list(slide, 1, 12) },
    editorial: { layout: oneOf('image-start image-end overlay'), image, 'mobileImage?': image, 'imageAr?': image, 'mobileImageAr?': image, body: bi(1200), 'button?': button },
    faq: { layout: oneOf('accordion two-column'), items: list(obj({ question: bi(200), answer: bi(1200) }), 1, 20) },
    reviews: { layout: oneOf('cards carousel elevated'), limit },
    blog: { layout: oneOf('grid list'), limit },
    marquee: { items: list(obj({ text: bi(80) }), 1, 10) },
    custom: { root: block },
  },
  { id, visible: bool, 'title?': bi(), 'subtitle?': bi(300), 'animation?': reveal, 'spacing?': num(0, 160), 'headingAlign?': align, 'colors?': colors },
);

const enFont = oneOf([...new Set([...EN_DISPLAY_FONTS, ...EN_BODY_FONTS].map((f) => f.family))]);
const arFont = oneOf(AR_GOOGLE_FONTS.map((f) => f.family));

const packRule: Shape = {
  format: num(1, 1),
  id: match('^theme-pack-[a-z0-9]+(-[a-z0-9]+)*$', 'id like theme-pack-desert-gold'),
  version: match('^[0-9]+\\.[0-9]+\\.[0-9]+$', 'version like 1.0.0'),
  name: bi(60),
  description: bi(300),
  category: oneOf('general fashion beauty perfume food electronics gifts home jewelry kids'),
  preview: image,
  style: obj({
    colors: colorSet(''),
    fonts: obj({ headingEn: enFont, bodyEn: enFont, headingAr: arFont, bodyAr: arFont }),
    radius: num(0, 40),
    spacing: oneOf('compact normal airy'),
    buttonShape: oneOf('square rounded pill'),
    productCard: oneOf('minimal bordered elevated overlay'),
    contentWidth: num(960, 1600),
    'headingAlign?': align,
    'headingSize?': oneOf('sm md lg'),
    'cardButton?': oneOf('solid outline hidden'),
    'cardRatio?': oneOf('1:1 4:5 3:4 4:3'),
    'bannerButton?': oneOf('solid outline'),
    'frame?': oneOf('full boxed'),
    'motion?': obj({
      'reveal?': reveal,
      'speed?': oneOf('normal slow fast'),
      'hover?': oneOf('none zoom lift swap'),
      'heroEffect?': oneOf('none fade zoom'),
      'parallax?': bool,
      'smoothScroll?': bool,
    }),
  }),
  'brand?': obj({ 'logo?': image }),
  'topBar?': obj({ visible: bool, text: bi(), 'link?': link, 'colors?': colors,
    'endsAt?': match('^20[0-9]{2}-[01][0-9]-[0-3][0-9]T[0-2][0-9]:[0-5][0-9]$', 'date like 2027-12-31T23:59'),
    'countdown?': bool, 'links?': list(button, 1, 5), 'social?': list(obj({ network: oneOf('instagram facebook youtube tiktok snapchat x'), link }), 1, 6) }),
  header: obj({
    layout: oneOf('classic centered minimal two-row mega'), sticky: bool, 'searchBar?': bool, 'showCategories?': bool,
    'menu?': list(obj({ label: bi(40), link, 'highlight?': bool, 'dropdown?': list(button, 1, 10) }), 1, 10), 'colors?': colors,
  }),
  footer: obj({
    layout: oneOf('columns centered minimal'), 'about?': bi(400), 'payments?': bool,
    'help?': obj({ title: bi(80), 'text?': bi(200), 'button?': button }),
    'groups?': list(obj({ title: bi(60), links: list(button, 1, 10) }), 1, 5),
    'colors?': colors,
  }),
  'pages?': obj({
    'shopLayout?': oneOf('classic luxury minimal list magazine sidebar'),
    'shopFilters?': bool,
    'shopColumns?': num(2, 4),
    'productLayout?': oneOf('studio stacked podium split gallery centered wide'),
    'productDelivery?': bool, 'productPayments?': bool, 'productTogether?': bool, 'productReviews?': bool, 'productTrust?': bool,
  }),
  sections: list(section, 1, 30),
  'customPages?': list(obj({ id, title: bi(40), 'inMenu?': bool, sections: list(section, 1, 8) }), 1, 5),
};

export const THEME_PACK_SCHEMA = {
  root: obj(packRule),
  block: blockRule,
  patterns: {
    color: '^#[0-9a-fA-F]{6}$',
    link: '^(\\/(?!\\/)[A-Za-z0-9_\\-/?=&%.]*|#[A-Za-z0-9_-]*|https:\\/\\/[A-Za-z0-9_.-]+(\\/[A-Za-z0-9_\\-/?=&%.#]*)?)$',
    image: '^images\\/[a-z0-9]+(-[a-z0-9]+)*\\.(webp|png|jpe?g)$',
    stored: '^\\/images\\/uploads\\/[A-Za-z0-9_-]+\\/[A-Za-z0-9_-]+\\.(webp|png|jpe?g|gif|avif)$',
    html: '<\\/?[a-zA-Z!]',
  },
};
const P = THEME_PACK_SCHEMA.patterns;
const test = (re: string, v: unknown) => typeof v === 'string' && new RegExp(re).test(v);
export const isSafeLink = (v: unknown) => test(P.link, v);

type Ctx = { errors: string[]; images: Set<string>; depth: number; stored: boolean };
const fail = (c: Ctx, path: string, msg: string) => {
  if (c.errors.length < 50) c.errors.push(`${path}: ${msg}`);
};
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function check(r: Rule, v: any, p: string, c: Ctx): void {
  const need = (ok: boolean, msg: string) => ok || fail(c, p, msg);
  switch (r.t) {
    case 'text':
      return void need(typeof v === 'string' && v.length <= r.max && !test(P.html, v), `plain text up to ${r.max} characters`);
    case 'num':
      return void need(Number.isInteger(v) && v >= r.min && v <= r.max, `whole number ${r.min}-${r.max}`);
    case 'bool':
      return void need(typeof v === 'boolean', 'true or false');
    case 'enum':
      return void need(r.v.includes(v), `one of: ${r.v.join(', ')}`);
    case 're':
      return void need(test(r.re, v), r.msg);
    case 'color':
      return void need(test(P.color, v), 'color like #1A2B3C');
    case 'link':
      return void need(test(P.link, v), 'store path like /products, #section-id, or https:// URL');
    case 'image':
      if (test(c.stored ? P.stored : P.image, v)) c.images.add(v);
      else fail(c, p, c.stored ? 'uploaded image required' : 'image path like images/hero-banner.webp (webp, png, jpg)');
      return;
    case 'block':
      if (c.depth >= 6) return fail(c, p, 'blocks nested deeper than 6 levels');
      c.depth++;
      check(blockRule, v, p, c);
      c.depth--;
      return;
    case 'list':
      if (!Array.isArray(v) || v.length < r.min || v.length > r.max) return fail(c, p, `list of ${r.min}-${r.max} items`);
      return v.forEach((entry, i) => check(r.of, entry, `${p}[${i}]`, c));
    case 'kind':
      if (typeof v?.[r.key] !== 'string' || !has(r.kinds, v[r.key])) {
        return fail(c, `${p}.${r.key}`, `one of: ${Object.keys(r.kinds).join(', ')}`);
      }
      return check(obj(r.kinds[v[r.key]]), v, p, c);
    case 'obj': {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return fail(c, p, 'must be an object');
      const known = new Set<string>();
      for (const [raw, rule] of Object.entries(r.f)) {
        const optional = raw.endsWith('?');
        const key = optional ? raw.slice(0, -1) : raw;
        known.add(key);
        if (v[key] !== undefined) check(rule, v[key], `${p}.${key}`, c);
        else if (!optional) fail(c, `${p}.${key}`, 'required');
      }
      for (const key of Object.keys(v)) if (!known.has(key)) fail(c, `${p}.${key}`, 'unknown field');
    }
  }
}

/** `stored` accepts uploaded media URLs; the default accepts paths inside a ZIP. */
export function validateThemePack(data: unknown, stored = false): { pack: ThemePack | null; errors: string[]; images: string[] } {
  const ctx: Ctx = { errors: [], images: new Set(), depth: 0, stored };
  check(THEME_PACK_SCHEMA.root, data, 'theme', ctx);
  const value = data as ThemePack;
  if (typeof value?.id === 'string') {
    if (isRemovedThemeId(value.id) || value.id.includes('selia')) fail(ctx, 'theme.id', 'reserved name');
    if (value.id.length > 48) fail(ctx, 'theme.id', 'at most 48 characters');
  }
  const unique = (items: unknown, path: string) => {
    const ids = new Set<string>();
    for (const s of Array.isArray(items) ? items : []) {
      if (s && ids.has(s.id)) fail(ctx, path, `duplicate id "${s.id}"`);
      if (s) ids.add(s.id);
    }
  };
  unique(value?.sections, 'theme.sections');
  unique(value?.customPages, 'theme.customPages');
  if (Array.isArray(value?.customPages)) value.customPages.forEach((p, i) => unique(p?.sections, `theme.customPages[${i}].sections`));
  return { pack: ctx.errors.length ? null : value, errors: ctx.errors, images: [...ctx.images] };
}
