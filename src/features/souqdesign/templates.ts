import type { DesignTemplate } from './types';

/**
 * Premade templates removed per Owner request (2026-12-24).
 * Merchants start from blank sizes or import PPTX / Google Slides / PSD / SVG / Images / JSON / ZIP.
 */
export const TEMPLATES: DesignTemplate[] = [];

export const CATEGORIES: { key: string; en: string; ar: string }[] = [
  { key: 'Products', en: 'Products', ar: 'المنتجات' },
  { key: 'Offers', en: 'Offer Banners & Deals', ar: 'العروض والتخفيضات' },
  { key: 'Banners', en: 'Store Banners', ar: 'بانرات المتجر' },
  { key: 'Social', en: 'Social Media Posts', ar: 'منشورات السوشيال ميديا' },
  { key: 'Logos', en: 'Brand Logos', ar: 'شعارات العلامة' },
  { key: 'Reels', en: 'Stories & Reels', ar: 'الستوري والريلز' },
];

export const SIZE_PRESETS: { id: string; en: string; ar: string; width: number; height: number }[] = [
  { id: 'ig-post', en: 'Instagram Post', ar: 'منشور إنستغرام', width: 1080, height: 1349 },
  { id: 'story', en: 'Story / Reel Cover', ar: 'غلاف قصة / ريل', width: 1080, height: 1920 },
  { id: 'reel', en: 'Reel Video', ar: 'فيديو ريل', width: 1080, height: 1920 },
  { id: 'wa', en: 'WhatsApp Poster', ar: 'ملصق واتساب', width: 1080, height: 1920 },
  { id: 'fb', en: 'Facebook Post', ar: 'منشور فيسبوك', width: 1200, height: 630 },
  { id: 'sale-banner', en: 'Product Sale Banner', ar: 'بانر تخفيض المنتج', width: 1920, height: 640 },
  { id: 'flyer', en: 'Flyer A4', ar: 'منشور إعلاني كبير', width: 794, height: 1123 },
  { id: 'logo', en: 'Logo', ar: 'شعار', width: 1080, height: 1080 },
  { id: 'yt', en: 'YouTube Banner', ar: 'بانر يوتيوب', width: 2560, height: 1440 },
  { id: 'menu', en: 'Price List / Menu', ar: 'قائمة الأسعار', width: 1080, height: 1350 },
  { id: 'coupon', en: 'Coupon / Voucher', ar: 'قسيمة', width: 1200, height: 628 },
  { id: 'card', en: 'Business Card', ar: 'بطاقة أعمال', width: 1050, height: 600 },
];

export function templatesByCategory(key: string): DesignTemplate[] {
  return TEMPLATES.filter((t) => t.category === key);
}

export const FONTS: { name: string; nameAr: string; family: string; arabic: boolean }[] = [
  { name: 'Alexandria', nameAr: 'الإسكندرية', family: "'Alexandria', sans-serif", arabic: true },
  { name: 'Cairo', nameAr: 'القاهرة', family: "'Cairo', sans-serif", arabic: true },
  { name: 'Tajawal', nameAr: 'تجوال', family: "'Tajawal', sans-serif", arabic: true },
  { name: 'Almarai', nameAr: 'المراعي', family: "'Almarai', sans-serif", arabic: true },
  { name: 'IBM Plex Sans Arabic', nameAr: 'بلكس العربي', family: "'IBM Plex Sans Arabic', sans-serif", arabic: true },
  { name: 'Rubik', nameAr: 'روبيك', family: "'Rubik', sans-serif", arabic: true },
  { name: 'Amiri', nameAr: 'أميري', family: "'Amiri', serif", arabic: true },
  { name: 'Noto Kufi Arabic', nameAr: 'نوتو كوفي', family: "'Noto Kufi Arabic', sans-serif", arabic: true },
  { name: 'El Messiri', nameAr: 'المسيري', family: "'El Messiri', sans-serif", arabic: true },
  { name: 'Changa', nameAr: 'تشانجا', family: "'Changa', sans-serif", arabic: true },
  { name: 'Montserrat', nameAr: 'مونتسيرات', family: "'Montserrat', sans-serif", arabic: false },
  { name: 'Poppins', nameAr: 'بوبينز', family: "'Poppins', sans-serif", arabic: false },
  { name: 'Inter', nameAr: 'إنتر', family: "'Inter', sans-serif", arabic: false },
  { name: 'Playfair Display', nameAr: 'بلايفير', family: "'Playfair Display', serif", arabic: false },
  { name: 'Archivo Black', nameAr: 'أرشيفو عريض', family: "'Archivo Black', sans-serif", arabic: false },
  { name: 'Oswald', nameAr: 'أوزوالد', family: "'Oswald', sans-serif", arabic: false },
  { name: 'Bebas Neue', nameAr: 'بيباس', family: "'Bebas Neue', sans-serif", arabic: false },
  { name: 'Lora', nameAr: 'لورا', family: "'Lora', serif", arabic: false },
  { name: 'Raleway', nameAr: 'رالواي', family: "'Raleway', sans-serif", arabic: false },
  { name: 'Open Sans', nameAr: 'أوبن سانس', family: "'Open Sans', sans-serif", arabic: false },
];

export const BRAND_COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#d4af37', '#111111', '#ffffff'];
export const DEFAULT_COLORS = [
  '#000000', '#434343', '#666666', '#999999', '#cccccc', '#ffffff',
  '#e03131', '#e8590c', '#f08c00', '#ffd43b', '#37b24d', '#0ca678',
  '#1098ad', '#1971c2', '#6741d9', '#a61e4d', '#862e9c', '#5f3dc4',
];

export function editorTypeForKind(kind: DesignTemplate['kind']): 'banner' | 'logo' | 'product_card' {
  if (kind === 'logo') return 'logo';
  if (kind === 'banner') return 'banner';
  return 'product_card';
}
