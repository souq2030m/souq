import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarClock,
  ChevronRight,
  Clock,
  Coins,
  FileText,
  Globe,
  MessageSquare,
  Save,
  Search,
  Send,
  ShoppingCart,
  Tag,
  Ticket,
  Trash2,
  Upload,
  Users,
  Zap,
} from 'lucide-react';
import {
  cancelScheduledSms,
  createSmsTemplate,
  measureSmsSegments,
  sendSmsMessages,
  type SmsMessageRecord,
  type SmsRecipientsSummary,
  type SmsTemplate,
} from '../../../services/smsCenterService';
import { SmsStatusBadge, SmsTypePill } from './SmsStatusBadge';

export interface SmsComposerSeed {
  phone?: string;
  customerName?: string;
  customerId?: string;
  body?: string;
  language?: 'ar' | 'en';
  messageType?: 'customer' | 'marketing';
  couponCode?: string;
  productName?: string;
}

interface Props {
  storeId: string;
  storeName: string;
  templates: SmsTemplate[];
  recipients: SmsRecipientsSummary | null;
  messages: SmsMessageRecord[];
  seed?: SmsComposerSeed | null;
  onClearSeed?: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

const VARIABLES = [
  '{Customer Name}',
  '{Store Name}',
  '{Order Number}',
  '{Coupon Code}',
  '{Product Name}',
  '{Product Link}',
];

export const SmsCustomerMessagesTab: React.FC<Props> = ({
  storeId,
  storeName,
  templates,
  recipients,
  messages,
  seed,
  onClearSeed,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [subTab, setSubTab] = useState<'send' | 'sent' | 'scheduled'>('send');
  const [body, setBody] = useState<string>(
    seed?.body ||
      (isAr
        ? `مرحباً {Customer Name}،\nاحصل على خصم خاص في طلبك القادم من {Store Name}!`
        : `Hi {Customer Name},\nGet 20% off on your next order from {Store Name}!\nShop now: {Product Link}`),
  );
  const [language, setLanguage] = useState<'ar' | 'en'>(seed?.language || (isAr ? 'ar' : 'en'));
  const [messageType, setMessageType] = useState<'customer' | 'marketing'>(
    seed?.messageType || 'customer',
  );
  const [sendMode, setSendMode] = useState<'now' | 'later'>('now');
  const [scheduledAt, setScheduledAt] = useState('');
  const [audienceMode, setAudienceMode] = useState<
    'all' | 'group' | 'custom' | 'single'
  >(seed?.phone ? 'single' : 'all');
  const [selectedGroup, setSelectedGroup] = useState<'vip' | 'repeat_buyers' | 'marketing_consented'>('vip');
  const [singlePhone, setSinglePhone] = useState(seed?.phone || '');
  const [singleName, setSingleName] = useState(seed?.customerName || '');
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [csvNumbers, setCsvNumbers] = useState('');
  const [couponCode, setCouponCode] = useState(seed?.couponCode || '');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [sending, setSending] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!seed) return;
    if (seed.body) setBody(seed.body);
    if (seed.language) setLanguage(seed.language);
    if (seed.messageType) setMessageType(seed.messageType);
    if (seed.phone) {
      setAudienceMode('single');
      setSinglePhone(seed.phone);
      setSingleName(seed.customerName || '');
    }
    if (seed.couponCode) setCouponCode(seed.couponCode);
    setSubTab('send');
    onClearSeed?.();
  }, [seed, onClearSeed]);

  const metrics = useMemo(() => measureSmsSegments(body), [body]);
  const counts = recipients?.counts ?? {
    total_customers: 0,
    valid_phone_customers: 0,
    vip_customers: 0,
    repeat_buyers: 0,
    marketing_consented: 0,
    opted_out: 0,
  };
  const costPerSms = recipients?.cost_per_sms_sar ?? 0.05;

  const estimatedRecipientCount = useMemo(() => {
    if (audienceMode === 'single') return singlePhone.trim() ? 1 : 0;
    if (audienceMode === 'all') return counts.valid_phone_customers;
    if (audienceMode === 'group') {
      if (selectedGroup === 'vip') return counts.vip_customers;
      if (selectedGroup === 'repeat_buyers') return counts.repeat_buyers;
      return counts.marketing_consented;
    }
    const csvLines = csvNumbers
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return selectedCustomerIds.length + csvLines.length;
  }, [audienceMode, counts, selectedGroup, singlePhone, selectedCustomerIds.length, csvNumbers]);

  const estimatedCost = useMemo(() => {
    const segs = Math.max(1, metrics.segments);
    const totalSms = Math.max(1, estimatedRecipientCount) * segs;
    return totalSms * costPerSms;
  }, [estimatedRecipientCount, metrics.segments, costPerSms]);

  const handleApplyTemplate = (tid: string) => {
    setSelectedTemplateId(tid);
    const tpl = templates.find((t) => t.id === tid);
    if (!tpl) return;
    const text = language === 'ar' ? tpl.body_ar || tpl.body_en : tpl.body_en || tpl.body_ar;
    setBody(text);
    if (tpl.category === 'marketing' || tpl.category === 'coupon') {
      setMessageType('marketing');
    }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const phones = content
        .split(/[\r\n,;]+/)
        .map((s) => s.replace(/["']/g, '').trim())
        .filter((s) => /\d{8,15}/.test(s.replace(/[^\d]/g, '')));
      setCsvNumbers(phones.join('\n'));
      setAudienceMode('custom');
      onToast(
        isAr
          ? `تم استيراد ${phones.length} رقم جوال من الملف.`
          : `Imported ${phones.length} phone numbers from CSV.`,
        'info',
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyQuickIdea = (idea: 'offer' | 'product' | 'stock' | 'coupon') => {
    const firstCoupon = recipients?.coupons?.[0]?.code || 'SAVE20';
    const firstProduct = recipients?.products?.[0];
    const prodName = firstProduct
      ? language === 'ar'
        ? firstProduct.name_ar || firstProduct.name
        : firstProduct.name
      : language === 'ar'
        ? 'منتجنا المميز'
        : 'Featured Product';
    setMessageType('marketing');
    if (idea === 'offer') {
      setCouponCode(firstCoupon);
      setBody(
        language === 'ar'
          ? `مرحباً {Customer Name}، عرض خاص لفترة محدودة في {Store Name}! استخدم الكود ${firstCoupon} واحصل على خصمك الآن.`
          : `Hi {Customer Name}, limited-time special offer at {Store Name}! Use code ${firstCoupon} on your next order.`,
      );
    } else if (idea === 'product') {
      setBody(
        language === 'ar'
          ? `مرحباً {Customer Name}، اكتشف ${prodName} الآن في {Store Name}: {Product Link}`
          : `Hi {Customer Name}, check out ${prodName} now at {Store Name}: {Product Link}`,
      );
    } else if (idea === 'stock') {
      setBody(
        language === 'ar'
          ? `مرحباً {Customer Name}، عاد ${prodName} للتوفر مجدداً في {Store Name}! اطلبه قبل نفاد الكمية: {Product Link}`
          : `Hi {Customer Name}, ${prodName} is back in stock at {Store Name}! Shop now: {Product Link}`,
      );
    } else {
      setCouponCode(firstCoupon);
      setBody(
        language === 'ar'
          ? `مرحباً {Customer Name}، هدية خصم خاصة من {Store Name}! استخدم الكوبون {Coupon Code} عند الدفع.`
          : `Hi {Customer Name}, here is a special coupon from {Store Name}! Apply code {Coupon Code} at checkout.`,
      );
    }
  };

  const handleSaveAsTemplate = async () => {
    if (!body.trim()) return;
    setSavingTemplate(true);
    try {
      const name = isAr
        ? `قالب محفوظ (${new Date().toLocaleDateString('ar-SA')})`
        : `Saved Template (${new Date().toLocaleDateString('en-US')})`;
      await createSmsTemplate(storeId, {
        name,
        name_ar: name,
        category: messageType === 'marketing' ? 'marketing' : 'customer',
        language,
        body_ar: language === 'ar' ? body : '',
        body_en: language === 'en' ? body : '',
      });
      await onRefresh();
      onToast(isAr ? 'تم حفظ الرسالة كقالب قابل لإعادة الاستخدام.' : 'Saved as reusable template.', 'success');
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل حفظ القالب.' : 'Failed to save template.'), 'error');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleSend = async () => {
    if (!body.trim()) {
      onToast(isAr ? 'يرجى كتابة نص الرسالة.' : 'Please enter a message body.', 'error');
      return;
    }
    if (sendMode === 'later' && !scheduledAt) {
      onToast(isAr ? 'يرجى تحديد وقت الجدولة.' : 'Please choose a schedule date and time.', 'error');
      return;
    }
    setSending(true);
    try {
      const audience_type =
        audienceMode === 'single'
          ? 'single'
          : audienceMode === 'all'
            ? 'all_customers'
            : audienceMode === 'group'
              ? selectedGroup
              : csvNumbers.trim()
                ? 'custom_numbers'
                : 'selected_customers';

      const res = await sendSmsMessages(storeId, {
        body,
        language,
        message_type: messageType,
        audience_type,
        phone: audienceMode === 'single' ? singlePhone : undefined,
        customer_name: audienceMode === 'single' ? singleName : undefined,
        customer_ids: audienceMode === 'custom' ? selectedCustomerIds : undefined,
        csv_numbers: audienceMode === 'custom' ? csvNumbers : undefined,
        coupon_code: couponCode || undefined,
        template_id: selectedTemplateId || undefined,
        scheduled_at: sendMode === 'later' ? scheduledAt : null,
      });

      await onRefresh();
      const s = res.summary;
      if (s.not_configured > 0) {
        onToast(
          isAr
            ? `لم يتم الإرسال: مزود الرسائل غير متصل (${s.not_configured} رسالة). يرجى ضبط المزود من الإعدادات.`
            : `Not sent: SMS provider is not configured (${s.not_configured}). Configure a provider in SMS Settings.`,
          'info',
        );
      } else if (s.scheduled > 0) {
        onToast(
          isAr ? `تمت جدولة ${s.scheduled} رسالة بنجاح.` : `Scheduled ${s.scheduled} SMS message(s).`,
          'success',
        );
      } else if (s.sent > 0) {
        onToast(
          isAr
            ? `تم إرسال ${s.sent} رسالة للمزود${s.blocked > 0 ? ` (محجوبة: ${s.blocked})` : ''}${s.failed > 0 ? ` (فشلت: ${s.failed})` : ''}.`
            : `Sent ${s.sent} SMS to provider${s.blocked > 0 ? ` (${s.blocked} blocked)` : ''}${s.failed > 0 ? ` (${s.failed} failed)` : ''}.`,
          'success',
        );
      } else {
        const firstErr = res.messages?.[0]?.error_message;
        onToast(
          firstErr ||
            (isAr
              ? `تعذّر الإرسال (محجوبة: ${s.blocked} · فشلت: ${s.failed}).`
              : `No SMS delivered to provider (${s.blocked} blocked, ${s.failed} failed).`),
          'error',
        );
      }
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل إرسال الرسالة.' : 'Failed to send SMS.'), 'error');
    } finally {
      setSending(false);
    }
  };

  const handleCancelScheduled = async (mid: string) => {
    try {
      await cancelScheduledSms(storeId, mid);
      await onRefresh();
      onToast(isAr ? 'تم إلغاء الرسالة المجدولة.' : 'Scheduled message cancelled.', 'success');
    } catch {
      onToast(isAr ? 'فشل إلغاء الرسالة.' : 'Failed to cancel scheduled SMS.', 'error');
    }
  };

  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      if (subTab === 'scheduled' && m.status !== 'scheduled') return false;
      if (subTab === 'sent' && statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.body.toLowerCase().includes(q) ||
          m.recipient_phone.toLowerCase().includes(q) ||
          (m.customer_name || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [messages, subTab, statusFilter, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Top 3 Sub-tabs matching Customer Messages design */}
      <div className="grid grid-cols-3 gap-3 max-w-2xl">
        <button
          type="button"
          data-active={subTab === 'send'}
          onClick={() => setSubTab('send')}
          className="smsc-subtab"
        >
          <Send className="w-4 h-4" />
          <span>{isAr ? 'إرسال رسالة' : 'Send Message'}</span>
        </button>
        <button
          type="button"
          data-active={subTab === 'sent'}
          onClick={() => setSubTab('sent')}
          className="smsc-subtab"
        >
          <Clock className="w-4 h-4" />
          <span>{isAr ? 'الرسائل المرسلة' : 'Sent Messages'}</span>
        </button>
        <button
          type="button"
          data-active={subTab === 'scheduled'}
          onClick={() => setSubTab('scheduled')}
          className="smsc-subtab"
        >
          <CalendarClock className="w-4 h-4" />
          <span>{isAr ? 'المجدولة' : 'Scheduled'}</span>
        </button>
      </div>

      {subTab === 'send' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Compose Message */}
          <div className="lg:col-span-7 space-y-4">
            <div className="smsc-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-black">
                    {isAr ? 'كتابة الرسالة' : 'Compose Message'}
                  </h3>
                </div>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleApplyTemplate(e.target.value)}
                  className="smsc-input !w-auto !py-1.5 text-xs font-bold"
                >
                  <option value="">{isAr ? 'استخدام قالب...' : 'Use Template...'}</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {isAr ? t.name_ar || t.name : t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative">
                <textarea
                  rows={5}
                  dir={language === 'ar' ? 'rtl' : 'ltr'}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اكتب رسالتك هنا بالعربية أو الإنجليزية...'
                      : 'Write your SMS message in English or Arabic...'
                  }
                  className="smsc-input text-sm leading-relaxed pb-7"
                />
                <span
                  className="absolute bottom-2.5 end-3 text-[11px] font-bold"
                  style={{ color: 'var(--smsc-muted)' }}
                >
                  {metrics.characters} / {metrics.limitForCurrent} ({metrics.encoding})
                </span>
              </div>

              {/* Insert Variable Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold me-1" style={{ color: 'var(--smsc-muted)' }}>
                  {isAr ? 'إدراج متغير:' : 'Insert Variable:'}
                </span>
                {VARIABLES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setBody((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${v}`)}
                    className="smsc-var-chip"
                  >
                    {v}
                  </button>
                ))}
              </div>

              {/* Language + SMS Count + Estimated Cost */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  className="rounded-xl p-3"
                  style={{ background: 'var(--smsc-surface-2)', border: '1px solid var(--smsc-border)' }}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold mb-1.5" style={{ color: 'var(--smsc-muted)' }}>
                    <Globe className="w-3.5 h-3.5" />
                    <span>{isAr ? 'لغة الرسالة' : 'Message Language'}</span>
                  </div>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'ar' | 'en')}
                    className="smsc-input !py-1.5 text-xs font-bold"
                  >
                    <option value="ar">{isAr ? 'العربية' : 'Arabic'}</option>
                    <option value="en">{isAr ? 'الإنجليزية' : 'English'}</option>
                  </select>
                </div>

                <div
                  className="rounded-xl p-3 flex flex-col justify-center"
                  style={{ background: 'var(--smsc-surface-2)', border: '1px solid var(--smsc-border)' }}
                >
                  <span className="text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
                    {isAr ? 'عدد أجزاء الرسالة' : 'SMS Count'}
                  </span>
                  <p className="text-base font-black mt-1">
                    {Math.max(1, metrics.segments)} {isAr ? 'رسالة' : 'SMS'}
                    {estimatedRecipientCount > 1
                      ? ` × ${estimatedRecipientCount}`
                      : ''}
                  </p>
                </div>

                <div
                  className="rounded-xl p-3 flex flex-col justify-center"
                  style={{ background: 'var(--smsc-surface-2)', border: '1px solid var(--smsc-border)' }}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--smsc-muted)' }}>
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                    <span>{isAr ? 'التكلفة التقديرية' : 'Estimated Cost'}</span>
                  </div>
                  <p className="text-base font-black mt-1">
                    {isAr
                      ? `${estimatedCost.toFixed(2)} ر.س`
                      : `SAR ${estimatedCost.toFixed(2)}`}
                  </p>
                </div>
              </div>

              {/* Message Purpose + Coupon */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold block mb-1.5">
                    {isAr ? 'تصنيف الرسالة' : 'Message Category'}
                  </label>
                  <select
                    value={messageType}
                    onChange={(e) => setMessageType(e.target.value as 'customer' | 'marketing')}
                    className="smsc-input text-xs font-bold"
                  >
                    <option value="customer">
                      {isAr ? 'خدمة عملاء / تواصل مباشر' : 'Customer Service / Direct'}
                    </option>
                    <option value="marketing">
                      {isAr
                        ? 'ترويجية / تسويقية (تتطلب موافقة العميل)'
                        : 'Promotional / Marketing (Consent Enforced)'}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold block mb-1.5">
                    {isAr ? 'كوبون الخصم (اختياري)' : 'Coupon Code (Optional)'}
                  </label>
                  <select
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    className="smsc-input text-xs font-bold"
                  >
                    <option value="">{isAr ? 'بدون كوبون' : 'No coupon'}</option>
                    {(recipients?.coupons || []).map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.code} ({c.value}
                        {c.type === 'percentage' ? '%' : ' SAR'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Send Time */}
              <div
                className="rounded-xl p-3.5 space-y-2.5"
                style={{ background: 'var(--smsc-surface-2)', border: '1px solid var(--smsc-border)' }}
              >
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-xs font-bold inline-flex items-center gap-1.5">
                    <CalendarClock className="w-4 h-4 text-teal-500" />
                    {isAr ? 'وقت الإرسال:' : 'Send Time:'}
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="radio"
                      name="smsc-send-mode"
                      checked={sendMode === 'now'}
                      onChange={() => setSendMode('now')}
                      className="accent-teal-600"
                    />
                    {isAr ? 'إرسال الآن' : 'Send Now'}
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="radio"
                      name="smsc-send-mode"
                      checked={sendMode === 'later'}
                      onChange={() => setSendMode('later')}
                      className="accent-teal-600"
                    />
                    {isAr ? 'جدولة لاحقاً' : 'Schedule for Later'}
                  </label>
                </div>
                {sendMode === 'later' ? (
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="smsc-input text-xs max-w-xs"
                  />
                ) : null}
              </div>

              {/* Actions: Save as Template + Gold Send Message */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSaveAsTemplate}
                  disabled={savingTemplate || !body.trim()}
                  className="px-4 py-3 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    background: 'var(--smsc-surface)',
                    borderColor: 'var(--smsc-border)',
                    color: 'var(--smsc-text)',
                  }}
                >
                  <Save className="w-4 h-4" />
                  <span>{isAr ? 'حفظ كقالب' : 'Save as Template'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={sending || !body.trim()}
                  className="smsc-btn-gold px-4 py-3 rounded-xl text-xs inline-flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {sending
                      ? isAr
                        ? 'جاري الإرسال...'
                        : 'Sending...'
                      : sendMode === 'later'
                        ? isAr
                          ? 'جدولة الرسالة'
                          : 'Schedule Message'
                        : isAr
                          ? 'إرسال الرسالة'
                          : 'Send Message'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Select Recipients + Quick Campaign Ideas */}
          <div className="lg:col-span-5 space-y-4">
            <div className="smsc-card p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-black">
                  {isAr ? 'اختيار المستلمين' : 'Select Recipients'}
                </h3>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                <input
                  type="radio"
                  name="smsc-aud"
                  checked={audienceMode === 'all'}
                  onChange={() => setAudienceMode('all')}
                  className="accent-teal-600"
                />
                <span>
                  {isAr
                    ? `جميع العملاء (${counts.valid_phone_customers})`
                    : `All Customers (${counts.valid_phone_customers})`}
                </span>
              </label>

              <div className="space-y-2">
                <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                  <input
                    type="radio"
                    name="smsc-aud"
                    checked={audienceMode === 'group'}
                    onChange={() => setAudienceMode('group')}
                    className="accent-teal-600"
                  />
                  <span>{isAr ? 'مجموعة محددة' : 'Selected Group'}</span>
                </label>
                {audienceMode === 'group' ? (
                  <select
                    value={selectedGroup}
                    onChange={(e) => setSelectedGroup(e.target.value as any)}
                    className="smsc-input text-xs font-bold"
                  >
                    <option value="vip">
                      {isAr
                        ? `عملاء VIP (${counts.vip_customers})`
                        : `VIP Customers (${counts.vip_customers})`}
                    </option>
                    <option value="repeat_buyers">
                      {isAr
                        ? `المشترون المتكررون (${counts.repeat_buyers})`
                        : `Repeat Buyers (${counts.repeat_buyers})`}
                    </option>
                    <option value="marketing_consented">
                      {isAr
                        ? `الموافقون على التسويق (${counts.marketing_consented})`
                        : `Marketing Consented (${counts.marketing_consented})`}
                    </option>
                  </select>
                ) : null}
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                  <input
                    type="radio"
                    name="smsc-aud"
                    checked={audienceMode === 'single'}
                    onChange={() => setAudienceMode('single')}
                    className="accent-teal-600"
                  />
                  <span>{isAr ? 'عميل فردي / رقم محدد' : 'Single Customer / Phone'}</span>
                </label>
                {audienceMode === 'single' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="tel"
                      dir="ltr"
                      value={singlePhone}
                      onChange={(e) => setSinglePhone(e.target.value)}
                      placeholder="+9665XXXXXXXX"
                      className="smsc-input text-xs"
                    />
                    <input
                      type="text"
                      value={singleName}
                      onChange={(e) => setSingleName(e.target.value)}
                      placeholder={isAr ? 'اسم العميل (اختياري)' : 'Customer name (optional)'}
                      className="smsc-input text-xs"
                    />
                  </div>
                ) : null}
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                  <input
                    type="radio"
                    name="smsc-aud"
                    checked={audienceMode === 'custom'}
                    onChange={() => setAudienceMode('custom')}
                    className="accent-teal-600"
                  />
                  <span>{isAr ? 'تحديد مخصص / رفع CSV' : 'Custom Selection / CSV Upload'}</span>
                </label>

                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => csvInputRef.current?.click()}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-dashed text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  style={{ borderColor: 'var(--smsc-border)', background: 'var(--smsc-surface-2)' }}
                >
                  <Upload className="w-4 h-4 text-teal-500" />
                  <span>{isAr ? 'رفع ملف أرقام الجوال (CSV)' : 'Upload Phone Numbers (CSV)'}</span>
                </button>

                {audienceMode === 'custom' ? (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      dir="ltr"
                      value={csvNumbers}
                      onChange={(e) => setCsvNumbers(e.target.value)}
                      placeholder="+966551234567&#10;+966509876543"
                      className="smsc-input text-xs font-mono"
                    />
                    {(recipients?.customers || []).length > 0 ? (
                      <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-xl border" style={{ borderColor: 'var(--smsc-border)' }}>
                        {(recipients?.customers || []).slice(0, 40).map((c) => {
                          if (!c.valid_phone) return null;
                          const checked = selectedCustomerIds.includes(c.id);
                          return (
                            <label key={c.id} className="flex items-center justify-between text-xs py-1 px-1.5 rounded hover:bg-black/5 cursor-pointer">
                              <span className="inline-flex items-center gap-2 truncate">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedCustomerIds((prev) =>
                                      checked ? prev.filter((id) => id !== c.id) : [...prev, c.id],
                                    )
                                  }
                                  className="accent-teal-600"
                                />
                                <span className="truncate font-semibold">{c.name}</span>
                              </span>
                              <span className="font-mono text-[11px]" dir="ltr" style={{ color: 'var(--smsc-muted)' }}>
                                {c.phone_e164}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="text-[11px] pt-2 border-t flex items-center justify-between" style={{ borderColor: 'var(--smsc-border)', color: 'var(--smsc-muted)' }}>
                <span>
                  {isAr ? `مستبعدون (Opt-Out): ${counts.opted_out}` : `Opted-out excluded: ${counts.opted_out}`}
                </span>
                <span className="font-bold">
                  {isAr ? `المستلمون المستهدفون: ${estimatedRecipientCount}` : `Targeted: ${estimatedRecipientCount}`}
                </span>
              </div>
            </div>

            {/* Quick Campaign Ideas (matches Customer Messages design) */}
            <div className="smsc-card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-black">
                  {isAr ? 'أفكار حملات سريعة' : 'Quick Campaign Ideas'}
                </h3>
              </div>

              {[
                {
                  key: 'offer' as const,
                  icon: Tag,
                  color: 'text-teal-500 bg-teal-500/15',
                  en: 'Send a Special Offer',
                  ar: 'إرسال عرض خاص',
                  subEn: 'Share a discount or limited-time deal',
                  subAr: 'شارك خصماً أو عرضاً لفترة محدودة',
                },
                {
                  key: 'product' as const,
                  icon: ShoppingCart,
                  color: 'text-sky-500 bg-sky-500/15',
                  en: 'Promote a Product',
                  ar: 'الترويج لمنتج',
                  subEn: 'Send a product link to your customers',
                  subAr: 'أرسل رابط منتج لعملائك مباشرة',
                },
                {
                  key: 'stock' as const,
                  icon: Bell,
                  color: 'text-amber-500 bg-amber-500/15',
                  en: 'Back in Stock Alert',
                  ar: 'تنبيه توفر منتج',
                  subEn: 'Notify customers when a product is available',
                  subAr: 'أشعر العملاء فور عودة المنتج للمخزون',
                },
                {
                  key: 'coupon' as const,
                  icon: Ticket,
                  color: 'text-purple-500 bg-purple-500/15',
                  en: 'Send a Coupon',
                  ar: 'إرسال كوبون خصم',
                  subEn: 'Share a coupon code to boost sales',
                  subAr: 'شارك كود خصم لزيادة المبيعات',
                },
              ].map((idea) => {
                const Icon = idea.icon;
                return (
                  <button
                    key={idea.key}
                    type="button"
                    onClick={() => applyQuickIdea(idea.key)}
                    className="smsc-quick-tile w-full justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${idea.color}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{isAr ? idea.ar : idea.en}</p>
                        <p className="text-[11px] truncate" style={{ color: 'var(--smsc-muted)' }}>
                          {isAr ? idea.subAr : idea.subEn}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className={`w-4 h-4 shrink-0 opacity-50 ${isAr ? 'rotate-180' : ''}`} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Sent Messages & Scheduled Messages Table */
        <div className="smsc-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 opacity-50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAr ? 'بحث بالرقم أو الاسم أو نص الرسالة...' : 'Search by phone, name, or message...'}
                className="smsc-input !ps-9 text-xs"
              />
            </div>
            {subTab === 'sent' ? (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="smsc-input !w-auto text-xs font-bold"
              >
                <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
                <option value="delivered">{isAr ? 'تم التسليم' : 'Delivered'}</option>
                <option value="sent">{isAr ? 'مرسلة' : 'Sent'}</option>
                <option value="failed">{isAr ? 'فشل الإرسال' : 'Failed'}</option>
                <option value="blocked">{isAr ? 'محجوبة' : 'Blocked'}</option>
                <option value="not_configured">{isAr ? 'المزود غير متصل' : 'Not Configured'}</option>
              </select>
            ) : null}
          </div>

          {filteredMessages.length === 0 ? (
            <div className="p-10 text-center text-xs" style={{ color: 'var(--smsc-muted)' }}>
              <FileText className="w-8 h-8 mx-auto opacity-40 mb-2" />
              {subTab === 'scheduled'
                ? isAr
                  ? 'لا توجد رسائل مجدولة حالياً.'
                  : 'No scheduled SMS messages.'
                : isAr
                  ? 'لا توجد رسائل مطابقة للبحث.'
                  : 'No matching SMS records found.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--smsc-border)', color: 'var(--smsc-muted)' }}>
                    <th className="py-2.5 px-2 text-start font-bold">{isAr ? 'المستلم' : 'Recipient'}</th>
                    <th className="py-2.5 px-2 text-start font-bold">{isAr ? 'الرسالة' : 'Message'}</th>
                    <th className="py-2.5 px-2 text-start font-bold">{isAr ? 'النوع' : 'Type'}</th>
                    <th className="py-2.5 px-2 text-start font-bold">{isAr ? 'الأجزاء' : 'Parts'}</th>
                    <th className="py-2.5 px-2 text-start font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="py-2.5 px-2 text-start font-bold">{isAr ? 'التاريخ' : 'Date'}</th>
                    {subTab === 'scheduled' ? (
                      <th className="py-2.5 px-2 text-end font-bold">{isAr ? 'إجراء' : 'Action'}</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--smsc-border)' }}>
                  {filteredMessages.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <p className="font-bold">{m.customer_name || '—'}</p>
                        <p className="font-mono text-[11px]" dir="ltr" style={{ color: 'var(--smsc-muted)' }}>
                          {m.recipient_phone}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 max-w-[300px]">
                        <p className="line-clamp-2">{m.body}</p>
                        {m.error_message ? (
                          <p className="text-[11px] text-rose-500 mt-0.5">{m.error_message}</p>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-2">
                        <SmsTypePill type={m.message_type} isAr={isAr} />
                      </td>
                      <td className="py-2.5 px-2">{m.segments}</td>
                      <td className="py-2.5 px-2">
                        <SmsStatusBadge status={m.status} isAr={isAr} />
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap" style={{ color: 'var(--smsc-muted)' }}>
                        {(m.scheduled_at || m.created_at || '').slice(0, 16).replace('T', ' ')}
                      </td>
                      {subTab === 'scheduled' ? (
                        <td className="py-2.5 px-2 text-end">
                          <button
                            type="button"
                            onClick={() => handleCancelScheduled(m.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            title={isAr ? 'إلغاء الجدولة' : 'Cancel'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
