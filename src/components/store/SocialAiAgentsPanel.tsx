import React, { useCallback, useEffect, useState } from 'react';
import {
  Sparkles,
  TrendingUp,
  BarChart3,
  Search,
  ShoppingBag,
  Megaphone,
  RefreshCw,
  CheckCircle2,
  XCircle,
  CalendarClock,
  Send,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import {
  approveSocialAiDraft,
  fetchSocialAiDrafts,
  fetchSocialAiSettings,
  rejectSocialAiDraft,
  runSocialAiAgent,
  updateSocialAiSettings,
  type SocialAiAgentType,
  type SocialAiDraft,
  type SocialAiInsight,
  type SocialAiSource,
} from '../../services/socialAiAgentsApi';

type Props = {
  enabled: boolean;
  onEnabledChange: (next: boolean) => void;
};

/** Hide CAPTCHA / bot-wall junk that should never reach the merchant UI. */
function isUsableInsight(ins: SocialAiInsight): boolean {
  const blob = `${ins.title || ''} ${ins.summary || ''} ${ins.title_ar || ''} ${ins.summary_ar || ''}`.toLowerCase();
  return !(
    blob.includes('bots use duckduckgo') ||
    blob.includes('complete the following challenge') ||
    blob.includes('select all squares') ||
    blob.includes('captcha') ||
    blob.includes('error-lite+')
  );
}

const AGENTS: Array<{
  id: SocialAiAgentType;
  icon: typeof Sparkles;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
}> = [
  {
    id: 'trends',
    icon: TrendingUp,
    titleEn: 'Trend Research',
    titleAr: 'بحث الترندات',
    descEn: 'Live KSA social trends for your niche',
    descAr: 'ترندات السوق السعودي الحية لمجال متجرك',
  },
  {
    id: 'analysis',
    icon: BarChart3,
    titleEn: 'Content Analysis',
    titleAr: 'تحليل المحتوى',
    descEn: 'What to post, when, and why',
    descAr: 'ماذا تنشر ومتى ولماذا',
  },
  {
    id: 'competitor',
    icon: Search,
    titleEn: 'Competitor Finder',
    titleAr: 'اكتشاف المنافسين',
    descEn: 'AI searches real competitor patterns',
    descAr: 'الذكاء يبحث أنماط المنافسين الحقيقية',
  },
  {
    id: 'viral_products',
    icon: ShoppingBag,
    titleEn: 'Viral Products',
    titleAr: 'المنتجات الأكثر رواجاً',
    descEn: 'Match live viral themes to your catalog',
    descAr: 'يربط الترندات الفيروسية بكتالوجك',
  },
  {
    id: 'viral_ads',
    icon: Megaphone,
    titleEn: 'Viral Ads Finder',
    titleAr: 'إعلانات فيروسية',
    descEn: 'Find viral ad creatives & angles',
    descAr: 'يكتشف زوايا الإعلانات الفيروسية',
  },
];

export const SocialAiAgentsPanel: React.FC<Props> = ({ enabled, onEnabledChange }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const [busyToggle, setBusyToggle] = useState(false);
  const [running, setRunning] = useState<SocialAiAgentType | null>(null);
  const [competitorHint, setCompetitorHint] = useState('');
  const [insights, setInsights] = useState<SocialAiInsight[]>([]);
  const [sources, setSources] = useState<SocialAiSource[]>([]);
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<SocialAiDraft[]>([]);
  const [loadingDrafts, setLoadingDrafts] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [scheduleFor, setScheduleFor] = useState<Record<string, string>>({});

  const loadDrafts = useCallback(async () => {
    setLoadingDrafts(true);
    try {
      const rows = await fetchSocialAiDrafts(activeStore.id, 'pending_approval');
      setDrafts(rows);
    } catch {
      setDrafts([]);
    } finally {
      setLoadingDrafts(false);
    }
  }, [activeStore.id]);

  useEffect(() => {
    if (!enabled) return;
    void (async () => {
      try {
        const s = await fetchSocialAiSettings(activeStore.id);
        if (s.competitor_hint) setCompetitorHint(s.competitor_hint);
      } catch {
        /* ignore */
      }
      void loadDrafts();
    })();
  }, [enabled, activeStore.id, loadDrafts]);

  const persistToggle = async (next: boolean) => {
    setBusyToggle(true);
    try {
      await updateSocialAiSettings(activeStore.id, { enabled: next });
      onEnabledChange(next);
      toast(
        next
          ? isAr
            ? 'تم تفعيل وكلاء الذكاء الاصطناعي'
            : 'Social AI Agents enabled'
          : isAr
            ? 'تم إيقاف الوكلاء'
            : 'Social AI Agents disabled',
        'success',
      );
      if (next) void loadDrafts();
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'تعذر حفظ الإعداد' : 'Could not save setting', 'error');
    } finally {
      setBusyToggle(false);
    }
  };

  const runAgent = async (agent: SocialAiAgentType) => {
    if (!enabled) {
      toast(isAr ? 'فعّل المفتاح أولاً' : 'Turn the toggle ON first', 'error');
      return;
    }
    setRunning(agent);
    try {
      if (competitorHint.trim()) {
        await updateSocialAiSettings(activeStore.id, { competitor_hint: competitorHint.trim() });
      }
      const res = await runSocialAiAgent(activeStore.id, {
        agent_type: agent,
        competitor_hint: competitorHint.trim() || undefined,
        save_drafts: true,
      });
      if (res.payment_required) {
        toast(
          isAr
            ? res.message_ar || 'يلزم تفعيل باقة أتمتة الذكاء الاصطناعي'
            : res.message || 'AI automation unlock required',
          'error',
        );
        return;
      }
      if (!res.ok || !res.data) {
        toast(res.message || (isAr ? 'فشل البحث الحي' : 'Live research failed'), 'error');
        return;
      }
      setInsights((res.data.insights || []).filter(isUsableInsight));
      setSources(res.data.sources || []);
      setSearchQuery(res.data.search_query || null);
      const withIds = (res.data.drafts || []).filter((d) => d.id);
      if (withIds.length) {
        setDrafts(withIds);
      } else {
        void loadDrafts();
      }
      if (res.data.empty) {
        toast(isAr ? 'لا بيانات كافية — بانتظار بيانات حقيقية' : 'Waiting for Data — thin live results', 'info');
      } else {
        toast(isAr ? 'اكتمل البحث الحي وإنشاء المسودات' : 'Live search done — drafts ready for approval', 'success');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'خطأ في الوكيل' : 'Agent error', 'error');
    } finally {
      setRunning(null);
    }
  };

  const onApprove = async (draft: SocialAiDraft, publishNow: boolean) => {
    if (!draft.id) return;
    const when = scheduleFor[draft.id];
    if (!publishNow && !when) {
      toast(isAr ? 'اختر تاريخ ووقت الجدولة أولاً' : 'Pick a schedule date & time first', 'error');
      return;
    }
    setActionId(draft.id);
    try {
      await approveSocialAiDraft(activeStore.id, draft.id, {
        publish_now: publishNow,
        scheduled_for: publishNow ? undefined : when,
        locale: isAr ? 'ar' : 'en',
        platform: draft.platform,
        caption: isAr ? draft.caption_ar || draft.caption || undefined : draft.caption || draft.caption_ar || undefined,
        image_url: draft.image_url || undefined,
      });
      toast(
        publishNow
          ? isAr
            ? 'تمت الموافقة والنشر'
            : 'Approved & published'
          : isAr
            ? 'تمت الموافقة والجدولة'
            : 'Approved & scheduled',
        'success',
      );
      void loadDrafts();
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'فشلت الموافقة' : 'Approve failed', 'error');
    } finally {
      setActionId(null);
    }
  };

  const onReject = async (draft: SocialAiDraft) => {
    if (!draft.id) return;
    setActionId(draft.id);
    try {
      await rejectSocialAiDraft(activeStore.id, draft.id);
      toast(isAr ? 'تم رفض المسودة' : 'Draft rejected', 'success');
      void loadDrafts();
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'فشل الرفض' : 'Reject failed', 'error');
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="u-social-ai-agents space-y-5">
      {/* Toggle strip */}
      <div
        className="u-social-ai-toggle-card relative overflow-hidden rounded-[1.4rem] border p-4 sm:p-5"
        style={{
          background:
            'linear-gradient(135deg, color-mix(in srgb, var(--portal-cta) 12%, var(--surface)), var(--surface) 55%, color-mix(in srgb, var(--accent) 8%, var(--surface)))',
          borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
          boxShadow: 'var(--card-shadow)',
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="min-w-0 flex items-start gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                background: 'color-mix(in srgb, var(--portal-cta) 18%, var(--surface))',
                border: '1px solid color-mix(in srgb, var(--portal-cta) 35%, var(--border))',
              }}
            >
              <Sparkles className="w-5 h-5" style={{ color: 'var(--portal-cta)' }} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black" style={{ color: 'var(--text)' }}>
                {isAr ? 'وكلاء الذكاء الاصطناعي للتواصل' : 'Social AI Agents'}
              </h2>
              <p className="text-xs sm:text-sm font-semibold mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'بحث حي حقيقي · ترندات · منافسون · منتجات وإعلانات فيروسية · مسودة ثم موافقة ثم جدولة أو نشر'
                  : 'Live real search · trends · competitors · viral products & ads · draft → approve → schedule or post'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            disabled={busyToggle}
            onClick={() => void persistToggle(!enabled)}
            className="u-social-ai-switch relative inline-flex h-9 w-[68px] shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60"
            style={{
              background: enabled ? 'var(--portal-cta)' : 'color-mix(in srgb, var(--muted) 35%, var(--surface))',
              border: '1px solid color-mix(in srgb, var(--border) 80%, transparent)',
            }}
          >
            <span
              className="inline-block h-7 w-7 rounded-full bg-white shadow transition-transform"
              style={{
                transform: enabled ? (isAr ? 'translateX(-32px)' : 'translateX(32px)') : (isAr ? 'translateX(-4px)' : 'translateX(4px)'),
              }}
            />
          </button>
        </div>
      </div>

      {!enabled ? (
        <div
          className="rounded-2xl border p-6 text-center"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <ShieldCheck className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--muted)' }} />
          <p className="text-sm font-bold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'فعّل المفتاح لتشغيل الوكلاء والبحث الحي' : 'Turn the toggle ON to run live AI research agents'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-end">
            <label className="block min-w-0">
              <span className="text-[11px] font-black uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                {isAr ? 'منافس / علامة (اختياري)' : 'Competitor / brand hint (optional)'}
              </span>
              <input
                value={competitorHint}
                onChange={(e) => setCompetitorHint(e.target.value)}
                placeholder={isAr ? 'مثال: @brand أو اسم متجر سعودي' : 'e.g. @brand or Saudi store name'}
                className="mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold outline-none"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => void loadDrafts()}
              disabled={loadingDrafts}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold min-h-[42px]"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDrafts ? 'animate-spin' : ''}`} />
              {isAr ? 'تحديث المسودات' : 'Refresh drafts'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
            {AGENTS.map((a) => {
              const Icon = a.icon;
              const isRun = running === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={!!running}
                  onClick={() => void runAgent(a.id)}
                  className="u-social-ai-agent-card text-start rounded-[1.25rem] border p-4 transition-all cursor-pointer disabled:opacity-60 hover:-translate-y-0.5"
                  style={{
                    background: 'var(--surface)',
                    borderColor: 'var(--border)',
                    boxShadow: 'var(--card-shadow)',
                  }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
                    style={{
                      background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                      border: '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))',
                    }}
                  >
                    {isRun ? (
                      <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <Icon className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                    )}
                  </div>
                  <div className="text-sm font-black" style={{ color: 'var(--text)' }}>
                    {isAr ? a.titleAr : a.titleEn}
                  </div>
                  <p className="text-[11px] font-semibold mt-1 leading-snug" style={{ color: 'var(--muted)' }}>
                    {isAr ? a.descAr : a.descEn}
                  </p>
                  <span
                    className="inline-flex mt-3 text-[10px] font-black px-2 py-1 rounded-full"
                    style={{
                      background: 'color-mix(in srgb, var(--portal-cta) 14%, var(--surface))',
                      color: 'var(--portal-cta)',
                    }}
                  >
                    {isRun ? (isAr ? 'جارٍ البحث الحي…' : 'Live searching…') : isAr ? 'تشغيل البحث' : 'Run live search'}
                  </span>
                </button>
              );
            })}
          </div>

          {(searchQuery || insights.length > 0 || sources.length > 0) ? (
            <div
              className="u-social-ai-results rounded-[1.25rem] border p-4 sm:p-5 space-y-4"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--card-shadow)',
                color: 'var(--text)',
              }}
            >
              {searchQuery ? (
                <p
                  className="text-xs sm:text-[13px] font-bold leading-relaxed break-words rounded-xl border px-3 py-2.5"
                  style={{
                    background: 'color-mix(in srgb, var(--surface) 92%, var(--muted))',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <span style={{ color: 'var(--accent)' }}>{isAr ? 'استعلام البحث: ' : 'Search query: '}</span>
                  {searchQuery}
                </p>
              ) : null}

              {insights.filter(isUsableInsight).length > 0 ? (
                <div className="space-y-3">
                  <h3 className="text-sm font-black" style={{ color: 'var(--text)' }}>
                    {isAr ? 'رؤى البحث الحي' : 'Live research insights'}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {insights
                      .filter(isUsableInsight)
                      .map((ins, idx) => (
                        <div
                          key={`${ins.title}-${idx}`}
                          className="rounded-2xl border p-4"
                          style={{
                            background: 'color-mix(in srgb, var(--surface) 96%, var(--muted))',
                            borderColor: 'var(--border)',
                          }}
                        >
                          <div className="text-sm font-black" style={{ color: 'var(--text)' }}>
                            {isAr ? ins.title_ar || ins.title : ins.title}
                          </div>
                          <p className="text-xs sm:text-[13px] font-semibold mt-1.5 leading-relaxed" style={{ color: 'var(--text)', opacity: 0.82 }}>
                            {isAr ? ins.summary_ar || ins.summary : ins.summary}
                          </p>
                        </div>
                      ))}
                  </div>
                </div>
              ) : null}

              {sources.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {sources.slice(0, 8).map((s, i) => (
                    <a
                      key={`${s.uri}-${i}`}
                      href={s.uri || '#'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-full border"
                      style={{ borderColor: 'var(--border)', color: 'var(--accent)', background: 'var(--surface)' }}
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span className="max-w-[180px] truncate">{s.title || s.uri}</span>
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div
            className="u-social-ai-drafts space-y-3 rounded-[1.25rem] border p-4 sm:p-5"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--card-shadow)',
              color: 'var(--text)',
            }}
          >
            <h3 className="text-sm font-black flex items-center gap-2" style={{ color: 'var(--text)' }}>
              <CalendarClock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              {isAr ? `مسودات بانتظار الموافقة (${drafts.length})` : `Pending approval (${drafts.length})`}
            </h3>

            {drafts.length === 0 ? (
              <div
                className="rounded-2xl border p-5 text-center text-sm font-bold"
                style={{
                  background: 'color-mix(in srgb, var(--surface) 94%, var(--muted))',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                  opacity: 0.85,
                }}
              >
                {isAr ? 'لا توجد مسودات — شغّل وكيلاً أولاً' : 'No drafts — run an agent first'}
              </div>
            ) : (
              <div className="space-y-3">
                {drafts.map((d) => (
                  <div
                    key={d.id || `${d.platform}-${d.caption}`}
                    className="rounded-[1.25rem] border p-4 flex flex-col lg:flex-row gap-4"
                    style={{
                      background: 'color-mix(in srgb, var(--surface) 96%, var(--muted))',
                      borderColor: 'var(--border)',
                      boxShadow: 'var(--card-shadow)',
                    }}
                  >
                    {d.image_url ? (
                      <img
                        src={d.image_url}
                        alt=""
                        className="w-full lg:w-28 h-28 object-cover rounded-xl border shrink-0"
                        style={{ borderColor: 'var(--border)' }}
                      />
                    ) : (
                      <div
                        className="w-full lg:w-28 h-28 rounded-xl border flex items-center justify-center text-[10px] font-bold shrink-0"
                        style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                      >
                        {isAr ? 'بدون صورة' : 'No image'}
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="text-[10px] font-black px-2 py-1 rounded-full border"
                          style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                        >
                          {d.platform}
                        </span>
                        <span className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                          {d.agent_type}
                        </span>
                      </div>
                      <p className="text-sm font-semibold whitespace-pre-wrap" style={{ color: 'var(--text)' }}>
                        {isAr ? d.caption_ar || d.caption : d.caption || d.caption_ar}
                      </p>
                      <div className="flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
                        <input
                          type="datetime-local"
                          value={d.id ? scheduleFor[d.id] || '' : ''}
                          onChange={(e) => d.id && setScheduleFor((prev) => ({ ...prev, [d.id!]: e.target.value }))}
                          className="rounded-xl border px-3 py-2 text-xs font-semibold"
                          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                        />
                        <button
                          type="button"
                          disabled={actionId === d.id}
                          onClick={() => void onApprove(d, false)}
                          className="unity-btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          {isAr ? 'موافقة + جدولة' : 'Approve + Schedule'}
                        </button>
                        <button
                          type="button"
                          disabled={actionId === d.id}
                          onClick={() => void onApprove(d, true)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black border"
                          style={{
                            background: '#059669',
                            borderColor: 'transparent',
                            color: '#fff',
                          }}
                        >
                          <Send className="w-3.5 h-3.5" />
                          {isAr ? 'موافقة + نشر الآن' : 'Approve + Post now'}
                        </button>
                        <button
                          type="button"
                          disabled={actionId === d.id}
                          onClick={() => void onReject(d)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black border"
                          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                        >
                          <XCircle className="w-3.5 h-3.5 text-rose-500" />
                          {isAr ? 'رفض' : 'Reject'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <p
            className="text-[11px] sm:text-xs font-bold flex items-center gap-1.5 rounded-xl border px-3 py-2.5"
            style={{
              color: 'var(--text)',
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            {isAr
              ? 'البحث حي عبر الذكاء الاصطناعي · بدون أرقام وهمية · موافقة قبل أي نشر'
              : 'Live AI search · zero invented metrics · approval required before any publish'}
          </p>
        </>
      )}
    </div>
  );
};

export default SocialAiAgentsPanel;
