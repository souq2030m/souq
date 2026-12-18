import React, { memo, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type {
  CurrencyCode,
  FeaturedCategoryItem,
  Locale,
  ProductItem,
  StorePageRoute,
  ThemeConfig,
} from '../../types/theme';
import { formatCurrency, formatNumerals, localeText } from '../../utils/formatters';
import {
  findCategoryItem,
  getSubcategoryItems,
  productsForCategoryPage,
} from '../../utils/featuredCategoryRail';

type Props = {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  categorySlug: string;
  wishlistIds: string[];
  onNavigate: (route: StorePageRoute) => void;
  onSelectSubcategory: (item: FeaturedCategoryItem) => void;
  onOpenProduct: (product: ProductItem) => void;
  onQuickAdd: (product: ProductItem) => void;
};

/**
 * Category page: title → child categories (any level, same-size tiles) → products
 * (current + all descendants). Real catalog only — empty stays empty.
 */
export const CategoryBrowsePage: React.FC<Props> = memo(function CategoryBrowsePage({
  config,
  locale,
  currency,
  categorySlug,
  wishlistIds,
  onNavigate,
  onSelectSubcategory,
  onOpenProduct,
  onQuickAdd,
}) {
  const items = config.featuredCategories?.items || [];
  const category = findCategoryItem(items, categorySlug);
  const [activeSubSlug, setActiveSubSlug] = useState<string | null>(null);

  useEffect(() => {
    setActiveSubSlug(null);
  }, [categorySlug]);

  const title = localeText(
    category?.title,
    locale,
    categorySlug || (locale === 'ar' ? 'التصنيف' : 'Category'),
  );
  const image = String(category?.image || '').trim();
  const BackArrow = locale === 'ar' ? ArrowRight : ArrowLeft;

  /** Direct children of the opened category (root → L2, L2 → L3). */
  const subs = useMemo(() => {
    if (!category) return [];
    return getSubcategoryItems(items, category).filter((i) => i.enabled !== false);
  }, [category, items]);

  const filterSlug = activeSubSlug || categorySlug;

  const products = useMemo(
    () => productsForCategoryPage(config.catalog, items, filterSlug),
    [config.catalog, items, filterSlug],
  );

  return (
    <div className="min-h-[50vh] bg-[var(--theme-bg)] text-[var(--theme-text)]">
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/70">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-primary)] mb-3 cursor-pointer"
          >
            <BackArrow className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === 'ar' ? 'العودة للرئيسية' : 'Back to Storefront'}</span>
          </button>
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-6">
            {image ? (
              <div className="h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)]">
                <img
                  src={image}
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
                {locale === 'ar' ? 'قسم المتجر' : 'Store Category'}
              </p>
              <h1 className="font-theme-display text-3xl sm:text-4xl font-semibold tracking-tight">
                {title}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[var(--theme-text-muted)]">
                {formatNumerals(products.length, config.general.useArabicNumerals)}{' '}
                {locale === 'ar' ? 'منتج' : 'products'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {subs.length > 0 ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="font-theme-display text-xl sm:text-2xl font-semibold">
                {locale === 'ar' ? 'التصنيفات' : 'Categories'}
              </h2>
              <button
                type="button"
                onClick={() => setActiveSubSlug(null)}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                  !activeSubSlug
                    ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                    : 'border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]'
                }`}
              >
                {locale === 'ar' ? 'عرض الكل' : 'Show all'}
              </button>
            </div>
            {/* Same-size tiles for every child level (L2 / L3) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {subs.map((sub) => {
                const active = activeSubSlug === sub.slug;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setActiveSubSlug(sub.slug);
                      onSelectSubcategory(sub);
                    }}
                    className={`group flex flex-col items-center gap-2 rounded-2xl border p-3 sm:p-4 text-center cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
                        : 'border-[var(--theme-border)] bg-[var(--theme-bg)] hover:border-[var(--theme-primary)]/50'
                    }`}
                  >
                    <span className="relative mx-auto block h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] shrink-0">
                      {sub.image ? (
                        <img
                          src={sub.image}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                        />
                      ) : null}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold line-clamp-2 min-h-[2.5em] w-full">
                      {localeText(sub.title, locale, sub.slug)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        <section className="space-y-4">
          <h2 className="font-theme-display text-xl sm:text-2xl font-semibold">
            {locale === 'ar' ? 'المنتجات' : 'Products'}
          </h2>
          {products.length === 0 ? (
            <p className="text-sm text-[var(--theme-text-muted)] py-10 text-center border border-dashed border-[var(--theme-border)] rounded-2xl">
              {locale === 'ar' ? 'لا توجد منتجات في هذا التصنيف' : 'No products found in this category'}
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
                          {formatCurrency(p.priceSar, currency, locale, config.general.useArabicNumerals)}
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
      </div>
    </div>
  );
});
