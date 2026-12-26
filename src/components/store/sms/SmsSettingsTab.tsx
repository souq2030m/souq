import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldBan,
  ShieldCheck,
  Trash2,
  Webhook,
  XCircle,
} from 'lucide-react';
import {
  addSmsOptOut,
  removeSmsOptOut,
  sendTestSms,
  testSmsProviderConnection,
  updateSmsCustomerConsent,
  updateSmsSettings,
  type SmsCustomerRecipient,
  type SmsOptOutItem,
  type SmsProviderKey,
  type SmsPublicSettings,
} from '../../../services/smsCenterService';

interface Props {
  storeId: string;
  settings: SmsPublicSettings | null;
  optOuts: SmsOptOutItem[];
  customers: SmsCustomerRecipient[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

const PROVIDER_INFO: Record<
  SmsProviderKey,
  { name: string; endpoint: string; authEn: string; authAr: string }
> = {
  none: {
    name: 'Not Connected',
    endpoint: '—',
    authEn: 'Select a real SMS gateway provider below.',
    authAr: 'اختر مزود رسائل نصية حقيقي من القائمة أدناه.',
  },
  taqnyat: {
    name: 'Taqnyat (KSA)',
    endpoint: 'POST https://api.taqnyat.sa/v1/messages',
    authEn: 'Uses Bearer Token (API Key) + approved Sender Name (CITC/CST compliant).',
    authAr: 'يستخدم Bearer Token (مفتاح API) واسم مرسل معتمد.',
  },
  unifonic: {
    name: 'Unifonic Cloud (KSA)',
    endpoint: 'POST https://el.cloud.unifonic.com/rest/SMS/messages',
    authEn: 'Uses AppSid + registered SenderID.',
    authAr: 'يستخدم معرف التطبيق (AppSid) واسم المرسل المسجل (SenderID).',
  },
  msegat: {
    name: 'Msegat (KSA)',
    endpoint: 'POST https://www.msegat.com/gw/sendsms.php',
    authEn: 'Uses userName + apiKey + approved userSender (max 11 chars).',
    authAr: 'يستخدم اسم المستخدم ومفتاح API واسم المرسل المعتمد (حتى 11 حرفاً).',
  },
  twilio: {
    name: 'Twilio Programmable SMS',
    endpoint: 'POST https://api.twilio.com/2010-04-01/Accounts/{SID}/Messages.json',
    authEn: 'Uses Account SID (AppSid field) + Auth Token (API Key field) + From number/Sender.',
    authAr: 'يستخدم Account SID و Auth Token ورقم/اسم المرسل.',
  },
};

export const SmsSettingsTab: React.FC<Props> = ({
  storeId,
  settings,
  optOuts,
  customers,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [enabled, setEnabled] = useState(false);
  const [provider, setProvider] = useState<SmsProviderKey>('none');
  const [senderId, setSenderId] = useState('');
  const [senderStatus, setSenderStatus] = useState<SmsPublicSettings['sender_status']>('unverified');
  const [defaultLanguage, setDefaultLanguage] = useState<'ar' | 'en'>('ar');
  const [merchantPhone, setMerchantPhone] = useState('');
  const [providerUsername, setProviderUsername] = useState('');
  const [providerApiKey, setProviderApiKey] = useState('');
  const [providerAppSid, setProviderAppSid] = useState('');
  const [providerBaseUrl, setProviderBaseUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [costPerSms, setCostPerSms] = useState('0.05');
  const [lowBalanceThreshold, setLowBalanceThreshold] = useState('100');
  const [quietEnabled, setQuietEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState('22:00');
  const [quietEnd, setQuietEnd] = useState('08:00');
  const [requireConsent, setRequireConsent] = useState(true);
  const [optOutAr, setOptOutAr] = useState('للإلغاء أرسل STOP');
  const [optOutEn, setOptOutEn] = useState('Reply STOP to opt out');

  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    ok: boolean;
    balance: string | null;
    currency: string | null;
    senders: Array<{ name: string; status: string }>;
    error: string | null;
  } | null>(null);

  const [testPhone, setTestPhone] = useState('');
  const [testLang, setTestLang] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const [sendingTest, setSendingTest] = useState(false);

  const [newOptOutPhone, setNewOptOutPhone] = useState('');
  const [newOptOutReason, setNewOptOutReason] = useState('');

  useEffect(() => {
    if (!settings) return;
    setEnabled(settings.enabled);
    setProvider(settings.provider);
    setSenderId(settings.sender_id);
    setSenderStatus(settings.sender_status);
    setDefaultLanguage(settings.default_language);
    setMerchantPhone(settings.merchant_alert_phone);
    setProviderUsername(settings.provider_username);
    setProviderApiKey(settings.api_key_masked || '');
    setProviderAppSid(settings.app_sid_masked || '');
    setProviderBaseUrl(settings.provider_base_url);
    setWebhookSecret(settings.webhook_secret_masked || '');
    setCostPerSms(String(settings.cost_per_sms_sar ?? 0.05));
    setLowBalanceThreshold(String(settings.low_balance_threshold ?? 100));
    setQuietEnabled(settings.quiet_hours_enabled);
    setQuietStart(settings.quiet_hours_start || '22:00');
    setQuietEnd(settings.quiet_hours_end || '08:00');
    setRequireConsent(settings.require_marketing_consent);
    setOptOutAr(settings.opt_out_footer_ar);
    setOptOutEn(settings.opt_out_footer_en);
  }, [settings]);

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/sms-center/webhooks/${provider === 'none' ? 'taqnyat' : provider}?store_id=${encodeURIComponent(storeId)}`
      : `/api/sms-center/webhooks/${provider}?store_id=${encodeURIComponent(storeId)}`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSmsSettings(storeId, {
        enabled,
        provider,
        sender_id: senderId.trim(),
        sender_status: senderStatus,
        default_language: defaultLanguage,
        merchant_alert_phone: merchantPhone.trim(),
        provider_username: providerUsername.trim(),
        provider_api_key: providerApiKey.trim(),
        provider_app_sid: providerAppSid.trim(),
        provider_base_url: providerBaseUrl.trim(),
        webhook_secret: webhookSecret.trim(),
        cost_per_sms_sar: Number(costPerSms) || 0.05,
        low_balance_threshold: Number(lowBalanceThreshold) || 100,
        quiet_hours_enabled: quietEnabled,
        quiet_hours_start: quietStart,
        quiet_hours_end: quietEnd,
        require_marketing_consent: requireConsent,
        opt_out_footer_ar: optOutAr.trim(),
        opt_out_footer_en: optOutEn.trim(),
      });
      await onRefresh();
      onToast(isAr ? 'تم حفظ إعدادات مركز الرسائل النصية.' : 'SMS settings saved.', 'success');
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل حفظ الإعدادات.' : 'Failed to save SMS settings.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyConnection = async () => {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await testSmsProviderConnection(storeId);
      setVerifyResult(res);
      onToast(
        res.ok
          ? isAr
            ? 'تم التحقق من اتصال مزود SMS بنجاح.'
            : 'SMS provider connection verified.'
          : res.error || (isAr ? 'تعذّر التحقق من الاتصال.' : 'Connection check failed.'),
        res.ok ? 'success' : 'error',
      );
    } catch (err: any) {
      const msg = err?.body?.error || err?.message || (isAr ? 'فشل فحص الاتصال.' : 'Connection check failed.');
      setVerifyResult({ ok: false, balance: null, currency: null, senders: [], error: msg });
      onToast(msg, 'error');
    } finally {
      setVerifying(false);
    }
  };

  const handleSendTest = async () => {
    if (!testPhone.trim()) {
      onToast(isAr ? 'يرجى إدخال رقم جوال للاختبار.' : 'Enter a phone number for the test SMS.', 'error');
      return;
    }
    setSendingTest(true);
    try {
      const res = await sendTestSms(storeId, { phone: testPhone.trim(), language: testLang });
      await onRefresh();
      if (res.ok) {
        onToast(
          isAr ? 'تم إرسال رسالة الاختبار الحقيقية إلى مزود SMS بنجاح.' : 'Real test SMS accepted by provider.',
          'success',
        );
      } else {
        onToast(
          res.data?.error_message ||
            (isAr ? 'لم يتم إرسال رسالة الاختبار.' : 'Test SMS was not sent.'),
          'error',
        );
      }
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل إرسال رسالة الاختبار.' : 'Failed to send test SMS.'), 'error');
    } finally {
      setSendingTest(false);
    }
  };

  const handleAddOptOut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOptOutPhone.trim()) return;
    try {
      await addSmsOptOut(storeId, {
        phone: newOptOutPhone.trim(),
        reason: newOptOutReason.trim() || undefined,
      });
      setNewOptOutPhone('');
      setNewOptOutReason('');
      await onRefresh();
      onToast(isAr ? 'تمت إضافة الرقم لقائمة عدم الإرسال.' : 'Added phone to SMS opt-out list.', 'success');
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'رقم غير صالح.' : 'Invalid phone number.'), 'error');
    }
  };

  const handleRemoveOptOut = async (id: string) => {
    try {
      await removeSmsOptOut(storeId, id);
      await onRefresh();
      onToast(isAr ? 'تمت إزالة الرقم من القائمة.' : 'Removed from opt-out list.', 'success');
    } catch {
      onToast(isAr ? 'فشل الحذف.' : 'Failed to remove opt-out.', 'error');
    }
  };

  const handleToggleConsent = async (c: SmsCustomerRecipient) => {
    if (!c.phone_e164) return;
    try {
      await updateSmsCustomerConsent(storeId, {
        phone: c.phone_e164,
        customer_id: c.id,
        customer_name: c.name,
        marketing_consent: !c.marketing_consent,
        sms_opt_out: false,
      });
      await onRefresh();
      onToast(isAr ? 'تم تحديث موافقة العميل.' : 'Customer consent updated.', 'success');
    } catch {
      onToast(isAr ? 'فشل تحديث الموافقة.' : 'Failed to update consent.', 'error');
    }
  };

  const pInfo = PROVIDER_INFO[provider] || PROVIDER_INFO.none;

  return (
    <div className="space-y-5">
      <form onSubmit={handleSave} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black">
              {isAr ? 'إعدادات الرسائل النصية ومزود SMS' : 'SMS Settings & Provider Integration'}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
              {isAr
                ? 'إعداد هوية المرسل ومفاتيح API الرسمية وتفضيلات الإشعارات والخصوصية.'
                : 'Configure sender identity, official SMS provider credentials, DLR webhooks, and compliance controls.'}
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="smsc-btn-gold px-5 py-2.5 rounded-xl text-xs inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ الإعدادات' : 'Save Settings'}</span>
          </button>
        </div>

        {/* Provider & Sender Identity */}
        <div className="smsc-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--smsc-border)' }}>
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-teal-500" />
              <h3 className="text-sm font-black">
                {isAr ? 'ربط مزود الرسائل النصية (API رسمي)' : 'Official SMS Provider Integration'}
              </h3>
            </div>
            <label className="inline-flex items-center gap-2.5 text-xs font-bold cursor-pointer">
              <span>{isAr ? 'تفعيل الإرسال عبر SMS' : 'Enable SMS Sending'}</span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="accent-teal-600 w-4 h-4"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'مزود الخدمة' : 'SMS Provider'}</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as SmsProviderKey)}
                className="smsc-input text-xs font-bold"
              >
                <option value="none">{isAr ? 'غير متصل (اختر مزوداً)' : 'Not Connected (Select Provider)'}</option>
                <option value="taqnyat">Taqnyat — تقنيات (KSA)</option>
                <option value="unifonic">Unifonic Cloud — يونيفونيك (KSA)</option>
                <option value="msegat">Msegat — مسجات (KSA)</option>
                <option value="twilio">Twilio Programmable SMS</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">
                {isAr ? 'اسم المرسل (Sender ID)' : 'Sender ID / Identity'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={senderId}
                onChange={(e) => setSenderId(e.target.value)}
                placeholder="SouqPoint"
                maxLength={32}
                className="smsc-input text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'حالة اسم المرسل' : 'Sender ID Status'}</label>
              <select
                value={senderStatus}
                onChange={(e) => setSenderStatus(e.target.value as SmsPublicSettings['sender_status'])}
                className="smsc-input text-xs font-bold"
              >
                <option value="unverified">{isAr ? 'غير موثّق' : 'Unverified'}</option>
                <option value="pending">{isAr ? 'قيد المراجعة' : 'Pending Approval'}</option>
                <option value="approved">{isAr ? 'معتمد' : 'Approved'}</option>
                <option value="rejected">{isAr ? 'مرفوض' : 'Rejected'}</option>
              </select>
            </div>
          </div>

          <div
            className="p-3 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            style={{ background: 'var(--smsc-surface-2)' }}
          >
            <div>
              <p className="font-bold">{pInfo.name}</p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
                {isAr ? pInfo.authAr : pInfo.authEn}
              </p>
            </div>
            <code className="text-[11px] px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/5" dir="ltr">
              {pInfo.endpoint}
            </code>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {provider === 'msegat' ? (
              <div>
                <label className="text-xs font-bold block mb-1">
                  {isAr ? 'اسم المستخدم (userName)' : 'Provider Username'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={providerUsername}
                  onChange={(e) => setProviderUsername(e.target.value)}
                  className="smsc-input text-xs font-mono"
                />
              </div>
            ) : null}

            {provider === 'unifonic' || provider === 'twilio' ? (
              <div>
                <label className="text-xs font-bold block mb-1">
                  {provider === 'twilio' ? 'Account SID' : 'Unifonic AppSid'}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={providerAppSid}
                  onChange={(e) => setProviderAppSid(e.target.value)}
                  placeholder="••••••••"
                  className="smsc-input text-xs font-mono"
                />
              </div>
            ) : null}

            {provider !== 'unifonic' ? (
              <div>
                <label className="text-xs font-bold block mb-1">
                  {provider === 'taqnyat'
                    ? 'Taqnyat Bearer Token'
                    : provider === 'twilio'
                      ? 'Twilio Auth Token'
                      : isAr
                        ? 'مفتاح API'
                        : 'API Key'}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={providerApiKey}
                  onChange={(e) => setProviderApiKey(e.target.value)}
                  placeholder="••••••••"
                  className="smsc-input text-xs font-mono"
                />
              </div>
            ) : null}

            <div>
              <label className="text-xs font-bold block mb-1">
                {isAr ? 'رابط API مخصص (اختياري)' : 'Custom Base URL (Optional)'}
              </label>
              <input
                type="url"
                dir="ltr"
                value={providerBaseUrl}
                onChange={(e) => setProviderBaseUrl(e.target.value)}
                placeholder="https://..."
                className="smsc-input text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleVerifyConnection}
              disabled={verifying || provider === 'none'}
              className="smsc-btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'فحص الاتصال وجلب الرصيد' : 'Verify Provider Connection'}</span>
            </button>

            {verifyResult ? (
              <div className="text-xs font-bold inline-flex items-center gap-1.5">
                {verifyResult.ok ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {isAr ? 'متصل بنجاح' : 'Connected'}
                      {verifyResult.balance ? ` (${verifyResult.balance} ${verifyResult.currency || ''})` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-500" />
                    <span className="text-rose-500">{verifyResult.error}</span>
                  </>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* Notification Preferences, Quiet Hours & DLR Webhook */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="smsc-card p-5 space-y-3.5">
            <h3 className="text-sm font-black">
              {isAr ? 'تفضيلات الإشعارات والامتثال' : 'Notification & Compliance Preferences'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold block mb-1">
                  {isAr ? 'رقم جوال تنبيهات التاجر' : 'Merchant Alert Phone'}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={merchantPhone}
                  onChange={(e) => setMerchantPhone(e.target.value)}
                  placeholder="+9665XXXXXXXX"
                  className="smsc-input text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">
                  {isAr ? 'اللغة الافتراضية' : 'Default Language'}
                </label>
                <select
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value as 'ar' | 'en')}
                  className="smsc-input text-xs font-bold"
                >
                  <option value="ar">{isAr ? 'العربية' : 'Arabic'}</option>
                  <option value="en">{isAr ? 'الإنجليزية' : 'English'}</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">
                  {isAr ? 'تكلفة الرسالة التقديرية (ر.س)' : 'Unit Cost Estimate (SAR)'}
                </label>
                <input
                  type="number"
                  step="0.005"
                  min="0.01"
                  value={costPerSms}
                  onChange={(e) => setCostPerSms(e.target.value)}
                  className="smsc-input text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">
                  {isAr ? 'تنبيه انخفاض الرصيد عند' : 'Low Balance Alert Threshold'}
                </label>
                <input
                  type="number"
                  min="0"
                  value={lowBalanceThreshold}
                  onChange={(e) => setLowBalanceThreshold(e.target.value)}
                  className="smsc-input text-xs"
                />
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl cursor-pointer" style={{ background: 'var(--smsc-surface-2)' }}>
              <span className="text-xs font-bold inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                {isAr ? 'اشتراط موافقة العميل للرسائل التسويقية' : 'Require customer consent for marketing SMS'}
              </span>
              <input
                type="checkbox"
                checked={requireConsent}
                onChange={(e) => setRequireConsent(e.target.checked)}
                className="accent-teal-600 w-4 h-4"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold block mb-1">
                  {isAr ? 'تذييل إلغاء الاشتراك (عربي)' : 'Opt-Out Footer (Arabic)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={optOutAr}
                  onChange={(e) => setOptOutAr(e.target.value)}
                  className="smsc-input text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">
                  {isAr ? 'تذييل إلغاء الاشتراك (إنجليزي)' : 'Opt-Out Footer (English)'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={optOutEn}
                  onChange={(e) => setOptOutEn(e.target.value)}
                  className="smsc-input text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={quietEnabled}
                  onChange={(e) => setQuietEnabled(e.target.checked)}
                  className="accent-teal-600"
                />
                {isAr ? 'ساعات الهدوء (عدم إرسال تسويق):' : 'Quiet Hours:'}
              </label>
              <input
                type="time"
                value={quietStart}
                onChange={(e) => setQuietStart(e.target.value)}
                className="smsc-input !w-auto !py-1 text-xs"
              />
              <span className="text-xs">→</span>
              <input
                type="time"
                value={quietEnd}
                onChange={(e) => setQuietEnd(e.target.value)}
                className="smsc-input !w-auto !py-1 text-xs"
              />
            </div>
          </div>

          {/* DLR Webhook & Real Test SMS */}
          <div className="space-y-4">
            <div className="smsc-card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Webhook className="w-4 h-4 text-sky-500" />
                <h3 className="text-sm font-black">
                  {isAr ? 'رابط تقارير التسليم (DLR Webhook)' : 'Delivery Receipt (DLR) Webhook'}
                </h3>
              </div>
              <p className="text-xs" style={{ color: 'var(--smsc-muted)' }}>
                {isAr
                  ? 'أضف هذا الرابط في لوحة مزود SMS لتحديث حالة الرسائل إلى "تم التسليم" تلقائياً وبشكل حقيقي.'
                  : 'Configure this callback URL in your SMS provider dashboard to receive real delivery confirmations.'}
              </p>
              <div className="flex items-center gap-2">
                <input type="text" readOnly dir="ltr" value={webhookUrl} className="smsc-input text-xs font-mono" />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(webhookUrl);
                    onToast(isAr ? 'تم نسخ رابط Webhook.' : 'Webhook URL copied.', 'info');
                  }}
                  className="p-2.5 rounded-xl border cursor-pointer"
                  style={{ borderColor: 'var(--smsc-border)' }}
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">
                  {isAr ? 'كلمة التحقق الآمنة (Safe Phrase / Secret)' : 'Webhook Verification Secret / Safe Phrase'}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={webhookSecret}
                  onChange={(e) => setWebhookSecret(e.target.value)}
                  placeholder="••••••••"
                  className="smsc-input text-xs font-mono"
                />
              </div>
            </div>

            <div className="smsc-card p-5 space-y-3">
              <h3 className="text-sm font-black">
                {isAr ? 'إرسال رسالة اختبار حقيقية' : 'Send Real Test SMS'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="tel"
                  dir="ltr"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="+9665XXXXXXXX"
                  className="smsc-input text-xs font-mono sm:col-span-2"
                />
                <select
                  value={testLang}
                  onChange={(e) => setTestLang(e.target.value as 'ar' | 'en')}
                  className="smsc-input text-xs font-bold"
                >
                  <option value="ar">{isAr ? 'عربي' : 'Arabic'}</option>
                  <option value="en">{isAr ? 'إنجليزي' : 'English'}</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleSendTest}
                disabled={sendingTest}
                className="smsc-btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingTest ? (isAr ? 'جاري الإرسال...' : 'Sending...') : isAr ? 'إرسال رسالة اختبار' : 'Send Test SMS'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Customer Marketing Consent & Opt-Out List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="smsc-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldBan className="w-4 h-4 text-rose-500" />
            <h3 className="text-sm font-black">
              {isAr ? 'قائمة إلغاء الاشتراك (Opt-Out Suppression)' : 'SMS Opt-Out (Suppression) List'}
            </h3>
          </div>
          <form onSubmit={handleAddOptOut} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="tel"
              dir="ltr"
              value={newOptOutPhone}
              onChange={(e) => setNewOptOutPhone(e.target.value)}
              placeholder="+9665XXXXXXXX"
              className="smsc-input text-xs font-mono"
            />
            <input
              type="text"
              value={newOptOutReason}
              onChange={(e) => setNewOptOutReason(e.target.value)}
              placeholder={isAr ? 'السبب (اختياري)' : 'Reason (optional)'}
              className="smsc-input text-xs"
            />
            <button type="submit" className="smsc-btn-primary px-3 py-2 rounded-xl text-xs inline-flex items-center justify-center gap-1">
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة للقائمة' : 'Add Opt-Out'}</span>
            </button>
          </form>

          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {optOuts.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--smsc-muted)' }}>
                {isAr ? 'لا توجد أرقام في قائمة الإلغاء.' : 'No opted-out phone numbers.'}
              </p>
            ) : (
              optOuts.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl text-xs"
                  style={{ background: 'var(--smsc-surface-2)' }}
                >
                  <div>
                    <p className="font-mono font-bold" dir="ltr">
                      {o.phone}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
                      {o.reason || o.source}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveOptOut(o.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Customer Marketing Consent Manager */}
        <div className="smsc-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-black">
              {isAr ? 'موافقة العملاء على الرسائل التسويقية' : 'Customer Marketing Consent'}
            </h3>
          </div>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {customers.filter((c) => c.valid_phone).length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--smsc-muted)' }}>
                {isAr ? 'لا يوجد عملاء بأرقام جوال صالحة.' : 'No customers with valid phone numbers yet.'}
              </p>
            ) : (
              customers
                .filter((c) => c.valid_phone)
                .slice(0, 30)
                .map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl text-xs"
                    style={{ background: 'var(--smsc-surface-2)' }}
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{c.name}</p>
                      <p className="font-mono text-[11px]" dir="ltr" style={{ color: 'var(--smsc-muted)' }}>
                        {c.phone_e164}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleConsent(c)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                        c.marketing_consent
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {c.marketing_consent
                        ? isAr
                          ? 'موافق على التسويق'
                          : 'Consented'
                        : isAr
                          ? 'غير موافق'
                          : 'No Consent'}
                    </button>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
