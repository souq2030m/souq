import { toBase64 } from '../../../themes/themePack/compressImage';
/** Turns reference screenshots or a screen recording into images and a palette for the AI prompt. */
export type Reference = { id: string; name: string; blob: Blob; url: string; colors: string[]; frames: number };
export const MAX_REFS = 12;

const canvasOf = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const hex = (c: number[]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

function palette(src: HTMLCanvasElement): string[] {
  const n = 120;
  const c = canvasOf(n, n);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false; // Keep exact brand colors instead of blends.
  g.drawImage(src, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data;
  const bins = new Map<number, number[]>();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const k = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5);
    const b = bins.get(k) || [0, 0, 0, 0];
    bins.set(k, [b[0] + d[i], b[1] + d[i + 1], b[2] + d[i + 2], b[3] + 1]);
  }
  const picked: number[][] = [];
  // Brand colors cover little area, so vivid colors weigh more than greys.
  const weight = (b: number[]) => b[3] * (1 + (Math.max(b[0], b[1], b[2]) - Math.min(b[0], b[1], b[2])) / b[3] / 40);
  for (const b of [...bins.values()].sort((x, y) => weight(y) - weight(x))) {
    const rgb = b.slice(0, 3).map((v) => v / b[3]);
    if (picked.every((p) => Math.hypot(p[0] - rgb[0], p[1] - rgb[1], p[2] - rgb[2]) > 60)) picked.push(rgb);
    if (picked.length === 6) break;
  }
  return picked.map(hex);
}

const once = (el: HTMLVideoElement, ev: string) => new Promise<void>((ok, fail) => {
  const t = window.setTimeout(() => fail(new Error('timeout')), 10000);
  el.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
  el.addEventListener('error', () => { clearTimeout(t); fail(new Error('video')); }, { once: true });
});

const encode = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('encode'))), type, q));

/** PNG so it can be copied to the clipboard and pasted into an AI chat. */
async function toRef(c: HTMLCanvasElement, name: string, frames = 0): Promise<Reference> {
  const blob = await encode(c, 'image/png');
  return { id: crypto.randomUUID(), name, blob, url: URL.createObjectURL(blob), colors: palette(c), frames };
}

/** Most common colors across all reference images. */
export function sharedPalette(refs: Reference[]): string[] {
  const seen = new Map<string, number>();
  refs.forEach((r) => r.colors.forEach((c, i) => seen.set(c, (seen.get(c) || 0) + 6 - i)));
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const out: string[] = [];
  for (const [c] of [...seen].sort((a, b) => b[1] - a[1])) {
    const a = rgb(c);
    if (out.every((o) => Math.hypot(...rgb(o).map((v, i) => v - a[i])) > 50)) out.push(c);
    if (out.length === 8) break;
  }
  return out;
}

/** Small JPEG copy sent to the AI analysis. */
async function shotOf(r: Reference): Promise<Blob> {
  const bmp = await createImageBitmap(r.blob);
  const s = Math.min(1, 1100 / Math.max(bmp.width, bmp.height));
  const c = canvasOf(bmp.width * s, bmp.height * s);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return encode(c, 'image/jpeg', 0.7);
}

/** Evenly spaced frames in playback order. */
async function videoFrames(file: File, count: number): Promise<HTMLCanvasElement[]> {
  const v = document.createElement('video');
  const url = URL.createObjectURL(file);
  v.muted = true;
  v.preload = 'auto';
  try {
    const ready = once(v, 'loadeddata');
    v.src = url;
    await ready;
    const seek = (t: number) => { const done = once(v, 'seeked'); v.currentTime = t; return done; };
    if (v.duration === Infinity) await seek(1e7); // Browser recordings report no length until seeked.
    if (!Number.isFinite(v.duration) || !v.videoWidth) throw new Error('video');
    const s = Math.min(1, 1280 / v.videoWidth);
    const out: HTMLCanvasElement[] = [];
    for (let i = 0; i < count; i++) {
      await seek((v.duration * (i + 0.5)) / count);
      const c = canvasOf(v.videoWidth * s, v.videoHeight * s);
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
      out.push(c);
    }
    return out;
  } finally {
    v.removeAttribute('src');
    v.load();
    URL.revokeObjectURL(url);
  }
}

/** Tall full-page screenshots are cut into readable parts, top to bottom. */
export async function readReference(file: File, room: number): Promise<Reference[]> {
  const out: Reference[] = [];
  if (file.type.startsWith('video/')) {
    const frames = await videoFrames(file, Math.min(8, room));
    for (const c of frames) out.push(await toRef(c, file.name, frames.length));
    return out;
  }
  const bmp = await createImageBitmap(file);
  const tall = bmp.height / bmp.width > (bmp.width < 700 ? 3 : 1.6);
  const parts = tall ? Math.max(1, Math.min(room, Math.ceil(bmp.height / (bmp.width * (bmp.width < 700 ? 2 : 1))))) : 1;
  const h = bmp.height / parts;
  const s = Math.min(1, 1400 / bmp.width, 2400 / h);
  for (let i = 0; i < parts; i++) {
    const c = canvasOf(bmp.width * s, h * s);
    c.getContext('2d')!.drawImage(bmp, 0, i * h, bmp.width, h, 0, 0, c.width, c.height);
    out.push(await toRef(c, file.name));
  }
  bmp.close();
  return out;
}

export const shotsOf = (refs: Reference[]) => Promise.all(refs.map(async (r) => toBase64(await shotOf(r))));
