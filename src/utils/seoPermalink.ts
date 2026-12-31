/** Master-configurable public SEO link patterns (WordPress-style permalinks). */

export type SeoPermalinkPreset = 'plain' | 'post_name' | 'date' | 'post_type' | 'custom';

export type SeoLinkSettings = {
  preset: SeoPermalinkPreset;
  /** Include yyyy/mm/dd segments when preset is date or custom uses date tokens. */
  dateInUrl: boolean;
  /** Public content type segment: product | post | page | custom label */
  postType: string;
  productPattern: string;
  categoryPattern: string;
  blogPattern: string;
  pagePattern: string;
  /** Absolute or store-relative OG / share thumbnail (1200×630). */
  defaultOgImage: string;
  twitterCard: 'summary' | 'summary_large_image';
};

export const DEFAULT_SEO_LINK_SETTINGS: SeoLinkSettings = {
  preset: 'post_name',
  dateInUrl: false,
  postType: 'product',
  productPattern: '/{post_type}/{slug}',
  categoryPattern: '/category/{slug}',
  blogPattern: '/blog/{slug}',
  pagePattern: '/{slug}',
  defaultOgImage: '',
  twitterCard: 'summary_large_image',
};

