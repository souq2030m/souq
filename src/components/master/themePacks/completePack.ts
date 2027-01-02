import { PAGE_ALIASES } from '../../../themes/themePack/standardPages';
import type { BiText, MenuLink, ThemePack, ThemePackSection } from '../../../themes/themePack/themePackSchema';

const bi = (en: string, ar: string): BiText => ({ en, ar });
const go = (en: string, ar: string, link: string): MenuLink => ({ label: bi(en, ar), link });
const PATHS = ['', 'home', 'products', 'shop', 'categories', 'cart', 'checkout', 'account', 'profile', 'tracking', 'order-tracking'];
const GUESS: [RegExp, string][] = [[/track/, '/tracking'], [/contact|help|support/, '/contact'], [/about|story/, '/about'], [/account|login|profile|wish/, '/account'],
  [/cart|bag/, '/cart'], [/return|refund/, '/refund'], [/ship|deliver/, '/shipping'], [/privacy/, '/privacy'], [/terms/, '/terms'], [/categor|collection/, '/categories']];

const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
};
const mix = (a: string, b: string, w: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - w) + parseInt(b.slice(i, i + 2), 16) * w).toString(16).padStart(2, '0')).join('').toUpperCase();

/** Keeps text readable wherever a part overrides only some colors. */
function readable(c: Record<string, string> | undefined, base: Record<string, string>) {
  if (!c) return;
  const bg = c.background || base.background;
  const far = (x: string, y: string) => Math.abs(light(x) - light(y)) > 70;
  const ink = (x: string) => (light(x) > 140 ? '#111111' : '#FFFFFF');
  if (!far(c.text || base.text, bg)) c.text = ink(bg);
  const text = c.text || base.text;
  if (c.background) {
    if (!c.muted || !far(c.muted, bg)) c.muted = mix(text, bg, 0.25);
    c.surface ||= mix(bg, text, 0.08);
    c.border ||= mix(bg, text, 0.18);
  }
  if (c.primary && !far(c.onPrimary || base.onPrimary, c.primary)) c.onPrimary = ink(c.primary);
}

const OFFER = /[\d٠-٩][\d,.]*\s*(sar|ريال|ر\.س)|\bsar\s*\d|[\d٠-٩]\s*[%٪]|[%٪]\s*[\d٠-٩]|\b(free|installments?|clearance|flash sale|\d+[- ](hours?|months?|days?))\b/i;
const SAFE = [bi('Discover our collection', 'اكتشف تشكيلتنا'), bi('Fresh picks for you', 'مختارات جديدة لك'), bi('Find what suits you', 'اعثر على ما يناسبك'), bi('Explore something new', 'استكشف كل جديد')];
const isBi = (v: any): v is BiText => v && typeof v.en === 'string' && typeof v.ar === 'string';

/** Removes discounts and promises copied from someone else's store. */
function scrub(v: any, key = '', n = { i: 0 }): any {
  if (Array.isArray(v)) return v.map((x) => scrub(x, key, n));
  if (!v || typeof v !== 'object') return v;
  if (isBi(v)) {
    if (!OFFER.test(v.en)) return v;
    return ['subtitle', 'highlight', 'about'].includes(key) ? undefined : key === 'label' ? bi('Explore', 'استكشف') : SAFE[n.i++ % SAFE.length];
  }
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrub(x, k, n)]).filter(([, x]) => x !== undefined));
}

type Part = { type: string; layout?: string; cols: number; count: number; note: string };

/** Sections listed in an analysed brief as "4. [offers banners 2x6] ...". */
export const outlineOf = (brief: string): Part[] => [...brief.matchAll(/^\d+\. \[(\w+)(?: ([\w-]+))? (\d+)x(\d+)\](.*)$/gm)]
  .map(([, type, layout, c, n, note]) => ({ type, layout, cols: Number(c), count: Number(n), note })).filter((o) => !['topBar', 'header', 'footer'].includes(o.type))
  .map((o) => (o.layout === 'circles' && /categor|department/i.test(o.note) ? { ...o, type: 'categories', layout: undefined } : o));

/** Applies header, top bar and footer details the analysis saw. */
export function followChrome(pack: ThemePack, brief: string) {
  const note = (k: string) => brief.match(new RegExp(`\\[(${k}) [^\\]]*\\](.*)`))?.[2] || '';
  const top = note('topBar'), head = note('header'), foot = note('footer');
  if (pack.topBar && /countdown|timer/i.test(top)) pack.topBar.countdown = true;
  if (/search/i.test(head) && /logo/i.test(head) && /cent(er|re)/i.test(head) && /below|under|beneath/i.test(head)) pack.header.layout = 'mega';
  if (/payment/i.test(foot)) pack.footer.payments = true;
  if (/help|support bar|chat/i.test(foot)) pack.footer.help ||= { title: bi('Need help?', 'تحتاج مساعدة؟'), button: go('Contact us', 'اتصل بنا', '/contact') };
}

const picsOf = (s: ThemePackSection): any[] => (s.type === 'hero' ? s.slides : s.type === 'offers' ? s.items
  : s.type === 'editorial' ? [{ image: s.image, title: s.title, subtitle: s.subtitle, button: s.button }] : []);
const family = (t: string) => (['hero', 'offers', 'editorial', 'banner', 'marquee'].includes(t) ? 'promo' : t);
const slug = (p: Part, i: number) => `${p.type.replace('_', '-')}-${i + 1}`;

/** Builds the home page in the order found by the analysis, reusing the drafted sections and filling any that were skipped. */
export function followOutline(list: ThemePackSection[], plan: Part[], base: Record<string, string>): ThemePackSection[] {
  if (plan.length < 3) return list;
  const pool = [...list];
  const images = [...new Set(list.flatMap((s) => picsOf(s).map((p) => p.image)))];
  const take = (ok: (s: ThemePackSection) => boolean, reach = pool.length) => {
    const i = pool.slice(0, reach).findIndex(ok);
    return i < 0 ? undefined : pool.splice(i, 1)[0];
  };
  let used = 0;
  const pic = () => images[used++ % images.length];
  return plan.slice(0, 24).flatMap((p, i): ThemePackSection[] => {
    const has = (re: RegExp) => re.test(p.note);
    const bg = p.note.match(/#[0-9a-f]{6}/i)?.[0];
    const id = slug(p, i);
    const title = SAFE[i % SAFE.length];
    const shop = go('Shop now', 'تسوق الآن', '/products');
    const pay = (['banner', 'trust_strip'].includes(p.type) || (p.type === 'offers' && p.layout === 'strip')) && has(/pay|installment|bank/i);
    let s = take((x) => x.type === p.type && (p.type !== 'offers' || (p.layout === 'strip') === (x.items.length === 1)), family(p.type) === 'promo' ? 2 : 6)
      || (family(p.type) === 'promo' ? take((x) => family(x.type) === 'promo', 1) : undefined);
    if (pay) {
      return [{ id: s?.id || id, type: 'banner', visible: true, size: 'md', align: 'center', payments: true, title: bi('Easy, secure checkout', 'إتمام شراء سهل وآمن'),
        colors: s?.colors?.background ? s.colors : { background: bg || '#111111', text: '#FFFFFF' } }];
    }
    const colors = s?.colors || (bg ? { background: bg } : undefined);
    if (p.type === 'banner') {
      if (s?.type === 'banner') return [s];
      const from = s ? picsOf(s)[0] || s.items?.[0] : {};
      return [{ id: s?.id || id, type: 'banner', visible: true, size: i === 0 ? 'lg' : 'sm', title: from?.title || from?.text || s?.title || title, button: from?.button || shop,
        ...(i === 0 && from?.image && { image: from.image }), colors: colors || { background: base.text, text: base.background } }];
    }
    if (p.type === 'offers') {
      if (!images.length) return s ? [s] : [];
      const own = s ? picsOf(s) : [];
      const layout = p.layout || 'banners';
      const n = layout === 'strip' ? 1 : Math.min(8, Math.max(p.count || own.length || p.cols || 2, 2));
      const items = Array.from({ length: n }, (_, k) => own[k] || { image: pic(), title: k ? SAFE[(i + k) % SAFE.length] : s?.title || title, link: '/products', ...(n === 1 && { button: shop }) });
      const ratio = s?.ratio || (layout === 'strip' ? '21:9' : layout === 'circles' ? undefined : has(/square/i) || n > 4 ? '1:1' : '4:3');
      return [{ id: s?.id || id, type: 'offers', visible: true, layout, ...(s?.title && layout !== 'strip' && { title: s.title }), ...(ratio && layout !== 'circles' && { ratio }),
        ...(layout !== 'strip' && { columns: Math.min(6, p.cols || s?.columns || (layout === 'circles' ? 6 : Math.min(n, 4))), gap: s?.gap ?? 8 }), items }];
    }
    if (s && s.type !== p.type) s = undefined;
    const cols = p.cols >= 2 ? Math.min(6, p.cols) : undefined;
    if (p.type === 'products') {
      const out: ThemePackSection = { id, type: 'products', visible: true, layout: 'grid', source: 'featured', limit: 8, title, ...s, ...(cols && { columns: cols }) };
      if (has(/carousel|scroll|slider/i)) out.layout = 'carousel';
      if (!out.bar && bg && has(/bar|band|strip/i)) out.bar = { background: bg, color: light(bg) > 140 ? '#111111' : '#FFFFFF', button: shop };
      return [out];
    }
    if (p.type === 'categories') return [{ id, type: 'categories', visible: true, layout: 'circles', limit: 12, ...s }];
    if (p.type === 'reviews') return [{ id, type: 'reviews', visible: true, layout: 'cards', limit: 3, ...s, ...(has(/shadow|elevated|float|overlap|google/i) && { layout: 'elevated', limit: Math.max(6, s?.limit || 0) }) }];
    if (p.type === 'blog') return [s || { id, type: 'blog', visible: true, layout: 'grid', limit: 3 }];
    return s ? [s] : [];
  });
}

/** Turns common near-misses into the layout the playbook intends. */
function reshape(list: ThemePackSection[]) {
  const out: ThemePackSection[] = [];
  list.forEach((s, i) => {
    const next = list[i + 1];
    const one = s.type === 'offers' && s.items.length === 1 ? s.items[0] : s.type === 'hero' && i > 2 && s.slides.length === 1 ? s.slides[0] : null;
    const band = s.type === 'banner' ? s : one && /^(4|6):1$/.test(s.ratio || '') && s.colors?.background ? one : null;
    if (band && next?.type === 'products' && !next.bar && (band.title || band.highlight || next.title) && s.colors?.background) {
      next.title = band.title || band.highlight || next.title;
      next.bar = { background: s.colors.background, color: s.colors.text || '#FFFFFF', ...(band.button && { button: band.button }) };
      return;
    }
    if (one && s.type === 'hero') {
      const { slides: _, ...rest } = s;
      s = { ...rest, type: 'offers', layout: 'strip', ratio: s.ratio || '21:9', items: [one] };
    }
    if (s.type === 'banner') s.size ||= i < 3 ? 'sm' : 'md';
    if (s.type === 'banner' && !s.title) { s.title = s.highlight || SAFE[i % SAFE.length]; delete s.highlight; }
    if (s.type === 'offers') {
      if (s.items.length === 1 && s.layout !== 'circles') Object.assign(s, { layout: 'strip', ratio: s.ratio || '21:9' });
      if (s.layout === 'bento' && s.items.length < 3) s.layout = 'banners';
      s.items.forEach((it: any) => { if (!it.link && !it.button) it.link = '/products'; });
    }
    out.push(s);
  });
  return out;
}

/** Finishes a generated theme: working links, readable colors, a full header and footer, and scrolling categories. */
export function completePack(input: ThemePack, outside: boolean, copied = false, grid = false): ThemePack {
  const ids = new Set(input.sections.map((s) => s.id));
  const pages = new Set(input.customPages?.map((p) => p.id));
  const fix = (to: string) => {
    if (to.startsWith('https://')) return outside ? to : '/products';
    if (to.startsWith('#')) return ids.has(to.slice(1)) || to === '#footer' ? to : '/products';
    const [, a = '', b = ''] = to.split(/[?#]/)[0].split('/');
    if (PATHS.includes(a) && !b) return to;
    if (Object.prototype.hasOwnProperty.call(PAGE_ALIASES, a) || (a === 'page' && pages.has(b))) return to;
    return GUESS.find(([re]) => re.test(to.toLowerCase()))?.[1] || '/products';
  };
  const pack: ThemePack = JSON.parse(JSON.stringify(copied ? scrub(input) : input), (k, v) => (k === 'link' && typeof v === 'string' ? fix(v) : v));
  const { style, header, footer, topBar } = pack;
  readable(style.colors, style.colors);
  [topBar, header, footer, ...pack.sections, ...(pack.customPages || []).flatMap((p) => p.sections)].forEach((x) => readable(x?.colors, style.colors));

  if (header.layout === 'mega') {
    header.searchBar ??= true;
    header.showCategories ??= !header.menu?.some((m) => m.dropdown);
    header.menu ||= [go('New arrivals', 'وصل حديثاً', '/products')];
    if (header.showCategories && header.menu.length > 3) header.menu = [...header.menu.filter((m) => !m.highlight).slice(0, 2), ...header.menu.filter((m) => m.highlight).slice(0, 1)];
  }
  if (topBar) {
    const clock = /\s*[\d٠-٩]{1,2}(:[\d٠-٩]{2}){1,3}\s*/;
    if (clock.test(topBar.text.en)) {
      topBar.countdown = true;
      topBar.text = bi(topBar.text.en.replace(clock, ' ').trim() || SAFE[0].en, topBar.text.ar.replace(clock, ' ').trim() || SAFE[0].ar);
    }
    if (topBar.links && topBar.links.length < 2) delete topBar.links;
  }
  if (footer.layout === 'columns') {
    const std = [
      { title: bi('Shop', 'تسوق'), links: [go('All products', 'جميع المنتجات', '/products'), go('Cart', 'سلة التسوق', '/cart'), go('About us', 'من نحن', '/about')] },
      { title: bi('Customer care', 'خدمة العملاء'), links: [go('My account', 'حسابي', '/account'), go('Track order', 'تتبع الطلب', '/tracking'), go('Contact us', 'اتصل بنا', '/contact')] },
      { title: bi('Policies', 'السياسات'), links: [go('Shipping', 'الشحن', '/shipping'), go('Returns', 'الاسترجاع', '/refund'), go('Privacy', 'الخصوصية', '/privacy'), go('Terms', 'الشروط والأحكام', '/terms')] },
    ];
    if ((footer.groups || []).reduce((n, g) => n + g.links.length, 0) < 6) footer.groups = std;
  }
  pack.pages = { shopLayout: 'sidebar', shopFilters: true, shopColumns: 4, productLayout: 'split', ...pack.pages };
  pack.sections = reshape(pack.sections);
  for (const s of pack.sections) {
    if (s.type === 'categories' && !(grid && s.flow === 'grid') && s.layout !== 'cards' && s.layout !== 'tiles') Object.assign(s, { flow: 'scroll', columns: 6, mobileColumns: 2, limit: Math.max(s.limit, 12) });
    if (s.type === 'products' && s.layout === 'carousel') s.limit = Math.min(24, Math.max(s.limit, (s.columns || 4) * 2));
  }
  return pack;
}
