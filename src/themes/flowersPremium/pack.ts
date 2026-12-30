/**
 * Makkah Fresh Flowers — 1st client premium dummy theme pack.
 * All premium commerce features designed-in; client picks homepage (Eid / Ramadan / Valentine).
 */

export const FLOWERS_THEME_ID = 'theme-flora-luxe';

export const FLOWERS_HOMEPAGES = [
  'Default Commerce',
  'Eid Home',
  'Ramadan Home',
  'Valentine Home',
] as const;
export type CircleCategory = {
  id: string;
  nameEn: string;
  nameAr: string;
  image: string;
  filter: string; // matches Product.category or 'All'
};

export type HeroSlide = {
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  image: string;
  badge: string;
  ctaAr: string;
  ctaEn: string;
};

