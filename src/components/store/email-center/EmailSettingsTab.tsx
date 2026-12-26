import React, { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Copy,
  Globe,
  KeyRound,
  Mail,
  Palette,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Webhook,
  XCircle,
} from 'lucide-react';
import {
  addEmailSuppression,
  removeEmailSuppression,
  saveEmailSettings,
  sendEmailCenterTest,
  testEmailProviderConnection,
  updateCustomerEmailConsent,
  verifyEmailDomainDns,
  type EmailCustomerRecipient,
  type EmailDnsVerificationResult,
  type EmailProviderKey,
  type EmailPublicSettings,
  type EmailSuppressionItem,
} from '../../../services/emailCenterService';

interface Props {
  storeId: string;
  settings: EmailPublicSettings | null;
  suppressions: EmailSuppressionItem[];
  customers: EmailCustomerRecipient[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

export const EmailSettingsTab: React.FC<Props> = ({
  storeId,
  settings,
  suppressions,
  customers,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [enabled, setEnabled] = useState(false);
  const [provider, setProvider] = useState<EmailProviderKey>('none');
  const [fromName, setFromName] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [merchantEmail, setMerchantEmail] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState<'ar' | 'en'>('ar');
  const [apiKey, setApiKey] = useState('');
  const [providerRegion, setProviderRegion] = useState<'us' | 'eu'>('us');
  const [providerBaseUrl, setProviderBaseUrl] = useState('');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUsername, setSmtpUsername] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [smtpEncryption, setSmtpEncryption] = useState<'tls' | 'ssl' | 'none'>('tls');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [sendingDomain, setSendingDomain] = useState('');
  const [dkimSelector, setDkimSelector] = useState('souqpoint');
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [brandColor, setBrandColor] = useState('#14b8a6');
  const [footerAr, setFooterAr] = useState('');
  const [footerEn, setFooterEn] = useState('');
  const [dailyLimit, setDailyLimit] = useState(2000);
  const [monthlyLimit, setMonthlyLimit] = useState(50000);
  const [costPer1k, setCostPer1k] = useState(3.75);
  const [dedupeMins, setDedupeMins] = useState(30);
  const [requireConsent, setRequireConsent] = useState(true);
  const [autoUnsubscribe, setAutoUnsubscribe] = useState(true);
  const [autoSuppressBounces, setAutoSuppressBounces] = useState(true);

  const [saving, setSaving] = useState(false);
  const [verifyingConn, setVerifyingConn] = useState(false);
  const [verifyingDns, setVerifyingDns] = useState(false);
  const [dnsResult, setDnsResult] = useState<EmailDnsVerificationResult | null>(null);
  const [testEmailAddr, setTestEmailAddr] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [newSupEmail, setNewSupEmail] = useState('');
  const [newSupReason, setNewSupReason] = useState('manual');

  useEffect(() => {
    if (!settings) return;
    setEnabled(settings.enabled);
    setProvider(settings.provider);
    setFromName(settings.from_name);
    setFromEmail(settings.from_email);
    setReplyTo(settings.reply_to_email);
    setMerchantEmail(settings.merchant_alert_email);
    setDefaultLanguage(settings.default_language);
    setApiKey(settings.api_key_masked);
    setProviderRegion(settings.provider_region);
    setProviderBaseUrl(settings.provider_base_url);
    setSmtpHost(settings.smtp_host);
    setSmtpPort(settings.smtp_port);
    setSmtpUsername(settings.smtp_username);
    setSmtpPassword(settings.smtp_password_masked);
    setSmtpEncryption(settings.smtp_encryption);
    setWebhookSecret(settings.webhook_secret_masked);
    setSendingDomain(settings.sending_domain);
    setDkimSelector(settings.dkim_selector || 'souqpoint');
    setBrandLogoUrl(settings.brand_logo_url);
    setBrandColor(settings.brand_color || '#14b8a6');
    setFooterAr(settings.footer_ar);
    setFooterEn(settings.footer_en);
    setDailyLimit(settings.daily_limit);
    setMonthlyLimit(settings.monthly_limit);
    setCostPer1k(settings.cost_per_1k_sar);
    setDedupeMins(settings.dedupe_window_minutes);
    setRequireConsent(settings.require_marketing_consent);
    setAutoUnsubscribe(settings.auto_include_unsubscribe);
    setAutoSuppressBounces(settings.auto_suppress_bounces);
  }, [settings]);

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/email-center/webhooks/${provider === 'none' ? 'resend' : provider}?store_id=${encodeURIComponent(storeId)}`
      : `/api/email-center/webhooks/${provider}?store_id=${encodeURIComponent(storeId)}`;

  const copyText = (val: string) => {
    navigator.clipboard?.writeText(val);
    onToast(isAr ? 'تم النسخ إلى الحافظة.' : 'Copied to clipboard.', 'success');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveEmailSettings(storeId, {
        enabled,
        provider,
        from_name: fromName.trim(),
        from_email: fromEmail.trim(),
        reply_to_email: replyTo.trim(),
        merchant_alert_email: merchantEmail.trim(),
        default_language: defaultLanguage,
        provider_api_key: apiKey,
        provider_region: providerRegion,
        provider_base_url: providerBaseUrl.trim(),
        smtp_host: smtpHost.trim(),
        smtp_port: smtpPort,
        smtp_username: smtpUsername.trim(),
        smtp_password: smtpPassword,
        smtp_encryption: smtpEncryption,
        webhook_secret: webhookSecret,
        sending_domain: sendingDomain.trim(),
        dkim_selector: dkimSelector.trim(),
        brand_logo_url: brandLogoUrl.trim(),
        brand_color: brandColor,
        footer_ar: footerAr.trim(),
        footer_en: footerEn.trim(),
        daily_limit: dailyLimit,
        monthly_limit: monthlyLimit,
        cost_per_1k_sar: costPer1k,
        dedupe_window_minutes: dedupeMins,
        require_marketing_consent: requireConsent,
        auto_include_unsubscribe: autoUnsubscribe,
        auto_suppress_bounces: autoSuppressBounces,
      });
      onToast(isAr ? 'تم حفظ إعدادات مركز البريد الإلكتروني.' : 'Email Center settings saved.', 'success');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذر حفظ الإعدادات.' : 'Failed to save settings.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyConnection = async () => {
    setVerifyingConn(true);
    try {
      const res = await testEmailProviderConnection(storeId);
      onToast(isAr ? res.message_ar : res.message, res.ok ? 'success' : 'error');
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل التحقق من الاتصال.' : 'Connection check failed.'), 'error');
    } finally {
      setVerifyingConn(false);
    }
  };

  const handleVerifyDns = async () => {
    if (!sendingDomain.trim()) {
      onToast(isAr ? 'أدخل نطاق الإرسال أولاً.' : 'Enter your sending domain first.', 'error');
      return;
    }
    setVerifyingDns(true);
    try {
      const res = await verifyEmailDomainDns(storeId, {
        sending_domain: sendingDomain.trim(),
        dkim_selector: dkimSelector.trim() || 'souqpoint',
        provider,
      });
      setDnsResult(res);
      onToast(
        res.overall_verified
          ? isAr
            ? 'تم التحقق من سجلات SPF و DKIM و DMARC بنجاح!'
            : 'SPF, DKIM, and DMARC records are all verified!'
          : isAr
            ? 'تم الفحص المباشر لـ DNS — بعض السجلات ما زالت غير مكتملة.'
            : 'Live DNS check completed — some records are still missing.',
        res.overall_verified ? 'success' : 'info',
      );
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذر فحص DNS.' : 'DNS check failed.'), 'error');
    } finally {
      setVerifyingDns(false);
    }
  };

  const handleSendTest = async () => {
    if (!testEmailAddr.trim()) {
      onToast(isAr ? 'أدخل بريد إلكتروني لاستلام رسالة الاختبار.' : 'Enter a test recipient email address.', 'error');
      return;
    }
    setSendingTest(true);
    try {
      const res = await sendEmailCenterTest(storeId, {
        email: testEmailAddr.trim(),
        language: defaultLanguage,
      });
      if (res.ok) {
        onToast(isAr ? 'تم إرسال رسالة الاختبار الحقيقية بنجاح!' : 'Real test email sent successfully!', 'success');
      } else {
        onToast(
          res.data?.error_message ||
            (isAr ? 'فشل إرسال الاختبار — تأكد من حفظ بيانات المزود.' : 'Test send failed — verify provider config.'),
          'error',
        );
      }
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل إرسال الاختبار.' : 'Failed to send test email.'), 'error');
    } finally {
      setSendingTest(false);
    }
  };

  const handleAddSuppression = async () => {
    if (!newSupEmail.trim()) return;
    try {
      await addEmailSuppression(storeId, { email: newSupEmail.trim(), reason_type: newSupReason });
      setNewSupEmail('');
      onToast(isAr ? 'تمت الإضافة لقائمة الاستبعاد.' : 'Email added to suppression list.', 'success');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذرت الإضافة.' : 'Failed to add suppression.'), 'error');
    }
  };

  const handleToggleConsent = async (c: EmailCustomerRecipient) => {
    try {
      await updateCustomerEmailConsent(storeId, {
        email: c.email,
        customer_id: c.id,
        customer_name: c.name,
        marketing_consent: !c.marketing_consent,
        unsubscribed: c.unsubscribed && c.marketing_consent,
      });
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل تحديث الموافقة.' : 'Failed to update consent.'), 'error');
    }
  };

  const usage = settings?.usage ?? { sent_today: 0, sent_this_month: 0, month_cost_sar: 0 };
  const dailyPct = Math.min(100, Math.round((usage.sent_today / Math.max(1, dailyLimit)) * 100));
  const monthlyPct = Math.min(100, Math.round((usage.sent_this_month / Math.max(1, monthlyLimit)) * 100));

  const renderDnsBadge = (status: string) =>
    status === 'verified' ? (
      <span className="inline-flex items-center gap-1 text-emerald-500 font-extrabold text-xs">
        <CheckCircle2 className="w-3.5 h-3.5" />
        {isAr ? 'موثّق' : 'Verified'}
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-amber-500 font-extrabold text-xs">
        <XCircle className="w-3.5 h-3.5" />
        {isAr ? 'غير موثّق' : 'Missing'}
      </span>
    );

  return (
    <div className="space-y-5">
      {/* 1. Provider Integration & Sender Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="emc-card p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--emc-border)' }}>
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">
                {isAr ? 'مزود خدمة البريد وإعدادات المُرسِل' : 'Email Service Provider & Sender Setup'}
              </h2>
            </div>

            <label className="flex items-center gap-2 text-xs font-extrabold cursor-pointer">
              <span>{isAr ? 'تفعيل الإرسال' : 'Enable Sending'}</span>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                data-checked={enabled}
                onClick={() => setEnabled((v) => !v)}
                className="emc-toggle"
              >
                <span className="emc-toggle-thumb" />
              </button>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">{isAr ? 'مزود خدمة البريد' : 'Email Provider'}</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as EmailProviderKey)}
                className="emc-input"
              >
                <option value="none">{isAr ? 'غير متصل (Not Configured)' : 'None / Not Configured'}</option>
                <option value="resend">Resend API</option>
                <option value="sendgrid">SendGrid API</option>
                <option value="postmark">Postmark API</option>
                <option value="mailgun">Mailgun API</option>
                <option value="brevo">Brevo (Sendinblue) API</option>
                <option value="smtp">{isAr ? 'خادم SMTP مخصص' : 'Custom SMTP Relay'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{isAr ? 'اللغة الافتراضية' : 'Default Language'}</label>
              <select
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value as 'ar' | 'en')}
                className="emc-input"
              >
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">{isAr ? 'اسم المُرسِل' : 'Sender Name'}</label>
              <input type="text" className="emc-input" value={fromName} onChange={(e) => setFromName(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{isAr ? 'بريد المُرسِل (From)' : 'Sender Email (From)'}</label>
              <input
                type="email"
                className="emc-input"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder="orders@yourdomain.com"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">{isAr ? 'بريد الرد (Reply-To)' : 'Reply-To Email'}</label>
              <input type="email" className="emc-input" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                {isAr ? 'بريد إشعارات التاجر' : 'Merchant Alert Email'}
              </label>
              <input
                type="email"
                className="emc-input"
                value={merchantEmail}
                onChange={(e) => setMerchantEmail(e.target.value)}
              />
            </div>
          </div>

          {provider !== 'none' && provider !== 'smtp' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--emc-border)' }}>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">{isAr ? 'مفتاح API للمزود' : 'Provider API Key'}</label>
                <input
                  type="password"
                  className="emc-input"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="re_... / SG.... / key-..."
                />
              </div>
              {provider === 'mailgun' ? (
                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'المنطقة (Region)' : 'Mailgun Region'}</label>
                  <select
                    className="emc-input"
                    value={providerRegion}
                    onChange={(e) => setProviderRegion(e.target.value as 'us' | 'eu')}
                  >
                    <option value="us">US (api.mailgun.net)</option>
                    <option value="eu">EU (api.eu.mailgun.net)</option>
                  </select>
                </div>
              ) : null}
              <div>
                <label className="block text-xs font-bold mb-1">
                  {isAr ? 'رابط API مخصص (اختياري)' : 'Custom API Base URL (Optional)'}
                </label>
                <input
                  type="url"
                  className="emc-input"
                  value={providerBaseUrl}
                  onChange={(e) => setProviderBaseUrl(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          {provider === 'smtp' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--emc-border)' }}>
              <div>
                <label className="block text-xs font-bold mb-1">{isAr ? 'خادم SMTP' : 'SMTP Host'}</label>
                <input type="text" className="emc-input" value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="smtp.hostinger.com" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'المنفذ' : 'Port'}</label>
                  <input type="number" className="emc-input" value={smtpPort} onChange={(e) => setSmtpPort(Number(e.target.value))} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'التشفير' : 'Encryption'}</label>
                  <select className="emc-input" value={smtpEncryption} onChange={(e) => setSmtpEncryption(e.target.value as any)}>
                    <option value="tls">STARTTLS</option>
                    <option value="ssl">SSL/TLS</option>
                    <option value="none">None</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{isAr ? 'اسم مستخدم SMTP' : 'SMTP Username'}</label>
                <input type="text" className="emc-input" value={smtpUsername} onChange={(e) => setSmtpUsername(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{isAr ? 'كلمة مرور SMTP' : 'SMTP Password'}</label>
                <input type="password" className="emc-input" value={smtpPassword} onChange={(e) => setSmtpPassword(e.target.value)} />
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--emc-border)' }}>
            <button
              type="button"
              disabled={verifyingConn}
              onClick={() => void handleVerifyConnection()}
              className="emc-btn-secondary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${verifyingConn ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'اختبار اتصال المزود' : 'Verify Connection'}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="emc-btn-primary px-5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ الإعدادات' : 'Save Settings'}</span>
            </button>
          </div>
        </div>

        {/* Right: Send Test Email + Usage & Sending Limits */}
        <div className="lg:col-span-5 space-y-5">
          <div className="emc-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">{isAr ? 'إرسال رسالة اختبار حقيقية' : 'Send Real Test Email'}</h2>
            </div>
            <p className="text-xs" style={{ color: 'var(--emc-muted)' }}>
              {isAr
                ? 'أرسل رسالة اختبار فعلية عبر مزود البريد المربوط للتأكد من جاهزية الإرسال والهوية البصرية.'
                : 'Send an actual test email through your connected provider to verify live delivery and store branding.'}
            </p>
            <div className="flex gap-2">
              <input
                type="email"
                className="emc-input"
                value={testEmailAddr}
                onChange={(e) => setTestEmailAddr(e.target.value)}
                placeholder="you@yourdomain.com"
              />
              <button
                type="button"
                disabled={sendingTest}
                onClick={() => void handleSendTest()}
                className="emc-btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingTest ? '...' : isAr ? 'إرسال' : 'Send'}</span>
              </button>
            </div>
          </div>

          <div className="emc-card p-5 space-y-3.5">
            <h2 className="text-sm font-black">{isAr ? 'حدود الإرسال ومراقبة الاستخدام' : 'Sending Limits & Usage Monitor'}</h2>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span>{isAr ? 'الاستخدام اليومي' : 'Daily Usage'}</span>
                <span>
                  {usage.sent_today} / {dailyLimit} ({dailyPct}%)
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--emc-surface-2)' }}>
                <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${dailyPct}%` }} />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span>{isAr ? 'الاستخدام الشهري' : 'Monthly Usage'}</span>
                <span>
                  {usage.sent_this_month} / {monthlyLimit} ({monthlyPct}%)
                </span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--emc-surface-2)' }}>
                <div className="h-full bg-teal-500 rounded-full" style={{ width: `${monthlyPct}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-bold mb-1">{isAr ? 'الحد اليومي' : 'Daily Limit'}</label>
                <input type="number" className="emc-input !py-1.5 text-xs" value={dailyLimit} onChange={(e) => setDailyLimit(Number(e.target.value))} />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">{isAr ? 'الحد الشهري' : 'Monthly Limit'}</label>
                <input type="number" className="emc-input !py-1.5 text-xs" value={monthlyLimit} onChange={(e) => setMonthlyLimit(Number(e.target.value))} />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">{isAr ? 'التكلفة لكل 1000 بريد (ر.س)' : 'Cost / 1k Emails (SAR)'}</label>
                <input type="number" step="0.05" className="emc-input !py-1.5 text-xs" value={costPer1k} onChange={(e) => setCostPer1k(Number(e.target.value))} />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">{isAr ? 'منع التكرار (دقيقة)' : 'Dedupe Window (min)'}</label>
                <input type="number" className="emc-input !py-1.5 text-xs" value={dedupeMins} onChange={(e) => setDedupeMins(Number(e.target.value))} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Custom Domain Authentication (SPF, DKIM, DMARC) + Webhooks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="emc-card p-5 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">
                {isAr ? 'توثيق النطاق المخصص (SPF / DKIM / DMARC)' : 'Custom Domain Authentication (SPF, DKIM, DMARC)'}
              </h2>
            </div>
            <button
              type="button"
              disabled={verifyingDns}
              onClick={() => void handleVerifyDns()}
              className="emc-btn-primary px-3.5 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{verifyingDns ? (isAr ? 'جاري الفحص...' : 'Checking...') : isAr ? 'فحص سجلات DNS المباشر' : 'Verify DNS Records'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">{isAr ? 'نطاق الإرسال' : 'Sending Domain'}</label>
              <input
                type="text"
                className="emc-input"
                value={sendingDomain}
                onChange={(e) => setSendingDomain(e.target.value)}
                placeholder="mail.yourstore.com"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{isAr ? 'مُحدّد DKIM' : 'DKIM Selector'}</label>
              <input
                type="text"
                className="emc-input"
                value={dkimSelector}
                onChange={(e) => setDkimSelector(e.target.value)}
                placeholder="souqpoint"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}>
                  <th className="text-start py-2 font-bold">{isAr ? 'السجل' : 'Record'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'المضيف (Host)' : 'Host'}</th>
                  <th className="text-start py-2 font-bold">{isAr ? 'القيمة المطلوبة' : 'Recommended Value'}</th>
                  <th className="text-end py-2 font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    type: 'SPF (TXT)',
                    host: dnsResult?.spf.host || sendingDomain || '@',
                    val: dnsResult?.spf.expected || 'v=spf1 include:_spf.resend.com ~all',
                    status: dnsResult?.spf.status || settings?.spf_status || 'missing',
                  },
                  {
                    type: 'DKIM (TXT/CNAME)',
                    host: dnsResult?.dkim.host || `${dkimSelector || 'souqpoint'}._domainkey.${sendingDomain || 'yourdomain.com'}`,
                    val: dnsResult?.dkim.expected || 'Provider DKIM public key',
                    status: dnsResult?.dkim.status || settings?.dkim_status || 'missing',
                  },
                  {
                    type: 'DMARC (TXT)',
                    host: dnsResult?.dmarc.host || `_dmarc.${sendingDomain || 'yourdomain.com'}`,
                    val: dnsResult?.dmarc.expected || `v=DMARC1; p=quarantine; rua=mailto:dmarc@${sendingDomain || 'yourdomain.com'}`,
                    status: dnsResult?.dmarc.status || settings?.dmarc_status || 'missing',
                  },
                ].map((rec) => (
                  <tr key={rec.type} className="border-b last:border-b-0" style={{ borderColor: 'var(--emc-border)' }}>
                    <td className="py-2.5 font-extrabold">{rec.type}</td>
                    <td className="py-2.5 font-mono text-[11px]">{rec.host}</td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-1.5">
                        <code className="text-[11px] truncate max-w-[200px]">{rec.val}</code>
                        <button type="button" onClick={() => copyText(rec.val)} className="p-1 rounded hover:bg-teal-500/15 cursor-pointer">
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 text-end">{renderDnsBadge(rec.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Webhooks & Store Branding */}
        <div className="lg:col-span-5 space-y-5">
          <div className="emc-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">{isAr ? 'رابط تنبيهات المزود (Webhooks)' : 'Provider Delivery Webhooks'}</h2>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--emc-muted)' }}>
              {isAr
                ? 'أضف هذا الرابط في لوحة مزود البريد لاستقبال تحديثات التسليم والفتح والنقر والارتداد الحقيقية.'
                : 'Add this URL in your email provider dashboard to track real delivered, opened, clicked, and bounce events.'}
            </p>
            <div className="flex items-center gap-2">
              <input type="text" readOnly value={webhookUrl} className="emc-input text-[11px] font-mono" />
              <button type="button" onClick={() => copyText(webhookUrl)} className="emc-btn-secondary p-2.5 rounded-xl shrink-0">
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{isAr ? 'مفتاح سر Webhook' : 'Webhook Secret'}</label>
              <input
                type="password"
                className="emc-input"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="whsec_..."
              />
            </div>
          </div>

          <div className="emc-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">{isAr ? 'هوية المتجر في رسائل البريد' : 'Store Email Branding'}</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold mb-1">{isAr ? 'رابط شعار المتجر' : 'Store Logo URL'}</label>
                <input type="url" className="emc-input !py-1.5 text-xs" value={brandLogoUrl} onChange={(e) => setBrandLogoUrl(e.target.value)} />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">{isAr ? 'لون الهوية' : 'Brand Color'}</label>
                <input type="color" className="emc-input !p-1 h-[34px] cursor-pointer" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">{isAr ? 'تذييل البريد (عربي)' : 'Email Footer (AR)'}</label>
              <input type="text" className="emc-input !py-1.5 text-xs" value={footerAr} onChange={(e) => setFooterAr(e.target.value)} />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">{isAr ? 'تذييل البريد (إنجليزي)' : 'Email Footer (EN)'}</label>
              <input type="text" className="emc-input !py-1.5 text-xs" value={footerEn} onChange={(e) => setFooterEn(e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Consent, Anti-Spam & Suppression List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="emc-card p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <Ban className="w-4 h-4 text-rose-500" />
            <h2 className="text-sm font-black">{isAr ? 'قائمة الاستبعاد وإلغاء الاشتراك' : 'Suppression & Unsubscribe List'}</h2>
          </div>

          <div className="space-y-2">
            <label className="flex items-center justify-between text-xs font-bold p-2.5 rounded-xl border" style={{ borderColor: 'var(--emc-border)' }}>
              <span>{isAr ? 'اشتراط موافقة العميل للرسائل التسويقية' : 'Require marketing consent before promotional sends'}</span>
              <input type="checkbox" checked={requireConsent} onChange={(e) => setRequireConsent(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between text-xs font-bold p-2.5 rounded-xl border" style={{ borderColor: 'var(--emc-border)' }}>
              <span>{isAr ? 'إضافة رابط إلغاء الاشتراك تلقائياً' : 'Auto-include one-click unsubscribe link'}</span>
              <input type="checkbox" checked={autoUnsubscribe} onChange={(e) => setAutoUnsubscribe(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between text-xs font-bold p-2.5 rounded-xl border" style={{ borderColor: 'var(--emc-border)' }}>
              <span>{isAr ? 'استبعاد تلقائي للارتداد الدائم والشكاوى' : 'Auto-suppress hard bounces & spam complaints'}</span>
              <input type="checkbox" checked={autoSuppressBounces} onChange={(e) => setAutoSuppressBounces(e.target.checked)} />
            </label>
          </div>

          <div className="flex gap-2">
            <input
              type="email"
              className="emc-input !py-1.5 text-xs"
              value={newSupEmail}
              onChange={(e) => setNewSupEmail(e.target.value)}
              placeholder="blocked@example.com"
            />
            <select
              className="emc-input !w-auto !py-1.5 text-xs"
              value={newSupReason}
              onChange={(e) => setNewSupReason(e.target.value)}
            >
              <option value="unsubscribed">{isAr ? 'إلغاء اشتراك' : 'Unsubscribed'}</option>
              <option value="manual">{isAr ? 'يدوي' : 'Manual'}</option>
              <option value="hard_bounce">{isAr ? 'ارتداد دائم' : 'Hard Bounce'}</option>
            </select>
            <button type="button" onClick={() => void handleAddSuppression()} className="emc-btn-primary px-3.5 py-1.5 rounded-xl text-xs shrink-0">
              {isAr ? 'إضافة' : 'Add'}
            </button>
          </div>

          <div className="max-h-52 overflow-y-auto space-y-1.5">
            {suppressions.length === 0 ? (
              <div className="text-xs text-center py-4" style={{ color: 'var(--emc-muted)' }}>
                {isAr ? 'لا توجد عناوين مستبعدة حالياً.' : 'No suppressed email addresses.'}
              </div>
            ) : (
              suppressions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs"
                  style={{ borderColor: 'var(--emc-border)' }}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{s.email}</div>
                    <div className="text-[11px]" style={{ color: 'var(--emc-muted)' }}>
                      {s.reason_type} • {s.created_at.slice(0, 10)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeEmailSuppression(storeId, s.id).then(onRefresh)}
                    className="emc-btn-secondary p-1.5 rounded-lg text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Customer Marketing Consent Manager */}
        <div className="emc-card p-5 lg:col-span-6 space-y-3">
          <h2 className="text-sm font-black">
            {isAr ? 'إدارة موافقة العملاء على التسويق' : 'Customer Marketing Consent'}
          </h2>
          <div className="max-h-80 overflow-y-auto space-y-2">
            {customers.filter((c) => c.valid_email).length === 0 ? (
              <div className="text-xs text-center py-6" style={{ color: 'var(--emc-muted)' }}>
                {isAr ? 'لا يوجد عملاء ببريد إلكتروني مسجل في هذا المتجر.' : 'No customers with valid email addresses found in this store.'}
              </div>
            ) : (
              customers
                .filter((c) => c.valid_email)
                .slice(0, 40)
                .map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs"
                    style={{ borderColor: 'var(--emc-border)' }}
                  >
                    <div className="min-w-0">
                      <div className="font-extrabold truncate">{c.name}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--emc-muted)' }}>
                        {c.email}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleConsent(c)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                        c.marketing_consent
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-slate-500/15 text-slate-500'
                      }`}
                    >
                      {c.marketing_consent
                        ? isAr
                          ? 'موافق على التسويق'
                          : 'Opted In'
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
