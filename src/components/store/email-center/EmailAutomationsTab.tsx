import React, { useEffect, useState } from 'react';
import {
  BellRing,
  Bot,
  Clock,
  Edit3,
  HeartHandshake,
  MailCheck,
  MailOpen,
  Play,
  Save,
  Send,
  ShoppingBag,
  ShoppingCart,
  Star,
  Truck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  EMAIL_DYNAMIC_VARIABLES,
  runEmailAutomationTest,
  updateEmailAutomation,
  type EmailAutomation,
  type EmailAutomationsResponse,
  type EmailPublicSettings,
} from '../../../services/emailCenterService';
import { EmailBrandedPreview } from './EmailStatusBadge';

interface Props {
  storeId: string;
  storeName: string;
  automationsData: EmailAutomationsResponse | null;
  settings: EmailPublicSettings | null;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

const WORKFLOW_ICONS: Record<string, { icon: React.ElementType; color: string }> = {
  welcome_new_customer: { icon: UserPlus, color: '#22d3ee' },
  abandoned_cart: { icon: ShoppingCart, color: '#f5c35b' },
  order_confirmation: { icon: ShoppingBag, color: '#14b8a6' },
  shipping_delivery: { icon: Truck, color: '#38bdf8' },
  post_purchase_followup: { icon: HeartHandshake, color: '#a78bfa' },
  product_review_request: { icon: Star, color: '#f59e0b' },
  back_in_stock: { icon: BellRing, color: '#10b981' },
};

export const EmailAutomationsTab: React.FC<Props> = ({
  storeId,
  storeName,
  automationsData,
  settings,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [items, setItems] = useState<EmailAutomation[]>([]);
  const [editing, setEditing] = useState<EmailAutomation | null>(null);
  const [editLang, setEditLang] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const [saving, setSaving] = useState(false);
  const [runTarget, setRunTarget] = useState<EmailAutomation | null>(null);
  const [runEmail, setRunEmail] = useState('');
  const [running, setRunning] = useState(false);

  useEffect(() => {
    setItems(automationsData?.automations ?? []);
  }, [automationsData]);

  const stats = automationsData?.stats ?? {
    active_count: 0,
    total_count: 7,
    total_sent: 0,
    total_delivered: 0,
    open_rate: 0,
  };
  const numFmt = isAr ? 'ar-SA' : 'en-US';

  const formatDelay = (mins: number) => {
    if (mins <= 0) return isAr ? 'فوري' : 'Instant';
    if (mins < 60) return isAr ? `بعد ${mins} دقيقة` : `After ${mins} min`;
    if (mins < 1440) {
      const h = Math.round(mins / 60);
      return isAr ? `بعد ${h} ساعة` : `After ${h} hr`;
    }
    const d = Math.round(mins / 1440);
    return isAr ? `بعد ${d} أيام` : `After ${d} days`;
  };

  const handleToggle = async (auto: EmailAutomation) => {
    const nextEnabled = !auto.enabled;
    setItems((prev) => prev.map((x) => (x.id === auto.id ? { ...x, enabled: nextEnabled } : x)));
    try {
      await updateEmailAutomation(storeId, auto.id, { enabled: nextEnabled });
      onToast(
        nextEnabled
          ? isAr
            ? 'تم تفعيل سير العمل التلقائي.'
            : 'Email automation enabled.'
          : isAr
            ? 'تم إيقاف سير العمل التلقائي.'
            : 'Email automation paused.',
        'success',
      );
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذر التحديث.' : 'Failed to update automation.'), 'error');
    }
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await updateEmailAutomation(storeId, editing.id, {
        enabled: editing.enabled,
        delay_minutes: editing.delay_minutes,
        cooldown_hours: editing.cooldown_hours,
        subject_ar: editing.subject_ar,
        subject_en: editing.subject_en,
        body_ar: editing.body_ar,
        body_en: editing.body_en,
      });
      onToast(isAr ? 'تم حفظ إعدادات الأتمتة.' : 'Automation settings saved.', 'success');
      setEditing(null);
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل الحفظ.' : 'Failed to save.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRunTest = async () => {
    if (!runTarget || !runEmail.trim()) {
      onToast(isAr ? 'أدخل بريد إلكتروني صالح للتشغيل.' : 'Enter a valid recipient email.', 'error');
      return;
    }
    setRunning(true);
    try {
      const res = await runEmailAutomationTest(storeId, runTarget.id, {
        recipient_email: runEmail.trim(),
        language: isAr ? 'ar' : 'en',
      });
      if (res.ok) {
        onToast(isAr ? 'تم إرسال رسالة الأتمتة بنجاح عبر المزود.' : 'Automation email sent via provider.', 'success');
      } else {
        onToast(
          res.data?.error_message ||
            (isAr ? 'لم يتم الإرسال — تحقق من إعداد مزود البريد.' : 'Not sent — check Email Provider settings.'),
          'error',
        );
      }
      setRunTarget(null);
      setRunEmail('');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل التنفيذ.' : 'Execution failed.'), 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-cyan-500/15 text-cyan-500">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'الأتمتات النشطة' : 'Active Automations'}
            </div>
            <div className="text-2xl font-black mt-1">
              {stats.active_count} / {stats.total_count}
            </div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-teal-500/15 text-teal-500">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'الرسائل المؤتمتة المرسلة' : 'Automated Emails Sent'}
            </div>
            <div className="text-2xl font-black mt-1">{stats.total_sent.toLocaleString(numFmt)}</div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-emerald-500/15 text-emerald-500">
            <MailCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'تم تسليمها' : 'Delivered'}
            </div>
            <div className="text-2xl font-black mt-1">{stats.total_delivered.toLocaleString(numFmt)}</div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-amber-500/15 text-amber-500">
            <MailOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'معدل الفتح' : 'Open Rate'}
            </div>
            <div className="text-2xl font-black mt-1 text-teal-500">{stats.open_rate}%</div>
          </div>
        </div>
      </div>

      {/* 7 Automated Workflows Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((auto) => {
          const meta = WORKFLOW_ICONS[auto.workflow_key] || { icon: Bot, color: '#14b8a6' };
          const Icon = meta.icon;
          return (
            <div key={auto.id} className="emc-card p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: `${meta.color}20`, color: meta.color }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-black">{isAr ? auto.name_ar : auto.name_en}</h3>
                    <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--emc-muted)' }}>
                      {isAr ? auto.description_ar : auto.description_en}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={auto.enabled}
                  data-checked={auto.enabled}
                  onClick={() => void handleToggle(auto)}
                  className="emc-toggle"
                >
                  <span className="emc-toggle-thumb" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--emc-surface-2)' }}>
                  <Clock className="w-3 h-3 inline me-1" />
                  {formatDelay(auto.delay_minutes)}
                </span>
                <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--emc-surface-2)' }}>
                  {isAr ? `منع التكرار: ${auto.cooldown_hours}س` : `Cooldown: ${auto.cooldown_hours}h`}
                </span>
                <span className="px-2.5 py-1 rounded-full" style={{ background: 'var(--emc-teal-soft)', color: 'var(--emc-brand)' }}>
                  {isAr ? `مرسلة: ${auto.total_sent}` : `Sent: ${auto.total_sent}`}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--emc-border)' }}>
                <span className="text-[11px] truncate" style={{ color: 'var(--emc-muted)' }}>
                  {auto.trigger_event}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRunTarget(auto)}
                    className="emc-btn-secondary px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    <span>{isAr ? 'تشغيل تجريبي' : 'Trigger'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...auto })}
                    className="emc-btn-primary px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>{isAr ? 'إعداد' : 'Configure'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Configure Automation Modal */}
      {editing ? (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditing(null)}
        >
          <div
            className="emc-card w-full max-w-4xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--emc-border)' }}>
              <h3 className="text-base font-black">{isAr ? editing.name_ar : editing.name_en}</h3>
              <button type="button" onClick={() => setEditing(null)} className="emc-btn-secondary p-1.5 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {isAr ? 'التأخير قبل الإرسال (دقيقة)' : 'Delay Before Send (Minutes)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      className="emc-input"
                      value={editing.delay_minutes}
                      onChange={(e) => setEditing({ ...editing, delay_minutes: Math.max(0, Number(e.target.value)) })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      {isAr ? 'فترة منع التكرار (ساعة)' : 'Duplicate Cooldown (Hours)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      className="emc-input"
                      value={editing.cooldown_hours}
                      onChange={(e) => setEditing({ ...editing, cooldown_hours: Math.max(1, Number(e.target.value)) })}
                    />
                  </div>
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditLang('ar')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${editLang === 'ar' ? 'emc-btn-primary' : 'emc-btn-secondary'}`}
                  >
                    العربية
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditLang('en')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${editLang === 'en' ? 'emc-btn-primary' : 'emc-btn-secondary'}`}
                  >
                    English
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'عنوان البريد' : 'Subject'}</label>
                  <input
                    type="text"
                    className="emc-input"
                    value={editLang === 'ar' ? editing.subject_ar : editing.subject_en}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        [editLang === 'ar' ? 'subject_ar' : 'subject_en']: e.target.value,
                      })
                    }
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">{isAr ? 'محتوى الرسالة' : 'Message Body'}</label>
                  <textarea
                    rows={6}
                    className="emc-input"
                    value={editLang === 'ar' ? editing.body_ar : editing.body_en}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        [editLang === 'ar' ? 'body_ar' : 'body_en']: e.target.value,
                      })
                    }
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {EMAIL_DYNAMIC_VARIABLES.slice(0, 7).map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            [editLang === 'ar' ? 'body_ar' : 'body_en']:
                              `${editLang === 'ar' ? editing.body_ar : editing.body_en} ${v.token}`,
                          })
                        }
                        className="emc-var-chip"
                      >
                        {v.token}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <EmailBrandedPreview
                  storeName={storeName}
                  logoUrl={settings?.brand_logo_url}
                  brandColor={settings?.brand_color || '#14b8a6'}
                  subject={editLang === 'ar' ? editing.subject_ar : editing.subject_en}
                  body={editLang === 'ar' ? editing.body_ar : editing.body_en}
                  ctaLabel={editLang === 'ar' ? 'زيارة المتجر' : 'Visit Store'}
                  showUnsubscribe={editing.email_category === 'marketing'}
                  language={editLang}
                  footerText={editLang === 'ar' ? settings?.footer_ar : settings?.footer_en}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--emc-border)' }}>
              <button type="button" onClick={() => setEditing(null)} className="emc-btn-secondary px-4 py-2 rounded-xl text-xs">
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveEdit()}
                className="emc-btn-primary px-5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ' : 'Save'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Manual Trigger Modal */}
      {runTarget ? (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRunTarget(null)}
        >
          <div className="emc-card w-full max-w-md p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{isAr ? 'تشغيل الأتمتة لبريد محدد' : 'Trigger Automation Email'}</h3>
              <button type="button" onClick={() => setRunTarget(null)} className="emc-btn-secondary p-1 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs" style={{ color: 'var(--emc-muted)' }}>
              {isAr
                ? 'سيتم إرسال رسالة حقيقية عبر مزود البريد المربوط باستخدام قالب هذه الأتمتة.'
                : 'Sends a real email through your configured provider using this workflow template.'}
            </p>
            <input
              type="email"
              className="emc-input"
              value={runEmail}
              onChange={(e) => setRunEmail(e.target.value)}
              placeholder="customer@example.com"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRunTarget(null)} className="emc-btn-secondary px-3.5 py-2 rounded-xl text-xs">
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => void handleRunTest()}
                className="emc-btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{running ? (isAr ? 'جاري الإرسال...' : 'Sending...') : isAr ? 'إرسال الآن' : 'Send Now'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
