import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  SlidersHorizontal,
  Headphones,
  History,
  Ban,
  CheckCircle2,
  RotateCcw,
  Save,
  X,
  Search,
  Activity,
} from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { GlobalModal } from '../common/GlobalModal';
import { MasterLuxePanel, MasterTabPills, masterGhostBtnClass } from './MasterUiKit';
import {
  fetchMasterWhatsAppProtectionOverview,
  updateMasterWhatsAppGlobalPolicyApi,
  updateMasterWhatsAppStoreLimitsApi,
  manualSuspendStoreWhatsAppApi,
  reactivateStoreWhatsAppApi,
  updateMasterWhatsAppSupportRequestApi,
} from '../../services/whatsappManagerService';
import type {
  MasterWhatsAppProtectionOverview,
  MasterWhatsAppStoreProtectionRow,
  WhatsAppPolicyUpdatePayload,
  WhatsAppSupportRequestItem,
} from '../../types/whatsapp';

type PanelTab = 'stores' | 'support' | 'policy' | 'audit';

const DEFAULT_POLICY_FORM: WhatsAppPolicyUpdatePayload = {
  hourly_link_limit: 30,
  daily_link_limit: 100,
  daily_prep_limit: 150,
  burst_window_minutes: 5,
  burst_threshold: 15,
  duplicate_recipient_window_minutes: 30,
  duplicate_recipient_threshold: 5,
  auto_suspend_enabled: true,
  reason: '',
};

export const MasterWhatsAppProtectionPanel: React.FC = () => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();

  const [tab, setTab] = useState<PanelTab>('stores');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<MasterWhatsAppProtectionOverview | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'suspended' | 'active'>('all');
  const [search, setSearch] = useState('');

  // Global policy form
  const [globalForm, setGlobalForm] = useState<WhatsAppPolicyUpdatePayload>(DEFAULT_POLICY_FORM);
  const [savingGlobal, setSavingGlobal] = useState(false);

  // Action Modals
  const [suspendTarget, setSuspendTarget] = useState<MasterWhatsAppStoreProtectionRow | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [reactivateTarget, setReactivateTarget] = useState<MasterWhatsAppStoreProtectionRow | null>(null);
  const [reactivateNote, setReactivateNote] = useState('');
  const [limitsTarget, setLimitsTarget] = useState<MasterWhatsAppStoreProtectionRow | null>(null);
  const [limitsForm, setLimitsForm] = useState<WhatsAppPolicyUpdatePayload>(DEFAULT_POLICY_FORM);
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMasterWhatsAppProtectionOverview({
        status: statusFilter,
        search: search.trim() || undefined,
      });
      setOverview(data);
      if (data.global_policy) {
        setGlobalForm({
          hourly_link_limit: data.global_policy.hourly_link_limit,
          daily_link_limit: data.global_policy.daily_link_limit,
          daily_prep_limit: data.global_policy.daily_prep_limit,
          burst_window_minutes: data.global_policy.burst_window_minutes,
          burst_threshold: data.global_policy.burst_threshold,
          duplicate_recipient_window_minutes: data.global_policy.duplicate_recipient_window_minutes,
          duplicate_recipient_threshold: data.global_policy.duplicate_recipient_threshold,
          auto_suspend_enabled: data.global_policy.auto_suspend_enabled,
          reason: '',
        });
      }
    } catch (err: any) {
      toast(
        err?.message ||
          (isAr
            ? 'تعذر تحميل بيانات حماية استخدام واتساب'
            : 'Failed to load WhatsApp usage protection overview'),
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, isAr, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString(isAr ? 'ar-SA' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const openLimitsModal = (store: MasterWhatsAppStoreProtectionRow) => {
    setLimitsTarget(store);
    setLimitsForm({
      hourly_link_limit: store.thresholds.hourly_link_limit,
      daily_link_limit: store.thresholds.daily_link_limit,
      daily_prep_limit: store.thresholds.daily_prep_limit,
      burst_window_minutes: store.thresholds.burst_window_minutes,
      burst_threshold: store.thresholds.burst_threshold,
      duplicate_recipient_window_minutes: store.thresholds.duplicate_recipient_window_minutes,
      duplicate_recipient_threshold: store.thresholds.duplicate_recipient_threshold,
      auto_suspend_enabled: store.thresholds.auto_suspend_enabled,
      reason: '',
    });
  };

  const handleSaveGlobalPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingGlobal(true);
      await updateMasterWhatsAppGlobalPolicyApi(globalForm);
      toast(
        isAr
          ? 'تم تحديث حدود حماية واتساب الافتراضية للمنصة بنجاح'
          : 'Platform WhatsApp usage protection thresholds updated.',
        'success',
      );
      await load();
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل تحديث السياسة العامة' : 'Failed to update global policy'), 'error');
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleConfirmManualSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget || suspendReason.trim().length < 3) {
      toast(isAr ? 'يرجى إدخال سبب التعليق (٣ أحرف على الأقل)' : 'Please enter a suspension reason (min 3 chars).', 'error');
      return;
    }
    try {
      setActionBusy(true);
      await manualSuspendStoreWhatsAppApi(suspendTarget.store_id, suspendReason.trim());
      toast(
        isAr
          ? `تم تعليق خدمة واتساب للمتجر (${suspendTarget.store_name}) فقط بنجاح`
          : `WhatsApp service suspended for ${suspendTarget.store_name} only.`,
        'success',
      );
      setSuspendTarget(null);
      setSuspendReason('');
      await load();
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل تعليق الخدمة' : 'Suspension failed'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmReactivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reactivateTarget) return;
    try {
      setActionBusy(true);
      await reactivateStoreWhatsAppApi(reactivateTarget.store_id, {
        note: reactivateNote.trim() || undefined,
        resolve_support_requests: true,
      });
      toast(
        isAr
          ? `تمت إعادة تفعيل خدمة واتساب للمتجر (${reactivateTarget.store_name}) بنجاح`
          : `WhatsApp service reactivated for ${reactivateTarget.store_name}.`,
        'success',
      );
      setReactivateTarget(null);
      setReactivateNote('');
      await load();
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل إعادة التفعيل' : 'Reactivation failed'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveStoreLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limitsTarget) return;
    try {
      setActionBusy(true);
      await updateMasterWhatsAppStoreLimitsApi(limitsTarget.store_id, limitsForm);
      toast(
        isAr
          ? `تم تحديث حدود واتساب للمتجر (${limitsTarget.store_name}) بنجاح`
          : `Custom WhatsApp limits saved for ${limitsTarget.store_name}.`,
        'success',
      );
      setLimitsTarget(null);
      await load();
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل حفظ حدود المتجر' : 'Failed to save store limits'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResetStoreLimits = async () => {
    if (!limitsTarget) return;
    try {
      setActionBusy(true);
      await updateMasterWhatsAppStoreLimitsApi(limitsTarget.store_id, {
        reset_to_default: true,
        reason: 'Reset to platform default thresholds',
      });
      toast(
        isAr
          ? 'تمت إعادة حدود المتجر إلى الإعدادات الافتراضية للمنصة'
          : 'Store thresholds reset to platform defaults.',
        'success',
      );
      setLimitsTarget(null);
      await load();
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل إعادة الضبط' : 'Reset failed'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSupportStatusUpdate = async (
    req: WhatsAppSupportRequestItem,
    nextStatus: 'in_review' | 'resolved' | 'rejected',
  ) => {
    try {
      setActionBusy(true);
      await updateMasterWhatsAppSupportRequestApi(req.id, {
        status: nextStatus,
        admin_resolution_note:
          nextStatus === 'in_review'
            ? 'Under Souq Point administrator review'
            : nextStatus === 'resolved'
              ? 'Reviewed and resolved by Souq Point administration'
              : 'Request declined after usage review',
      });
      toast(isAr ? 'تم تحديث حالة طلب الدعم بنجاح' : 'Support request status updated.', 'success');
      await load();
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل تحديث الطلب' : 'Failed to update request'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReactivateFromTicket = async (req: WhatsAppSupportRequestItem) => {
    try {
      setActionBusy(true);
      await reactivateStoreWhatsAppApi(req.store_id, {
        note: `Reactivated following support request ${req.id}`,
        resolve_support_requests: true,
      });
      toast(
        isAr
          ? `تمت إعادة تفعيل خدمة واتساب وإغلاق طلب الدعم للمتجر (${req.store_name})`
          : `Reactivated WhatsApp service and resolved support request for ${req.store_name}.`,
        'success',
      );
      await load();
    } catch (err: any) {
      toast(err?.message || (isAr ? 'فشل إعادة التفعيل' : 'Reactivation failed'), 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const actionLabel = (action: string) => {
    const map: Record<string, { en: string; ar: string }> = {
      auto_suspended: { en: 'Auto Suspended', ar: 'تعليق تلقائي' },
      manual_suspended: { en: 'Manual Suspension', ar: 'تعليق يدوي' },
      reactivated: { en: 'Reactivated', ar: 'إعادة تفعيل' },
      limits_updated: { en: 'Store Limits Updated', ar: 'تحديث حدود متجر' },
      global_policy_updated: { en: 'Global Thresholds Updated', ar: 'تحديث الحدود العامة' },
      support_request_submitted: { en: 'Support Request Submitted', ar: 'تقديم طلب دعم' },
      support_request_updated: { en: 'Support Request Reviewed', ar: 'تحديث طلب دعم' },
    };
    return isAr ? map[action]?.ar || action : map[action]?.en || action;
  };

  const stores = overview?.stores || [];
  const supportRequests = overview?.support_requests || [];
  const auditLogs = overview?.audit_logs || [];
  const summary = overview?.summary;

  const summaryCards = useMemo(
    () => [
      {
        label: isAr ? 'المتاجر المعلّقة' : 'Suspended Stores',
        value: summary?.suspended_stores ?? 0,
        tone: 'var(--tone-danger)',
        icon: ShieldAlert,
      },
      {
        label: isAr ? 'المتاجر النشطة' : 'Active Stores',
        value: summary?.active_stores ?? 0,
        tone: 'var(--tone-success)',
        icon: ShieldCheck,
      },
      {
        label: isAr ? 'طلبات الدعم المفتوحة' : 'Open Support Requests',
        value: summary?.open_support_requests ?? 0,
        tone: 'var(--tone-warn)',
        icon: Headphones,
      },
      {
        label: isAr ? 'نشاط واتساب المراقَب اليوم' : 'Monitored Events Today',
        value: summary?.today_monitored_events ?? 0,
        tone: 'var(--accent)',
        icon: Activity,
      },
    ],
    [summary, isAr],
  );

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      className="mt-6 space-y-4"
      style={{ fontFamily: 'var(--font-ui)', color: 'var(--text)' }}
    >
      {/* Panel Header */}
      <MasterLuxePanel padding="lg" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                color: 'var(--accent)',
              }}
            >
              <ShieldAlert className="w-5 h-5" aria-hidden />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold" style={{ color: 'var(--text)' }}>
                {isAr
                  ? 'حماية استخدام واتساب والتحكم بالخدمة'
                  : 'WhatsApp Usage Protection & Service Control'}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'مراقبة معزولة لكل متجر · حدود قابلة للتهيئة · تعليق تلقائي أو يدوي للمتجر المتأثر فقط · سجل تدقيق كامل'
                  : 'Per-store isolated monitoring · configurable thresholds · store-only suspension & authorized reactivation · full audit log'}
              </p>
            </div>
          </div>

          <button
            type="button"
            className={masterGhostBtnClass}
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {summaryCards.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.label}
                className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold truncate" style={{ color: 'var(--muted)' }}>
                    {c.label}
                  </div>
                  <div className="text-xl font-bold tabular-nums mt-0.5" style={{ color: 'var(--text)' }}>
                    {c.value}
                  </div>
                </div>
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: `color-mix(in srgb, ${c.tone} 14%, transparent)`,
                    color: c.tone,
                  }}
                >
                  <Icon className="w-4 h-4" aria-hidden />
                </div>
              </div>
            );
          })}
        </div>

        {/* Sub-navigation Tabs */}
        <MasterTabPills
          active={tab}
          onChange={(id) => setTab(id as PanelTab)}
          tabs={[
            {
              id: 'stores',
              label: isAr
                ? `المتاجر والتحكم (${stores.length})`
                : `Stores & Control (${stores.length})`,
            },
            {
              id: 'support',
              label: isAr
                ? `طلبات الدعم (${summary?.open_support_requests ?? 0})`
                : `Support Requests (${summary?.open_support_requests ?? 0})`,
            },
            {
              id: 'policy',
              label: isAr ? 'حدود الاستخدام العامة' : 'Configurable Thresholds',
            },
            {
              id: 'audit',
              label: isAr ? 'سجل الإجراءات الإدارية' : 'Admin Audit Log',
            },
          ]}
        />
      </MasterLuxePanel>

      {/* TAB 1: STORES & SERVICE CONTROL */}
      {tab === 'stores' ? (
        <MasterLuxePanel padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3"
                style={{ color: 'var(--muted)' }}
                aria-hidden
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'بحث باسم المتجر أو المعرّف…' : 'Search by store name or ID…'}
                className="w-full ps-9 pe-3 py-2 rounded-xl border text-xs outline-none"
                style={{
                  background: 'var(--input-bg)',
                  color: 'var(--input-fg)',
                  borderColor: 'var(--input-border)',
                }}
              />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['all', 'suspended', 'active'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer"
                  style={
                    statusFilter === st
                      ? {
                          background: 'var(--active-bg)',
                          color: 'var(--active-fg)',
                          borderColor: 'var(--active-bg)',
                        }
                      : {
                          background: 'var(--surface)',
                          color: 'var(--text)',
                          borderColor: 'var(--border)',
                        }
                  }
                >
                  {st === 'all'
                    ? isAr
                      ? 'الكل'
                      : 'All'
                    : st === 'suspended'
                      ? isAr
                        ? 'معلّق'
                        : 'Suspended'
                      : isAr
                        ? 'نشط'
                        : 'Active'}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
              {isAr ? 'جارٍ تحميل بيانات المتاجر…' : 'Loading store protection data…'}
            </div>
          ) : stores.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
              {isAr ? 'لا توجد متاجر مطابقة للفلاتر الحالية.' : 'No stores match the current filters.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs border-separate border-spacing-0 min-w-[820px]">
                <thead>
                  <tr style={{ color: 'var(--table-head)' }}>
                    <th className="py-2.5 px-3 text-start border-b font-bold" style={{ borderColor: 'var(--border)' }}>
                      {isAr ? 'المتجر' : 'Store'}
                    </th>
                    <th className="py-2.5 px-3 text-start border-b font-bold" style={{ borderColor: 'var(--border)' }}>
                      {isAr ? 'الحالة' : 'Status'}
                    </th>
                    <th className="py-2.5 px-3 text-start border-b font-bold" style={{ borderColor: 'var(--border)' }}>
                      {isAr ? 'الاستخدام (ساعة / يوم / تحضير)' : 'Usage (Hourly / Daily / Preps)'}
                    </th>
                    <th className="py-2.5 px-3 text-start border-b font-bold" style={{ borderColor: 'var(--border)' }}>
                      {isAr ? 'سبب التعليق / التفاصيل' : 'Suspension Reason / Notes'}
                    </th>
                    <th className="py-2.5 px-3 text-end border-b font-bold" style={{ borderColor: 'var(--border)' }}>
                      {isAr ? 'الإجراءات' : 'Actions'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stores.map((st) => (
                    <tr key={st.store_id}>
                      <td className="py-3 px-3 border-b align-top" style={{ borderColor: 'var(--border)' }}>
                        <div className="font-bold" style={{ color: 'var(--text)' }}>
                          {isAr ? st.store_name_ar || st.store_name : st.store_name}
                        </div>
                        <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--muted)' }}>
                          {st.store_id}
                        </div>
                        {st.has_custom_limits ? (
                          <span
                            className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold"
                            style={{
                              background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                              color: 'var(--accent)',
                            }}
                          >
                            {isAr ? 'حدود مخصصة' : 'Custom Limits'}
                          </span>
                        ) : null}
                      </td>

                      <td className="py-3 px-3 border-b align-top whitespace-nowrap" style={{ borderColor: 'var(--border)' }}>
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold"
                          style={
                            st.is_suspended
                              ? {
                                  background: 'color-mix(in srgb, var(--tone-danger) 14%, transparent)',
                                  color: 'var(--tone-danger)',
                                }
                              : {
                                  background: 'color-mix(in srgb, var(--tone-success) 14%, transparent)',
                                  color: 'var(--tone-success)',
                                }
                          }
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{
                              background: st.is_suspended ? 'var(--tone-danger)' : 'var(--tone-success)',
                            }}
                          />
                          {st.is_suspended ? (isAr ? 'معلّق' : 'Suspended') : isAr ? 'نشط' : 'Active'}
                        </span>
                        {st.open_support_requests > 0 ? (
                          <div
                            className="text-[10px] font-bold mt-1"
                            style={{ color: 'var(--tone-warn)' }}
                          >
                            {isAr
                              ? `${st.open_support_requests} طلب دعم مفتوح`
                              : `${st.open_support_requests} open support request`}
                          </div>
                        ) : null}
                      </td>

                      <td className="py-3 px-3 border-b align-top tabular-nums" style={{ borderColor: 'var(--border)' }}>
                        <div className="space-y-0.5">
                          <div>
                            <span style={{ color: 'var(--muted)' }}>{isAr ? 'ساعة: ' : 'Hr: '}</span>
                            <strong>
                              {st.usage.hourly_link_opens}/{st.thresholds.hourly_link_limit}
                            </strong>
                            <span className="mx-1.5" style={{ color: 'var(--muted)' }}>
                              ·
                            </span>
                            <span style={{ color: 'var(--muted)' }}>{isAr ? 'يوم: ' : 'Day: '}</span>
                            <strong>
                              {st.usage.daily_link_opens}/{st.thresholds.daily_link_limit}
                            </strong>
                          </div>
                          <div>
                            <span style={{ color: 'var(--muted)' }}>{isAr ? 'تحضير: ' : 'Preps: '}</span>
                            <strong>
                              {st.usage.daily_message_preps}/{st.thresholds.daily_prep_limit}
                            </strong>
                            <span className="mx-1.5" style={{ color: 'var(--muted)' }}>
                              ·
                            </span>
                            <span style={{ color: 'var(--muted)' }}>{isAr ? 'محاولات مرفوضة: ' : 'Blocked: '}</span>
                            <strong>{st.usage.blocked_attempts_today}</strong>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 border-b align-top max-w-xs" style={{ borderColor: 'var(--border)' }}>
                        {st.is_suspended ? (
                          <div className="space-y-0.5">
                            <p className="font-semibold" style={{ color: 'var(--tone-danger)' }}>
                              {st.suspension_reason || (isAr ? 'تجاوز الحد المسموح' : 'Usage threshold exceeded')}
                            </p>
                            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                              {isAr ? 'تاريخ التعليق: ' : 'Suspended: '}
                              {formatDateTime(st.suspended_at)}
                            </p>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--muted)' }}>
                            {st.reactivated_at
                              ? `${isAr ? 'أُعيد تفعيله: ' : 'Reactivated: '}${formatDateTime(st.reactivated_at)}`
                              : isAr
                                ? 'يعمل ضمن الحدود المسموحة'
                                : 'Operating within configured limits'}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 border-b align-top text-end whitespace-nowrap" style={{ borderColor: 'var(--border)' }}>
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                          <button
                            type="button"
                            onClick={() => openLimitsModal(st)}
                            className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            style={{
                              background: 'var(--surface)',
                              borderColor: 'var(--border)',
                              color: 'var(--text)',
                            }}
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden />
                            <span>{isAr ? 'الحدود' : 'Limits'}</span>
                          </button>

                          {st.is_suspended ? (
                            <button
                              type="button"
                              onClick={() => {
                                setReactivateTarget(st);
                                setReactivateNote('');
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              style={{
                                background: 'var(--tone-success)',
                                color: '#ffffff',
                              }}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden />
                              <span>{isAr ? 'إعادة التفعيل' : 'Reactivate'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setSuspendTarget(st);
                                setSuspendReason('');
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              style={{
                                background: 'color-mix(in srgb, var(--tone-danger) 14%, transparent)',
                                color: 'var(--tone-danger)',
                              }}
                            >
                              <Ban className="w-3.5 h-3.5" aria-hidden />
                              <span>{isAr ? 'تعليق يدوي' : 'Suspend'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </MasterLuxePanel>
      ) : null}

      {/* TAB 2: MERCHANT SUPPORT REQUESTS */}
      {tab === 'support' ? (
        <MasterLuxePanel padding="lg" className="space-y-3">
          {supportRequests.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
              {isAr ? 'لا توجد طلبات دعم لتعليق واتساب حالياً.' : 'No WhatsApp suspension support requests yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {supportRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border p-4 space-y-3"
                  style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                          {req.store_name}
                        </span>
                        <span className="text-[11px] font-mono" style={{ color: 'var(--muted)' }}>
                          ({req.store_id})
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            background:
                              req.status === 'resolved'
                                ? 'color-mix(in srgb, var(--tone-success) 15%, transparent)'
                                : req.status === 'rejected'
                                  ? 'color-mix(in srgb, var(--tone-danger) 15%, transparent)'
                                  : 'color-mix(in srgb, var(--tone-warn) 15%, transparent)',
                            color:
                              req.status === 'resolved'
                                ? 'var(--tone-success)'
                                : req.status === 'rejected'
                                  ? 'var(--tone-danger)'
                                  : 'var(--tone-warn)',
                          }}
                        >
                          {req.status}
                        </span>
                      </div>
                      <p className="text-xs font-semibold" style={{ color: 'var(--tone-danger)' }}>
                        {isAr ? 'سبب التعليق: ' : 'Suspension Reason: '}
                        {req.suspension_reason || '—'}
                      </p>
                      {req.merchant_note ? (
                        <p className="text-xs" style={{ color: 'var(--text)' }}>
                          {isAr ? 'ملاحظة التاجر: ' : 'Merchant Note: '}
                          {req.merchant_note}
                        </p>
                      ) : null}
                      <div className="text-[11px] flex flex-wrap gap-x-4 gap-y-1" style={{ color: 'var(--muted)' }}>
                        <span>
                          {isAr ? 'رقم الطلب: ' : 'Ticket: '}
                          <strong className="font-mono">{req.id}</strong>
                        </span>
                        <span>
                          {isAr ? 'تاريخ التعليق: ' : 'Suspended: '}
                          {formatDateTime(req.suspended_at)}
                        </span>
                        <span>
                          {isAr ? 'تاريخ الطلب: ' : 'Submitted: '}
                          {formatDateTime(req.created_at)}
                        </span>
                        {req.usage_stats ? (
                          <span>
                            {isAr ? 'إحصائيات الاستخدام: ' : 'Usage: '}
                            {isAr
                              ? `روابط يومية ${req.usage_stats.daily_link_opens ?? 0} · ساعية ${req.usage_stats.hourly_link_opens ?? 0} · تحضير ${req.usage_stats.daily_message_preps ?? 0}`
                              : `Daily links ${req.usage_stats.daily_link_opens ?? 0} · Hourly ${req.usage_stats.hourly_link_opens ?? 0} · Preps ${req.usage_stats.daily_message_preps ?? 0}`}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {req.status !== 'resolved' ? (
                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleSupportStatusUpdate(req, 'in_review')}
                          className="px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer"
                          style={{
                            background: 'var(--surface)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                        >
                          {isAr ? 'قيد المراجعة' : 'Mark In Review'}
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleReactivateFromTicket(req)}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer"
                          style={{
                            background: 'var(--portal-cta)',
                            color: '#ffffff',
                          }}
                        >
                          {isAr ? 'إعادة التفعيل وإغلاق الطلب' : 'Reactivate & Resolve'}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </MasterLuxePanel>
      ) : null}

      {/* TAB 3: PLATFORM-WIDE CONFIGURABLE THRESHOLDS */}
      {tab === 'policy' ? (
        <MasterLuxePanel padding="lg">
          <form onSubmit={handleSaveGlobalPolicy} className="space-y-4">
            <div>
              <h4 className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                {isAr
                  ? 'حدود الاستخدام الافتراضية القابلة للتهيئة (لجميع المتاجر بدون تخصيص)'
                  : 'Configurable Platform Usage Thresholds (Default Policy)'}
              </h4>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'جميع الحدود قابلة للتعديل من إدارة سوق بوينت وليست ثابتة برمجياً. يمكن أيضاً تخصيص حدود مستقلة لكل متجر من تبويب المتاجر.'
                  : 'All thresholds are dynamically configurable by Souq Point administrators (never hardcoded). Per-store overrides can also be set from the Stores tab.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(
                [
                  {
                    key: 'hourly_link_limit',
                    ar: 'حد فتح روابط واتساب بالساعة',
                    en: 'Hourly WhatsApp Link Limit',
                  },
                  {
                    key: 'daily_link_limit',
                    ar: 'حد فتح روابط واتساب باليوم',
                    en: 'Daily WhatsApp Link Limit',
                  },
                  {
                    key: 'daily_prep_limit',
                    ar: 'حد تحضير الرسائل باليوم',
                    en: 'Daily Message Preparation Limit',
                  },
                  {
                    key: 'burst_threshold',
                    ar: 'حد النشاط السريع المشبوه (عدد العمليات)',
                    en: 'Suspicious Burst Threshold (Actions)',
                  },
                  {
                    key: 'burst_window_minutes',
                    ar: 'نافذة فحص النشاط السريع (بالدقائق)',
                    en: 'Burst Detection Window (Minutes)',
                  },
                  {
                    key: 'duplicate_recipient_threshold',
                    ar: 'حد التكرار لنفس الرقم',
                    en: 'Repeated Same-Recipient Threshold',
                  },
                  {
                    key: 'duplicate_recipient_window_minutes',
                    ar: 'نافذة فحص تكرار الرقم (بالدقائق)',
                    en: 'Repeated Recipient Window (Minutes)',
                  },
                ] as const
              ).map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="block text-xs font-bold" style={{ color: 'var(--text)' }}>
                    {isAr ? field.ar : field.en}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={globalForm[field.key]}
                    onChange={(e) =>
                      setGlobalForm((prev) => ({
                        ...prev,
                        [field.key]: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="w-full rounded-xl border px-3 py-2 text-sm tabular-nums outline-none"
                    style={{
                      background: 'var(--input-bg)',
                      color: 'var(--input-fg)',
                      borderColor: 'var(--input-border)',
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <input
                id="wa-global-auto-suspend"
                type="checkbox"
                checked={globalForm.auto_suspend_enabled}
                onChange={(e) =>
                  setGlobalForm((prev) => ({ ...prev, auto_suspend_enabled: e.target.checked }))
                }
              />
              <label htmlFor="wa-global-auto-suspend" className="text-xs font-bold cursor-pointer">
                {isAr
                  ? 'تفعيل التعليق التلقائي للمتجر المتجاوز للحدود (مع بقاء باقي المتاجر والمنصة تعمل)'
                  : 'Enable automatic store-only suspension when thresholds are exceeded'}
              </label>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold" style={{ color: 'var(--text)' }}>
                {isAr ? 'سبب التعديل (يُسجل في سجل التدقيق)' : 'Change Reason (recorded in audit log)'}
              </label>
              <input
                type="text"
                value={globalForm.reason || ''}
                onChange={(e) => setGlobalForm((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder={isAr ? 'اختياري…' : 'Optional…'}
                className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                style={{
                  background: 'var(--input-bg)',
                  color: 'var(--input-fg)',
                  borderColor: 'var(--input-border)',
                }}
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingGlobal}
                className="px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                style={{ background: 'var(--portal-cta)', color: '#ffffff' }}
              >
                <Save className="w-4 h-4" aria-hidden />
                <span>
                  {savingGlobal
                    ? isAr
                      ? 'جارٍ الحفظ…'
                      : 'Saving…'
                    : isAr
                      ? 'حفظ الحدود العامة'
                      : 'Save Platform Thresholds'}
                </span>
              </button>
            </div>
          </form>
        </MasterLuxePanel>
      ) : null}

      {/* TAB 4: AUDIT LOG */}
      {tab === 'audit' ? (
        <MasterLuxePanel padding="lg" className="space-y-3">
          {auditLogs.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: 'var(--muted)' }}>
              {isAr ? 'لا توجد سجلات تدقيق بعد.' : 'No administrative audit entries yet.'}
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {auditLogs.map((log) => (
                <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <History className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden />
                      <strong style={{ color: 'var(--text)' }}>{actionLabel(log.action)}</strong>
                      {log.store_id ? (
                        <span className="font-mono text-[11px]" style={{ color: 'var(--muted)' }}>
                          [{log.store_id}]
                        </span>
                      ) : null}
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-bold"
                        style={{
                          background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                          color: 'var(--accent)',
                        }}
                      >
                        {log.actor_email || log.actor_id || log.actor_type}
                      </span>
                    </div>
                    {log.reason ? (
                      <p style={{ color: 'var(--muted)' }}>{log.reason}</p>
                    ) : null}
                  </div>
                  <span className="text-[11px] shrink-0" style={{ color: 'var(--muted)' }}>
                    {formatDateTime(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </MasterLuxePanel>
      ) : null}

      {/* MODAL: MANUAL SUSPEND STORE */}
      {suspendTarget ? (
        <GlobalModal
          isOpen
          onClose={() => setSuspendTarget(null)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'تعليق خدمة واتساب لمتجر' : 'Suspend Store WhatsApp Service'}
        >
          <div
            className="rounded-2xl border shadow-2xl max-w-md w-full overflow-hidden"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <div
              className="p-4 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--border)', background: 'var(--portal-cta)', color: '#ffffff' }}
            >
              <h4 className="text-sm font-bold">
                {isAr ? 'تعليق خدمة واتساب (للمتجر المحدد فقط)' : 'Suspend WhatsApp (Selected Store Only)'}
              </h4>
              <button type="button" onClick={() => setSuspendTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmManualSuspend} className="p-5 space-y-4">
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? `سيتم تعليق خدمة واتساب للمتجر (${suspendTarget.store_name} — ${suspendTarget.store_id}) فقط دون التأثير على باقي خدمات المتجر أو المنصة.`
                  : `WhatsApp will be suspended for ${suspendTarget.store_name} (${suspendTarget.store_id}) only. Other store features and platform stores remain unaffected.`}
              </p>
              <div className="space-y-1">
                <label className="block text-xs font-bold">
                  {isAr ? 'سبب التعليق (مطلوب)' : 'Suspension Reason (required)'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={{
                    background: 'var(--input-bg)',
                    color: 'var(--input-fg)',
                    borderColor: 'var(--input-border)',
                  }}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSuspendTarget(null)}
                  className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: 'var(--tone-danger)', color: '#ffffff' }}
                >
                  {isAr ? 'تأكيد التعليق' : 'Confirm Suspension'}
                </button>
              </div>
            </form>
          </div>
        </GlobalModal>
      ) : null}

      {/* MODAL: REACTIVATE STORE */}
      {reactivateTarget ? (
        <GlobalModal
          isOpen
          onClose={() => setReactivateTarget(null)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'إعادة تفعيل خدمة واتساب' : 'Reactivate WhatsApp Service'}
        >
          <div
            className="rounded-2xl border shadow-2xl max-w-md w-full overflow-hidden"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <div
              className="p-4 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--border)', background: 'var(--portal-cta)', color: '#ffffff' }}
            >
              <h4 className="text-sm font-bold">
                {isAr ? 'إعادة تفعيل خدمة واتساب' : 'Authorize WhatsApp Reactivation'}
              </h4>
              <button type="button" onClick={() => setReactivateTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmReactivate} className="p-5 space-y-4">
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? `إعادة تفعيل خدمة واتساب للمتجر (${reactivateTarget.store_name}) وتسجيل الإجراء في سجل التدقيق.`
                  : `Reactivate WhatsApp service for ${reactivateTarget.store_name} and record this authorization in the audit log.`}
              </p>
              <div className="space-y-1">
                <label className="block text-xs font-bold">
                  {isAr ? 'ملاحظة التفعيل (اختياري)' : 'Reactivation Note (optional)'}
                </label>
                <textarea
                  rows={3}
                  value={reactivateNote}
                  onChange={(e) => setReactivateNote(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={{
                    background: 'var(--input-bg)',
                    color: 'var(--input-fg)',
                    borderColor: 'var(--input-border)',
                  }}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReactivateTarget(null)}
                  className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: 'var(--tone-success)', color: '#ffffff' }}
                >
                  {isAr ? 'تأكيد إعادة التفعيل' : 'Confirm Reactivation'}
                </button>
              </div>
            </form>
          </div>
        </GlobalModal>
      ) : null}

      {/* MODAL: ADJUST PER-STORE LIMITS */}
      {limitsTarget ? (
        <GlobalModal
          isOpen
          onClose={() => setLimitsTarget(null)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'تعديل حدود واتساب للمتجر' : 'Adjust Store WhatsApp Limits'}
        >
          <div
            className="rounded-2xl border shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <div
              className="p-4 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--border)', background: 'var(--portal-cta)', color: '#ffffff' }}
            >
              <h4 className="text-sm font-bold truncate">
                {isAr
                  ? `حدود واتساب — ${limitsTarget.store_name}`
                  : `WhatsApp Limits — ${limitsTarget.store_name}`}
              </h4>
              <button type="button" onClick={() => setLimitsTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStoreLimits} className="p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { key: 'hourly_link_limit', ar: 'حد الروابط بالساعة', en: 'Hourly Link Limit' },
                    { key: 'daily_link_limit', ar: 'حد الروابط باليوم', en: 'Daily Link Limit' },
                    { key: 'daily_prep_limit', ar: 'حد التحضير باليوم', en: 'Daily Prep Limit' },
                    { key: 'burst_threshold', ar: 'حد النشاط السريع', en: 'Burst Threshold' },
                    { key: 'burst_window_minutes', ar: 'نافذة النشاط السريع (دقيقة)', en: 'Burst Window (min)' },
                    { key: 'duplicate_recipient_threshold', ar: 'حد التكرار لنفس الرقم', en: 'Duplicate Phone Limit' },
                    {
                      key: 'duplicate_recipient_window_minutes',
                      ar: 'نافذة تكرار الرقم (دقيقة)',
                      en: 'Duplicate Window (min)',
                    },
                  ] as const
                ).map((f) => (
                  <div key={f.key} className="space-y-1">
                    <label className="block text-[11px] font-bold">{isAr ? f.ar : f.en}</label>
                    <input
                      type="number"
                      min={1}
                      value={limitsForm[f.key]}
                      onChange={(e) =>
                        setLimitsForm((prev) => ({
                          ...prev,
                          [f.key]: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-full rounded-xl border px-3 py-1.5 text-xs tabular-nums outline-none"
                      style={{
                        background: 'var(--input-bg)',
                        color: 'var(--input-fg)',
                        borderColor: 'var(--input-border)',
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="wa-store-auto-suspend"
                  type="checkbox"
                  checked={limitsForm.auto_suspend_enabled}
                  onChange={(e) =>
                    setLimitsForm((prev) => ({ ...prev, auto_suspend_enabled: e.target.checked }))
                  }
                />
                <label htmlFor="wa-store-auto-suspend" className="text-xs font-bold cursor-pointer">
                  {isAr ? 'تفعيل التعليق التلقائي لهذا المتجر' : 'Enable auto-suspension for this store'}
                </label>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
                {limitsTarget.has_custom_limits ? (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleResetStoreLimits()}
                    className="px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden />
                    <span>{isAr ? 'إعادة للافتراضي' : 'Reset to Default'}</span>
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLimitsTarget(null)}
                    className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    style={{ background: 'var(--portal-cta)', color: '#ffffff' }}
                  >
                    {isAr ? 'حفظ الحدود' : 'Save Limits'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </GlobalModal>
      ) : null}
    </section>
  );
};
