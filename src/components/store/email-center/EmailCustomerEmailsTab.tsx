import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bold,
  Clock,
  Code2,
  Eye,
  FilePlus2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Mail,
  PenSquare,
  Send,
  Tag,
  Underline,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  createEmailTemplate,
  EMAIL_DYNAMIC_VARIABLES,
  parseCsvEmails,
  sendCustomerEmails,
  type EmailCenterTab,
  type EmailMessageRecord,
  type EmailPublicSettings,
  type EmailRecipientsSummary,
  type EmailTemplate,
} from '../../../services/emailCenterService';
import { EmailBrandedPreview, EmailStatusBadge } from './EmailStatusBadge';

export interface EmailComposerSeed {
  subject?: string;
  body?: string;
  language?: 'ar' | 'en';
  emailType?: 'customer' | 'marketing';
  recipientEmail?: string;
  customerName?: string;
}

interface Props {
  storeId: string;
  storeName: string;
  recipients: EmailRecipientsSummary | null;
  messages: EmailMessageRecord[];
  templates: EmailTemplate[];
  settings: EmailPublicSettings | null;
  seed: EmailComposerSeed | null;
  onClearSeed: () => void;
  onNavigateTab: (tab: EmailCenterTab) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

export const EmailCustomerEmailsTab: React.FC<Props> = ({
  storeId,
  storeName,
  recipients,
  messages,
  settings,
  seed,
  onClearSeed,
  onNavigateTab,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [language, setLanguage] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const [emailType, setEmailType] = useState<'customer' | 'marketing'>('marketing');
  const [recipientMode, setRecipientMode] = useState<'all' | 'segment' | 'custom'>('all');
  const [segment, setSegment] = useState<'vip' | 'repeat' | 'new' | 'consented'>('vip');
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [customEmailsInput, setCustomEmailsInput] = useState('');
  const [csvEmails, setCsvEmails] = useState<Array<{ email: string; name: string }>>([]);
  const [selectedCoupon, setSelectedCoupon] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingTpl, setSavingTpl] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const numFmt = isAr ? 'ar-SA' : 'en-US';

  useEffect(() => {
    if (!seed) return;
    if (seed.subject) setSubject(seed.subject);
    if (seed.body) setBody(seed.body);
    if (seed.language) setLanguage(seed.language);
    if (seed.emailType) setEmailType(seed.emailType);
    if (seed.recipientEmail) {
      setRecipientMode('custom');
      setCustomEmailsInput(seed.recipientEmail);
    }
    onClearSeed();
  }, [seed, onClearSeed]);

  const counts = recipients?.counts ?? {
    total_customers: 0,
    valid_email_customers: 0,
    vip_customers: 0,
    repeat_buyers: 0,
    new_customers: 0,
    marketing_consented: 0,
    unsubscribed: 0,
    customer_emails_sent: 0,
    recipients_reached: 0,
  };
  const customers = recipients?.customers ?? [];
  const coupons = recipients?.coupons ?? [];
  const products = recipients?.products ?? [];

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return customers
      .filter((c) => c.valid_email)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q))
      .slice(0, 40);
  }, [customers, customerSearch]);

  const reachPct =
    counts.valid_email_customers > 0
      ? Math.min(100, Number(((counts.recipients_reached / counts.valid_email_customers) * 100).toFixed(1)))
      : 0;

  const insertAtCursor = (snippet: string) => {
    const el = bodyRef.current;
    if (!el) {
      setBody((prev) => `${prev}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + snippet + body.slice(end);
    setBody(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsvEmails(String(reader.result || ''));
      setCsvEmails(parsed);
      setRecipientMode('custom');
      onToast(
        isAr
          ? `تم استيراد ${parsed.length} بريد إلكتروني صالح من الملف.`
          : `Imported ${parsed.length} valid email addresses from CSV.`,
        parsed.length > 0 ? 'success' : 'error',
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toggleCustomerId = (id: string) => {
    setSelectedCustomerIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSaveAsTemplate = async () => {
    if (!subject.trim() || !body.trim()) {
      onToast(isAr ? 'أدخل العنوان ونص الرسالة أولاً.' : 'Enter subject and message body first.', 'error');
      return;
    }
    setSavingTpl(true);
    try {
      await createEmailTemplate(storeId, {
        name: subject.trim().slice(0, 80),
        category: emailType === 'marketing' ? 'marketing' : 'customer',
        language,
        subject_ar: language === 'ar' ? subject.trim() : '',
        subject_en: language === 'en' ? subject.trim() : '',
        body_ar: language === 'ar' ? body.trim() : '',
        body_en: language === 'en' ? body.trim() : '',
        show_store_branding: true,
      });
      onToast(isAr ? 'تم حفظ الرسالة كقالب جاهز.' : 'Saved as reusable email template.', 'success');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذر حفظ القالب.' : 'Failed to save template.'), 'error');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleSend = async () => {
    if (!subject.trim() || !body.trim()) {
      onToast(isAr ? 'العنوان ونص الرسالة مطلوبان.' : 'Subject and message body are required.', 'error');
      return;
    }

    const manualList = customEmailsInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((email) => ({ email }));
    const mergedCustom = [...manualList, ...csvEmails];

    if (recipientMode === 'custom' && selectedCustomerIds.length === 0 && mergedCustom.length === 0) {
      onToast(
        isAr ? 'اختر عملاء أو أدخل بريد إلكتروني واحد على الأقل.' : 'Select customers or enter at least one email address.',
        'error',
      );
      return;
    }

    setSending(true);
    try {
      const res = await sendCustomerEmails(storeId, {
        subject: subject.trim(),
        body: body.trim(),
        language,
        email_type: emailType,
        recipient_mode: recipientMode,
        segment: recipientMode === 'segment' ? segment : undefined,
        customer_ids: recipientMode === 'custom' ? selectedCustomerIds : undefined,
        custom_emails: recipientMode === 'custom' ? mergedCustom : undefined,
        coupon_code: selectedCoupon || undefined,
        product_name: selectedProduct || undefined,
        scheduled_at: scheduledAt ? scheduledAt.replace('T', ' ') + ':00' : null,
      });
      const s = res.summary;
      if (s.not_configured > 0 && s.sent === 0 && s.scheduled === 0) {
        onToast(
          isAr
            ? 'لم يتم الإرسال: مزود البريد غير مُعدّ في الإعدادات.'
            : 'Not sent: Configure a real Email Service Provider in Settings first.',
          'error',
        );
      } else {
        onToast(
          isAr
            ? `تمت المعالجة — مرسل: ${s.sent} | مجدول: ${s.scheduled} | محظور: ${s.blocked} | فشل: ${s.failed}`
            : `Processed — Sent: ${s.sent} | Scheduled: ${s.scheduled} | Blocked: ${s.blocked} | Failed: ${s.failed}`,
          s.sent > 0 || s.scheduled > 0 ? 'success' : 'info',
        );
      }
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل إرسال البريد.' : 'Failed to send emails.'), 'error');
    } finally {
      setSending(false);
    }
  };

  const recentCustomerMessages = messages
    .filter((m) => m.email_type === 'customer' || m.email_type === 'marketing')
    .slice(0, 6);

  return (
    <div className="space-y-5">
      {/* 3 KPI Cards matching Customer Emails mockup */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-cyan-500/15 text-cyan-500">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'إجمالي العملاء' : 'Total Customers'}
            </div>
            <div className="text-2xl font-black mt-1">
              {counts.total_customers.toLocaleString(numFmt)}
            </div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-teal-500/15 text-teal-500">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'الرسائل المرسلة' : 'Emails Sent'}
            </div>
            <div className="text-2xl font-black mt-1">
              {counts.customer_emails_sent.toLocaleString(numFmt)}
            </div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-emerald-500/15 text-emerald-500">
            <UserCheck className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'المستلمون الذين تم الوصول إليهم' : 'Recipients Reached'}
            </div>
            <div className="flex items-baseline justify-between mt-1">
              <div className="text-2xl font-black">
                {counts.recipients_reached.toLocaleString(numFmt)}
              </div>
              <span className="text-xs font-extrabold text-teal-500">{reachPct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Compose Email */}
        <div className="emc-card p-5 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PenSquare className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">{isAr ? 'إنشاء رسالة بريد' : 'Compose Email'}</h2>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={emailType}
                onChange={(e) => setEmailType(e.target.value as 'customer' | 'marketing')}
                className="emc-input !w-auto !py-1 !px-2.5 text-xs font-bold cursor-pointer"
              >
                <option value="marketing">{isAr ? 'تسويقي (يتطلب موافقة)' : 'Marketing (Consent Checked)'}</option>
                <option value="customer">{isAr ? 'خدمي / تحديث مهم' : 'Transactional / Service'}</option>
              </select>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'ar' | 'en')}
                className="emc-input !w-auto !py-1 !px-2.5 text-xs font-bold cursor-pointer"
              >
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              {isAr ? 'العنوان *' : 'Subject *'}
            </label>
            <input
              type="text"
              className="emc-input"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={isAr ? 'عرض خاص لك من متجرنا' : 'Special Offer for You'}
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              {isAr ? 'الرسالة *' : 'Message *'}
            </label>

            {/* Formatting & Variable Toolbar */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-t-xl border border-b-0"
              style={{ borderColor: 'var(--emc-border)', background: 'var(--emc-surface-2)' }}
            >
              <div className="flex items-center gap-1">
                {[
                  { icon: Bold, wrap: '**text**', title: 'Bold' },
                  { icon: Italic, wrap: '_text_', title: 'Italic' },
                  { icon: Underline, wrap: '__text__', title: 'Underline' },
                  { icon: List, wrap: '\n- ', title: 'Bullet list' },
                  { icon: ListOrdered, wrap: '\n1. ', title: 'Numbered list' },
                  { icon: Link2, wrap: ' {{Store Link}} ', title: 'Store Link' },
                  { icon: Code2, wrap: ' {{Coupon Code}} ', title: 'Coupon Code' },
                ].map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.title}
                      type="button"
                      onClick={() => insertAtCursor(tool.wrap)}
                      className="p-1.5 rounded-lg hover:bg-teal-500/15 cursor-pointer"
                      title={tool.title}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) insertAtCursor(e.target.value);
                }}
                className="bg-transparent text-xs font-bold outline-none cursor-pointer text-teal-500"
              >
                <option value="">{isAr ? '+ إضافة متغير' : '+ Add Variable'}</option>
                {EMAIL_DYNAMIC_VARIABLES.map((v) => (
                  <option key={v.token} value={v.token}>
                    {isAr ? v.ar : v.en} ({v.token})
                  </option>
                ))}
              </select>
            </div>

            <textarea
              ref={bodyRef}
              rows={8}
              className="emc-input !rounded-t-none"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                isAr
                  ? 'مرحباً {{Customer Name}}،\n\nيسعدنا مشاركتك أحدث عروضنا الحصرية في {{Store Name}}...'
                  : 'Hi {{Customer Name}},\n\nWe are excited to share our latest exclusive offers at {{Store Name}}...'
              }
            />
          </div>

          {/* Quick Store Catalog Inserts (Coupons, Products, Schedule) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--emc-muted)' }}>
                <Tag className="w-3 h-3 inline me-1" />
                {isAr ? 'إدراج كوبون متجر' : 'Store Coupon'}
              </label>
              <select
                value={selectedCoupon}
                onChange={(e) => {
                  setSelectedCoupon(e.target.value);
                  if (e.target.value) insertAtCursor(` ${e.target.value} `);
                }}
                className="emc-input !py-1.5 text-xs"
              >
                <option value="">{isAr ? 'اختر كوبون...' : 'Select coupon...'}</option>
                {coupons.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--emc-muted)' }}>
                {isAr ? 'إدراج منتج' : 'Store Product'}
              </label>
              <select
                value={selectedProduct}
                onChange={(e) => {
                  setSelectedProduct(e.target.value);
                  if (e.target.value) insertAtCursor(` ${e.target.value} `);
                }}
                className="emc-input !py-1.5 text-xs"
              >
                <option value="">{isAr ? 'اختر منتجاً...' : 'Select product...'}</option>
                {products.map((p) => (
                  <option key={p.id} value={isAr ? p.name_ar : p.name}>
                    {isAr ? p.name_ar : p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--emc-muted)' }}>
                <Clock className="w-3 h-3 inline me-1" />
                {isAr ? 'جدولة الإرسال (اختياري)' : 'Schedule (Optional)'}
              </label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="emc-input !py-1.5 text-xs"
              />
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--emc-border)' }}>
            <button
              type="button"
              onClick={() => void handleSaveAsTemplate()}
              disabled={savingTpl}
              className="emc-btn-secondary px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{savingTpl ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ كقالب' : 'Save as Template'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="emc-btn-secondary px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{isAr ? 'معاينة' : 'Preview'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={sending}
                className="emc-btn-primary px-5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {sending
                    ? isAr
                      ? 'جاري الإرسال...'
                      : 'Sending...'
                    : scheduledAt
                      ? isAr
                        ? 'جدولة البريد'
                        : 'Schedule Email'
                      : isAr
                        ? 'إرسال البريد'
                        : 'Send Email'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Select Recipients + Recent Emails */}
        <div className="lg:col-span-5 space-y-5">
          <div className="emc-card p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">{isAr ? 'تحديد المستلمين' : 'Select Recipients'}</h2>
            </div>

            {/* Option 1: All Customers */}
            <label
              className="flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer"
              style={{
                borderColor: recipientMode === 'all' ? 'var(--emc-brand)' : 'var(--emc-border)',
                background: recipientMode === 'all' ? 'var(--emc-teal-soft)' : 'transparent',
              }}
            >
              <div className="flex items-center gap-2.5 text-xs font-extrabold">
                <input
                  type="radio"
                  name="emcRecMode"
                  checked={recipientMode === 'all'}
                  onChange={() => setRecipientMode('all')}
                />
                <span>
                  {isAr ? 'جميع العملاء' : 'All Customers'} ({counts.valid_email_customers.toLocaleString(numFmt)})
                </span>
              </div>
            </label>

            {/* Option 2: Customer Segment */}
            <div
              className="p-3 rounded-xl border space-y-2.5"
              style={{
                borderColor: recipientMode === 'segment' ? 'var(--emc-brand)' : 'var(--emc-border)',
                background: recipientMode === 'segment' ? 'var(--emc-teal-soft)' : 'transparent',
              }}
            >
              <label className="flex items-center gap-2.5 text-xs font-extrabold cursor-pointer">
                <input
                  type="radio"
                  name="emcRecMode"
                  checked={recipientMode === 'segment'}
                  onChange={() => setRecipientMode('segment')}
                />
                <span>{isAr ? 'شريحة عملاء' : 'Customer Segment'}</span>
              </label>
              <select
                value={segment}
                onChange={(e) => {
                  setRecipientMode('segment');
                  setSegment(e.target.value as 'vip' | 'repeat' | 'new' | 'consented');
                }}
                className="emc-input !py-1.5 text-xs font-bold"
              >
                <option value="vip">
                  {isAr ? 'عملاء VIP' : 'VIP / Loyal Customers'} ({counts.vip_customers})
                </option>
                <option value="repeat">
                  {isAr ? 'العملاء المتكررون' : 'Repeat Buyers'} ({counts.repeat_buyers})
                </option>
                <option value="new">
                  {isAr ? 'العملاء الجدد' : 'New Customers'} ({counts.new_customers})
                </option>
                <option value="consented">
                  {isAr ? 'الموافقون على التسويق' : 'Marketing Consented'} ({counts.marketing_consented})
                </option>
              </select>
            </div>

            {/* Option 3: Custom List + CSV + Individual Selection */}
            <div
              className="p-3 rounded-xl border space-y-2.5"
              style={{
                borderColor: recipientMode === 'custom' ? 'var(--emc-brand)' : 'var(--emc-border)',
                background: recipientMode === 'custom' ? 'var(--emc-teal-soft)' : 'transparent',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2.5 text-xs font-extrabold cursor-pointer">
                  <input
                    type="radio"
                    name="emcRecMode"
                    checked={recipientMode === 'custom'}
                    onChange={() => setRecipientMode('custom')}
                  />
                  <span>{isAr ? 'قائمة مخصصة / فردي' : 'Custom List / Individual'}</span>
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={handleCsvUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="emc-btn-secondary px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" />
                  <span>{isAr ? 'رفع CSV' : 'Upload CSV'}</span>
                </button>
              </div>

              {recipientMode === 'custom' ? (
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    className="emc-input text-xs"
                    value={customEmailsInput}
                    onChange={(e) => setCustomEmailsInput(e.target.value)}
                    placeholder={
                      isAr
                        ? 'أدخل عناوين البريد مفصولة بفاصلة أو سطر جديد...'
                        : 'Enter emails separated by commas or new lines...'
                    }
                  />
                  {csvEmails.length > 0 ? (
                    <div className="text-[11px] font-bold text-teal-500">
                      {isAr
                        ? `تم تحميل ${csvEmails.length} بريد من ملف CSV.`
                        : `${csvEmails.length} emails loaded from CSV.`}
                    </div>
                  ) : null}

                  <input
                    type="text"
                    className="emc-input !py-1.5 text-xs"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder={isAr ? 'بحث في عملاء المتجر...' : 'Search store customers...'}
                  />
                  <div className="max-h-36 overflow-y-auto space-y-1 pe-1">
                    {filteredCustomers.length === 0 ? (
                      <div className="text-[11px] py-2 text-center" style={{ color: 'var(--emc-muted)' }}>
                        {isAr ? 'لا يوجد عملاء ببريد إلكتروني مسجل.' : 'No store customers with valid email found.'}
                      </div>
                    ) : (
                      filteredCustomers.map((c) => (
                        <label
                          key={c.id}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-teal-500/10 text-xs cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={selectedCustomerIds.includes(c.id)}
                              onChange={() => toggleCustomerId(c.id)}
                            />
                            <span className="truncate font-bold">{c.name}</span>
                          </span>
                          <span className="text-[11px] truncate" style={{ color: 'var(--emc-muted)' }}>
                            {c.email}
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Recent Customer Emails */}
          <div className="emc-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-black">{isAr ? 'أحدث الرسائل' : 'Recent Emails'}</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('reports')}
                className="text-xs font-extrabold text-cyan-500 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{isAr ? 'عرض الكل' : 'View All'}</span>
                <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {recentCustomerMessages.length === 0 ? (
              <div
                className="py-6 text-center rounded-xl border border-dashed text-xs"
                style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}
              >
                {isAr ? 'لا توجد رسائل عملاء مرسلة حتى الآن.' : 'No customer emails sent yet.'}
              </div>
            ) : (
              <div className="space-y-2">
                {recentCustomerMessages.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--emc-border)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{m.subject}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--emc-muted)' }}>
                        {m.recipient_email}
                      </div>
                    </div>
                    <div className="text-end shrink-0 space-y-1">
                      <EmailStatusBadge status={m.status} isAr={isAr} />
                      <div className="text-[10px]" style={{ color: 'var(--emc-muted)' }}>
                        {m.created_at.slice(0, 10)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview ? (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowPreview(false)}
        >
          <div
            className="emc-card w-full max-w-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{isAr ? 'معاينة البريد الإلكتروني' : 'Email Preview'}</h3>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="p-1.5 rounded-lg emc-btn-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <EmailBrandedPreview
              storeName={storeName}
              logoUrl={settings?.brand_logo_url}
              brandColor={settings?.brand_color || '#14b8a6'}
              subject={subject}
              body={body}
              showUnsubscribe={emailType === 'marketing'}
              language={language}
              footerText={language === 'ar' ? settings?.footer_ar : settings?.footer_en}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};
