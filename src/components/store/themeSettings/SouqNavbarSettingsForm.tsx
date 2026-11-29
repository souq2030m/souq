import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  Layout,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { autoBilingualLabels } from '../../../i18n/autoBilingual';
import {
  DEFAULT_SOUQ_NAVBAR_SETTINGS,
  type SouqNavbarCartIconStyle,
  type SouqNavbarDesignOption,
  type SouqNavbarNavLink,
  type SouqNavbarSettings,
} from '../../../themes/souqCommon/navbarConfig';
import { SouqNavbar } from '../../../themes/souqCommon/components/SouqNavbar';
import { SouqNavbarMenuEditor } from './SouqNavbarMenuEditor';
type FormVariant = 'page' | 'panel';
type PanelSection = 'design' | 'logo' | 'nav' | 'icons' | 'colors' | 'menu';

interface SouqNavbarSettingsFormProps {
  storeId: string;
  storeName?: string;
  logoUrl?: string;
  value: SouqNavbarSettings;
  onChange: (next: SouqNavbarSettings) => void;
  onSave: () => Promise<void> | void;
  saving?: boolean;
  savedOk?: boolean;
  variant?: FormVariant;
  focusSection?: PanelSection;
  globalHeaderBg?: string;
  globalHeaderText?: string;
  globalIcon?: string;
  globalPrimary?: string;
  categories?: Array<{ id: string; nameEn: string; nameAr: string; url: string; imageUrl?: string }>;
}

const fieldCls =
  'w-full min-w-0 px-3 py-2.5 rounded-xl border text-xs outline-none box-border';
const labelCls = 'text-[11px] font-bold block mb-1.5 min-w-0';

const DESIGN_OPTIONS: Array<{
  value: SouqNavbarDesignOption;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
}> = [
  {
    value: 'option-1-classic-inline',
    titleEn: 'Modern Hover + Icons',
    titleAr: 'حديث مع أيقونات وتأثير التحويم',
    descEn: 'Logo · icon menu · modern hover underline · search icon opens bar',
    descAr: 'شعار · قائمة بأيقونات · تحويم حديث · أيقونة بحث تفتح الشريط',
  },
  {
    value: 'option-2-centered-logo-sidebar',
    titleEn: 'Premium Centered',
    titleAr: 'فاخر — شعار وسط',
    descEn: 'Centered premium logo · desktop sidebar menu · search icon only',
    descAr: 'شعار فاخر في الوسط · قائمة جانبية · أيقونة بحث فقط',
  },
];

const CART_ICONS: Array<{ value: SouqNavbarCartIconStyle; labelEn: string; labelAr: string }> = [
  { value: 'bag', labelEn: 'Shopping bag', labelAr: 'حقيبة تسوق' },
  { value: 'cart', labelEn: 'Cart', labelAr: 'عربة' },
  { value: 'basket', labelEn: 'Basket', labelAr: 'سلة' },
];

export const SouqNavbarSettingsForm: React.FC<SouqNavbarSettingsFormProps> = ({
  storeId,
  storeName = '',
  logoUrl = '',
  value,
  onChange,
  onSave,
  saving = false,
  savedOk = false,
  variant = 'page',
  focusSection,
  globalHeaderBg,
  globalHeaderText,
  globalIcon,
  globalPrimary,
  categories = [],
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const isPanel = variant === 'panel';
  const [open, setOpen] = useState<PanelSection>(focusSection || 'design');

  const previewProps = {
    storeId,
    storeName,
    logoUrl,
    categories,
    forceVisible: true as const,
    litePreview: true as const,
    globalHeaderBg,
    globalHeaderText,
    globalIcon,
    globalPrimary,
  };

  useEffect(() => {
    if (focusSection) setOpen(focusSection);
  }, [focusSection]);

  const patch = (partial: Partial<SouqNavbarSettings>) => onChange({ ...value, ...partial });

  const Accordion: React.FC<{
    id: PanelSection;
    titleEn: string;
    titleAr: string;
    children: React.ReactNode;
  }> = ({ id, titleEn, titleAr, children }) => {
    const active = open === id;
    return (
      <div className="rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
        <button
          type="button"
          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-black"
          style={{ background: 'var(--surface)' }}
          onClick={() => setOpen(active ? 'design' : id)}
        >
          <span>{isAr ? titleAr : titleEn}</span>
          <ChevronDown className={`w-4 h-4 transition-transform ${active ? 'rotate-180' : ''}`} />
        </button>
        {active ? <div className="p-3 space-y-3 border-t" style={{ borderColor: 'var(--border)' }}>{children}</div> : null}
      </div>
    );
  };

  const Toggle: React.FC<{
    checked: boolean;
    onToggle: () => void;
    labelEn: string;
    labelAr: string;
  }> = ({ checked, onToggle, labelEn, labelAr }) => (
    <label className="flex items-center justify-between gap-3 text-xs font-bold">
      <span>{isAr ? labelAr : labelEn}</span>
      <button
        type="button"
        onClick={onToggle}
        className={`w-11 h-6 rounded-full p-0.5 ${checked ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'}`}
        aria-pressed={checked}
      >
        <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5 rtl:-translate-x-5' : ''}`} />
      </button>
    </label>
  );

  const designBody = (
    <>
      <Toggle
        checked={value.enabled}
        onToggle={() => patch({ enabled: !value.enabled })}
        labelEn="Show navbar"
        labelAr="إظهار شريط التنقل"
      />
      <div className="grid grid-cols-1 gap-3">
        {DESIGN_OPTIONS.map((opt) => {
          const active = value.designOption === opt.value;
          const previewSettings: SouqNavbarSettings = {
            ...value,
            designOption: opt.value,
            centerLogo: opt.value === 'option-2-centered-logo-sidebar',
            sidebarMenuDesktop: opt.value === 'option-2-centered-logo-sidebar',
            defaultMenu: opt.value === 'option-1-classic-inline',
            stickyNav: false,
          };
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                patch({
                  designOption: opt.value,
                  centerLogo: opt.value === 'option-2-centered-logo-sidebar',
                  sidebarMenuDesktop: opt.value === 'option-2-centered-logo-sidebar',
                  defaultMenu: opt.value === 'option-1-classic-inline',
                  showSearch: true,
                  showSearchBar: false,
                })
              }
              className={`text-start rounded-2xl border overflow-hidden transition-all ${
                active ? 'ring-2 ring-teal-500 border-teal-500' : ''
              }`}
              style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
            >
              <div className="px-3 pt-3 pb-2 space-y-0.5">
                <span className="text-xs font-black block">{isAr ? opt.titleAr : opt.titleEn}</span>
                <span className="text-[10px] block opacity-70">{isAr ? opt.descAr : opt.descEn}</span>
              </div>
              <div className="pointer-events-none border-t scale-[0.98] origin-top" style={{ borderColor: 'var(--border)' }}>
                <SouqNavbar
                  {...previewProps}
                  settings={previewSettings}
                  locale={isAr ? 'ar' : 'en'}
                />
              </div>
            </button>
          );
        })}
      </div>
      <Toggle
        checked={value.stickyNav}
        onToggle={() => patch({ stickyNav: !value.stickyNav })}
        labelEn="Sticky while scrolling"
        labelAr="تثبيت أثناء التمرير"
      />
      <Toggle
        checked={value.transparentMenu}
        onToggle={() => patch({ transparentMenu: !value.transparentMenu })}
        labelEn="Transparent menu"
        labelAr="قائمة شفافة"
      />
    </>
  );

  const logoBody = (
    <>
      <Toggle
        checked={value.showLogo}
        onToggle={() => patch({ showLogo: !value.showLogo })}
        labelEn="Show store logo"
        labelAr="إظهار شعار المتجر"
      />
      <Toggle
        checked={value.centerLogo}
        onToggle={() => patch({ centerLogo: !value.centerLogo })}
        labelEn="Center logo"
        labelAr="توسيط الشعار"
      />
      <label className="block">
        <span className={labelCls}>{isAr ? 'ارتفاع الشعار (بكسل)' : 'Logo height (px)'}</span>
        <input
          type="number"
          min={24}
          max={120}
          className={fieldCls}
          style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
          value={value.logoHeight}
          onChange={(e) => patch({ logoHeight: Number(e.target.value) || 48 })}
        />
      </label>
      <label className="block">
        <span className={labelCls}>{isAr ? 'عرض الشعار (٠ = تلقائي)' : 'Logo width (0 = auto)'}</span>
        <input
          type="number"
          min={0}
          max={300}
          className={fieldCls}
          style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
          value={value.logoWidth}
          onChange={(e) => patch({ logoWidth: Number(e.target.value) || 0 })}
        />
      </label>
      <label className="block">
        <span className={labelCls}>{isAr ? 'شعار أبيض (خلفية داكنة)' : 'White logo (dark backgrounds)'}</span>
        <input
          type="url"
          className={fieldCls}
          style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
          value={value.whiteLogoUrl}
          placeholder="/images/…"
          onChange={(e) => patch({ whiteLogoUrl: e.target.value })}
        />
      </label>
    </>
  );

  const navBody = (
    <>
      <Toggle
        checked={value.defaultMenu}
        onToggle={() => patch({ defaultMenu: !value.defaultMenu })}
        labelEn="Default horizontal menu"
        labelAr="القائمة الأفقية الافتراضية"
      />
      <Toggle
        checked={value.sidebarMenuDesktop}
        onToggle={() => patch({ sidebarMenuDesktop: !value.sidebarMenuDesktop })}
        labelEn="Desktop side menu"
        labelAr="قائمة جانبية لسطح المكتب"
      />
      <Toggle
        checked={value.moreCategoriesEnabled}
        onToggle={() => patch({ moreCategoriesEnabled: !value.moreCategoriesEnabled })}
        labelEn='Group extras under "More"'
        labelAr='تجميع الباقي تحت "المزيد"'
      />
      <label className="block">
        <span className={labelCls}>{isAr ? 'عدد الروابط قبل المزيد (٣–٢٠)' : 'Links before More (3–20)'}</span>
        <input
          type="number"
          min={3}
          max={20}
          className={fieldCls}
          style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
          value={value.categoriesBeforeMore}
          onChange={(e) => patch({ categoriesBeforeMore: Number(e.target.value) || 8 })}
        />
      </label>
      <label className="block">
        <span className={labelCls}>
          {isAr ? 'تسمية "المزيد" — ترجمة تلقائية' : '“More” label — auto-translates'}
        </span>
        <input
          className={fieldCls}
          style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
          dir={isAr ? 'rtl' : 'ltr'}
          maxLength={40}
          value={isAr ? value.moreLabelAr || value.moreLabelEn : value.moreLabelEn || value.moreLabelAr}
          placeholder={isAr ? 'اكتب النص — الترجمة تلقائية' : 'Type text — auto-translates'}
          onChange={(e) => {
            const labels = autoBilingualLabels(e.target.value);
            patch({ moreLabelEn: labels.labelEn, moreLabelAr: labels.labelAr });
          }}
        />
      </label>

      <div className="pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
        <SouqNavbarMenuEditor storeId={storeId} value={value} onChange={onChange} />
      </div>

      <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black">{isAr ? 'روابط مفيدة (القائمة الجانبية)' : 'Useful links (sidebar)'}</span>
          <button
            type="button"
            className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1"
            onClick={() => {
              const labels = autoBilingualLabels(isAr ? 'رابط مفيد' : 'Useful link');
              const next: SouqNavbarNavLink = {
                id: `useful-${Date.now()}`,
                labelEn: labels.labelEn,
                labelAr: labels.labelAr,
                url: '/',
                active: true,
              };
              patch({ usefulLinks: [...(value.usefulLinks || []), next] });
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            {isAr ? 'إضافة' : 'Add'}
          </button>
        </div>
        {(value.usefulLinks || []).length === 0 ? (
          <p className="text-[11px] opacity-60">{isAr ? 'لا توجد سجلات' : 'No records found'}</p>
        ) : (
          (value.usefulLinks || []).map((lnk, idx) => (
            <div key={lnk.id} className="rounded-xl border p-2.5 space-y-2" style={{ borderColor: 'var(--border)' }}>
              <div className="flex justify-between">
                <span className="text-[10px] font-bold opacity-60">#{idx + 1}</span>
                <button
                  type="button"
                  className="p-1 rounded-lg border text-rose-600"
                  style={{ borderColor: 'var(--border)' }}
                  onClick={() =>
                    patch({ usefulLinks: (value.usefulLinks || []).filter((x) => x.id !== lnk.id) })
                  }
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                className={fieldCls}
                style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
                dir={isAr ? 'rtl' : 'ltr'}
                value={isAr ? lnk.labelAr || lnk.labelEn : lnk.labelEn || lnk.labelAr}
                placeholder={isAr ? 'اكتب النص — الترجمة تلقائية' : 'Type text — auto-translates'}
                onChange={(e) => {
                  const labels = autoBilingualLabels(e.target.value);
                  const next = [...(value.usefulLinks || [])];
                  next[idx] = { ...lnk, labelEn: labels.labelEn, labelAr: labels.labelAr };
                  patch({ usefulLinks: next });
                }}
              />
              <input
                className={fieldCls}
                style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
                value={lnk.url}
                onChange={(e) => {
                  const next = [...(value.usefulLinks || [])];
                  next[idx] = { ...lnk, url: e.target.value };
                  patch({ usefulLinks: next });
                }}
              />
            </div>
          ))
        )}
      </div>
    </>
  );

  const iconsBody = (
    <>
      <Toggle checked={value.showSearch} onToggle={() => patch({ showSearch: !value.showSearch })} labelEn="Search icon (desktop — click opens bar)" labelAr="أيقونة البحث (سطح المكتب — النقر يفتح الشريط)" />
      <Toggle checked={value.showSearchBar} onToggle={() => patch({ showSearchBar: !value.showSearchBar })} labelEn="Keep search bar always open (desktop only)" labelAr="إبقاء شريط البحث مفتوحاً دائماً (سطح المكتب فقط)" />
      <Toggle checked={value.showAccount} onToggle={() => patch({ showAccount: !value.showAccount })} labelEn="Account icon" labelAr="أيقونة الحساب" />
      <Toggle checked={value.showCart} onToggle={() => patch({ showCart: !value.showCart })} labelEn="Cart icon" labelAr="أيقونة سلة التسوق" />
      <Toggle checked={value.showWishlist} onToggle={() => patch({ showWishlist: !value.showWishlist })} labelEn="Wishlist icon" labelAr="أيقونة المفضلة" />
      <Toggle checked={value.mobileMenuEnabled} onToggle={() => patch({ mobileMenuEnabled: !value.mobileMenuEnabled })} labelEn="Mobile menu" labelAr="قائمة الجوال" />
      <Toggle checked={value.showImportantLinksInSidebar} onToggle={() => patch({ showImportantLinksInSidebar: !value.showImportantLinksInSidebar })} labelEn="Useful Links in sidebar" labelAr="روابط مفيدة في القائمة الجانبية" />
      <Toggle checked={value.showSocialInSidebar} onToggle={() => patch({ showSocialInSidebar: !value.showSocialInSidebar })} labelEn="Social in sidebar" labelAr="وسائل التواصل في القائمة الجانبية" />
      <label className="block">
        <span className={labelCls}>{isAr ? 'شكل أيقونة السلة' : 'Cart icon style'}</span>
        <select
          className={fieldCls}
          style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
          value={value.cartIconStyle}
          onChange={(e) => patch({ cartIconStyle: e.target.value as SouqNavbarCartIconStyle })}
        >
          {CART_ICONS.map((c) => (
            <option key={c.value} value={c.value}>
              {isAr ? c.labelAr : c.labelEn}
            </option>
          ))}
        </select>
      </label>
    </>
  );

  const colorsBody = (
    <>
      <Toggle
        checked={value.useGlobalColors}
        onToggle={() => patch({ useGlobalColors: !value.useGlobalColors })}
        labelEn="Use global header colors"
        labelAr="استخدام ألوان الرأس الشاملة"
      />
      {!value.useGlobalColors ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className={labelCls}>{isAr ? 'خلفية الرأس' : 'Header background'}</span>
            <input
              type="color"
              className="w-full h-10 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
              value={value.backgroundColor || '#ffffff'}
              onChange={(e) => patch({ backgroundColor: e.target.value })}
            />
          </label>
          <label className="block">
            <span className={labelCls}>{isAr ? 'لون النص' : 'Text color'}</span>
            <input
              type="color"
              className="w-full h-10 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
              value={value.textColor || '#272a32'}
              onChange={(e) => patch({ textColor: e.target.value })}
            />
          </label>
        </div>
      ) : (
        <p className="text-[11px] opacity-70">
          {isAr
            ? 'الألوان تتبع لوحة الألوان الشاملة (الرأس / الأيقونات / الأزرار).'
            : 'Colors follow Global Colors & Fonts (header / icons / buttons).'}
        </p>
      )}
    </>
  );

  return (
    <div className={`space-y-4 ${isPanel ? 'min-h-0' : ''}`}>
      {!isPanel ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layout className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-black">
              {isAr ? 'المرحلة ٢: شريط التنقل' : 'Phase 2: Navbar'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="px-3 py-2 rounded-xl text-xs font-bold border"
              style={{ borderColor: 'var(--border)' }}
              onClick={() => onChange({ ...DEFAULT_SOUQ_NAVBAR_SETTINGS })}
            >
              {isAr ? 'افتراضي' : 'Reset'}
            </button>
            <button
              type="button"
              onClick={() => void onSave()}
              disabled={saving}
              className="unity-btn-primary px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {savedOk ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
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
          </div>
        </div>
      ) : null}

      {!isPanel ? (
        <p className="text-[11px] font-bold opacity-70">
          {isAr
            ? 'اختر أحد التصميمين أدناه — المعاينة حية ومتصلة بالقائمة والتصنيفات'
            : 'Pick a design below — live preview wired to menu + categories'}
        </p>
      ) : null}

      {isPanel ? (
        <div className="space-y-2">
          <Accordion id="design" titleEn="Design" titleAr="التصميم">{designBody}</Accordion>
          <Accordion id="logo" titleEn="Logo" titleAr="الشعار">{logoBody}</Accordion>
          <Accordion id="nav" titleEn="Navigation" titleAr="القائمة">{navBody}</Accordion>
          <Accordion id="icons" titleEn="Icons" titleAr="الأيقونات">{iconsBody}</Accordion>
          <Accordion id="colors" titleEn="Colors" titleAr="الألوان">{colorsBody}</Accordion>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-4 rounded-2xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <h3 className="text-xs font-black">{isAr ? 'التصميم والشعار' : 'Design & logo'}</h3>
            {designBody}
            <hr style={{ borderColor: 'var(--border)' }} />
            {logoBody}
          </div>
          <div className="space-y-4 rounded-2xl border p-4" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <h3 className="text-xs font-black">{isAr ? 'القائمة والأيقونات' : 'Nav & icons'}</h3>
            {navBody}
            <hr style={{ borderColor: 'var(--border)' }} />
            {iconsBody}
            <hr style={{ borderColor: 'var(--border)' }} />
            {colorsBody}
          </div>
        </div>
      )}
    </div>
  );
};
