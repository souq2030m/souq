import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Globe,
  Info,
  MonitorSmartphone,
  Plus,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  normalizeAndValidateWhatsAppPhone,
  type WhatsAppLaunchMode,
} from '../../../../utils/whatsappLink';
import type {
  WaCenterActivityLog,
  WaCenterSettings,
  WaCenterSuppressionItem,
} from '../../../../services/whatsappCenterService';

interface Props {
  isAr: boolean;
  logs: WaCenterActivityLog[];
  suppression: WaCenterSuppressionItem[];
  settings: WaCenterSettings | null;
  launchMode?: WhatsAppLaunchMode;
  onChangeLaunchMode?: (mode: WhatsAppLaunchMode) => void;
  logFilter: string;
  onChangeLogFilter: (eventType: string) => void;
  onAddSuppression: (payload: {
    phone: string;
    customer_name?: string;
    reason: string;
  }) => Promise<void>;
  onRemoveSuppression: (id: string) => Promise<void>;
  onSaveSettings: (payload: Partial<WaCenterSettings>) => Promise<void>;
}

const EVENT_LABELS: Record<string, { en: string; ar: string; tone: string }> = {
  link_opened: {
    en: 'WhatsApp Link Opened',
    ar: 'فتح رابط واتساب',
    tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  message_prepared: {
    en: 'Message Prepared',
    ar: 'تجهيز رسالة',
    tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  qr_generated: {
    en: 'QR Code Generated',
    ar: 'إنشاء رمز QR',
    tone: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
  repeat_warning: {
    en: 'Repeat Warning',
    ar: 'تنبيه تكرار',
    tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  blocked_dnc: {
    en: 'Blocked (Do Not Contact)',
    ar: 'ممنوع (عدم تواصل)',
    tone: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  },
  blocked_no_consent: {
    en: 'Blocked (No Consent)',
    ar: 'ممنوع (بدون موافقة)',
    tone: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  },
};

export const WaCenterReportsSettingsTab: React.FC<Props> = ({
  isAr,
  logs,
  suppression,
  settings,
  launchMode = 'desktop_app',
  onChangeLaunchMode,
  logFilter,
  onChangeLogFilter,
  onAddSuppression,
  onRemoveSuppression,
  onSaveSettings,
}) => {
  const [subTab, setSubTab] = useState<'logs' | 'suppression' | 'settings'>('logs');
  const [logSearch, setLogSearch] = useState('');
  const [logPeriod, setLogPeriod] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [logPage, setLogPage] = useState(1);
  const LOG_PAGE_SIZE = 10;

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    const now = Date.now();
    return logs.filter((row) => {
      if (logPeriod !== 'all') {
        const ts = new Date(row.created_at).getTime();
        if (!Number.isNaN(ts)) {
          const d = new Date(ts);
          const today = new Date();
          if (
            logPeriod === 'today' &&
            (d.getFullYear() !== today.getFullYear() ||
              d.getMonth() !== today.getMonth() ||
              d.getDate() !== today.getDate())
          ) {
            return false;
          }
          if (logPeriod === '7d' && now - ts > 7 * 86400 * 1000) return false;
          if (logPeriod === '30d' && now - ts > 30 * 86400 * 1000) return false;
        }
      }
      if (!q) return true;
      return (
        (row.customer_name || '').toLowerCase().includes(q) ||
        (row.phone_normalized || '').toLowerCase().includes(q) ||
        (row.message_preview || '').toLowerCase().includes(q) ||
        (row.actor_name || '').toLowerCase().includes(q)
      );
    });
  }, [logs, logSearch, logPeriod]);

  useEffect(() => {
    setLogPage(1);
  }, [logSearch, logPeriod, logFilter]);

  const totalLogPages = Math.max(1, Math.ceil(filteredLogs.length / LOG_PAGE_SIZE));
  const safeLogPage = Math.min(logPage, totalLogPages);
  const logPageStart = (safeLogPage - 1) * LOG_PAGE_SIZE;
  const paginatedLogs = useMemo(
    () => filteredLogs.slice(logPageStart, logPageStart + LOG_PAGE_SIZE),
    [filteredLogs, logPageStart],
  );

  // Suppression add form
  const [dncPhone, setDncPhone] = useState('');
  const [dncName, setDncName] = useState('');
  const [dncReason, setDncReason] = useState('');
  const [addingDnc, setAddingDnc] = useState(false);

  // Settings form
  const [storePhone, setStorePhone] = useState('');
  const [countryCode, setCountryCode] = useState('966');
  const [repeatHours, setRepeatHours] = useState(24);
  const [hourlyThreshold, setHourlyThreshold] = useState(20);
  const [optOutAr, setOptOutAr] = useState('');
  const [optOutEn, setOptOutEn] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setStorePhone(settings.store_whatsapp_phone || '');
    setCountryCode(settings.default_country_code || '966');
    setRepeatHours(settings.repeat_warning_hours || 24);
    setHourlyThreshold(settings.hourly_alert_threshold || 20);
    setOptOutAr(settings.opt_out_footer_ar || '');
    setOptOutEn(settings.opt_out_footer_en || '');
  }, [settings]);

  const dncPhoneCheck = normalizeAndValidateWhatsAppPhone(dncPhone, countryCode);

  const handleAddDnc = async () => {
    if (!dncPhoneCheck.valid || addingDnc) return;
    setAddingDnc(true);
    try {
      await onAddSuppression({
        phone: dncPhoneCheck.digits,
        customer_name: dncName.trim(),
        reason: dncReason.trim() || (isAr ? 'طلب عدم تواصل من العميل' : 'Customer Do Not Contact request'),
      });
      setDncPhone('');
      setDncName('');
      setDncReason('');
    } finally {
      setAddingDnc(false);
    }
  };

  const handleSaveSettings = async () => {
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      await onSaveSettings({
        store_whatsapp_phone: storePhone.trim(),
        default_country_code: countryCode.trim() || '966',
        repeat_warning_hours: repeatHours,
        hourly_alert_threshold: hourlyThreshold,
        opt_out_footer_ar: optOutAr.trim(),
        opt_out_footer_en: optOutEn.trim(),
      });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'logs' as const, icon: Activity, label: isAr ? 'سجل نشاط الروابط' : 'Activity Logs' },
          {
            id: 'suppression' as const,
            icon: Ban,
            label: isAr
              ? `قائمة عدم التواصل (${suppression.length})`
              : `Do Not Contact List (${suppression.length})`,
          },
          { id: 'settings' as const, icon: Settings, label: isAr ? 'إعدادات المتجر والحماية' : 'Store Safety Settings' },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center gap-2 cursor-pointer transition ${
                active ? 'bg-teal-600 text-white border-teal-600' : 'opacity-80 hover:opacity-100'
              }`}
              style={!active ? { borderColor: 'var(--border)', background: 'var(--surface)' } : undefined}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-tab 1: Activity Logs */}
      {subTab === 'logs' ? (
        <div className="space-y-3">
          <div className="wac-note-card p-3.5 text-xs flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {isAr
                ? 'يعرض هذا السجل عمليات تجهيز الرسائل وفتح روابط واتساب الرسمية فقط. لا يدّعي سوق بوينت إرسال الرسالة أو قراءتها بمجرد فتح رابط واتساب.'
                : 'This log records message preparation and official WhatsApp link openings only. Souq Point never claims a message was sent or read merely because a WhatsApp link was opened.'}
            </p>
          </div>

          <div className="wac-card p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 opacity-50 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder={isAr ? 'بحث بالعميل أو الرقم أو نص الرسالة...' : 'Search by customer, phone, or message...'}
                className="wac-input !ps-9 !py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 opacity-60 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
                <select
                  value={logPeriod}
                  onChange={(e) => setLogPeriod(e.target.value as any)}
                  className="wac-input !w-auto !ps-8 !py-2 text-xs font-bold cursor-pointer"
                >
                  <option value="all">{isAr ? 'كل الفترات' : 'All Periods'}</option>
                  <option value="today">{isAr ? 'اليوم' : 'Today'}</option>
                  <option value="7d">{isAr ? 'آخر 7 أيام' : 'Last 7 Days'}</option>
                  <option value="30d">{isAr ? 'آخر 30 يوم' : 'Last 30 Days'}</option>
                </select>
              </div>

              <select
                value={logFilter}
                onChange={(e) => onChangeLogFilter(e.target.value)}
                className="wac-input !w-auto !py-2 text-xs font-bold cursor-pointer"
              >
                <option value="all">{isAr ? 'كل الأحداث' : 'All Events'}</option>
                <option value="link_opened">{isAr ? 'فتح رابط واتساب' : 'WhatsApp Link Opened'}</option>
                <option value="message_prepared">{isAr ? 'تجهيز رسالة' : 'Message Prepared'}</option>
                <option value="qr_generated">{isAr ? 'إنشاء رمز QR' : 'QR Generated'}</option>
                <option value="repeat_warning">{isAr ? 'تنبيه تكرار' : 'Repeat Warning'}</option>
                <option value="blocked_dnc">{isAr ? 'ممنوع (عدم تواصل)' : 'Blocked (Do Not Contact)'}</option>
                <option value="blocked_no_consent">{isAr ? 'ممنوع (بدون موافقة)' : 'Blocked (No Consent)'}</option>
              </select>
            </div>
          </div>

          <div className="wac-card overflow-hidden">
            {filteredLogs.length === 0 ? (
              <div className="p-10 text-center text-xs opacity-65">
                {isAr ? 'لا توجد سجلات نشاط مطابقة.' : 'No matching WhatsApp activity logs found.'}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr
                        className="border-b opacity-75 bg-slate-50/70 dark:bg-white/[0.02]"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <th className="py-3 px-4 text-start font-bold">{isAr ? 'الحدث' : 'Event'}</th>
                        <th className="py-3 px-3 text-start font-bold">{isAr ? 'العميل / الرقم' : 'Recipient'}</th>
                        <th className="py-3 px-3 text-start font-bold">{isAr ? 'معاينة الرسالة' : 'Message Preview'}</th>
                        <th className="py-3 px-3 text-start font-bold">{isAr ? 'بواسطة' : 'Actor'}</th>
                        <th className="py-3 px-4 text-end font-bold">{isAr ? 'التاريخ' : 'Timestamp'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedLogs.map((row) => {
                        const meta = EVENT_LABELS[row.event_type] || {
                          en: row.event_type,
                          ar: row.event_type,
                          tone: 'bg-slate-500/12',
                        };
                        return (
                          <tr key={row.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.tone}`}>
                                {isAr ? meta.ar : meta.en}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <p className="font-bold">{row.customer_name || (isAr ? 'مشاركة عامة' : 'General Share')}</p>
                              {row.phone_normalized ? (
                                <p className="text-[11px] opacity-70" dir="ltr">
                                  +{row.phone_normalized}
                                </p>
                              ) : null}
                            </td>
                            <td className="py-3 px-3 max-w-[260px] truncate opacity-80">{row.message_preview}</td>
                            <td className="py-3 px-3 whitespace-nowrap opacity-75">{row.actor_name || '—'}</td>
                            <td className="py-3 px-4 text-end whitespace-nowrap opacity-70" dir="ltr">
                              {row.created_at}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer */}
                <div
                  className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <p className="opacity-70 font-medium">
                    {isAr
                      ? `عرض ${logPageStart + 1}–${Math.min(logPageStart + LOG_PAGE_SIZE, filteredLogs.length)} من ${filteredLogs.length.toLocaleString()} سجل`
                      : `Showing ${logPageStart + 1}–${Math.min(logPageStart + LOG_PAGE_SIZE, filteredLogs.length)} of ${filteredLogs.length.toLocaleString()} logs`}
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safeLogPage <= 1}
                      onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                      className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-35 hover:border-teal-500/45"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <ChevronLeft className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
                    </button>
                    <span className="px-2.5 text-xs font-bold tabular-nums">
                      {safeLogPage} / {totalLogPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeLogPage >= totalLogPages}
                      onClick={() => setLogPage((p) => Math.min(totalLogPages, p + 1))}
                      className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-35 hover:border-teal-500/45"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <ChevronRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* Sub-tab 2: Do Not Contact (Suppression) List */}
      {subTab === 'suppression' ? (
        <div className="space-y-4">
          <div className="wac-card p-5 space-y-3">
            <h3 className="text-sm font-extrabold">
              {isAr ? 'إضافة رقم إلى قائمة عدم التواصل' : 'Add Number to Do Not Contact List'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="tel"
                dir="ltr"
                value={dncPhone}
                onChange={(e) => setDncPhone(e.target.value)}
                placeholder="+966 5X XXX XXXX"
                className="wac-input"
              />
              <input
                type="text"
                value={dncName}
                onChange={(e) => setDncName(e.target.value)}
                placeholder={isAr ? 'اسم العميل (اختياري)' : 'Customer name (optional)'}
                className="wac-input"
              />
              <input
                type="text"
                value={dncReason}
                onChange={(e) => setDncReason(e.target.value)}
                placeholder={isAr ? 'السبب (مثال: طلب إلغاء اشتراك)' : 'Reason (e.g. Opt-out request)'}
                className="wac-input"
              />
              <button
                type="button"
                disabled={!dncPhoneCheck.valid || addingDnc}
                onClick={handleAddDnc}
                className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'حظر التواصل' : 'Add to DNC'}</span>
              </button>
            </div>
          </div>

          <div className="wac-card overflow-x-auto">
            {suppression.length === 0 ? (
              <div className="p-10 text-center text-xs opacity-65">
                {isAr ? 'قائمة عدم التواصل فارغة حاليًا.' : 'The Do Not Contact list is currently empty.'}
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b opacity-70" style={{ borderColor: 'var(--border)' }}>
                    <th className="py-3 px-4 text-start font-bold">{isAr ? 'الرقم' : 'Phone'}</th>
                    <th className="py-3 px-3 text-start font-bold">{isAr ? 'العميل' : 'Customer'}</th>
                    <th className="py-3 px-3 text-start font-bold">{isAr ? 'السبب' : 'Reason'}</th>
                    <th className="py-3 px-3 text-start font-bold">{isAr ? 'التاريخ' : 'Added At'}</th>
                    <th className="py-3 px-4 text-end font-bold">{isAr ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody>
                  {suppression.map((item) => (
                    <tr key={item.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border)' }}>
                      <td className="py-3 px-4 font-extrabold" dir="ltr">
                        {item.phone_formatted || `+${item.phone_normalized}`}
                      </td>
                      <td className="py-3 px-3">{item.customer_name || '—'}</td>
                      <td className="py-3 px-3">{item.reason}</td>
                      <td className="py-3 px-3 opacity-70" dir="ltr">
                        {item.created_at}
                      </td>
                      <td className="py-3 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => onRemoveSuppression(item.id)}
                          className="p-1.5 rounded-lg border text-rose-500 cursor-pointer hover:bg-rose-500/10"
                          style={{ borderColor: 'var(--border)' }}
                          title={isAr ? 'إزالة' : 'Remove'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}

      {/* Sub-tab 3: Store Safety Settings */}
      {subTab === 'settings' ? (
        <div className="wac-card p-5 space-y-4">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed font-medium">
              {isAr
                ? 'حماية حساب التاجر: يعمل مركز واتساب المجاني عبر الروابط الرسمية فقط (تطبيق واتساب المباشر أو https://wa.me/). لا يطلب سوق بوينت ولا يخزن كلمات مرور أو جلسات دخول أو ملفات Cookies الخاصة بواتساب، ولا يرسل أي رسالة تلقائيًا بدون ضغط التاجر على إرسال.'
                : 'Merchant Account Protection: Free WhatsApp Center uses official WhatsApp links only (WhatsApp Desktop/Mobile App or https://wa.me/). Souq Point never requests or stores WhatsApp passwords, login sessions, or cookies, and never sends messages automatically.'}
            </p>
          </div>

          {onChangeLaunchMode ? (
            <div
              className="rounded-xl border p-4 space-y-3"
              style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
            >
              <div>
                <h4 className="text-xs font-extrabold">
                  {isAr ? 'طريقة فتح محادثات واتساب (منع إعادة التحميل)' : 'WhatsApp Opening Mode (Prevent Reloads)'}
                </h4>
                <p className="text-[11px] opacity-70 mt-0.5">
                  {isAr
                    ? 'اختر فتح المحادثات مباشرة داخل تطبيق واتساب المثبّت على جهازك لتجنب إعادة تحميل واتساب ويب مع كل رسالة.'
                    : 'Choose WhatsApp Desktop/Mobile App to jump straight to each chat in under 1 second without reloading WhatsApp Web.'}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onChangeLaunchMode('desktop_app')}
                  className={`p-3 rounded-xl border text-start cursor-pointer transition flex items-start gap-3 ${
                    launchMode === 'desktop_app'
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={launchMode === 'desktop_app' ? undefined : { borderColor: 'var(--border)' }}
                >
                  <MonitorSmartphone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold">
                      {isAr ? 'تطبيق واتساب (موصى به — بدون إعادة تحميل)' : 'WhatsApp App (Recommended — Zero Reload)'}
                    </p>
                    <p className="text-[11px] opacity-75 leading-relaxed">
                      {isAr
                        ? 'يستخدم بروتوكول whatsapp:// الرسمي لفتح تطبيق واتساب على الكمبيوتر أو الجوال فوراً بدون فتح تبويب متصفح جديد. في أول مرة، فعّل خيار السماح الدائم في المتصفح.'
                        : 'Uses the official whatsapp:// app link to open WhatsApp Desktop/Mobile instantly with no browser tab or reload. On first click, tick "Always allow" in your browser.'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onChangeLaunchMode('web_link')}
                  className={`p-3 rounded-xl border text-start cursor-pointer transition flex items-start gap-3 ${
                    launchMode === 'web_link'
                      ? 'border-teal-500 bg-teal-500/10'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={launchMode === 'web_link' ? undefined : { borderColor: 'var(--border)' }}
                >
                  <Globe className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold">
                      {isAr ? 'رابط المتصفح (https://wa.me/ — تبويب واحد)' : 'Browser Link (https://wa.me/ — Single Tab)'}
                    </p>
                    <p className="text-[11px] opacity-75 leading-relaxed">
                      {isAr
                        ? 'يفتح رابط wa.me الرسمي في علامة تبويب واحدة قابلة لإعادة الاستخدام (مناسب إذا لم يكن تطبيق واتساب مثبّتاً على جهازك).'
                        : 'Opens official wa.me links in a single reusable browser tab (best if WhatsApp Desktop App is not installed).'}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold">
                {isAr ? 'رقم واتساب المتجر (للمشاركة والرمز السريع)' : 'Store WhatsApp Number (for sharing & QR)'}
              </label>
              <input
                type="tel"
                dir="ltr"
                value={storePhone}
                onChange={(e) => setStorePhone(e.target.value)}
                placeholder="+966 5X XXX XXXX"
                className="wac-input"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold">
                {isAr ? 'رمز الدولة الافتراضي' : 'Default Country Code'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="966"
                className="wac-input"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold">
                {isAr ? 'نافذة تنبيه تكرار التواصل (ساعات)' : 'Repeat-Contact Warning Window (Hours)'}
              </label>
              <input
                type="number"
                min={1}
                max={168}
                value={repeatHours}
                onChange={(e) => setRepeatHours(Math.max(1, Number(e.target.value) || 24))}
                className="wac-input"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold">
                {isAr ? 'حد تنبيه الاستخدام غير المعتاد (فتحة/ساعة)' : 'Unusual Usage Alert Threshold (Opens/Hour)'}
              </label>
              <input
                type="number"
                min={5}
                max={200}
                value={hourlyThreshold}
                onChange={(e) => setHourlyThreshold(Math.max(5, Number(e.target.value) || 20))}
                className="wac-input"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold">
                {isAr ? 'تذييل إلغاء الاشتراك التسويقي (عربي)' : 'Marketing Opt-Out Footer (Arabic)'}
              </label>
              <input
                type="text"
                dir="rtl"
                value={optOutAr}
                onChange={(e) => setOptOutAr(e.target.value)}
                className="wac-input"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold">
                {isAr ? 'تذييل إلغاء الاشتراك التسويقي (إنجليزي)' : 'Marketing Opt-Out Footer (English)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={optOutEn}
                onChange={(e) => setOptOutEn(e.target.value)}
                className="wac-input"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={savingSettings}
              onClick={handleSaveSettings}
              className="wac-cta-wa px-5 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingSettings
                  ? isAr ? 'جاري الحفظ...' : 'Saving...'
                  : isAr ? 'حفظ الإعدادات' : 'Save Settings'}
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
