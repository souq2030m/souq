import React, { memo, useMemo } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type {
  BrandsClientsBrandItem,
  CurrencyCode,
  Locale,
  ProductItem,
  StorePageRoute,
  ThemeConfig,
} from '../../types/theme';
import { formatCurrency, formatNumerals, localeText } from '../../utils/formatters';
import {
  applyMax,
  brandLabel,
  findBrandItem,
  productsForBrandPage,
  resolveBrandItems,
  shapeClass,
} from '../../utils/brandsClientsRail';
import { getStoreBrands } from '../../../../components/store/StoreBrandsView';

type Props = {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  brandSlug: string;
  /** Clicked brand from home rail — preferred over re-resolve by slug. */
  selectedBrand?: BrandsClientsBrandItem | null;
  wishlistIds: string[];
  onNavigate: (route: StorePageRoute) => void;
  onSelectBrand: (item: BrandsClientsBrandItem) => void;
  onOpenProduct: (product: ProductItem) => void;
  onQuickAdd: (product: ProductItem) => void;
};

/**
 * Brand page (like categories): all brands grid when slug=all · else products of that brand.
 * Real data only — empty stays empty.
 */
export const BrandBrowsePage: React.FC<Props> = memo(function BrandBrowsePage({
  config,
  locale,
  currency,
  brandSlug,
  selectedBrand = null,
  wishlistIds,
  onNavigate,
  onSelectBrand,
  onOpenProduct,
  onQuickAdd,
}) {
  const storeId = String(config.identity?.tenantId || '');
  const allBrands = useMemo(
    () =>
      applyMax(
        resolveBrandItems(config, getStoreBrands(storeId)),
        Number(config.brandsClients?.maxBrands) || 24,
      ),
    [config, storeId],
  );
  const isAll = !brandSlug || brandSlug === 'all';
  const brand =
    isAll
      ? undefined
      : selectedBrand && selectedBrand.id !== 'all'
        ? selectedBrand
        : findBrandItem(allBrands, brandSlug);
  const shape = shapeClass(config.brandsClients?.brandShape || 'circle');
  const BackArrow = locale === 'ar' ? ArrowRight : ArrowLeft;

  const title = isAll
    ? locale === 'ar'
      ? 'العلامات التجارية'
      : 'Brands'
    : brandLabel(
        brand || {
          id: brandSlug,
          title: { en: brandSlug, ar: brandSlug },
          image: '',
          enabled: true,
        },
        locale,
      );

  const products = useMemo(() => {
    if (isAll) return [];
    return productsForBrandPage(config.catalog, brand, brandSlug);
  }, [isAll, config.catalog, brand, brandSlug]);

  return (
    <div className="min-h-[50vh] bg-[var(--theme-bg)] text-[var(--theme-text)]">
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/70">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <button
            type="button"
            onClick={() => (isAll ? onNavigate('home') : onSelectBrand({ id: 'all', title: { en: 'All', ar: 'الكل' }, image: '', enabled: true }))}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-primary)] mb-3 cursor-pointer"
          >
            <BackArrow className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isAll
                ? locale === 'ar'
                  ? 'العودة للرئيسية'
                  : 'Back to Storefront'
                : locale === 'ar'
                  ? 'كل العلامات'
                  : 'All brands'}
            </span>
          </button>
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-6">
            {!isAll && brand?.image ? (
              <div
                className={`h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-bg)] ${shape}`}
              >
                <img
                  src={brand.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : null}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-text-muted)] mb-1">
                {locale === 'ar' ? 'علامات المتجر' : 'Store Brands'}
              </p>
              <h1 className="font-theme-display text-3xl sm:text-4xl font-semibold tracking-tight">
                {title}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[var(--theme-text-muted)]">
                {isAll
                  ? `${formatNumerals(allBrands.length, config.general.useArabicNumerals)} ${
                      locale === 'ar' ? 'علامة' : 'brands'
                    }`
                  : `${formatNumerals(products.length, config.general.useArabicNumerals)} ${
                      locale === 'ar' ? 'منتج' : 'products'
                    }`}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {isAll ? (
          <section className="space-y-4">
            {allBrands.length === 0 ? (
              <p className="text-sm text-[var(--theme-text-muted)] py-10 text-center border border-dashed border-[var(--theme-border)] rounded-2xl">
                {locale === 'ar' ? 'لا توجد علامات تجارية بعد' : 'No brands yet'}
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {allBrands.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectBrand(b)}
                    className="group flex flex-col items-center gap-2 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] p-3 sm:p-4 text-center cursor-pointer hover:border-[var(--theme-primary)]/50"
                  >
                    <span
                      className={`relative mx-auto block h-20 w-20 sm:h-24 sm:w-24 overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] shrink-0 ${shape}`}
                    >
                      {b.image ? (
                        <img
                          src={b.image}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center font-theme-display text-lg font-bold text-[var(--theme-primary)]">
                          {brandLabel(b, locale).slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold line-clamp-2 min-h-[2.5em] w-full">
                      {brandLabel(b, locale)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-4">
            <h2 className="font-theme-display text-xl sm:text-2xl font-semibold">
              {locale === 'ar' ? 'المنتجات' : 'Products'}
            </h2>
            {products.length === 0 ? (
              <p className="text-sm text-[var(--theme-text-muted)] py-10 text-center border border-dashed border-[var(--theme-border)] rounded-2xl">
                {locale === 'ar' ? 'لا توجد منتجات لهذه العلامة' : 'No products for this brand'}
              </p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                {products.map((p) => {
                  const wished = wishlistIds.includes(p.id);
                  return (
                    <article
                      key={p.id}
                      className="group rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenProduct(p)}
                        className="block w-full text-start cursor-pointer"
                      >
                        <div className="aspect-[4/5] overflow-hidden bg-[var(--theme-bg-secondary)]">
                          <img
                            src={p.primaryImage}
                            alt={localeText(p.title, locale)}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                          />
                        </div>
                        <div className="p-3 space-y-1">
                          <h3 className="text-xs sm:text-sm font-medium line-clamp-2 min-h-[2.5em]">
                            {localeText(p.title, locale)}
                          </h3>
                          <p className="font-theme-mono text-sm font-semibold tabular-nums">
                            {formatCurrency(
                              p.priceSar,
                              currency,
                              locale,
                              config.general.useArabicNumerals,
                            )}
                          </p>
                          {wished ? (
                            <p className="text-[10px] text-[var(--theme-primary)]">
                              {locale === 'ar' ? 'في المفضلة' : 'In wishlist'}
                            </p>
                          ) : null}
                        </div>
                      </button>
                      <div className="px-3 pb-3">
                        <button
                          type="button"
                          onClick={() => onQuickAdd(p)}
                          className="w-full rounded-xl bg-[var(--theme-primary)] text-white text-[11px] font-semibold py-2 cursor-pointer hover:opacity-95"
                        >
                          {locale === 'ar' ? 'أضف للسلة' : 'Add to cart'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
});
