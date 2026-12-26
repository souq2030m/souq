import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  Eye,
  FileText,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  createEmailTemplate,
  deleteEmailTemplate,
  EMAIL_DYNAMIC_VARIABLES,
  updateEmailTemplate,
  type EmailPublicSettings,
  type EmailTemplate,
} from '../../../services/emailCenterService';
import { EmailBrandedPreview } from './EmailStatusBadge';

interface Props {
  storeId: string;
  storeName: string;
  templates: EmailTemplate[];
  settings: EmailPublicSettings | null;
  onUseTemplate: (tpl: EmailTemplate) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

export const EmailTemplatesTab: React.FC<Props> = ({
  storeId,
  storeName,
  templates,
  settings,
  onUseTemplate,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [category, setCategory] = useState<'all' | 'order' | 'marketing' | 'automation' | 'customer'>('all');
  const [search, setSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [previewTpl, setPreviewTpl] = useState<EmailTemplate | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [tplCat, setTplCat] = useState<'order' | 'marketing' | 'automation' | 'customer'>('marketing');
  const [editLang, setEditLang] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const [subjectAr, setSubjectAr] = useState('');
  const [subjectEn, setSubjectEn] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [ctaAr, setCtaAr] = useState('تسوّق الآن');
  const [ctaEn, setCtaEn] = useState('Shop Now');
  const [ctaUrl, setCtaUrl] = useState('{{store_link}}');
  const [showBranding, setShowBranding] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (
        q &&
        !t.name.toLowerCase().includes(q) &&
        !t.subject_en.toLowerCase().includes(q) &&
        !t.subject_ar.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [templates, category, search]);

  const openCreate = () => {
    setEditId(null);
    setName('');
    setTplCat('marketing');
    setSubjectAr('');
    setSubjectEn('');
    setBodyAr('');
    setBodyEn('');
    setCtaAr('تسوّق الآن');
    setCtaEn('Shop Now');
    setCtaUrl('{{store_link}}');
    setShowBranding(true);
    setEditorOpen(true);
  };

  const openEdit = (tpl: EmailTemplate) => {
    setEditId(tpl.id);
    setName(tpl.name);
    setTplCat(tpl.category);
    setSubjectAr(tpl.subject_ar);
    setSubjectEn(tpl.subject_en);
    setBodyAr(tpl.body_ar);
    setBodyEn(tpl.body_en);
    setCtaAr(tpl.cta_label_ar);
    setCtaEn(tpl.cta_label_en);
    setCtaUrl(tpl.cta_url);
    setShowBranding(tpl.show_store_branding);
    setEditorOpen(true);
  };

  const handleDuplicate = async (tpl: EmailTemplate) => {
    try {
      await createEmailTemplate(storeId, {
        name: `${tpl.name} (${isAr ? 'نسخة' : 'Copy'})`,
        category: tpl.category,
        language: tpl.language,
        subject_ar: tpl.subject_ar,
        subject_en: tpl.subject_en,
        body_ar: tpl.body_ar,
        body_en: tpl.body_en,
        cta_label_ar: tpl.cta_label_ar,
        cta_label_en: tpl.cta_label_en,
        cta_url: tpl.cta_url,
        show_store_branding: tpl.show_store_branding,
      });
      onToast(isAr ? 'تم نسخ القالب.' : 'Template duplicated.', 'success');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل النسخ.' : 'Failed to duplicate.'), 'error');
    }
  };

  const handleSave = async () => {
    if (!name.trim() || (!bodyAr.trim() && !bodyEn.trim())) {
      onToast(isAr ? 'اسم القالب والمحتوى مطلوبان.' : 'Template name and content are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<EmailTemplate> = {
        name: name.trim(),
        category: tplCat,
        language: editLang,
        subject_ar: subjectAr.trim(),
        subject_en: subjectEn.trim(),
        body_ar: bodyAr.trim(),
        body_en: bodyEn.trim(),
        cta_label_ar: ctaAr.trim(),
        cta_label_en: ctaEn.trim(),
        cta_url: ctaUrl.trim(),
        show_store_branding: showBranding,
      };
      if (editId) {
        await updateEmailTemplate(storeId, editId, payload);
        onToast(isAr ? 'تم تحديث القالب.' : 'Template updated.', 'success');
      } else {
        await createEmailTemplate(storeId, payload);
        onToast(isAr ? 'تم إنشاء القالب بنجاح.' : 'Template created.', 'success');
      }
      setEditorOpen(false);
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذر حفظ القالب.' : 'Failed to save template.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteEmailTemplate(storeId, id);
      onToast(isAr ? 'تم حذف القالب.' : 'Template deleted.', 'success');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذر الحذف.' : 'Failed to delete.'), 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="emc-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', en: 'All', ar: 'الكل' },
              { id: 'order', en: 'Order', ar: 'الطلبات' },
              { id: 'marketing', en: 'Marketing', ar: 'التسويق' },
              { id: 'automation', en: 'Automation', ar: 'الأتمتة' },
              { id: 'customer', en: 'Customer', ar: 'العملاء' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                category === c.id ? 'emc-btn-primary' : 'emc-btn-secondary'
              }`}
            >
              {isAr ? c.ar : c.en}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-3 opacity-55" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث في القوالب...' : 'Search templates...'}
              className="emc-input !ps-8 !py-1.5 text-xs !w-52"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="emc-btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'قالب جديد' : 'New Template'}</span>
          </button>
        </div>
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((tpl) => (
          <div key={tpl.id} className="emc-card p-4 flex flex-col justify-between gap-3.5">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-teal-500/15 text-teal-500 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black truncate">{tpl.name}</div>
                    <div className="text-[11px] uppercase font-bold text-teal-500">{tpl.category}</div>
                  </div>
                </div>
                <span className="text-[11px] font-bold" style={{ color: 'var(--emc-muted)' }}>
                  {tpl.usage_count}x
                </span>
              </div>

              <div className="text-xs font-bold line-clamp-1">
                {isAr ? tpl.subject_ar || tpl.subject_en : tpl.subject_en || tpl.subject_ar}
              </div>
              <p className="text-xs line-clamp-3 leading-relaxed" style={{ color: 'var(--emc-muted)' }}>
                {isAr ? tpl.body_ar || tpl.body_en : tpl.body_en || tpl.body_ar}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--emc-border)' }}>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewTpl(tpl)}
                  className="emc-btn-secondary p-1.5 rounded-lg"
                  title={isAr ? 'معاينة' : 'Preview'}
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(tpl)}
                  className="emc-btn-secondary p-1.5 rounded-lg"
                  title={isAr ? 'تعديل' : 'Edit'}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDuplicate(tpl)}
                  className="emc-btn-secondary p-1.5 rounded-lg"
                  title={isAr ? 'نسخ' : 'Duplicate'}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {!tpl.is_system ? (
                  <button
                    type="button"
                    onClick={() => void handleDelete(tpl.id)}
                    className="emc-btn-secondary p-1.5 rounded-lg text-rose-500"
                    title={isAr ? 'حذف' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => onUseTemplate(tpl)}
                className="emc-btn-primary px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1"
              >
                <Send className="w-3 h-3" />
                <span>{isAr ? 'استخدام' : 'Use Template'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Template Editor Modal */}
      {editorOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="emc-card w-full max-w-5xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--emc-border)' }}>
              <h3 className="text-base font-black">
                {editId
                  ? isAr
                    ? 'تعديل قالب البريد'
                    : 'Edit Email Template'
                  : isAr
                    ? 'إنشاء قالب بريد جديد'
                    : 'Create Email Template'}
              </h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="emc-btn-secondary p-1.5 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">{isAr ? 'اسم القالب *' : 'Template Name *'}</label>
                    <input type="text" className="emc-input" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{isAr ? 'التصنيف' : 'Category'}</label>
                    <select className="emc-input" value={tplCat} onChange={(e) => setTplCat(e.target.value as any)}>
                      <option value="order">{isAr ? 'الطلبات' : 'Order'}</option>
                      <option value="marketing">{isAr ? 'التسويق' : 'Marketing'}</option>
                      <option value="automation">{isAr ? 'الأتمتة' : 'Automation'}</option>
                      <option value="customer">{isAr ? 'العملاء' : 'Customer'}</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditLang('ar')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${editLang === 'ar' ? 'emc-btn-primary' : 'emc-btn-secondary'}`}
                    >
                      العربية (AR)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditLang('en')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${editLang === 'en' ? 'emc-btn-primary' : 'emc-btn-secondary'}`}
                    >
                      English (EN)
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showBranding}
                      onChange={(e) => setShowBranding(e.target.checked)}
                    />
                    <span>{isAr ? 'إظهار شعار المتجر' : 'Show Store Branding'}</span>
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? 'عنوان البريد' : 'Subject'} ({editLang.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    className="emc-input"
                    value={editLang === 'ar' ? subjectAr : subjectEn}
                    onChange={(e) => (editLang === 'ar' ? setSubjectAr(e.target.value) : setSubjectEn(e.target.value))}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? 'محتوى القالب' : 'Body'} ({editLang.toUpperCase()})
                  </label>
                  <textarea
                    rows={6}
                    className="emc-input"
                    value={editLang === 'ar' ? bodyAr : bodyEn}
                    onChange={(e) => (editLang === 'ar' ? setBodyAr(e.target.value) : setBodyEn(e.target.value))}
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {EMAIL_DYNAMIC_VARIABLES.map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        onClick={() =>
                          editLang === 'ar'
                            ? setBodyAr((p) => `${p} ${v.token}`)
                            : setBodyEn((p) => `${p} ${v.token}`)
                        }
                        className="emc-var-chip"
                      >
                        {v.token}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">{isAr ? 'نص الزر' : 'CTA Label'}</label>
                    <input
                      type="text"
                      className="emc-input"
                      value={editLang === 'ar' ? ctaAr : ctaEn}
                      onChange={(e) => (editLang === 'ar' ? setCtaAr(e.target.value) : setCtaEn(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{isAr ? 'رابط الزر' : 'CTA URL'}</label>
                    <input type="text" className="emc-input" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} />
                  </div>
                </div>
              </div>

              <div>
                <EmailBrandedPreview
                  storeName={storeName}
                  logoUrl={showBranding ? settings?.brand_logo_url : undefined}
                  brandColor={settings?.brand_color || '#14b8a6'}
                  subject={editLang === 'ar' ? subjectAr : subjectEn}
                  body={editLang === 'ar' ? bodyAr : bodyEn}
                  ctaLabel={editLang === 'ar' ? ctaAr : ctaEn}
                  showOrderCard={tplCat === 'order'}
                  showUnsubscribe={tplCat === 'marketing'}
                  language={editLang}
                  footerText={editLang === 'ar' ? settings?.footer_ar : settings?.footer_en}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--emc-border)' }}>
              <button type="button" onClick={() => setEditorOpen(false)} className="emc-btn-secondary px-4 py-2 rounded-xl text-xs">
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="emc-btn-primary px-5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ القالب' : 'Save Template'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Quick Preview Modal */}
      {previewTpl ? (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewTpl(null)}
        >
          <div
            className="emc-card w-full max-w-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{previewTpl.name}</h3>
              <button type="button" onClick={() => setPreviewTpl(null)} className="emc-btn-secondary p-1.5 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <EmailBrandedPreview
              storeName={storeName}
              logoUrl={previewTpl.show_store_branding ? settings?.brand_logo_url : undefined}
              brandColor={settings?.brand_color || '#14b8a6'}
              subject={isAr ? previewTpl.subject_ar || previewTpl.subject_en : previewTpl.subject_en || previewTpl.subject_ar}
              body={isAr ? previewTpl.body_ar || previewTpl.body_en : previewTpl.body_en || previewTpl.body_ar}
              ctaLabel={isAr ? previewTpl.cta_label_ar : previewTpl.cta_label_en}
              showOrderCard={previewTpl.category === 'order'}
              showUnsubscribe={previewTpl.category === 'marketing'}
              language={isAr ? 'ar' : 'en'}
              footerText={isAr ? settings?.footer_ar : settings?.footer_en}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};
