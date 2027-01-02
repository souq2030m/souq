/**
 * Official Master platform brand — Souq Point (سوق بوينت).
 * Public marketing: https://www.souq-point.com/en
 *
 * LOCK (Owner): Platform Souq Point logo = Master SuperAdmin ONLY.
 * - Store merchants may change their *store* logo (catalog / theme identity).
 * - Merchants must NEVER replace this platform mark in Master/Store admin chrome.
 * - Asset: `public/images/souq-point-logo.png` (transparent PNG; do not recolor).
 */

export const SOUQ_POINT_BRAND = {
  nameEn: 'Souq Point',
  nameAr: 'سوق بوينت',
  /** Short product line under logo (EN) */
  taglineEn: 'Souq Point',
  taglineAr: 'سوق بوينت',
  domain: 'https://www.souq-point.com',
  domainEn: 'https://www.souq-point.com/en',
  domainAr: 'https://www.souq-point.com',
  /** Transparent PNG — navy/teal/gold locked; EN pill fill cleared (no white plate). Bump ?v= after replace. */
  logoUrl: '/images/souq-point-logo-20270101b.png?v=20270101b',
  /** Sampled from the official PNG — navy mark + gold pointer. */
  logoNavy: '#102848',
  logoCyan: '#80c8c8',
  logoGold: '#c0a870',
  email: 'souq2030m@gmail.com',
  /** Who may change the platform logo file / URL */
  logoEditableBy: 'master_super_admin' as const,
} as const;

export function platformBrandName(isAr: boolean): string {
  return isAr ? SOUQ_POINT_BRAND.nameAr : SOUQ_POINT_BRAND.nameEn;
}

