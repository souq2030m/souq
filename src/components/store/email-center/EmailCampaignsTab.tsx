import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronRight,
  Layers,
  Mail,
  MailOpen,
  Megaphone,
  MousePointerClick,
  PenSquare,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  createEmailCampaign,
  deleteEmailCampaign,
  EMAIL_DYNAMIC_VARIABLES,
  sendEmailCampaignNow,
  type EmailCampaignsResponse,
  type EmailPublicSettings,
  type EmailRecipientsSummary,
  type EmailTemplate,
} from '../../../services/emailCenterService';
import { EmailBrandedPreview, EmailStatusBadge } from './EmailStatusBadge';

interface Props {
  storeId: string;
  storeName: string;
  campaignsData: EmailCampaignsResponse | null;
  templates: EmailTemplate[];
  recipients: EmailRecipientsSummary | null;
  settings: EmailPublicSettings | null;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

export const EmailCampaignsTab: React.FC<Props> = ({
  storeId,
  storeName,
  campaignsData,
  templates,
  recipients,
  settings,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Campaign wizard state
  const [name, setName] = useState('');
  const [campaignType, setCampaignType] = useState<'promotional' | 'new_collection' | 'discount' | 'back_in_stock'>('promotional');
  const [templateId, setTemplateId] = useState<string>('');
  const [audienceType, setAudienceType] = useState<'all' | 'segment' | 'consented'>('consented');
  const [audienceSegment, setAudienceSegment] = useState('vip');
  const [language, setLanguage] = useState<'ar' | 'en'>(isAr ? 'ar' : 'en');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [ctaLabel, setCtaLabel] = useState(isAr ? 'تسوّق الآن' : 'Shop Now');
  const [ctaUrl, setCtaUrl] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [productName, setProductName] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');

  const campaigns = campaignsData?.campaigns ?? [];
  const kpis = campaignsData?.kpis ?? {
    total_campaigns: 0,
    emails_sent: 0,
    open_rate: 0,
    click_rate: 0,
  };
  const numFmt = isAr ? 'ar-SA' : 'en-US';
  const counts = recipients?.counts;

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.subject.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [campaigns, search, statusFilter]);

  // Dual-series SVG Chart (Open Rate cyan + Click Rate gold) built from real campaign rows
  const chart = useMemo(() => {
    const W = 640;
    const H = 190;
    const padL = 38;
    const padR = 14;
    const padT = 18;
    const padB = 28;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const recent = [...campaigns].reverse().slice(-12);
    const n = recent.length;
    const pts = recent.map((c, i) => {
      const denom = c.total_delivered > 0 ? c.total_delivered : c.total_sent;
      const openRate = denom > 0 ? Math.min(100, (c.total_opened / denom) * 100) : 0;
      const clickRate = denom > 0 ? Math.min(100, (c.total_clicked / denom) * 100) : 0;
      const x = n <= 1 ? padL + innerW / 2 : padL + (i / (n - 1)) * innerW;
      return {
        x,
        openY: padT + innerH - (openRate / 100) * innerH,
        clickY: padT + innerH - (clickRate / 100) * innerH,
        label: (c.sent_at || c.created_at || '').slice(5, 10),
        openRate: Number(openRate.toFixed(1)),
        clickRate: Number(clickRate.toFixed(1)),
      };
    });

    const buildLine = (key: 'openY' | 'clickY') => {
      if (pts.length === 0) return '';
      if (pts.length === 1) return `M ${pts[0].x} ${pts[0][key]}`;
      return pts
        .map((p, i) => {
          if (i === 0) return `M ${p.x} ${p[key]}`;
          const prev = pts[i - 1];
          const cx = (prev.x + p.x) / 2;
          return `C ${cx} ${prev[key]}, ${cx} ${p[key]}, ${p.x} ${p[key]}`;
        })
        .join(' ');
    };
    const openPath = buildLine('openY');
    const clickPath = buildLine('clickY');
    const openArea =
      pts.length > 0 ? `${openPath} L ${pts[pts.length - 1].x} ${padT + innerH} L ${pts[0].x} ${padT + innerH} Z` : '';
    return { W, H, padL, padT, innerH, pts, openPath, clickPath, openArea };
  }, [campaigns]);

  const applyTemplate = (tplId: string) => {
    setTemplateId(tplId);
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    setSubject(language === 'ar' ? tpl.subject_ar || tpl.subject_en : tpl.subject_en || tpl.subject_ar);
    setBodyText(language === 'ar' ? tpl.body_ar || tpl.body_en : tpl.body_en || tpl.body_ar);
    setCtaLabel(language === 'ar' ? tpl.cta_label_ar : tpl.cta_label_en);
  };

  const resetWizard = () => {
    setStep(1);
    setName('');
    setTemplateId('');
    setSubject('');
    setBodyText('');
    setCouponCode('');
    setProductName('');
    setScheduledAt('');
  };

  const handleLaunchCampaign = async (sendNow: boolean) => {
    if (!name.trim() || !subject.trim() || !bodyText.trim()) {
      onToast(isAr ? 'أكمل اسم الحملة والعنوان والمحتوى.' : 'Fill campaign name, subject, and content.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await createEmailCampaign(storeId, {
        name: name.trim(),
        campaign_type: campaignType,
        template_id: templateId || null,
        audience_type: audienceType,
        audience_segment: audienceType === 'segment' ? audienceSegment : undefined,
        language,
        subject: subject.trim(),
        body_text: bodyText.trim(),
        cta_label: ctaLabel.trim(),
        cta_url: ctaUrl.trim(),
        coupon_code: couponCode || undefined,
        product_name: productName || undefined,
        scheduled_at: !sendNow && scheduledAt ? scheduledAt.replace('T', ' ') + ':00' : null,
        send_now: sendNow,
      });
      if (sendNow && res.dispatch) {
        onToast(
          isAr
            ? `تمت معالجة الحملة — مرسل: ${res.dispatch.sent || 0} | محظور: ${res.dispatch.blocked || 0}`
            : `Campaign processed — Sent: ${res.dispatch.sent || 0} | Blocked: ${res.dispatch.blocked || 0}`,
          (res.dispatch.sent || 0) > 0 ? 'success' : 'info',
        );
      } else {
        onToast(
          scheduledAt
            ? isAr
              ? 'تمت جدولة الحملة بنجاح.'
              : 'Campaign scheduled successfully.'
            : isAr
              ? 'تم حفظ الحملة كمسودة.'
              : 'Campaign saved as draft.',
          'success',
        );
      }
      setWizardOpen(false);
      resetWizard();
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل إنشاء الحملة.' : 'Failed to create campaign.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendNow = async (cid: string) => {
    setBusyId(cid);
    try {
      const res = await sendEmailCampaignNow(storeId, cid);
      onToast(
        isAr
          ? `تم الإرسال: ${res.summary.sent || 0} | محظور: ${res.summary.blocked || 0} | فشل: ${res.summary.failed || 0}`
          : `Sent: ${res.summary.sent || 0} | Blocked: ${res.summary.blocked || 0} | Failed: ${res.summary.failed || 0}`,
        (res.summary.sent || 0) > 0 ? 'success' : 'info',
      );
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذر إرسال الحملة.' : 'Failed to send campaign.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (cid: string) => {
    setBusyId(cid);
    try {
      await deleteEmailCampaign(storeId, cid);
      onToast(isAr ? 'تم حذف الحملة.' : 'Campaign deleted.', 'success');
      await onRefresh();
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'تعذر الحذف.' : 'Failed to delete campaign.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* 4 KPI Cards matching Email Campaigns mockup */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-cyan-500/15 text-cyan-500">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'الحملات' : 'Campaigns'}
            </div>
            <div className="text-2xl font-black mt-1">{kpis.total_campaigns.toLocaleString(numFmt)}</div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-teal-500/15 text-teal-500">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'الرسائل المرسلة' : 'Emails Sent'}
            </div>
            <div className="text-2xl font-black mt-1">{kpis.emails_sent.toLocaleString(numFmt)}</div>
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
            <div className="text-2xl font-black mt-1 text-teal-500">{kpis.open_rate}%</div>
          </div>
        </div>

        <div className="emc-kpi-card">
          <div className="emc-kpi-icon bg-yellow-500/15 text-yellow-500">
            <MousePointerClick className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--emc-muted)' }}>
              {isAr ? 'معدل النقر' : 'Click Rate'}
            </div>
            <div className="text-2xl font-black mt-1 text-cyan-500">{kpis.click_rate}%</div>
          </div>
        </div>
      </div>

      {/* Middle Row: 4-Step Create Campaign Box + Campaign Performance Dual Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="emc-card p-5 lg:col-span-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">{isAr ? 'إنشاء حملة بريدية' : 'Create a Campaign'}</h2>
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--emc-muted)' }}>
              {isAr
                ? 'أطلق حملة ترويجية جديدة في 4 خطوات سهلة.'
                : 'Launch a new email campaign in a few simple steps.'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-center">
            {[
              { s: 1 as const, icon: Mail, en: 'Choose Template', ar: 'اختر القالب' },
              { s: 2 as const, icon: Users, en: 'Select Audience', ar: 'حدد الجمهور' },
              { s: 3 as const, icon: PenSquare, en: 'Compose Email', ar: 'صياغة البريد' },
              { s: 4 as const, icon: Send, en: 'Schedule & Send', ar: 'جدولة وإرسال' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.s}
                  type="button"
                  data-active={item.s === 1}
                  onClick={() => {
                    setStep(item.s);
                    setWizardOpen(true);
                  }}
                  className="emc-step-box cursor-pointer hover:border-teal-500"
                >
                  <Icon className="w-5 h-5 text-cyan-500" />
                  <span>{isAr ? item.ar : item.en}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              resetWizard();
              setWizardOpen(true);
            }}
            className="emc-btn-primary w-full py-2.5 rounded-xl text-xs inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إنشاء حملة جديدة' : 'Create New Campaign'}</span>
          </button>
        </div>

        <div className="emc-card p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-black">{isAr ? 'أداء الحملات' : 'Campaign Performance'}</h2>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                {isAr ? 'معدل الفتح' : 'Open Rate'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                {isAr ? 'معدل النقر' : 'Click Rate'}
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${chart.W} ${chart.H}`} className="w-full h-[190px] min-w-[420px]">
              <defs>
                <linearGradient id="emcCampOpenGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 25, 50, 75, 100].map((pct) => {
                const y = chart.padT + chart.innerH * (1 - pct / 100);
                return (
                  <g key={pct}>
                    <line
                      x1={chart.padL}
                      y1={y}
                      x2={chart.W - 14}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.1"
                      strokeDasharray="3 4"
                    />
                    <text x={chart.padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.55">
                      {pct}%
                    </text>
                  </g>
                );
              })}
              {chart.openArea ? <path d={chart.openArea} fill="url(#emcCampOpenGrad)" /> : null}
              {chart.openPath ? <path d={chart.openPath} fill="none" stroke="#22d3ee" strokeWidth="2.4" /> : null}
              {chart.clickPath ? <path d={chart.clickPath} fill="none" stroke="#f5c35b" strokeWidth="2.4" /> : null}
              {chart.pts.map((pt, i) => (
                <g key={i}>
                  <circle cx={pt.x} cy={pt.openY} r="3.2" fill="#22d3ee" />
                  <circle cx={pt.x} cy={pt.clickY} r="3.2" fill="#f5c35b" />
                  <text x={pt.x} y={chart.H - 8} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.6">
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom: Campaigns List Table */}
      <div className="emc-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-black">{isAr ? 'قائمة الحملات' : 'Campaigns List'}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-3 opacity-55" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'ابحث عن حملة...' : 'Search campaigns...'}
                className="emc-input !ps-8 !py-1.5 text-xs !w-52"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="emc-input !w-auto !py-1.5 text-xs font-bold"
            >
              <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
              <option value="draft">{isAr ? 'مسودة' : 'Draft'}</option>
              <option value="scheduled">{isAr ? 'مجدولة' : 'Scheduled'}</option>
              <option value="completed">{isAr ? 'مكتملة' : 'Completed'}</option>
              <option value="failed">{isAr ? 'فشلت' : 'Failed'}</option>
            </select>
          </div>
        </div>

        {filteredCampaigns.length === 0 ? (
          <div
            className="py-10 text-center rounded-xl border border-dashed text-xs"
            style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}
          >
            {isAr
              ? 'لا توجد حملات مطابقة. اضغط "إنشاء حملة جديدة" للبدء.'
              : 'No campaigns found. Click "Create New Campaign" to launch one.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--emc-border)', color: 'var(--emc-muted)' }}>
                  <th className="text-start py-2.5 font-bold">{isAr ? 'اسم الحملة' : 'Campaign Name'}</th>
                  <th className="text-start py-2.5 font-bold">{isAr ? 'الجمهور' : 'Audience'}</th>
                  <th className="text-start py-2.5 font-bold">{isAr ? 'المرسلة' : 'Sent'}</th>
                  <th className="text-start py-2.5 font-bold">{isAr ? 'معدل الفتح' : 'Open Rate'}</th>
                  <th className="text-start py-2.5 font-bold">{isAr ? 'معدل النقر' : 'Click Rate'}</th>
                  <th className="text-start py-2.5 font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="text-start py-2.5 font-bold">{isAr ? 'التاريخ' : 'Date'}</th>
                  <th className="text-end py-2.5 font-bold">{isAr ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody>
                {filteredCampaigns.map((c) => {
                  const denom = c.total_delivered > 0 ? c.total_delivered : c.total_sent;
                  const oRate = denom > 0 ? ((c.total_opened / denom) * 100).toFixed(1) : '0.0';
                  const cRate = denom > 0 ? ((c.total_clicked / denom) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={c.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--emc-border)' }}>
                      <td className="py-3">
                        <div className="font-extrabold">{c.name}</div>
                        <div className="text-[11px] truncate max-w-[240px]" style={{ color: 'var(--emc-muted)' }}>
                          {c.subject}
                        </div>
                      </td>
                      <td className="py-3 font-semibold">{c.total_recipients.toLocaleString(numFmt)}</td>
                      <td className="py-3 font-semibold">{c.total_sent.toLocaleString(numFmt)}</td>
                      <td className="py-3 font-bold text-teal-500">{oRate}%</td>
                      <td className="py-3 font-bold">{cRate}%</td>
                      <td className="py-3">
                        <EmailStatusBadge status={c.status} isAr={isAr} />
                      </td>
                      <td className="py-3" style={{ color: 'var(--emc-muted)' }}>
                        {(c.sent_at || c.scheduled_at || c.created_at).slice(0, 10)}
                      </td>
                      <td className="py-3 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          {c.status !== 'completed' ? (
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => void handleSendNow(c.id)}
                              className="emc-btn-primary px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1"
                            >
                              <Send className="w-3 h-3" />
                              <span>{isAr ? 'إرسال' : 'Send'}</span>
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => void handleDelete(c.id)}
                            className="emc-btn-secondary p-1.5 rounded-lg text-rose-500"
                            title={isAr ? 'حذف' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4-Step Interactive Campaign Builder Modal */}
      {wizardOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setWizardOpen(false)}
        >
          <div
            className="emc-card w-full max-w-4xl p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--emc-border)' }}>
              <div>
                <h3 className="text-base font-black">{isAr ? 'معالج إنشاء حملة بريدية' : 'New Email Campaign Wizard'}</h3>
                <p className="text-xs" style={{ color: 'var(--emc-muted)' }}>
                  {isAr ? `الخطوة ${step} من 4` : `Step ${step} of 4`}
                </p>
              </div>
              <button type="button" onClick={() => setWizardOpen(false)} className="emc-btn-secondary p-1.5 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Stepper Header */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { s: 1 as const, en: '1. Template', ar: '1. القالب' },
                { s: 2 as const, en: '2. Audience', ar: '2. الجمهور' },
                { s: 3 as const, en: '3. Compose', ar: '3. المحتوى' },
                { s: 4 as const, en: '4. Launch', ar: '4. الإطلاق' },
              ].map((st) => (
                <button
                  key={st.s}
                  type="button"
                  onClick={() => setStep(st.s)}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold cursor-pointer ${
                    step === st.s ? 'emc-btn-primary' : 'emc-btn-secondary'
                  }`}
                >
                  {isAr ? st.ar : st.en}
                </button>
              ))}
            </div>

            {step === 1 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">{isAr ? 'اسم الحملة *' : 'Campaign Name *'}</label>
                    <input
                      type="text"
                      className="emc-input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={isAr ? 'مثال: عروض نهاية الأسبوع' : 'e.g. Weekend Special Offer'}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{isAr ? 'نوع الحملة' : 'Campaign Type'}</label>
                    <select
                      value={campaignType}
                      onChange={(e) => setCampaignType(e.target.value as any)}
                      className="emc-input"
                    >
                      <option value="promotional">{isAr ? 'ترويجية' : 'Promotional'}</option>
                      <option value="new_collection">{isAr ? 'تشكيلة جديدة' : 'New Collection'}</option>
                      <option value="discount">{isAr ? 'خصومات وكوبونات' : 'Discounts & Coupons'}</option>
                      <option value="back_in_stock">{isAr ? 'توفر منتجات' : 'Back in Stock'}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-2">{isAr ? 'اختر قالباً جاهزاً (اختياري)' : 'Choose a Starter Template (Optional)'}</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {templates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl.id)}
                        className="p-3 rounded-xl border text-start cursor-pointer transition-colors"
                        style={{
                          borderColor: templateId === tpl.id ? 'var(--emc-brand)' : 'var(--emc-border)',
                          background: templateId === tpl.id ? 'var(--emc-teal-soft)' : 'var(--emc-surface-2)',
                        }}
                      >
                        <div className="text-xs font-extrabold">{tpl.name}</div>
                        <div className="text-[11px] truncate mt-1" style={{ color: 'var(--emc-muted)' }}>
                          {isAr ? tpl.subject_ar || tpl.subject_en : tpl.subject_en || tpl.subject_ar}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : step === 2 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      id: 'consented' as const,
                      en: 'Marketing Consented',
                      ar: 'الموافقون على التسويق',
                      cnt: counts?.marketing_consented ?? 0,
                    },
                    {
                      id: 'all' as const,
                      en: 'All Valid Customers',
                      ar: 'جميع العملاء',
                      cnt: counts?.valid_email_customers ?? 0,
                    },
                    {
                      id: 'segment' as const,
                      en: 'Specific Segment',
                      ar: 'شريحة محددة',
                      cnt: counts?.vip_customers ?? 0,
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAudienceType(opt.id)}
                      className="p-4 rounded-xl border text-start cursor-pointer"
                      style={{
                        borderColor: audienceType === opt.id ? 'var(--emc-brand)' : 'var(--emc-border)',
                        background: audienceType === opt.id ? 'var(--emc-teal-soft)' : 'var(--emc-surface-2)',
                      }}
                    >
                      <div className="text-xs font-extrabold">{isAr ? opt.ar : opt.en}</div>
                      <div className="text-xl font-black mt-1">{opt.cnt.toLocaleString(numFmt)}</div>
                    </button>
                  ))}
                </div>

                {audienceType === 'segment' ? (
                  <div>
                    <label className="block text-xs font-bold mb-1">{isAr ? 'اختر الشريحة' : 'Select Segment'}</label>
                    <select
                      value={audienceSegment}
                      onChange={(e) => setAudienceSegment(e.target.value)}
                      className="emc-input"
                    >
                      <option value="vip">{isAr ? 'عملاء VIP' : 'VIP Customers'} ({counts?.vip_customers ?? 0})</option>
                      <option value="repeat">{isAr ? 'المشترون المتكررون' : 'Repeat Buyers'} ({counts?.repeat_buyers ?? 0})</option>
                      <option value="new">{isAr ? 'العملاء الجدد' : 'New Customers'} ({counts?.new_customers ?? 0})</option>
                      <option value="consented">{isAr ? 'الموافقون على التسويق' : 'Marketing Consented'} ({counts?.marketing_consented ?? 0})</option>
                    </select>
                  </div>
                ) : null}
              </div>
            ) : step === 3 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold">{isAr ? 'لغة الحملة' : 'Campaign Language'}</label>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setLanguage('ar')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${language === 'ar' ? 'emc-btn-primary' : 'emc-btn-secondary'}`}
                      >
                        العربية
                      </button>
                      <button
                        type="button"
                        onClick={() => setLanguage('en')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${language === 'en' ? 'emc-btn-primary' : 'emc-btn-secondary'}`}
                      >
                        English
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{isAr ? 'عنوان البريد *' : 'Email Subject *'}</label>
                    <input type="text" className="emc-input" value={subject} onChange={(e) => setSubject(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">{isAr ? 'محتوى الحملة *' : 'Email Body *'}</label>
                    <textarea rows={6} className="emc-input" value={bodyText} onChange={(e) => setBodyText(e.target.value)} />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {EMAIL_DYNAMIC_VARIABLES.slice(0, 6).map((v) => (
                        <button
                          key={v.token}
                          type="button"
                          onClick={() => setBodyText((prev) => `${prev} ${v.token}`)}
                          className="emc-var-chip"
                        >
                          {v.token}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold mb-1">{isAr ? 'نص زر الإجراء' : 'CTA Button Label'}</label>
                      <input type="text" className="emc-input" value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">{isAr ? 'كود الخصم' : 'Coupon Code'}</label>
                      <select className="emc-input" value={couponCode} onChange={(e) => setCouponCode(e.target.value)}>
                        <option value="">{isAr ? 'بدون كوبون' : 'None'}</option>
                        {(recipients?.coupons ?? []).map((cp) => (
                          <option key={cp.id} value={cp.code}>{cp.code}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold mb-1">{isAr ? 'منتج مميز' : 'Featured Product'}</label>
                      <select className="emc-input" value={productName} onChange={(e) => setProductName(e.target.value)}>
                        <option value="">{isAr ? 'بدون منتج' : 'None'}</option>
                        {(recipients?.products ?? []).map((pr) => (
                          <option key={pr.id} value={isAr ? pr.name_ar : pr.name}>{isAr ? pr.name_ar : pr.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">{isAr ? 'رابط الزر (اختياري)' : 'CTA URL (Optional)'}</label>
                      <input type="url" className="emc-input" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} placeholder="https://..." />
                    </div>
                  </div>
                </div>
                <div>
                  <EmailBrandedPreview
                    storeName={storeName}
                    logoUrl={settings?.brand_logo_url}
                    brandColor={settings?.brand_color || '#14b8a6'}
                    subject={subject}
                    body={bodyText}
                    ctaLabel={ctaLabel}
                    showUnsubscribe
                    language={language}
                    footerText={language === 'ar' ? settings?.footer_ar : settings?.footer_en}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border space-y-2 text-xs" style={{ borderColor: 'var(--emc-border)', background: 'var(--emc-surface-2)' }}>
                  <div><strong>{isAr ? 'اسم الحملة:' : 'Campaign:'}</strong> {name || '—'}</div>
                  <div><strong>{isAr ? 'العنوان:' : 'Subject:'}</strong> {subject || '—'}</div>
                  <div><strong>{isAr ? 'الجمهور:' : 'Audience:'}</strong> {audienceType} {audienceType === 'segment' ? `(${audienceSegment})` : ''}</div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {isAr ? 'جدولة الإرسال (اتركه فارغاً للحفظ كمسودة أو الإرسال الفوري)' : 'Schedule Send Time (optional)'}
                  </label>
                  <input
                    type="datetime-local"
                    className="emc-input max-w-xs"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Wizard Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--emc-border)' }}>
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                className="emc-btn-secondary px-4 py-2 rounded-xl text-xs"
              >
                {isAr ? 'السابق' : 'Back'}
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
                  className="emc-btn-primary px-5 py-2 rounded-xl text-xs inline-flex items-center gap-1"
                >
                  <span>{isAr ? 'التالي' : 'Next'}</span>
                  <ChevronRight className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleLaunchCampaign(false)}
                    className="emc-btn-secondary px-4 py-2 rounded-xl text-xs"
                  >
                    {scheduledAt ? (isAr ? 'حفظ وجدولة' : 'Save & Schedule') : isAr ? 'حفظ كمسودة' : 'Save Draft'}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleLaunchCampaign(true)}
                    className="emc-btn-primary px-5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submitting ? (isAr ? 'جاري الإطلاق...' : 'Sending...') : isAr ? 'إرسال الحملة الآن' : 'Send Campaign Now'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
