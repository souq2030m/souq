import type { DesignTemplate, SouqDesignLayer } from './types';

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function rectSvg(w: number, h: number, fill: string, rx = 0, stroke = '', sw = 0, opacity = 1): string {
  const st = stroke && sw > 0 ? ` stroke="${stroke}" stroke-width="${sw}"` : '';
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><rect x="${sw / 2}" y="${sw / 2}" width="${Math.max(1, w - sw)}" height="${Math.max(1, h - sw)}" rx="${rx}" ry="${rx}" fill="${fill}" fill-opacity="${opacity}"${st}/></svg>`,
  );
}

function circleSvg(d: number, fill: string, stroke = '', sw = 0, opacity = 1): string {
  const r = Math.max(1, d / 2 - sw);
  const st = stroke && sw > 0 ? ` stroke="${stroke}" stroke-width="${sw}"` : '';
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d} ${d}"><circle cx="${d / 2}" cy="${d / 2}" r="${r}" fill="${fill}" fill-opacity="${opacity}"${st}/></svg>`,
  );
}

function gradientSvg(w: number, h: number, c1: string, c2: string, angle = 135, rx = 0): string {
  const rad = (angle * Math.PI) / 180;
  const x1 = Math.round((50 - Math.cos(rad) * 50) * 10) / 10;
  const y1 = Math.round((50 - Math.sin(rad) * 50) * 10) / 10;
  const x2 = Math.round((50 + Math.cos(rad) * 50) * 10) / 10;
  const y2 = Math.round((50 + Math.sin(rad) * 50) * 10) / 10;
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><linearGradient id="g" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="${w}" height="${h}" rx="${rx}" ry="${rx}" fill="url(#g)"/></svg>`,
  );
}

/** Flat 2D editorial vector product visuals (clean geometric luxury — click Replace Image to swap with merchant photo). */
function flatPerfumeSvg(accent: string, glass: string, cap: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 440">
      <ellipse cx="180" cy="402" rx="116" ry="18" fill="#000000" fill-opacity="0.18"/>
      <rect x="148" y="34" width="64" height="54" rx="10" fill="${cap}"/>
      <rect x="162" y="88" width="36" height="24" rx="4" fill="${accent}"/>
      <rect x="78" y="112" width="204" height="278" rx="34" fill="${glass}" stroke="${accent}" stroke-width="5"/>
      <rect x="108" y="182" width="144" height="126" rx="14" fill="#ffffff" fill-opacity="0.92"/>
      <rect x="134" y="216" width="92" height="12" rx="6" fill="${cap}"/>
      <rect x="148" y="242" width="64" height="8" rx="4" fill="${accent}"/>
      <rect x="138" y="268" width="84" height="6" rx="3" fill="#94a3b8"/>
    </svg>`,
  );
}

function flatProductBoxSvg(primary: string, accent: string, bg: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 380">
      <circle cx="190" cy="190" r="168" fill="${bg}"/>
      <rect x="92" y="120" width="196" height="168" rx="22" fill="${primary}"/>
      <rect x="80" y="96" width="220" height="40" rx="14" fill="${accent}"/>
      <rect x="172" y="96" width="36" height="192" fill="#ffffff" fill-opacity="0.22"/>
      <circle cx="190" cy="76" r="24" fill="none" stroke="${accent}" stroke-width="10"/>
      <circle cx="190" cy="212" r="28" fill="#ffffff" fill-opacity="0.92"/>
      <path d="M178 212l8 8 16-16" fill="none" stroke="${primary}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
  );
}

function flatCoffeeCupSvg(cup: string, accent: string, steam: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 400">
      <ellipse cx="180" cy="356" rx="122" ry="18" fill="#000000" fill-opacity="0.28"/>
      <path d="M138 66c0-18 14-26 14-44M180 58c0-18 14-26 14-44M222 66c0-18 14-26 14-44" fill="none" stroke="${steam}" stroke-width="9" stroke-linecap="round"/>
      <path d="M84 114h192l-22 222c-2 14-14 24-28 24h-92c-14 0-26-10-28-24L84 114z" fill="${cup}"/>
      <rect x="72" y="92" width="216" height="28" rx="14" fill="${accent}"/>
      <path d="M98 184h164l-8 78H106l-8-78z" fill="${accent}" fill-opacity="0.92"/>
      <circle cx="180" cy="223" r="22" fill="${cup}"/>
    </svg>`,
  );
}

function flatBagSvg(bag: string, accent: string, tag: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 380">
      <ellipse cx="180" cy="346" rx="110" ry="16" fill="#000000" fill-opacity="0.14"/>
      <path d="M130 128V96c0-28 22-50 50-50s50 22 50 50v32" fill="none" stroke="${accent}" stroke-width="14" stroke-linecap="round"/>
      <rect x="76" y="122" width="208" height="214" rx="28" fill="${bag}"/>
      <rect x="116" y="196" width="128" height="62" rx="14" fill="${tag}"/>
      <rect x="142" y="220" width="76" height="12" rx="6" fill="${bag}"/>
    </svg>`,
  );
}

function monogramCrestSvg(initial: string, stroke: string, accent: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 340">
      <circle cx="170" cy="170" r="154" fill="none" stroke="${stroke}" stroke-width="4" stroke-opacity="0.35"/>
      <circle cx="170" cy="170" r="134" fill="none" stroke="${accent}" stroke-width="8"/>
      <rect x="112" y="112" width="116" height="116" rx="28" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="4"/>
      <text x="170" y="196" text-anchor="middle" font-family="Montserrat, Alexandria, sans-serif" font-size="96" font-weight="800" fill="${stroke}">${escXml(initial)}</text>
    </svg>`,
  );
}

function luxuryEmblemSvg(primary: string, accent: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
      <polygon points="160,20 282,90 282,230 160,300 38,230 38,90" fill="none" stroke="${primary}" stroke-width="10"/>
      <polygon points="160,48 258,104 258,216 160,272 62,216 62,104" fill="${primary}" fill-opacity="0.1" stroke="${accent}" stroke-width="4"/>
      <polygon points="160,84 218,160 160,236 102,160" fill="${primary}"/>
      <circle cx="160" cy="160" r="22" fill="${accent}"/>
    </svg>`,
  );
}

export function buildModernTemplateLayers(
  tpl: DesignTemplate,
  ar: boolean,
  storeName: string,
): SouqDesignLayer[] {
  const w = tpl.width;
  const h = tpl.height;
  const brand = (storeName || (ar ? 'متجرك' : 'YOUR STORE')).trim();
  const initial = (brand.slice(0, 1) || 'S').toUpperCase();
  const arFont = "'Alexandria', 'Cairo', sans-serif";
  const enFont = "'Montserrat', 'Poppins', sans-serif";
  const displayEn = "'Anton', 'Montserrat', sans-serif";
  const f = ar ? arFont : enFont;
  const t = (en: string, arText: string) => (ar ? arText : en);

  switch (tpl.id) {
    /* ==================== 1. PRODUCTS ==================== */
    case 'prod-luxury-spotlight':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#0b1120', '#1e293b', 145), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#fff', opacity: 1, locked: true },
        { id: 'dec-ring', type: 'shape', text: '', imageUrl: circleSvg(720, '#d4af37', '#d4af37', 3, 0.08), x: w / 2, y: 740, width: 700, height: 700, fontSize: 16, fontColor: '#d4af37', opacity: 1 },
        { id: 'dec-frame', type: 'shape', text: '', imageUrl: rectSvg(960, 1229, 'transparent', 28, '#d4af37', 3, 0.45), x: w / 2, y: h / 2, width: 960, height: 1229, fontSize: 16, fontColor: '#d4af37', opacity: 1 },
        { id: 'badge-bg', type: 'shape', text: '', imageUrl: rectSvg(320, 56, '#d4af37', 28), x: w / 2, y: 156, width: 320, height: 56, fontSize: 16, fontColor: '#0b1120', opacity: 1 },
        { id: 'badge-txt', type: 'badge', text: t('SIGNATURE EDITION', 'إصدار حصري فاخر'), x: w / 2, y: 156, width: 300, height: 48, fontSize: 22, fontWeight: 800, isBold: true, fontColor: '#0b1120', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('LUXURY SCENT\nCOLLECTION', 'تشكيلة العطور\nالفاخرة'), x: w / 2, y: 315, width: 860, height: 210, fontSize: 76, fontWeight: 800, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.12, opacity: 1 },
        { id: 'sub-1', type: 'subtitle', text: t('Crafted with rare natural notes that last all day', 'تركيبة فاخرة بثبات يدوم طوال اليوم'), x: w / 2, y: 452, width: 780, height: 64, fontSize: 28, fontWeight: 500, fontColor: '#cbd5e1', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.25, opacity: 1 },
        { id: 'prod-img', type: 'image', text: t('Product visual', 'صورة المنتج'), imageUrl: flatPerfumeSvg('#d4af37', '#1e293b', '#f8fafc'), x: w / 2, y: 770, width: 410, height: 495, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: rectSvg(360, 76, '#ffffff', 38), x: w / 2, y: 1110, width: 360, height: 76, fontSize: 16, fontColor: '#0b1120', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('SHOP NOW', 'تسوق الآن'), x: w / 2, y: 1110, width: 340, height: 64, fontSize: 30, fontWeight: 800, isBold: true, fontColor: '#0b1120', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'store-foot', type: 'watermark', text: brand, x: w / 2, y: 1218, width: 520, height: 44, fontSize: 22, fontWeight: 700, fontColor: '#d4af37', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 0.9 },
      ];

    case 'prod-minimal-drop':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#f8f6f2', '#efe9df', 150), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#111827', opacity: 1, locked: true },
        { id: 'card-bg', type: 'shape', text: '', imageUrl: rectSvg(940, 940, '#ffffff', 40, '#e5e0d8', 3), x: w / 2, y: h / 2, width: 940, height: 940, fontSize: 16, fontColor: '#111827', opacity: 1 },
        { id: 'top-pill', type: 'shape', text: '', imageUrl: rectSvg(250, 48, '#0f766e', 24), x: ar ? 790 : 290, y: 164, width: 250, height: 48, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'top-pill-txt', type: 'badge', text: t('NEW ARRIVAL', 'وصل حديثاً'), x: ar ? 790 : 290, y: 164, width: 230, height: 40, fontSize: 20, fontWeight: 800, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('ESSENTIAL\nEVERYDAY\nSTYLE', 'أناقة عصرية\nلكل يوم'), x: ar ? 750 : 340, y: 365, width: 440, height: 260, fontSize: 64, fontWeight: 900, isBold: true, fontColor: '#0f172a', fontFamily: f, textAlign: ar ? 'right' : 'left', verticalAlign: 'middle', lineHeight: 1.12, opacity: 1 },
        { id: 'sub-1', type: 'subtitle', text: t('Clean design, premium finish, ready to ship today.', 'تصميم أنيق وجودة عالية جاهزة للشحن الفوري.'), x: ar ? 750 : 340, y: 560, width: 420, height: 90, fontSize: 26, fontWeight: 500, fontColor: '#475569', fontFamily: f, textAlign: ar ? 'right' : 'left', verticalAlign: 'middle', lineHeight: 1.3, opacity: 1 },
        { id: 'prod-img', type: 'image', text: t('Product visual', 'صورة المنتج'), imageUrl: flatBagSvg('#0f766e', '#0f172a', '#f8fafc'), x: ar ? 320 : 760, y: 500, width: 400, height: 430, fontSize: 16, fontColor: '#0f172a', opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: rectSvg(300, 72, '#0f172a', 36), x: ar ? 790 : 290, y: 770, width: 300, height: 72, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('EXPLORE NOW', 'اكتشف التشكيلة'), x: ar ? 790 : 290, y: 770, width: 280, height: 58, fontSize: 26, fontWeight: 800, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'store-foot', type: 'watermark', text: brand, x: w / 2, y: 924, width: 520, height: 40, fontSize: 22, fontWeight: 700, fontColor: '#64748b', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
      ];

    /* ==================== 2. OFFERS ==================== */
    case 'offer-flash-sale':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#312e81', '#7c3aed', 140), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#fff', opacity: 1, locked: true },
        { id: 'dec-c1', type: 'shape', text: '', imageUrl: circleSvg(620, '#06b6d4', '', 0, 0.2), x: 920, y: 180, width: 580, height: 580, fontSize: 16, fontColor: '#06b6d4', opacity: 1 },
        { id: 'dec-c2', type: 'shape', text: '', imageUrl: circleSvg(520, '#ec4899', '', 0, 0.2), x: 140, y: 1180, width: 520, height: 520, fontSize: 16, fontColor: '#ec4899', opacity: 1 },
        { id: 'badge-bg', type: 'shape', text: '', imageUrl: rectSvg(360, 58, '#fde047', 29), x: w / 2, y: 168, width: 360, height: 58, fontSize: 16, fontColor: '#1e1b4b', opacity: 1 },
        { id: 'badge-txt', type: 'badge', text: t('LIMITED TIME OFFER', 'عرض لفترة محدودة'), x: w / 2, y: 168, width: 340, height: 48, fontSize: 24, fontWeight: 900, isBold: true, fontColor: '#1e1b4b', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('MEGA\nFLASH SALE', 'تخفيضات\nكبرى اليوم'), x: w / 2, y: 380, width: 900, height: 270, fontSize: ar ? 96 : 112, fontWeight: 900, isBold: true, fontColor: '#ffffff', fontFamily: ar ? arFont : displayEn, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.05, opacity: 1 },
        { id: 'offer-box', type: 'shape', text: '', imageUrl: rectSvg(780, 220, '#ffffff', 32), x: w / 2, y: 710, width: 780, height: 220, fontSize: 16, fontColor: '#312e81', opacity: 1 },
        { id: 'offer-pct', type: 'price', text: t('UP TO 50% OFF', 'خصم حتى 50%'), x: w / 2, y: 682, width: 720, height: 110, fontSize: 72, fontWeight: 900, isBold: true, fontColor: '#4f46e5', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.05, opacity: 1 },
        { id: 'offer-sub', type: 'subtitle', text: t('Selected store favorites · Fast delivery', 'على منتجات مختارة من المتجر · شحن سريع'), x: w / 2, y: 774, width: 700, height: 50, fontSize: 26, fontWeight: 600, fontColor: '#475569', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.2, opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: rectSvg(420, 86, '#06b6d4', 43), x: w / 2, y: 1015, width: 420, height: 86, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('ORDER NOW', 'اطلب الآن'), x: w / 2, y: 1015, width: 380, height: 70, fontSize: 34, fontWeight: 900, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'store-foot', type: 'watermark', text: brand, x: w / 2, y: 1210, width: 560, height: 48, fontSize: 24, fontWeight: 700, fontColor: '#e0e7ff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 0.92 },
      ];

    case 'offer-seasonal-emerald':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#064e3b', '#047857', 155), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#fff', opacity: 1, locked: true },
        { id: 'dec-arch', type: 'shape', text: '', imageUrl: rectSvg(920, 1189, 'transparent', 44, '#f5d67b', 4, 0.55), x: w / 2, y: h / 2, width: 920, height: 1189, fontSize: 16, fontColor: '#f5d67b', opacity: 1 },
        { id: 'badge-txt', type: 'badge', text: t('SEASONAL SPECIALS', 'عروض الموسم الحصرية'), x: w / 2, y: 175, width: 640, height: 50, fontSize: 26, fontWeight: 700, isBold: true, fontColor: '#f5d67b', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('EXCLUSIVE\nSEASON OFFERS', 'عروض خاصة\nبمناسبة الموسم'), x: w / 2, y: 345, width: 820, height: 220, fontSize: 78, fontWeight: 900, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.14, opacity: 1 },
        { id: 'prod-img', type: 'image', text: t('Gift box visual', 'صورة العرض'), imageUrl: flatProductBoxSvg('#f5d67b', '#fbbf24', 'rgba(255,255,255,0.1)'), x: w / 2, y: 705, width: 420, height: 420, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'sub-1', type: 'subtitle', text: t('Save on curated bundles and luxury gifts', 'وفر أكثر على الباقات والهدايا المختارة'), x: w / 2, y: 970, width: 760, height: 64, fontSize: 30, fontWeight: 600, fontColor: '#d1fae5', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.25, opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: rectSvg(380, 78, '#f5d67b', 39), x: w / 2, y: 1095, width: 380, height: 78, fontSize: 16, fontColor: '#064e3b', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('SHOP OFFERS', 'تصفح العروض'), x: w / 2, y: 1095, width: 350, height: 64, fontSize: 30, fontWeight: 900, isBold: true, fontColor: '#064e3b', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'store-foot', type: 'watermark', text: brand, x: w / 2, y: 1210, width: 520, height: 44, fontSize: 22, fontWeight: 700, fontColor: '#a7f3d0', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 0.9 },
      ];

    /* ==================== 3. BANNERS ==================== */
    case 'banner-hero-offer':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#0f172a', '#4338ca', 110), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#fff', opacity: 1, locked: true },
        { id: 'dec-c', type: 'shape', text: '', imageUrl: circleSvg(720, '#06b6d4', '', 0, 0.16), x: ar ? 360 : 1560, y: 320, width: 700, height: 700, fontSize: 16, fontColor: '#06b6d4', opacity: 1 },
        { id: 'badge-bg', type: 'shape', text: '', imageUrl: rectSvg(280, 48, '#06b6d4', 24), x: ar ? 1640 : 280, y: 120, width: 280, height: 48, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'badge-txt', type: 'badge', text: t('STOREWIDE DEALS', 'عروض شاملة للمتجر'), x: ar ? 1640 : 280, y: 120, width: 260, height: 40, fontSize: 20, fontWeight: 800, isBold: true, fontColor: '#0f172a', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('BIG SEASON SALE\nUP TO 40% OFF', 'تخفيضات الموسم\nخصم حتى 40%'), x: ar ? 1310 : 610, y: 285, width: 940, height: 210, fontSize: 78, fontWeight: 900, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: ar ? 'right' : 'left', verticalAlign: 'middle', lineHeight: 1.12, opacity: 1 },
        { id: 'sub-1', type: 'subtitle', text: `${brand} · ${t('Fast delivery on all store orders', 'توصيل سريع لجميع الطلبات')}`, x: ar ? 1310 : 610, y: 432, width: 900, height: 54, fontSize: 28, fontWeight: 500, fontColor: '#cbd5e1', fontFamily: f, textAlign: ar ? 'right' : 'left', verticalAlign: 'middle', lineHeight: 1.2, opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: rectSvg(300, 68, '#ffffff', 34), x: ar ? 1630 : 290, y: 534, width: 300, height: 68, fontSize: 16, fontColor: '#0f172a', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('SHOP NOW', 'تسوق الآن'), x: ar ? 1630 : 290, y: 534, width: 276, height: 54, fontSize: 28, fontWeight: 800, isBold: true, fontColor: '#0f172a', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'prod-img', type: 'image', text: t('Product visual', 'صورة المنتج'), imageUrl: flatProductBoxSvg('#7c3aed', '#38bdf8', 'rgba(255,255,255,0.12)'), x: ar ? 370 : 1550, y: 320, width: 470, height: 470, fontSize: 16, fontColor: '#fff', opacity: 1 },
      ];

    case 'banner-collection-web':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#faf5ef', '#ede4d6', 120), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#1f2937', opacity: 1, locked: true },
        { id: 'side-panel', type: 'shape', text: '', imageUrl: rectSvg(760, 560, '#1f2937', 32), x: ar ? 420 : 1500, y: h / 2, width: 760, height: 560, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'badge-txt', type: 'badge', text: brand, x: ar ? 1400 : 520, y: 125, width: 820, height: 42, fontSize: 24, fontWeight: 800, isBold: true, fontColor: '#b45309', fontFamily: f, textAlign: ar ? 'right' : 'left', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('THE NEW\nCOLLECTION', 'التشكيلة الجديدة\nلهذا الموسم'), x: ar ? 1400 : 520, y: 278, width: 820, height: 210, fontSize: 78, fontWeight: 900, isBold: true, fontColor: '#111827', fontFamily: f, textAlign: ar ? 'right' : 'left', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'sub-1', type: 'subtitle', text: t('Minimal luxury essentials designed for everyday comfort', 'تصاميم راقية مختارة بعناية لإطلالة مميزة'), x: ar ? 1400 : 520, y: 426, width: 820, height: 52, fontSize: 28, fontWeight: 500, fontColor: '#4b5563', fontFamily: f, textAlign: ar ? 'right' : 'left', verticalAlign: 'middle', lineHeight: 1.2, opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: rectSvg(320, 68, '#111827', 34), x: ar ? 1650 : 270, y: 530, width: 320, height: 68, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('DISCOVER MORE', 'اكتشف المزيد'), x: ar ? 1650 : 270, y: 530, width: 296, height: 54, fontSize: 26, fontWeight: 800, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'prod-img', type: 'image', text: t('Collection visual', 'صورة التشكيلة'), imageUrl: flatPerfumeSvg('#f59e0b', '#334155', '#faf5ef'), x: ar ? 420 : 1500, y: h / 2, width: 410, height: 495, fontSize: 16, fontColor: '#fff', opacity: 1 },
      ];

    /* ==================== 4. SOCIAL MEDIA ==================== */
    case 'social-brand-post':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#fdf2f8', '#f5d0fe', 145), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#831843', opacity: 1, locked: true },
        { id: 'card-1', type: 'shape', text: '', imageUrl: rectSvg(920, 920, '#ffffff', 44), x: w / 2, y: h / 2, width: 920, height: 920, fontSize: 16, fontColor: '#831843', opacity: 0.94 },
        { id: 'pill-bg', type: 'shape', text: '', imageUrl: rectSvg(280, 50, '#fce7f3', 25), x: w / 2, y: 175, width: 280, height: 50, fontSize: 16, fontColor: '#9d174d', opacity: 1 },
        { id: 'pill-txt', type: 'badge', text: t('BEAUTY & CARE', 'العناية والجمال'), x: w / 2, y: 175, width: 260, height: 42, fontSize: 22, fontWeight: 800, isBold: true, fontColor: '#9d174d', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('GLOW WITH\nCONFIDENCE', 'إشراقة طبيعية\nتليق بكِ كل يوم'), x: w / 2, y: 345, width: 780, height: 210, fontSize: 72, fontWeight: 900, isBold: true, fontColor: '#831843', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.15, opacity: 1 },
        { id: 'sub-1', type: 'subtitle', text: t('Pure botanical essentials crafted for daily radiance', 'منتجات عناية طبيعية لبشرة نضرة ومشرقة'), x: w / 2, y: 500, width: 740, height: 68, fontSize: 28, fontWeight: 500, fontColor: '#6b21a8', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.3, opacity: 1 },
        { id: 'accent-bar', type: 'shape', text: '', imageUrl: rectSvg(140, 8, '#db2777', 4), x: w / 2, y: 590, width: 140, height: 8, fontSize: 16, fontColor: '#db2777', opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: rectSvg(380, 80, '#db2777', 40), x: w / 2, y: 735, width: 380, height: 80, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('SHOP COLLECTION', 'تسوقي الآن'), x: w / 2, y: 735, width: 350, height: 64, fontSize: 30, fontWeight: 800, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'store-foot', type: 'watermark', text: brand, x: w / 2, y: 895, width: 520, height: 42, fontSize: 24, fontWeight: 700, fontColor: '#9d174d', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 0.85 },
      ];

    case 'social-cafe-post':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#1c120d', '#3b2417', 155), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#fff', opacity: 1, locked: true },
        { id: 'dec-c', type: 'shape', text: '', imageUrl: circleSvg(620, '#f59e0b', '', 0, 0.14), x: w / 2, y: 760, width: 620, height: 620, fontSize: 16, fontColor: '#f59e0b', opacity: 1 },
        { id: 'badge-bg', type: 'shape', text: '', imageUrl: rectSvg(320, 54, '#f59e0b', 27), x: w / 2, y: 155, width: 320, height: 54, fontSize: 16, fontColor: '#1c120d', opacity: 1 },
        { id: 'badge-txt', type: 'badge', text: t('FRESHLY ROASTED', 'محمصة طازجة يومياً'), x: w / 2, y: 155, width: 300, height: 46, fontSize: 22, fontWeight: 900, isBold: true, fontColor: '#1c120d', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('SPECIALTY\nCOFFEE DAY', 'قهوة مختصة\nتضبط يومك'), x: w / 2, y: 335, width: 860, height: 220, fontSize: 82, fontWeight: 900, isBold: true, fontColor: '#fef3c7', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.12, opacity: 1 },
        { id: 'prod-img', type: 'image', text: t('Coffee visual', 'صورة القهوة'), imageUrl: flatCoffeeCupSvg('#f8fafc', '#d97706', '#fde68a'), x: w / 2, y: 745, width: 410, height: 455, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: rectSvg(380, 78, '#f59e0b', 39), x: w / 2, y: 1090, width: 380, height: 78, fontSize: 16, fontColor: '#1c120d', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('ORDER ONLINE', 'اطلب الآن'), x: w / 2, y: 1090, width: 340, height: 62, fontSize: 30, fontWeight: 900, isBold: true, fontColor: '#1c120d', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'store-foot', type: 'watermark', text: brand, x: w / 2, y: 1218, width: 520, height: 44, fontSize: 24, fontWeight: 700, fontColor: '#fcd34d', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 0.9 },
      ];

    /* ==================== 5. LOGOS ==================== */
    case 'logo-modern-monogram':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#090d16', '#1e293b', 145), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#fff', opacity: 1, locked: true },
        { id: 'crest', type: 'image', text: t('Brand crest', 'شعار العلامة'), imageUrl: monogramCrestSvg(initial, '#ffffff', '#38bdf8'), x: w / 2, y: 390, width: 420, height: 420, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'head-1', type: 'headline', text: brand, x: w / 2, y: 715, width: 880, height: 110, fontSize: 68, fontWeight: 800, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, letterSpacing: ar ? 0 : 4, opacity: 1 },
        { id: 'sub-1', type: 'subtitle', text: t('OFFICIAL BRAND IDENTITY', 'الهوية التجارية الرسمية'), x: w / 2, y: 810, width: 700, height: 48, fontSize: 24, fontWeight: 600, fontColor: '#38bdf8', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, letterSpacing: ar ? 0 : 5, opacity: 0.95 },
      ];

    case 'logo-luxury-emblem':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#faf8f4', '#f1ece2', 145), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#0f766e', opacity: 1, locked: true },
        { id: 'dec-border', type: 'shape', text: '', imageUrl: rectSvg(960, 960, 'transparent', 36, '#0f766e', 4, 0.28), x: w / 2, y: h / 2, width: 960, height: 960, fontSize: 16, fontColor: '#0f766e', opacity: 1 },
        { id: 'emblem', type: 'image', text: t('Geometric emblem', 'رمز الشعار'), imageUrl: luxuryEmblemSvg('#0f766e', '#d4af37'), x: w / 2, y: 385, width: 390, height: 390, fontSize: 16, fontColor: '#0f766e', opacity: 1 },
        { id: 'head-1', type: 'headline', text: brand, x: w / 2, y: 700, width: 860, height: 110, fontSize: 66, fontWeight: 800, isBold: true, fontColor: '#0f172a', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'sub-1', type: 'subtitle', text: t('MODERN QUALITY STORE', 'جودة وتصميم عصري'), x: w / 2, y: 795, width: 680, height: 48, fontSize: 24, fontWeight: 700, fontColor: '#0f766e', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 0.9 },
      ];

    /* ==================== 6. STORIES & REELS ==================== */
    case 'reel-product-launch':
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#1e1b4b', '#4338ca', 160), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#fff', opacity: 1, locked: true },
        { id: 'dec-glow', type: 'shape', text: '', imageUrl: circleSvg(820, '#38bdf8', '', 0, 0.16), x: w / 2, y: 980, width: 800, height: 800, fontSize: 16, fontColor: '#38bdf8', opacity: 1 },
        { id: 'top-brand', type: 'badge', text: brand, x: w / 2, y: 180, width: 620, height: 54, fontSize: 28, fontWeight: 800, isBold: true, fontColor: '#a5b4fc', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('JUST\nDROPPED', 'إصدار\nجديد الآن'), x: w / 2, y: 410, width: 880, height: 270, fontSize: ar ? 104 : 118, fontWeight: 900, isBold: true, fontColor: '#ffffff', fontFamily: ar ? arFont : displayEn, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.05, opacity: 1 },
        { id: 'prod-img', type: 'image', text: t('Launch visual', 'صورة الإطلاق'), imageUrl: flatPerfumeSvg('#38bdf8', '#1e293b', '#ffffff'), x: w / 2, y: 1010, width: 510, height: 615, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'sub-1', type: 'subtitle', text: t('Limited quantities available in store', 'الكمية محدودة — اطلب الآن قبل النفاد'), x: w / 2, y: 1460, width: 820, height: 70, fontSize: 32, fontWeight: 600, fontColor: '#e0e7ff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.25, opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: rectSvg(480, 96, '#ffffff', 48), x: w / 2, y: 1650, width: 480, height: 96, fontSize: 16, fontColor: '#1e1b4b', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('SHOP THE DROP', 'تسوق الإصدار'), x: w / 2, y: 1650, width: 440, height: 74, fontSize: 36, fontWeight: 900, isBold: true, fontColor: '#1e1b4b', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
      ];

    case 'reel-limited-drop':
    default:
      return [
        { id: 'bg-1', type: 'shape', text: '', imageUrl: gradientSvg(w, h, '#09090b', '#18181b', 165), x: w / 2, y: h / 2, width: w, height: h, fontSize: 16, fontColor: '#fff', opacity: 1, locked: true },
        { id: 'accent-stripe', type: 'shape', text: '', imageUrl: gradientSvg(920, 12, '#06b6d4', '#7c3aed', 90, 6), x: w / 2, y: 240, width: 920, height: 12, fontSize: 16, fontColor: '#06b6d4', opacity: 1 },
        { id: 'badge-bg', type: 'shape', text: '', imageUrl: rectSvg(380, 62, '#7c3aed', 31), x: w / 2, y: 360, width: 380, height: 62, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'badge-txt', type: 'badge', text: t('WEEKEND SPECIAL', 'عرض نهاية الأسبوع'), x: w / 2, y: 360, width: 350, height: 50, fontSize: 26, fontWeight: 800, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'head-1', type: 'headline', text: t('SAVE BIG\nTODAY ONLY', 'وفر أكثر\nاليوم فقط'), x: w / 2, y: 660, width: 900, height: 300, fontSize: ar ? 104 : 116, fontWeight: 900, isBold: true, fontColor: '#ffffff', fontFamily: ar ? arFont : displayEn, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.06, opacity: 1 },
        { id: 'prod-img', type: 'image', text: t('Offer visual', 'صورة العرض'), imageUrl: flatProductBoxSvg('#06b6d4', '#a855f7', 'rgba(255,255,255,0.06)'), x: w / 2, y: 1135, width: 470, height: 470, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'cta-bg', type: 'shape', text: '', imageUrl: gradientSvg(500, 96, '#06b6d4', '#7c3aed', 90, 48), x: w / 2, y: 1580, width: 500, height: 96, fontSize: 16, fontColor: '#fff', opacity: 1 },
        { id: 'cta-txt', type: 'custom_text', text: t('CLAIM OFFER', 'احصل على العرض'), x: w / 2, y: 1580, width: 450, height: 74, fontSize: 36, fontWeight: 900, isBold: true, fontColor: '#ffffff', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
        { id: 'store-foot', type: 'watermark', text: brand, x: w / 2, y: 1750, width: 620, height: 50, fontSize: 26, fontWeight: 700, fontColor: '#a1a1aa', fontFamily: f, textAlign: 'center', verticalAlign: 'middle', lineHeight: 1.1, opacity: 1 },
      ];
  }
}

const previewCache = new Map<string, string>();

/**
 * Generates an exact 1-to-1 SVG preview directly from `buildModernTemplateLayers`
 * so the Home card, Editor drawer card, and Live Canvas match 100% with 0ms load latency.
 */
export function renderModernTemplatePreview(
  tpl: DesignTemplate,
  ar: boolean,
  storeName: string,
): string {
  const cacheKey = `${tpl.id}:${ar ? 'ar' : 'en'}:${storeName}`;
  const hit = previewCache.get(cacheKey);
  if (hit) return hit;

  const w = tpl.width;
  const h = tpl.height;
  const layers = buildModernTemplateLayers(tpl, ar, storeName);
  const parts: string[] = [];

  for (const layer of layers) {
    const lx = Math.round(layer.x - layer.width / 2);
    const ly = Math.round(layer.y - layer.height / 2);
    if (layer.imageUrl) {
      parts.push(
        `<image href="${escXml(layer.imageUrl)}" x="${lx}" y="${ly}" width="${layer.width}" height="${layer.height}" preserveAspectRatio="none" opacity="${layer.opacity ?? 1}"/>`,
      );
      continue;
    }
    if (!layer.text) continue;
    const lines = layer.text.split('\n');
    const lh = (layer.lineHeight ?? 1.15) * layer.fontSize;
    const totalH = lines.length * lh;
    const startY = layer.y - totalH / 2 + lh * 0.78;
    const anchor = layer.textAlign === 'left' ? 'start' : layer.textAlign === 'right' ? 'end' : 'middle';
    const tx =
      layer.textAlign === 'left'
        ? lx
        : layer.textAlign === 'right'
          ? lx + layer.width
          : layer.x;
    const dirAttr = /[\u0600-\u06FF]/.test(layer.text) ? ' direction="rtl" unicode-bidi="plaintext"' : '';
    const tspans = lines
      .map((line, idx) => `<tspan x="${tx}" y="${Math.round(startY + idx * lh)}">${escXml(line)}</tspan>`)
      .join('');
    parts.push(
      `<text fill="${layer.fontColor}" font-size="${layer.fontSize}" font-weight="${layer.fontWeight ?? (layer.isBold ? 800 : 500)}" font-family="${escXml(layer.fontFamily || 'Alexandria, Montserrat, sans-serif')}" text-anchor="${anchor}" opacity="${layer.opacity ?? 1}"${dirAttr}>${tspans}</text>`,
    );
  }

  const out = svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${parts.join('')}</svg>`,
  );
  previewCache.set(cacheKey, out);
  return out;
}
