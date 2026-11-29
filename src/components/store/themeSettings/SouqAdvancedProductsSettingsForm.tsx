import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { autoBilingualPair } from '../../../i18n/autoBilingual';
import {
  type SouqAdvancedProductDesign,
  type SouqAdvancedProductsSettings,
  DEFAULT_SOUQ_ADVANCED_PRODUCT_VISIBLE,
  listVisibleSouqAdvancedProductDesigns,
  SOUQ_ADVANCED_PRODUCT_DESIGN_LABELS,
} from '../../../themes/souqCommon/souqProductSectionsConfig';
import { SouqAdvancedProducts } from '../../../themes/souqCommon/components/SouqAdvancedProducts';
import type { SouqRailProduct } from '../../../themes/souqCommon/components/SouqProductRail';

type PanelSection = 'design' | 'content' | 'actions' | 'more';

interface Props {
  storeId: string;
  value: SouqAdvancedProductsSettings;
  onChange: (next: SouqAdvancedProductsSettings) => void;
  products?: SouqRailProduct[];
  onSave?: () => Promise<void> | void;
  saving?: boolean;
  savedOk?: boolean;
  focusSection?: PanelSection;
  globalPrimary?: string;
  globalAccent?: string;
  globalButtonBg?: string;
  globalButtonText?: string;
}

const fieldCls = 'w-full min-w-0 px-3 py-2.5 rounded-xl border text-xs outline-none box-border';
const labelCls = 'text-[11px] font-bold block mb-1.5 min-w-0';
const DESIGNS: SouqAdvancedProductDesign[] = ['option-1-detailed', 'option-2-highlight-grid'];

export const SouqAdvancedProductsSettingsForm: React.FC<Props> = ({
  storeId,
  value,
  onChange,
  products = [],
  onSave,
  saving,
  savedOk,
  focusSection,
  globalPrimary,
  globalAccent,
  globalButtonBg,
  globalButtonText,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const [open, setOpen] = useState<PanelSection>(focusSection || 'design');
  const [previewOpen, setPreviewOpen] = useState(true);

  useEffect(() => {
    if (focusSection) setOpen(focusSection);
  }, [focusSection]);

  const patch = (partial: Partial<SouqAdvancedProductsSettings>) => onChange({ ...value, ...partial });
  const setTitleBi = (raw: string) => {
    const pair = autoBilingualPair(raw);
    patch({ sectionTitleEn: pair.en, sectionTitleAr: pair.ar });
  };
  const setSubBi = (raw: string) => {
    const pair = autoBilingualPair(raw);
    patch({ sectionSubtitleEn: pair.en, sectionSubtitleAr: pair.ar });
  };
  const setTickerBi = (raw: string) => {
    const pair = autoBilingualPair(raw);
    patch({ tickerTextEn: pair.en, tickerTextAr: pair.ar });
  };

  const Accordion = ({
    id,
    titleEn,
    titleAr,
    children,
  }: {
    id: PanelSection;
    titleEn: string;
    titleAr: string;
    children: React.ReactNode;
  }) => {
    const isOpen = open === id;
    return (
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setOpen(isOpen ? 'design' : id)}
          className="w-full px-3 py-2.5 flex items-center justify-between text-xs font-extrabold cursor-pointer"
        >
          <span>{isAr ? titleAr : titleEn}</span>
          <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
        {isOpen ? <div className="px-3 pb-3 space-y-3 border-t border-slate-100 pt-3">{children}</div> : null}
      </div>
    );
  };

  return (
    <div className="space-y-3" data-souq-advanced-products-form="1">
      <div className="flex items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.enabled !== false}
            onChange={(e) => patch({ enabled: e.target.checked })}
          />
          {isAr ? 'تفعيل المنتج المتقدم' : 'Enable advanced product'}
        </label>
        <button
          type="button"
          onClick={() => setPreviewOpen((v) => !v)}
          className="text-[10px] font-bold text-emerald-700 cursor-pointer"
        >
          {previewOpen ? (isAr ? 'إخفاء المعاينة' : 'Hide preview') : isAr ? 'معاينة' : 'Preview'}
        </button>
      </div>

      {previewOpen ? (
        <div className="rounded-2xl overflow-hidden border border-slate-200 max-h-[480px] overflow-y-auto">
          <SouqAdvancedProducts
            storeId={storeId}
            settings={{ ...value, enabled: true }}
            products={products}
            locale={isAr ? 'ar' : 'en'}
            globalPrimary={globalPrimary}
            globalAccent={globalAccent}
            globalButtonBg={globalButtonBg}
            globalButtonText={globalButtonText}
            forceVisible
            litePreview
          />
        </div>
      ) : null}

      <Accordion id="design" titleEn="Design (Top 2 — both show)" titleAr="التصميم (الأفضل ٢ — كلاهما يظهر)">
        <div className="grid gap-2">
          {DESIGNS.map((d) => {
            const meta = SOUQ_ADVANCED_PRODUCT_DESIGN_LABELS[d];
            const vis = value.visibleDesigns || DEFAULT_SOUQ_ADVANCED_PRODUCT_VISIBLE;
            const shown = vis[d] !== false;
            return (
              <div
                key={d}
                className={`rounded-xl border px-3 py-2.5 ${
                  shown ? 'border-emerald-500 bg-emerald-50/60 ring-1 ring-emerald-400' : 'border-slate-200 opacity-70'
                }`}
              >
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={shown}
                    onChange={(e) => {
                      const nextVis = {
                        ...(value.visibleDesigns || DEFAULT_SOUQ_ADVANCED_PRODUCT_VISIBLE),
                        [d]: e.target.checked,
                      };
                      const stillOn = listVisibleSouqAdvancedProductDesigns({
                        ...value,
                        visibleDesigns: nextVis,
                      });
                      patch({
                        visibleDesigns: nextVis,
                        designOption: stillOn[0] || (e.target.checked ? d : value.designOption),
                      });
                    }}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold">{isAr ? meta.titleAr : meta.titleEn}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">
                      {isAr ? meta.descAr : meta.descEn}
                    </span>
                  </span>
                </label>
              </div>
            );
          })}
        </div>
      </Accordion>

      <Accordion id="content" titleEn="Content" titleAr="المحتوى">
        <div>
          <label className={labelCls}>{isAr ? 'عنوان القسم' : 'Section title'}</label>
          <input
            className={fieldCls}
            value={isAr ? value.sectionTitleAr || value.sectionTitleEn : value.sectionTitleEn || value.sectionTitleAr}
            onChange={(e) => setTitleBi(e.target.value)}
            dir="auto"
          />
        </div>
        <div>
          <label className={labelCls}>{isAr ? 'الوصف' : 'Subtitle'}</label>
          <input
            className={fieldCls}
            value={
              isAr
                ? value.sectionSubtitleAr || value.sectionSubtitleEn
                : value.sectionSubtitleEn || value.sectionSubtitleAr
            }
            onChange={(e) => setSubBi(e.target.value)}
            dir="auto"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.showTicker !== false}
            onChange={(e) => patch({ showTicker: e.target.checked })}
          />
          {isAr ? 'شريط متحرك' : 'Moving ticker'}
        </label>
        {value.showTicker !== false ? (
          <div>
            <label className={labelCls}>{isAr ? 'نص الشريط' : 'Ticker text'}</label>
            <input
              className={fieldCls}
              value={isAr ? value.tickerTextAr || value.tickerTextEn : value.tickerTextEn || value.tickerTextAr}
              onChange={(e) => setTickerBi(e.target.value)}
              dir="auto"
            />
          </div>
        ) : null}
        <div>
          <label className={labelCls}>{isAr ? 'عدد المنتجات' : 'Product limit'}</label>
          <select
            className={fieldCls}
            value={value.limit}
            onChange={(e) => patch({ limit: Number(e.target.value) || 4 })}
          >
            {[1, 2, 3, 4, 6, 8].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>
            {isAr ? 'معرّفات منتجات محددة (اختياري، مفصولة بفاصلة)' : 'Selected product IDs (optional, comma-separated)'}
          </label>
          <input
            className={fieldCls}
            value={(value.selectedProductIds || []).join(', ')}
            onChange={(e) =>
              patch({
                selectedProductIds: e.target.value
                  .split(/[,\s]+/)
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
            dir="ltr"
            placeholder="prod-1, prod-2"
          />
        </div>
      </Accordion>

      <Accordion id="actions" titleEn="Actions" titleAr="الإجراءات">
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.showBuyNow !== false}
            onChange={(e) => patch({ showBuyNow: e.target.checked })}
          />
          {isAr ? 'زر اشترِ الآن' : 'Buy now button'}
        </label>
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.showWhatsApp !== false}
            onChange={(e) => patch({ showWhatsApp: e.target.checked })}
          />
          {isAr ? 'زر واتساب (من بيانات المتجر)' : 'WhatsApp (from store contact)'}
        </label>
      </Accordion>

      <Accordion id="more" titleEn="More" titleAr="المزيد">
        <div>
          <label className={labelCls}>{isAr ? 'عرض المحتوى' : 'Content width'}</label>
          <select
            className={fieldCls}
            value={value.contentWidth}
            onChange={(e) => patch({ contentWidth: e.target.value === 'full' ? 'full' : 'boxed' })}
          >
            <option value="boxed">{isAr ? 'محدود' : 'Boxed'}</option>
            <option value="full">{isAr ? 'كامل العرض' : 'Full width'}</option>
          </select>
        </div>
      </Accordion>

      {onSave ? (
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave()}
          className="unity-btn-primary w-full py-2.5 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-60"
        >
          {saving
            ? isAr
              ? 'جاري الحفظ…'
              : 'Saving…'
            : savedOk
              ? isAr
                ? 'تم الحفظ'
                : 'Saved'
              : isAr
                ? 'حفظ'
                : 'Save'}
        </button>
      ) : null}
    </div>
  );
};

export default SouqAdvancedProductsSettingsForm;
