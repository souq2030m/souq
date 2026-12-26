import React, { useState } from 'react';
import { Edit3, FileText, Plus, Send, Trash2, X } from 'lucide-react';
import {
  createSmsTemplate,
  deleteSmsTemplate,
  measureSmsSegments,
  updateSmsTemplate,
  type SmsTemplate,
} from '../../../services/smsCenterService';

interface Props {
  storeId: string;
  templates: SmsTemplate[];
  onUseTemplate: (tpl: SmsTemplate) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

const ALL_VARS = [
  '{Customer Name}',
  '{Store Name}',
  '{Order Number}',
  '{Order Total}',
  '{Courier Name}',
  '{Tracking Number}',
  '{Tracking URL}',
  '{Coupon Code}',
  '{Product Name}',
  '{Product Link}',
];

export const SmsTemplatesTab: React.FC<Props> = ({
  storeId,
  templates,
  onUseTemplate,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [editing, setEditing] = useState<SmsTemplate | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [category, setCategory] = useState<SmsTemplate['category']>('customer');
  const [bodyAr, setBodyAr] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setNameAr('');
    setCategory('customer');
    setBodyAr('');
    setBodyEn('');
    setFormOpen(true);
  };

  const openEdit = (tpl: SmsTemplate) => {
    setEditing(tpl);
    setName(tpl.name);
    setNameAr(tpl.name_ar || tpl.name);
    setCategory(tpl.category);
    setBodyAr(tpl.body_ar);
    setBodyEn(tpl.body_en);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || (!bodyAr.trim() && !bodyEn.trim())) {
      onToast(
        isAr ? 'يرجى إدخال اسم القالب ونص رسالة واحد على الأقل.' : 'Template name and at least one body are required.',
        'error',
      );
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateSmsTemplate(storeId, editing.id, {
          name: name.trim(),
          name_ar: nameAr.trim() || name.trim(),
          category,
          language: bodyAr && bodyEn ? 'both' : bodyAr ? 'ar' : 'en',
          body_ar: bodyAr.trim(),
          body_en: bodyEn.trim(),
        });
        onToast(isAr ? 'تم تحديث القالب بنجاح.' : 'Template updated.', 'success');
      } else {
        await createSmsTemplate(storeId, {
          name: name.trim(),
          name_ar: nameAr.trim() || name.trim(),
          category,
          language: bodyAr && bodyEn ? 'both' : bodyAr ? 'ar' : 'en',
          body_ar: bodyAr.trim(),
          body_en: bodyEn.trim(),
        });
        onToast(isAr ? 'تم إنشاء القالب بنجاح.' : 'Template created.', 'success');
      }
      await onRefresh();
      setFormOpen(false);
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل حفظ القالب.' : 'Failed to save template.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSmsTemplate(storeId, id);
      await onRefresh();
      onToast(isAr ? 'تم حذف القالب.' : 'Template deleted.', 'success');
    } catch {
      onToast(isAr ? 'فشل حذف القالب.' : 'Failed to delete template.', 'error');
    }
  };

  const filtered = templates.filter((t) => categoryFilter === 'all' || t.category === categoryFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black">
            {isAr ? 'قوالب الرسائل النصية' : 'Reusable SMS Templates'}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
            {isAr
              ? 'أنشئ قوالب بالعربية والإنجليزية مع متغيرات ديناميكية للعميل والمتجر والطلب.'
              : 'Manage Arabic and English templates with dynamic customer, store, and order variables.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="smsc-btn-gold px-4 py-2.5 rounded-xl text-xs inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? 'قالب جديد' : 'New Template'}</span>
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', en: 'All', ar: 'الكل' },
          { id: 'order', en: 'Orders', ar: 'الطلبات' },
          { id: 'shipping', en: 'Shipping', ar: 'الشحن' },
          { id: 'marketing', en: 'Marketing', ar: 'التسويق' },
          { id: 'coupon', en: 'Coupons', ar: 'الكوبونات' },
          { id: 'customer', en: 'Customer', ar: 'العملاء' },
        ].map((cat) => (
          <button
            key={cat.id}
            type="button"
            data-active={categoryFilter === cat.id}
            onClick={() => setCategoryFilter(cat.id)}
            className="smsc-tab-btn !border !border-[var(--border,#e2e8f0)]"
          >
            {isAr ? cat.ar : cat.en}
          </button>
        ))}
      </div>

      {/* Create / Edit Form */}
      {formOpen ? (
        <form onSubmit={handleSubmit} className="smsc-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black">
              {editing
                ? isAr
                  ? 'تعديل القالب'
                  : 'Edit Template'
                : isAr
                  ? 'إنشاء قالب جديد'
                  : 'Create New Template'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'الاسم بالإنجليزية' : 'Template Name (EN)'}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="smsc-input text-xs"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'الاسم بالعربية' : 'Template Name (AR)'}</label>
              <input
                type="text"
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="smsc-input text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'التصنيف' : 'Category'}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SmsTemplate['category'])}
                className="smsc-input text-xs font-bold"
              >
                <option value="order">{isAr ? 'الطلبات' : 'Order'}</option>
                <option value="shipping">{isAr ? 'الشحن' : 'Shipping'}</option>
                <option value="marketing">{isAr ? 'التسويق' : 'Marketing'}</option>
                <option value="coupon">{isAr ? 'الكوبونات' : 'Coupon'}</option>
                <option value="customer">{isAr ? 'العملاء' : 'Customer'}</option>
              </select>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--smsc-muted)' }}>
              {isAr ? 'انقر لإدراج متغير:' : 'Click to insert variable:'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ALL_VARS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() =>
                    isAr
                      ? setBodyAr((p) => `${p}${p ? ' ' : ''}${v}`)
                      : setBodyEn((p) => `${p}${p ? ' ' : ''}${v}`)
                  }
                  className="smsc-var-chip"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold">{isAr ? 'نص القالب (عربي)' : 'Arabic Message'}</label>
                <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                  {measureSmsSegments(bodyAr).characters}/{measureSmsSegments(bodyAr).limitForCurrent} ({measureSmsSegments(bodyAr).segments} SMS)
                </span>
              </div>
              <textarea
                rows={3}
                dir="rtl"
                value={bodyAr}
                onChange={(e) => setBodyAr(e.target.value)}
                className="smsc-input text-xs"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold">{isAr ? 'نص القالب (إنجليزي)' : 'English Message'}</label>
                <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                  {measureSmsSegments(bodyEn).characters}/{measureSmsSegments(bodyEn).limitForCurrent} ({measureSmsSegments(bodyEn).segments} SMS)
                </span>
              </div>
              <textarea
                rows={3}
                dir="ltr"
                value={bodyEn}
                onChange={(e) => setBodyEn(e.target.value)}
                className="smsc-input text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--smsc-border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button type="submit" disabled={saving} className="smsc-btn-gold px-5 py-2 rounded-xl text-xs">
              {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ القالب' : 'Save Template'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Template Grid */}
      {filtered.length === 0 ? (
        <div className="smsc-card p-10 text-center">
          <FileText className="w-8 h-8 mx-auto opacity-40 mb-2" />
          <p className="text-xs" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'لا توجد قوالب في هذا التصنيف.' : 'No templates in this category.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((tpl) => {
            const preview = isAr ? tpl.body_ar || tpl.body_en : tpl.body_en || tpl.body_ar;
            const seg = measureSmsSegments(preview);
            return (
              <div key={tpl.id} className="smsc-card p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-black">{isAr ? tpl.name_ar || tpl.name : tpl.name}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="smsc-status-pill bg-teal-500/15 text-teal-600 dark:text-teal-400">
                          {tpl.category}
                        </span>
                        <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                          {seg.segments} SMS · {seg.encoding}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(tpl)}
                        className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
                        title={isAr ? 'تعديل' : 'Edit'}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tpl.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title={isAr ? 'حذف' : 'Delete'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p
                    className="text-xs p-3 rounded-xl leading-relaxed"
                    style={{ background: 'var(--smsc-surface-2)' }}
                  >
                    {preview}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--smsc-border)' }}>
                  <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                    {isAr ? `الاستخدام: ${tpl.usage_count}` : `Used ${tpl.usage_count}x`}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl)}
                    className="smsc-btn-primary px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isAr ? 'استخدام في الرسالة' : 'Use Template'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
