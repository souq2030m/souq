import { isSallaMissingProductImage } from '../souqSelia/mapApiProduct';

/** Display-only fallback. Never persist this path as a product image_url. */
export const BLECO_PRODUCT_PLACEHOLDER = '/images/souq-placeholder-product.svg';

export function blecoProductImageSrc(url?: string | null): string {
  const src = String(url || '').trim();
  if (!src || isSallaMissingProductImage(src)) return BLECO_PRODUCT_PLACEHOLDER;
  return src;
}

export function onBlecoProductImageError(event: { currentTarget: HTMLImageElement }): void {
  const el = event.currentTarget;
  if (el.dataset.fallbackApplied === '1') return;
  el.dataset.fallbackApplied = '1';
  el.src = BLECO_PRODUCT_PLACEHOLDER;
}
