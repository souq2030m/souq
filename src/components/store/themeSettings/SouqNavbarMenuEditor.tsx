import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { autoBilingualLabels } from '../../../i18n/autoBilingual';
import { fetchThemePagesApi } from '../../../api/tenantApi';
import { isApiEnabled } from '../../../api/client';
import {
  SOUQ_NAV_ICON_OPTIONS,
  SOUQ_SYSTEM_PAGES,
  createEmptyMegaCard,
  createEmptyMenuItem,
  mergeAutoPagesIntoMenu,
  type SouqMegaCard,
  type SouqMenuAlignment,
  type SouqNavIconName,
  type SouqNavbarMenuItem,
  type SouqNavbarSettings,
} from '../../../themes/souqCommon/navbarConfig';

const fieldCls =
  'w-full min-w-0 px-2.5 py-2 rounded-xl border text-xs outline-none box-border';
const labelCls = 'text-[10px] font-bold block mb-1 opacity-70';

interface SouqNavbarMenuEditorProps {
  storeId: string;
  value: SouqNavbarSettings;
  onChange: (next: SouqNavbarSettings) => void;
}

/**
 * Elementor-style menu manager: auto pages, mega cards + images,
 * icons, alignment, hide desktop/mobile, reorder.
 */
export const SouqNavbarMenuEditor: React.FC<SouqNavbarMenuEditorProps> = ({
  storeId,
  value,
  onChange,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pageOptions, setPageOptions] = useState(SOUQ_SYSTEM_PAGES);

  useEffect(() => {
    if (!storeId || !isApiEnabled()) return;
    let cancelled = false;
    void fetchThemePagesApi(storeId)
      .then((rows) => {
        if (cancelled) return;
        const fromApi = (rows || [])
          .filter((p) => p.status !== 'archived')
          .map((p) => ({
            slug: String(p.slug || p.id),
            labelEn: String(p.title_en || p.slug || p.id),
            labelAr: String(p.title_ar || p.title_en || p.slug || p.id),
          }));
        const map = new Map<string, { slug: string; labelEn: string; labelAr: string }>();
        for (const p of [...SOUQ_SYSTEM_PAGES, ...fromApi]) {
          if (!map.has(p.slug)) map.set(p.slug, p);
        }
        setPageOptions([...map.values()]);
      })
      .catch(() => {
        /* system pages stay */
      });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const items = value.menuItems || [];
  const setItems = (menuItems: SouqNavbarMenuItem[]) => onChange({ ...value, menuItems });

  const patchItem = (idx: number, partial: Partial<SouqNavbarMenuItem>) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...partial };
    setItems(next);
  };

  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    const t = next[idx];
    next[idx] = next[j];
    next[j] = t;
    setItems(next);
  };

  const syncAutoPages = () => {
    const merged = mergeAutoPagesIntoMenu(
      items,
      pageOptions.map((p) => ({ slug: p.slug, titleEn: p.labelEn, titleAr: p.labelAr })),
    );
    onChange({ ...value, autoPagesEnabled: true, menuItems: merged });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-black">
            {isAr ? 'مدير القائمة (مثل المحرر المرئي)' : 'Menu manager (Elementor-style)'}
          </p>
          <p className="text-[10px] opacity-60">
            {isAr
              ? 'صفحات تلقائية · ميجا منيو · أيقونات · إخفاء · محاذاة · صور'
              : 'Auto pages · mega · icons · hide · align · images'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className="px-2.5 py-1.5 rounded-xl text-[10px] font-bold border"
            style={{ borderColor: 'var(--border)' }}
            onClick={syncAutoPages}
          >
            {isAr ? 'مزامنة الصفحات' : 'Sync pages'}
          </button>
          <button
            type="button"
            className="px-2.5 py-1.5 rounded-xl text-[10px] font-bold text-white bg-emerald-600 inline-flex items-center gap-1"
            onClick={() => {
              const labels = autoBilingualLabels(isAr ? 'عنصر جديد' : 'New item');
              const item = createEmptyMenuItem({
                labelEn: labels.labelEn,
                labelAr: labels.labelAr,
              });
              setItems([...items, item]);
              setExpandedId(item.id);
            }}
          >
            <Plus className="w-3 h-3" />
            {isAr ? 'إضافة' : 'Add'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className={labelCls}>{isAr ? 'محاذاة القائمة' : 'Menu alignment'}</span>
          <select
            className={fieldCls}
            style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
            value={value.menuAlignment}
            onChange={(e) =>
              onChange({ ...value, menuAlignment: e.target.value as SouqMenuAlignment })
            }
          >
            <option value="start">{isAr ? 'بداية' : 'Start'}</option>
            <option value="center">{isAr ? 'وسط' : 'Center'}</option>
            <option value="end">{isAr ? 'نهاية' : 'End'}</option>
            <option value="space-between">{isAr ? 'مسافات متساوية' : 'Space between'}</option>
          </select>
        </label>
        <label className="block">
          <span className={labelCls}>{isAr ? 'أعمدة الميجا منيو' : 'Mega columns'}</span>
          <select
            className={fieldCls}
            style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
            value={value.megaColumns}
            onChange={(e) =>
              onChange({ ...value, megaColumns: Number(e.target.value) as 3 | 4 | 5 })
            }
          >
            <option value={3}>3</option>
            <option value={4}>4</option>
            <option value={5}>5</option>
          </select>
        </label>
      </div>

      <label className="flex items-center justify-between gap-2 text-[11px] font-bold">
        <span>{isAr ? 'صور الميجا منيو' : 'Mega menu images'}</span>
        <button
          type="button"
          onClick={() => onChange({ ...value, megaShowImages: !value.megaShowImages })}
          className={`w-10 h-5 rounded-full p-0.5 ${value.megaShowImages ? 'bg-emerald-600' : 'bg-slate-300'}`}
        >
          <span
            className={`block w-4 h-4 rounded-full bg-white transition-transform ${
              value.megaShowImages ? 'translate-x-5 rtl:-translate-x-5' : ''
            }`}
          />
        </button>
      </label>

      {items.length === 0 ? (
        <p className="text-[11px] opacity-60 py-3 text-center">
          {isAr
            ? 'لا توجد سجلات — أضف عنصر أو مزامنة الصفحات'
            : 'No records found — add item or sync pages'}
        </p>
      ) : (
        items.map((item, idx) => {
          const open = expandedId === item.id;
          return (
            <div
              key={item.id}
              className={`rounded-xl border overflow-hidden ${item.active === false ? 'opacity-55' : ''}`}
              style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
            >
              <div className="flex items-center gap-1 p-2">
                <div className="flex flex-col shrink-0">
                  <button type="button" disabled={idx === 0} className="p-0.5 disabled:opacity-20" onClick={() => move(idx, -1)}>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" disabled={idx === items.length - 1} className="p-0.5 disabled:opacity-20" onClick={() => move(idx, 1)}>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  className="flex-1 min-w-0 text-start px-2 py-1.5 text-xs font-bold truncate"
                  onClick={() => setExpandedId(open ? null : item.id)}
                >
                  {isAr ? item.labelAr || item.labelEn : item.labelEn || item.labelAr}
                  {item.isMegaMenu ? (
                    <span className="ms-1 text-[9px] text-violet-600 font-black">MEGA</span>
                  ) : null}
                </button>
                <button
                  type="button"
                  className="p-1.5 rounded-lg"
                  title={isAr ? 'إخفاء سطح المكتب' : 'Hide desktop'}
                  onClick={() => patchItem(idx, { hideDesktop: !item.hideDesktop })}
                >
                  <span className={`text-[9px] font-black ${item.hideDesktop ? 'text-rose-500' : 'opacity-40'}`}>D</span>
                </button>
                <button
                  type="button"
                  className="p-1.5 rounded-lg"
                  title={isAr ? 'إخفاء الجوال' : 'Hide mobile'}
                  onClick={() => patchItem(idx, { hideMobile: !item.hideMobile })}
                >
                  <span className={`text-[9px] font-black ${item.hideMobile ? 'text-rose-500' : 'opacity-40'}`}>M</span>
                </button>
                <button
                  type="button"
                  className="p-1.5"
                  onClick={() => patchItem(idx, { active: item.active === false })}
                >
                  {item.active !== false ? (
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 opacity-40" />
                  )}
                </button>
                <button
                  type="button"
                  className="p-1.5 text-rose-600"
                  onClick={() => setItems(items.filter((x) => x.id !== item.id))}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {open ? (
                <div className="px-3 pb-3 space-y-2 border-t" style={{ borderColor: 'var(--border)' }}>
                  <label className="block pt-2">
                    <span className={labelCls}>
                      {isAr ? 'العنوان — ترجمة تلقائية' : 'Label — auto-translates'}
                    </span>
                    <input
                      className={fieldCls}
                      style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
                      dir={isAr ? 'rtl' : 'ltr'}
                      value={isAr ? item.labelAr || item.labelEn : item.labelEn || item.labelAr}
                      onChange={(e) => {
                        const labels = autoBilingualLabels(e.target.value);
                        patchItem(idx, { labelEn: labels.labelEn, labelAr: labels.labelAr });
                      }}
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className={labelCls}>{isAr ? 'نوع الرابط' : 'Link type'}</span>
                      <select
                        className={fieldCls}
                        style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
                        value={item.type}
                        onChange={(e) => {
                          const type = e.target.value as SouqNavbarMenuItem['type'];
                          patchItem(idx, {
                            type,
                            isMegaMenu: type === 'mega' ? true : item.isMegaMenu,
                          });
                        }}
                      >
                        <option value="page">{isAr ? 'صفحة' : 'Page'}</option>
                        <option value="category">{isAr ? 'تصنيف' : 'Category'}</option>
                        <option value="custom">{isAr ? 'رابط مخصص' : 'Custom URL'}</option>
                        <option value="mega">{isAr ? 'ميجا منيو' : 'Mega menu'}</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className={labelCls}>{isAr ? 'أيقونة' : 'Icon'}</span>
                      <select
                        className={fieldCls}
                        style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
                        value={item.icon}
                        onChange={(e) =>
                          patchItem(idx, { icon: e.target.value as SouqNavIconName })
                        }
                      >
                        {SOUQ_NAV_ICON_OPTIONS.map((ic) => (
                          <option key={ic.value} value={ic.value}>
                            {isAr ? ic.labelAr : ic.labelEn}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {item.type === 'page' ? (
                    <label className="block">
                      <span className={labelCls}>{isAr ? 'صفحة المتجر' : 'Store page'}</span>
                      <select
                        className={fieldCls}
                        style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
                        value={item.pageSlug || item.url.replace(/^\//, '')}
                        onChange={(e) => {
                          const slug = e.target.value;
                          const page = pageOptions.find((p) => p.slug === slug);
                          const labels = page
                            ? { labelEn: page.labelEn, labelAr: page.labelAr }
                            : autoBilingualLabels(slug);
                          patchItem(idx, {
                            pageSlug: slug,
                            url: slug === 'home' ? '/' : `/${slug}`,
                            labelEn: item.labelEn || labels.labelEn,
                            labelAr: item.labelAr || labels.labelAr,
                            type: 'page',
                          });
                        }}
                      >
                        {pageOptions.map((p) => (
                          <option key={p.slug} value={p.slug}>
                            {isAr ? p.labelAr : p.labelEn}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label className="block">
                      <span className={labelCls}>{isAr ? 'الرابط' : 'URL'}</span>
                      <input
                        className={fieldCls}
                        style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
                        value={item.url}
                        onChange={(e) => patchItem(idx, { url: e.target.value })}
                      />
                    </label>
                  )}

                  <label className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span>{isAr ? 'تفعيل ميجا منيو' : 'Enable mega menu'}</span>
                    <button
                      type="button"
                      onClick={() =>
                        patchItem(idx, {
                          isMegaMenu: !item.isMegaMenu,
                          type: !item.isMegaMenu ? 'mega' : item.type === 'mega' ? 'custom' : item.type,
                        })
                      }
                      className={`px-2 py-1 rounded-lg text-[10px] font-black border ${
                        item.isMegaMenu
                          ? 'bg-violet-100 text-violet-800 border-violet-300'
                          : ''
                      }`}
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {item.isMegaMenu ? 'MEGA ✓' : 'Mega'}
                    </button>
                  </label>

                  {item.isMegaMenu ? (
                    <div className="space-y-2 rounded-xl border p-2" style={{ borderColor: 'var(--border)' }}>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black">
                          {isAr ? 'بطاقات الميجا + الصور' : 'Mega cards + images'}
                        </span>
                        <button
                          type="button"
                          className="text-[10px] font-bold text-emerald-700 inline-flex items-center gap-1"
                          onClick={() => {
                            const labels = autoBilingualLabels(isAr ? 'بطاقة' : 'Card');
                            const card = createEmptyMegaCard({
                              titleEn: labels.labelEn,
                              titleAr: labels.labelAr,
                            });
                            patchItem(idx, { megaCards: [...(item.megaCards || []), card] });
                          }}
                        >
                          <ImagePlus className="w-3 h-3" />
                          {isAr ? 'بطاقة' : 'Card'}
                        </button>
                      </div>
                      {(item.megaCards || []).length === 0 ? (
                        <p className="text-[10px] opacity-60">{isAr ? 'لا توجد سجلات' : 'No records found'}</p>
                      ) : (
                        (item.megaCards || []).map((card, cIdx) => (
                          <MegaCardEditor
                            key={card.id}
                            isAr={isAr}
                            card={card}
                            onChange={(nextCard) => {
                              const megaCards = [...(item.megaCards || [])];
                              megaCards[cIdx] = nextCard;
                              patchItem(idx, { megaCards });
                            }}
                            onDelete={() =>
                              patchItem(idx, {
                                megaCards: (item.megaCards || []).filter((c) => c.id !== card.id),
                              })
                            }
                          />
                        ))
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );
};

const MegaCardEditor: React.FC<{
  isAr: boolean;
  card: SouqMegaCard;
  onChange: (c: SouqMegaCard) => void;
  onDelete: () => void;
}> = ({ isAr, card, onChange, onDelete }) => (
  <div className="rounded-lg border p-2 space-y-1.5" style={{ borderColor: 'var(--border)' }}>
    <div className="flex justify-between items-center">
      <span className="text-[9px] font-bold opacity-50">ID · {card.id.slice(-4)}</span>
      <button type="button" className="text-rose-600 p-1" onClick={onDelete}>
        <Trash2 className="w-3 h-3" />
      </button>
    </div>
    <input
      className={fieldCls}
      style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
      dir={isAr ? 'rtl' : 'ltr'}
      placeholder={isAr ? 'العنوان — ترجمة تلقائية' : 'Title — auto-translates'}
      value={isAr ? card.titleAr || card.titleEn : card.titleEn || card.titleAr}
      onChange={(e) => {
        const labels = autoBilingualLabels(e.target.value);
        onChange({ ...card, titleEn: labels.labelEn, titleAr: labels.labelAr });
      }}
    />
    <input
      className={fieldCls}
      style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
      placeholder={isAr ? 'رابط صورة الميجا' : 'Mega image URL'}
      value={card.imageUrl}
      onChange={(e) => onChange({ ...card, imageUrl: e.target.value })}
    />
    {card.imageUrl ? (
      <img src={card.imageUrl} alt="" className="w-full h-16 object-cover rounded-lg" />
    ) : (
      <div
        className="w-full h-12 rounded-lg flex items-center justify-center text-[10px] opacity-50 border border-dashed"
        style={{ borderColor: 'var(--border)' }}
      >
        {isAr ? 'لا توجد صورة' : 'No image'}
      </div>
    )}
    <input
      className={fieldCls}
      style={{ background: 'var(--input-bg)', borderColor: 'var(--border)' }}
      placeholder={isAr ? 'رابط البطاقة' : 'Card URL'}
      value={card.url}
      onChange={(e) => onChange({ ...card, url: e.target.value })}
    />
  </div>
);
