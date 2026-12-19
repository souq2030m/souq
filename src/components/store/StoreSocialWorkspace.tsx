import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bot,
  CalendarDays,
  CalendarClock,
  CheckSquare,
  History,
  Inbox,
  Link2,
  Lock,
  MessageCircle,
  MessagesSquare,
  PenSquare,
  RefreshCw,
  Send,
  Settings2,
  Share2,
  Sparkles,
  Unlink,
  Workflow,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { GlobalModal } from '../common/GlobalModal';
import { StoreSocialPublisher } from './StoreSocialPublisher';
import { SocialAiAgentsPanel } from './SocialAiAgentsPanel';
import { SocialPlatformMark } from './socialPlatformMarks';
import { ApiRequestError } from '../../api/client';
import {
  BUNDLE_PLATFORMS,
  connectBundleAccount,
  createBundleAutomation,
  createBundleComment,
  createBundlePost,
  disconnectBundleAccount,
  enableBundleMessaging,
  ensureBundleTeam,
  fetchBundleAccounts,
  fetchBundleAds,
  fetchBundleAnalytics,
  fetchBundleAutomations,
  fetchBundleComments,
  fetchBundleConversations,
  fetchBundleMessages,
  fetchBundlePosts,
  fetchBundleStatus,
  importBundleComments,
  sendBundleMessage,
  submitBundlePayment,
  type BundleAccount,
  type BundleStatus,
} from '../../services/bundleSocialApi';
import '../../styles/store-social-workspace.css';

type PageId =
  | 'overview'
  | 'accounts'
  | 'create'
  | 'calendar'
  | 'scheduled'
  | 'history'
  | 'inbox'
  | 'chat'
  | 'comments'
  | 'analytics'
  | 'ai'
  | 'automation'
  | 'approval'
  | 'settings'
  | 'official'
  | 'ads';

const PAGES: Array<{ id: PageId; en: string; ar: string; icon: typeof Share2 }> = [
  { id: 'overview', en: 'Overview', ar: 'نظرة عامة', icon: Sparkles },
  { id: 'accounts', en: 'Accounts', ar: 'الحسابات', icon: Share2 },
  { id: 'create', en: 'Create Post', ar: 'إنشاء منشور', icon: PenSquare },
  { id: 'calendar', en: 'Content Calendar', ar: 'تقويم المحتوى', icon: CalendarDays },
  { id: 'scheduled', en: 'Scheduled Posts', ar: 'المنشورات المجدولة', icon: CalendarClock },
  { id: 'history', en: 'Publishing History', ar: 'سجل النشر', icon: History },
  { id: 'inbox', en: 'Unified Inbox', ar: 'صندوق الوارد', icon: Inbox },
  { id: 'chat', en: 'Live Chat', ar: 'المحادثة المباشرة', icon: MessagesSquare },
  { id: 'comments', en: 'Comments', ar: 'التعليقات', icon: MessageCircle },
  { id: 'analytics', en: 'Analytics', ar: 'التحليلات', icon: BarChart3 },
  { id: 'ai', en: 'AI Social Assistant', ar: 'مساعد التواصل', icon: Bot },
  { id: 'automation', en: 'Automation', ar: 'الأتمتة', icon: Workflow },
  { id: 'approval', en: 'Approval Center', ar: 'مركز الموافقة', icon: CheckSquare },
  { id: 'settings', en: 'Settings', ar: 'الإعدادات', icon: Settings2 },
  { id: 'official', en: 'Official hub', ar: 'المركز الرسمي', icon: Send },
  { id: 'ads', en: 'Ads', ar: 'الإعلانات', icon: Send },
];

function platformName(type: string, isAr: boolean): string {
  const map: Record<string, [string, string]> = {
    TIKTOK: ['تيك توك', 'TikTok'],
    YOUTUBE: ['يوتيوب', 'YouTube'],
    INSTAGRAM: ['إنستغرام', 'Instagram'],
    FACEBOOK: ['فيسبوك', 'Facebook'],
    TWITTER: ['إكس', 'X'],
    THREADS: ['ثريدز', 'Threads'],
    LINKEDIN: ['لينكدإن', 'LinkedIn'],
    PINTEREST: ['بينترست', 'Pinterest'],
    REDDIT: ['ريديت', 'Reddit'],
    MASTODON: ['ماستودون', 'Mastodon'],
    DISCORD: ['ديسكورد', 'Discord'],
    SLACK: ['سلاك', 'Slack'],
    BLUESKY: ['بلوسكاي', 'Bluesky'],
    GOOGLE_BUSINESS: ['نشاط جوجل التجاري', 'Google Business'],
    SNAPCHAT: ['سناب شات', 'Snapchat'],
  };
  const row = map[type] || [type, type];
  return isAr ? row[0] : row[1];
}

function itemsOf(payload: unknown): Array<Record<string, unknown>> {
  if (!payload || typeof payload !== 'object') return [];
  const data = (payload as { data?: unknown }).data;
  if (Array.isArray(data)) return data as Array<Record<string, unknown>>;
  if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)) {
    return (data as { items: Array<Record<string, unknown>> }).items;
  }
  return [];
}

function payLabel(status: string | undefined, isAr: boolean): string {
  const value = String(status || '').toLowerCase();
  if (value === 'pending') return isAr ? 'بانتظار الموافقة' : 'Waiting for approval';
  if (value === 'approved') return isAr ? 'موافق عليه' : 'Approved';
  if (value === 'rejected') return isAr ? 'مرفوض' : 'Rejected';
  return status || (isAr ? 'لا يوجد' : 'None');
}

function humanError(e: unknown, isAr: boolean, fallback: string): string {
  const raw = e instanceof Error ? e.message : '';
  const status = e instanceof ApiRequestError ? e.status : 0;
  if (status === 404 || /not found|404/i.test(raw)) {
    return isAr
      ? 'واجهة التواصل المركزية بعد غير مرفوعة على الخادم. بعد النشر ستظهر الحالة الحقيقية.'
      : 'The central social API is not on this server yet. Real status appears after deploy.';
  }
  if (status === 401 || /session required/i.test(raw)) {
    return isAr ? 'يلزم تسجيل دخول المتجر.' : 'Store login is required.';
  }
  if (status === 402 || /\$100|twitter\/x/i.test(raw)) {
    return isAr ? 'هذه الميزة تفتح بعد رسوم الفتح وموافقة الإدارة.' : 'This opens after the unlock fee and Master approval.';
  }
  if (status === 403) {
    return raw || (isAr ? 'المزود رفض الطلب. الخطة أو الصلاحية غير كافية.' : 'The provider refused the request. Plan or access is not enough.');
  }
  if (status === 409 || /api key/i.test(raw)) {
    return isAr ? 'المفتاح المركزي غير محفوظ بعد.' : 'The central API key is not saved yet.';
  }
  return raw || fallback;
}

function metricRows(payload: unknown): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const walk = (node: unknown, prefix: string) => {
    if (out.length >= 8 || node == null) return;
    if (typeof node === 'number' && Number.isFinite(node)) {
      out.push([prefix || 'value', String(node)]);
      return;
    }
    if (typeof node === 'object') {
      Object.entries(node as Record<string, unknown>).forEach(([key, value]) => {
        if (out.length >= 8) return;
        walk(value, prefix ? `${prefix}.${key}` : key);
      });
    }
  };
  walk(payload, '');
  return out;
}

function emptyAccounts(): BundleAccount[] {
  return BUNDLE_PLATFORMS.map((type) => ({
    type,
    is_connected: false,
    comments_supported: !['PINTEREST', 'GOOGLE_BUSINESS', 'SNAPCHAT'].includes(type),
    messaging_supported: type === 'INSTAGRAM' || type === 'FACEBOOK',
    twitter_paid: type === 'TWITTER',
  }));
}

function postWhen(row: Record<string, unknown>): Date | null {
  const raw = String(row.postDate || row.createdAt || row.created_at || '');
  const date = raw ? new Date(raw) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function postStatus(row: Record<string, unknown>): string {
  return String(row.status || '').toUpperCase();
}

export const StoreSocialWorkspace: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();
  const storeId = activeStore.id;

  const [page, setPage] = useState<PageId>('overview');
  const [status, setStatus] = useState<BundleStatus | null>(null);
  const [accounts, setAccounts] = useState<BundleAccount[]>([]);
  const [error, setError] = useState('');
  const [pageError, setPageError] = useState('');
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState<{ title: string; message: string } | null>(null);
  const [aiEnabled, setAiEnabled] = useState(true);

  const [posts, setPosts] = useState<Array<Record<string, unknown>>>([]);
  const [text, setText] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [when, setWhen] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [monthCursor, setMonthCursor] = useState(() => new Date());

  const [commentPostId, setCommentPostId] = useState('');
  const [commentType, setCommentType] = useState('INSTAGRAM');
  const [commentText, setCommentText] = useState('');
  const [commentQuery, setCommentQuery] = useState('');
  const [comments, setComments] = useState<Array<Record<string, unknown>>>([]);
  const [calView, setCalView] = useState<'day' | 'week' | 'month'>('month');
  const [accountSettings, setAccountSettings] = useState<BundleAccount | null>(null);

  const [conversations, setConversations] = useState<Array<Record<string, unknown>>>([]);
  const [inboxQuery, setInboxQuery] = useState('');
  const [activeConv, setActiveConv] = useState('');
  const [messages, setMessages] = useState<Array<Record<string, unknown>>>([]);
  const [draft, setDraft] = useState('');

  const [analyticsType, setAnalyticsType] = useState('INSTAGRAM');
  const [analytics, setAnalytics] = useState<unknown>(null);
  const [automations, setAutomations] = useState<Array<Record<string, unknown>>>([]);
  const [flowName, setFlowName] = useState('');
  const [flowPlatform, setFlowPlatform] = useState('INSTAGRAM');
  const [flowKeywords, setFlowKeywords] = useState('');
  const [flowReply, setFlowReply] = useState('');
  const [flowDm, setFlowDm] = useState('');

  const [payRef, setPayRef] = useState('');
  const [payName, setPayName] = useState('');
  const [mastodonFor, setMastodonFor] = useState('');
  const [mastodonUrl, setMastodonUrl] = useState('');

  const connected = useMemo(() => accounts.filter((a) => a.is_connected), [accounts]);
  const autoAccounts = useMemo(
    () => connected.filter((a) => ['INSTAGRAM', 'FACEBOOK', 'TIKTOK'].includes(String(a.type))),
    [connected],
  );
  const analyticsCards = useMemo(() => metricRows(analytics), [analytics]);
  const scheduledPosts = useMemo(() => posts.filter((row) => postStatus(row) === 'SCHEDULED'), [posts]);
  const draftPosts = useMemo(() => posts.filter((row) => ['DRAFT', 'PENDING', 'REVIEW'].includes(postStatus(row))), [posts]);
  const visibleConversations = useMemo(() => {
    const q = inboxQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((row) =>
      `${row.participantDisplayName || ''} ${row.participantUsername || ''} ${row.lastMessagePreview || ''}`.toLowerCase().includes(q),
    );
  }, [conversations, inboxQuery]);
  const activeConversation = conversations.find((row) => String(row.id) === activeConv) || null;

  const loadStatus = useCallback(async () => {
    try {
      const next = await fetchBundleStatus(storeId);
      setStatus(next);
      setError('');
      if (next.has_key && next.slot_available) {
        try {
          const acc = await fetchBundleAccounts(storeId);
          setAccounts(Array.isArray(acc.data) ? acc.data : []);
        } catch (e) {
          setAccounts(emptyAccounts());
          setError(humanError(e, isAr, isAr ? 'تعذر تحميل القنوات' : 'Could not load channels'));
        }
        try {
          const [postRes, convRes] = await Promise.all([
            fetchBundlePosts(storeId).catch(() => null),
            fetchBundleConversations(storeId).catch(() => null),
          ]);
          if (postRes) setPosts(itemsOf(postRes));
          if (convRes) setConversations(itemsOf(convRes));
        } catch {
          /* Overview stays empty when these reads fail. */
        }
      } else {
        setAccounts(emptyAccounts());
      }
    } catch (e) {
      setError(humanError(e, isAr, isAr ? 'تعذر تحميل حالة التواصل' : 'Could not load social status'));
    }
  }, [storeId, isAr]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const showFail = (e: unknown, fallback: string) => {
    setAlert({ title: isAr ? 'تعذر التنفيذ' : 'Could not complete', message: humanError(e, isAr, fallback) });
  };

  const openPage = async (next: PageId) => {
    setPage(next);
    setPageError('');
    if (['official', 'overview', 'accounts', 'settings', 'ai', 'create'].includes(next)) return;
    if (next === 'ads') {
      setBusy(true);
      try {
        await fetchBundleAds(storeId);
      } catch {
        /* Ads stay unavailable even when the live route is missing. */
      } finally {
        setBusy(false);
      }
      return;
    }
    setBusy(true);
    try {
      if (['calendar', 'scheduled', 'history', 'approval'].includes(next)) {
        const res = await fetchBundlePosts(storeId, next === 'scheduled' ? 'SCHEDULED' : undefined);
        setPosts(itemsOf(res));
      }
      if (next === 'comments') {
        const res = await fetchBundleComments(storeId, commentPostId || undefined);
        setComments(itemsOf(res));
      }
      if (next === 'inbox' || next === 'chat') {
        const res = await fetchBundleConversations(storeId);
        setConversations(itemsOf(res));
      }
      if (next === 'automation') {
        const res = await fetchBundleAutomations(storeId);
        setAutomations(itemsOf(res));
      }
    } catch (e) {
      setPageError(humanError(e, isAr, isAr ? 'تعذر تحميل الصفحة' : 'Could not load this page'));
      if (['calendar', 'scheduled', 'history', 'approval'].includes(next)) setPosts([]);
      if (next === 'comments') setComments([]);
      if (next === 'inbox' || next === 'chat') setConversations([]);
      if (next === 'automation') setAutomations([]);
    } finally {
      setBusy(false);
    }
  };

  const connect = async (type: string, serverUrl?: string) => {
    if (type === 'TWITTER' && !status?.twitter_unlocked) {
      setAlert({
        title: isAr ? 'إكس مقفل' : 'X is locked',
        message: isAr ? 'إكس يفتح بعد رسوم الفتح وموافقة الإدارة.' : 'X opens after the unlock fee and Master approval.',
      });
      setPage('settings');
      return;
    }
    if (type === 'MASTODON' && !serverUrl) {
      setMastodonFor(type);
      setMastodonUrl('');
      return;
    }
    setBusy(true);
    try {
      await ensureBundleTeam(storeId);
      const redirectUrl = `${window.location.origin}/admin?store=${encodeURIComponent(storeId)}&tab=social`;
      const res = await connectBundleAccount(storeId, type, redirectUrl, serverUrl);
      const url = res.data?.url;
      if (!url) throw new Error(isAr ? 'لم يرجع رابط الربط الحقيقي' : 'Connect URL was not returned');
      window.location.href = url;
    } catch (e) {
      showFail(e, isAr ? 'تعذر الربط' : 'Connect failed');
    } finally {
      setBusy(false);
    }
  };

  const submitPost = (mode: 'DRAFT' | 'SCHEDULED', whenIso?: string) => {
    setBusy(true);
    void createBundlePost(storeId, {
      text,
      mediaUrl,
      socialAccountTypes: picked,
      status: mode,
      postDate: whenIso || new Date().toISOString(),
    })
      .then(() => {
        toast(isAr ? 'أُرسل المنشور للواجهة الحقيقية' : 'Post sent to the live API', 'success');
        setText('');
        return openPage(mode === 'DRAFT' ? 'approval' : 'history');
      })
      .catch((err) => showFail(err, isAr ? 'تعذر النشر' : 'Post failed'))
      .finally(() => setBusy(false));
  };

  const selectedAuto = autoAccounts.find((a) => String(a.type) === flowPlatform) || autoAccounts[0];
  const monthStart = new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1);
  const monthDays = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0).getDate();
  const lead = monthStart.getDay();
  const week = isAr ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const na = isAr ? 'غير متاح' : 'Not available';
  const fmtWhen = (raw?: string | null) => {
    if (!raw) return na;
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? na : date.toLocaleString(isAr ? 'ar' : 'en');
  };
  const shiftCal = (dir: number) => {
    if (calView === 'day') {
      setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth(), monthCursor.getDate() + dir));
      return;
    }
    if (calView === 'week') {
      setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth(), monthCursor.getDate() + dir * 7));
      return;
    }
    setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + dir, 1));
  };
  const weekStart = new Date(monthCursor);
  weekStart.setDate(monthCursor.getDate() - monthCursor.getDay());
  const visibleComments = comments.filter((row) => {
    const q = commentQuery.trim().toLowerCase();
    if (!q) return true;
    return `${row.authorName || ''} ${row.text || ''} ${row.title || ''}`.toLowerCase().includes(q);
  });
  const mediaLooksVideo = /\.(mp4|webm|mov)(\?|$)/i.test(mediaUrl.trim());

  const renderInbox = () => (
    <div className="u-social-chat">
      <aside>
        <header>{page === 'chat' ? (isAr ? 'المحادثة المباشرة' : 'Live chat') : isAr ? 'صندوق الوارد' : 'Unified inbox'}</header>
        <p>{isAr ? 'الرسائل متاحة لإنستغرام وفيسبوك بعد الخطة المدفوعة وتفعيل المزود.' : 'Messages work for Instagram and Facebook after the paid plan and provider enablement.'}</p>
        <input className="u-social-inbox-search" value={inboxQuery} onChange={(e) => setInboxQuery(e.target.value)} placeholder={isAr ? 'بحث المحادثات' : 'Search conversations'} />
        {visibleConversations.length === 0 ? <p>{isAr ? 'لا توجد محادثات.' : 'No conversations.'}</p> : null}
        {visibleConversations.map((row) => (
          <button
            key={String(row.id)}
            type="button"
            className={activeConv === String(row.id) ? 'is-active' : ''}
            onClick={() => {
              const id = String(row.id);
              setActiveConv(id);
              void fetchBundleMessages(storeId, id)
                .then((res) => setMessages(itemsOf(res)))
                .catch((e) => showFail(e, isAr ? 'تعذر تحميل الرسائل' : 'Messages failed'));
            }}
          >
            <span className="u-social-chat__who">
              <SocialPlatformMark type={String(row.platformType || row.socialAccountType || '')} className="w-4 h-4" />
              <strong>{String(row.participantDisplayName || row.participantUsername || row.id)}</strong>
            </span>
            <span>{String(row.lastMessagePreview || '')}</span>
            <span>{fmtWhen(String(row.lastMessageAt || row.updatedAt || row.createdAt || ''))}</span>
          </button>
        ))}
      </aside>
      <section>
        <header>
          {activeConv
            ? String(activeConversation?.participantDisplayName || activeConv)
            : isAr
              ? 'اختر محادثة'
              : 'Choose a conversation'}
        </header>
        <div className="u-social-chat__thread">
          {messages.length === 0 ? <p>{isAr ? 'لا توجد رسائل في هذه المحادثة.' : 'No messages in this thread.'}</p> : null}
          {messages.map((row) => (
            <div key={String(row.id)} className={String(row.direction) === 'OUTBOUND' ? 'is-out' : 'is-in'}>
              {String(row.text || (row.content as { text?: string } | undefined)?.text || '')}
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!activeConv || !draft.trim()) return;
            void sendBundleMessage(storeId, activeConv, draft.trim())
              .then(() => fetchBundleMessages(storeId, activeConv))
              .then((res) => {
                setMessages(itemsOf(res));
                setDraft('');
              })
              .catch((err) => showFail(err, isAr ? 'تعذر الإرسال' : 'Send failed'));
          }}
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={isAr ? 'اكتب رسالة' : 'Write a message'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
              }
            }}
          />
          <button type="submit" className="unity-btn-primary" disabled={!activeConv || !draft.trim()}>
            {isAr ? 'إرسال' : 'Send'}
          </button>
        </form>
      </section>
      <div className="u-social-chat__meta">
        <header>{isAr ? 'تفاصيل العميل' : 'Customer details'}</header>
        {activeConversation ? (
          <>
            <p>{String(activeConversation.participantDisplayName || activeConversation.participantUsername || activeConversation.id)}</p>
            <p>{String(activeConversation.platformType || activeConversation.socialAccountType || (isAr ? 'المنصة غير مذكورة' : 'Platform not listed'))}</p>
            <p>{String(activeConversation.participantUsername || '')}</p>
          </>
        ) : (
          <p>{isAr ? 'اختر محادثة لعرض التفاصيل الحقيقية.' : 'Choose a conversation to see real details.'}</p>
        )}
        <button type="button" className="u-social-workspace__ghost" onClick={() => onNavigateTab?.('whatsapp')}>
          {isAr ? 'فتح واتساب السحابي' : 'Open WhatsApp Cloud'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="u-social-workspace" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="u-social-workspace__shell">
        <div className="u-social-workspace__nav" role="tablist">
          {PAGES.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={page === item.id ? 'is-active' : ''}
                onClick={() => void openPage(item.id)}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isAr ? item.ar : item.en}</span>
              </button>
            );
          })}
        </div>

        <div>
          {page === 'official' ? <StoreSocialPublisher onNavigateTab={onNavigateTab} /> : null}

          {page !== 'official' ? (
            <div className="u-social-workspace__body">
              <header className="u-social-workspace__head">
                <div>
                  <h1>{isAr ? 'التواصل الاجتماعي' : 'Social media'}</h1>
                  <p>
                    {activeStore.name} · {status?.team_id ? (isAr ? 'مساحة معزولة' : 'Isolated workspace') : isAr ? 'بانتظار الربط' : 'Waiting for setup'}
                  </p>
                </div>
                <div className="u-social-workspace__pills">
                  <span>{status?.plan_state === 'free' ? (isAr ? 'مجاني' : 'Free') : status?.plan_state || (isAr ? 'غير مؤكد' : 'Unconfirmed')}</span>
                  <span>
                    {status?.free_teams_used ?? 0}/{status?.free_team_limit ?? 3}
                  </span>
                  <span>{status?.twitter_unlocked ? (isAr ? 'إكس مفتوح' : 'X open') : isAr ? 'إكس مقفل' : 'X locked'}</span>
                </div>
              </header>

              {error ? <p className="u-social-workspace__error">{error}</p> : null}
              {pageError && pageError !== error ? <p className="u-social-workspace__error">{pageError}</p> : null}
              {status && !status.has_key ? (
                <p className="u-social-workspace__note">
                  {isAr
                    ? 'المفتاح المركزي غير محفوظ بعد. احفظوه من إعدادات التكامل في لوحة الإدارة.'
                    : 'The central API key is not saved yet. Save it from Master Integrations.'}
                </p>
              ) : null}

              {page === 'overview' ? (
                <div className="u-social-workspace__grid">
                  {[
                    [isAr ? 'الحسابات المتصلة' : 'Connected accounts', String(connected.length)],
                    [isAr ? 'المجدولة' : 'Scheduled', String(scheduledPosts.length)],
                    [isAr ? 'المنشورات' : 'Posts', String(posts.length)],
                    [isAr ? 'المسودات' : 'Drafts', String(draftPosts.length)],
                    [isAr ? 'المحادثات' : 'Conversations', String(conversations.length)],
                    [
                      isAr ? 'حالة الدفع' : 'Payment',
                      !status ? (isAr ? 'بانتظار الحالة' : 'Waiting for status') : status.store_paid ? (isAr ? 'مدفوع' : 'Paid') : status.needs_payment ? (isAr ? 'مطلوب' : 'Required') : isAr ? 'ضمن المجاني' : 'On free slot',
                    ],
                  ].map(([label, value]) => (
                    <article key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </article>
                  ))}
                </div>
              ) : null}

              {page === 'accounts' ? (
                <>
                  <div className="u-social-accounts">
                    {(accounts.length ? accounts : emptyAccounts()).map((acc) => {
                      const locked = acc.type === 'TWITTER' && !status?.twitter_unlocked;
                      return (
                        <article key={acc.type} className={`u-social-account${acc.is_connected ? ' is-on' : ''}`}>
                          <div className="u-social-account__top">
                            <div className="u-social-account__id">
                              {acc.avatar_url ? <img src={acc.avatar_url} alt="" /> : <SocialPlatformMark type={String(acc.type)} />}
                              <div>
                                <strong>{platformName(String(acc.type), isAr)}</strong>
                                <span>{acc.username || acc.display_name || (isAr ? 'لا يوجد حساب مربوط' : 'No linked account')}</span>
                              </div>
                            </div>
                            <span className={`u-social-status${acc.is_connected ? ' is-on' : ''}`}>
                              {acc.is_connected ? (isAr ? 'متصل' : 'Connected') : isAr ? 'غير متصل' : 'Not Connected'}
                            </span>
                          </div>
                          <div className="u-social-account__meta">
                            <span>{isAr ? 'تاريخ الربط' : 'Connected'}: {fmtWhen(acc.connected_at)}</span>
                            <span>{isAr ? 'آخر مزامنة' : 'Last sync'}: {fmtWhen(acc.last_sync_at)}</span>
                            <span>{isAr ? 'انتهاء الرمز' : 'Token expiry'}: {fmtWhen(acc.token_expires_at)}</span>
                          </div>
                          <div className="u-social-account__row">
                            <em>
                              {acc.comments_supported ? (isAr ? 'تعليقات' : 'Comments') : isAr ? 'بدون تعليقات' : 'No comments'}
                              {' · '}
                              {acc.messaging_supported ? (isAr ? 'رسائل' : 'Messages') : isAr ? 'بدون رسائل' : 'No messages'}
                            </em>
                            <div className="u-social-account__actions">
                              {locked ? (
                                <button type="button" onClick={() => void connect(String(acc.type))}>
                                  <Lock className="w-3.5 h-3.5" />
                                  {isAr ? 'يتطلب رسوم الفتح' : 'Unlock fee required'}
                                </button>
                              ) : acc.is_connected ? (
                                <>
                                  <button type="button" disabled={busy} onClick={() => void connect(String(acc.type))}>
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    {isAr ? 'إعادة الربط' : 'Reconnect'}
                                  </button>
                                  {acc.messaging_supported ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void enableBundleMessaging(storeId, String(acc.type))
                                          .then(() => toast(isAr ? 'تم تفعيل الرسائل' : 'Messaging enabled', 'success'))
                                          .catch((e) => showFail(e, isAr ? 'تعذر تفعيل الرسائل' : 'Messaging enable failed'))
                                      }
                                    >
                                      {isAr ? 'تفعيل الرسائل' : 'Enable messages'}
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void disconnectBundleAccount(storeId, String(acc.type))
                                        .then(() => loadStatus())
                                        .catch((e) => showFail(e, isAr ? 'تعذر الفصل' : 'Disconnect failed'))
                                    }
                                  >
                                    <Unlink className="w-3.5 h-3.5" />
                                    {isAr ? 'فصل' : 'Disconnect'}
                                  </button>
                                </>
                              ) : (
                                <button type="button" disabled={busy} onClick={() => void connect(String(acc.type))}>
                                  <Link2 className="w-3.5 h-3.5" />
                                  {isAr ? 'ربط' : 'Connect'}
                                </button>
                              )}
                              <button type="button" onClick={() => setAccountSettings(acc)}>
                                <Settings2 className="w-3.5 h-3.5" />
                                {isAr ? 'إعدادات الحساب' : 'Account settings'}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  <div className="u-social-workspace__note">
                    <strong>{isAr ? 'واتساب منفصل' : 'WhatsApp stays separate'}</strong>
                    <p>{isAr ? 'واتساب يعمل عبر واجهة ميتا الرسمية، وليس عبر ربط التواصل المركزي.' : 'WhatsApp uses the official Meta Cloud API, not the central social connect flow.'}</p>
                    <button type="button" className="unity-btn-primary" onClick={() => onNavigateTab?.('whatsapp')}>
                      {isAr ? 'فتح واتساب' : 'Open WhatsApp'}
                    </button>
                  </div>
                </>
              ) : null}

              {page === 'create' ? (
                <div className="u-social-compose">
                  <div className="u-social-side">
                    <strong>{isAr ? 'المنصات' : 'Platforms'}</strong>
                    {connected.length === 0 ? <p>{isAr ? 'لا توجد قناة متصلة.' : 'No connected channel.'}</p> : null}
                    {connected.map((acc) => (
                      <label key={acc.type} className="u-social-workspace__checks">
                        <input
                          type="checkbox"
                          checked={picked.includes(String(acc.type))}
                          onChange={(e) =>
                            setPicked((prev) => (e.target.checked ? [...prev, String(acc.type)] : prev.filter((x) => x !== acc.type)))
                          }
                        />
                        <SocialPlatformMark type={String(acc.type)} className="w-4 h-4" />
                        {platformName(String(acc.type), isAr)}
                      </label>
                    ))}
                  </div>
                  <div className="u-social-workspace__composer">
                    <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={isAr ? 'نص المنشور' : 'Post text'} />
                    <input value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder={isAr ? 'رابط صورة أو فيديو اختياري' : 'Optional media URL'} dir="ltr" />
                    {mediaUrl.trim() ? (
                      mediaLooksVideo ? (
                        <video className="u-social-compose__preview" src={mediaUrl.trim()} controls />
                      ) : (
                        <img className="u-social-compose__preview" src={mediaUrl.trim()} alt="" />
                      )
                    ) : null}
                    <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
                    <p>{isAr ? `${text.trim().length} حرف · التحقق النهائي من الواجهة الحقيقية` : `${text.trim().length} characters · final check comes from the live API`}</p>
                  </div>
                  <div className="u-social-side">
                    <button type="button" className="unity-btn-primary" disabled={busy || !text.trim() || picked.length === 0} onClick={() => submitPost('SCHEDULED')}>
                      {isAr ? 'نشر الآن' : 'Publish now'}
                    </button>
                    <button
                      type="button"
                      className="unity-btn-primary"
                      disabled={busy || !text.trim() || picked.length === 0 || !when}
                      onClick={() => submitPost('SCHEDULED', new Date(when).toISOString())}
                    >
                      {isAr ? 'جدولة' : 'Schedule'}
                    </button>
                    <button type="button" className="u-social-workspace__ghost" disabled={busy || !text.trim() || picked.length === 0} onClick={() => submitPost('DRAFT')}>
                      {isAr ? 'حفظ مسودة' : 'Save draft'}
                    </button>
                    <button type="button" className="u-social-workspace__ghost" disabled={busy || !text.trim() || picked.length === 0} onClick={() => submitPost('DRAFT')}>
                      {isAr ? 'إرسال للموافقة' : 'Submit for approval'}
                    </button>
                  </div>
                </div>
              ) : null}

              {page === 'calendar' ? (
                <div className="u-social-cal">
                  <div className="u-social-cal__views">
                    {([
                      ['day', isAr ? 'يوم' : 'Day'],
                      ['week', isAr ? 'أسبوع' : 'Week'],
                      ['month', isAr ? 'شهر' : 'Month'],
                    ] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={calView === id ? 'unity-btn-primary' : 'u-social-workspace__ghost'}
                        onClick={() => setCalView(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="u-social-cal__bar">
                    <button type="button" className="u-social-workspace__ghost" onClick={() => shiftCal(-1)}>
                      {isAr ? 'السابق' : 'Prev'}
                    </button>
                    <strong>
                      {calView === 'day'
                        ? monthCursor.toLocaleDateString(isAr ? 'ar' : 'en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
                        : monthCursor.toLocaleString(isAr ? 'ar' : 'en', { month: 'long', year: 'numeric' })}
                    </strong>
                    <button type="button" className="u-social-workspace__ghost" onClick={() => shiftCal(1)}>
                      {isAr ? 'التالي' : 'Next'}
                    </button>
                  </div>
                  {calView === 'month' ? (
                    <>
                      <div className="u-social-cal__week">
                        {week.map((day) => (
                          <span key={day}>{day}</span>
                        ))}
                      </div>
                      <div className="u-social-cal__grid">
                        {Array.from({ length: lead }).map((_, i) => (
                          <div key={`empty-${i}`} className="u-social-cal__cell is-empty" />
                        ))}
                        {Array.from({ length: monthDays }).map((_, i) => {
                          const day = i + 1;
                          const hits = posts.filter((row) => {
                            const date = postWhen(row);
                            return date && date.getFullYear() === monthCursor.getFullYear() && date.getMonth() === monthCursor.getMonth() && date.getDate() === day;
                          });
                          return (
                            <div key={day} className="u-social-cal__cell">
                              {day}
                              {hits.slice(0, 2).map((row) => (
                                <em key={String(row.id || row.title)}>{String(row.title || row.status || row.id || '')}</em>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : null}
                  {calView === 'week' ? (
                    <div className="u-social-cal__grid">
                      {Array.from({ length: 7 }).map((_, i) => {
                        const day = new Date(weekStart);
                        day.setDate(weekStart.getDate() + i);
                        const hits = posts.filter((row) => {
                          const date = postWhen(row);
                          return date && date.getFullYear() === day.getFullYear() && date.getMonth() === day.getMonth() && date.getDate() === day.getDate();
                        });
                        return (
                          <div key={day.toISOString()} className="u-social-cal__cell">
                            {week[i]} {day.getDate()}
                            {hits.slice(0, 3).map((row) => (
                              <em key={String(row.id || row.title)}>{String(row.title || row.status || row.id || '')}</em>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                  {calView === 'day' ? (
                    <div className="u-social-cal__daylist">
                      {posts.filter((row) => {
                        const date = postWhen(row);
                        return date && date.getFullYear() === monthCursor.getFullYear() && date.getMonth() === monthCursor.getMonth() && date.getDate() === monthCursor.getDate();
                      }).length === 0 ? (
                        <p>{isAr ? 'لا توجد منشورات في هذا اليوم.' : 'No posts on this day.'}</p>
                      ) : (
                        posts
                          .filter((row) => {
                            const date = postWhen(row);
                            return date && date.getFullYear() === monthCursor.getFullYear() && date.getMonth() === monthCursor.getMonth() && date.getDate() === monthCursor.getDate();
                          })
                          .map((row) => (
                            <article key={String(row.id || row.title)} className="u-social-cal__cell">
                              <strong>{String(row.title || row.id || '')}</strong>
                              <em>{String(row.status || '')}</em>
                            </article>
                          ))
                      )}
                    </div>
                  ) : null}
                  {posts.length === 0 && calView !== 'day' ? <p>{isAr ? 'لا توجد منشورات في التقويم.' : 'No calendar posts yet.'}</p> : null}
                </div>
              ) : null}

              {page === 'scheduled' || page === 'history' || page === 'approval' ? (
                <div className="u-social-workspace__table">
                  <table>
                    <thead>
                      <tr>
                        <th>{isAr ? 'المنشور' : 'Post'}</th>
                        <th>{isAr ? 'الحالة' : 'Status'}</th>
                        <th>{isAr ? 'التاريخ' : 'Date'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(page === 'scheduled' ? scheduledPosts : page === 'approval' ? draftPosts : posts).length === 0 ? (
                        <tr>
                          <td colSpan={3}>{isAr ? 'لا توجد سجلات.' : 'No records found.'}</td>
                        </tr>
                      ) : (
                        (page === 'scheduled' ? scheduledPosts : page === 'approval' ? draftPosts : posts).map((row) => (
                          <tr key={String(row.id || row.title)}>
                            <td>{String(row.title || row.id || '')}</td>
                            <td>{String(row.status || '—')}</td>
                            <td>{postWhen(row)?.toLocaleString(isAr ? 'ar' : 'en') || '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  {page === 'approval' ? (
                    <p className="u-social-workspace__note">
                      {isAr ? 'تظهر هنا المسودات الحقيقية فقط. لا تُنشأ موافقات وهمية.' : 'Only real drafts appear here. No fake approval rows are shown.'}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {page === 'comments' ? (
                <div className="u-social-workspace__split">
                  <form
                    className="u-social-workspace__composer"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void importBundleComments(storeId, commentPostId, commentType)
                        .then(() => fetchBundleComments(storeId, commentPostId))
                        .then((res) => setComments(itemsOf(res)))
                        .catch((err) => showFail(err, isAr ? 'تعذر جلب التعليقات' : 'Import failed'));
                    }}
                  >
                    <input value={commentPostId} onChange={(e) => setCommentPostId(e.target.value)} placeholder={isAr ? 'معرّف المنشور' : 'Post id'} dir="ltr" />
                    <select value={commentType} onChange={(e) => setCommentType(e.target.value)}>
                      {BUNDLE_PLATFORMS.filter((p) => !['PINTEREST', 'GOOGLE_BUSINESS', 'SNAPCHAT'].includes(p)).map((p) => (
                        <option key={p} value={p}>
                          {platformName(p, isAr)}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className="unity-btn-primary">
                      {isAr ? 'جلب التعليقات' : 'Import comments'}
                    </button>
                    <textarea value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder={isAr ? 'نص التعليق' : 'Comment text'} />
                    <button
                      type="button"
                      className="unity-btn-primary"
                      onClick={() =>
                        void createBundleComment(storeId, { postId: commentPostId, socialAccountType: commentType, text: commentText })
                          .then(() => toast(isAr ? 'أُرسل التعليق' : 'Comment sent', 'success'))
                          .catch((err) => showFail(err, isAr ? 'تعذر إرسال التعليق' : 'Comment failed'))
                      }
                    >
                      {isAr ? 'إرسال تعليق' : 'Send comment'}
                    </button>
                  </form>
                  <div className="u-social-workspace__list">
                    <input className="u-social-inbox-search" value={commentQuery} onChange={(e) => setCommentQuery(e.target.value)} placeholder={isAr ? 'بحث التعليقات' : 'Search comments'} />
                    {visibleComments.length === 0 ? <p>{isAr ? 'لا توجد تعليقات.' : 'No comments.'}</p> : null}
                    {visibleComments.map((row, i) => (
                      <article key={String(row.id || i)}>
                        <span className="u-social-chat__who">
                          <SocialPlatformMark type={String(row.socialAccountType || row.platformType || commentType)} className="w-4 h-4" />
                          <strong>{String(row.authorName || row.title || '')}</strong>
                        </span>
                        <span>{String(row.text || '')}</span>
                        <span>{fmtWhen(String(row.createdAt || row.created_at || ''))}</span>
                      </article>
                    ))}
                  </div>
                </div>
              ) : null}

              {page === 'inbox' || page === 'chat' ? renderInbox() : null}

              {page === 'automation' ? (
                <div className="u-social-workspace__split">
                  <form
                    className="u-social-workspace__composer"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const accountId = String(selectedAuto?.social_account_id || '');
                      void createBundleAutomation(storeId, {
                        name: flowName,
                        platformScope: flowPlatform,
                        socialAccountId: accountId,
                        keywords: flowKeywords,
                        publicReply: flowReply,
                        privateReply: flowDm,
                      })
                        .then(() => {
                          toast(isAr ? 'أُرسلت قاعدة الرد للواجهة الحقيقية' : 'Auto-reply rule sent to the live API', 'success');
                          setFlowName('');
                          setFlowReply('');
                          setFlowDm('');
                          return openPage('automation');
                        })
                        .catch((err) => showFail(err, isAr ? 'تعذر حفظ الرد التلقائي' : 'Auto reply failed'));
                    }}
                  >
                    <p>
                      {isAr
                        ? 'الرد التلقائي يعمل لإنستغرام وفيسبوك وتيك توك بعد الخطة المدفوعة وتفعيل المزود.'
                        : 'Auto reply works for Instagram, Facebook, and TikTok after the paid plan and provider enablement.'}
                    </p>
                    <input value={flowName} onChange={(e) => setFlowName(e.target.value)} placeholder={isAr ? 'اسم القاعدة' : 'Rule name'} />
                    <select value={flowPlatform} onChange={(e) => setFlowPlatform(e.target.value)}>
                      {['INSTAGRAM', 'FACEBOOK', 'TIKTOK'].map((p) => (
                        <option key={p} value={p}>
                          {platformName(p, isAr)}
                        </option>
                      ))}
                    </select>
                    <input value={flowKeywords} onChange={(e) => setFlowKeywords(e.target.value)} placeholder={isAr ? 'كلمات مفتاحية مفصولة بفاصلة' : 'Keywords, comma separated'} />
                    <textarea value={flowReply} onChange={(e) => setFlowReply(e.target.value)} placeholder={isAr ? 'الرد العلني' : 'Public reply'} />
                    {flowPlatform !== 'TIKTOK' ? (
                      <textarea value={flowDm} onChange={(e) => setFlowDm(e.target.value)} placeholder={isAr ? 'رد خاص اختياري' : 'Optional private reply'} />
                    ) : null}
                    {!selectedAuto ? <p>{isAr ? 'اربط الحساب أولاً.' : 'Connect the account first.'}</p> : null}
                    <button type="submit" className="unity-btn-primary" disabled={!flowName.trim() || !flowReply.trim() || !selectedAuto}>
                      {isAr ? 'حفظ ونشر القاعدة' : 'Save and publish rule'}
                    </button>
                  </form>
                  <div className="u-social-workspace__list">
                    {automations.length === 0 ? <p>{isAr ? 'لا توجد قواعد.' : 'No automations.'}</p> : null}
                    {automations.map((row, i) => (
                      <article key={String(row.id || i)}>
                        <strong>{String(row.name || row.id || '')}</strong>
                        <span>{String(row.status || '')}</span>
                      </article>
                    ))}
                  </div>
                </div>
              ) : null}

              {page === 'analytics' ? (
                <div className="u-social-workspace__composer">
                  <select value={analyticsType} onChange={(e) => setAnalyticsType(e.target.value)}>
                    {BUNDLE_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {platformName(p, isAr)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="unity-btn-primary"
                    onClick={() =>
                      void fetchBundleAnalytics(storeId, analyticsType)
                        .then((res) => setAnalytics(res.data))
                        .catch((e) => {
                          setAnalytics(null);
                          showFail(e, isAr ? 'تعذر جلب التحليلات' : 'Analytics failed');
                        })
                    }
                  >
                    {isAr ? 'جلب التحليلات' : 'Load analytics'}
                  </button>
                  {!status?.analytics_paid_plan ? (
                    <p>{isAr ? 'التحليلات تحتاج خطة مدفوعة. الخطة المجانية ترجع رفضاً حقيقياً.' : 'Analytics need a paid plan. The free plan returns a real refusal.'}</p>
                  ) : null}
                  {analyticsCards.length ? (
                    <div className="u-social-workspace__grid">
                      {analyticsCards.map(([label, value]) => (
                        <article key={label}>
                          <span>{label}</span>
                          <strong>{value}</strong>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>{isAr ? 'لا توجد أرقام بعد.' : 'No numbers yet.'}</p>
                  )}
                </div>
              ) : null}

              {page === 'ai' ? <SocialAiAgentsPanel enabled={aiEnabled} onEnabledChange={setAiEnabled} /> : null}

              {page === 'ads' ? (
                <div className="u-social-workspace__note">
                  <strong>{isAr ? 'الإعلانات غير متاحة' : 'Ads are not available'}</strong>
                  <p>{isAr ? 'واجهة الإعلانات غير مفتوحة بعد. لا تُعرض حملات.' : 'The ads API is not open yet. No campaigns are shown.'}</p>
                </div>
              ) : null}

              {page === 'settings' ? (
                <div className="u-social-workspace__composer">
                  <p>
                    {isAr
                      ? `حالة الخطة: ${status?.plan_state === 'trial' ? 'تجربة' : status?.plan_state === 'paid' ? 'مدفوعة' : status?.plan_state === 'suspended' ? 'موقوفة' : status?.plan_state === 'expired' ? 'منتهية' : status?.plan_state === 'cancelled' ? 'ملغاة' : status?.plan_state === 'free' ? 'مجانية' : 'بانتظار تأكيد المزود'} · المتاجر المجانية ${status?.free_teams_used ?? 0}/${status?.free_team_limit ?? 3}`
                      : `Plan state: ${status?.plan_state || 'unconfirmed'} · free stores ${status?.free_teams_used ?? 0}/${status?.free_team_limit ?? 3}`}
                  </p>
                  <p>
                    {status?.trial_active
                      ? isAr
                        ? `تجربة المزود نشطة حتى ${status.trial_ends_at || '—'} · المتبقي ${status.trial_remaining_days ?? '—'} يوم.`
                        : `Provider trial is active until ${status.trial_ends_at || '—'} · ${status.trial_remaining_days ?? '—'} days left.`
                      : isAr
                        ? 'الخطة المجانية ليست تجربة. التجربة تظهر فقط إذا أكدها المزود.'
                        : 'The free plan is not a trial. A trial appears only when the provider confirms it.'}
                  </p>
                  <p>
                    {isAr
                      ? `رسوم سوق: ${status?.merchant_price_sar != null ? `${status.merchant_price_sar} ر.س` : `${status?.paid_price_usd ?? 100} دولار`} · تكلفة المزود: ${status?.provider_cost_usd != null ? `${status.provider_cost_usd} دولار` : 'بانتظار فحص المزود'}.`
                      : `Souq fee: ${status?.merchant_price_sar != null ? `${status.merchant_price_sar} SAR` : `$${status?.paid_price_usd ?? 100}`} · provider cost: ${status?.provider_cost_usd != null ? `$${status.provider_cost_usd}` : 'waiting for provider test'}.`}
                  </p>
                  <p>
                    {status?.entitlements
                      ? isAr
                        ? `الحدود المؤكدة: منشورات ${status.entitlements.posts ?? '—'} · تعليقات ${status.entitlements.comments ?? '—'} · الرسائل ${status.entitlements.dms ? 'مشمولة' : 'غير مشمولة'} · الإحصاءات ${status.entitlements.analytics ? 'مشمولة' : 'غير مشمولة'}.`
                        : `Confirmed limits: posts ${status.entitlements.posts ?? '—'} · comments ${status.entitlements.comments ?? '—'} · DMs ${status.entitlements.dms ? 'included' : 'not included'} · analytics ${status.entitlements.analytics ? 'included' : 'not included'}.`
                      : isAr
                        ? 'حدود المزود تظهر بعد فحص الاتصال الحقيقي.'
                        : 'Provider limits appear after a real connection test.'}
                  </p>
                  {status?.payment ? (
                    <p>
                      {isAr ? 'آخر طلب دفع:' : 'Latest payment:'} {payLabel(status.payment.status, isAr)}
                    </p>
                  ) : null}
                  <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder={isAr ? 'رقم التحويل' : 'Transfer reference'} />
                  <input value={payName} onChange={(e) => setPayName(e.target.value)} placeholder={isAr ? 'اسم المحوّل' : 'Sender name'} />
                  <button
                    type="button"
                    className="unity-btn-primary"
                    disabled={payRef.trim().length < 3}
                    onClick={() =>
                      void submitBundlePayment(storeId, { transaction_ref: payRef.trim(), sender_name: payName.trim() })
                        .then(() => {
                          toast(isAr ? 'الطلب بانتظار موافقة الإدارة' : 'Request waits for Master approval', 'success');
                          return loadStatus();
                        })
                        .catch((e) => showFail(e, isAr ? 'تعذر إرسال الدفع' : 'Payment failed'))
                    }
                  >
                    {isAr
                      ? `طلب فتح ${status?.merchant_price_sar != null ? `${status.merchant_price_sar} ر.س` : `${status?.paid_price_usd ?? 100} دولار`}`
                      : `Request ${status?.merchant_price_sar != null ? `${status.merchant_price_sar} SAR` : `$${status?.paid_price_usd ?? 100}`} unlock`}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <GlobalModal isOpen={Boolean(alert)} onClose={() => setAlert(null)} aria-label={alert?.title || 'Social alert'}>
        <div className="p-4 space-y-2" style={{ color: 'var(--text)' }}>
          <h2 className="text-sm font-black">{alert?.title}</h2>
          <p className="text-sm font-semibold">{alert?.message}</p>
        </div>
      </GlobalModal>

      <GlobalModal isOpen={Boolean(accountSettings)} onClose={() => setAccountSettings(null)} aria-label={isAr ? 'إعدادات الحساب' : 'Account settings'}>
        <div className="p-4 space-y-2" style={{ color: 'var(--text)' }}>
          <h2 className="text-sm font-black">{isAr ? 'إعدادات الحساب' : 'Account settings'}</h2>
          <p className="text-sm font-semibold">{platformName(String(accountSettings?.type || ''), isAr)}</p>
          <p className="text-sm font-semibold">{accountSettings?.username || accountSettings?.display_name || (isAr ? 'لا يوجد حساب مربوط' : 'No linked account')}</p>
          <p className="text-sm font-semibold">{accountSettings?.is_connected ? (isAr ? 'متصل' : 'Connected') : isAr ? 'غير متصل' : 'Not Connected'}</p>
          <p className="text-sm font-semibold">{isAr ? 'تاريخ الربط' : 'Connected'}: {fmtWhen(accountSettings?.connected_at)}</p>
          <p className="text-sm font-semibold">{isAr ? 'آخر مزامنة' : 'Last sync'}: {fmtWhen(accountSettings?.last_sync_at)}</p>
          <p className="text-sm font-semibold">{isAr ? 'انتهاء الرمز' : 'Token expiry'}: {fmtWhen(accountSettings?.token_expires_at)}</p>
        </div>
      </GlobalModal>

      <GlobalModal isOpen={Boolean(mastodonFor)} onClose={() => setMastodonFor('')} aria-label={isAr ? 'خادم ماستودون' : 'Mastodon server'}>
        <div className="p-4 space-y-3" style={{ color: 'var(--text)' }}>
          <h2 className="text-sm font-black">{isAr ? 'رابط خادم ماستودون' : 'Mastodon server URL'}</h2>
          <input value={mastodonUrl} onChange={(e) => setMastodonUrl(e.target.value)} dir="ltr" className="w-full rounded-xl border px-3 py-2" />
          <button
            type="button"
            className="unity-btn-primary"
            disabled={!mastodonUrl.trim()}
            onClick={() => {
              const url = mastodonUrl.trim();
              setMastodonFor('');
              void connect('MASTODON', url);
            }}
          >
            {isAr ? 'متابعة الربط' : 'Continue connect'}
          </button>
        </div>
      </GlobalModal>
    </div>
  );
};
