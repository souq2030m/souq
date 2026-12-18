import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  FileBarChart,
  Home,
  Settings,
  Target,
  Zap,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import {
  acceptGrowthRecommendation,
  analyzeStoreGrowth,
  chatGrowthRecommendation,
  fetchGrowthHistory,
  fetchGrowthOverview,
  fetchGrowthRecommendations,
  skipGrowthRecommendation,
  updateGrowthSettings,
  verifyGrowthRecommendation,
  type GrowthAction,
  type GrowthAllowedAction,
  type GrowthHealth,
  type GrowthKpis,
  type GrowthRecommendation,
  type GrowthSettings,
} from '../../services/storeGrowthAdvisorApi';
import { GrowthHomeView } from './growthAdvisor/GrowthHomeView';
import { GrowthOpportunitiesView } from './growthAdvisor/GrowthOpportunitiesView';
import { GrowthOpportunityDetailView } from './growthAdvisor/GrowthOpportunityDetailView';
import { GrowthSolutionsChatView } from './growthAdvisor/GrowthSolutionsChatView';
import { GrowthActionCenterView } from './growthAdvisor/GrowthActionCenterView';
import { GrowthActionDetailView } from './growthAdvisor/GrowthActionDetailView';
import { GrowthExecutionView } from './growthAdvisor/GrowthExecutionView';
import { GrowthReportsView } from './growthAdvisor/GrowthReportsView';
import { GrowthSettingsView } from './growthAdvisor/GrowthSettingsView';
import { GrowthActivityLogView } from './growthAdvisor/GrowthActivityLogView';
import {
  allowedActionLabel,
  buildGrowthOptionPlan,
  isMerchantApprovalYes,
  needsMerchantApprovalBeforeAccept,
  severityOf,
  tabFromUrl,
  growthToastMessage,
  titleOf,
  type ChatMsg,
  type GrowthAdvisorView,
} from './growthAdvisor/shared';

export interface StoreGrowthAdvisorProps {
  onNavigateTab?: (tab: string) => void;
}

export const StoreGrowthAdvisor: React.FC<StoreGrowthAdvisorProps> = ({ onNavigateTab }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';
  const [headerActionsHost, setHeaderActionsHost] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const host = document.querySelector('[data-growth-header-actions="1"]');
    return host instanceof HTMLElement ? host : null;
  });
  useLayoutEffect(() => {
    const syncHost = () => {
      const host = document.querySelector('[data-growth-header-actions="1"]');
      setHeaderActionsHost(host instanceof HTMLElement ? host : null);
    };
    syncHost();
    const wrap = document.querySelector('[data-store-tab-header-wrap="1"]') || document.body;
    const obs = new MutationObserver(syncHost);
    obs.observe(wrap, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);

  const [view, setView] = useState<GrowthAdvisorView>('home');
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [health, setHealth] = useState<GrowthHealth | null>(null);
  const [kpis, setKpis] = useState<GrowthKpis | null>(null);
  const [settings, setSettings] = useState<GrowthSettings | null>(null);
  const [recommendations, setRecommendations] = useState<GrowthRecommendation[]>([]);
  const [actions, setActions] = useState<GrowthAction[]>([]);
  const [stats, setStats] = useState({ pending: 0, completed: 0 });
  const [bootDone, setBootDone] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const [activeRec, setActiveRec] = useState<GrowthRecommendation | null>(null);
  const [selectedOppId, setSelectedOppId] = useState<string | null>(null);
  const [selectedActionRecId, setSelectedActionRecId] = useState<string | null>(null);

  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [customPlan, setCustomPlan] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState<{
    option: GrowthAllowedAction;
    planText: string;
  } | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [successFlash, setSuccessFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!storeId) return;
    try {
      setLoading(true);
      setLoadError(false);
      const [ov, recs, hist] = await Promise.all([
        fetchGrowthOverview(storeId),
        fetchGrowthRecommendations(storeId),
        fetchGrowthHistory(storeId).catch(() => ({ ok: false as const, data: { data: [] as GrowthAction[], total: 0 } })),
      ]);
      if (ov.ok) {
        setHealth(ov.health);
        setKpis(ov.kpis || null);
        setSettings(ov.settings || null);
        setStats({
          pending: ov.stats?.pending_recommendations ?? 0,
          completed: ov.stats?.completed_recommendations ?? 0,
        });
        if (Array.isArray(ov.recent_actions) && ov.recent_actions.length && !(hist.ok && hist.data?.data?.length)) {
          setActions(ov.recent_actions);
        }
      } else {
        setHealth(null);
        setKpis(null);
        setLoadError(true);
      }
      if (recs.ok) {
        setRecommendations(Array.isArray(recs.data) ? recs.data : []);
      } else {
        setRecommendations([]);
        setLoadError(true);
      }
      if (hist.ok && Array.isArray(hist.data?.data)) {
        setActions(hist.data.data);
      }
    } catch {
      setHealth(null);
      setKpis(null);
      setRecommendations([]);
      setLoadError(true);
      toast(isAr ? 'تعذر قراءة بيانات هذا المتجر الآن' : 'Could not read this store data right now', 'error');
    } finally {
      setLoading(false);
    }
  }, [storeId, isAr, toast]);

  const handleAnalyze = useCallback(
    async (silent = false) => {
      if (!storeId || analyzing) return;
      try {
        setAnalyzing(true);
        if (!silent) {
          toast(isAr ? 'جاري تحديث إشارات متجرك…' : 'Refreshing your store signals…', 'info');
        }
        const res = await analyzeStoreGrowth(storeId);
        if (res.ok) {
          if (!silent) {
            toast(isAr ? 'تم تحديث الإشارات بنجاح' : 'Signals updated successfully', 'success');
            setSuccessFlash(isAr ? 'تم التحديث' : 'Updated');
            window.setTimeout(() => setSuccessFlash(null), 2200);
          }
          await load();
        } else if (!silent) {
          toast(isAr ? 'تعذر تحديث إشارات المتجر' : 'Could not refresh store signals', 'error');
        }
      } catch {
        if (!silent) toast(isAr ? 'تعذر تحديث إشارات المتجر' : 'Could not refresh store signals', 'error');
      } finally {
        setAnalyzing(false);
      }
    },
    [storeId, analyzing, isAr, toast, load]
  );

  useEffect(() => {
    setBootDone(false);
    setHealth(null);
    setKpis(null);
    setRecommendations([]);
    setActions([]);
    setStats({ pending: 0, completed: 0 });
    setActiveRec(null);
    setView('home');
    setLoadError(false);
  }, [storeId]);

  useEffect(() => {
    if (!storeId || bootDone) return;
    setBootDone(true);
    void handleAnalyze(true);
  }, [storeId, bootDone, handleAnalyze]);

  useEffect(() => {
    void load();
  }, [load]);

  const openSignals = useMemo(() => {
    return recommendations
      .filter((r) => r.status === 'pending' || r.status === 'approved')
      .sort((a, b) => {
        const rank = (s: string) => (s === 'critical' ? 0 : s === 'attention' ? 1 : 2);
        const d = rank(severityOf(a)) - rank(severityOf(b));
        if (d !== 0) return d;
        return (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1);
      });
  }, [recommendations]);

  const go = (next: GrowthAdvisorView, rec?: GrowthRecommendation) => {
    if (rec) {
      setActiveRec(rec);
      setSelectedOppId(rec.id);
      setSelectedActionRecId(rec.id);
    }
    setView(next);
  };

  const openChat = (rec: GrowthRecommendation) => {
    setActiveRec(rec);
    setCustomPlan('');
    setChatInput('');
    setSelectedOptionId(null);
    setPendingApproval(null);
    const staleHint =
      rec.action_key === 'process_stale_orders'
        ? isAr
          ? '\n\nالحلول الآن أوضح: أولوية الأقدم، مسار الحالة، أو مراجعة يدوية — ولن يُنفَّذ شيء بدون «نعم».'
          : '\n\nSolutions are richer now: prioritize oldest, status path, or manual review — nothing runs without Yes.'
        : '';
    const opener = isAr
      ? `حلّلت هذه الإشارة:\n«${titleOf(rec, isAr)}»\n\nاختر حلاً أو اسأل عن نفس الموضوع فقط.${staleHint}`
      : `I've analyzed this signal:\n“${titleOf(rec, isAr)}”\n\nPick a solution or ask about this topic only.${staleHint}`;
    setChatMsgs([{ role: 'assistant', content: opener }]);
    setView('solutions_chat');
  };

  const acceptOption = async (option?: GrowthAllowedAction, custom?: string, planText?: string) => {
    if (!storeId || !activeRec || accepting) return;
    try {
      setAccepting(true);
      if (option) setSelectedOptionId(option.id);
      const res = await acceptGrowthRecommendation(storeId, activeRec.id, {
        option_id: option?.id,
        custom_plan: custom || undefined,
        plan_text: planText || undefined,
      });
      if (res.ok) {
        toast(isAr ? 'تم حفظ الخطة — طبّق الإعداد ثم افحص' : 'Plan saved — apply the setting then verify', 'success');
        setSuccessFlash(isAr ? 'تم اعتماد الخطة' : 'Plan accepted');
        window.setTimeout(() => setSuccessFlash(null), 2200);
        const tab = tabFromUrl(activeRec.manual_config_url);
        if (tab && onNavigateTab && option?.tier === 'platform') onNavigateTab(tab);
        setPendingApproval(null);
        setActiveRec(res.data || activeRec);
        await load();
        setView('action_center');
      } else {
        toast(growthToastMessage(isAr, res.message, 'تعذر حفظ الخطة', 'Could not save the plan'), 'error');
      }
    } catch {
      toast(isAr ? 'تعذر حفظ الخطة' : 'Could not save the plan', 'error');
    } finally {
      setAccepting(false);
    }
  };

  const proposeOption = (option: GrowthAllowedAction) => {
    if (!activeRec || accepting) return;
    if (!needsMerchantApprovalBeforeAccept(option)) {
      void acceptOption(option);
      return;
    }
    const planText = buildGrowthOptionPlan(activeRec, option, isAr);
    setSelectedOptionId(option.id);
    setPendingApproval({ option, planText });
    setChatMsgs((prev) => [
      ...prev,
      { role: 'user', content: allowedActionLabel(option, isAr) },
      { role: 'assistant', content: planText },
    ]);
  };

  const sendChat = async () => {
    if (!storeId || !activeRec || !chatInput.trim() || chatBusy) return;
    const message = chatInput.trim();
    setChatInput('');

    if (pendingApproval && isMerchantApprovalYes(message, isAr)) {
      setChatMsgs((prev) => [
        ...prev,
        { role: 'user', content: message },
        {
          role: 'assistant',
          content: isAr
            ? 'تمت الموافقة. أحفظ الخطة الآن — حدّث الطلبات يدوياً ثم شغّل التحقق. لا تنفيذ تلقائي لحالات الطلب.'
            : 'Approved. Saving the plan now — update orders manually, then Verify. No automatic order status execution.',
        },
      ]);
      await acceptOption(pendingApproval.option, undefined, pendingApproval.planText);
      return;
    }

    const nextHistory = [...chatMsgs, { role: 'user' as const, content: message }];
    setChatMsgs(nextHistory);
    try {
      setChatBusy(true);
      const res = await chatGrowthRecommendation(storeId, activeRec.id, {
        message,
        locale: isAr ? 'ar' : 'en',
        history: nextHistory.slice(0, -1),
      });
      setChatMsgs((prev) => [
        ...prev,
        { role: 'assistant', content: res.reply || (isAr ? 'لا يوجد رد الآن' : 'No reply yet') },
      ]);
    } catch {
      toast(isAr ? 'تعذر إرسال الرسالة' : 'Could not send the message', 'error');
    } finally {
      setChatBusy(false);
    }
  };

  const runVerify = async (rec: GrowthRecommendation) => {
    if (!storeId || verifyingId) return;
    try {
      setVerifyingId(rec.id);
      const res = await verifyGrowthRecommendation(storeId, rec.id);
      const status = res.verification?.status || '';
      if (status === 'completed') {
        toast(isAr ? 'الفحص نجح — الإعداد مكتمل' : 'Check passed — setting looks complete', 'success');
        setSuccessFlash(isAr ? 'تم التحقق بنجاح' : 'Verified');
        window.setTimeout(() => setSuccessFlash(null), 2200);
        setActiveRec(res.data || rec);
        setView('execution');
      } else if (status === 'waiting_external' || status === 'monitoring') {
        toast(
          isAr ? 'الإعداد جاهز أو قيد المتابعة — الأثر قد يحتاج وقتاً' : 'Setup ready / monitoring — impact may take time',
          'info'
        );
      } else {
        toast(
          growthToastMessage(
            isAr,
            res.verification?.message,
            'الإعداد ما زال ناقصاً',
            'This setting is still missing'
          ),
          'info'
        );
      }
      await load();
    } catch {
      toast(isAr ? 'تعذر فحص الإعداد' : 'Could not check this setting', 'error');
    } finally {
      setVerifyingId(null);
    }
  };

  const dismiss = async (rec: GrowthRecommendation) => {
    if (!storeId) return;
    try {
      const res = await skipGrowthRecommendation(storeId, rec.id);
      if (!res.ok) {
        toast(growthToastMessage(isAr, res.message, 'تعذر التأجيل', 'Could not save for later'), 'error');
        return;
      }
      toast(isAr ? 'حُفظ للاحقاً' : 'Saved for later', 'info');
      await load();
    } catch {
      toast(isAr ? 'تعذر التأجيل' : 'Could not save for later', 'error');
    }
  };

  const saveSettings = async (patch: Partial<GrowthSettings>) => {
    if (!storeId) return;
    try {
      setSavingSettings(true);
      const res = await updateGrowthSettings(storeId, patch);
      if (res.ok) {
        toast(isAr ? 'تم حفظ الإعدادات' : 'Settings saved', 'success');
        await load();
      } else {
        toast(growthToastMessage(isAr, res.message, 'تعذر الحفظ', 'Could not save'), 'error');
      }
    } catch {
      toast(isAr ? 'تعذر الحفظ' : 'Could not save', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const subNav: Array<{ id: GrowthAdvisorView; label: string; icon: React.ElementType }> = [
    { id: 'home', label: isAr ? 'الرئيسية' : 'Home', icon: Home },
    { id: 'opportunities', label: isAr ? 'الفرص' : 'Opportunities', icon: Target },
    { id: 'action_center', label: isAr ? 'الإجراءات' : 'Actions', icon: Zap },
    { id: 'reports', label: isAr ? 'التقارير' : 'Reports', icon: FileBarChart },
    { id: 'settings', label: isAr ? 'الإعدادات' : 'Settings', icon: Settings },
    { id: 'activity_log', label: isAr ? 'السجل' : 'Activity', icon: Activity },
  ];

  if (!storeId) {
    return (
      <div className="p-6 text-sm text-[color:var(--muted)]">
        {isAr ? 'اختر متجراً أولاً' : 'Select a store first'}
      </div>
    );
  }

  return (
    <div
      className="u-page relative mx-auto w-full min-w-0 max-w-7xl px-3 py-4 sm:px-5 lg:px-6 sm:py-6"
      data-growth-advisor="1"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {successFlash && (
        <div className="pointer-events-none fixed bottom-6 inset-x-0 z-[90] flex justify-center px-4">
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xl">
            {successFlash}
          </div>
        </div>
      )}

      {(() => {
        const tabs = (
          <div className="flex flex-wrap items-center justify-end gap-1.5" data-growth-header-tabs="1">
            {subNav.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setView(n.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                  view === n.id ||
                  (n.id === 'opportunities' && (view === 'opportunity_detail' || view === 'solutions_chat')) ||
                  (n.id === 'action_center' && (view === 'action_detail' || view === 'execution'))
                    ? 'border-[color:var(--portal-cta)] bg-[color:var(--portal-cta)] text-white'
                    : 'border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--muted)] hover:border-[color:var(--accent)]'
                }`}
              >
                <n.icon className="h-3.5 w-3.5" />
                {n.label}
              </button>
            ))}
          </div>
        );
        return headerActionsHost ? createPortal(tabs, headerActionsHost) : tabs;
      })()}

      {view === 'home' && (
        <GrowthHomeView
          isAr={isAr}
          loading={loading}
          analyzing={analyzing}
          loadError={loadError}
          health={health}
          kpis={kpis}
          openSignals={openSignals}
          completedCount={stats.completed}
          onAnalyze={() => void handleAnalyze(false)}
          onNavigate={go}
          onRetry={() => void load()}
        />
      )}

      {view === 'opportunities' && (
        <GrowthOpportunitiesView
          isAr={isAr}
          openSignals={openSignals}
          selectedId={selectedOppId}
          onSelect={(r) => {
            setSelectedOppId(r.id);
            setActiveRec(r);
          }}
          onOpenDetail={(r) => go('opportunity_detail', r)}
          onOpenChat={openChat}
        />
      )}

      {view === 'opportunity_detail' && activeRec && (
        <GrowthOpportunityDetailView
          isAr={isAr}
          rec={activeRec}
          onBack={() => setView('opportunities')}
          onChat={() => openChat(activeRec)}
          onCreateAction={() => go('action_center', activeRec)}
          onApply={() => openChat(activeRec)}
        />
      )}

      {view === 'solutions_chat' && activeRec && (
        <GrowthSolutionsChatView
          isAr={isAr}
          rec={activeRec}
          msgs={chatMsgs}
          input={chatInput}
          busy={chatBusy}
          accepting={accepting}
          selectedOptionId={selectedOptionId}
          customPlan={customPlan}
          onBack={() => setView('opportunity_detail')}
          onInput={setChatInput}
          onCustomPlan={setCustomPlan}
          onSend={() => void sendChat()}
          onSelectOption={(a) => proposeOption(a)}
          onAcceptCustom={() => void acceptOption(undefined, customPlan.trim(), customPlan.trim())}
          onGoActionCenter={() => setView('action_center')}
        />
      )}

      {view === 'action_center' && (
        <GrowthActionCenterView
          isAr={isAr}
          recommendations={recommendations}
          actions={actions}
          selectedRecId={selectedActionRecId}
          verifyingId={verifyingId}
          onBack={() => setView(activeRec ? 'solutions_chat' : 'home')}
          onSelect={(r) => {
            setSelectedActionRecId(r.id);
            setActiveRec(r);
          }}
          onOpenDetail={(r) => go('action_detail', r)}
          onVerify={(r) => void runVerify(r)}
          onSkip={(r) => void dismiss(r)}
          onOpenHistory={() => setView('activity_log')}
        />
      )}

      {view === 'action_detail' && activeRec && (
        <GrowthActionDetailView
          isAr={isAr}
          rec={activeRec}
          verifying={verifyingId === activeRec.id}
          onBack={() => setView('action_center')}
          onVerify={() => void runVerify(activeRec)}
          onSkip={() => void dismiss(activeRec)}
          onChat={() => openChat(activeRec)}
          onOpenExecution={() => setView('execution')}
        />
      )}

      {view === 'execution' && (
        <GrowthExecutionView
          isAr={isAr}
          rec={activeRec}
          actions={actions}
          onBack={() => setView('action_detail')}
          onMoreOpportunities={() => setView('opportunities')}
          onReports={() => setView('reports')}
          onClose={() => setView('home')}
        />
      )}

      {view === 'reports' && (
        <GrowthReportsView
          isAr={isAr}
          recommendations={recommendations}
          actions={actions}
          onBack={() => setView('home')}
          onDiscover={() => {
            void handleAnalyze(false);
            setView('opportunities');
          }}
          onSettings={() => setView('settings')}
        />
      )}

      {view === 'settings' && (
        <GrowthSettingsView
          isAr={isAr}
          settings={settings}
          saving={savingSettings}
          onBack={() => setView('reports')}
          onSave={saveSettings}
          onOpenActivity={() => setView('activity_log')}
        />
      )}

      {view === 'activity_log' && (
        <GrowthActivityLogView
          isAr={isAr}
          recommendations={recommendations}
          actions={actions}
          onBack={() => setView('settings')}
          onOpenAction={(r) => go('action_detail', r)}
        />
      )}
    </div>
  );
};
