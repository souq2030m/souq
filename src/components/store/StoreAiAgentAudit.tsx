import React, { useState, useEffect, useCallback } from 'react';
import { usePrefs } from '../../i18n/PrefsContext';
import { useTenant } from '../../context/TenantContext';
import { useToast } from '../common/ToastProvider';
import {
  fetchStoreAudit,
  fixStoreAuditIssue,
  skipStoreAuditIssue,
  unskipStoreAuditIssue,
  type StoreAuditResponse,
  type StoreAuditIssue,
} from '../../services/storeAiAgentApi';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  RefreshCw,
  ExternalLink,
  Wand2,
  CreditCard,
  Truck,
  FileText,
  Building2,
  Search,
  ShoppingBag,
  ArrowRight,
  Info,
  ChevronDown,
  ChevronUp,
  Check,
  Loader2,
  RotateCcw,
} from 'lucide-react';

interface Props {
  onNavigateTab?: (tab: string) => void;
  onBackToOverview?: () => void;
}

export const StoreAiAgentAudit: React.FC<Props> = ({ onNavigateTab, onBackToOverview }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { activeStore } = useTenant();
  const { toast } = useToast();
  const storeId = activeStore?.id || '';

  const [loading, setLoading] = useState(true);
  const [auditData, setAuditData] = useState<StoreAuditResponse | null>(null);
  const [fixingAction, setFixingAction] = useState<string | null>(null);
  const [skippingId, setSkippingId] = useState<string | null>(null);
  const [showSkipped, setShowSkipped] = useState(false);
  const [showResolved, setShowResolved] = useState(false);

  const loadAudit = useCallback(async () => {
    if (!storeId) return;
    try {
      setLoading(true);
      const data = await fetchStoreAudit(storeId);
      setAuditData(data);
    } catch (err: any) {
      console.error('Failed to load store audit:', err);
      toast(
        isAr ? 'تعذر جلب فحص المتجر' : 'Failed to load store audit',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [storeId, isAr, toast]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  const handleFixWithAi = async (issue: StoreAuditIssue) => {
    if (!storeId || !issue.ai_action) return;
    try {
      setFixingAction(issue.ai_action);
      const res = await fixStoreAuditIssue(storeId, issue.ai_action);
      toast(
        isAr
          ? (res.message_ar || 'تم تطبيق الإصلاح الذكي بنجاح بالذكاء الاصطناعي ✓')
          : (res.message || 'AI Auto-fix applied successfully ✓'),
        'success',
      );
      // Reload audit after fix
      await loadAudit();
    } catch (err: any) {
      console.error('AI Fix error:', err);
      toast(
        isAr ? 'تعذر تنفيذ الإصلاح التلقائي' : 'Failed to execute AI fix',
        'error',
      );
    } finally {
      setFixingAction(null);
    }
  };

  const handleSkip = async (issueId: string) => {
    if (!storeId) return;
    try {
      setSkippingId(issueId);
      await skipStoreAuditIssue(storeId, issueId);
      toast(
        isAr
          ? 'تم تأجيل التنبيه ونقله إلى قائمة المراجعة لاحقاً'
          : 'Issue marked as skipped / pending review',
        'info',
      );
      await loadAudit();
    } catch (err: any) {
      toast(isAr ? 'تعذر تأجيل التنبيه' : 'Failed to skip issue', 'error');
    } finally {
      setSkippingId(null);
    }
  };

  const handleUnskip = async (issueId: string) => {
    if (!storeId) return;
    try {
      setSkippingId(issueId);
      await unskipStoreAuditIssue(storeId, issueId);
      toast(
        isAr ? 'تمت استعادة التنبيه إلى قائمة التجهيز' : 'Issue restored to active alerts',
        'success',
      );
      await loadAudit();
    } catch (err: any) {
      toast(isAr ? 'تعذر الاستعادة' : 'Failed to restore issue', 'error');
    } finally {
      setSkippingId(null);
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'payment':
        return CreditCard;
      case 'shipping':
        return Truck;
      case 'tax':
        return FileText;
      case 'store':
        return Building2;
      case 'legal':
        return ShieldCheck;
      case 'seo':
        return Search;
      case 'catalog':
        return ShoppingBag;
      default:
        return Sparkles;
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'payment':
        return 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800';
      case 'shipping':
        return 'border-[color:var(--border)]';
      case 'tax':
        return 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800';
      case 'legal':
        return 'border-[color:var(--border)]';
      case 'seo':
        return 'text-rose-600 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800';
      default:
        return 'border-[color:var(--border)]';
    }
  };

  if (loading && !auditData) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-center">
        <Loader2 className="w-9 h-9 animate-spin mb-3" style={{ color: 'var(--portal-cta)' }} />
        <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>
          {isAr
            ? 'جاري فحص إعدادات المتجر بالكامل (الدفع، الشحن، الضريبة، السياسات، تحسين الظهور)...'
            : 'Auditing complete store setup (Payments, Shipping, Tax, Policies, SEO)...'}
        </p>
        <p className="text-xs font-semibold mt-1" style={{ color: 'var(--muted)' }}>
          {isAr ? 'فحص حقيقي لقاعدة البيانات بدون بيانات وهمية' : 'Real database scan · Zero fake data'}
        </p>
      </div>
    );
  }

  const score = auditData?.health_score ?? 0;
  const issues = auditData?.issues ?? [];
  const skipped = auditData?.skipped ?? [];
  const resolved = auditData?.resolved ?? [];

  /** Holst global tokens — inherit portal light/dark (look rule). */
  const borderAccent = 'color-mix(in srgb, var(--accent) 28%, var(--border))';
  const tint = 'color-mix(in srgb, var(--accent) 12%, var(--surface))';
  const panel: React.CSSProperties = {
    background: 'var(--surface)',
    color: 'var(--text)',
    borderColor: borderAccent,
  };

  return (
    <div
      className="space-y-6 font-[var(--font-ui)]"
      dir={isAr ? 'rtl' : 'ltr'}
      style={{ background: 'color-mix(in srgb, var(--accent) 5%, var(--bg))', color: 'var(--text)' }}
    >
      {/* Top Breadcrumb & Actions Bar */}
      <div
        className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 p-3.5 rounded-2xl border shadow-sm"
        style={panel}
      >
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          {onBackToOverview && (
            <button
              type="button"
              onClick={onBackToOverview}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
              style={{ borderColor: borderAccent, color: 'var(--portal-600, var(--accent))' }}
            >
              <ArrowRight className={`w-3.5 h-3.5 ${isAr ? '' : 'rotate-180'}`} />
              {isAr ? 'العودة لمركز الوكلاء' : 'Back to AI Hub'}
            </button>
          )}
          <span className="text-xs font-semibold truncate" style={{ color: 'var(--muted)' }}>
            {isAr ? 'وكيل إعداد وتدقيق المتجر الذكي' : 'Store Setup & Health Auditor AI Agent'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void loadAudit()}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          style={{ borderColor: borderAccent, color: 'var(--text)' }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {isAr ? 'إعادة فحص المتجر الآن' : 'Re-run Store Audit'}
        </button>
      </div>

      {/* Main Health Gauge Banner — Holst tint */}
      <div
        className="p-4 sm:p-6 rounded-3xl border shadow-sm relative overflow-hidden"
        style={{
          background: tint,
          borderColor: borderAccent,
          color: 'var(--text)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border flex items-center gap-1.5"
                style={{
                  background: 'var(--surface)',
                  color: 'var(--portal-600, var(--accent))',
                  borderColor: borderAccent,
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isAr ? 'وكيل فحص صحة المتجر' : 'AI Store Health Agent'}
              </span>

              <span
                className={`px-3 py-1 rounded-full text-xs font-black uppercase border ${
                  score >= 90
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300'
                    : score >= 60
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300'
                    : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border-red-300'
                }`}
              >
                {auditData?.grade || (isAr ? 'فحص نشط' : 'Audit active')}
              </span>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-black" style={{ color: 'var(--text)' }}>
                {isAr
                  ? `جاهزية المتجر للانطلاق: ${score}%`
                  : `Store Launch Readiness: ${score}%`}
              </h2>
              <p className="text-xs sm:text-sm font-semibold mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'يقوم الوكيل الذكي بفحص طرق الدفع، الشحن، الضرائب، السياسات القانونية، والسيو. يمكنك إصلاح أي نقص يدويّاً أو الطلب من الذكاء الاصطناعي إعداده فوراً مجاناً.'
                  : 'Audits missing payment methods, shipping rates, VAT settings, policies and SEO. Fix manually or let Gemini AI auto-configure them for free.'}
              </p>
            </div>

            {/* Progress Bar — Holst track */}
            <div
              className="w-full rounded-full h-3 overflow-hidden"
              style={{ background: 'color-mix(in srgb, var(--accent) 18%, var(--surface))' }}
            >
              <div
                className="h-full transition-all duration-700 rounded-full"
                style={{
                  width: `${Math.max(score, score === 0 ? 0 : 2)}%`,
                  background:
                    score >= 90
                      ? '#059669'
                      : score >= 60
                        ? '#d97706'
                        : score > 0
                          ? '#e11d48'
                          : 'var(--portal-600, var(--accent))',
                }}
              />
            </div>
          </div>

          {/* Quick KPI Counters Grid — responsive */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 w-full lg:w-auto shrink-0">
            <div className="p-3.5 rounded-2xl border text-center" style={panel}>
              <p className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                {isAr ? 'عناصر ناقصة حرجة' : 'Critical Alerts'}
              </p>
              <p className="text-2xl font-bold mt-0.5" style={{ color: '#e11d48' }}>
                {auditData?.critical_count ?? 0}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl border text-center" style={panel}>
              <p className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                {isAr ? 'تحذيرات مطلوب مراجعتها' : 'Warnings'}
              </p>
              <p className="text-2xl font-bold mt-0.5" style={{ color: '#d97706' }}>
                {auditData?.warning_count ?? 0}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl border text-center" style={panel}>
              <p className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                {isAr ? 'مؤجلة / معلقة' : 'Pending / Skipped'}
              </p>
              <p className="text-2xl font-bold mt-0.5" style={{ color: 'var(--muted)' }}>
                {auditData?.skipped_count ?? 0}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl border text-center" style={panel}>
              <p className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                {isAr ? 'عناصر مكتملة بنجاح' : 'Passed Checks'}
              </p>
              <p className="text-2xl font-bold mt-0.5" style={{ color: '#059669' }}>
                {auditData?.completed_checks ?? 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Pricing & Fee Clarity — Holst / semantic OK */}
      <div
        className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-medium leading-relaxed shadow-sm"
        style={{
          background: 'color-mix(in srgb, #10b981 8%, var(--surface))',
          borderColor: 'color-mix(in srgb, #10b981 35%, var(--border))',
          color: 'var(--text)',
        }}
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-white"
            style={{ background: '#059669' }}
          >
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-semibold" style={{ color: '#059669' }}>
              {isAr ? 'شفافية التكاليف ورسوم سوق: ' : 'Pricing & Platform Fee Transparency: '}
            </span>
            {isAr
              ? 'توليد وإعداد الإعدادات يتم عبر الطبقة المجانية للمنصة. رسوم منصة سوق: ٠ ر.س (مشمولة في باقتك). الحصة معزولة لكل متجر.'
              : 'AI setup uses the platform free tier. Souq fee: 0 SAR (included). Quotas are isolated per store.'}
          </div>
        </div>

        <span
          className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border shrink-0 self-start sm:self-auto"
          style={{
            background: 'color-mix(in srgb, #10b981 14%, var(--surface))',
            color: '#059669',
            borderColor: 'color-mix(in srgb, #10b981 35%, var(--border))',
          }}
        >
          {isAr ? 'مجاني بالكامل ✓' : '100% Free Tier ✓'}
        </span>
      </div>

      {/* ACTIVE ISSUES CHECKLIST */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black flex items-center gap-2" style={{ color: 'var(--text)' }}>
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            {isAr ? 'قائمة النواقص المطلوب إعدادها للمتجر' : 'Required Store Setup Action Items'}
            <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 font-bold">
              {issues.length}
            </span>
          </h3>
        </div>

        {issues.length === 0 ? (
          <div className="p-6 sm:p-8 rounded-2xl border text-center space-y-3 shadow-sm" style={panel}>
            {(auditData?.completed_checks ?? 0) > 0 || score >= 90 ? (
              <>
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center justify-center mx-auto shadow-sm">
                  <Check className="w-6 h-6" />
                </div>
                <h4 className="text-base font-black" style={{ color: 'var(--text)' }}>
                  {isAr
                    ? `تهانينا! متجرك مكتمل بنسبة ${score}% وجاهز للمبيعات`
                    : `Congratulations! Store setup is ${score}% complete`}
                </h4>
                <p className="text-xs font-semibold max-w-md mx-auto" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'تم ضبط كافة طرق الدفع، الشحن، السياسات، الضريبة، والبيانات التعريفية بنجاح.'
                    : 'All payments, shipping, tax settings, policies and SEO metadata are active and verified.'}
                </p>
              </>
            ) : (
              <>
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto shadow-sm"
                  style={{
                    background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                    color: 'var(--accent)',
                  }}
                >
                  <Info className="w-6 h-6" />
                </div>
                <h4 className="text-base font-black" style={{ color: 'var(--text)' }}>
                  {isAr ? 'لا توجد عناصر ناقصة ظاهرة الآن' : 'No open setup items right now'}
                </h4>
                <p className="text-xs font-semibold max-w-md mx-auto" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'درجة الجاهزية من الفحص الحقيقي أعلاه. أعد الفحص إذا تغيّرت إعدادات الدفع أو الشحن.'
                    : 'Readiness score comes from the live audit above. Re-scan if payments or shipping settings changed.'}
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {issues.map((issue) => {
              const Icon = getCategoryIcon(issue.category);
              const colorClass = getCategoryColor(issue.category);
              const isFixing = fixingAction === issue.ai_action;
              const isSkipping = skippingId === issue.id;

              return (
                <div
                  key={issue.id}
                  className="p-5 rounded-2xl border transition-all duration-200 space-y-4"
                  style={{
                    background: 'var(--card)',
                    borderColor: issue.severity === 'critical' ? 'rgba(239, 68, 68, 0.35)' : 'var(--border)',
                  }}
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    {/* Left: Icon & Description */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${colorClass}`}>
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-black" style={{ color: 'var(--text)' }}>
                            {isAr ? issue.title_ar : issue.title_en}
                          </h4>

                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              issue.severity === 'critical'
                                ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                          >
                            {issue.severity === 'critical'
                              ? (isAr ? 'حرج' : 'Critical')
                              : (isAr ? 'مستحسن' : 'Warning')}
                          </span>

                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800" style={{ color: 'var(--muted)' }}>
                            {issue.category.toUpperCase()}
                          </span>
                        </div>

                        <p className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--muted)' }}>
                          {isAr ? issue.description_ar : issue.description_en}
                        </p>

                        <div className="text-[11px] font-bold text-red-600 dark:text-red-400 pt-0.5">
                          ⚠ {isAr ? issue.details_ar : issue.details_en}
                        </div>
                      </div>
                    </div>

                    {/* Right: 3 Action Choices */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-start pt-2 md:pt-0">
                      {/* Action 1: Fix Yourself (Manual deep-link) */}
                      {onNavigateTab && issue.nav_tab && (
                        <button
                          type="button"
                          onClick={() => onNavigateTab(issue.nav_tab)}
                          className="px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer shadow-xs"
                          style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                          title={isAr ? 'فتح صفحة الإعدادات لتعديلها بنفسك' : 'Open settings to edit yourself'}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          {isAr ? 'إصلاح يدوي' : 'Fix Yourself'}
                        </button>
                      )}

                      {/* Action 2: Fix with AI — Holst CTA (real Gemini · store isolated) */}
                      {issue.can_ai_fix && (
                        <button
                          type="button"
                          onClick={() => handleFixWithAi(issue)}
                          disabled={isFixing}
                          className="unity-btn-primary px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 transition-all shadow-md cursor-pointer disabled:opacity-60"
                          title={isAr ? issue.ai_fix_label_ar : issue.ai_fix_label_en}
                        >
                          {isFixing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Wand2 className="w-3.5 h-3.5" />
                          )}
                          {isFixing
                            ? (isAr ? 'جاري الإصلاح الذكي…' : 'Applying AI fix…')
                            : (isAr ? 'إصلاح بالذكاء الاصطناعي' : 'Fix with AI')}
                        </button>
                      )}

                      {/* Action 3: Skip / Pending */}
                      <button
                        type="button"
                        onClick={() => handleSkip(issue.id)}
                        disabled={isSkipping}
                        className="px-3 py-2 rounded-xl border text-xs font-bold text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                        style={{ borderColor: 'var(--border)' }}
                        title={isAr ? 'تأجيل هذا الإعداد للمراجعة لاحقاً' : 'Postpone this item for later review'}
                      >
                        {isSkipping ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {isAr ? 'تأجيل / معلق' : 'Skip / Pending'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SKIPPED / PENDING SECTION */}
      {skipped.length > 0 && (
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={() => setShowSkipped(!showSkipped)}
            className="w-full flex items-center justify-between p-4 rounded-2xl border text-xs font-bold transition-colors cursor-pointer"
            style={{ background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <span>
                {isAr ? 'العناصر المؤجلة للمراجعة لاحقاً' : 'Pending / Postponed Setup Items'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                {skipped.length}
              </span>
            </div>
            {showSkipped ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showSkipped && (
            <div className="space-y-2.5">
              {skipped.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border flex items-center justify-between gap-3 opacity-80 hover:opacity-100 transition-opacity"
                  style={{ background: 'var(--card)', borderColor: 'var(--border)' }}
                >
                  <div>
                    <h5 className="text-xs font-bold line-through text-gray-400">
                      {isAr ? item.title_ar : item.title_en}
                    </h5>
                    <p className="text-[11px] font-semibold text-gray-400 mt-0.5">
                      {isAr ? item.description_ar : item.description_en}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUnskip(item.id)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer shrink-0"
                    style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                  >
                    <RotateCcw className="w-3 h-3 inline me-1" />
                    {isAr ? 'استعادة للتنبيهات' : 'Restore to Active'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* RESOLVED CHECKS SECTION */}
      {resolved.length > 0 && (
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={() => setShowResolved(!showResolved)}
            className="w-full flex items-center justify-between p-4 rounded-2xl border text-xs font-bold transition-colors cursor-pointer"
            style={{ background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span>
                {isAr ? 'الإعدادات المكتملة والمحققة بنجاح' : 'Verified & Completed Setup Items'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {resolved.length}
              </span>
            </div>
            {showResolved ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showResolved && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {resolved.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl border flex items-start gap-3 bg-emerald-50/20 dark:bg-emerald-950/20 border-emerald-200/50 dark:border-emerald-800/50"
                >
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                      {isAr ? item.title_ar : item.title_en}
                    </h5>
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                      ✓ {isAr ? item.details_ar : item.details_en}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
