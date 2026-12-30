export const COFFEE_CANONICAL_SECTIONS = [
  'announcement',
  'hero',
  'categories',
  'products',
  'image_banners',
  'carousel',
  'features',
  'benefits',
  'newsletter',
  'footer',
] as const;

export function defaultCoffeeSectionOrder(): string[] {
  return [...COFFEE_CANONICAL_SECTIONS];
}

export function withoutRetiredBanners<T extends { type?: string }>(blocks: T[]): T[] {
  return blocks.filter((block) => block.type !== 'banners');
}

export function keepMerchantSectionOrder<T extends { type?: string }>(blocks: T[]): T[] {
  return withoutRetiredBanners(blocks);
}
