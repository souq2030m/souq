import React from 'react';
import { Crown, ChevronRight, Package } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { Product } from '../../../types';
import { getProductDisplayName } from '../../../utils/storeLocalization';

export type TopProductSalesRow = {
  product_id: string;
  units: number;
  name?: string;
  image_url?: string | null;
};

interface TopProductsCardProps {
  products?: Product[];
  /** Optional live qty sold map from orders — preferred over product.salesCount */
  salesByProductId?: Record<string, number>;
  /** Enriched rows (name/image from order_items + catalog) — works even if product archived */
  salesByProductRows?: TopProductSalesRow[];
  onViewAll: () => void;
  onSelectProduct?: (productId: string) => void;
}

export const TopProductsCard: React.FC<TopProductsCardProps> = React.memo(({
  products = [],
  salesByProductId,
  salesByProductRows,
  onViewAll,
  onSelectProduct,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';

  const displayItems = React.useMemo(() => {
    const byId = new Map((products || []).map((p) => [String(p.id), p]));

    // 1) Prefer enriched API rows (includes archived / deleted catalog IDs)
    const rows = Array.isArray(salesByProductRows) ? salesByProductRows : [];
    if (rows.some((r) => (Number(r.units) || 0) > 0)) {
      const ranked = rows
        .map((r) => ({
          id: String(r.product_id || ''),
          sales: Number(r.units) || 0,
          nameSnap: (r.name || '').trim(),
          imageSnap: (r.image_url || '').trim(),
        }))
        .filter((r) => r.id && r.sales > 0)
        .sort((a, b) => b.sales - a.sales)
        .slice(0, 8);
      const totalSales = ranked.reduce((acc, r) => acc + r.sales, 0);
      if (totalSales > 0) {
        return ranked.map(({ id, sales, nameSnap, imageSnap }) => {
          const p = byId.get(id);
          const name =
            (p ? getProductDisplayName(p, locale) || p.name : '') ||
            nameSnap ||
            id;
          const image = (p?.image || '') || imageSnap || '';
          return {
            id,
            name,
            percentage: Math.max(1, Math.round((sales / totalSales) * 100)),
            sales,
            image,
          };
        });
      }
    }

    // 2) sales map + catalog join (active products)
    const hasLiveSalesMap =
      !!salesByProductId && Object.keys(salesByProductId).some((k) => (Number(salesByProductId[k]) || 0) > 0);

    if (hasLiveSalesMap && salesByProductId) {
      const ranked = Object.entries(salesByProductId)
        .map(([id, units]) => ({
          id: String(id),
          sales: Number(units) || 0,
          product: byId.get(String(id)),
        }))
        .filter((r) => r.sales > 0)
        .sort((a, b) => b.sales - a.sales)
        .slice(0, 8);
      const totalSales = ranked.reduce((acc, r) => acc + r.sales, 0);
      if (totalSales > 0) {
        return ranked.map(({ id, sales, product: p }) => ({
          id,
          name: (p ? getProductDisplayName(p, locale) || p.name : '') || id,
          percentage: Math.max(1, Math.round((sales / totalSales) * 100)),
          sales,
          image: p?.image || '',
        }));
      }
    }

    // 3) Fallback: product.salesCount on catalog only
    if (!Array.isArray(products) || products.length === 0) return [];
    const ranked = products
      .map((p) => ({ product: p, sales: Number(p.salesCount) || 0 }))
      .filter((r) => r.sales > 0)
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 8);
    const totalSales = ranked.reduce((acc, r) => acc + r.sales, 0);
    if (totalSales <= 0) return [];
    return ranked.map(({ product: p, sales }) => ({
      id: p.id,
      name: getProductDisplayName(p, locale) || p.name,
      percentage: Math.max(1, Math.round((sales / totalSales) * 100)),
      sales,
      image: p.image || '',
    }));
  }, [products, salesByProductId, salesByProductRows, locale]);

  return (
    <div
      className="u-card p-3.5 sm:p-4 rounded-2xl shadow-xs flex flex-col h-full min-h-[280px] w-full"
      style={{ fontFamily: 'var(--font-ui)' }}
    >
      <div className="flex items-center justify-between pb-2.5 mb-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="u-icon-brand w-7 h-7 rounded-xl flex items-center justify-center shrink-0">
            <Crown className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black leading-tight truncate" style={{ color: 'var(--text)' }}>
              {isAr ? 'أفضل المنتجات' : 'Top Products'}
            </h3>
            <p className="text-[10px] font-bold truncate" style={{ color: 'var(--muted)' }}>
              {isAr ? 'الأكثر مبيعاً من الطلبات الحية' : 'Top sellers from live orders'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="u-accent-text text-[11px] font-bold flex items-center gap-0.5 hover:underline cursor-pointer shrink-0"
        >
          <span>{isAr ? 'عرض الكل' : 'View All'}</span>
          <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
        </button>
      </div>

      {displayItems.length === 0 ? (
        <div className="flex-1 py-6 px-3 text-center flex flex-col items-center justify-center">
          <div className="u-icon-brand w-9 h-9 rounded-2xl flex items-center justify-center mb-2">
            <Package className="w-4 h-4 opacity-60" />
          </div>
          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
            {isAr ? 'لا مبيعات في هذه الفترة' : 'No sales in this period'}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 max-w-[180px]">
            {isAr
              ? 'عند وجود طلبات حقيقية ستظهر النسب والألوان هنا'
              : 'Percentages and bar colors appear when live orders include these products'}
          </p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pe-0.5 space-y-1.5 [scrollbar-width:thin]">
          {displayItems.map((item, index) => (
            <div
              key={item.id}
              onClick={() => onSelectProduct?.(item.id)}
              className="u-dash-product-row flex items-center gap-2 group cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 p-1 rounded-xl"
            >
              <span className="u-icon-brand w-4.5 h-4.5 rounded-md font-bold text-[10px] flex items-center justify-center shrink-0">
                {index + 1}
              </span>

              <div className="w-7 h-7 rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <Package className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <span
                  className="text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate block"
                  title={item.name}
                >
                  {item.name}
                </span>
              </div>

              <div className="w-14 sm:w-16 shrink-0 bg-slate-200/90 dark:bg-slate-700/80 h-1.5 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(item.percentage > 0 ? 8 : 0, item.percentage * 2.8))}%`,
                    /* Same rainbow pack as Visits-by-Day: cyan↔green · #1 = purple highlight */
                    background:
                      index === 0
                        ? 'linear-gradient(90deg, #7b2cbf 0%, #9d4edd 100%)'
                        : index % 3 === 2
                          ? 'linear-gradient(90deg, #90e0ef 0%, #a0c4ff 100%)'
                          : 'linear-gradient(90deg, #80ed99 0%, #48cae4 100%)',
                  }}
                />
              </div>

              <span
                className="text-[11px] font-black tabular-nums shrink-0 w-8 text-end"
                style={{
                  color:
                    item.percentage <= 0
                      ? 'var(--muted)'
                      : index === 0
                        ? '#7b2cbf'
                        : index % 3 === 2
                          ? '#48cae4'
                          : '#2d6a4f',
                }}
              >
                {item.percentage}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});

TopProductsCard.displayName = 'TopProductsCard';
