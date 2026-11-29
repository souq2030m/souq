import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { autoBilingualPair } from '../../../i18n/autoBilingual';
import {
  type SouqProductRailDesign,
  type SouqProductRailSettings,
  DEFAULT_SOUQ_PRODUCT_RAIL_VISIBLE,
  listVisibleSouqProductRailDesigns,
  SOUQ_PRODUCT_RAIL_DESIGN_LABELS,
} from '../../../themes/souqCommon/souqProductSectionsConfig';
import {
  SouqTopProducts,
  SouqUpcomingProducts,
  type SouqRailProduct,
} from '../../../themes/souqCommon/components/SouqProductRail';

type PanelSection = 'design' | 'content' | 'layout' | 'more';
type Kind = 'top' | 'upcoming';

interface Props {
  kind: Kind;
  storeId: string;
  value: SouqProductRailSettings;
  onChange: (next: SouqProductRailSettings) => void;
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
const DESIGNS: SouqProductRailDesign[] = ['option-1-grid', 'option-2-slider'];

export const SouqProductRailSettingsForm: React.FC<Props> = ({
  kind,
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

  const patch = (partial: Partial<SouqProductRailSettings>) => onChange({ ...value, ...partial });
  const setTitleBi = (raw: string) => {
    const pair = autoBilingualPair(raw);
    patch({ sectionTitleEn: pair.en, sectionTitleAr: pair.ar });
  };
  const setSubBi = (raw: string) => {
    const pair = autoBilingualPair(raw);
    patch({ sectionSubtitleEn: pair.en, sectionSubtitleAr: pair.ar });
  };
  const setViewBi = (raw: string) => {
    const pair = autoBilingualPair(raw);
    patch({ viewAllTextEn: pair.en, viewAllTextAr: pair.ar });
  };

  const sectionLabel =
    kind === 'top'
      ? isAr
        ? 'أفضل المنتجات'
        : 'Top Products'
      : isAr
        ? 'المنتجات القادمة'
        : 'Upcoming Products';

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

  const Preview = kind === 'top' ? SouqTopProducts : SouqUpcomingProducts;

  return (
    <div className="space-y-3" data-souq-product-rail-form={kind}>
      <div className="flex items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.enabled !== false}
            onChange={(e) => patch({ enabled: e.target.checked })}
          />
          {isAr ? `تفعيل ${sectionLabel}` : `Enable ${sectionLabel}`}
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
        <div className="rounded-2xl overflow-hidden border border-slate-200 max-h-[420px] overflow-y-auto">
          <Preview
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
        <p className="text-[10px] font-semibold leading-relaxed" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'التصميمان يظهران معاً للمقارنة. لاحقاً عطّل الأضعف.'
            : 'Both designs show for compare. Later turn off the weaker one.'}
        </p>
        <div className="grid gap-2">
          {DESIGNS.map((d) => {
            const meta = SOUQ_PRODUCT_RAIL_DESIGN_LABELS[d];
            const vis = value.visibleDesigns || DEFAULT_SOUQ_PRODUCT_RAIL_VISIBLE;
            const shown = vis[d] !== false;
            return (
              <div
                key={d}
                className={`rounded-xl border px-3 py-2.5 space-y-1 ${
                  shown ? 'border-emerald-500 bg-emerald-50/60 ring-1 ring-emerald-400' : 'border-slate-200 opacity-70'
                }`}
              >
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={shown}
                    onChange={(e) => {
                      const nextVis = { ...(value.visibleDesigns || DEFAULT_SOUQ_PRODUCT_RAIL_VISIBLE), [d]: e.target.checked };
                      const stillOn = listVisibleSouqProductRailDesigns({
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
            checked={value.showViewAll !== false}
            onChange={(e) => patch({ showViewAll: e.target.checked })}
          />
          {isAr ? 'عرض رابط الكل' : 'Show view-all link'}
        </label>
        {value.showViewAll !== false ? (
          <>
            <div>
              <label className={labelCls}>{isAr ? 'نص عرض الكل' : 'View-all label'}</label>
              <input
                className={fieldCls}
                value={isAr ? value.viewAllTextAr || value.viewAllTextEn : value.viewAllTextEn || value.viewAllTextAr}
                onChange={(e) => setViewBi(e.target.value)}
                dir="auto"
              />
            </div>
            <div>
              <label className={labelCls}>{isAr ? 'رابط عرض الكل' : 'View-all URL'}</label>
              <input
                className={fieldCls}
                value={value.viewAllLink || ''}
                onChange={(e) => patch({ viewAllLink: e.target.value })}
                dir="ltr"
              />
            </div>
          </>
        ) : null}
      </Accordion>

      <Accordion id="layout" titleEn="Layout" titleAr="التخطيط">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>{isAr ? 'عدد المنتجات' : 'Product limit'}</label>
            <select
              className={fieldCls}
              value={value.limit}
              onChange={(e) => patch({ limit: Number(e.target.value) || 8 })}
            >
              {[4, 8, 12, 16, 20, 24].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{isAr ? 'أعمدة سطح المكتب' : 'Desktop columns'}</label>
            <select
              className={fieldCls}
              value={value.columns}
              onChange={(e) => patch({ columns: Number(e.target.value) || 4 })}
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.equalHeight !== false}
            onChange={(e) => patch({ equalHeight: e.target.checked })}
          />
          {isAr ? 'ارتفاع متساوٍ للبطاقات' : 'Equal card height'}
        </label>
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.compactMobile !== false}
            onChange={(e) => patch({ compactMobile: e.target.checked })}
          />
          {isAr ? 'بطاقات مضغوطة للجوال' : 'Compact mobile cards'}
        </label>
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.autoCarousel !== false}
            onChange={(e) => patch({ autoCarousel: e.target.checked })}
          />
          {isAr ? 'تمرير تلقائي (الشريط)' : 'Auto carousel (slider)'}
        </label>
        <div>
          <label className={labelCls}>{isAr ? 'سرعة التمرير (مللي ثانية)' : 'Autoplay ms'}</label>
          <input
            type="number"
            className={fieldCls}
            min={2000}
            max={12000}
            step={200}
            value={value.autoplayMs}
            onChange={(e) => patch({ autoplayMs: Number(e.target.value) || 4200 })}
          />
        </div>
      </Accordion>

      <Accordion id="more" titleEn="More" titleAr="المزيد">
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.showNavArrows !== false}
            onChange={(e) => patch({ showNavArrows: e.target.checked })}
          />
          {isAr ? 'أسهم التنقل' : 'Nav arrows'}
        </label>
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

export default SouqProductRailSettingsForm;
