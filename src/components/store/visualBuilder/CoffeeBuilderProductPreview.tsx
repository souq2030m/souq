import React from 'react';
import { useCart as useCoffeeCart } from '../../../themes/coffeeRoasters/context/CartContext';

const CoffeeProductDetailPage = React.lazy(() =>
  import('../../../themes/coffeeRoasters/components/ProductDetailPage').then((m) => ({
    default: m.ProductDetailPage,
  })),
);

/** Coffee product preview — real HiBrew PDP + SKU switcher (flagship only). */
export const CoffeeBuilderProductPreview: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const { products, selectedProductId, navigateTo } = useCoffeeCart();

  React.useEffect(() => {
    const onCustomize = (ev: Event) => {
      const pid = String((ev as CustomEvent<{ productId?: string }>).detail?.productId || '').trim();
      if (pid) navigateTo('product-detail', pid);
    };
    window.addEventListener('unityteck-open-pdp-customize', onCustomize as EventListener);
    return () => window.removeEventListener('unityteck-open-pdp-customize', onCustomize as EventListener);
  }, [navigateTo]);

  const catalog = products || [];
  const count = catalog.length;

  return (
    <div className="w-full" data-coffee-builder-product-preview>
      <div
        className="sticky top-0 z-20 flex flex-wrap items-center gap-2 px-3 py-2 border-b bg-white"
        style={{ borderColor: 'var(--border)' }}
        data-pdp-preview-switcher
      >
        <span className="text-[11px] font-bold shrink-0" style={{ color: 'var(--muted)' }}>
          {isAr
            ? `تبديل المنتج${count ? ` (${count})` : ''}`
            : `Switch product${count ? ` (${count})` : ''}`}
        </span>
        <select
          className="flex-1 min-w-0 max-w-md px-2 py-1.5 rounded-lg border text-xs font-bold"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          value={selectedProductId || ''}
          onChange={(e) => navigateTo('product-detail', e.target.value || undefined)}
          aria-label={isAr ? 'اختر منتجاً للمعاينة' : 'Choose product to preview'}
        >
          {count === 0 ? (
            <option value="">{isAr ? 'لا منتجات' : 'No products'}</option>
          ) : (
            catalog.map((p: { id: string; name?: string; nameAr?: string }) => (
              <option key={p.id} value={p.id}>
                {isAr ? p.nameAr || p.name : p.name}
              </option>
            ))
          )}
        </select>
        <span className="text-[10px] hidden sm:inline" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'قائمة منسدلة = كل منتجات المتجر · قالب واحد'
            : 'Dropdown = all store products · one template'}
        </span>
      </div>
      <React.Suspense fallback={<div className="h-40 bg-slate-50 animate-pulse" aria-hidden />}>
        <CoffeeProductDetailPage />
      </React.Suspense>
    </div>
  );
};

export default CoffeeBuilderProductPreview;
