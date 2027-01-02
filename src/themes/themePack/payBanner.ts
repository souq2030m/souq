import type { ThemePack, ThemePackSection } from './themePackSchema';

const COPY = {
  en: ['Easy, secure checkout', 'Pay your way', 'Choose the payment option that suits you'],
  ar: ['إتمام شراء سهل وآمن', 'ادفع بالطريقة التي تناسبك', 'اختر طريقة الدفع المفضلة لديك عند الشراء'],
};
const SLOTS = [['image', 'en', false], ['imageAr', 'ar', false], ['mobileImage', 'en', true], ['mobileImageAr', 'ar', true]] as const;

function card(g: CanvasRenderingContext2D, x: number, y: number, w: number, turn: number, from: string, to: string) {
  const h = w * 0.63;
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.shadowColor = 'rgba(0,0,0,.6)';
  g.shadowBlur = w * 0.12;
  g.shadowOffsetY = w * 0.05;
  const fill = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  fill.addColorStop(0, from);
  fill.addColorStop(1, to);
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(-w / 2, -h / 2, w, h, w * 0.06);
  g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(255,255,255,.28)';
  g.lineWidth = 2;
  g.stroke();
  g.save();
  g.clip();
  g.fillStyle = 'rgba(255,255,255,.08)';
  g.beginPath();
  g.moveTo(0, -h / 2); g.lineTo(w * 0.3, -h / 2); g.lineTo(-w * 0.05, h / 2); g.lineTo(-w * 0.35, h / 2);
  g.fill();
  g.restore();
  g.fillStyle = '#E6C27A';
  g.beginPath();
  g.roundRect(-w * 0.38, -h * 0.16, w * 0.15, h * 0.18, w * 0.02);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)';
  for (let i = 0; i < 4; i++) g.fillRect(-w * 0.38 + i * w * 0.19, h * 0.16, w * 0.15, h * 0.045);
  g.strokeStyle = 'rgba(255,255,255,.7)';
  g.lineWidth = w * 0.012;
  for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(w * 0.3, -h * 0.28, w * 0.022 * i, -0.8, 0.8); g.stroke(); }
  g.restore();
}

function paint(pack: ThemePack, lang: 'en' | 'ar', phone: boolean, font: string): Promise<Blob> {
  const c = document.createElement('canvas');
  const [W, H] = phone ? [800, 600] : [1800, 600];
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const { primary, accent } = pack.style.colors;
  const rtl = lang === 'ar';
  g.fillStyle = '#0B0B0D';
  g.fillRect(0, 0, W, H);
  const cx = phone ? W / 2 : rtl ? 400 : W - 400;
  const cy = phone ? 165 : H / 2;
  const glow = g.createRadialGradient(cx, cy, 10, cx, cy, phone ? 380 : 560);
  glow.addColorStop(0, `${primary}88`);
  glow.addColorStop(1, `${primary}00`);
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.06)';
  g.lineWidth = 2;
  for (let r = 220; r < 900; r += 110) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
  const w = phone ? 250 : 420;
  card(g, cx - w * 0.2, cy - w * 0.1, w, -0.22, accent, '#5A4320');
  card(g, cx + w * 0.18, cy + w * 0.12, w, 0.12, '#3A3A40', '#121214');

  const [title, mark, sub] = COPY[lang];
  const room = phone ? 700 : 960;
  const x = phone ? W / 2 : rtl ? W - 130 : 130;
  const top = phone ? 345 : 190;
  g.direction = rtl ? 'rtl' : 'ltr';
  g.textAlign = phone ? 'center' : rtl ? 'right' : 'left';
  g.textBaseline = 'middle';
  const fit = (t: string, size: number, weight: number, max = room) => {
    g.font = `${weight} ${size}px '${font}', Tahoma, sans-serif`;
    const s = Math.min(size, (size * max) / g.measureText(t).width);
    g.font = `${weight} ${s}px '${font}', Tahoma, sans-serif`;
    return s;
  };
  fit(title, phone ? 52 : 84, 700);
  g.fillStyle = '#FFFFFF';
  g.fillText(title, x, top);
  const s = fit(mark, phone ? 34 : 50, 700, room - 90);
  const pw = g.measureText(mark).width + s * 1.6;
  const ph = s * 1.8;
  const py = top + (phone ? 88 : 135);
  const px = phone ? x - pw / 2 : rtl ? x - pw : x;
  g.beginPath();
  g.roundRect(px, py - ph / 2, pw, ph, ph / 2);
  g.fillStyle = primary;
  g.fill();
  g.fillStyle = pack.style.colors.onPrimary;
  g.textAlign = 'center';
  g.fillText(mark, px + pw / 2, py + s * 0.05);
  g.textAlign = phone ? 'center' : rtl ? 'right' : 'left';
  fit(sub, phone ? 26 : 34, 400);
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.fillText(sub, x, py + (phone ? 82 : 120));
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('canvas'))), 'image/webp', 0.88));
}

/** Turns a payment band into a picture banner in both languages, for desktop and mobile. */
export async function payBanner(pack: ThemePack, from: ThemePackSection, save: (b: Blob, name: string) => Promise<string>): Promise<ThemePackSection> {
  const { headingEn, headingAr } = pack.style.fonts;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = `https://fonts.googleapis.com/css2?family=${[headingEn, headingAr].sort().map((f) => f.replace(/ /g, '+')).join(':wght@700&family=')}:wght@700&display=swap`;
  await new Promise((done) => { css.onload = css.onerror = done; setTimeout(done, 4000); document.head.appendChild(css); });
  const item: Record<string, unknown> = { link: from.button?.link || '/products', alt: { en: COPY.en[0], ar: COPY.ar[0] } };
  for (const [key, lang, phone] of SLOTS) {
    const font = lang === 'ar' ? headingAr : headingEn;
    await document.fonts.load(`700 40px '${font}'`, COPY[lang][0]).catch(() => null);
    item[key] = await save(await paint(pack, lang, phone, font), `pay-${lang}${phone ? '-mobile' : ''}`);
  }
  css.remove();
  return { id: from.id, type: 'offers', visible: from.visible, layout: 'strip', spacing: 8, items: [item] };
}
