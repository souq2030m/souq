/**
 * Al-Saeedi car store (`store-bleco`) section media.
 * Banner / trust images stay car-related and remain editable in Customize Themes.
 * Product photos are never replaced here.
 */

import { DEFAULT_THEME_CONFIG } from './data/defaultTheme';
import { isSallaMissingProductImage } from './mapApiProduct';
import type { ThemeConfig } from './types/theme';

export const CAR_SECTION_IMAGES = {
  heroExterior: '/images/bleco_hero_car_luxury_desktop.jpg',
  heroExteriorMobile: '/images/bleco_hero_car_luxury_mobile.jpg',
  heroSeats: '/images/categories/vip-luxury-seat-covers.jpg',
  heroMats: '/images/categories/vip-5d-laser-mats.jpg',
  trustShipping: '/images/bleco_hero_car_luxury.jpg',
  trustPayment: '/images/categories/vip-luxury-seat-covers.jpg',
  trustReturns: '/images/categories/vip-5d-laser-mats.jpg',
  trustSupport: '/images/bleco_hero_car_luxury.jpg',
  trustOffers: '/images/categories/vip-luxury-seat-covers.jpg',
} as const;

const TRUST_IMAGES = [
  CAR_SECTION_IMAGES.trustShipping,
  CAR_SECTION_IMAGES.trustPayment,
  CAR_SECTION_IMAGES.trustReturns,
  CAR_SECTION_IMAGES.trustSupport,
  CAR_SECTION_IMAGES.trustOffers,
];

function isCarStore(storeId?: string): boolean {
  const sid = String(storeId || '').trim().toLowerCase();
  return sid === 'store-bleco' || sid === 'bleco' || sid === 'car';
}

/** Merchant upload or an already chosen car section image stays. Catalog/Salla/placeholder slots get car section media. */
export function isReplaceableCarSectionImage(url: unknown): boolean {
  const s = String(url || '').trim();
  if (!s) return true;
  if (/souq-placeholder/i.test(s) || /\/images\/souq-selia\//i.test(s)) return true;
  if (/cdn\.salla\.sa/i.test(s) || /tanjeedmakkah\.com/i.test(s)) return true;
  if (/\/images\/floor-mats\//i.test(s)) return true;
  return false;
}

export function applyCarStoreContentPreset(prev: ThemeConfig, storeId?: string): ThemeConfig {
  if (!isCarStore(storeId)) return prev;

  const slides = Array.isArray(prev.hero?.slides) ? prev.hero.slides : [];
  const heroImages = [
    CAR_SECTION_IMAGES.heroExterior,
    CAR_SECTION_IMAGES.heroSeats,
    CAR_SECTION_IMAGES.heroMats,
  ];
  const nextSlides = slides.map((slide, idx) => {
    const current = String(slide?.desktopImage || slide?.mobileImage || '').trim();
    if (!isReplaceableCarSectionImage(current)) return slide;
    const desktop = heroImages[idx % heroImages.length];
    const mobile = idx === 0 ? CAR_SECTION_IMAGES.heroExteriorMobile : desktop;
    return { ...slide, desktopImage: desktop, mobileImage: mobile };
  });

  const trustItems = Array.isArray(prev.trustStrip?.items) ? prev.trustStrip.items : [];
  const nextTrust = trustItems.map((item, idx) => {
    if (!isReplaceableCarSectionImage(item?.image)) return item;
    return { ...item, image: TRUST_IMAGES[idx % TRUST_IMAGES.length] };
  });

  const offerItems = Array.isArray(prev.offerBanners?.items) ? prev.offerBanners.items : [];
  const nextOffers = offerItems.map((item) => {
    const image = isSallaMissingProductImage(item?.image) ? '/images/souq-placeholder-banner.svg' : item.image;
    const mobileImage = isSallaMissingProductImage(item?.mobileImage)
      ? '/images/souq-placeholder-banner.svg'
      : item.mobileImage;
    if (image === item.image && mobileImage === item.mobileImage) return item;
    return { ...item, image, mobileImage };
  });

  const videoItems = Array.isArray(prev.productVideos?.items) ? prev.productVideos.items : [];
  const nextVideos = videoItems.map((item) => {
    if (!isSallaMissingProductImage(item?.posterImage)) return item;
    return { ...item, posterImage: '/images/souq-placeholder-video.svg' };
  });

  const categoryItems = Array.isArray(prev.featuredCategories?.items) ? prev.featuredCategories.items : [];
  const nextCategories = categoryItems.map((item) => {
    if (!isSallaMissingProductImage(item?.image)) return item;
    return { ...item, image: '/images/souq-placeholder-category.svg' };
  });

  return {
    ...prev,
    hero: slides.length ? { ...prev.hero, slides: nextSlides } : prev.hero,
    trustStrip: trustItems.length ? { ...prev.trustStrip, items: nextTrust } : prev.trustStrip,
    offerBanners: offerItems.length ? { ...prev.offerBanners, items: nextOffers } : prev.offerBanners,
    productVideos: videoItems.length ? { ...prev.productVideos, items: nextVideos } : prev.productVideos,
    featuredCategories: categoryItems.length
      ? { ...prev.featuredCategories, items: nextCategories }
      : prev.featuredCategories,
  };
}

/** Hero titles copied from a catalog product go back to the store banner copy. Merchant titles stay. */
export function restoreCarHeroTitles(prev: ThemeConfig, storeId: string | undefined, productTitles: string[]): ThemeConfig {
  if (!isCarStore(storeId)) return prev;
  const names = new Set(productTitles.map((t) => String(t || '').trim()).filter(Boolean));
  if (!names.size) return prev;
  const slides = Array.isArray(prev.hero?.slides) ? prev.hero.slides : [];
  const defaults = DEFAULT_THEME_CONFIG.hero?.slides || [];
  let changed = false;
  const nextSlides = slides.map((slide, idx) => {
    const titleAr = String(slide?.title?.ar || '').trim();
    const titleEn = String(slide?.title?.en || '').trim();
    if (!names.has(titleAr) && !names.has(titleEn)) return slide;
    const fallback = defaults[idx] || defaults[0];
    if (!fallback) return slide;
    changed = true;
    return {
      ...slide,
      title: fallback.title,
      subtitle: fallback.subtitle,
      imageAlt: fallback.imageAlt,
    };
  });
  if (!changed) return prev;
  return { ...prev, hero: { ...prev.hero, slides: nextSlides } };
}
