import React, { useState, useEffect } from 'react';
import {
  Filter,
  Plus,
  RotateCcw,
  Search,
  Bookmark,
  ChevronDown,
  X,
  Check,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { GlobalModal } from '../common/GlobalModal';
import { getProductChannelLabel, listAvailableProductChannels } from '../../config/productChannels';
import { listAvailableProductTypes } from '../../config/productTypes';
import { getBrandDisplayLabel, getProductDisplayCategory } from '../../utils/storeLocalization';

export interface ProductFilterCriteria {
  channel: string;
  brand: string;
  search: string;
  productType: string;
  category: string;
  status: string;
}

export interface SavedFilterPreset {
  id: string;
  name: string;
  nameAr?: string;
  criteria: ProductFilterCriteria;
  badgeColor?: 'emerald' | 'purple' | 'rose' | 'sky' | 'indigo' | 'amber';
  isDefault?: boolean;
}

export interface ProductFiltersPanelProps {
  storeId: string;
  criteria: ProductFilterCriteria;
  onCriteriaChange: (updater: (prev: ProductFilterCriteria) => ProductFilterCriteria) => void;
  onApply: () => void;
  onClear: () => void;
  availableBrands: { id: string; name: string; nameEn?: string; nameAr?: string }[];
  availableCategories: string[];
  showHeader?: boolean;
  onNavigateBack?: () => void;
}

const DEFAULT_PRESETS: SavedFilterPreset[] = [
  {
    id: 'preset-active',
    name: 'Active Products',
    nameAr: 'المنتجات النشطة',
    criteria: {
      channel: 'All',
      brand: 'All',
      search: '',
      productType: 'All',
      category: 'All',
      status: 'Active',
    },
    badgeColor: 'emerald',
    isDefault: true,
  },
  {
    id: 'preset-out-stock',
    name: 'Out of Stock',
    nameAr: 'نفدت الكمية',
    criteria: {
      channel: 'All',
      brand: 'All',
      search: '',
      productType: 'All',
      category: 'All',
      status: 'Out of Stock',
    },
    badgeColor: 'rose',
    isDefault: true,
  },
  {
    id: 'preset-low-stock',
    name: 'Low Stock',
    nameAr: 'مخزون منخفض',
    criteria: {
      channel: 'All',
      brand: 'All',
      search: '',
      productType: 'All',
      category: 'All',
      status: 'Low Stock',
    },
    badgeColor: 'sky',
    isDefault: true,
  },
];

export const ProductFiltersPanel: React.FC<ProductFiltersPanelProps> = ({
  storeId,
  criteria,
  onCriteriaChange,
  onApply,
  onClear,
  availableBrands,
  availableCategories,
  showHeader = true,
  onNavigateBack,
}) => {
  const { locale, dir } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const fieldLabelCls =
    'block text-xs font-bold mb-2 text-start';
  const fieldShellCls =
    'w-full appearance-none ps-3.5 pe-9 py-2.5 text-xs rounded-xl border transition-colors cursor-pointer text-start focus:outline-none focus:border-[var(--accent)]';
  const fieldShellStyle: React.CSSProperties = {
    background: 'var(--surface)',
    borderColor: 'var(--border)',
    color: 'var(--text)',
    fontFamily: 'var(--font-ui)',
  };
  const searchShellCls =
    'w-full ps-9 pe-3.5 py-2.5 text-xs rounded-xl border transition-colors text-start placeholder:opacity-60 focus:outline-none focus:border-[var(--accent)]';
  const chevronCls =
    'w-4 h-4 absolute end-3 top-1/2 -translate-y-1/2 pointer-events-none';
  const searchIconCls =
    'w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none';

  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [savedPresets, setSavedPresets] = useState<SavedFilterPreset[]>(() => {
    try {
      const saved = localStorage.getItem(`unityteck_product_filters_${storeId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed)) return [];
        // Drop retired flowers/roses presets (hardcoded default + any matching custom saves)
        return parsed.filter((p: SavedFilterPreset) => {
          const name = `${p?.name || ''} ${p?.nameAr || ''} ${p?.criteria?.category || ''}`.toLowerCase();
          if (p?.id === 'preset-luxury') return false;
          if (name.includes('luxury flowers') || name.includes('زهور فاخرة')) return false;
          if (/\b(roses?|flowers?)\b/.test(name) || name.includes('ورود') || name.includes('زهور')) return false;
          return true;
        });
      }
    } catch {
      // ignore error
    }
    return [];
  });

  // Modals state
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [saveFilterName, setSaveFilterName] = useState('');
  const [isSavedFiltersListOpen, setIsSavedFiltersListOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newFilterName, setNewFilterName] = useState('');
  const [newFilterColor, setNewFilterColor] = useState<'indigo' | 'emerald' | 'purple' | 'amber'>('indigo');
  const [newCriteria, setNewCriteria] = useState<ProductFilterCriteria>({
    channel: 'All',
    brand: 'All',
    search: '',
    productType: 'All',
    category: 'All',
    status: 'All',
  });

  // Sync saved presets to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(`unityteck_product_filters_${storeId}`, JSON.stringify(savedPresets));
    } catch {
      // ignore
    }
  }, [savedPresets, storeId]);

  // Drop inactive product types (Bundle / Variable) if still selected from older UI
  useEffect(() => {
    const activeValues = new Set(listAvailableProductTypes().map((t) => t.value));
    if (criteria.productType !== 'All' && !activeValues.has(criteria.productType)) {
      onCriteriaChange((prev) => ({ ...prev, productType: 'All' }));
    }
  }, [criteria.productType, onCriteriaChange]);

  const handleApplyPreset = (preset: SavedFilterPreset) => {
    setActivePresetId(preset.id);
    onCriteriaChange(() => ({ ...preset.criteria }));
    onApply();
    toast(isAr ? `تم تطبيق فلتر "${preset.nameAr || preset.name}"` : `Applied "${preset.name}" filter`, 'success');
  };

  const handleClearAll = () => {
    setActivePresetId(null);
    onClear();
    toast(isAr ? 'تم إعادة ضبط جميع الفلاتر' : 'All filters cleared', 'info');
  };

  const handleSaveCurrentFilter = () => {
    if (!saveFilterName.trim()) {
      toast(isAr ? 'يرجى إدخال اسم للفلتر' : 'Please enter a filter name', 'warning');
      return;
    }
    const newPreset: SavedFilterPreset = {
      id: `custom-${Date.now()}`,
      name: saveFilterName.trim(),
      criteria: { ...criteria },
      badgeColor: 'indigo',
    };
    setSavedPresets((prev) => [...prev, newPreset]);
    setActivePresetId(newPreset.id);
    setSaveFilterName('');
    setIsSaveModalOpen(false);
    toast(isAr ? 'تم حفظ الفلتر في المفضلة' : 'Filter preset saved successfully', 'success');
  };

  const handleCreateNewFilter = () => {
    if (!newFilterName.trim()) {
      toast(isAr ? 'يرجى إدخال اسم للفلتر' : 'Please enter a filter name', 'warning');
      return;
    }
    const created: SavedFilterPreset = {
      id: `custom-${Date.now()}`,
      name: newFilterName.trim(),
      criteria: { ...newCriteria },
      badgeColor: newFilterColor,
    };
    setSavedPresets((prev) => [...prev, created]);
    setActivePresetId(created.id);
    onCriteriaChange(() => ({ ...newCriteria }));
    onApply();
    setIsCreateModalOpen(false);
    setNewFilterName('');
    toast(isAr ? 'تم إنشاء الفلتر وتطبيقه بنجاح' : 'New filter created and applied', 'success');
  };

  const handleDeleteSavedFilter = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedPresets((prev) => prev.filter((p) => p.id !== id));
    if (activePresetId === id) setActivePresetId(null);
    toast(isAr ? 'تم حذف الفلتر المحفوظ' : 'Saved filter removed', 'info');
  };

  return (
    <div className="space-y-5" dir={dir}>
      {/* ── 1. Page Header (Breadcrumbs, Title & Top Action Buttons) ── */}
      {showHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Action Buttons (Left side in English, right in RTL) */}
          <div className="flex items-center gap-2.5 order-2 sm:order-1">
            <button
              type="button"
              onClick={() => {
                setNewCriteria({ ...criteria });
                setIsCreateModalOpen(true);
              }}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <span>{isAr ? 'إنشاء فلتر جديد' : 'Create New Filter'}</span>
              <Plus className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setIsSavedFiltersListOpen(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 flex items-center gap-2 shadow-2xs transition-all cursor-pointer"
            >
              <span>{isAr ? 'الفلاتر المحفوظة' : 'Saved Filters'}</span>
              <Bookmark className="w-3.5 h-3.5 text-slate-500" />
            </button>
          </div>

          {/* Breadcrumb & Title (Right side in English, start in RTL) */}
          <div className="order-1 sm:order-2 text-start sm:text-end rtl:text-start">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500 mb-1 justify-start sm:justify-end rtl:justify-start">
              {onNavigateBack ? (
                <button
                  type="button"
                  onClick={onNavigateBack}
                  className="hover:underline text-blue-600 dark:text-blue-400 font-bold cursor-pointer"
                >
                  {isAr ? 'المنتجات' : 'Products'}
                </button>
              ) : (
                <span className="text-blue-600 dark:text-blue-400 font-bold">
                  {isAr ? 'المنتجات' : 'Products'}
                </span>
              )}
              <span>&gt;</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {isAr ? 'الفلاتر' : 'Filters'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {isAr ? 'الفلاتر' : 'Filters'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAr
                ? 'قم بفلترة منتجاتك وحفظ الفلاتر للوصول السريع إليها.'
                : 'Filter your products and save filters for quick access.'}
            </p>
          </div>
        </div>
      )}

      {/* ── 2. The Main Filter Products Card ── */}
      <div
        dir={dir}
        className="p-4 sm:p-5 md:p-6 rounded-2xl border shadow-2xs space-y-4 sm:space-y-5"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
          fontFamily: 'var(--font-ui)',
        }}
      >
        {/* Card Header */}
        <div
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-3 sm:pb-4 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-start gap-3 min-w-0 order-1 sm:order-2 sm:justify-end">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border"
              style={{
                background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                color: 'var(--accent)',
              }}
            >
              <Filter className="w-4 h-4" />
            </div>
            <div className="min-w-0 text-start">
              <h3 className="text-sm sm:text-base font-extrabold" style={{ color: 'var(--text)' }}>
                {isAr ? 'فلترة المنتجات' : 'Filter Products'}
              </h3>
              <p className="text-[11px] sm:text-xs mt-0.5 leading-snug" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'استخدم الفلاتر أدناه للعثور على منتجات محددة في متجرك.'
                  : 'Use the filters below to find specific products in your store.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 order-2 sm:order-1">
            <button
              type="button"
              onClick={onApply}
              className="unity-btn-primary px-4 sm:px-5 py-2 font-bold text-xs rounded-full inline-flex items-center gap-2 cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{isAr ? 'تطبيق الفلاتر' : 'Apply Filters'}</span>
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="px-2.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer rounded-lg hover:opacity-80"
              style={{ color: 'var(--muted)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? 'مسح الكل' : 'Clear All'}</span>
            </button>
          </div>
        </div>

        {/* Responsive filter grid — 1 / 2 / 3 cols; logical padding so native dropdown aligns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4 xl:gap-5">
          <div className="min-w-0">
            <label className={fieldLabelCls} style={{ color: 'var(--text)' }}>
              {isAr ? 'قنوات المنتج' : 'Product Channels'}
            </label>
            <div className="relative">
              <select
                value={criteria.channel}
                onChange={(e) => {
                  setActivePresetId(null);
                  onCriteriaChange((prev) => ({ ...prev, channel: e.target.value }));
                }}
                className={fieldShellCls}
                style={fieldShellStyle}
              >
                <option value="All">{isAr ? 'جميع القنوات' : 'All Channels'}</option>
                {listAvailableProductChannels().map((ch) => (
                  <option key={ch.id} value={ch.value}>
                    {isAr ? ch.labelAr : ch.labelEn}
                  </option>
                ))}
              </select>
              <ChevronDown className={chevronCls} style={{ color: 'var(--muted)' }} />
            </div>
          </div>

          <div className="min-w-0">
            <label className={fieldLabelCls} style={{ color: 'var(--text)' }}>
              {isAr ? 'العلامة التجارية' : 'Brand'}
            </label>
            <div className="relative">
              <select
                value={criteria.brand}
                onChange={(e) => {
                  setActivePresetId(null);
                  onCriteriaChange((prev) => ({ ...prev, brand: e.target.value }));
                }}
                className={fieldShellCls}
                style={fieldShellStyle}
              >
                <option value="All">{isAr ? 'جميع العلامات التجارية' : 'All Brands'}</option>
                {availableBrands.map((b) => {
                  const value = b.nameEn || b.name;
                  return (
                    <option key={b.id} value={value}>
                      {getBrandDisplayLabel(value, locale, availableBrands)}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className={chevronCls} style={{ color: 'var(--muted)' }} />
            </div>
          </div>

          <div className="min-w-0 sm:col-span-2 xl:col-span-1">
            <label className={fieldLabelCls} style={{ color: 'var(--text)' }}>
              {isAr ? 'البحث عن منتجات' : 'Search Products'}
            </label>
            <div className="relative">
              <Search className={searchIconCls} style={{ color: 'var(--muted)' }} />
              <input
                type="text"
                value={criteria.search}
                onChange={(e) => {
                  setActivePresetId(null);
                  onCriteriaChange((prev) => ({ ...prev, search: e.target.value }));
                }}
                placeholder={
                  isAr
                    ? 'ابحث بالاسم أو رمز المنتج أو الكلمات المفتاحية…'
                    : 'Search by name, SKU, or keywords…'
                }
                className={searchShellCls}
                style={fieldShellStyle}
              />
            </div>
          </div>

          <div className="min-w-0">
            <label className={fieldLabelCls} style={{ color: 'var(--text)' }}>
              {isAr ? 'نوع المنتج' : 'Product Type'}
            </label>
            <div className="relative">
              <select
                value={criteria.productType}
                onChange={(e) => {
                  setActivePresetId(null);
                  onCriteriaChange((prev) => ({ ...prev, productType: e.target.value }));
                }}
                className={fieldShellCls}
                style={fieldShellStyle}
              >
                <option value="All">{isAr ? 'جميع أنواع المنتجات' : 'All Product Types'}</option>
                {listAvailableProductTypes().map((pt) => (
                  <option key={pt.id} value={pt.value}>
                    {isAr ? pt.labelAr : pt.labelEn}
                  </option>
                ))}
              </select>
              <ChevronDown className={chevronCls} style={{ color: 'var(--muted)' }} />
            </div>
          </div>

          <div className="min-w-0">
            <label className={fieldLabelCls} style={{ color: 'var(--text)' }}>
              {isAr ? 'القسم / الفئة' : 'Category'}
            </label>
            <div className="relative">
              <select
                value={criteria.category}
                onChange={(e) => {
                  setActivePresetId(null);
                  onCriteriaChange((prev) => ({ ...prev, category: e.target.value }));
                }}
                className={fieldShellCls}
                style={fieldShellStyle}
              >
                <option value="All">{isAr ? 'جميع الأقسام' : 'All Categories'}</option>
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {getProductDisplayCategory(c, locale)}
                  </option>
                ))}
              </select>
              <ChevronDown className={chevronCls} style={{ color: 'var(--muted)' }} />
            </div>
          </div>

          <div className="min-w-0">
            <label className={fieldLabelCls} style={{ color: 'var(--text)' }}>
              {isAr ? 'حالة المنتج' : 'Product Status'}
            </label>
            <div className="relative">
              <select
                value={criteria.status}
                onChange={(e) => {
                  setActivePresetId(null);
                  onCriteriaChange((prev) => ({ ...prev, status: e.target.value }));
                }}
                className={fieldShellCls}
                style={fieldShellStyle}
              >
                <option value="All">{isAr ? 'جميع الحالات' : 'All Statuses'}</option>
                <option value="Active">{isAr ? 'نشط' : 'Active'}</option>
                <option value="Out of Stock">{isAr ? 'نفدت الكمية' : 'Out of Stock'}</option>
                <option value="Low Stock">{isAr ? 'مخزون منخفض' : 'Low Stock'}</option>
                <option value="Draft">{isAr ? 'مسودة' : 'Draft'}</option>
                <option value="Archived">{isAr ? 'مؤرشف' : 'Archived'}</option>
              </select>
              <ChevronDown className={chevronCls} style={{ color: 'var(--muted)' }} />
            </div>
          </div>
        </div>

        <div
          className="pt-3 sm:pt-4 border-t flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSaveModalOpen(true)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-dashed cursor-pointer transition-colors"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 45%, var(--border))',
                background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))',
                color: 'var(--accent)',
              }}
            >
              {isAr ? 'حفظ الفلتر الحالي +' : 'Save Current Filter +'}
            </button>

            <button
              type="button"
              onClick={() => handleApplyPreset(DEFAULT_PRESETS[0])}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activePresetId === DEFAULT_PRESETS[0].id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200/90 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              }`}
            >
              {isAr ? DEFAULT_PRESETS[0].nameAr : DEFAULT_PRESETS[0].name}
            </button>

            <button
              type="button"
              onClick={() => handleApplyPreset(DEFAULT_PRESETS[1])}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activePresetId === DEFAULT_PRESETS[1].id
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-700 border border-rose-200/90 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
              }`}
            >
              {isAr ? DEFAULT_PRESETS[1].nameAr : DEFAULT_PRESETS[1].name}
            </button>

            <button
              type="button"
              onClick={() => handleApplyPreset(DEFAULT_PRESETS[2])}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activePresetId === DEFAULT_PRESETS[2].id
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-sky-50 text-sky-700 border border-sky-200/90 hover:bg-sky-100 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800'
              }`}
            >
              {isAr ? DEFAULT_PRESETS[2].nameAr : DEFAULT_PRESETS[2].name}
            </button>

            {savedPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  activePresetId === preset.id
                    ? 'text-white shadow-xs'
                    : 'border'
                }`}
                style={
                  activePresetId === preset.id
                    ? { background: 'var(--portal-cta)' }
                    : {
                        background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))',
                        borderColor: 'color-mix(in srgb, var(--accent) 30%, var(--border))',
                        color: 'var(--accent)',
                      }
                }
              >
                {preset.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsSavedFiltersListOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer self-start sm:self-auto"
            style={{ color: 'var(--text)' }}
          >
            <Bookmark className="w-3.5 h-3.5" style={{ color: 'var(--muted)' }} />
            <span>{isAr ? 'الفلاتر المحفوظة' : 'Saved Filters'}</span>
          </button>
        </div>
      </div>

      {/* ── 3. Modal: Save Current Filter ── */}
      {isSaveModalOpen && (
        <GlobalModal
          onClose={() => setIsSaveModalOpen(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'حفظ الفلتر الحالي' : 'Save Current Filter'}
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {isAr ? 'حفظ الفلتر الحالي' : 'Save Current Filter'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSaveModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'أدخل اسماً لهذا الفلتر لحفظ إعدادات البحث الحالية واستخدامها لاحقاً بنقرة واحدة.'
                : 'Enter a name for this filter to save your current search configuration and re-use it anytime.'}
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {isAr ? 'اسم الفلتر' : 'Filter Name'}
              </label>
              <input
                type="text"
                value={saveFilterName}
                onChange={(e) => setSaveFilterName(e.target.value)}
                placeholder={isAr ? 'مثال: منتجات منخفضة المخزون' : 'e.g. Low Stock Products'}
                autoFocus
                className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/60 dark:border-slate-750 text-[11px] space-y-1 text-slate-600 dark:text-slate-300">
              <span className="font-bold block text-slate-700 dark:text-slate-200">
                {isAr ? 'الإعدادات المحفوظة:' : 'Included Criteria:'}
              </span>
              <div>
                {isAr ? 'القناة:' : 'Channel:'}{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {criteria.channel === 'All'
                    ? isAr
                      ? 'الكل'
                      : 'All'
                    : getProductChannelLabel(criteria.channel, isAr)}
                </span>
              </div>
              <div>
                {isAr ? 'العلامة التجارية:' : 'Brand:'}{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {criteria.brand === 'All'
                    ? isAr
                      ? 'الكل'
                      : 'All'
                    : getBrandDisplayLabel(criteria.brand, locale, availableBrands)}
                </span>
              </div>
              <div>
                {isAr ? 'القسم:' : 'Category:'}{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {criteria.category === 'All'
                    ? isAr
                      ? 'الكل'
                      : 'All'
                    : getProductDisplayCategory(criteria.category, locale)}
                </span>
              </div>
              <div>
                {isAr ? 'الحالة:' : 'Status:'}{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {criteria.status === 'All'
                    ? isAr
                      ? 'الكل'
                      : 'All'
                    : criteria.status === 'Active'
                      ? isAr
                        ? 'نشط'
                        : 'Active'
                      : criteria.status === 'Out of Stock'
                        ? isAr
                          ? 'نفدت الكمية'
                          : 'Out of Stock'
                        : criteria.status === 'Low Stock'
                          ? isAr
                            ? 'مخزون منخفض'
                            : 'Low Stock'
                          : criteria.status === 'Draft'
                            ? isAr
                              ? 'مسودة'
                              : 'Draft'
                            : criteria.status === 'Archived'
                              ? isAr
                                ? 'مؤرشف'
                                : 'Archived'
                              : criteria.status}
                </span>
              </div>
              {criteria.search && (
                <div>
                  {isAr ? 'البحث:' : 'Search:'}{' '}
                  <span className="font-semibold text-slate-900 dark:text-white">"{criteria.search}"</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsSaveModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-800"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSaveCurrentFilter}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs"
              >
                {isAr ? 'حفظ الفلتر' : 'Save Filter'}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}

      {/* ── 4. Modal: Saved Filters List ── */}
      {isSavedFiltersListOpen && (
        <GlobalModal
          onClose={() => setIsSavedFiltersListOpen(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'إدارة الفلاتر المحفوظة' : 'Manage Saved Filters'}
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-lg w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {isAr ? 'إدارة الفلاتر المحفوظة' : 'Manage Saved Filters'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSavedFiltersListOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'انقر على أي فلتر لتطبيقه مباشرة على قائمة المنتجات، أو قم بإزالة الفلاتر التي لم تعد بحاجة إليها.'
                : 'Click any filter to apply it instantly to your catalog, or remove filters you no longer need.'}
            </p>

            <div className="space-y-2 max-h-72 overflow-y-auto custom-scroll">
              {/* Default Presets */}
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
                {isAr ? 'الفلاتر الافتراضية' : 'Default Presets'}
              </div>
              {DEFAULT_PRESETS.map((p) => (
                <div
                  key={p.id}
                  onClick={() => {
                    handleApplyPreset(p);
                    setIsSavedFiltersListOpen(false);
                  }}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {isAr ? p.nameAr : p.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {isAr
                          ? `الحالة:${p.criteria.status}• القسم:${getProductDisplayCategory(p.criteria.category, locale)}`
                          : `Status: ${p.criteria.status} • Category: ${getProductDisplayCategory(p.criteria.category, locale)}`}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                    {isAr ? 'تطبيق' : 'Apply'}
                  </span>
                </div>
              ))}

              {/* Custom User Presets */}
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1 pt-2">
                {isAr ? 'فلاتري المخصصة' : 'My Custom Filters'}
              </div>
              {savedPresets.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-center text-xs text-slate-400">
                  {isAr ? 'لا توجد فلاتر مخصصة محفوظة بعد' : 'No custom saved filters yet'}
                </div>
              ) : (
                savedPresets.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      handleApplyPreset(p);
                      setIsSavedFiltersListOpen(false);
                    }}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                      <div>
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {p.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {isAr
                            ? `القناة: ${
                                p.criteria.channel === 'All'
                                  ? 'الكل'
                                  : getProductChannelLabel(p.criteria.channel, true)
                              } • العلامة: ${
                                p.criteria.brand === 'All'
                                  ? 'الكل'
                                  : getBrandDisplayLabel(p.criteria.brand, 'ar', availableBrands)
                              } • الحالة: ${
                                p.criteria.status === 'All'
                                  ? 'الكل'
                                  : p.criteria.status === 'Active'
                                    ? 'نشط'
                                    : p.criteria.status === 'Draft'
                                      ? 'مسودة'
                                      : p.criteria.status === 'Out of Stock'
                                        ? 'نفد المخزون'
                                        : p.criteria.status
                              }`
                            : `Channel: ${p.criteria.channel} • Brand: ${p.criteria.brand} • Status: ${p.criteria.status}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                        {isAr ? 'تطبيق' : 'Apply'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteSavedFilter(p.id, e)}
                        className="text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsSavedFiltersListOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}

      {/* ── 5. Modal: Create New Filter ── */}
      {isCreateModalOpen && (
        <GlobalModal
          onClose={() => setIsCreateModalOpen(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'إنشاء فلتر جديد' : 'Create New Filter'}
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-lg w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {isAr ? 'إنشاء فلتر جديد' : 'Create New Filter'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {isAr ? 'اسم الفلتر الجديد' : 'New Filter Name'}
              </label>
              <input
                type="text"
                value={newFilterName}
                onChange={(e) => setNewFilterName(e.target.value)}
                placeholder={isAr ? 'مثال: حملة المنتجات الترويجية' : 'e.g. Promotional Products Campaign'}
                className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs" dir={dir}>
              <div className="min-w-0">
                <label className="block font-bold mb-1.5 text-start" style={{ color: 'var(--text)' }}>
                  {isAr ? 'القناة' : 'Channel'}
                </label>
                <select
                  value={newCriteria.channel}
                  onChange={(e) => setNewCriteria({ ...newCriteria, channel: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg border text-start"
                  style={fieldShellStyle}
                >
                  <option value="All">{isAr ? 'جميع القنوات' : 'All Channels'}</option>
                  {listAvailableProductChannels().map((ch) => (
                    <option key={ch.id} value={ch.value}>
                      {isAr ? ch.labelAr : ch.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block font-bold mb-1.5 text-start" style={{ color: 'var(--text)' }}>
                  {isAr ? 'العلامة التجارية' : 'Brand'}
                </label>
                <select
                  value={newCriteria.brand}
                  onChange={(e) => setNewCriteria({ ...newCriteria, brand: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg border text-start"
                  style={fieldShellStyle}
                >
                  <option value="All">{isAr ? 'جميع العلامات' : 'All Brands'}</option>
                  {availableBrands.map((b) => {
                    const value = b.nameEn || b.name;
                    return (
                      <option key={b.id} value={value}>
                        {getBrandDisplayLabel(value, locale, availableBrands)}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block font-bold mb-1.5 text-start" style={{ color: 'var(--text)' }}>
                  {isAr ? 'القسم' : 'Category'}
                </label>
                <select
                  value={newCriteria.category}
                  onChange={(e) => setNewCriteria({ ...newCriteria, category: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg border text-start"
                  style={fieldShellStyle}
                >
                  <option value="All">{isAr ? 'جميع الأقسام' : 'All Categories'}</option>
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>
                      {getProductDisplayCategory(c, locale)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className="block font-bold mb-1.5 text-start" style={{ color: 'var(--text)' }}>
                  {isAr ? 'الحالة' : 'Status'}
                </label>
                <select
                  value={newCriteria.status}
                  onChange={(e) => setNewCriteria({ ...newCriteria, status: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg border text-start"
                  style={fieldShellStyle}
                >
                  <option value="All">{isAr ? 'جميع الحالات' : 'All Statuses'}</option>
                  <option value="Active">{isAr ? 'نشط' : 'Active'}</option>
                  <option value="Out of Stock">{isAr ? 'نفد المخزون' : 'Out of Stock'}</option>
                  <option value="Low Stock">{isAr ? 'مخزون منخفض' : 'Low Stock'}</option>
                  <option value="Draft">{isAr ? 'مسودة' : 'Draft'}</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-800"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleCreateNewFilter}
                className="unity-btn-primary px-5 py-2 font-bold text-xs rounded-xl"
              >
                {isAr ? 'إنشاء وتطبيق' : 'Create & Apply'}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}
    </div>
  );
};
