/**
 * Phase 4 — Advanced Product Top-2:
 * 1 Detailed Showcase · 2 Highlight + Side Grid
 * Real catalog only · WhatsApp from store contact · empty = empty.
 */

import React, { useMemo, useState } from 'react';
import {
  MessageCircle,
  ShoppingCart,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { cleanImageUrl } from '../../../utils/imageFallback';
import { resolveStoreContact } from '../../settings/storeContact';
import { SOUQ_PLACEHOLDER_PRODUCT } from '../souqMediaPlaceholders';
import {
  type SouqAdvancedProductDesign,
  type SouqAdvancedProductsSettings,
  listVisibleSouqAdvancedProductDesigns,
  SOUQ_ADVANCED_PRODUCT_DESIGN_LABELS,
} from '../souqProductSectionsConfig';
import type { SouqRailProduct } from './SouqProductRail';

export interface SouqAdvancedProductsProps {
  storeId: string;
  settings: SouqAdvancedProductsSettings;
  products: SouqRailProduct[];
  locale: 'ar' | 'en';
  globalPrimary?: string;
  globalAccent?: string;
  globalButtonBg?: string;
  globalButtonText?: string;
  forceVisible?: boolean;
  litePreview?: boolean;
  singleDesignOnly?: boolean;
  onNavigate?: (url: string) => void;
  onAddToCart?: (productId: string, qty: number) => void;
  onBuyNow?: (productId: string, qty: number) => void;
}

function nameOf(p: SouqRailProduct, isAr: boolean) {
  return String(isAr ? p.nameAr || p.name || p.nameEn : p.nameEn || p.name || p.nameAr || '').trim();
}

function galleryOf(p: SouqRailProduct): string[] {
  const out: string[] = [];
  const main = cleanImageUrl(p.image);
  if (main) out.push(main);
  if (Array.isArray(p.images)) {
    for (const im of p.images) {
      const u = cleanImageUrl(typeof im === 'string' ? im : im?.url);
      if (u && !out.includes(u)) out.push(u);
    }
  }
  if (out.length === 0) out.push(SOUQ_PLACEHOLDER_PRODUCT);
  return out;
}

const DetailedBlock: React.FC<{
  settings: SouqAdvancedProductsSettings;
  products: SouqRailProduct[];
  isAr: boolean;
  primary: string;
  btnBg: string;
  btnText: string;
  storeId: string;
  storeFallback?: { id?: string; name?: string; phone?: string; whatsapp?: string } | null;
  onNavigate?: (url: string) => void;
  onAddToCart?: (productId: string, qty: number) => void;
  onBuyNow?: (productId: string, qty: number) => void;
}> = ({
  settings,
  products,
  isAr,
  primary,
  btnBg,
  btnText,
  storeId,
  storeFallback,
  onNavigate,
  onAddToCart,
  onBuyNow,
}) => {
  const [idx, setIdx] = useState(0);
  const [thumb, setThumb] = useState(0);
  const [qty, setQty] = useState(1);
  const product = products[Math.min(idx, products.length - 1)];
  if (!product) return null;

  const gallery = galleryOf(product);
  const main = gallery[Math.min(thumb, gallery.length - 1)] || SOUQ_PLACEHOLDER_PRODUCT;
  const price = Number(product.price || 0);
  const orig = Number(product.originalPrice || 0);
  const hasDisc = orig > price && price > 0;
  const phone = resolveStoreContact(storeId, storeFallback).whatsappDigits;
  const title = isAr ? settings.sectionTitleAr : settings.sectionTitleEn;
  const sub = isAr ? settings.sectionSubtitleAr : settings.sectionSubtitleEn;
  const ticker = isAr ? settings.tickerTextAr : settings.tickerTextEn;
  const widthCls = settings.contentWidth === 'full' ? 'max-w-none' : 'max-w-7xl';
  const meta = SOUQ_ADVANCED_PRODUCT_DESIGN_LABELS['option-1-detailed'];

  const openPdp = () => {
    const url = `/product/${encodeURIComponent(product.id)}`;
    if (onNavigate) onNavigate(url);
    else window.location.assign(url);
  };

  const wa = () => {
    if (!phone) return;
    const msg = isAr
      ? `السلام عليكم، أستفسر عن المنتج: ${nameOf(product, true)} (${price} ر.س)`
      : `Hello, I am interested in: ${nameOf(product, false)} (${price} SAR)`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <section
      data-souq-builder-block="advanced_products"
      data-souq-design="option-1-detailed"
      className={`w-full py-8 sm:py-12 px-3 sm:px-6 lg:px-8 ${widthCls} mx-auto`}
    >
      <div className="mb-5 sm:mb-7">
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: primary }}>
          {isAr ? meta.titleAr : meta.titleEn}
        </p>
        <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold">{title}</h2>
        {sub ? <p className="text-xs sm:text-sm mt-1 opacity-70">{sub}</p> : null}
      </div>

      {products.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-3 mb-3 souq-no-scrollbar">
          {products.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setIdx(i);
                setThumb(0);
                setQty(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border cursor-pointer ${
                i === idx ? 'text-white border-transparent' : 'bg-white border-black/10'
              }`}
              style={i === idx ? { backgroundColor: primary } : undefined}
            >
              {nameOf(p, isAr)}
            </button>
          ))}
        </div>
      ) : null}

      <div className="rounded-3xl overflow-hidden border border-black/5 bg-white shadow-sm">
        {settings.showTicker && ticker ? (
          <div className="overflow-hidden py-2 text-xs font-bold text-white" style={{ backgroundColor: '#111' }}>
            <div dir="ltr" className="flex gap-8 whitespace-nowrap animate-marquee">
              {[0, 1, 2].map((k) => (
                <span key={k} dir={isAr ? 'rtl' : 'ltr'}>
                  {ticker} ✦
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-4 sm:p-7 lg:p-9 items-center">
          <div className="lg:col-span-6 space-y-3">
            <div className="relative aspect-[4/3.5] rounded-2xl overflow-hidden bg-slate-50">
              <img
                src={main}
                alt={nameOf(product, isAr)}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = SOUQ_PLACEHOLDER_PRODUCT;
                }}
              />
              {hasDisc ? (
                <span className="absolute top-3 start-3 px-2.5 py-1 rounded-full text-[11px] font-extrabold text-white bg-rose-500">
                  {isAr
                    ? `وفر ${Math.round(((orig - price) / orig) * 100)}%`
                    : `SAVE ${Math.round(((orig - price) / orig) * 100)}%`}
                </span>
              ) : null}
            </div>
            {gallery.length > 1 ? (
              <div className="flex gap-2 overflow-x-auto souq-no-scrollbar">
                {gallery.map((g, i) => (
                  <button
                    key={`${g}-${i}`}
                    type="button"
                    onClick={() => setThumb(i)}
                    className={`w-14 h-14 rounded-xl overflow-hidden border shrink-0 cursor-pointer ${
                      i === thumb ? 'ring-2' : 'border-black/10'
                    }`}
                    style={i === thumb ? { borderColor: primary } : undefined}
                  >
                    <img src={g} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold" style={{ color: primary }}>
              <Sparkles className="w-3.5 h-3.5" />
              {isAr ? 'منتج متقدم' : 'Advanced product'}
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold leading-tight">{nameOf(product, isAr)}</h3>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black" style={{ color: primary }}>
                {price > 0 ? `${price} ${isAr ? 'ر.س' : 'SAR'}` : '—'}
              </span>
              {hasDisc ? <span className="text-sm text-slate-400 line-through">{orig}</span> : null}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold opacity-70">{isAr ? 'الكمية' : 'Qty'}</span>
              <div className="inline-flex items-center rounded-full border border-black/10 overflow-hidden">
                <button
                  type="button"
                  className="px-3 py-1.5 text-sm font-bold cursor-pointer"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <span className="px-3 text-sm font-bold min-w-[2rem] text-center">{qty}</span>
                <button
                  type="button"
                  className="px-3 py-1.5 text-sm font-bold cursor-pointer"
                  onClick={() => setQty((q) => Math.min(99, q + 1))}
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={() => (onAddToCart ? onAddToCart(product.id, qty) : openPdp())}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm font-extrabold text-white cursor-pointer"
                style={{ backgroundColor: btnBg || primary, color: btnText || '#fff' }}
              >
                <ShoppingCart className="w-4 h-4" />
                {isAr ? 'أضف إلى السلة' : 'Add to cart'}
              </button>
              {settings.showBuyNow ? (
                <button
                  type="button"
                  onClick={() => (onBuyNow ? onBuyNow(product.id, qty) : openPdp())}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm font-extrabold border border-black/10 cursor-pointer bg-white"
                >
                  <Zap className="w-4 h-4" style={{ color: primary }} />
                  {isAr ? 'اشترِ الآن' : 'Buy now'}
                </button>
              ) : null}
              {settings.showWhatsApp && phone ? (
                <button
                  type="button"
                  onClick={wa}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm font-extrabold cursor-pointer text-white bg-emerald-600"
                >
                  <MessageCircle className="w-4 h-4" />
                  {isAr ? 'واتساب' : 'WhatsApp'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const HighlightGridBlock: React.FC<{
  settings: SouqAdvancedProductsSettings;
  products: SouqRailProduct[];
  isAr: boolean;
  primary: string;
  btnBg: string;
  btnText: string;
  onNavigate?: (url: string) => void;
}> = ({ settings, products, isAr, primary, btnBg, btnText, onNavigate }) => {
  const featured = products[0];
  const side = products.slice(1, Math.max(2, settings.limit));
  if (!featured) return null;
  const title = isAr ? settings.sectionTitleAr : settings.sectionTitleEn;
  const sub = isAr ? settings.sectionSubtitleAr : settings.sectionSubtitleEn;
  const meta = SOUQ_ADVANCED_PRODUCT_DESIGN_LABELS['option-2-highlight-grid'];
  const widthCls = settings.contentWidth === 'full' ? 'max-w-none' : 'max-w-7xl';
  const open = (id: string) => {
    const url = `/product/${encodeURIComponent(id)}`;
    if (onNavigate) onNavigate(url);
    else window.location.assign(url);
  };
  const featImg = galleryOf(featured)[0];
  const price = Number(featured.price || 0);

  return (
    <section
      data-souq-builder-block="advanced_products"
      data-souq-design="option-2-highlight-grid"
      className={`w-full py-8 sm:py-12 px-3 sm:px-6 lg:px-8 ${widthCls} mx-auto`}
    >
      <div className="mb-5 sm:mb-7">
        <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: primary }}>
          {isAr ? meta.titleAr : meta.titleEn}
        </p>
        <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold">{title}</h2>
        {sub ? <p className="text-xs sm:text-sm mt-1 opacity-70">{sub}</p> : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => open(featured.id)}
          className="lg:col-span-5 relative rounded-3xl overflow-hidden min-h-[280px] sm:min-h-[360px] text-start cursor-pointer border border-black/5 group"
        >
          <img
            src={featImg}
            alt={nameOf(featured, isAr)}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = SOUQ_PLACEHOLDER_PRODUCT;
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-white space-y-2">
            <span className="inline-flex text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/20">
              {isAr ? 'مميز' : 'Featured'}
            </span>
            <h3 className="text-xl sm:text-2xl font-extrabold leading-tight">{nameOf(featured, isAr)}</h3>
            <p className="text-sm font-bold">
              {price > 0 ? `${price} ${isAr ? 'ر.س' : 'SAR'}` : '—'}
            </p>
            <span
              className="inline-flex px-3 py-1.5 rounded-full text-xs font-extrabold"
              style={{ backgroundColor: btnBg || primary, color: btnText || '#fff' }}
            >
              {isAr ? 'عرض المنتج' : 'View product'}
            </span>
          </div>
        </button>

        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-2 gap-3 sm:gap-4 content-start">
          {side.length === 0 ? (
            <p className="col-span-2 text-sm opacity-60 py-8 text-center">
              {isAr ? 'لا منتجات إضافية' : 'No additional products'}
            </p>
          ) : (
            side.map((p) => {
              const img = galleryOf(p)[0];
              const pr = Number(p.price || 0);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => open(p.id)}
                  className="rounded-2xl overflow-hidden border border-black/5 bg-white text-start cursor-pointer hover:shadow-md transition-shadow"
                >
                  <div className="aspect-square bg-slate-50 relative">
                    <img
                      src={img}
                      alt={nameOf(p, isAr)}
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = SOUQ_PLACEHOLDER_PRODUCT;
                      }}
                    />
                  </div>
                  <div className="p-2.5 sm:p-3">
                    <h4 className="text-xs sm:text-sm font-bold line-clamp-2">{nameOf(p, isAr)}</h4>
                    <p className="text-xs font-extrabold mt-1" style={{ color: primary }}>
                      {pr > 0 ? `${pr} ${isAr ? 'ر.س' : 'SAR'}` : '—'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
};

export const SouqAdvancedProducts: React.FC<SouqAdvancedProductsProps> = ({
  storeId,
  settings,
  products,
  locale,
  globalPrimary,
  globalButtonBg,
  globalButtonText,
  forceVisible,
  singleDesignOnly,
  onNavigate,
  onAddToCart,
  onBuyNow,
}) => {
  const { activeStore } = useTenant();
  const isAr = locale === 'ar';
  const primary = globalPrimary || '#2d0a4e';
  const btnBg = globalButtonBg || primary;
  const btnText = globalButtonText || '#ffffff';
  const storeFallback = activeStore || { id: storeId, name: '' };

  if (!forceVisible && settings.enabled === false) return null;

  const designs = useMemo(() => {
    if (singleDesignOnly) return [settings.designOption] as SouqAdvancedProductDesign[];
    return listVisibleSouqAdvancedProductDesigns(settings);
  }, [settings, singleDesignOnly]);

  if (products.length === 0) {
    if (!forceVisible) return null;
    return (
      <section data-souq-builder-block="advanced_products" data-store-id={storeId} className="py-10 px-4 text-center">
        <p className="text-sm font-semibold opacity-70">
          {isAr ? 'لا توجد منتجات بعد' : 'No products yet'}
        </p>
      </section>
    );
  }

  return (
    <div data-store-id={storeId} className="w-full max-w-full overflow-x-clip">
      {designs.map((d) =>
        d === 'option-2-highlight-grid' ? (
          <HighlightGridBlock
            key={d}
            settings={settings}
            products={products}
            isAr={isAr}
            primary={primary}
            btnBg={btnBg}
            btnText={btnText}
            onNavigate={onNavigate}
          />
        ) : (
          <DetailedBlock
            key={d}
            settings={settings}
            products={products}
            isAr={isAr}
            primary={primary}
            btnBg={btnBg}
            btnText={btnText}
            storeId={storeId}
            storeFallback={storeFallback}
            onNavigate={onNavigate}
            onAddToCart={onAddToCart}
            onBuyNow={onBuyNow}
          />
        ),
      )}
    </div>
  );
};
