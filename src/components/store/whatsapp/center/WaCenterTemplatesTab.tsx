import React, { useMemo, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { WaCenterDialog } from './WaCenterDialog';
import {
  SUPPORTED_WHATSAPP_VARIABLES,
  detectSensitiveInfo,
} from '../../../../utils/whatsappLink';
import type { WaCenterTemplate } from '../../../../services/whatsappCenterService';
import {
  WhatsAppMessageTemplatesView,
  type UnifiedTemplateCategory,
  type UnifiedWhatsAppTemplate,
} from '../WhatsAppMessageTemplatesView';

interface Props {
  isAr: boolean;
  storeName?: string;
  templates: WaCenterTemplate[];
  onCreate: (payload: {
    title: string;
    category: string;
    language: 'ar' | 'en';
    content: string;
    is_marketing: boolean;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    payload: {
      title: string;
      category: string;
      language: 'ar' | 'en';
      content: string;
      is_marketing: boolean;
    },
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onUseTemplate: (tpl: WaCenterTemplate) => void;
}

const MODAL_CATEGORIES = [
  { id: 'orders', en: 'Order Updates', ar: 'تحديثات الطلبات' },
  { id: 'follow_ups', en: 'Customer Follow-ups', ar: 'متابعة العملاء' },
  { id: 'payment', en: 'Payment Reminder', ar: 'تذكير بالدفع' },
  { id: 'products', en: 'Product Share', ar: 'مشاركة المنتجات' },
  { id: 'marketing', en: 'Marketing', ar: 'التسويق' },
  { id: 'others', en: 'Custom', ar: 'مخصص' },
];

function mapFreeCategory(rawCategory?: string, isMarketing?: boolean): UnifiedTemplateCategory {
  const cat = (rawCategory || '').toLowerCase();
  if (isMarketing || cat === 'marketing' || cat === 'products') return 'marketing';
  if (cat === 'orders' || cat === 'order_updates') return 'order_updates';
  if (cat === 'payment' || cat === 'follow_ups' || cat === 'customer_follow_ups') {
    return 'customer_follow_ups';
  }
  return 'custom';
}

const STARTER_TEMPLATES_AR: Array<{
  id: string;
  title: string;
  category: string;
  language: 'ar' | 'en';
  content: string;
  is_marketing: boolean;
}> = [
  {
    id: 'starter-order-confirm',
    title: 'تأكيد الطلب عبر واتساب',
    category: 'orders',
    language: 'ar',
    content: 'مرحباً {{customer_name}} 👋\nتم تأكيد طلبك رقم {{order_number}} بقيمة {{order_total}} بنجاح.\nسنبلغك فور تجهيز الطلب وشحنه. شكراً لتسوقك معنا! 💚',
    is_marketing: false,
  },
  {
    id: 'starter-order-shipped',
    title: 'إشعار شحن الطلب',
    category: 'orders',
    language: 'ar',
    content: 'مرحباً {{customer_name}} 🚚\nتم شحن طلبك رقم {{order_number}} وهو الآن في طريقه إليك.\nرابط التتبع: {{tracking_url}}\nيسعدنا تواصلك معنا لأي استفسار!',
    is_marketing: false,
  },
  {
    id: 'starter-payment-reminder',
    title: 'تذكير بإتمام الدفع',
    category: 'payment',
    language: 'ar',
    content: 'مرحباً {{customer_name}} 👋\nتذكير لطيف بخصوص طلبك رقم {{order_number}} بقيمة {{order_total}}.\nيرجى إتمام الدفع لنتمكن من تجهيز وشحن طلبك مباشرة. 💚',
    is_marketing: false,
  },
  {
    id: 'starter-customer-followup',
    title: 'متابعة رضا العميل',
    category: 'follow_ups',
    language: 'ar',
    content: 'مرحباً {{customer_name}} ✨\nنأمل أن يكون طلبك رقم {{order_number}} قد نال إعجابك!\nيسعدنا سماع رأيك أو مساعدتك في أي وقت. 💚',
    is_marketing: false,
  },
];

const STARTER_TEMPLATES_EN: Array<{
  id: string;
  title: string;
  category: string;
  language: 'ar' | 'en';
  content: string;
  is_marketing: boolean;
}> = [
  {
    id: 'starter-order-confirm',
    title: 'Order Confirmation',
    category: 'orders',
    language: 'en',
    content: 'Hello {{customer_name}} 👋\nYour order {{order_number}} totaling {{order_total}} has been confirmed!\nWe will notify you as soon as it ships. Thank you for shopping with us! 💚',
    is_marketing: false,
  },
  {
    id: 'starter-order-shipped',
    title: 'Order Shipped Update',
    category: 'orders',
    language: 'en',
    content: 'Hello {{customer_name}} 🚚\nGreat news! Your order {{order_number}} has been shipped and is on its way.\nTracking link: {{tracking_url}}\nReply anytime if you need help!',
    is_marketing: false,
  },
  {
    id: 'starter-payment-reminder',
    title: 'Payment Reminder',
    category: 'payment',
    language: 'en',
    content: 'Hello {{customer_name}} 👋\nFriendly reminder regarding your order {{order_number}} totaling {{order_total}}.\nPlease complete payment so we can pack and ship your order right away. 💚',
    is_marketing: false,
  },
  {
    id: 'starter-customer-followup',
    title: 'Post-Delivery Follow-up',
    category: 'follow_ups',
    language: 'en',
    content: 'Hello {{customer_name}} ✨\nWe hope you love your recent order {{order_number}}!\nLet us know if you need anything else. 💚',
    is_marketing: false,
  },
];

export const WaCenterTemplatesTab: React.FC<Props> = ({
  isAr,
  storeName,
  templates,
  onCreate,
  onUpdate,
  onDelete,
  onUseTemplate,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('orders');
  const [language, setLanguage] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  const effectiveTemplates = useMemo<WaCenterTemplate[]>(() => {
    if (templates.length > 0) return templates;
    const starters = isAr ? STARTER_TEMPLATES_AR : STARTER_TEMPLATES_EN;
    return starters.map((s) => ({
      id: s.id,
      store_id: '',
      title: s.title,
      category: s.category,
      language: s.language,
      content: s.content,
      is_marketing: s.is_marketing,
      usage_count: 0,
      created_by: isAr ? 'قالب جاهز' : 'Starter Template',
      created_at: '',
      updated_at: '',
    }));
  }, [templates, isAr]);

  const templateMap = useMemo(() => {
    const map = new Map<string, WaCenterTemplate>();
    effectiveTemplates.forEach((t) => map.set(t.id, t));
    return map;
  }, [effectiveTemplates]);

  const unifiedTemplates = useMemo<UnifiedWhatsAppTemplate[]>(
    () =>
      effectiveTemplates.map((t) => ({
        id: t.id,
        title: t.title,
        content: t.content,
        category: mapFreeCategory(t.category, t.is_marketing),
        rawCategory: t.category,
        language: t.language,
        isMarketing: t.is_marketing,
        usageCount: t.usage_count,
        updatedAt: t.updated_at || t.created_at,
      })),
    [effectiveTemplates],
  );

  const sensitive = useMemo(() => detectSensitiveInfo(content), [content]);

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setCategory('orders');
    setLanguage(isAr ? 'ar' : 'en');
    setContent('');
    setModalOpen(true);
  };

  const openEdit = (tpl: WaCenterTemplate) => {
    setEditingId(tpl.id.startsWith('starter-') ? null : tpl.id);
    setTitle(tpl.title);
    setCategory(tpl.category || 'orders');
    setLanguage(tpl.language === 'en' ? 'en' : 'ar');
    setContent(tpl.content);
    setModalOpen(true);
  };

  const openDuplicate = (tpl: WaCenterTemplate) => {
    setEditingId(null);
    setTitle(`${tpl.title} (${isAr ? 'نسخة' : 'Copy'})`);
    setCategory(tpl.category || 'orders');
    setLanguage(tpl.language === 'en' ? 'en' : 'ar');
    setContent(tpl.content);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!title.trim() || !content.trim() || sensitive.hasSensitiveData || saving) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        language,
        content: content.trim(),
        is_marketing: category === 'marketing',
      };
      if (editingId) {
        await onUpdate(editingId, payload);
      } else {
        await onCreate(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <WhatsAppMessageTemplatesView
        isAr={isAr}
        storeName={storeName}
        templates={unifiedTemplates}
        onCreateNew={openCreate}
        onEdit={(uTpl) => {
          const orig = templateMap.get(uTpl.id);
          if (orig) openEdit(orig);
        }}
        onDuplicate={(uTpl) => {
          const orig = templateMap.get(uTpl.id);
          if (orig) openDuplicate(orig);
        }}
        onDelete={(uTpl) => {
          if (uTpl.id.startsWith('starter-')) return;
          void onDelete(uTpl.id);
        }}
        onOpenInWhatsApp={(uTpl) => {
          const orig = templateMap.get(uTpl.id);
          if (orig) {
            onUseTemplate(orig.id.startsWith('starter-') ? { ...orig, id: '' } : orig);
          }
        }}
      />

      <WaCenterDialog
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingId
            ? isAr
              ? 'تعديل قالب رسالة'
              : 'Edit Message Template'
            : isAr
            ? 'إنشاء قالب رسالة'
            : 'Create Message Template'
        }
        isAr={isAr}
        size="md"
      >
        <div className="space-y-3.5" dir={isAr ? 'rtl' : 'ltr'}>
          <div className="space-y-1">
            <label className="text-xs font-bold">{isAr ? 'عنوان القالب' : 'Template Title'}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isAr ? 'مثال: تأكيد الطلب' : 'e.g. Order Confirmation'}
              className="wac-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold">{isAr ? 'التصنيف' : 'Category'}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="wac-input"
              >
                {MODAL_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isAr ? c.ar : c.en}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold">{isAr ? 'اللغة' : 'Language'}</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'ar' | 'en')}
                className="wac-input"
              >
                <option value="ar">{isAr ? 'العربية' : 'Arabic'}</option>
                <option value="en">{isAr ? 'الإنجليزية' : 'English'}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold">{isAr ? 'نص القالب' : 'Template Content'}</label>
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="wac-input"
              placeholder={
                isAr
                  ? 'مرحبًا {{customer_name}}، شكرًا لطلبك رقم {{order_number}} بإجمالي {{order_total}}...'
                  : 'Hello {{customer_name}}, thank you for order {{order_number}} totaling {{order_total}}...'
              }
            />
            <div className="flex flex-wrap gap-1.5">
              {SUPPORTED_WHATSAPP_VARIABLES.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => setContent((prev) => `${prev}${prev ? ' ' : ''}${v.token}`)}
                  className="wac-pill-chip"
                >
                  {v.token}
                </button>
              ))}
            </div>
          </div>

          {sensitive.hasSensitiveData ? (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs font-bold text-rose-600 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'لا يُسمح بتضمين بيانات حساسة في القالب.'
                  : 'Sensitive information cannot be saved in templates.'}
              </span>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={!title.trim() || !content.trim() || sensitive.hasSensitiveData || saving}
              onClick={handleSave}
              className="wac-cta-wa px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
            >
              {saving
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'حفظ القالب'
                : 'Save Template'}
            </button>
          </div>
        </div>
      </WaCenterDialog>
    </div>
  );
};
