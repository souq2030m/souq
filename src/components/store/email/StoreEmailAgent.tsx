import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Inbox,
  KeyRound,
  Loader2,
  Mail,
  PenSquare,
  Save,
  Send,
  Settings,
  Sparkles,
  Unplug,
} from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useTenant } from '../../../context/TenantContext';
import { useToast } from '../../common/ToastProvider';
import { PortalHubCard } from '../../common/PortalHubCard';
import { getStoreDisplayName } from '../../../utils/storeLocalization';
import { useAdminInnerLayer } from '../../../hooks/useAdminInnerLayer';
import {
  fetchNotificationDeliveriesApi,
  fetchNotificationSettingsApi,
  updateNotificationSettingsApi,
  requestEmailAgentConnectOtpApi,
  verifyEmailAgentConnectOtpApi,
  sendEmailAgentComposeApi,
  fetchGoogleStatus,
  fetchGoogleCalendarEventsApi,
  createGoogleCalendarEventApi,
  type GoogleCalendarEventRow,
} from '../../../api/tenantApi';
import { runAiSuiteText } from '../../../services/storeAiSuiteApi';
import { GoogleConnectModal } from '../GoogleConnectModal';
import { isCoffeeAiToolsPageHidden } from '../../../config/storeTabVisibility';

type EmailSubView = 'connect' | 'compose' | 'log' | 'calendar' | null;

const HUB_GRID =
  'u-equal-sections grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 w-full';

interface Props {
  onNavigateTab?: (tab: string) => void;
}

export const StoreEmailAgent: React.FC<Props> = ({ onNavigateTab }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { activeStore } = useTenant();
  const { toast } = useToast();
  const storeId = activeStore?.id || '';
  const storeName = getStoreDisplayName(activeStore, locale) || activeStore?.name || '';

  const [view, setView] = useState<EmailSubView>(null);
  const backToHub = useCallback(() => setView(null), []);

  useEffect(() => {
    const openHub = () => setView(null);
    window.addEventListener('unityteck-email-open-hub', openHub);
    return () => window.removeEventListener('unityteck-email-open-hub', openHub);
  }, []);
  const { requestClose } = useAdminInnerLayer(view !== null, backToHub);

  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [verified, setVerified] = useState(false);
  const [channelsSnapshot, setChannelsSnapshot] = useState<any>(null);
  const [templatesSnapshot, setTemplatesSnapshot] = useState<any>(null);
  const [merchantPhones, setMerchantPhones] = useState<string[]>([]);
  const [merchantEmails, setMerchantEmails] = useState<string[]>([]);

  // Connect form
  const [fromEmail, setFromEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('465');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpPassSet, setSmtpPassSet] = useState(false);
  const [fromName, setFromName] = useState('');
  const [allowPlatformMail, setAllowPlatformMail] = useState(false);
  const [savingSmtp, setSavingSmtp] = useState(false);

  // Compose
  const [toEmail, setToEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [aiBrief, setAiBrief] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [sendBusy, setSendBusy] = useState(false);

  // Log
  const [logItems, setLogItems] = useState<any[]>([]);
  const [logLoading, setLogLoading] = useState(false);

  // Google Calendar (e-commerce)
  const [googleConnected, setGoogleConnected] = useState(false);
  const [calendarReady, setCalendarReady] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [calEvents, setCalEvents] = useState<GoogleCalendarEventRow[]>([]);
  const [calLoading, setCalLoading] = useState(false);
  const [calBusy, setCalBusy] = useState(false);
  const [calTitle, setCalTitle] = useState('');
  const [calType, setCalType] = useState<'delivery' | 'appointment' | 'followup' | 'custom'>('delivery');
  const [calStart, setCalStart] = useState('');
  const [calEnd, setCalEnd] = useState('');
  const [calAttendee, setCalAttendee] = useState('');
  const [calOrder, setCalOrder] = useState('');
  const [calLocation, setCalLocation] = useState('');
  const [calNotes, setCalNotes] = useState('');

  const loadSettings = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const res = await fetchNotificationSettingsApi(storeId);
      const data = res?.data || {};
      const email = data?.channels?.email || {};
      setChannelsSnapshot(data?.channels || null);
      setTemplatesSnapshot(data?.templates || null);
      setMerchantPhones(Array.isArray(data?.merchant_alert_phones) ? data.merchant_alert_phones : []);
      setMerchantEmails(Array.isArray(data?.merchant_alert_emails) ? data.merchant_alert_emails : []);
      setConnected(Boolean(email.connected));
      setVerified(Boolean(email.verified || email.verified_address));
      setFromEmail(String(email.verified_address || email.from_address || email.smtp?.from_address || ''));
      setFromName(String(email.from_name || email.smtp?.from_name || ''));
      setSmtpHost(String(email.smtp?.host || ''));
      setSmtpPort(String(email.smtp?.port || 465));
      setSmtpUser(String(email.smtp?.username || ''));
      setSmtpPassSet(Boolean(email.smtp?.password_set));
      setSmtpPass('');
      setAllowPlatformMail(Boolean(email.allow_platform_mail));
    } catch {
      setConnected(false);
      setVerified(false);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const loadLog = useCallback(async () => {
    if (!storeId) return;
    setLogLoading(true);
    try {
      const res = await fetchNotificationDeliveriesApi(storeId, {
        channel: 'email',
        limit: 50,
      });
      setLogItems(Array.isArray(res?.data?.items) ? res.data.items : []);
    } catch {
      setLogItems([]);
    } finally {
      setLogLoading(false);
    }
  }, [storeId]);

  const loadCalendar = useCallback(async () => {
    if (!storeId) return;
    setCalLoading(true);
    try {
      const status = await fetchGoogleStatus(storeId);
      setGoogleConnected(Boolean(status?.is_connected));
      setCalendarReady(Boolean(status?.calendar?.ready));
      if (!status?.is_connected || !status?.calendar?.ready) {
        setCalEvents([]);
        return;
      }
      const res = await fetchGoogleCalendarEventsApi(storeId, 30);
      if (res?.success && Array.isArray(res?.data?.events)) {
        setCalEvents(res.data.events);
        setCalendarReady(true);
      } else {
        setCalEvents([]);
        setCalendarReady(Boolean(res?.calendar_ready));
        if (res?.needs_reconnect) {
          setCalendarReady(false);
        }
      }
    } catch {
      setCalEvents([]);
      setCalendarReady(false);
    } finally {
      setCalLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    if (view === 'log') void loadLog();
    if (view === 'calendar') void loadCalendar();
  }, [view, loadLog, loadCalendar]);

  const handleCreateCalendarEvent = async () => {
    if (!calendarReady) {
      toast(
        isAr
          ? 'تقويم جوجل غير متصل — أعد ربط جوجل مع صلاحية التقويم'
          : 'Google Calendar Not Connected — reconnect Google with Calendar permission',
        'error',
      );
      return;
    }
    if (!calTitle.trim() || !calStart || !calEnd) {
      toast(isAr ? 'أكمل العنوان ووقت البداية والنهاية' : 'Fill title, start, and end', 'error');
      return;
    }
    setCalBusy(true);
    try {
      const startIso = new Date(calStart).toISOString();
      const endIso = new Date(calEnd).toISOString();
      const res = await createGoogleCalendarEventApi(storeId, {
        summary: calTitle.trim(),
        description: calNotes.trim(),
        location: calLocation.trim(),
        start: startIso,
        end: endIso,
        timezone: 'Asia/Riyadh',
        attendee_email: calAttendee.trim() || undefined,
        order_number: calOrder.trim() || undefined,
        event_type: calType,
      });
      if (!res?.success) {
        toast(res?.message || (isAr ? 'فشل إنشاء الحدث' : 'Could not create event'), 'error');
        if (res?.needs_reconnect) setCalendarReady(false);
        return;
      }
      toast(isAr ? 'تم إضافة الحدث إلى تقويم جوجل' : 'Event added to Google Calendar', 'success');
      setCalTitle('');
      setCalNotes('');
      setCalOrder('');
      setCalAttendee('');
      setCalLocation('');
      await loadCalendar();
    } catch (e: any) {
      toast(e?.message || (isAr ? 'فشل إنشاء الحدث' : 'Could not create event'), 'error');
    } finally {
      setCalBusy(false);
    }
  };

  const pushComposeToCalendar = () => {
    if (subject.trim()) setCalTitle(subject.trim());
    if (toEmail.trim()) setCalAttendee(toEmail.trim());
    if (body.trim()) setCalNotes(body.trim().slice(0, 2000));
    setCalType('followup');
    setView('calendar');
  };

  const handleRequestOtp = async () => {
    if (!fromEmail.trim()) {
      toast(isAr ? 'أدخل البريد أولاً' : 'Enter email first', 'error');
      return;
    }
    setOtpBusy(true);
    setDevCode(null);
    try {
      const res = await requestEmailAgentConnectOtpApi(storeId, fromEmail.trim());
      setOtpSent(true);
      if (res?.dev_code) setDevCode(String(res.dev_code));
      toast(
        res?.delivery === 'email'
          ? isAr
            ? 'تم إرسال رمز التحقق إلى بريدك'
            : 'Verification code sent to your email'
          : isAr
            ? 'رمز التحقق جاهز (SMTP غير مفعّل للإرسال الحقيقي)'
            : 'Code ready (real SMTP not sending — use on-screen code)',
        'success',
      );
    } catch (e: any) {
      toast(e?.message || (isAr ? 'فشل إرسال الرمز' : 'Failed to send code'), 'error');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode.trim()) {
      toast(isAr ? 'أدخل رمز التحقق' : 'Enter verification code', 'error');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await verifyEmailAgentConnectOtpApi(storeId, fromEmail.trim(), otpCode.trim());
      if (!res?.success) {
        toast(res?.message || (isAr ? 'رمز غير صالح' : 'Invalid code'), 'error');
        return;
      }
      setVerified(true);
      setConnected(Boolean(res?.data?.connected));
      setOtpSent(false);
      setOtpCode('');
      setDevCode(null);
      toast(isAr ? 'تم التحقق من البريد لهذا المتجر' : 'Email verified for this store', 'success');
      await loadSettings();
    } catch (e: any) {
      toast(e?.message || (isAr ? 'فشل التحقق' : 'Verification failed'), 'error');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSaveSmtp = async () => {
    if (!channelsSnapshot || !templatesSnapshot) {
      toast(isAr ? 'انتظر تحميل الإعدادات' : 'Wait for settings to load', 'error');
      return;
    }
    setSavingSmtp(true);
    try {
      const prevEmail = channelsSnapshot.email || {};
      const prevSmtp = prevEmail.smtp || {};
      const nextSmtp: Record<string, unknown> = {
        ...prevSmtp,
        host: smtpHost.trim(),
        port: Number(smtpPort) || 465,
        encryption: Number(smtpPort) === 587 ? 'tls' : 'ssl',
        username: smtpUser.trim(),
        from_address: fromEmail.trim() || prevSmtp.from_address,
        from_name: fromName.trim() || prevSmtp.from_name,
      };
      if (smtpPass.trim()) {
        nextSmtp.password = smtpPass.trim();
      }
      await updateNotificationSettingsApi(
        {
          channels: {
            ...channelsSnapshot,
            email: {
              ...prevEmail,
              enabled: true,
              provider: 'smtp',
              from_address: fromEmail.trim() || prevEmail.from_address,
              from_name: fromName.trim() || prevEmail.from_name,
              allow_platform_mail: allowPlatformMail,
              smtp: nextSmtp,
            },
          },
          templates: templatesSnapshot,
          merchant_alert_phones: merchantPhones,
          merchant_alert_emails: merchantEmails,
        },
        storeId,
      );
      toast(isAr ? 'تم حفظ إعدادات البريد' : 'Email settings saved', 'success');
      setSmtpPass('');
      await loadSettings();
    } catch (e: any) {
      toast(e?.message || (isAr ? 'فشل الحفظ' : 'Save failed'), 'error');
    } finally {
      setSavingSmtp(false);
    }
  };

  const handleAiDraft = async () => {
    const brief = aiBrief.trim() || subject.trim() || body.trim();
    if (!brief) {
      toast(
        isAr ? 'اكتب فكرة قصيرة للإيميل أولاً' : 'Write a short email idea first',
        'error',
      );
      return;
    }
    setAiBusy(true);
    try {
      const prompt = isAr
        ? `اكتب إيميل متجر سعودي احترافي للعميل. اللغة عربية فصحى واضحة.
المتجر: ${storeName || 'المتجر'}
الموضوع الحالي: ${subject || '(اقترح موضوعاً)'}
الفكرة: ${brief}
أرجع فقط بهذا الشكل:
SUBJECT: ...
BODY:
...نص الإيميل...`
        : `Write a professional Saudi store customer email in clear English.
Store: ${storeName || 'Store'}
Current subject: ${subject || '(suggest one)'}
Brief: ${brief}
Return ONLY in this format:
SUBJECT: ...
BODY:
...email body...`;

      const res = await runAiSuiteText(storeId, prompt);
      if (res?.payment_required || res?.code === 'payment_required') {
        toast(
          isAr
            ? 'أدوات النص بالذكاء تتطلب تفعيل الباقة'
            : 'AI text tools require plan unlock',
          'error',
        );
        if (!isCoffeeAiToolsPageHidden(storeId)) onNavigateTab?.('ai-media');
        return;
      }
      const content = String(res?.data?.content || '').trim();
      if (!content) {
        toast(res?.message || (isAr ? 'لم يُرجع الذكاء نصاً' : 'AI returned no text'), 'error');
        return;
      }
      const subjMatch = content.match(/SUBJECT:\s*(.+)/i);
      const bodyMatch = content.match(/BODY:\s*([\s\S]*)/i);
      if (subjMatch?.[1]) setSubject(subjMatch[1].trim());
      if (bodyMatch?.[1]) setBody(bodyMatch[1].trim());
      else if (!subjMatch) setBody(content);
      toast(isAr ? 'تم تجهيز المسودة — راجع ثم أرسل' : 'Draft ready — review then send', 'success');
    } catch (e: any) {
      toast(e?.message || (isAr ? 'فشل توليد النص' : 'AI draft failed'), 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSend = async () => {
    if (!connected) {
      toast(
        isAr
          ? 'البريد غير متصل — أكمل التحقق وSMTP أولاً'
          : 'Email Not Connected — finish verify + SMTP first',
        'error',
      );
      setView('connect');
      return;
    }
    if (!toEmail.trim() || !subject.trim() || !body.trim()) {
      toast(isAr ? 'أكمل المستلم والموضوع والنص' : 'Fill recipient, subject, and body', 'error');
      return;
    }
    setSendBusy(true);
    try {
      const res = await sendEmailAgentComposeApi(storeId, {
        to: toEmail.trim(),
        subject: subject.trim(),
        body_text: body.trim(),
      });
      if (!res?.success) {
        toast(res?.message || (isAr ? 'فشل الإرسال' : 'Send failed'), 'error');
        return;
      }
      toast(isAr ? 'تم إرسال الإيميل' : 'Email sent', 'success');
      setBody('');
      setSubject('');
      setAiBrief('');
    } catch (e: any) {
      toast(e?.message || (isAr ? 'فشل الإرسال' : 'Send failed'), 'error');
    } finally {
      setSendBusy(false);
    }
  };

  const statusBadge = connected ? (
    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
      {isAr ? 'متصل' : 'Connected'}
    </span>
  ) : (
    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-600">
      {isAr ? 'غير متصل' : 'Not Connected'}
    </span>
  );

  const inputClass =
    'w-full px-3 py-2.5 rounded-xl border text-sm font-semibold outline-none focus:ring-2';
  const inputStyle = {
    background: 'var(--surface)',
    borderColor: 'var(--border)',
    color: 'var(--text)',
  } as const;

  return (
    <div
      className="u-page w-full p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto min-w-0"
      style={{ fontFamily: 'var(--font-ui)', color: 'var(--text)' }}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {view !== null ? (
      <div
        className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-lg shrink-0"
              style={{ background: 'var(--portal-cta)' }}
            >
              <Mail className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black" style={{ color: 'var(--text)' }}>
                  {isAr ? 'وكيل البريد الإلكتروني' : 'Email Agent'}
                </h1>
                {storeName ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                    {storeName}
                  </span>
                ) : null}
                {statusBadge}
              </div>
              <p className="text-sm mt-0.5 font-semibold" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'بريد + ذكاء + تقويم جوجل للتجارة (توصيل · مواعيد · متابعة).'
                  : 'Email + AI + Google Calendar for commerce (delivery · appointments · follow-up).'}
              </p>
            </div>
          </div>
        </div>
      </div>
      ) : null}

      {view !== null ? (
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => requestClose()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer shadow-xs"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} aria-hidden />
            {isAr ? 'كل أقسام البريد' : 'All email sections'}
          </button>
        </div>
      ) : null}

      {view === null ? (
        <div className="space-y-4">
          {onNavigateTab ? (
            <button
              type="button"
              onClick={() => onNavigateTab('whatsapp')}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer shadow-xs"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} aria-hidden />
              {isAr ? 'كل أقسام التواصل' : 'All communication sections'}
            </button>
          ) : null}
          {loading ? (
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--muted)' }}>
              <Loader2 className="w-4 h-4 animate-spin" />
              {isAr ? 'جاري التحميل…' : 'Loading…'}
            </div>
          ) : null}
          <section className="space-y-3">
            <div className={HUB_GRID}>
              <PortalHubCard
                icon={Settings}
                title={isAr ? 'ربط البريد (رمز التحقق)' : 'Connect email (OTP)'}
                description={
                  isAr
                    ? 'تحقق من عنوان المرسل واحفظ SMTP أو بريد المنصة.'
                    : 'Verify From address and save SMTP or platform mail.'
                }
                onClick={() => setView('connect')}
                isAr={isAr}
              />
              <PortalHubCard
                icon={PenSquare}
                title={isAr ? 'كتابة وإرسال بالذكاء' : 'AI compose & send'}
                description={
                  isAr
                    ? 'الذكاء يكتب المسودة — أنت تراجع وترسل.'
                    : 'AI types the draft — you review and send.'
                }
                onClick={() => setView('compose')}
                isAr={isAr}
              />
              <PortalHubCard
                icon={Inbox}
                title={isAr ? 'سجل الإرسال' : 'Send log'}
                description={
                  isAr
                    ? 'إيميلات هذا المتجر فقط — بدون بيانات وهمية.'
                    : 'This store’s emails only — no fake rows.'
                }
                onClick={() => setView('log')}
                isAr={isAr}
              />
              <PortalHubCard
                icon={CalendarDays}
                title={isAr ? 'تقويم جوجل · التجارة' : 'Google Calendar · commerce'}
                description={
                  isAr
                    ? 'مواعيد التوصيل والمتابعة والمواعيد على تقويم المتجر.'
                    : 'Delivery, follow-up, and appointment events on store calendar.'
                }
                onClick={() => setView('calendar')}
                isAr={isAr}
              />
              {onNavigateTab && !isCoffeeAiToolsPageHidden(storeId) ? (
                <PortalHubCard
                  icon={Sparkles}
                  title={isAr ? 'أدوات الذكاء' : 'AI Tools'}
                  description={
                    isAr
                      ? 'باقات النص والصورة والأتمتة لهذا المتجر.'
                      : 'Text, image, and automation packs for this store.'
                  }
                  onClick={() => onNavigateTab('ai-media')}
                  isAr={isAr}
                />
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {view === 'connect' ? (
        <div
          className="rounded-3xl border p-5 sm:p-6 space-y-5"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-black">{isAr ? 'التحقق وSMTP' : 'OTP verify & SMTP'}</h2>
            {verified ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isAr ? 'تم التحقق' : 'Verified'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                <Unplug className="w-3.5 h-3.5" />
                {isAr ? 'بانتظار التحقق' : 'Awaiting verify'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                {isAr ? 'بريد المرسل (من)' : 'From email'}
              </span>
              <input
                type="email"
                className={inputClass}
                style={inputStyle}
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder="store@example.com"
                dir="ltr"
              />
            </label>
            <label className="space-y-1.5 block">
              <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                {isAr ? 'اسم المرسل' : 'From name'}
              </span>
              <input
                type="text"
                className={inputClass}
                style={inputStyle}
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                placeholder={storeName || (isAr ? 'اسم المتجر' : 'Store name')}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2 items-end">
            <button
              type="button"
              disabled={otpBusy}
              onClick={() => void handleRequestOtp()}
              className="unity-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {otpBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
              {isAr ? 'إرسال رمز التحقق' : 'Send OTP'}
            </button>
            {otpSent || devCode ? (
              <>
                <input
                  type="text"
                  inputMode="numeric"
                  className={`${inputClass} max-w-[160px]`}
                  style={inputStyle}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder={isAr ? 'الرمز' : 'Code'}
                  dir="ltr"
                />
                <button
                  type="button"
                  disabled={otpBusy}
                  onClick={() => void handleVerifyOtp()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-60"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--surface)' }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isAr ? 'تأكيد الرمز' : 'Verify OTP'}
                </button>
              </>
            ) : null}
          </div>
          {devCode ? (
            <p className="text-xs font-mono font-bold text-amber-700 dark:text-amber-300">
              {isAr ? 'رمز على الشاشة (SMTP غير مرسل):' : 'On-screen code (SMTP not delivering):'} {devCode}
            </p>
          ) : null}

          <div className="border-t pt-4 space-y-4" style={{ borderColor: 'var(--border)' }}>
            <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'بعد التحقق احفظ SMTP الخاص بالمتجر — أو فعّل بريد المنصة. متجر آخر لا يُستخدم أبداً.'
                : 'After verify, save this store’s SMTP — or enable platform mail. Never uses another store.'}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  SMTP host
                </span>
                <input
                  className={inputClass}
                  style={inputStyle}
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="smtp.hostinger.com"
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  Port
                </span>
                <input
                  className={inputClass}
                  style={inputStyle}
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  placeholder="465"
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  Username
                </span>
                <input
                  className={inputClass}
                  style={inputStyle}
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? smtpPassSet
                      ? 'كلمة المرور (اتركها فارغة للإبقاء)'
                      : 'كلمة المرور'
                    : smtpPassSet
                      ? 'Password (leave blank to keep)'
                      : 'Password'}
                </span>
                <input
                  type="password"
                  className={inputClass}
                  style={inputStyle}
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  autoComplete="new-password"
                  dir="ltr"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={allowPlatformMail}
                onChange={(e) => setAllowPlatformMail(e.target.checked)}
                className="rounded"
              />
              <span style={{ color: 'var(--text)' }}>
                {isAr
                  ? 'السماح ببريد المنصة إن لم يُضبط SMTP المتجر'
                  : 'Allow platform mail if store SMTP is empty'}
              </span>
            </label>
            <button
              type="button"
              disabled={savingSmtp}
              onClick={() => void handleSaveSmtp()}
              className="unity-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {savingSmtp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isAr ? 'حفظ الربط' : 'Save connection'}
            </button>
          </div>
        </div>
      ) : null}

      {view === 'compose' ? (
        <div
          className="rounded-3xl border p-5 sm:p-6 space-y-4"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {!connected ? (
            <div
              className="rounded-2xl border px-4 py-3 text-xs font-bold"
              style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
            >
              {isAr
                ? 'غير متصل — اربط البريد أولاً قبل الإرسال.'
                : 'Not Connected — connect email before sending.'}{' '}
              <button
                type="button"
                className="underline cursor-pointer"
                style={{ color: 'var(--accent)' }}
                onClick={() => setView('connect')}
              >
                {isAr ? 'فتح الربط' : 'Open connect'}
              </button>
            </div>
          ) : null}

          <label className="space-y-1.5 block">
            <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              {isAr ? 'إلى' : 'To'}
            </span>
            <input
              type="email"
              className={inputClass}
              style={inputStyle}
              value={toEmail}
              onChange={(e) => setToEmail(e.target.value)}
              placeholder="customer@email.com"
              dir="ltr"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              {isAr ? 'فكرة للذكاء الاصطناعي' : 'AI brief'}
            </span>
            <input
              className={inputClass}
              style={inputStyle}
              value={aiBrief}
              onChange={(e) => setAiBrief(e.target.value)}
              placeholder={
                isAr
                  ? 'مثال: تذكير بلطف أن الطلب جاهز للاستلام في مكة'
                  : 'e.g. polite reminder order is ready for pickup in Makkah'
              }
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => void handleAiDraft()}
              className="unity-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isAr ? 'اكتب بالذكاء' : 'AI type draft'}
            </button>
            <button
              type="button"
              onClick={pushComposeToCalendar}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--surface)' }}
            >
              <CalendarDays className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              {isAr ? 'أضف إلى تقويم جوجل' : 'Add to Google Calendar'}
            </button>
          </div>

          <label className="space-y-1.5 block">
            <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              {isAr ? 'الموضوع' : 'Subject'}
            </span>
            <input
              className={inputClass}
              style={inputStyle}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
              {isAr ? 'نص الرسالة' : 'Body'}
            </span>
            <textarea
              className={`${inputClass} min-h-[180px] resize-y`}
              style={inputStyle}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>

          <button
            type="button"
            disabled={sendBusy || !connected}
            onClick={() => void handleSend()}
            className="unity-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {sendBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {isAr ? 'إرسال من التاجر' : 'Merchant send'}
          </button>
        </div>
      ) : null}

      {view === 'calendar' ? (
        <div
          className="rounded-3xl border p-5 sm:p-6 space-y-5"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5" style={{ color: 'var(--accent)' }} />
              <h2 className="text-sm font-black">
                {isAr ? 'تقويم جوجل للتجارة الإلكترونية' : 'Google Calendar for e-commerce'}
              </h2>
              {calendarReady ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
                  {isAr ? 'متصل' : 'Connected'}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 text-slate-600 border border-slate-300">
                  {isAr ? 'غير متصل' : 'Not Connected'}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowGoogleModal(true)}
              className="unity-btn-primary inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              {googleConnected && !calendarReady
                ? isAr
                  ? 'إعادة ربط مع التقويم'
                  : 'Reconnect + Calendar'
                : googleConnected
                  ? isAr
                    ? 'إدارة ربط جوجل'
                    : 'Manage Google'
                  : isAr
                    ? 'ربط جوجل'
                    : 'Connect Google'}
            </button>
          </div>

          <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'أحداث حقيقية لهذا المتجر فقط: توصيل · موعد · متابعة طلب. بدون بيانات وهمية.'
              : 'Real events for this store only: delivery · appointment · order follow-up. No fake rows.'}
          </p>

          {!calendarReady ? (
            <div
              className="rounded-2xl border px-4 py-3 text-xs font-bold"
              style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
            >
              {isAr
                ? 'اربط حساب جوجل واسمح بصلاحية التقويم، ثم أنشئ أحداث التوصيل والمتابعة هنا.'
                : 'Connect Google and allow Calendar, then create delivery / follow-up events here.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'نوع الحدث' : 'Event type'}
                </span>
                <select
                  className={inputClass}
                  style={inputStyle}
                  value={calType}
                  onChange={(e) => setCalType(e.target.value as typeof calType)}
                >
                  <option value="delivery">{isAr ? 'توصيل' : 'Delivery'}</option>
                  <option value="appointment">{isAr ? 'موعد' : 'Appointment'}</option>
                  <option value="followup">{isAr ? 'متابعة طلب' : 'Order follow-up'}</option>
                  <option value="custom">{isAr ? 'مخصص' : 'Custom'}</option>
                </select>
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'عنوان الحدث' : 'Event title'}
                </span>
                <input
                  className={inputClass}
                  style={inputStyle}
                  value={calTitle}
                  onChange={(e) => setCalTitle(e.target.value)}
                  placeholder={isAr ? 'توصيل طلب #…' : 'Delivery order #…'}
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'البداية' : 'Start'}
                </span>
                <input
                  type="datetime-local"
                  className={inputClass}
                  style={inputStyle}
                  value={calStart}
                  onChange={(e) => setCalStart(e.target.value)}
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'النهاية' : 'End'}
                </span>
                <input
                  type="datetime-local"
                  className={inputClass}
                  style={inputStyle}
                  value={calEnd}
                  onChange={(e) => setCalEnd(e.target.value)}
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'بريد العميل (اختياري)' : 'Customer email (optional)'}
                </span>
                <input
                  type="email"
                  className={inputClass}
                  style={inputStyle}
                  value={calAttendee}
                  onChange={(e) => setCalAttendee(e.target.value)}
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 block">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'رقم الطلب (اختياري)' : 'Order number (optional)'}
                </span>
                <input
                  className={inputClass}
                  style={inputStyle}
                  value={calOrder}
                  onChange={(e) => setCalOrder(e.target.value)}
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 block md:col-span-2">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'الموقع' : 'Location'}
                </span>
                <input
                  className={inputClass}
                  style={inputStyle}
                  value={calLocation}
                  onChange={(e) => setCalLocation(e.target.value)}
                  placeholder={isAr ? 'مكة · جدة · …' : 'Makkah · Jeddah · …'}
                />
              </label>
              <label className="space-y-1.5 block md:col-span-2">
                <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'ملاحظات' : 'Notes'}
                </span>
                <textarea
                  className={`${inputClass} min-h-[80px] resize-y`}
                  style={inputStyle}
                  value={calNotes}
                  onChange={(e) => setCalNotes(e.target.value)}
                />
              </label>
              <div className="md:col-span-2">
                <button
                  type="button"
                  disabled={calBusy}
                  onClick={() => void handleCreateCalendarEvent()}
                  className="unity-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {calBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarDays className="w-4 h-4" />}
                  {isAr ? 'إنشاء حدث تجارة' : 'Create commerce event'}
                </button>
              </div>
            </div>
          )}

          <div className="border-t pt-4 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <h3 className="text-xs font-black" style={{ color: 'var(--text)' }}>
              {isAr ? 'الأحداث القادمة' : 'Upcoming events'}
            </h3>
            {calLoading ? (
              <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--muted)' }}>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isAr ? 'جاري التحميل…' : 'Loading…'}
              </div>
            ) : !calendarReady ? null : calEvents.length === 0 ? (
              <p className="text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                {isAr ? 'لا توجد سجلات' : 'No records found'}
              </p>
            ) : (
              <ul className="space-y-2">
                {calEvents.map((ev, idx) => (
                  <li
                    key={String(ev.id || `${ev.start || 'ev'}-${idx}`)}
                    className="rounded-xl border px-3 py-2.5 text-xs"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="font-black" style={{ color: 'var(--text)' }}>
                      {ev.summary || '—'}
                    </div>
                    <div className="font-mono mt-0.5" style={{ color: 'var(--muted)' }} dir="ltr">
                      {ev.start || '—'} → {ev.end || '—'}
                    </div>
                    {ev.html_link ? (
                      <a
                        href={ev.html_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block mt-1 font-bold underline"
                        style={{ color: 'var(--accent)' }}
                      >
                        {isAr ? 'فتح في جوجل' : 'Open in Google'}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}

      {view === 'log' ? (
        <div
          className="rounded-3xl border p-5 sm:p-6 space-y-4"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <h2 className="text-sm font-black">{isAr ? 'سجل البريد' : 'Email log'}</h2>
          {logLoading ? (
            <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--muted)' }}>
              <Loader2 className="w-4 h-4 animate-spin" />
              {isAr ? 'جاري التحميل…' : 'Loading…'}
            </div>
          ) : logItems.length === 0 ? (
            <p className="text-sm font-semibold" style={{ color: 'var(--muted)' }}>
              {isAr ? 'لا توجد سجلات' : 'No records found'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead>
                  <tr style={{ color: 'var(--muted)' }}>
                    <th className="py-2 px-2 font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="py-2 px-2 font-bold">{isAr ? 'المستلم' : 'Recipient'}</th>
                    <th className="py-2 px-2 font-bold">{isAr ? 'الحدث' : 'Event'}</th>
                    <th className="py-2 px-2 font-bold">{isAr ? 'معاينة' : 'Preview'}</th>
                  </tr>
                </thead>
                <tbody>
                  {logItems.map((row) => (
                    <tr key={row.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                      <td className="py-2 px-2 font-bold">{row.status || '—'}</td>
                      <td className="py-2 px-2 font-mono" dir="ltr">
                        {row.recipient || '—'}
                      </td>
                      <td className="py-2 px-2">{row.event || '—'}</td>
                      <td className="py-2 px-2 max-w-[280px] truncate" title={row.preview || ''}>
                        {row.preview || row.error || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      <GoogleConnectModal
        isOpen={showGoogleModal}
        onClose={() => {
          setShowGoogleModal(false);
          if (view === 'calendar') void loadCalendar();
        }}
      />
    </div>
  );
};

export default StoreEmailAgent;
