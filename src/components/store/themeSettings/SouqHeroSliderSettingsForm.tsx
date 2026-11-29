import React, { useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { autoBilingualPair } from '../../../i18n/autoBilingual';
import {
  type SouqHeroDesignOption,
  type SouqHeroSlide,
  type SouqHeroSliderSettings,
  DEFAULT_SOUQ_HERO_VISIBLE_DESIGNS,
  listVisibleSouqHeroDesigns,
  SOUQ_HERO_DESIGN_LABELS,
} from '../../../themes/souqCommon/heroSliderConfig';
import { SouqHeroSlider } from '../../../themes/souqCommon/components/SouqHeroSlider';
import { SOUQ_PLACEHOLDER_HERO } from '../../../themes/souqCommon/souqMediaPlaceholders';
import { SouqShortLinkField } from './SouqShortLinkField';

type PanelSection = 'design' | 'slides' | 'motion' | 'button' | 'more';

interface Props {
  storeId: string;
  value: SouqHeroSliderSettings;
  onChange: (next: SouqHeroSliderSettings) => void;
  onSave?: () => Promise<void> | void;
  saving?: boolean;
  savedOk?: boolean;
  focusSection?: PanelSection;
  globalPrimary?: string;
  globalButtonBg?: string;
  globalButtonText?: string;
}

const fieldCls =
  'w-full min-w-0 px-3 py-2.5 rounded-xl border text-xs outline-none box-border';
const labelCls = 'text-[11px] font-bold block mb-1.5 min-w-0';

const DESIGNS: SouqHeroDesignOption[] = [
  'option-1-classic-full',
  'option-2-split-content',
];

export const SouqHeroSliderSettingsForm: React.FC<Props> = ({
  storeId,
  value,
  onChange,
  onSave,
  saving,
  savedOk,
  focusSection,
  globalPrimary = '#0f766e',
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

  const patch = (partial: Partial<SouqHeroSliderSettings>) => onChange({ ...value, ...partial });

  const patchSlide = (idx: number, partial: Partial<SouqHeroSlide>) => {
    const slides = (value.slides || []).map((s, i) => (i === idx ? { ...s, ...partial } : s));
    patch({ slides });
  };

  const setBi = (idx: number, enKey: keyof SouqHeroSlide, arKey: keyof SouqHeroSlide, raw: string) => {
    const pair = autoBilingualPair(raw);
    patchSlide(idx, { [enKey]: pair.en, [arKey]: pair.ar } as Partial<SouqHeroSlide>);
  };

  const addSlide = () => {
    const n = (value.slides || []).length + 1;
    patch({
      slides: [
        ...(value.slides || []),
        {
          id: `hero-slide-${Date.now()}`,
          mediaType: 'image',
          imageDesktop: SOUQ_PLACEHOLDER_HERO,
          imageMobile: SOUQ_PLACEHOLDER_HERO,
          videoUrl: '',
          titleEn: `Slide ${n}`,
          titleAr: `الشريحة ${n}`,
          subtitleEn: '',
          subtitleAr: '',
          buttonTextEn: 'Shop Now',
          buttonTextAr: 'تسوق الآن',
          buttonLink: '/shop',
          active: true,
        },
      ],
    });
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
    <div className="space-y-3" data-souq-hero-form="1">
      <div className="flex items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.enabled !== false}
            onChange={(e) => patch({ enabled: e.target.checked })}
          />
          {isAr ? 'تفعيل السلايدر' : 'Enable slider'}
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
        <div className="rounded-2xl overflow-hidden border border-slate-200">
          <SouqHeroSlider
            storeId={storeId}
            settings={{ ...value, enabled: true }}
            locale={isAr ? 'ar' : 'en'}
            globalPrimary={globalPrimary}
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
            ? 'كلا التصميمين يظهران معاً للمقارنة. لاحقاً عطّل التصميم الأضعف واحتفظ بالأفضل.'
            : 'Both designs show together for compare. Later turn off the weaker one and keep the winner.'}
        </p>
        <div className="grid gap-2">
          {DESIGNS.map((d) => {
            const meta = SOUQ_HERO_DESIGN_LABELS[d];
            const vis = value.visibleDesigns || DEFAULT_SOUQ_HERO_VISIBLE_DESIGNS;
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
                        ...(value.visibleDesigns || DEFAULT_SOUQ_HERO_VISIBLE_DESIGNS),
                        [d]: e.target.checked,
                      };
                      const nextSettings = {
                        ...value,
                        visibleDesigns: nextVis,
                      };
                      const stillOn = listVisibleSouqHeroDesigns(nextSettings);
                      patch({
                        visibleDesigns: nextVis,
                        designOption:
                          stillOn[0] ||
                          (e.target.checked ? d : value.designOption),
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
                {shown ? (
                  <div className="rounded-lg overflow-hidden border border-slate-200">
                    <SouqHeroSlider
                      storeId={storeId}
                      settings={{
                        ...value,
                        enabled: true,
                        designOption: d,
                        visibleDesigns: {
                          'option-1-classic-full': d === 'option-1-classic-full',
                          'option-2-split-content': d === 'option-2-split-content',
                        },
                      }}
                      locale={isAr ? 'ar' : 'en'}
                      globalPrimary={globalPrimary}
                      globalButtonBg={globalButtonBg}
                      globalButtonText={globalButtonText}
                      forceVisible
                      litePreview
                      singleDesignOnly
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={!!value.mergeWithHeader}
            onChange={(e) => patch({ mergeWithHeader: e.target.checked })}
          />
          {isAr ? 'دمج مع شريط التنقل' : 'Merge with header'}
        </label>
      </Accordion>

      <Accordion id="slides" titleEn="Slides" titleAr="الشرائح">
        {(value.slides || []).map((s, idx) => (
          <div key={s.id} className="rounded-xl border border-slate-200 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={s.active !== false}
                  onChange={(e) => patchSlide(idx, { active: e.target.checked })}
                />
                {isAr ? `شريحة ${idx + 1}` : `Slide ${idx + 1}`}
              </label>
              <button
                type="button"
                className="p-1 text-rose-600 cursor-pointer"
                onClick={() =>
                  patch({ slides: (value.slides || []).filter((_, i) => i !== idx) })
                }
                aria-label={isAr ? 'حذف' : 'Remove'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div>
              <label className={labelCls}>{isAr ? 'العنوان' : 'Title'}</label>
              <input
                className={fieldCls}
                value={isAr ? s.titleAr || s.titleEn : s.titleEn || s.titleAr}
                onChange={(e) => setBi(idx, 'titleEn', 'titleAr', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>{isAr ? 'الوصف' : 'Subtitle'}</label>
              <input
                className={fieldCls}
                value={isAr ? s.subtitleAr || s.subtitleEn : s.subtitleEn || s.subtitleAr}
                onChange={(e) => setBi(idx, 'subtitleEn', 'subtitleAr', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>{isAr ? 'نص الزر' : 'Button text'}</label>
              <input
                className={fieldCls}
                value={isAr ? s.buttonTextAr || s.buttonTextEn : s.buttonTextEn || s.buttonTextAr}
                onChange={(e) => setBi(idx, 'buttonTextEn', 'buttonTextAr', e.target.value)}
              />
            </div>
            <SouqShortLinkField
              storeId={storeId}
              isAr={isAr}
              label={isAr ? 'رابط الزر' : 'Button link'}
              value={s.buttonLink || ''}
              onChange={(url) => patchSlide(idx, { buttonLink: url })}
            />
            <div>
              <label className={labelCls}>{isAr ? 'صورة سطح المكتب' : 'Desktop image URL'}</label>
              <input
                className={fieldCls}
                value={s.imageDesktop || ''}
                onChange={(e) => patchSlide(idx, { imageDesktop: e.target.value })}
                placeholder="/images/souq-placeholder-hero.svg"
              />
            </div>
            <div>
              <label className={labelCls}>{isAr ? 'صورة الجوال' : 'Mobile image URL'}</label>
              <input
                className={fieldCls}
                value={s.imageMobile || ''}
                onChange={(e) => patchSlide(idx, { imageMobile: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>{isAr ? 'رابط فيديو (اختياري)' : 'Video URL (optional)'}</label>
              <input
                className={fieldCls}
                value={s.videoUrl || ''}
                onChange={(e) =>
                  patchSlide(idx, {
                    videoUrl: e.target.value,
                    mediaType: e.target.value.trim() ? 'video' : 'image',
                  })
                }
              />
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={addSlide}
          className="w-full py-2 rounded-xl border border-dashed border-emerald-400 text-emerald-800 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {isAr ? 'إضافة شريحة' : 'Add slide'}
        </button>
      </Accordion>

      <Accordion id="motion" titleEn="Motion & Size" titleAr="الحركة والحجم">
        <div className="grid grid-cols-2 gap-2 mb-2">
          {(
            [
              { id: 'full' as const, en: 'Full width', ar: 'عرض كامل' },
              { id: 'boxed' as const, en: 'Boxed', ar: 'محدود' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => patch({ contentWidth: opt.id })}
              className={`py-2 rounded-xl border text-[11px] font-extrabold cursor-pointer ${
                (value.contentWidth || 'full') === opt.id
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
            checked={!!value.autoplay}
            onChange={(e) => patch({ autoplay: e.target.checked })}
          />
          {isAr ? 'تشغيل تلقائي' : 'Autoplay'}
        </label>
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={!!value.showArrows}
            onChange={(e) => patch({ showArrows: e.target.checked })}
          />
          {isAr ? 'أسهم التنقل' : 'Arrows'}
        </label>
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={!!value.showDots}
            onChange={(e) => patch({ showDots: e.target.checked })}
          />
          {isAr ? 'نقاط الصفحات' : 'Dots'}
        </label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>{isAr ? 'ارتفاع سطح المكتب' : 'Desktop height'}</label>
            <input
              type="number"
              className={fieldCls}
              value={value.heightDesktopPx}
              onChange={(e) => patch({ heightDesktopPx: Number(e.target.value) || 420 })}
            />
          </div>
          <div>
            <label className={labelCls}>{isAr ? 'ارتفاع الجوال' : 'Mobile height'}</label>
            <input
              type="number"
              className={fieldCls}
              value={value.heightMobilePx}
              onChange={(e) => patch({ heightMobilePx: Number(e.target.value) || 320 })}
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>
            {isAr ? 'تراكب داكن' : 'Overlay'} ({Math.round((value.overlayOpacity || 0) * 100)}%)
          </label>
          <input
            type="range"
            min={0}
            max={0.85}
            step={0.05}
            value={value.overlayOpacity}
            onChange={(e) => patch({ overlayOpacity: Number(e.target.value) })}
            className="w-full"
          />
        </div>
      </Accordion>

      <Accordion id="button" titleEn="Button colors" titleAr="ألوان الزر">
        <label className="inline-flex items-center gap-2 text-[11px] font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={value.useGlobalButtonColors !== false}
            onChange={(e) => patch({ useGlobalButtonColors: e.target.checked })}
          />
          {isAr ? 'اتباع الألوان الشاملة' : 'Follow global button colors'}
        </label>
        {!value.useGlobalButtonColors ? (
          <div className="flex flex-wrap gap-2">
            <label className="text-[10px] font-bold inline-flex items-center gap-1">
              {isAr ? 'خلفية' : 'BG'}
              <input
                type="color"
                value={value.buttonBgColor || '#0f766e'}
                onChange={(e) => patch({ buttonBgColor: e.target.value })}
              />
            </label>
            <label className="text-[10px] font-bold inline-flex items-center gap-1">
              {isAr ? 'نص' : 'Text'}
              <input
                type="color"
                value={value.buttonTextColor || '#ffffff'}
                onChange={(e) => patch({ buttonTextColor: e.target.value })}
              />
            </label>
          </div>
        ) : null}
        <div className="flex gap-1">
          <button
            type="button"
            className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
              value.buttonStyle !== 'outline' ? 'bg-emerald-600 text-white' : 'border'
            }`}
            onClick={() => patch({ buttonStyle: 'filled' })}
          >
            {isAr ? 'ممتلئ' : 'Filled'}
          </button>
          <button
            type="button"
            className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
              value.buttonStyle === 'outline' ? 'bg-emerald-600 text-white' : 'border'
            }`}
            onClick={() => patch({ buttonStyle: 'outline' })}
          >
            {isAr ? 'إطار' : 'Outline'}
          </button>
        </div>
      </Accordion>

      {onSave ? (
        <button
          type="button"
          onClick={() => void onSave()}
          disabled={saving}
          className="w-full py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer"
          style={{ background: 'var(--portal-cta, #0f766e)' }}
        >
          {saving
            ? isAr
              ? 'جار الحفظ…'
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
