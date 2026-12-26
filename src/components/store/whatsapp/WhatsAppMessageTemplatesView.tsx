import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Copy,
  CopyPlus,
  ExternalLink,
  Eye,
  Info,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Send,
  Tag,
  Trash2,
} from 'lucide-react';

export type UnifiedTemplateCategory =
  | 'order_updates'
  | 'customer_follow_ups'
  | 'marketing'
  | 'custom';

export interface UnifiedWhatsAppTemplate {
  id: string;
  title: string;
  content: string;
  category: UnifiedTemplateCategory;
  rawCategory?: string;
  language?: 'ar' | 'en';
  isMarketing?: boolean;
  usageCount?: number;
  updatedAt?: string;
  status?: 'approved' | 'pending' | 'rejected';
}

interface Props {
  isAr: boolean;
  templates: UnifiedWhatsAppTemplate[];
  loading?: boolean;
  storeName?: string;
  onCreateNew: () => void;
  onEdit: (tpl: UnifiedWhatsAppTemplate) => void;
  onDelete?: (tpl: UnifiedWhatsAppTemplate) => void;
  onDuplicate?: (tpl: UnifiedWhatsAppTemplate) => void;
  onOpenInWhatsApp: (tpl: UnifiedWhatsAppTemplate) => void;
  onCopySuccess?: (tpl: UnifiedWhatsAppTemplate) => void;
}

const WhatsAppLogoIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M16 3C8.82 3 3 8.82 3 16c0 2.31.61 4.48 1.67 6.36L3 29l6.82-1.63A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3Z"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    <path
      d="M12.2 10.7c-.27-.6-.55-.61-.81-.62h-.69c-.24 0-.63.09-.96.45-.33.36-1.26 1.23-1.26 3s1.29 3.48 1.47 3.72c.18.24 2.49 3.99 6.15 5.43 3.04 1.2 3.66.96 4.32.9.66-.06 2.13-.87 2.43-1.71.3-.84.3-1.56.21-1.71-.09-.15-.33-.24-.69-.42-.36-.18-2.13-1.05-2.46-1.17-.33-.12-.57-.18-.81.18-.24.36-.93 1.17-1.14 1.41-.21.24-.42.27-.78.09-.36-.18-1.52-.56-2.9-1.79-1.07-.96-1.8-2.14-2.01-2.5-.21-.36-.02-.55.16-.73.16-.16.36-.42.54-.63.18-.21.24-.36.36-.6.12-.24.06-.45-.03-.63-.09-.18-.79-1.95-1.11-2.64Z"
      fill="currentColor"
    />
  </svg>
);

const CATEGORY_META: Record<
  UnifiedTemplateCategory,
  {
    en: string;
    ar: string;
    badgeClass: string;
  }
> = {
  order_updates: {
    en: 'Order Updates',
    ar: 'تحديثات الطلبات',
    badgeClass:
      'bg-teal-500/12 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300 border border-teal-500/20',
  },
  customer_follow_ups: {
    en: 'Customer Follow-ups',
    ar: 'متابعة العملاء',
    badgeClass:
      'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 border border-indigo-500/20',
  },
  marketing: {
    en: 'Marketing',
    ar: 'التسويق',
    badgeClass:
      'bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-500/25',
  },
  custom: {
    en: 'Custom',
    ar: 'مخصص',
    badgeClass:
      'bg-slate-500/12 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300 border border-slate-500/20',
  },
};

const CATEGORY_TABS: Array<{ id: 'all' | UnifiedTemplateCategory; en: string; ar: string }> = [
  { id: 'all', en: 'All Templates', ar: 'جميع القوالب' },
  { id: 'order_updates', en: 'Order Updates', ar: 'تحديثات الطلبات' },
  { id: 'customer_follow_ups', en: 'Customer Follow-ups', ar: 'متابعة العملاء' },
  { id: 'marketing', en: 'Marketing', ar: 'التسويق' },
  { id: 'custom', en: 'Custom', ar: 'مخصص' },
];

type SortOption = 'latest' | 'most_used' | 'title_asc';

const ARABIC_SCRIPT = /[\u0600-\u06FF]/;

function templateTextDir(tpl: UnifiedWhatsAppTemplate): 'rtl' | 'ltr' | 'auto' {
  if (tpl.language === 'ar') return 'rtl';
  if (tpl.language === 'en') return 'ltr';
  const blob = `${tpl.title || ''} ${tpl.content || ''}`;
  if (ARABIC_SCRIPT.test(blob)) return 'rtl';
  return 'auto';
}

function templateUsesArabicSamples(tpl: UnifiedWhatsAppTemplate, isAr: boolean): boolean {
  if (tpl.language === 'ar') return true;
  if (tpl.language === 'en') return false;
  return isAr || ARABIC_SCRIPT.test(tpl.content || '');
}

/**
 * Renders template text with sample values interpolated and bolded, matching the WhatsApp preview bubble.
 */
function renderInterpolatedPreview(
  content: string,
  sampleAr: boolean,
  storeName: string,
): React.ReactNode[] {
  const sampleMap: Record<string, string> = {
    customer_name: sampleAr ? 'سارة' : 'Sarah',
    order_number: '#12458',
    order_id: '#12458',
    order_total: sampleAr ? '249 ر.س' : 'SAR 249',
    order_amount: sampleAr ? '249 ر.س' : 'SAR 249',
    order_status: sampleAr ? 'قيد التجهيز' : 'Processing',
    payment_link: 'https://pay.souqpoint.sa/12458',
    tracking_link: 'https://track.souqpoint.sa/12458',
    tracking_url: 'https://track.souqpoint.sa/12458',
    tracking_number: 'TRK-12458-SA',
    cart_link: 'https://store.souqpoint.sa/cart/12458',
    product_link: 'https://store.souqpoint.sa/p/featured',
    product_url: 'https://store.souqpoint.sa/p/featured',
    product_name: sampleAr ? 'باقة الورود الفاخرة' : 'Signature Collection',
    store_name: storeName || (sampleAr ? 'متجري' : 'My Store'),
    store_link: 'https://store.souqpoint.sa',
    customer_phone: '+966 55 123 4567',
  };

  const parts = String(content || '').split(/(\{\{\s*[a-zA-Z0-9_]+\s*\}\})/g);
  return parts.map((part, idx) => {
    const match = part.match(/^\{\{\s*([a-zA-Z0-9_]+)\s*\}\}$/);
    if (!match) return <React.Fragment key={idx}>{part}</React.Fragment>;
    const key = match[1].toLowerCase();
    const val = sampleMap[key] ?? part;
    return (
      <strong key={idx} className="font-bold">
        <bdi>{val}</bdi>
      </strong>
    );
  });
}

export const WhatsAppMessageTemplatesView: React.FC<Props> = ({
  isAr,
  templates,
  loading = false,
  storeName = '',
  onCreateNew,
  onEdit,
  onDelete,
  onDuplicate,
  onOpenInWhatsApp,
  onCopySuccess,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | UnifiedTemplateCategory>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    if (openMenuId) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openMenuId]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = templates.filter((tpl) => {
      if (activeCategory !== 'all' && tpl.category !== activeCategory) return false;
      if (!q) return true;
      return (
        String(tpl.title || '')
          .toLowerCase()
          .includes(q) ||
        String(tpl.content || '')
          .toLowerCase()
          .includes(q) ||
        CATEGORY_META[tpl.category].en.toLowerCase().includes(q) ||
        CATEGORY_META[tpl.category].ar.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'most_used') {
      sorted.sort((a, b) => (b.usageCount ?? 0) - (a.usageCount ?? 0));
    } else if (sortBy === 'title_asc') {
      sorted.sort((a, b) =>
        String(a.title || '').localeCompare(String(b.title || ''), isAr ? 'ar' : 'en'),
      );
    } else {
      sorted.sort((a, b) => {
        const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
        const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
        return tb - ta;
      });
    }
    return sorted;
  }, [templates, activeCategory, search, sortBy, isAr]);

  const selectedTemplate = useMemo(() => {
    if (selectedId) {
      const found =
        filteredTemplates.find((t) => t.id === selectedId) ||
        templates.find((t) => t.id === selectedId);
      if (found) return found;
    }
    return filteredTemplates[0] || templates[0] || null;
  }, [selectedId, filteredTemplates, templates]);

  const handleCopy = async (tpl: UnifiedWhatsAppTemplate) => {
    try {
      await navigator.clipboard.writeText(tpl.content || '');
    } catch {
      /* clipboard fallback */
    }
    setCopiedId(tpl.id);
    onCopySuccess?.(tpl);
    setTimeout(() => {
      setCopiedId((cur) => (cur === tpl.id ? null : cur));
    }, 1800);
  };

  return (
    <div className="space-y-5" dir={isAr ? 'rtl' : 'ltr'}>
      {/* 1. Header Row */}
      <div className="flex items-center gap-3.5">
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-xs"
          style={{
            background: 'color-mix(in srgb, #22c55e 12%, var(--surface, #ffffff))',
            borderColor: 'color-mix(in srgb, #22c55e 24%, var(--border, #e2e8f0))',
            color: '#16a34a',
          }}
        >
          <WhatsAppLogoIcon className="w-7 h-7" />
        </div>
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">
            {isAr ? 'قوالب الرسائل' : 'Message Templates'}
          </h2>
          <p className="text-xs sm:text-sm opacity-70 mt-0.5">
            {isAr
              ? 'أنشئ وأدر رسائل واتساب القابلة لإعادة الاستخدام لعملائك.'
              : 'Create and manage reusable WhatsApp messages for your customers.'}
          </p>
        </div>
      </div>

      {/* 2. Category Tabs Bar + Create Template CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1.5 rounded-2xl border overflow-x-auto max-w-full"
          style={{
            background: 'var(--surface, #ffffff)',
            borderColor: 'var(--border, #e2e8f0)',
          }}
          role="tablist"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 opacity-80 hover:opacity-100'
                }`}
              >
                {isAr ? tab.ar : tab.en}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? 'إنشاء قالب' : 'Create Template'}</span>
        </button>
      </div>

      {/* 3. Main 2-Column Split Layout: Left Templates Workspace + Right Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (8 cols) */}
        <div className="xl:col-span-8 space-y-4 min-w-0">
          {/* Search + Category Dropdown + Sort Dropdown */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 opacity-50 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'ابحث في القوالب...' : 'Search templates...'}
                className="w-full ps-10 pe-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-all"
                style={{
                  background: 'var(--surface, #ffffff)',
                  borderColor: 'var(--border, #e2e8f0)',
                  color: 'var(--text, inherit)',
                }}
              />
            </div>

            <div className="relative">
              <Tag className="w-3.5 h-3.5 opacity-60 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <select
                value={activeCategory}
                onChange={(e) => setActiveCategory(e.target.value as 'all' | UnifiedTemplateCategory)}
                aria-label={isAr ? 'تصفية حسب الفئة' : 'Filter by category'}
                className="ps-8 pe-7 py-2.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 cursor-pointer"
                style={{
                  background: 'var(--surface, #ffffff)',
                  borderColor: 'var(--border, #e2e8f0)',
                  color: 'var(--text, inherit)',
                }}
              >
                <option value="all">{isAr ? 'جميع الفئات' : 'All Categories'}</option>
                <option value="order_updates">{isAr ? 'تحديثات الطلبات' : 'Order Updates'}</option>
                <option value="customer_follow_ups">
                  {isAr ? 'متابعة العملاء' : 'Customer Follow-ups'}
                </option>
                <option value="marketing">{isAr ? 'التسويق' : 'Marketing'}</option>
                <option value="custom">{isAr ? 'مخصص' : 'Custom'}</option>
              </select>
            </div>

            <div className="relative">
              <ArrowUpDown className="w-3.5 h-3.5 opacity-60 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label={isAr ? 'ترتيب القوالب' : 'Sort templates'}
                className="ps-8 pe-7 py-2.5 rounded-xl border text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 cursor-pointer"
                style={{
                  background: 'var(--surface, #ffffff)',
                  borderColor: 'var(--border, #e2e8f0)',
                  color: 'var(--text, inherit)',
                }}
              >
                <option value="latest">{isAr ? 'الترتيب: الأحدث' : 'Sort by: Latest'}</option>
                <option value="most_used">
                  {isAr ? 'الترتيب: الأكثر استخداماً' : 'Sort by: Most Used'}
                </option>
                <option value="title_asc">{isAr ? 'الترتيب: الاسم (أ-ي)' : 'Sort by: A–Z'}</option>
              </select>
            </div>
          </div>

          {/* Template Cards Grid (2 Columns) */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl border p-4 h-44 animate-pulse"
                  style={{
                    background: 'var(--surface, #ffffff)',
                    borderColor: 'var(--border, #e2e8f0)',
                  }}
                />
              ))}
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div
              className="rounded-2xl border p-10 text-center space-y-2.5"
              style={{
                background: 'var(--surface, #ffffff)',
                borderColor: 'var(--border, #e2e8f0)',
              }}
            >
              <Layers className="w-9 h-9 mx-auto text-teal-600 opacity-60" />
              <p className="text-sm font-extrabold">
                {isAr ? 'لا توجد قوالب مطابقة' : 'No message templates found'}
              </p>
              <p className="text-xs opacity-65 max-w-md mx-auto">
                {isAr
                  ? 'أنشئ قوالب خاصة بمتجرك مع متغيرات ديناميكية لتسريع تجهيز رسائل واتساب لعملائك.'
                  : 'Create reusable templates with dynamic variables to prepare WhatsApp messages faster.'}
              </p>
              <button
                type="button"
                onClick={onCreateNew}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إنشاء أول قالب' : 'Create First Template'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTemplates.map((tpl) => {
                const isSelected = selectedTemplate?.id === tpl.id;
                const catMeta = CATEGORY_META[tpl.category];
                const isMenuOpen = openMenuId === tpl.id;
                const textDir = templateTextDir(tpl);

                return (
                  <div
                    key={tpl.id}
                    onClick={() => setSelectedId(tpl.id)}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3.5 transition-all cursor-pointer relative ${
                      isSelected
                        ? 'ring-2 ring-teal-500/60 border-teal-500/70 shadow-md'
                        : 'hover:border-teal-500/40 hover:shadow-sm'
                    }`}
                    style={{
                      background: 'var(--surface, #ffffff)',
                      borderColor: isSelected ? undefined : 'var(--border, #e2e8f0)',
                    }}
                  >
                    {/* Card Header & Content */}
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                            style={{
                              background: 'color-mix(in srgb, #22c55e 14%, transparent)',
                              color: '#16a34a',
                            }}
                          >
                            <WhatsAppLogoIcon className="w-4 h-4" />
                          </span>
                          <h3 className="text-sm font-extrabold leading-snug truncate" dir={textDir}>
                            {tpl.title}
                          </h3>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${catMeta.badgeClass}`}
                        >
                          {isAr ? catMeta.ar : catMeta.en}
                        </span>
                      </div>

                      <p
                        className="text-xs opacity-80 whitespace-pre-wrap line-clamp-4 leading-relaxed ps-1"
                        dir={textDir}
                      >
                        {tpl.content}
                      </p>
                    </div>

                    {/* Card Footer Actions */}
                    <div
                      className="flex items-center justify-between gap-2 pt-3 border-t"
                      style={{ borderColor: 'var(--border, #e2e8f0)' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => onEdit(tpl)}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold opacity-75 hover:opacity-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تعديل' : 'Edit'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopy(tpl)}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold opacity-75 hover:opacity-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          {copiedId === tpl.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiedId === tpl.id
                              ? isAr
                                ? 'تم النسخ'
                                : 'Copied'
                              : isAr
                              ? 'نسخ'
                              : 'Copy'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedId(tpl.id)}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            isSelected
                              ? 'text-teal-600 dark:text-teal-400 bg-teal-500/10'
                              : 'opacity-75 hover:opacity-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isAr ? 'معاينة' : 'Preview'}</span>
                        </button>
                      </div>

                      {/* Overflow Menu (...) */}
                      <div className="relative" ref={isMenuOpen ? menuContainerRef : undefined}>
                        <button
                          type="button"
                          onClick={() => setOpenMenuId(isMenuOpen ? null : tpl.id)}
                          className="p-1.5 rounded-lg opacity-70 hover:opacity-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          aria-label={isAr ? 'المزيد من الخيارات' : 'More actions'}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {isMenuOpen && (
                          <div
                            className="absolute end-0 bottom-full mb-1.5 w-44 rounded-xl border shadow-xl py-1.5 z-30"
                            style={{
                              background: 'var(--surface, #ffffff)',
                              borderColor: 'var(--border, #e2e8f0)',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onOpenInWhatsApp(tpl);
                              }}
                              className="w-full px-3 py-2 text-start text-xs font-semibold flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5 text-teal-600" />
                              <span>{isAr ? 'استخدام في الرسالة' : 'Use in Message'}</span>
                            </button>

                            {onDuplicate ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onDuplicate(tpl);
                                }}
                                className="w-full px-3 py-2 text-start text-xs font-semibold flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <CopyPlus className="w-3.5 h-3.5 opacity-75" />
                                <span>{isAr ? 'تكرار القالب' : 'Duplicate'}</span>
                              </button>
                            ) : null}

                            {onDelete ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onDelete(tpl);
                                }}
                                className="w-full px-3 py-2 text-start text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-2 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{isAr ? 'حذف القالب' : 'Delete'}</span>
                              </button>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (4 cols): Sticky Template Preview Panel */}
        <div className="xl:col-span-4 xl:sticky xl:top-4">
          <div
            className="rounded-2xl border p-4 sm:p-5 space-y-4 shadow-sm"
            style={{
              background: 'var(--surface, #ffffff)',
              borderColor: 'var(--border, #e2e8f0)',
            }}
          >
            {/* Preview Header */}
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold">
                  {isAr ? 'معاينة القالب' : 'Template Preview'}
                </h3>
              </div>
              <p className="text-xs opacity-65">
                {isAr
                  ? 'عاين كيف ستظهر الرسالة في واتساب قبل استخدامها.'
                  : 'Preview how the message will appear in WhatsApp before you use it.'}
              </p>
            </div>

            {/* WhatsApp Chat Wallpaper & Bubble */}
            <div
              className="rounded-2xl p-4 min-h-[210px] flex flex-col justify-center border bg-[#EFEAE2] dark:bg-[#0B141A]"
              style={{
                borderColor: 'var(--border, #e2e8f0)',
                backgroundImage:
                  'radial-gradient(rgba(15, 23, 42, 0.055) 1px, transparent 1px)',
                backgroundSize: '14px 14px',
              }}
            >
              {selectedTemplate ? (
                <div
                  className="self-end max-w-[95%] rounded-2xl rounded-te-sm px-4 py-3 shadow-sm bg-[#D9FDD3] dark:bg-[#005C4B] text-slate-900 dark:text-slate-100 border border-emerald-500/15 space-y-2"
                  dir={templateTextDir(selectedTemplate)}
                >
                  <div className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                    {renderInterpolatedPreview(
                      selectedTemplate.content,
                      templateUsesArabicSamples(selectedTemplate, isAr),
                      storeName,
                    )}
                  </div>
                  <div className="flex items-center justify-end gap-1 text-[10px] text-slate-500 dark:text-emerald-200/80">
                    <span>10:24 AM</span>
                    <span className="text-sky-500 dark:text-sky-300 font-bold leading-none">✓✓</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-center opacity-60">
                  {isAr
                    ? 'اختر قالباً من القائمة لمعاينته هنا.'
                    : 'Select a template from the list to preview it here.'}
                </p>
              )}
            </div>

            {/* Open in WhatsApp CTA */}
            <button
              type="button"
              disabled={!selectedTemplate}
              onClick={() => {
                if (selectedTemplate) onOpenInWhatsApp(selectedTemplate);
              }}
              className="w-full py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <WhatsAppLogoIcon className="w-4 h-4" />
              <span>{isAr ? 'فتح في واتساب' : 'Open in WhatsApp'}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-90" />
            </button>

            {/* Info Box (Soft Blue) */}
            <div className="rounded-xl border border-sky-200/80 dark:border-sky-800/50 bg-sky-50/80 dark:bg-sky-950/30 p-3 flex items-start gap-2.5 text-xs text-sky-900 dark:text-sky-200">
              <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                {isAr
                  ? 'يفتح واتساب مع رسالتك جاهزة للإرسال.'
                  : 'Opens WhatsApp with your message ready to send.'}
              </span>
            </div>

            {/* Note Box (Soft Amber/Peach) */}
            <div className="rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/85 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-200">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-extrabold">{isAr ? 'ملاحظة' : 'Note'}</p>
                <p className="text-[11px] leading-relaxed opacity-90">
                  {isAr
                    ? 'لا يتم إرسال الرسائل تلقائياً. ستقوم بمراجعة الرسالة وإرسالها بنفسك في واتساب.'
                    : 'Messages are not sent automatically. You will review and send the message yourself in WhatsApp.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
