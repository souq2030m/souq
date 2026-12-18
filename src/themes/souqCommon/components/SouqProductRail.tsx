/**
 * Shared Top / Upcoming product rail — Top-2: Fixed Grid · Animated Slider.
 * Catalog from caller (Tenant currentProducts). Zero mock · empty = empty AR/EN.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { cleanImageUrl } from '../../../utils/imageFallback';
import { SOUQ_PLACEHOLDER_PRODUCT } from '../souqMediaPlaceholders';
import { souqCardVariantForIndex } from '../souqProductCardVariants';
import {
  type SouqProductRailDesign,
  type SouqProductRailSettings,
  listVisibleSouqProductRailDesigns,
  SOUQ_PRODUCT_RAIL_DESIGN_LABELS,
} from '../souqProductSectionsConfig';

export type SouqRailProduct = {
  id: string;
  name?: string;
  nameEn?: string;
  nameAr?: string;
  price?: number;
  originalPrice?: number;
  image?: string;
  images?: Array<string | { url?: string }>;
  isBestSeller?: boolean;
  featured?: boolean;
  is_featured?: boolean;
  category?: string;
  categoryAr?: string;
  categoryEn?: string;
};

export interface SouqProductRailProps {
  storeId: string;
  blockType: 'top_products' | 'upcoming_products';
  settings: SouqProductRailSettings;
  products: SouqRailProduct[];
  locale: 'ar' | 'en';
  globalPrimary?: string;
  globalAccent?: string;
  globalButtonBg?: string;
  globalButtonText?: string;
  globalBg?: string;
  globalText?: string;
  fontFamilyAr?: string;
  fontFamilyEn?: string;
  forceVisible?: boolean;
  litePreview?: boolean;
  singleDesignOnly?: boolean;
  onNavigate?: (url: string) => void;
  onSelectProduct?: (productId: string) => void;
}

function productName(p: SouqRailProduct, isAr: boolean): string {
  return String(isAr ? p.nameAr || p.name || p.nameEn : p.nameEn || p.name || p.nameAr || '').trim();
}

function productImage(p: SouqRailProduct): string {
  const main = cleanImageUrl(p.image);
  if (main) return main;
  if (Array.isArray(p.images)) {
    for (const im of p.images) {
      const u = cleanImageUrl(typeof im === 'string' ? im : im?.url);
      if (u) return u;
    }
  }
  return SOUQ_PLACEHOLDER_PRODUCT;
}

function hoverImage(p: SouqRailProduct): string | null {
  if (!Array.isArray(p.images) || p.images.length < 2) return null;
  const second = p.images[1];
  const u = cleanImageUrl(typeof second === 'string' ? second : second?.url);
  return u || null;
}

const RailCard: React.FC<{
  product: SouqRailProduct;
  isAr: boolean;
  compact?: boolean;
  equalHeight?: boolean;
  variantIdx: number;
  primary: string;
  onOpen: () => void;
}> = ({ product, isAr, compact, equalHeight, variantIdx, primary, onOpen }) => {
  const name = productName(product, isAr);
  const img = productImage(product);
  const hover = hoverImage(product);
  const [showHover, setShowHover] = useState(false);
  const price = Number(product.price || 0);
  const orig = Number(product.originalPrice || 0);
  const hasDisc = orig > price && price > 0;
  const pct = hasDisc ? Math.round(((orig - price) / orig) * 100) : 0;
  const badge =
    product.isBestSeller || product.featured || product.is_featured
      ? isAr
        ? 'الأكثر مبيعاً'
        : 'Best Seller'
      : null;
  const variant = souqCardVariantForIndex(variantIdx);
  const radius =
    variant === 'royal-luxury' ? 'rounded-3xl' : variant === 'minimal' ? 'rounded-xl' : 'rounded-2xl';

  return (
    <article
      className={`group relative flex flex-col overflow-hidden border border-black/5 bg-white shadow-sm hover:shadow-md transition-shadow cursor-pointer ${radius} ${
        equalHeight ? 'h-full' : ''
      } ${compact ? 'text-[11px]' : ''}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      role="button"
      tabIndex={0}
      onMouseEnter={() => hover && setShowHover(true)}
      onMouseLeave={() => setShowHover(false)}
    >
      <div className={`relative overflow-hidden bg-slate-50 ${compact ? 'aspect-[4/5]' : 'aspect-square'}`}>
        <img
          src={showHover && hover ? hover : img}
          alt={name || (isAr ? 'منتج' : 'Product')}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          loading="lazy"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = SOUQ_PLACEHOLDER_PRODUCT;
          }}
        />
        {badge ? (
          <span
            className="absolute top-2 start-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shadow"
            style={{ backgroundColor: primary }}
          >
            {badge}
          </span>
        ) : null}
        {hasDisc ? (
          <span className="absolute top-2 end-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white bg-rose-500 shadow">
            {isAr ? `خصم ${pct}%` : `-${pct}%`}
          </span>
        ) : null}
      </div>
      <div className={`p-3 flex flex-col gap-1 ${equalHeight ? 'flex-1' : ''}`}>
        <h3 className={`font-bold leading-snug line-clamp-2 ${compact ? 'text-xs' : 'text-sm'}`}>
          {name || (isAr ? 'بدون اسم' : 'Untitled')}
        </h3>
        <div className="mt-auto flex items-baseline gap-2 flex-wrap">
          <span className="font-extrabold text-sm" style={{ color: primary }}>
            {price > 0 ? `${price.toFixed(price % 1 ? 2 : 0)} ${isAr ? 'ر.س' : 'SAR'}` : isAr ? '—' : '—'}
          </span>
          {hasDisc ? (
            <span className="text-[11px] text-slate-400 line-through">
              {orig.toFixed(orig % 1 ? 2 : 0)}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
};

function DesignBlock({
  design,
  settings,
  products,
  isAr,
  primary,
  accent,
  litePreview,
  blockType,
  onNavigate,
  onSelectProduct,
}: {
  design: SouqProductRailDesign;
  settings: SouqProductRailSettings;
  products: SouqRailProduct[];
  isAr: boolean;
  primary: string;
  accent: string;
  litePreview?: boolean;
  blockType: string;
  onNavigate?: (url: string) => void;
  onSelectProduct?: (productId: string) => void;
}) {
  const isSlider = design === 'option-2-slider';
  const cols = Math.min(6, Math.max(2, settings.columns || 4));
  const scrollRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  const openProduct = (id: string) => {
    if (onSelectProduct) {
      onSelectProduct(id);
      return;
    }
    const url = `/product/${encodeURIComponent(id)}`;
    if (onNavigate) onNavigate(url);
    else if (typeof window !== 'undefined') window.location.assign(url);
  };

  const viewAll = () => {
    const url = settings.viewAllLink || '/shop';
    if (onNavigate) onNavigate(url);
    else if (typeof window !== 'undefined') window.location.assign(url);
  };

  const step = useCallback(
    (dir: 1 | -1) => {
      const el = scrollRef.current;
      if (!el) return;
      const delta = Math.max(220, el.clientWidth * 0.7) * dir * (isAr ? -1 : 1);
      el.scrollBy({ left: delta, behavior: 'smooth' });
    },
    [isAr],
  );

  useEffect(() => {
    if (!isSlider || !settings.autoCarousel || litePreview || products.length < 2 || paused) return;
    const ms = Math.max(2000, settings.autoplayMs || 4200);
    const t = window.setInterval(() => step(1), ms);
    return () => window.clearInterval(t);
  }, [isSlider, settings.autoCarousel, settings.autoplayMs, litePreview, products.length, paused, step]);

  const title = isAr ? settings.sectionTitleAr : settings.sectionTitleEn;
  const sub = isAr ? settings.sectionSubtitleAr : settings.sectionSubtitleEn;
  const viewLabel = isAr ? settings.viewAllTextAr : settings.viewAllTextEn;
  const meta = SOUQ_PRODUCT_RAIL_DESIGN_LABELS[design];
  const widthCls = settings.contentWidth === 'full' ? 'max-w-none' : 'max-w-7xl';
  const gridCls =
    cols >= 5
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
      : cols === 4
        ? 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
        : cols === 3
          ? 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-3'
          : 'grid-cols-2 sm:grid-cols-2';

  return (
    <section
      data-souq-builder-block={blockType}
      data-souq-design={design}
      className={`w-full py-8 sm:py-12 px-3 sm:px-6 lg:px-8 ${widthCls} mx-auto`}
      style={{
        backgroundColor: settings.useGlobalColors ? undefined : settings.backgroundColor,
        color: settings.useGlobalColors ? undefined : settings.textColor,
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex items-end justify-between gap-3 mb-5 sm:mb-7 pb-3 border-b border-black/5">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: accent || primary }}>
            {isAr ? meta.titleAr : meta.titleEn}
          </p>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold truncate">{title}</h2>
          {sub ? <p className="text-xs sm:text-sm mt-1 opacity-70 line-clamp-2">{sub}</p> : null}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isSlider && settings.showNavArrows && products.length > cols ? (
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => step(-1)}
                className="w-8 h-8 rounded-full border border-black/10 bg-white flex items-center justify-center cursor-pointer hover:opacity-90"
                aria-label={isAr ? 'السابق' : 'Previous'}
              >
                {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                className="w-8 h-8 rounded-full border border-black/10 bg-white flex items-center justify-center cursor-pointer hover:opacity-90"
                aria-label={isAr ? 'التالي' : 'Next'}
              >
                {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          ) : null}
          {settings.showViewAll ? (
            <button
              type="button"
              onClick={viewAll}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold cursor-pointer"
              style={{ color: primary }}
            >
              <span>{viewLabel}</span>
              {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          ) : null}
        </div>
      </div>

      {isSlider ? (
        <div
          ref={scrollRef}
          className="flex gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 souq-no-scrollbar"
          style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y pinch-zoom' }}
        >
          {products.map((p, idx) => (
            <div
              key={p.id}
              className={`shrink-0 snap-start ${
                settings.compactMobile
                  ? 'w-[46%] sm:w-[38%] md:w-[28%] lg:w-[22%]'
                  : 'w-[72%] sm:w-[40%] md:w-[30%] lg:w-[23%]'
              }`}
            >
              <RailCard
                product={p}
                isAr={isAr}
                compact={settings.compactMobile}
                equalHeight={settings.equalHeight}
                variantIdx={settings.cardVariantMode === 'mixed' ? idx : 0}
                primary={primary}
                onOpen={() => openProduct(p.id)}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className={`grid ${gridCls} gap-3 sm:gap-5`}>
          {products.map((p, idx) => (
            <RailCard
              key={p.id}
              product={p}
              isAr={isAr}
              compact={settings.compactMobile}
              equalHeight={settings.equalHeight}
              variantIdx={settings.cardVariantMode === 'mixed' ? idx : 0}
              primary={primary}
              onOpen={() => openProduct(p.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export const SouqProductRail: React.FC<SouqProductRailProps> = ({
  storeId,
  blockType,
  settings,
  products,
  locale,
  globalPrimary,
  globalAccent,
  forceVisible,
  litePreview,
  singleDesignOnly,
  onNavigate,
  onSelectProduct,
}) => {
  const isAr = locale === 'ar';
  const primary = globalPrimary || '#2d0a4e';
  const accent = globalAccent || primary;

  if (!forceVisible && settings.enabled === false) return null;

  const designs = useMemo(() => {
    if (singleDesignOnly) return [settings.designOption] as SouqProductRailDesign[];
    return listVisibleSouqProductRailDesigns(settings);
  }, [settings, singleDesignOnly]);

  if (products.length === 0) {
    if (!forceVisible) return null;
    return (
      <section
        data-souq-builder-block={blockType}
        data-store-id={storeId}
        className="py-10 px-4 max-w-7xl mx-auto text-center"
      >
        <p className="text-sm font-semibold opacity-70">
          {isAr ? 'لا توجد منتجات بعد' : 'No products yet'}
        </p>
      </section>
    );
  }

  return (
    <div data-store-id={storeId} className="w-full max-w-full overflow-x-clip">
      {designs.map((d) => (
        <DesignBlock
          key={d}
          design={d}
          settings={settings}
          products={products}
          isAr={isAr}
          primary={primary}
          accent={accent}
          litePreview={litePreview}
          blockType={blockType}
          onNavigate={onNavigate}
          onSelectProduct={onSelectProduct}
        />
      ))}
    </div>
  );
};

export const SouqTopProducts: React.FC<Omit<SouqProductRailProps, 'blockType'>> = (props) => (
  <SouqProductRail {...props} blockType="top_products" />
);

export const SouqUpcomingProducts: React.FC<Omit<SouqProductRailProps, 'blockType'>> = (props) => (
  <SouqProductRail {...props} blockType="upcoming_products" />
);
