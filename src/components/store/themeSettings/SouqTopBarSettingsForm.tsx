import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Eye,
  Layout,
  Megaphone,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import {
  DEFAULT_SOUQ_TOP_BAR_SETTINGS,
  restoreDismissedTopBarForStore,
  type SouqTopBarAnimationType,
  type SouqTopBarBgType,
  type SouqTopBarDesignOption,
  type SouqTopBarIconName,
  type SouqTopBarLinkType,
  type SouqTopBarMessage,
  type SouqTopBarQuickLink,
  type SouqTopBarSettings,
} from '../../../themes/souqCommon/topBarConfig';
import { SouqTopBar } from '../../../themes/souqCommon/components/SouqTopBar';
import { CURRENCIES, type DisplayCurrency } from '../../../i18n/prefs';
import { SouqShortLinkField } from './SouqShortLinkField';
import { toSouqShortPath } from '../../../themes/souqCommon/souqShortLinks';

const CURRENCY_CYCLE = Object.keys(CURRENCIES) as DisplayCurrency[];

type FormVariant = 'page' | 'panel';
type PanelSection = 'design' | 'messages' | 'utility' | 'style' | 'motion' | 'more';

interface SouqTopBarSettingsFormProps {
  storeId: string;
  value: SouqTopBarSettings;
  onChange: (next: SouqTopBarSettings) => void;
  onSave: () => Promise<void> | void;
  saving?: boolean;
  savedOk?: boolean;
  /** page = Themes studio (wide). panel = Page Builder inspector (narrow, no overlap). */
  variant?: FormVariant;
  /** Layers click → open matching accordion (Default template full edit). */
  focusSection?: PanelSection;
}

const ICON_OPTIONS: Array<{ value: SouqTopBarIconName; labelEn: string; labelAr: string }> = [
  { value: 'Truck', labelEn: 'Shipping Truck', labelAr: 'أيقونة الشحن' },
  { value: 'Gift', labelEn: 'Gift Offer', labelAr: 'أيقونة الهدية' },
  { value: 'Percent', labelEn: 'Discount Badge', labelAr: 'أيقونة الخصم' },
  { value: 'ShieldCheck', labelEn: 'Trust Shield', labelAr: 'أيقونة الضمان' },
  { value: 'Tag', labelEn: 'Promo Tag', labelAr: 'أيقونة العرض' },
  { value: 'Sparkles', labelEn: 'Highlight Sparkles', labelAr: 'أيقونة التمييز' },
];

const LINK_TYPE_OPTIONS: Array<{ value: SouqTopBarLinkType; labelEn: string; labelAr: string }> = [
  { value: 'Discount Page', labelEn: 'Discounts Page', labelAr: 'صفحة التخفيضات' },
  { value: 'Category', labelEn: 'Category', labelAr: 'تصنيف منتجات' },
  { value: 'Product', labelEn: 'Product', labelAr: 'منتج محدد' },
  { value: 'Brand', labelEn: 'Brand', labelAr: 'علامة تجارية' },
  { value: 'Landing Page', labelEn: 'Landing Page', labelAr: 'صفحة هبوط' },
  { value: 'Blog', labelEn: 'Blog', labelAr: 'المدونة' },
  { value: 'Article', labelEn: 'Article', labelAr: 'مقال' },
  { value: 'External Link', labelEn: 'External Link', labelAr: 'رابط خارجي' },
];

const ANIMATION_OPTIONS: Array<{
  value: SouqTopBarAnimationType;
  labelEn: string;
  labelAr: string;
}> = [
  { value: 'rotate-fade', labelEn: 'Fade In / Out', labelAr: 'تلاشي ناعم متبدل' },
  { value: 'slide-right', labelEn: 'Slide From Right', labelAr: 'انزلاق من اليمين' },
  { value: 'slide-left', labelEn: 'Slide From Left', labelAr: 'انزلاق من اليسار' },
  { value: 'marquee', labelEn: 'Continuous Marquee', labelAr: 'شريط متحرك مستمر' },
  { value: 'typing', labelEn: 'Typing Effect', labelAr: 'تأثير الكتابة الحية' },
];

const fieldCls =
  'w-full min-w-0 px-3 py-2.5 rounded-xl border text-xs outline-none box-border';
const labelCls = 'text-[11px] font-bold block mb-1.5 min-w-0';

export const SouqTopBarSettingsForm: React.FC<SouqTopBarSettingsFormProps> = ({
  storeId,
  value,
  onChange,
  onSave,
  saving = false,
  savedOk = false,
  variant = 'page',
  focusSection,
}) => {
  const { locale, setLocale, currency, setCurrency } = usePrefs();
  const isAr = locale === 'ar';
  const isPanel = variant === 'panel';
  const [previewDark, setPreviewDark] = useState(false);
  // Default template: keep live preview open (Layers + homepage parity)
  const [previewOpen, setPreviewOpen] = useState(true);
  const [openSection, setOpenSection] = useState<PanelSection>(focusSection || 'design');

  useEffect(() => {
    if (focusSection) setOpenSection(focusSection);
  }, [focusSection]);

  const update = <K extends keyof SouqTopBarSettings>(
    key: K,
    nextVal: SouqTopBarSettings[K],
  ) => {
    onChange({ ...value, [key]: nextVal });
  };

  const updateMessage = (idx: number, patch: Partial<SouqTopBarMessage>) => {
    const next = value.messages.map((m, i) => (i === idx ? { ...m, ...patch } : m));
    update('messages', next);
  };

  const addMessage = () => {
    const newMsg: SouqTopBarMessage = {
      id: `tb-msg-${Date.now()}`,
      icon: 'Percent',
      badgeAr: 'جديد',
      badgeEn: 'New',
      textAr: 'تسوق أحدث المنتجات المختارة مع توصيل سريع لكافة المدن',
      textEn: 'Explore newly arrived essentials with fast nationwide delivery',
      linkType: 'Discount Page',
      linkUrl: '/shop',
      active: true,
    };
    update('messages', [...value.messages, newMsg]);
  };

  const removeMessage = (idx: number) => {
    // Keep at least one Default template message so Top Bar never collapses empty
    if (value.messages.length <= 1) return;
    update(
      'messages',
      value.messages.filter((_, i) => i !== idx),
    );
  };

  const SwitchToggle = ({
    checked,
    onToggle,
    label,
    hint,
  }: {
    checked: boolean;
    onToggle: () => void;
    label: string;
    hint?: string;
  }) => (
    <div
      className="flex items-start justify-between gap-3 w-full min-w-0 rounded-xl border px-3 py-2.5"
      style={{ borderColor: 'var(--border)', background: 'var(--hover-bg)' }}
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        <span className="text-xs font-bold block leading-snug break-words">{label}</span>
        {hint ? (
          <span className="text-[10px] block mt-0.5 leading-snug break-words" style={{ color: 'var(--muted)' }}>
            {hint}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={checked}
        className={`w-11 h-6 flex items-center rounded-full p-0.5 cursor-pointer transition-colors shrink-0 mt-0.5 ${
          checked ? 'bg-emerald-600 justify-end' : 'bg-slate-300 justify-start'
        }`}
      >
        <span className="bg-white w-5 h-5 rounded-full shadow-sm" />
      </button>
    </div>
  );

  const AccordionShell: React.FC<{
    id: PanelSection;
    icon: React.ReactNode;
    title: string;
    children: React.ReactNode;
  }> = ({ id, icon, title, children }) => {
    if (!isPanel) {
      return (
        <div
          className="rounded-2xl border p-4 sm:p-5 space-y-3"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: 'var(--border)' }}>
            {icon}
            <h3 className="text-sm font-black">{title}</h3>
          </div>
          <div className="space-y-3">{children}</div>
        </div>
      );
    }
    const open = openSection === id;
    return (
      <div
        className="rounded-xl border overflow-hidden"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        data-souq-topbar-section={id}
      >
        <button
          type="button"
          onClick={() => setOpenSection(id)}
          className="w-full flex items-center justify-between gap-2 px-3 py-3 text-start cursor-pointer"
          style={{ background: open ? 'var(--hover-bg)' : 'transparent' }}
          aria-expanded={open}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            {icon}
            <span className="text-xs font-black truncate">{title}</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            style={{ color: 'var(--muted)' }}
          />
        </button>
        {open ? (
          <div className="px-3 pb-3 pt-2.5 space-y-2.5 border-t" style={{ borderColor: 'var(--border)' }}>
            {children}
          </div>
        ) : null}
      </div>
    );
  };

  const colorField = (label: string, key: 'bgColor' | 'bgGradientEnd' | 'textColor' | 'iconColor', fallback: string) => (
    <div
      className="flex items-center justify-between gap-3 min-w-0 rounded-xl border px-3 py-2.5"
      style={{ borderColor: 'var(--border)', background: 'var(--hover-bg)' }}
    >
      <span className="text-xs font-bold min-w-0 truncate">{label}</span>
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value[key]) ? value[key] : fallback}
        onChange={(e) => update(key, e.target.value)}
        className="w-9 h-9 rounded-lg cursor-pointer shrink-0 border-0 bg-transparent"
      />
    </div>
  );

  const designBlock = (
    <AccordionShell
      id="design"
      icon={<Layout className="w-4 h-4 text-emerald-600 shrink-0" />}
      title={isAr ? 'اختيار التصميم' : 'Design Choice'}
    >
      <div className={`grid gap-2.5 ${isPanel ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
        {(
          [
            {
              id: 'option-1-conversion-utility' as SouqTopBarDesignOption,
              titleAr: 'شريط خدمات + عروض',
              titleEn: 'Utility + Promo',
              descAr: 'اتصال، لغة، عملة، ورسائل العروض',
              descEn: 'Contact, language, currency + promo messages',
            },
            {
              id: 'option-2-minimal-marquee' as SouqTopBarDesignOption,
              titleAr: 'شريط متحرك بسيط',
              titleEn: 'Minimal Marquee',
              descAr: 'شريط متحرك مستمر خفيف',
              descEn: 'Lean continuous marquee strip',
            },
          ] as const
        ).map((opt) => {
          const selected = value.designOption === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => update('designOption', opt.id)}
              className={`text-start rounded-xl border p-3 space-y-1.5 cursor-pointer transition-all min-w-0 ${
                selected ? 'ring-2 ring-emerald-500/40 border-emerald-500' : ''
              }`}
              style={{
                borderColor: selected ? undefined : 'var(--border)',
                background: selected
                  ? 'color-mix(in srgb, var(--accent) 10%, var(--surface))'
                  : 'var(--hover-bg)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black">{isAr ? opt.titleAr : opt.titleEn}</span>
                <span
                  className={`w-5 h-5 rounded-full border inline-flex items-center justify-center shrink-0 ${
                    selected ? 'bg-emerald-600 border-emerald-600 text-white' : ''
                  }`}
                  style={!selected ? { borderColor: 'var(--border)' } : undefined}
                >
                  {selected ? <Check className="w-3 h-3" /> : null}
                </span>
              </div>
              <p className="text-[10px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                {isAr ? opt.descAr : opt.descEn}
              </p>
            </button>
          );
        })}
      </div>
      <SwitchToggle
        checked={value.enabled}
        onToggle={() => update('enabled', !value.enabled)}
        label={isAr ? 'تفعيل الشريط العلوي في المتجر' : 'Enable Storefront Top Bar'}
      />
    </AccordionShell>
  );

  const messagesBlock = (
    <AccordionShell
      id="messages"
      icon={<Megaphone className="w-4 h-4 text-emerald-600 shrink-0" />}
      title={isAr ? 'رسائل العروض' : 'Promo Messages'}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] min-w-0" style={{ color: 'var(--muted)' }}>
          {isAr ? 'أضف رسالة واحدة على الأقل لإظهار شريط العروض' : 'Add at least one message to show the promo strip'}
        </p>
        <button
          type="button"
          onClick={addMessage}
          className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1 cursor-pointer shrink-0"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isAr ? 'إضافة' : 'Add'}</span>
        </button>
      </div>

      {value.messages.length === 0 ? (
        <div
          className="rounded-xl border border-dashed px-3 py-4 text-center text-[11px]"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          {isAr ? 'لا توجد رسائل بعد — أضف رسالة للمعاينة الحية' : 'No messages yet — add one for live preview'}
        </div>
      ) : null}

      <div className="space-y-3">
        {value.messages.map((msg, idx) => (
          <div
            key={msg.id}
            className="rounded-xl border p-3 space-y-2.5 min-w-0"
            style={{ borderColor: 'var(--border)', background: 'var(--hover-bg)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black">
                {isAr ? `الرسالة #${idx + 1}` : `Message #${idx + 1}`}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 text-[10px] font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={msg.active !== false}
                    onChange={(e) => updateMessage(idx, { active: e.target.checked })}
                    className="accent-emerald-600"
                  />
                  <span>{isAr ? 'نشط' : 'Active'}</span>
                </label>
                <button
                  type="button"
                  onClick={() => removeMessage(idx)}
                  className="p-1.5 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                  title={isAr ? 'حذف' : 'Remove'}
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                </button>
              </div>
            </div>
            <input
              type="text"
              dir="rtl"
              value={msg.textAr}
              onChange={(e) => updateMessage(idx, { textAr: e.target.value })}
              placeholder={isAr ? 'نص عربي' : 'Arabic text'}
              className={fieldCls}
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            />
            <input
              type="text"
              dir="ltr"
              value={msg.textEn}
              onChange={(e) => updateMessage(idx, { textEn: e.target.value })}
              placeholder={isAr ? 'نص إنجليزي' : 'English text'}
              className={fieldCls}
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            />
            <div className={`grid gap-2 ${isPanel ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              <div className="min-w-0">
                <label className={labelCls}>{isAr ? 'الأيقونة' : 'Icon'}</label>
                <select
                  value={msg.icon}
                  onChange={(e) => updateMessage(idx, { icon: e.target.value as SouqTopBarIconName })}
                  className={fieldCls}
                  style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  {ICON_OPTIONS.map((ic) => (
                    <option key={ic.value} value={ic.value}>
                      {isAr ? ic.labelAr : ic.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className={labelCls}>{isAr ? 'نوع الرابط' : 'Link type'}</label>
                <select
                  value={msg.linkType}
                  onChange={(e) => updateMessage(idx, { linkType: e.target.value as SouqTopBarLinkType })}
                  className={fieldCls}
                  style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  {LINK_TYPE_OPTIONS.map((lt) => (
                    <option key={lt.value} value={lt.value}>
                      {isAr ? lt.labelAr : lt.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className={`grid gap-2 ${isPanel ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              <input
                type="text"
                dir="rtl"
                value={msg.badgeAr}
                onChange={(e) => updateMessage(idx, { badgeAr: e.target.value })}
                placeholder={isAr ? 'شارة عربية' : 'Badge AR'}
                className={fieldCls}
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              />
              <input
                type="text"
                dir="ltr"
                value={msg.badgeEn}
                onChange={(e) => updateMessage(idx, { badgeEn: e.target.value })}
                placeholder={isAr ? 'شارة إنجليزية' : 'Badge EN'}
                className={fieldCls}
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              />
            </div>
            <SouqShortLinkField
              storeId={storeId}
              value={msg.linkUrl}
              onChange={(next) => updateMessage(idx, { linkUrl: toSouqShortPath(next) })}
              isAr={isAr}
              label={isAr ? 'رابط قصير (صفحة / مقال / فرعي)' : 'Short link (page / post / inner)'}
              compact
            />
          </div>
        ))}
      </div>
    </AccordionShell>
  );

  // Fix message active toggle — replace the wide SwitchToggle misuse above with a lean row
  // (rewritten below in a cleaner messages map via patch after write)

  const utilityBlock = (
    <AccordionShell
      id="utility"
      icon={<Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />}
      title={isAr ? 'الخدمات والجوال' : 'Utility & Mobile'}
    >
      <div className="space-y-2">
        <SwitchToggle
          checked={value.showUtilityBar}
          onToggle={() => update('showUtilityBar', !value.showUtilityBar)}
          label={isAr ? 'إظهار شريط الخدمات العلوي' : 'Show Utility Top Strip'}
          hint={isAr ? 'التواصل واللغة والعملة' : 'Contact, language & currency'}
        />
        <SwitchToggle
          checked={value.darkTopBar}
          onToggle={() => update('darkTopBar', !value.darkTopBar)}
          label={isAr ? 'تفعيل الشريط الداكن' : 'Enable Dark Utility Bar'}
        />
        <SwitchToggle
          checked={!value.hideImportantLinks}
          onToggle={() => update('hideImportantLinks', !value.hideImportantLinks)}
          label={isAr ? 'إظهار الروابط المهمة' : 'Show Important Quick Links'}
        />
        {!value.hideImportantLinks ? (
          <div className="space-y-2 rounded-xl border p-2.5" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'روابط قصيرة — صفحات · مقالات · داخلية'
                  : 'Short links — pages · posts · inner'}
              </p>
              <button
                type="button"
                onClick={() => {
                  const row: SouqTopBarQuickLink = {
                    id: `tb-link-${Date.now()}`,
                    labelAr: 'رابط جديد',
                    labelEn: 'New link',
                    url: '/shop',
                    active: true,
                  };
                  update('importantLinks', [...(value.importantLinks || []), row]);
                }}
                className="px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer"
                style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
              >
                {isAr ? 'إضافة' : 'Add'}
              </button>
            </div>
            {(value.importantLinks || []).map((lnk, idx) => (
              <div
                key={lnk.id}
                className="rounded-lg border p-2 space-y-2"
                style={{ borderColor: 'var(--border)', background: 'var(--hover-bg)' }}
              >
                <div className={`grid gap-2 ${isPanel ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  <input
                    type="text"
                    dir="rtl"
                    value={lnk.labelAr}
                    onChange={(e) => {
                      const next = [...value.importantLinks];
                      next[idx] = { ...lnk, labelAr: e.target.value };
                      update('importantLinks', next);
                    }}
                    placeholder={isAr ? 'عنوان عربي' : 'Label AR'}
                    className={fieldCls}
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={lnk.labelEn}
                    onChange={(e) => {
                      const next = [...value.importantLinks];
                      next[idx] = { ...lnk, labelEn: e.target.value };
                      update('importantLinks', next);
                    }}
                    placeholder={isAr ? 'عنوان إنجليزي' : 'Label EN'}
                    className={fieldCls}
                    style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                  />
                </div>
                <SouqShortLinkField
                  storeId={storeId}
                  value={lnk.url}
                  onChange={(nextUrl) => {
                    const next = [...value.importantLinks];
                    next[idx] = { ...lnk, url: toSouqShortPath(nextUrl) };
                    update('importantLinks', next);
                  }}
                  isAr={isAr}
                  compact
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[10px] font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lnk.active}
                      onChange={(e) => {
                        const next = [...value.importantLinks];
                        next[idx] = { ...lnk, active: e.target.checked };
                        update('importantLinks', next);
                      }}
                      className="accent-emerald-600"
                    />
                    <span>{isAr ? 'نشط' : 'Active'}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      update(
                        'importantLinks',
                        value.importantLinks.filter((_, i) => i !== idx),
                      );
                    }}
                    className="text-[10px] font-bold text-rose-600 cursor-pointer"
                  >
                    {isAr ? 'حذف' : 'Remove'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
        <SwitchToggle
          checked={!value.hideSocialLinks}
          onToggle={() => update('hideSocialLinks', !value.hideSocialLinks)}
          label={isAr ? 'إظهار أيقونات التواصل' : 'Show Social Media Icons'}
        />
        <SwitchToggle
          checked={value.showLanguageSwitcher}
          onToggle={() => update('showLanguageSwitcher', !value.showLanguageSwitcher)}
          label={isAr ? 'إظهار مبدل اللغة' : 'Show Language Switcher'}
        />
        <SwitchToggle
          checked={value.showDarkModeToggle}
          onToggle={() => update('showDarkModeToggle', !value.showDarkModeToggle)}
          label={isAr ? 'إظهار زر الوضع الداكن' : 'Show Dark / Light Toggle'}
        />
        <SwitchToggle
          checked={value.showCurrencyBadge}
          onToggle={() => update('showCurrencyBadge', !value.showCurrencyBadge)}
          label={isAr ? 'إظهار شارة العملة' : 'Show Currency Badge'}
        />
        <SwitchToggle
          checked={value.desktopVersion}
          onToggle={() => update('desktopVersion', !value.desktopVersion)}
          label={isAr ? 'إظهار على سطح المكتب' : 'Show on Desktop'}
        />
        <SwitchToggle
          checked={value.mobileVersion}
          onToggle={() => update('mobileVersion', !value.mobileVersion)}
          label={isAr ? 'إظهار على الجوال' : 'Show on Mobile'}
        />
      </div>

      <div className="space-y-2 pt-1">
        <div className="min-w-0">
          <label className={labelCls}>{isAr ? 'هاتف الدعم' : 'Support Phone'}</label>
          <input
            type="text"
            dir="ltr"
            value={value.contactPhone}
            onChange={(e) => update('contactPhone', e.target.value)}
            className={fieldCls}
            style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
          />
        </div>
        <div className="min-w-0">
          <label className={labelCls}>{isAr ? 'البريد التواصلي' : 'Support Email'}</label>
          <input
            type="email"
            dir="ltr"
            value={value.contactEmail}
            onChange={(e) => update('contactEmail', e.target.value)}
            className={fieldCls}
            style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
          />
        </div>
        <div className="min-w-0">
          <label className={labelCls}>
            {isAr ? `حجم خط الجوال (${value.mobileFontSizePx}px)` : `Mobile font (${value.mobileFontSizePx}px)`}
          </label>
          <input
            type="range"
            min={10}
            max={15}
            value={value.mobileFontSizePx}
            onChange={(e) => update('mobileFontSizePx', Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </div>
      </div>
    </AccordionShell>
  );

  const styleBlock = (
    <AccordionShell
      id="style"
      icon={<Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />}
      title={isAr ? 'الألوان والمظهر' : 'Colors & Look'}
    >
      <div className={`grid gap-2 ${isPanel ? 'grid-cols-2' : 'grid-cols-4'}`}>
        {(
          [
            { id: 'solid', ar: 'ثابت', en: 'Solid' },
            { id: 'gradient', ar: 'متدرج', en: 'Gradient' },
            { id: 'glass', ar: 'زجاجي', en: 'Glass' },
            { id: 'transparent', ar: 'شفاف', en: 'Clear' },
          ] as Array<{ id: SouqTopBarBgType; ar: string; en: string }>
        ).map((bg) => (
          <button
            key={bg.id}
            type="button"
            onClick={() => update('bgType', bg.id)}
            className={`py-2 px-1 rounded-xl border text-[10px] font-bold cursor-pointer min-w-0 truncate ${
              value.bgType === bg.id ? 'bg-emerald-600 text-white border-emerald-600' : ''
            }`}
            style={value.bgType !== bg.id ? { borderColor: 'var(--border)' } : undefined}
          >
            {isAr ? bg.ar : bg.en}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {colorField(isAr ? 'لون الخلفية' : 'Bar Color', 'bgColor', '#0f766e')}
        {colorField(isAr ? 'نهاية التدرج' : 'Gradient End', 'bgGradientEnd', '#115e59')}
        {colorField(isAr ? 'لون النص' : 'Text Color', 'textColor', '#ffffff')}
        {colorField(isAr ? 'لون الأيقونة' : 'Icon Color', 'iconColor', '#fde68a')}
      </div>
    </AccordionShell>
  );

  const motionBlock = (
    <AccordionShell
      id="motion"
      icon={<Clock className="w-4 h-4 text-emerald-600 shrink-0" />}
      title={isAr ? 'الحركة والتثبيت' : 'Motion & Sticky'}
    >
      <div className="space-y-2 min-w-0">
        <div className="min-w-0">
          <label className={labelCls}>{isAr ? 'نوع الحركة' : 'Animation Style'}</label>
          <select
            value={value.animationType}
            onChange={(e) => update('animationType', e.target.value as SouqTopBarAnimationType)}
            className={fieldCls}
            style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
          >
            {ANIMATION_OPTIONS.map((an) => (
              <option key={an.value} value={an.value}>
                {isAr ? an.labelAr : an.labelEn}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label className={labelCls}>{isAr ? 'سرعة الحركة' : 'Animation Speed'}</label>
          <select
            value={value.animationSpeed}
            onChange={(e) => update('animationSpeed', e.target.value as 'slow' | 'medium' | 'fast')}
            className={fieldCls}
            style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
          >
            <option value="slow">{isAr ? 'بطيئة' : 'Slow'}</option>
            <option value="medium">{isAr ? 'متوسطة' : 'Medium'}</option>
            <option value="fast">{isAr ? 'سريعة' : 'Fast'}</option>
          </select>
        </div>
      </div>
      <div className="space-y-2">
        <SwitchToggle
          checked={value.stickyOnScroll}
          onToggle={() => update('stickyOnScroll', !value.stickyOnScroll)}
          label={isAr ? 'تثبيت عند التمرير' : 'Sticky on Scroll'}
        />
        <SwitchToggle
          checked={value.pauseOnHover}
          onToggle={() => update('pauseOnHover', !value.pauseOnHover)}
          label={isAr ? 'إيقاف الحركة عند المرور' : 'Pause on Hover'}
        />
        <SwitchToggle
          checked={value.addTopSpacing}
          onToggle={() => update('addTopSpacing', !value.addTopSpacing)}
          label={isAr ? 'مسافة علوية إضافية' : 'Add Top Spacing'}
        />
        <SwitchToggle
          checked={value.autoRotate}
          onToggle={() => update('autoRotate', !value.autoRotate)}
          label={isAr ? 'تدوير الرسائل تلقائياً' : 'Auto-rotate Messages'}
        />
        <SwitchToggle
          checked={value.showBadge}
          onToggle={() => update('showBadge', !value.showBadge)}
          label={isAr ? 'إظهار شارة الرسالة' : 'Show Message Badge'}
        />
      </div>
    </AccordionShell>
  );

  const moreBlock = (
    <AccordionShell
      id="more"
      icon={<Calendar className="w-4 h-4 text-emerald-600 shrink-0" />}
      title={isAr ? 'زر · عد تنازلي · جدولة' : 'CTA · Countdown · Schedule'}
    >
      <div className="space-y-2">
        <SwitchToggle
          checked={value.showButton}
          onToggle={() => update('showButton', !value.showButton)}
          label={isAr ? 'إظهار زر الإجراء' : 'Show CTA Button'}
        />
        {value.showButton ? (
          <div className="space-y-2">
            <input
              type="text"
              dir="rtl"
              value={value.buttonTextAr}
              onChange={(e) => update('buttonTextAr', e.target.value)}
              placeholder={isAr ? 'نص الزر عربي' : 'Button AR'}
              className={fieldCls}
              style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
            />
            <input
              type="text"
              dir="ltr"
              value={value.buttonTextEn}
              onChange={(e) => update('buttonTextEn', e.target.value)}
              placeholder={isAr ? 'نص الزر إنجليزي' : 'Button EN'}
              className={fieldCls}
              style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
            />
            <SouqShortLinkField
              storeId={storeId}
              value={value.buttonLink}
              onChange={(next) => update('buttonLink', toSouqShortPath(next))}
              isAr={isAr}
              label={isAr ? 'رابط الزر القصير' : 'CTA short link'}
            />
          </div>
        ) : null}

        <SwitchToggle
          checked={value.enableCountdown}
          onToggle={() => update('enableCountdown', !value.enableCountdown)}
          label={isAr ? 'تفعيل العد التنازلي' : 'Enable Countdown'}
        />
        {value.enableCountdown ? (
          <input
            type="datetime-local"
            dir="ltr"
            value={value.countdownEndDate}
            onChange={(e) => update('countdownEndDate', e.target.value)}
            className={fieldCls}
            style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
          />
        ) : null}

        <SwitchToggle
          checked={value.showCloseButton}
          onToggle={() => update('showCloseButton', !value.showCloseButton)}
          label={isAr ? 'زر إغلاق للزائر' : 'Show Close Button'}
        />
        <SwitchToggle
          checked={value.scheduleEnabled}
          onToggle={() => update('scheduleEnabled', !value.scheduleEnabled)}
          label={isAr ? 'جدولة الظهور' : 'Schedule Visibility'}
        />
        {value.scheduleEnabled ? (
          <div className="space-y-2">
            <input
              type="datetime-local"
              dir="ltr"
              value={value.startDate}
              onChange={(e) => update('startDate', e.target.value)}
              className={fieldCls}
              style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
            />
            <input
              type="datetime-local"
              dir="ltr"
              value={value.endDate}
              onChange={(e) => update('endDate', e.target.value)}
              className={fieldCls}
              style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
            />
          </div>
        ) : null}
      </div>
    </AccordionShell>
  );

  return (
    <div
      className={`w-full min-w-0 ${isPanel ? 'space-y-2.5' : 'space-y-6'}`}
      data-souq-topbar-form={variant}
      style={{ containerType: 'inline-size' }}
    >
      {/* LIVE PREVIEW — panel: collapsed by default (ultra speed) */}
      <div
        className="rounded-2xl border overflow-hidden min-w-0"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div
          className="px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--border)', background: 'var(--hover-bg)' }}
        >
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            className="flex items-center gap-2 min-w-0 cursor-pointer"
          >
            <Eye className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="text-xs font-black truncate">
              {isAr ? 'معاينة حية' : 'Live Preview'}
            </span>
            <span className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
              {previewOpen ? (isAr ? 'إخفاء' : 'Hide') : isAr ? 'إظهار' : 'Show'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => restoreDismissedTopBarForStore(storeId)}
            className="px-2.5 py-1 rounded-lg border text-[10px] font-bold cursor-pointer shrink-0"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            {isAr ? 'إعادة الإظهار' : 'Reset Dismiss'}
          </button>
        </div>
        {previewOpen ? (
          <div className="overflow-x-clip min-w-0">
            <SouqTopBar
              storeId={storeId}
              settings={{
                ...value,
                enabled: true,
                stickyOnScroll: false,
                desktopVersion: true,
                mobileVersion: true,
              }}
              locale={isAr ? 'ar' : 'en'}
              onToggleLocale={() => setLocale(isAr ? 'en' : 'ar')}
              currencyCode={currency}
              currencyLabel={
                isAr ? CURRENCIES[currency]?.symbolAr || currency : CURRENCIES[currency]?.code || currency
              }
              onCycleCurrency={() => {
                const idx = CURRENCY_CYCLE.indexOf(currency);
                setCurrency(CURRENCY_CYCLE[(idx + 1) % CURRENCY_CYCLE.length] || 'SAR');
              }}
              isDark={previewDark}
              onToggleDark={() => setPreviewDark((d) => !d)}
              forceVisible
              litePreview
              isHomePage
            />
          </div>
        ) : null}
      </div>

      {isPanel ? (
        <div className="space-y-2 min-w-0">
          {designBlock}
          {messagesBlock}
          {utilityBlock}
          {styleBlock}
          {motionBlock}
          {moreBlock}
        </div>
      ) : (
        <div className="space-y-6 min-w-0">
          {designBlock}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 min-w-0">
            <div className="xl:col-span-7 space-y-6 min-w-0">
              {messagesBlock}
              {utilityBlock}
            </div>
            <div className="xl:col-span-5 space-y-6 min-w-0">
              {styleBlock}
              {motionBlock}
              {moreBlock}
            </div>
          </div>
        </div>
      )}

      {/* Actions — in-flow (not sticky) so inspector scroll never overlaps sections at 80% zoom */}
      <div
        className={`rounded-2xl border p-3 flex flex-col ${isPanel ? '' : 'sm:flex-row'} items-stretch sm:items-center justify-between gap-2`}
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_SOUQ_TOP_BAR_SETTINGS })}
          className="px-3 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{isAr ? 'افتراضي' : 'Defaults'}</span>
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave()}
          className="unity-btn-primary px-4 py-2.5 rounded-xl text-xs font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 flex-1"
        >
          {savedOk ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>
            {saving
              ? isAr
                ? 'جارٍ الحفظ…'
                : 'Saving…'
              : savedOk
                ? isAr
                  ? 'تم الحفظ والنشر'
                  : 'Saved & Published'
                : isAr
                  ? 'حفظ ونشر'
                  : 'Save & Publish'}
          </span>
        </button>
      </div>
    </div>
  );
};
