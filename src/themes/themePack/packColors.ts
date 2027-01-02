import { COLOR_KEYS, type ThemePack } from './themePackSchema';

type Colors = Record<string, string>;
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const valid = (c?: string) => /^#[0-9a-f]{6}$/i.test(c || '');
const near = (a: string, b: string, max: number) => valid(a) && valid(b) && Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) <= max;

const lum = (c: string) => rgb(c).map((v) => (v / 255) ** 2.2).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0.05);
const contrast = (a: string, b: string) => Math.max(lum(a), lum(b)) / Math.min(lum(a), lum(b));
/** Keeps text readable after its background was recolored. */
const readable = (bg: string, fg: string, alt: string) => (!valid(bg) || !valid(fg) || contrast(bg, fg) >= 3 ? fg : contrast(bg, alt) >= 3 ? alt : lum(bg) > 0.23 ? '#111111' : '#FFFFFF');

export const PALETTES: [string, string, string][] = [
  ['Classic', 'كلاسيكي', '#111111 #FFFFFF #B08D57 #FFFFFF #F5F5F4 #111111 #6B6B6B #E5E5E5'],
  ['Emerald', 'زمردي', '#0F6B4F #FFFFFF #C9A24A #FBFBF8 #FFFFFF #14261F #5F6F68 #DDE5E0'],
  ['Sand', 'رملي', '#8A5A3B #FFFFFF #C79A63 #FAF5EE #FFFFFF #2E2118 #7A6A5D #E8DCCD'],
  ['Ocean', 'بحري', '#1F4E8C #FFFFFF #E0A23B #F7F9FC #FFFFFF #14233A #5D6B80 #DCE3ED'],
  ['Rose', 'وردي', '#B4456A #FFFFFF #D9A07A #FFF8F8 #FFFFFF #3A1F29 #846872 #F0DDE3'],
  ['Night', 'ليلي', '#D4AF6A #151515 #D4AF6A #121212 #1D1D1D #F4F1EA #A8A49C #333333'],
];
export const paletteOf = (s: string): Colors => Object.fromEntries(s.split(' ').map((c, i) => [COLOR_KEYS[i], c]));

/** Applies every part of the pack that may carry its own colors. */
function each(pack: ThemePack, fn: (part: any) => any): ThemePack {
  return {
    ...pack, ...(pack.topBar && { topBar: fn(pack.topBar) }), header: fn(pack.header), footer: fn(pack.footer),
    sections: pack.sections.map(fn),
    ...(pack.customPages && { customPages: pack.customPages.map((p) => ({ ...p, sections: p.sections.map(fn) })) }),
  };
}
const strip = ({ colors: _, ...rest }: any) => rest;
export const ownColors = (pack: ThemePack) => { let n = 0; each(pack, (p) => { if (p.colors) n++; return p; }); return n; };
export const clearOwnColors = (pack: ThemePack) => each(pack, strip);

/**
 * Sets the global colors and carries them into parts that copied them, so one change reaches the whole page.
 * A full palette swap also drops neutral overrides that would clash with the new background.
 */
export function setGlobalColors(pack: ThemePack, next: Colors, follow = true): ThemePack {
  const old = pack.style.colors;
  const out = { ...pack, style: { ...pack.style, colors: next } };
  const changed = COLOR_KEYS.filter((k) => valid(next[k]) && valid(old[k]) && next[k] !== old[k]);
  if (!follow || !changed.length) return out;
  const swap = changed.length > 2;
  const vivid = (c: string) => Math.max(...rgb(c)) - Math.min(...rgb(c)) > 40;
  const brand = ['primary', 'accent'].filter((k) => changed.includes(k) && vivid(old[k]));
  const map = (c: string, k?: string) => {
    if (k && changed.includes(k) && near(c, old[k], 24)) return next[k];
    const hit = brand.find((b) => near(c, old[b], 60));
    return hit ? next[hit] : c;
  };
  const walk = (v: any): any => Array.isArray(v) ? v.map(walk) : v && typeof v === 'object'
    ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' && ['color', 'background', 'textColor'].includes(k) ? map(x) : walk(x)])) : v;
  return each(out, (part) => {
    const p = walk(part);
    if (p.bar && p.bar.background !== part.bar.background) p.bar.color = readable(p.bar.background, p.bar.color, next.onPrimary);
    if (!p.colors) return p;
    if (swap && (!p.colors.background || near(p.colors.background, old.background, 40))) return strip(p);
    const c: Colors = Object.fromEntries(Object.entries(p.colors as Colors).map(([k, v]) => [k, map(v, k)]));
    for (const [bg, fg] of [['background', 'text'], ['primary', 'onPrimary']]) {
      if (c[bg] !== part.colors[bg] || c[fg] !== part.colors[fg]) {
        const was = c[fg] || next[fg];
        const now = readable(c[bg] || next[bg], was, next.onPrimary);
        if (now !== was) c[fg] = now;
      }
    }
    return { ...p, colors: c };
  });
}
