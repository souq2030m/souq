/**
 * Dark-bg contrast — never pair dark text/icons on dark surfaces.
 * Souq Top Bar / chrome must stay readable (WCAG-ish luminance gate).
 */

function parseHex(color: string): { r: number; g: number; b: number } | null {
  const raw = String(color || '').trim();
  const short = /^#([0-9a-f]{3})$/i.exec(raw);
  if (short) {
    const h = short[1];
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
    };
  }
  const full = /^#([0-9a-f]{6})$/i.exec(raw);
  if (!full) return null;
  const h = full[1];
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance 0 (black) → 1 (white). */
export function relativeLuminance(color: string): number {
  const rgb = parseHex(color);
  if (!rgb) return 0.5;
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function isDarkBackground(color: string, threshold = 0.42): boolean {
  return relativeLuminance(color) < threshold;
}

export type SouqReadableOnBg = {
  text: string;
  muted: string;
  icon: string;
  border: string;
  chipBg: string;
};

/** Pick light fg on dark bg (and reverse) — text / icons / chips. */
export function readableOnBackground(bg: string): SouqReadableOnBg {
  if (isDarkBackground(bg)) {
    return {
      text: '#f8fafc',
      muted: '#e2e8f0',
      icon: '#f1f5f9',
      border: 'rgba(248, 250, 252, 0.22)',
      chipBg: 'rgba(248, 250, 252, 0.12)',
    };
  }
  return {
    text: '#0f172a',
    muted: '#334155',
    icon: '#1e293b',
    border: 'rgba(15, 23, 42, 0.12)',
    chipBg: 'rgba(15, 23, 42, 0.05)',
  };
}

/**
 * Keep merchant preferred color when contrast OK; otherwise force readable fg.
 * Ban: dark text/icons on dark bg (and light-on-light).
 */
export function contrastSafeForeground(bg: string, preferred?: string | null): string {
  const fallback = readableOnBackground(bg || '#0f766e').text;
  const pref = String(preferred || '').trim();
  if (!pref || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(pref)) return fallback;
  const bgDark = isDarkBackground(bg || '#0f766e');
  const prefDark = isDarkBackground(pref);
  if (bgDark === prefDark) return fallback;
  return pref;
}
