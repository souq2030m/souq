/**
 * Add / Edit Custom Field — same-to-same UI for Product page + Category page.
 * Extracted from StoreProductEditorView (do not invent a second form).
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  FileSpreadsheet,
  Folder,
  Image as ImageIcon,
  Pencil,
  Plus,
  Save,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { ProductCustomFieldOptionItem } from '../../types';
import {
  CONDITIONAL_OPERATORS,
  CUSTOM_FIELD_TYPES,
  coerceCustomFieldTypeForOptions,
  customFieldAllowsFieldExtraPrice,
  customFieldAllowsMultiSelect,
  customFieldAllowsOptionImages,
  customFieldAllowsOptionPrices,
  customFieldIsCustomerUpload,
  customFieldIsFillable,
  customFieldIsFreeColorPicker,
  customFieldNeedsOptionColors,
  customFieldNeedsOptionImages,
  customFieldNeedsOptions,
  getCustomFieldTypeLabel,
  normalizeCustomFieldType,
} from '../../utils/customFieldTypes';
import { normalizeCustomFieldOptions } from '../../utils/storefrontPurchase';
import { optimizeImageFile } from '../../utils/mediaOptimizer';
import { useToast } from '../common/ToastProvider';
import type { MediaAsset } from '../../types/media';
import { MediaPickerModal } from '../common/MediaPickerModal';
import { EditorModal } from './EditorModal';

export interface CustomFieldItem {
  id: string;
  name: string;
  nameAr?: string;
  description?: string;
  imageUrl?: string;
  videoUrl?: string;
  contentEn?: string;
  contentAr?: string;
  hidden?: boolean;
  type?: string;
  required?: boolean;
  conditionalRule?: string;
  conditions?: Array<{ fieldId: string; operator: string; value?: string }>;
  conditionJoin?: 'AND' | 'OR';
  extraPrice?: number;
  options?: Array<string | ProductCustomFieldOptionItem>;
  value?: string;
}

interface FldOptionDraft {
  id: string;
  label: string;
  labelAr?: string;
  imageUrl?: string;
  price: string;
  compareAtPrice: string;
  colorHex?: string;
}

function blankFldOption(partial: Partial<FldOptionDraft> = {}): FldOptionDraft {
  return {
    id: `cfopt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    label: '',
    labelAr: '',
    imageUrl: '',
    price: '',
    compareAtPrice: '',
    colorHex: '',
    ...partial,
  };
}

function toFldOptionDrafts(
  options: CustomFieldItem['options'] | undefined,
): FldOptionDraft[] {
  const rows = normalizeCustomFieldOptions(options);
  if (!rows.length) return [];
  return rows.map((row) =>
    blankFldOption({
      label: row.label || '',
      labelAr: row.labelAr || '',
      imageUrl: row.imageUrl || '',
      price: row.price != null && Number.isFinite(row.price) ? String(row.price) : '',
      compareAtPrice:
        row.compareAtPrice != null && Number.isFinite(row.compareAtPrice)
          ? String(row.compareAtPrice)
          : '',
      colorHex:
        row.imageUrl && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(row.imageUrl)
          ? row.imageUrl
          : /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(row.label)
            ? row.label
            : '',
    }),
  );
}

function draftsToCustomFieldOptions(
  drafts: FldOptionDraft[],
  type: string,
): Array<string | ProductCustomFieldOptionItem> {
  const allowsImage = customFieldAllowsOptionImages(type);
  const needsColor = customFieldNeedsOptionColors(type);
  const allowsPrice = customFieldAllowsOptionPrices(type);
  return drafts
    .map((d) => {
      const label = d.label.trim();
      if (!label) return null;
      const price =
        allowsPrice && d.price.trim() !== '' ? Number(d.price) : undefined;
      const compareAtPrice =
        allowsPrice && d.compareAtPrice.trim() !== ''
          ? Number(d.compareAtPrice)
          : undefined;
      const imageUrl = (d.imageUrl || '').trim();
      const colorHex = (d.colorHex || '').trim();
      const resolvedImage = needsColor
        ? colorHex || imageUrl || undefined
        : allowsImage
          ? imageUrl || undefined
          : undefined;
      const rich: ProductCustomFieldOptionItem = {
        label,
        ...(d.labelAr?.trim() ? { labelAr: d.labelAr.trim() } : {}),
        ...(resolvedImage ? { imageUrl: resolvedImage } : {}),
        ...(price != null && Number.isFinite(price) ? { price } : {}),
        ...(compareAtPrice != null && Number.isFinite(compareAtPrice)
          ? { compareAtPrice }
          : {}),
      };
      if (
        !rich.imageUrl &&
        rich.price == null &&
        rich.compareAtPrice == null &&
        !rich.labelAr
      ) {
        return label;
      }
      return rich;
    })
    .filter((row): row is string | ProductCustomFieldOptionItem => row != null);
}

export interface CustomFieldEditorModalProps {
  isAr: boolean;
  mode: 'add' | 'edit';
  initial: CustomFieldItem | null;
  /** Other fields (same list) for conditional visibility picks. */
  siblingFields?: CustomFieldItem[];
  onClose: () => void;
  onSave: (field: CustomFieldItem) => void;
}

export function CustomFieldEditorModal({
  isAr,
  mode,
  initial,
  siblingFields = [],
  onClose,
  onSave,
}: CustomFieldEditorModalProps) {
  const { toast } = useToast();
  const [fldNameInput, setFldNameInput] = useState('');
  const [fldDescriptionInput, setFldDescriptionInput] = useState('');
  const [fldTypeInput, setFldTypeInput] = useState('Short Text');
  const [fldRequiredInput, setFldRequiredInput] = useState(false);
  const [fldExtraPriceInput, setFldExtraPriceInput] = useState(0);
  const [fldConditionalRuleInput, setFldConditionalRuleInput] = useState('');
  const [fldConditionJoin, setFldConditionJoin] = useState<'AND' | 'OR'>('AND');
  const [fldConditions, setFldConditions] = useState<
    Array<{ fieldId: string; operator: string; value?: string }>
  >([]);
  const [fldOptionsDraft, setFldOptionsDraft] = useState<FldOptionDraft[]>([]);
  const [fldContentInput, setFldContentInput] = useState('');
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  const [fldOptionMediaId, setFldOptionMediaId] = useState<string | null>(null);
  const [pendingFldOptionImageId, setPendingFldOptionImageId] = useState<string | null>(
    null,
  );
  const fldOptionImageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode === 'edit' && initial) {
      const coercedType = coerceCustomFieldTypeForOptions(initial.type, initial.options);
      setFldNameInput(initial.name || '');
      setFldDescriptionInput(initial.description || '');
      setFldTypeInput(coercedType);
      setFldRequiredInput(initial.required ?? false);
      setFldExtraPriceInput(
        customFieldAllowsFieldExtraPrice(coercedType) ? initial.extraPrice || 0 : 0,
      );
      setFldConditionalRuleInput(
        initial.conditionalRule && initial.conditionalRule !== '—'
          ? initial.conditionalRule
          : '',
      );
      setFldConditionJoin(initial.conditionJoin || 'AND');
      setFldConditions(Array.isArray(initial.conditions) ? [...initial.conditions] : []);
      setFldOptionsDraft(
        customFieldNeedsOptions(coercedType) ? toFldOptionDrafts(initial.options) : [],
      );
      setFldContentInput(initial.contentEn || initial.contentAr || initial.description || '');
      return;
    }
    setFldNameInput('');
    setFldDescriptionInput('');
    setFldTypeInput('Short Text');
    setFldRequiredInput(false);
    setFldExtraPriceInput(0);
    setFldConditionalRuleInput('');
    setFldConditionJoin('AND');
    setFldConditions([]);
    setFldOptionsDraft([]);
    setFldContentInput('');
  }, [mode, initial]);

  const patchFldOption = (id: string, next: Partial<FldOptionDraft>) => {
    setFldOptionsDraft((rows) => rows.map((row) => (row.id === id ? { ...row, ...next } : row)));
  };

  const handleAddFldOptionRow = () => {
    setFldOptionsDraft((rows) => [...rows, blankFldOption()]);
  };

  const handleFldOptionImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const id = pendingFldOptionImageId;
    e.target.value = '';
    setPendingFldOptionImageId(null);
    if (!file || !id) return;
    try {
      const opt = await optimizeImageFile(file, 1200, 200 * 1024);
      patchFldOption(id, { imageUrl: opt.webpUrl || URL.createObjectURL(opt.file) });
    } catch {
      patchFldOption(id, { imageUrl: URL.createObjectURL(file) });
    }
  };

  const handleSave = () => {
    if (!fldNameInput.trim()) {
      toast(isAr ? 'يرجى إدخال اسم الحقل' : 'Please enter field name', 'error');
      return;
    }
    const selectedType = normalizeCustomFieldType(fldTypeInput);
    const options = customFieldNeedsOptions(selectedType)
      ? draftsToCustomFieldOptions(fldOptionsDraft, selectedType)
      : [];
    const normalizedType = coerceCustomFieldTypeForOptions(selectedType, options);
    if (customFieldNeedsOptions(normalizedType) && options.length === 0) {
      toast(
        isAr
          ? 'أضف خياراً واحداً على الأقل لهذا النوع من الحقول'
          : 'Add at least one option for this field type',
        'error',
      );
      return;
    }
    if (
      customFieldNeedsOptionImages(normalizedType) &&
      options.every((o) => typeof o === 'string' || !String(o.imageUrl || '').trim())
    ) {
      toast(
        isAr
          ? 'ارفع صورة لخيار واحد على الأقل (أو من مكتبة الوسائط)'
          : 'Upload an image for at least one option (or pick from Media library)',
        'error',
      );
      return;
    }
    const fillable = customFieldIsFillable(normalizedType);
    const cleanRule = fldConditionalRuleInput.trim() || '—';
    const field: CustomFieldItem = {
      id: mode === 'edit' && initial?.id ? initial.id : `field_${Date.now()}`,
      name: fldNameInput.trim(),
      nameAr: mode === 'edit' ? initial?.nameAr : undefined,
      description: fldDescriptionInput.trim(),
      type: normalizedType,
      required: fillable ? fldRequiredInput : false,
      conditionalRule: cleanRule,
      conditions: fldConditions.filter((c) => c.fieldId && c.operator),
      conditionJoin: fldConditionJoin,
      extraPrice: customFieldAllowsFieldExtraPrice(normalizedType)
        ? Number(fldExtraPriceInput) || 0
        : 0,
      options,
      imageUrl: mode === 'edit' ? initial?.imageUrl || '' : '',
      videoUrl: mode === 'edit' ? initial?.videoUrl || '' : '',
      contentEn:
        normalizedType === 'Content'
          ? fldContentInput.trim()
          : mode === 'edit'
            ? initial?.contentEn || ''
            : '',
      contentAr:
        normalizedType === 'Content'
          ? fldContentInput.trim()
          : mode === 'edit'
            ? initial?.contentAr || ''
            : '',
      hidden: mode === 'edit' ? initial?.hidden : undefined,
      value: mode === 'edit' ? initial?.value : undefined,
    };
    onSave(field);
  };

  return (
    <>
      <EditorModal onClose={onClose}>
        <div className="bg-[var(--surface)] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-blue-600" />
              <span>
                {mode === 'add'
                  ? isAr
                    ? 'إضافة حقل مخصص جديد'
                    : 'Add Custom Field'
                  : isAr
                    ? 'تعديل الحقل المخصص'
                    : 'Edit Custom Field'}
              </span>
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                {isAr ? 'اسم الحقل' : 'Field Name'}
              </label>
              <input
                type="text"
                value={fldNameInput}
                onChange={(e) => setFldNameInput(e.target.value)}
                placeholder={
                  isAr ? 'مثال: نص الرسالة، رفع صورة الهدية...' : 'e.g. Gift Message, Upload Image'
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                {isAr ? 'الوصف / التعليمات' : 'Description / Instructions'}
              </label>
              <textarea
                value={fldDescriptionInput}
                onChange={(e) => setFldDescriptionInput(e.target.value)}
                rows={2}
                placeholder={
                  isAr
                    ? 'تعليمات اختيارية تظهر للعميل...'
                    : 'Optional instructions shown to the customer...'
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                {isAr ? 'نوع الحقل' : 'Field Type'}
              </label>
              <select
                value={normalizeCustomFieldType(fldTypeInput)}
                onChange={(e) => {
                  const next = normalizeCustomFieldType(e.target.value);
                  setFldTypeInput(next);
                  if (!customFieldNeedsOptions(next)) {
                    setFldOptionsDraft([]);
                  } else if (fldOptionsDraft.length === 0) {
                    setFldOptionsDraft([blankFldOption()]);
                  } else {
                    setFldOptionsDraft((rows) =>
                      rows.map((row) => {
                        if (customFieldNeedsOptionImages(next)) {
                          return { ...row, colorHex: '' };
                        }
                        if (customFieldNeedsOptionColors(next)) {
                          const hex =
                            row.colorHex ||
                            (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(row.imageUrl || '')
                              ? row.imageUrl
                              : '') ||
                            '';
                          return { ...row, colorHex: hex, imageUrl: hex };
                        }
                        return { ...row, imageUrl: '', colorHex: '' };
                      }),
                    );
                  }
                  if (!customFieldIsFillable(next)) {
                    setFldRequiredInput(false);
                    setFldExtraPriceInput(0);
                  }
                  if (!customFieldAllowsFieldExtraPrice(next)) {
                    setFldExtraPriceInput(0);
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              >
                {CUSTOM_FIELD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {getCustomFieldTypeLabel(type, isAr)}
                  </option>
                ))}
              </select>
            </div>

            {customFieldNeedsOptions(fldTypeInput) && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {customFieldNeedsOptionColors(fldTypeInput)
                      ? isAr
                        ? 'ألوان / خيارات الاختيار'
                        : 'Color / Choice Options'
                      : customFieldNeedsOptionImages(fldTypeInput)
                        ? isAr
                          ? 'خيارات الصور'
                          : 'Image Options'
                        : isAr
                          ? 'خيارات النص'
                          : 'Text Options'}
                  </label>
                  {customFieldAllowsMultiSelect(fldTypeInput) ? (
                    <span className="text-[10px] font-semibold text-[var(--muted)]">
                      {isAr
                        ? 'العميل يمكنه اختيار أكثر من خيار'
                        : 'Customer can select multiple options'}
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-[var(--muted)]">
                      {isAr ? 'اختيار واحد للعميل' : 'Customer picks one option'}
                    </span>
                  )}
                </div>

                {fldOptionsDraft.length > 0 ? (
                  <div className="space-y-2">
                    {fldOptionsDraft.map((row) => (
                      <div
                        key={row.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 space-y-2 bg-slate-50/60 dark:bg-slate-900/40"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <input
                            type="text"
                            value={row.label}
                            onChange={(e) => patchFldOption(row.id, { label: e.target.value })}
                            placeholder={
                              isAr
                                ? 'اسم الخيار (مثال: Care Pro 1 Year)'
                                : 'Option name (e.g. Care Pro 1 Year)'
                            }
                            className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--accent)]"
                          />
                          {customFieldNeedsOptionColors(fldTypeInput) && (
                            <input
                              type="color"
                              value={row.colorHex || '#64748b'}
                              onChange={(e) =>
                                patchFldOption(row.id, {
                                  colorHex: e.target.value,
                                  imageUrl: e.target.value,
                                })
                              }
                              className="w-10 h-10 p-0.5 rounded-xl border border-slate-200 cursor-pointer shrink-0"
                              title={isAr ? 'اللون' : 'Color'}
                              aria-label={isAr ? 'اللون' : 'Color'}
                            />
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                              onClick={() =>
                                setFldOptionsDraft((rows) => {
                                  const i = rows.findIndex((r) => r.id === row.id);
                                  const { id: _ignored, ...rest } = row;
                                  const copy = blankFldOption(rest);
                                  const next = rows.slice();
                                  next.splice(i + 1, 0, copy);
                                  return next;
                                })
                              }
                            >
                              <Copy className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? 'نسخ' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-950/70"
                              onClick={() =>
                                setFldOptionsDraft((rows) => rows.filter((r) => r.id !== row.id))
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{isAr ? 'حذف' : 'Remove'}</span>
                            </button>
                          </div>
                        </div>

                        {customFieldNeedsOptionImages(fldTypeInput) && (
                          <div className="flex flex-wrap items-center gap-2">
                            {row.imageUrl &&
                            !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(row.imageUrl) ? (
                              <img
                                src={row.imageUrl}
                                alt=""
                                className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <span className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center shrink-0">
                                <ImageIcon className="w-5 h-5 text-slate-400" />
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setPendingFldOptionImageId(row.id);
                                fldOptionImageInputRef.current?.click();
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 shadow-xs"
                            >
                              <UploadCloud className="w-4 h-4 shrink-0 text-[var(--accent)]" />
                              <span>{isAr ? 'رفع صورة' : 'Upload image'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setFldOptionMediaId(row.id);
                                setIsMediaPickerOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-[var(--accent)] bg-[var(--surface)] text-[var(--accent)] cursor-pointer hover:opacity-90"
                            >
                              <Folder className="w-4 h-4 shrink-0" />
                              <span>{isAr ? 'مكتبة الوسائط' : 'Media library'}</span>
                            </button>
                            {row.imageUrl ? (
                              <button
                                type="button"
                                onClick={() => patchFldOption(row.id, { imageUrl: '' })}
                                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              >
                                <X className="w-3.5 h-3.5 shrink-0" />
                                <span>{isAr ? 'إزالة الصورة' : 'Clear image'}</span>
                              </button>
                            ) : null}
                          </div>
                        )}

                        {customFieldAllowsOptionPrices(fldTypeInput) ? (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                                {isAr ? 'السعر (⃁)' : 'Price (⃁)'}
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={row.price}
                                onChange={(e) => patchFldOption(row.id, { price: e.target.value })}
                                placeholder="0"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold focus:outline-none focus:border-[var(--accent)]"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                                {isAr ? 'السعر قبل الخصم (⃁)' : 'Compare-at (⃁)'}
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={row.compareAtPrice}
                                onChange={(e) =>
                                  patchFldOption(row.id, { compareAtPrice: e.target.value })
                                }
                                placeholder={isAr ? 'اختياري' : 'Optional'}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[var(--accent)]"
                              />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 px-3 py-2">
                    {isAr
                      ? 'لا توجد خيارات بعد. اضغط «إضافة خيار» لإنشاء صفوف مثل عروض الإضافات.'
                      : 'No options yet. Click “Add option” to build rows like add-on / care package offers.'}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleAddFldOptionRow}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2.5 rounded-xl text-sm font-bold unity-btn-primary cursor-pointer w-full sm:w-auto"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'إضافة خيار جديد' : 'Add another option'}</span>
                </button>
              </div>
            )}

            {customFieldIsFreeColorPicker(fldTypeInput) && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-3.5 space-y-3">
                <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Pencil className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {isAr ? 'اختيار لون حر من العميل' : 'Customer free color pick'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isAr
                    ? 'لا خيارات ثابتة هنا — العميل يختار أي لون من محدد اللون على صفحة المنتج. للألوان الثابتة استخدم: اختيار واحد – لون.'
                    : 'No fixed options here — the customer picks any color with the color tool on the product page. For fixed swatches use: Single Choice – Color.'}
                </p>
              </div>
            )}

            {customFieldIsCustomerUpload(fldTypeInput) && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-3.5 space-y-3">
                <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <UploadCloud className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {normalizeCustomFieldType(fldTypeInput) === 'Image Upload'
                    ? isAr
                      ? 'رفع صورة من العميل'
                      : 'Customer image upload'
                    : isAr
                      ? 'رفع ملف من العميل'
                      : 'Customer file upload'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isAr
                    ? 'هذا النوع بدون سعر خيار. التاجر لا يرفع صورة هنا — الزر يظهر للعميل على صفحة المنتج فقط.'
                    : 'No option price on this type. Merchant does not upload here — the button appears for the customer on the product page.'}
                </p>
              </div>
            )}

            {normalizeCustomFieldType(fldTypeInput) === 'Content' && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                  {isAr ? 'محتوى العرض' : 'Display content'}
                </label>
                <textarea
                  value={fldContentInput}
                  onChange={(e) => setFldContentInput(e.target.value)}
                  rows={4}
                  placeholder={
                    isAr
                      ? 'اكتب بأي لغة — عربي أو إنجليزي أو الاثنين'
                      : 'Type in any language — Arabic, English, or mixed'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            )}

            {customFieldIsFillable(fldTypeInput) && (
              <div
                className={
                  customFieldAllowsFieldExtraPrice(fldTypeInput)
                    ? 'grid grid-cols-2 gap-3'
                    : 'grid grid-cols-1 gap-3'
                }
              >
                {customFieldAllowsFieldExtraPrice(fldTypeInput) ? (
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      {isAr ? 'سعر إضافي للحقل (⃁)' : 'Field Extra Price (⃁)'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={fldExtraPriceInput}
                      onChange={(e) => setFldExtraPriceInput(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 font-bold focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                ) : null}

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    {isAr ? 'إلزامية الحقل' : 'Requirement'}
                  </label>
                  <label className="flex items-center gap-2 mt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fldRequiredInput}
                      onChange={(e) => setFldRequiredInput(e.target.checked)}
                      className="w-4 h-4 rounded accent-[var(--accent)] cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {isAr ? 'حقل إلزامي' : 'Required field'}
                    </span>
                  </label>
                </div>
              </div>
            )}

            {normalizeCustomFieldType(fldTypeInput) === 'Divider' && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 px-3 py-2">
                {isAr
                  ? 'الفاصل عنصر عرض فقط على صفحة المنتج — لا يطلب إدخال من العميل.'
                  : 'Divider is display-only on the product page — customers do not fill it in.'}
              </p>
            )}

            <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isAr ? 'الظهور الشرطي' : 'Conditional Visibility'}
                </label>
                <select
                  value={fldConditionJoin}
                  onChange={(e) => setFldConditionJoin(e.target.value as 'AND' | 'OR')}
                  className="px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
                >
                  <option value="AND">{isAr ? 'و' : 'AND'}</option>
                  <option value="OR">{isAr ? 'أو' : 'OR'}</option>
                </select>
              </div>
              {fldConditions.map((c, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <select
                    value={c.fieldId}
                    onChange={(e) => {
                      const next = [...fldConditions];
                      next[idx] = { ...next[idx], fieldId: e.target.value };
                      setFldConditions(next);
                    }}
                    className="col-span-4 px-1.5 py-1.5 rounded-lg border text-[11px]"
                  >
                    <option value="">{isAr ? 'حقل...' : 'Field...'}</option>
                    {siblingFields
                      .filter((f) => f.id !== initial?.id)
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                  </select>
                  <select
                    value={c.operator}
                    onChange={(e) => {
                      const next = [...fldConditions];
                      next[idx] = { ...next[idx], operator: e.target.value };
                      setFldConditions(next);
                    }}
                    className="col-span-4 px-1.5 py-1.5 rounded-lg border text-[11px]"
                  >
                    {CONDITIONAL_OPERATORS.map((op) => (
                      <option key={op.id} value={op.id}>
                        {isAr ? op.labelAr : op.labelEn}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={c.value || ''}
                    onChange={(e) => {
                      const next = [...fldConditions];
                      next[idx] = { ...next[idx], value: e.target.value };
                      setFldConditions(next);
                    }}
                    placeholder={isAr ? 'قيمة' : 'Value'}
                    className="col-span-3 px-1.5 py-1.5 rounded-lg border text-[11px]"
                  />
                  <button
                    type="button"
                    className="col-span-12 sm:col-span-1 inline-flex items-center justify-center gap-1 min-h-[36px] px-2 rounded-lg text-[11px] font-bold text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    onClick={() => setFldConditions(fldConditions.filter((_, i) => i !== idx))}
                  >
                    <X className="w-3.5 h-3.5 shrink-0" />
                    <span className="sm:hidden">{isAr ? 'حذف' : 'Remove'}</span>
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setFldConditions([
                    ...fldConditions,
                    { fieldId: '', operator: 'equals', value: '' },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-[var(--accent)] text-[var(--accent)] bg-[var(--surface)] cursor-pointer hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'إضافة شرط' : 'Add condition'}</span>
              </button>
              <input
                type="text"
                value={fldConditionalRuleInput}
                onChange={(e) => setFldConditionalRuleInput(e.target.value)}
                placeholder={
                  isAr ? 'ملاحظة نصية اختيارية للقاعدة' : 'Optional text note for the rule'
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 sticky bottom-0 bg-[var(--surface)]">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-bold unity-btn-primary cursor-pointer"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'حفظ الحقل' : 'Save Field'}</span>
            </button>
          </div>
        </div>
      </EditorModal>

      <MediaPickerModal
        isOpen={isMediaPickerOpen}
        onClose={() => {
          setIsMediaPickerOpen(false);
          setFldOptionMediaId(null);
        }}
        onSelect={(selected: MediaAsset | MediaAsset[]) => {
          const asset = Array.isArray(selected) ? selected[0] : selected;
          const url = String(
            asset?.optimizedUrl || asset?.webpUrl || asset?.originalUrl || asset?.thumbnailUrl || '',
          ).trim();
          if (fldOptionMediaId && url) {
            patchFldOption(fldOptionMediaId, { imageUrl: url });
          }
          setIsMediaPickerOpen(false);
          setFldOptionMediaId(null);
        }}
        multiple={false}
        allowedTypes={['image', 'gif']}
        initialFolder="products"
        title={isAr ? 'اختيار صورة خيار الحقل' : 'Choose Field Option Image'}
      />

      <input
        ref={fldOptionImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFldOptionImageFile}
      />
    </>
  );
}
