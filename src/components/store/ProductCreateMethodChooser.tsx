import React from 'react';
import { ChevronRight, FileSpreadsheet, Layers, Package, X } from 'lucide-react';
import { GlobalModal } from '../common/GlobalModal';

export type ProductCreateMethod = 'single' | 'bulk' | 'grouped';

type Props = {
  open: boolean;
  isAr: boolean;
  onClose: () => void;
  onSelect: (method: ProductCreateMethod) => void;
};

/**
 * Coffee-only create chooser: Single / Bulk / Grouped.
 * Other stores keep Add Product + Import buttons without this modal.
 */
export const ProductCreateMethodChooser: React.FC<Props> = ({
  open,
  isAr,
  onClose,
  onSelect,
}) => {
  const cards: Array<{
    id: ProductCreateMethod;
    title: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'single',
      title: isAr ? 'منتج واحد' : 'Single Product',
      desc: isAr
        ? 'إنشاء منتج مستقل كامل التفاصيل'
        : 'Create one independent product with full details',
      icon: <Package className="w-6 h-6" />,
    },
    {
      id: 'bulk',
      title: isAr ? 'منتجات جماعية' : 'Bulk Products',
      desc: isAr
        ? 'استيراد عدة منتجات عبر ملف'
        : 'Import multiple products from a spreadsheet',
      icon: <FileSpreadsheet className="w-6 h-6" />,
    },
    {
      id: 'grouped',
      title: isAr ? 'منتج جماعي' : 'Group Product',
      desc: isAr
        ? 'منتج رئيسي يجمع 3–4 منتجات مستقلة للعرض والتبديل'
        : 'A main product that bundles 3–4 independent sub-products for display and switching.',
      icon: <Layers className="w-6 h-6" />,
    },
  ];

  return (
    <GlobalModal
      isOpen={open}
      onClose={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={isAr ? 'اختر طريقة إنشاء المنتج' : 'Choose how to create products'}
      contentClassName="w-[min(94vw,800px)]"
    >
      <div
        className="u-create-chooser rounded-3xl border overflow-hidden"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: '0 24px 60px -20px color-mix(in srgb, var(--portal-950, #04222b) 45%, transparent)',
        }}
      >
        <div
          className="unity-modal-header relative flex items-start justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5"
          style={{
            background: 'var(--modal-header, #1d8b94)',
            color: 'var(--modal-header-fg, #ffffff)',
          }}
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              background:
                'radial-gradient(circle at 12% 20%, rgba(255,255,255,0.35), transparent 42%), radial-gradient(circle at 88% 0%, rgba(255,255,255,0.18), transparent 36%)',
            }}
            aria-hidden="true"
          />
          <div className="relative min-w-0 pe-2">
            <h2 className="text-base sm:text-lg font-bold tracking-tight" style={{ color: 'var(--modal-header-fg, #ffffff)' }}>
              {isAr ? 'اختر طريقة إنشاء المنتج' : 'Choose how to create products'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm leading-relaxed font-medium" style={{ color: 'var(--modal-header-fg, #ffffff)' }}>
              {isAr
                ? 'اختر الطريقة الأنسب ثم تابع التفاصيل.'
                : 'Pick the option that fits, then continue with the details.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="u-create-chooser-close relative shrink-0 inline-flex items-center justify-center gap-1.5 min-h-10 min-w-10 px-3 rounded-full font-bold text-xs transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            style={{
              background: '#ffffff',
              color: '#04222b',
              border: '2px solid rgba(255,255,255,0.95)',
            }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" strokeWidth={2.75} />
            <span className="hidden sm:inline">{isAr ? 'إغلاق' : 'Close'}</span>
          </button>
        </div>

        <div className="p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {cards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelect(card.id)}
                className="u-create-chooser-card group text-start rounded-2xl border p-4 sm:p-5 min-h-[168px] shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: '#0f172a',
                }}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div
                    className="u-create-chooser-icon w-12 h-12 rounded-2xl flex items-center justify-center shadow-md transition-transform duration-200 group-hover:scale-105"
                    style={{ background: 'var(--portal-cta)', color: '#ffffff' }}
                  >
                    {card.icon}
                  </div>
                  <span
                    className="u-create-chooser-chevron inline-flex items-center justify-center w-8 h-8 rounded-full"
                    style={{
                      background: 'color-mix(in srgb, var(--souq-logo-navy, #102848) 10%, #ffffff)',
                      color: '#0f172a',
                    }}
                    aria-hidden="true"
                  >
                    <ChevronRight className="w-4 h-4 rtl:rotate-180" strokeWidth={2.5} />
                  </span>
                </div>
                <div className="u-create-chooser-title text-sm font-bold mb-1.5" style={{ color: '#0f172a' }}>{card.title}</div>
                <div className="u-create-chooser-desc text-xs leading-relaxed font-medium" style={{ color: '#0f172a' }}>
                  {card.desc}
                </div>
              </button>
            ))}
          </div>
          <p className="u-create-chooser-hint mt-4 text-center text-[11px] leading-relaxed font-medium" style={{ color: '#0f172a' }}>
            {isAr
              ? 'للإغلاق اضغط زر الإغلاق أو مفتاح Esc أو خارج النافذة.'
              : 'To close, use the Close button, Esc, or click outside this window.'}
          </p>
        </div>
      </div>
    </GlobalModal>
  );
};
