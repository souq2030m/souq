import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useApp } from '../../meccaGifts/context/AppContext';
import { useTenant } from '../../../context/TenantContext';
import { ProductCard } from '../../meccaGifts/components/ProductCard';
import { souqCardVariantForIndex } from '../souqProductCardVariants';
import { readAllThemeSettings } from '../../settings/themeSettingsStore';
import type { Product } from '../../meccaGifts/types';

export interface SouqProductTabsSectionProps {
  products?: Product[];
  settings?: Record<string, any> | null;
  templateStyle?: string;
}

type TabDef = {
  id: string;
  labelAr: string;
  labelEn: string;
  filter: (list: Product[]) => Product[];
};

export const SouqProductTabsSection: React.FC<SouqProductTabsSectionProps> = ({
  products: propProducts,
  settings,
  templateStyle,
}) => {
  const { language, products: ctxProducts, setCurrentPage, setSelectedCategory } = useApp();
  const { activeStore, currentProducts } = useTenant();
  const isAr = language === 'ar';
  const s = settings || {};
  const styleKey = String(templateStyle || s.templateStyle || 'prod-tabs-slider').toLowerCase();

  const themeSettings = useMemo(() => {
    if (!activeStore?.id) return null;
    try {
      return readAllThemeSettings(activeStore.id, activeStore);
    } catch {
      return null;
    }
  }, [activeStore]);

  const tabConfig = (themeSettings as any)?.productTabs || {};
  const tabsStyle = String(s.tabsStyle || tabConfig.tabsStyle || (styleKey.includes('underline') ? 'underline' : styleKey.includes('switch') ? 'switch' : 'buttons')).toLowerCase();
  const layout: 'grid' | 'slider' =
    s.layout === 'grid' || styleKey.includes('grid') || tabConfig.displayType === 'list'
      ? 'grid'
      : 'slider';
  const limit = Math.max(2, Math.min(24, Number(s.limit || tabConfig.numberOfProducts || 6)));
  const columns = Math.max(2, Math.min(4, Number(s.columns || 3)));
  const displayViewAll = s.displayViewAll !== false && tabConfig.displayViewAll !== false;
  const cardVariantMode = s.cardVariantMode === 'single' ? 'single' : 'mixed';

  const catalog: Product[] = useMemo(() => {
    if (Array.isArray(propProducts) && propProducts.length > 0) return propProducts;
    if (Array.isArray(currentProducts) && currentProducts.length > 0) return currentProducts as unknown as Product[];
    return ctxProducts || [];
  }, [propProducts, currentProducts, ctxProducts]);

  const tabs: TabDef[] = useMemo(() => {
    const list: TabDef[] = [
      {
        id: 'all',
        labelAr: 'الكل',
        labelEn: 'All Products',
        filter: (arr) => arr,
      },
      {
        id: 'bestsellers',
        labelAr: 'الأكثر مبيعاً',
        labelEn: 'Best Selling',
        // Zero-mock: only real bestseller/featured flags — never invent from reverse()
        filter: (arr) => arr.filter((p: any) => p.isBestSeller || p.featured),
      },
      {
        id: 'latest',
        labelAr: 'وصل حديثاً',
        labelEn: 'New Arrivals',
        filter: (arr) => arr,
      },
      {
        id: 'offers',
        labelAr: 'عروض خاصة',
        labelEn: 'Special Offers',
        // Zero-mock: only real discounts — empty tab OK
        filter: (arr) =>
          arr.filter((p) => Number(p.originalPrice || 0) > Number(p.price || 0)),
      },
    ];

    // Append distinct live categories (max 3 extra tabs)
    const seen = new Set<string>();
    for (const p of catalog) {
      const catAr = String(p.categoryAr || p.category || '').trim();
      const catEn = String(p.categoryEn || p.category || '').trim();
      const key = (catEn || catAr).toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      if (seen.size > 3) break;
      list.push({
        id: `cat-${seen.size}`,
        labelAr: catAr || catEn,
        labelEn: catEn || catAr,
        filter: (arr) =>
          arr.filter(
            (item) =>
              String(item.categoryAr || item.category || '').trim() === catAr ||
              String(item.categoryEn || item.category || '').trim() === catEn,
          ),
      });
    }
    return list;
  }, [catalog]);

  const [activeTabId, setActiveTabId] = useState<string>('all');
  const scrollRef = useRef<HTMLDivElement>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const visibleProducts = useMemo(() => {
    if (!activeTab) return [];
    const filtered = activeTab.filter(catalog);
    return (filtered.length > 0 ? filtered : catalog).slice(0, limit);
  }, [activeTab, catalog, limit]);

  if (!catalog.length) return null;

  const title = isAr
    ? String(s.titleAr || 'تصفح حسب التبويب')
    : String(s.titleEn || 'Shop by Collection Tabs');
  const subtitle = isAr
    ? String(s.subtitleAr || 'بدّل بين الأكثر مبيعاً، وصل حديثاً، والعروض الخاصة من كتالوج متجرك')
    : String(s.subtitleEn || 'Switch between best sellers, new arrivals, and special offers from your catalog');

  const gridClass =
    columns >= 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : columns === 3
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2';

  const scrollSlider = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(300, el.clientWidth * 0.72), behavior: 'smooth' });
  };

  return (
    <section
      data-souq-product-tabs="1"
      className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto"
    >
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--souq-primary,#0d9488)] mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAr ? 'تبويبات المنتجات' : 'PRODUCT TABS'}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--souq-text,#111827)]">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[var(--souq-text-muted,#4b5563)] mt-1">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          {layout === 'slider' && (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollSlider(isAr ? 1 : -1)}
                aria-label={isAr ? 'السابق' : 'Previous'}
                className="w-9 h-9 rounded-full border border-[var(--souq-border,#e5e7eb)] bg-[var(--souq-card-bg,#ffffff)] hover:border-[var(--souq-primary,#0d9488)] text-[var(--souq-text,#111827)] flex items-center justify-center transition-colors cursor-pointer"
              >
                {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => scrollSlider(isAr ? -1 : 1)}
                aria-label={isAr ? 'التالي' : 'Next'}
                className="w-9 h-9 rounded-full border border-[var(--souq-border,#e5e7eb)] bg-[var(--souq-card-bg,#ffffff)] hover:border-[var(--souq-primary,#0d9488)] text-[var(--souq-text,#111827)] flex items-center justify-center transition-colors cursor-pointer"
              >
                {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          )}
          {displayViewAll && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('');
                setCurrentPage('catalog');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border border-[var(--souq-primary,#0d9488)] text-[var(--souq-primary,#0d9488)] hover:bg-[var(--souq-primary,#0d9488)] hover:text-white transition-colors cursor-pointer"
            >
              <span>{isAr ? 'عرض الكل' : 'View All'}</span>
              {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Interactive Tabs Bar — Supports Buttons / Switch / Underline PDF styles */}
      <div
        className={`mb-7 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide ${
          tabsStyle === 'underline'
            ? 'border-b border-[var(--souq-border,#e5e7eb)] gap-5'
            : tabsStyle === 'switch'
              ? 'bg-[var(--souq-bg-secondary,#f1f5f9)] p-1.5 rounded-2xl w-fit max-w-full'
              : ''
        }`}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab.id;
          const label = isAr ? tab.labelAr : tab.labelEn;
          if (tabsStyle === 'underline') {
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTabId(tab.id)}
                className={`pb-3 text-sm font-bold whitespace-nowrap transition-colors border-b-2 cursor-pointer ${
                  isActive
                    ? 'border-[var(--souq-primary,#0d9488)] text-[var(--souq-primary,#0d9488)]'
                    : 'border-transparent text-[var(--souq-text-muted,#4b5563)] hover:text-[var(--souq-text,#111827)]'
                }`}
              >
                {label}
              </button>
            );
          }
          if (tabsStyle === 'switch') {
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTabId(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[var(--souq-card-bg,#ffffff)] text-[var(--souq-primary,#0d9488)] shadow-sm'
                    : 'text-[var(--souq-text-muted,#4b5563)] hover:text-[var(--souq-text,#111827)]'
                }`}
              >
                {label}
              </button>
            );
          }
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTabId(tab.id)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all border cursor-pointer ${
                isActive
                  ? 'bg-[var(--souq-primary,#0d9488)] text-white border-[var(--souq-primary,#0d9488)] shadow-sm'
                  : 'bg-[var(--souq-card-bg,#ffffff)] text-[var(--souq-text-muted,#4b5563)] border-[var(--souq-border,#e5e7eb)] hover:border-[var(--souq-primary,#0d9488)] hover:text-[var(--souq-primary,#0d9488)]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Products Content */}
      {layout === 'grid' ? (
        <div className={`grid ${gridClass} gap-4 sm:gap-6`}>
          {visibleProducts.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              cardVariant={cardVariantMode === 'mixed' ? souqCardVariantForIndex(idx) : undefined}
            />
          ))}
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="flex gap-4 sm:gap-6 overflow-x-auto pb-3 scrollbar-hide snap-x snap-mandatory"
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y pinch-zoom' }}
        >
          {visibleProducts.map((product, idx) => (
            <div
              key={product.id}
              className="snap-start shrink-0 w-[260px] sm:w-[300px] lg:w-[calc((100%-48px)/3)]"
            >
              <ProductCard
                product={product}
                cardVariant={cardVariantMode === 'mixed' ? souqCardVariantForIndex(idx) : undefined}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
