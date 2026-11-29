import React, { useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { autoBilingualPair } from '../../../i18n/autoBilingual';
import {
  type SouqFeaturedCatDesignOption,
  type SouqFeaturedCategoriesSettings,
  type SouqFeaturedCategoryItem,
  DEFAULT_SOUQ_FEATURED_CAT_VISIBLE,
  listVisibleSouqFeaturedCatDesigns,
  SOUQ_FEATURED_CAT_DESIGN_LABELS,
} from '../../../themes/souqCommon/featuredCategoriesConfig';
import { SouqFeaturedCategories } from '../../../themes/souqCommon/components/SouqFeaturedCategories';
import { SOUQ_PLACEHOLDER_CAT_DRESSES } from '../../../themes/souqCommon/souqMediaPlaceholders';
import { SouqShortLinkField } from './SouqShortLinkField';

type PanelSection = 'design' | 'content' | 'items' | 'colors' | 'more';

interface Props {
  storeId: string;
  value: SouqFeaturedCategoriesSettings;
  onChange: (next: SouqFeaturedCategoriesSettings) => void;
  onSave?: () => Promise<void> | void;
  saving?: boolean;
  savedOk?: boolean;
  focusSection?: PanelSection;
  globalPrimary?: string;
  globalAccent?: string;
  globalButtonBg?: string;
  globalButtonText?: string;
  globalBg?: string;
  globalText?: string;
}

const fieldCls =
  'w-full min-w-0 px-3 py-2.5 rounded-xl border text-xs outline-none box-border';
const labelCls = 'text-[11px] font-bold block mb-1.5 min-w-0';

const DESIGNS: SouqFeaturedCatDesignOption[] = [
  'option-1-hero-grid',
  'option-2-circular-icons',
  'option-3-lifestyle-strips',
];

export const SouqFeaturedCategoriesSettingsForm: React.FC<Props> = ({
  storeId,
  value,
  onChange,
  onSave,
  saving,
  savedOk,
  focusSection,
  globalPrimary,
  globalAccent,
  globalButtonBg,
  globalButtonText,
  globalBg,
  globalText,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const [open, setOpen] = useState<PanelSection>(focusSection || 'design');
  const [previewOpen, setPreviewOpen] = useState(true);

  useEffect(() => {
    if (focusSection) setOpen(focusSection);
  }, [focusSection]);

  const patch = (partial: Partial<SouqFeaturedCategoriesSettings>) =>
    onChange({ ...value, ...partial });

  const patchItem = (idx: number, partial: Partial<SouqFeaturedCategoryItem>) => {
    const items = (value.items || []).map((it, i) => (i === idx ? { ...it, ...partial } : it));
    patch({ items });
  };

  const setBi = (
    idx: number,
    enKey: keyof SouqFeaturedCategoryItem,
    arKey: keyof SouqFeaturedCategoryItem,
    raw: string,
  ) => {
    const pair = autoBilingualPair(raw);
    patchItem(idx, { [enKey]: pair.en, [arKey]: pair.ar } as Partial<SouqFeaturedCategoryItem>);
  };

  const setTitleBi = (raw: string) => {
    const pair = autoBilingualPair(raw);
    patch({ sectionTitleEn: pair.en, sectionTitleAr: pair.ar });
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
    <div className="space-y-3" data-souq-featured-cats-form="1">
      <div className="flex items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.enabled !== false}
            onChange={(e) => patch({ enabled: e.target.checked })}
          />
          {isAr ? 'تفعيل التصنيفات المميزة' : 'Enable featured categories'}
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
        <div className="rounded-2xl overflow-hidden border border-slate-200 max-h-[520px] overflow-y-auto">
          <SouqFeaturedCategories
            storeId={storeId}
            settings={{ ...value, enabled: true }}
            locale={isAr ? 'ar' : 'en'}
            globalPrimary={globalPrimary}
            globalAccent={globalAccent}
            globalButtonBg={globalButtonBg}
            globalButtonText={globalButtonText}
            globalBg={globalBg}
            globalText={globalText}
            forceVisible
            litePreview
          />
        </div>
      ) : null}

      <Accordion id="design" titleEn="Design (Top 3 — all show)" titleAr="التصميم (الأفضل ٣ — الكل يظهر)">
        <p className="text-[10px] font-semibold leading-relaxed" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'التصاميم الثلاثة تظهر معاً للمقارنة. لاحقاً عطّل الأضعف واحتفظ بالأفضل.'
            : 'All 3 designs show together for compare. Later turn off weaker ones and keep the winner.'}
        </p>
        <div className="grid gap-2">
          {DESIGNS.map((d) => {
            const meta = SOUQ_FEATURED_CAT_DESIGN_LABELS[d];
            const vis = value.visibleDesigns || DEFAULT_SOUQ_FEATURED_CAT_VISIBLE;
            const shown = vis[d] !== false;
            return (
              <div
                key={d}
                className={`rounded-xl border px-3 py-2.5 space-y-2 ${
                  shown
                    ? 'border-emerald-500 bg-emerald-50/60 ring-1 ring-emerald-400'
                    : 'border-slate-200 opacity-70'
                }`}
              >
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={shown}
                    onChange={(e) => {
                      const nextVis = {
                        ...(value.visibleDesigns || DEFAULT_SOUQ_FEATURED_CAT_VISIBLE),
                        [d]: e.target.checked,
                      };
                      const nextSettings = { ...value, visibleDesigns: nextVis };
                      const stillOn = listVisibleSouqFeaturedCatDesigns(nextSettings);
                      patch({
                        visibleDesigns: nextVis,
                        designOption: stillOn[0] || (e.target.checked ? d : value.designOption),
                      });
                    }}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold">
                      {isAr ? meta.titleAr : meta.titleEn}
                    </span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">
                      {isAr ? meta.descAr : meta.descEn}
                    </span>
                    <span className="block text-[10px] font-bold mt-1 text-emerald-800">
                      {shown
                        ? isAr
                          ? 'ظاهر على الواجهة'
                          : 'Showing on storefront'
                        : isAr
                          ? 'مخفي'
                          : 'Hidden'}
                    </span>
                  </span>
                </label>
              </div>
            );
          })}
        </div>
      </Accordion>

      <Accordion id="content" titleEn="Section text" titleAr="نص القسم">
        <div>
          <label className={labelCls}>{isAr ? 'عنوان القسم' : 'Section title'}</label>
          <input
            className={fieldCls}
            value={isAr ? value.sectionTitleAr || value.sectionTitleEn : value.sectionTitleEn}
            onChange={(e) => setTitleBi(e.target.value)}
            placeholder={isAr ? 'التصنيفات المميزة' : 'Featured Categories'}
          />
        </div>
        <div>
          <label className={labelCls}>{isAr ? 'نص الزر' : 'CTA text'}</label>
          <input
            className={fieldCls}
            value={isAr ? value.ctaTextAr || value.ctaTextEn : value.ctaTextEn}
            onChange={(e) => {
              const pair = autoBilingualPair(e.target.value);
              patch({ ctaTextEn: pair.en, ctaTextAr: pair.ar });
            }}
          />
        </div>
      </Accordion>

      <Accordion id="items" titleEn="Categories" titleAr="التصنيفات">
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.preferLiveCategories !== false}
            onChange={(e) => patch({ preferLiveCategories: e.target.checked })}
          />
          {isAr ? 'استخدام تصنيفات المتجر الحية أولاً' : 'Prefer live store categories first'}
        </label>
        {(value.items || []).map((it, idx) => (
          <div key={it.id} className="rounded-xl border border-slate-200 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={it.active !== false}
                  onChange={(e) => patchItem(idx, { active: e.target.checked })}
                />
                {isAr ? `تصنيف ${idx + 1}` : `Category ${idx + 1}`}
              </label>
              <button
                type="button"
                className="p-1 text-rose-600 cursor-pointer"
                onClick={() =>
                  patch({ items: (value.items || []).filter((_, i) => i !== idx) })
                }
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div>
              <label className={labelCls}>{isAr ? 'الاسم' : 'Name'}</label>
              <input
                className={fieldCls}
                value={isAr ? it.nameAr || it.nameEn : it.nameEn}
                onChange={(e) => setBi(idx, 'nameEn', 'nameAr', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>{isAr ? 'رابط الصورة' : 'Image URL'}</label>
              <input
                className={fieldCls}
                value={it.imageUrl}
                onChange={(e) => patchItem(idx, { imageUrl: e.target.value })}
                dir="ltr"
              />
            </div>
            <SouqShortLinkField
              storeId={storeId}
              isAr={isAr}
              value={it.linkUrl}
              onChange={(url) => patchItem(idx, { linkUrl: url })}
              label={isAr ? 'الرابط' : 'Link'}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            patch({
              items: [
                ...(value.items || []),
                {
                  id: `cat-${Date.now()}`,
                  nameEn: 'New Category',
                  nameAr: 'تصنيف جديد',
                  descriptionEn: '',
                  descriptionAr: '',
                  imageUrl: SOUQ_PLACEHOLDER_CAT_DRESSES,
                  linkUrl: '/shop',
                  icon: 'hanger',
                  itemCountLabel: '',
                  active: true,
                },
              ],
            })
          }
          className="w-full py-2 rounded-xl border border-dashed border-slate-300 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {isAr ? 'إضافة تصنيف' : 'Add category'}
        </button>
      </Accordion>

      <Accordion id="colors" titleEn="Colors" titleAr="الألوان">
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.useGlobalColors !== false}
            onChange={(e) => patch({ useGlobalColors: e.target.checked })}
          />
          {isAr ? 'استخدام الألوان الشاملة' : 'Use global colors'}
        </label>
      </Accordion>

      <Accordion id="layout" titleEn="Width · Carousel · Nav" titleAr="العرض · التمرير · التنقل">
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: 'boxed' as const, en: 'Boxed', ar: 'محدود' },
              { id: 'full' as const, en: 'Full width', ar: 'عرض كامل' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => patch({ contentWidth: opt.id })}
              className={`py-2 rounded-xl border text-[11px] font-extrabold cursor-pointer ${
                (value.contentWidth || 'boxed') === opt.id
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200'
              }`}
            >
              {isAr ? opt.ar : opt.en}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.autoCarousel !== false}
            onChange={(e) => patch({ autoCarousel: e.target.checked })}
          />
          {isAr ? 'تمرير تلقائي بلا نهاية (كل الشاشات)' : 'Lifetime infinite auto-slide (all screens)'}
        </label>
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.showNavArrows !== false}
            onChange={(e) => patch({ showNavArrows: e.target.checked })}
          />
          {isAr ? 'أسهم تنقل حديثة (لابتوب)' : 'Modern nav arrows (laptop)'}
        </label>
        <label className="flex flex-col gap-1 text-[11px] font-bold">
          <span>{isAr ? 'سرعة التمرير التلقائي (مللي ثانية)' : 'Autoplay speed (ms)'}</span>
          <input
            type="number"
            min={2600}
            max={12000}
            step={200}
            value={value.autoplayMs || 4200}
            onChange={(e) =>
              patch({ autoplayMs: Math.min(12000, Math.max(2600, Number(e.target.value) || 4200)) })
            }
            className="w-full rounded-xl border px-3 py-2 text-[12px] font-semibold"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          />
        </label>
        <p className="text-[10px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'سطح المكتب: ٤ لوحات متساوية + تمرير لانهائي سلس. الجوال: لوحة واحدة + سحب بالإصبع. التوقيف عند التمرير بالماوس.'
            : 'Desktop: 4 equal panels + smooth infinite loop. Mobile: 1 panel + swipe. Pauses on hover.'}
        </p>
      </Accordion>

      <Accordion id="more" titleEn="More" titleAr="المزيد">
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.desktopVersion !== false}
            onChange={(e) => patch({ desktopVersion: e.target.checked })}
          />
          {isAr ? 'سطح المكتب' : 'Desktop'}
        </label>
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.mobileVersion !== false}
            onChange={(e) => patch({ mobileVersion: e.target.checked })}
          />
          {isAr ? 'الجوال' : 'Mobile'}
        </label>
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.showIcons !== false}
            onChange={(e) => patch({ showIcons: e.target.checked })}
          />
          {isAr ? 'إظهار الأيقونات' : 'Show icons'}
        </label>
      </Accordion>

      {onSave ? (
        <button
          type="button"
          disabled={!!saving}
          onClick={() => void onSave()}
          className="w-full py-3 rounded-xl text-xs font-black text-white cursor-pointer disabled:opacity-60"
          style={{ background: 'var(--portal-cta, #0f766e)' }}
        >
          {saving
            ? isAr
              ? 'جارٍ الحفظ…'
              : 'Saving…'
            : savedOk
              ? isAr
                ? 'تم الحفظ'
                : 'Saved'
              : isAr
                ? 'حفظ ونشر'
                : 'Save & Publish'}
        </button>
      ) : null}
    </div>
  );
};

export default SouqFeaturedCategoriesSettingsForm;
