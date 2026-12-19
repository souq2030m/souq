import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Eye,
  Heart,
  LayoutGrid,
  Link2,
  MousePointerClick,
  PenSquare,
  Plus,
  Search,
  Send,
  Settings2,
  Share2,
  ShoppingBag,
  Target,
  Users,
  Wallet,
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
  createStoreUtmLinkApi,
  deleteStoreUtmLinkApi,
  fetchProducts,
  fetchStoreUtmLinksApi,
  type StoreUtmLinkRow,
} from '../../api/tenantApi';
import type { Product } from '../../types';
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
  | 'posts'
  | 'analytics'
  | 'tracking'
  | 'settings'
  | 'inbox'
  | 'chat'
  | 'comments'
  | 'ai'
  | 'automation'
  | 'official'
  | 'ads';

const PRIMARY: Array<{ id: PageId; en: string; ar: string; icon: typeof Share2 }> = [
  { id: 'overview', en: 'Overview', ar: 'نظرة عامة', icon: LayoutGrid },
  { id: 'accounts', en: 'Accounts', ar: 'الحسابات', icon: Users },
  { id: 'create', en: 'Create Post', ar: 'إنشاء منشور', icon: PenSquare },
  { id: 'calendar', en: 'Calendar', ar: 'التقويم', icon: CalendarDays },
  { id: 'posts', en: 'Posts', ar: 'المنشورات', icon: Send },
  { id: 'analytics', en: 'Analytics', ar: 'التحليلات', icon: BarChart3 },
  { id: 'tracking', en: 'Order Tracking', ar: 'تتبع الطلبات', icon: Link2 },
];

const MORE: Array<{ id: PageId; en: string; ar: string }> = [
  { id: 'settings', en: 'Settings', ar: 'الإعدادات' },
  { id: 'inbox', en: 'Inbox', ar: 'صندوق الوارد' },
  { id: 'chat', en: 'Live Chat', ar: 'المحادثة المباشرة' },
  { id: 'comments', en: 'Comments', ar: 'التعليقات' },
  { id: 'ai', en: 'AI Assistant', ar: 'المساعد' },
  { id: 'automation', en: 'Automation', ar: 'الأتمتة' },
  { id: 'official', en: 'Official hub', ar: 'المركز الرسمي' },
  { id: 'ads', en: 'Ads', ar: 'الإعلانات' },
];

const SHOWCASE = [
  'INSTAGRAM',
  'TIKTOK',
  'SNAPCHAT',
  'FACEBOOK',
  'TWITTER',
  'YOUTUBE',
  'LINKEDIN',
  'PINTEREST',
  'THREADS',
  'TELEGRAM',
] as const;

const DONUT = ['#14b8a6', '#111827', '#1877F2', '#0f172a', '#facc15', '#ef4444', '#64748b'];

function platformName(type: string, isAr: boolean): string {
  const map: Record<string, [string, string]> = {
    TIKTOK: ['تيك توك', 'TikTok'],
    YOUTUBE: ['يوتيوب', 'YouTube'],
    INSTAGRAM: ['إنستغرام', 'Instagram'],
    FACEBOOK: ['فيسبوك', 'Facebook'],
    TWITTER: ['إكس', 'X (Twitter)'],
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
    TELEGRAM: ['تيليغرام', 'Telegram'],
  };
  const row = map[type] || [type, type];
  return isAr ? row[0] : row[1];
}

function platformHint(type: string, isAr: boolean): string {
  const map: Record<string, [string, string]> = {
    INSTAGRAM: ['انشر المنشورات والريلز والقصص.', 'Publish posts, reels, and stories.'],
    TIKTOK: ['انشر الفيديو والمحتوى.', 'Publish videos and short content.'],
    SNAPCHAT: ['شارك اللقطات والقصص.', 'Share snaps and stories.'],
    FACEBOOK: ['انشر المنشورات والفيديو والتحديثات.', 'Publish posts, videos, and updates.'],
    TWITTER: ['انشر المنشورات والتحديثات.', 'Publish posts and updates.'],
    YOUTUBE: ['انشر الفيديو وأدر القناة.', 'Publish videos and manage your channel.'],
    LINKEDIN: ['شارك تحديثات العمل والمحتوى.', 'Share business updates and content.'],
    PINTEREST: ['انشر الدبابيس وأفكار المنتجات.', 'Publish pins and product ideas.'],
    THREADS: ['شارك المنشورات القصيرة والتحديثات.', 'Share short posts and updates.'],
    TELEGRAM: ['شارك المحتوى والإعلانات.', 'Share content and announcements.'],
  };
  const row = map[type] || ['اربط الحساب من الواجهة المركزية.', 'Connect this account through the central API.'];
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

function postTitle(row: Record<string, unknown>, isAr: boolean): string {
  return String(row.title || row.text || row.id || (isAr ? 'منشور' : 'Post'));
}

function postPlatforms(row: Record<string, unknown>): string[] {
  const raw = row.socialAccountTypes || row.platforms || row.socialAccountType;
  if (Array.isArray(raw)) return raw.map((x) => String(x).toUpperCase());
  if (typeof raw === 'string' && raw) return [raw.toUpperCase()];
  return [];
}

function numFrom(node: unknown, keys: RegExp): number {
  let total = 0;
  const walk = (value: unknown, key: string) => {
    if (value == null) return;
    if (typeof value === 'number' && Number.isFinite(value) && keys.test(key)) {
      total += value;
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => walk(item, key));
      return;
    }
    if (typeof value === 'object') {
      Object.entries(value as Record<string, unknown>).forEach(([next, child]) => walk(child, next));
    }
  };
  walk(node, '');
  return total;
}

function productName(product: Product, isAr: boolean): string {
  if (isAr) return product.nameAr || product.name;
  return product.nameEn || product.name;
}

function storefrontBase(store: { custom_domain?: string; domain?: string; slug?: string }): string {
  const host = String(store.custom_domain || store.domain || '')
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '');
  if (host) return `https://${host}`;
  if (store.slug) return `https://${store.slug}.mieraf-ksa.com`;
  return typeof window !== 'undefined' ? window.location.origin : '';
}

function money(amount: number, isAr: boolean): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return isAr ? `${n.toLocaleString('ar')} ر.س` : `SAR ${n.toLocaleString('en')}`;
}

function pct(part: number, whole: number): string {
  if (!whole) return '0%';
  return `${Math.round((part / whole) * 1000) / 10}%`;
}

export const StoreSocialWorkspace: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();
  const storeId = activeStore.id;

  const [page, setPage] = useState<PageId>('overview');
  const [moreOpen, setMoreOpen] = useState(false);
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
  const [createStep, setCreateStep] = useState(1);
  const [postKind, setPostKind] = useState<'product' | 'custom'>('product');
  const [products, setProducts] = useState<Product[]>([]);
  const [productQuery, setProductQuery] = useState('');
  const [productCat, setProductCat] = useState('all');
  const [productPage, setProductPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [hashDraft, setHashDraft] = useState('');
  const [hashes, setHashes] = useState<string[]>([]);
  const [sameContent, setSameContent] = useState(true);
  const [accountFilter, setAccountFilter] = useState<'all' | 'on' | 'off'>('all');
  const [accountQuery, setAccountQuery] = useState('');

  const [postFilter, setPostFilter] = useState<'all' | 'SCHEDULED' | 'PUBLISHED' | 'DRAFT' | 'FAILED'>('all');
  const [postQuery, setPostQuery] = useState('');
  const [postPlatform, setPostPlatform] = useState('all');
  const [listPage, setListPage] = useState(1);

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
  const [platformStats, setPlatformStats] = useState<Array<{ type: string; views: number; engagements: number; clicks: number }>>([]);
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

  const [utmRows, setUtmRows] = useState<StoreUtmLinkRow[]>([]);
  const [utmOpen, setUtmOpen] = useState(false);
  const [utmPlatform, setUtmPlatform] = useState('instagram');
  const [utmFilter, setUtmFilter] = useState('all');

  const connected = useMemo(() => accounts.filter((a) => a.is_connected), [accounts]);
  const autoAccounts = useMemo(
    () => connected.filter((a) => ['INSTAGRAM', 'FACEBOOK', 'TIKTOK'].includes(String(a.type))),
    [connected],
  );
  const scheduledPosts = useMemo(() => posts.filter((row) => postStatus(row) === 'SCHEDULED'), [posts]);
  const draftPosts = useMemo(() => posts.filter((row) => ['DRAFT', 'PENDING', 'REVIEW'].includes(postStatus(row))), [posts]);
  const publishedPosts = useMemo(
    () => posts.filter((row) => ['PUBLISHED', 'POSTED', 'SUCCESS', 'SENT'].includes(postStatus(row))),
    [posts],
  );
  const failedPosts = useMemo(() => posts.filter((row) => ['FAILED', 'ERROR', 'REJECTED'].includes(postStatus(row))), [posts]);
  const visibleConversations = useMemo(() => {
    const q = inboxQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((row) =>
      `${row.participantDisplayName || ''} ${row.participantUsername || ''} ${row.lastMessagePreview || ''}`.toLowerCase().includes(q),
    );
  }, [conversations, inboxQuery]);
  const activeConversation = conversations.find((row) => String(row.id) === activeConv) || null;

  const accountMap = useMemo(() => {
    const map = new Map<string, BundleAccount>();
    (accounts.length ? accounts : emptyAccounts()).forEach((row) => map.set(String(row.type).toUpperCase(), row));
    return map;
  }, [accounts]);

  const showcaseAccounts = useMemo(() => {
    const extra = BUNDLE_PLATFORMS.filter((type) => !SHOWCASE.includes(type as (typeof SHOWCASE)[number]));
    const types = [...SHOWCASE, ...extra];
    const q = accountQuery.trim().toLowerCase();
    const visibleTypes = q
      ? types
      : SHOWCASE;
    return visibleTypes
      .map((type) => accountMap.get(type) || { type, is_connected: false, comments_supported: false, messaging_supported: false, twitter_paid: type === 'TWITTER' })
      .filter((acc) => {
        if (accountFilter === 'on' && !acc.is_connected) return false;
        if (accountFilter === 'off' && acc.is_connected) return false;
        if (!q) return true;
        return `${acc.type} ${acc.username || ''} ${acc.display_name || ''} ${platformName(String(acc.type), isAr)}`.toLowerCase().includes(q);
      });
  }, [accountFilter, accountMap, accountQuery, isAr]);

  const totals = useMemo(() => {
    const views = platformStats.reduce((sum, row) => sum + row.views, 0);
    const engagements = platformStats.reduce((sum, row) => sum + row.engagements, 0);
    const clicks = platformStats.reduce((sum, row) => sum + row.clicks, 0);
    return { posts: posts.length, views, engagements, clicks };
  }, [platformStats, posts.length]);

  const daySeries = useMemo(() => {
    const days: Array<{ label: string; posts: number }> = [];
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const count = posts.filter((row) => {
        const whenDate = postWhen(row);
        return whenDate && whenDate.getFullYear() === d.getFullYear() && whenDate.getMonth() === d.getMonth() && whenDate.getDate() === d.getDate();
      }).length;
      days.push({ label: d.toLocaleDateString(isAr ? 'ar' : 'en', { month: 'short', day: 'numeric' }), posts: count });
    }
    return days;
  }, [isAr, posts]);

  const filteredPosts = useMemo(() => {
    return posts.filter((row) => {
      const st = postStatus(row);
      if (postFilter === 'SCHEDULED' && st !== 'SCHEDULED') return false;
      if (postFilter === 'PUBLISHED' && !['PUBLISHED', 'POSTED', 'SUCCESS', 'SENT'].includes(st)) return false;
      if (postFilter === 'DRAFT' && !['DRAFT', 'PENDING', 'REVIEW'].includes(st)) return false;
      if (postFilter === 'FAILED' && !['FAILED', 'ERROR', 'REJECTED'].includes(st)) return false;
      if (postPlatform !== 'all' && !postPlatforms(row).includes(postPlatform)) return false;
      const q = postQuery.trim().toLowerCase();
      if (!q) return true;
      return postTitle(row, isAr).toLowerCase().includes(q);
    });
  }, [isAr, postFilter, postPlatform, postQuery, posts]);

  const pagedPosts = filteredPosts.slice((listPage - 1) * 5, listPage * 5);
  const postPages = Math.max(1, Math.ceil(filteredPosts.length / 5));

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => (isAr ? p.categoryAr || p.category : p.categoryEn || p.category)).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [isAr, products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const cat = isAr ? p.categoryAr || p.category : p.categoryEn || p.category;
      if (productCat !== 'all' && cat !== productCat) return false;
      const q = productQuery.trim().toLowerCase();
      if (!q) return true;
      return `${productName(p, isAr)} ${p.sku}`.toLowerCase().includes(q);
    });
  }, [isAr, productCat, productQuery, products]);
  const productPages = Math.max(1, Math.ceil(filteredProducts.length / 5));
  const pagedProducts = filteredProducts.slice((productPage - 1) * 5, productPage * 5);

  const utmVisible = useMemo(() => {
    if (utmFilter === 'all') return utmRows;
    return utmRows.filter((row) => String(row.platform_key || row.source).toLowerCase() === utmFilter);
  }, [utmFilter, utmRows]);
  const utmOrders = utmRows.reduce((sum, row) => sum + (row.conversions || 0), 0);
  const utmSales = utmRows.reduce((sum, row) => sum + (row.revenue || 0), 0);
  const utmClicks = utmRows.reduce((sum, row) => sum + (row.clicks || 0), 0);
  const utmByPlatform = useMemo(() => {
    const map = new Map<string, { orders: number; sales: number; clicks: number }>();
    utmRows.forEach((row) => {
      const key = String(row.platform_key || row.source || 'other').toLowerCase();
      const prev = map.get(key) || { orders: 0, sales: 0, clicks: 0 };
      map.set(key, {
        orders: prev.orders + (row.conversions || 0),
        sales: prev.sales + (row.revenue || 0),
        clicks: prev.clicks + (row.clicks || 0),
      });
    });
    return Array.from(map.entries()).sort((a, b) => b[1].orders - a[1].orders);
  }, [utmRows]);

  const loadAnalytics = useCallback(
    async (types: string[]) => {
      if (!status?.analytics_paid_plan || types.length === 0) {
        setPlatformStats(types.map((type) => ({ type, views: 0, engagements: 0, clicks: 0 })));
        return;
      }
      const rows = await Promise.all(
        types.map(async (type) => {
          try {
            const res = await fetchBundleAnalytics(storeId, type);
            return {
              type,
              views: numFrom(res.data, /view|impression|reach/i),
              engagements: numFrom(res.data, /like|comment|share|engage/i),
              clicks: numFrom(res.data, /click/i),
            };
          } catch {
            return { type, views: 0, engagements: 0, clicks: 0 };
          }
        }),
      );
      setPlatformStats(rows);
    },
    [status?.analytics_paid_plan, storeId],
  );

  const loadStatus = useCallback(async () => {
    try {
      const next = await fetchBundleStatus(storeId);
      setStatus(next);
      setError('');
      if (next.has_key && next.slot_available) {
        try {
          const acc = await fetchBundleAccounts(storeId);
          const list = Array.isArray(acc.data) ? acc.data : [];
          setAccounts(list);
          await loadAnalytics(list.filter((a) => a.is_connected).map((a) => String(a.type)));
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
        setPlatformStats([]);
      }
    } catch (e) {
      setError(humanError(e, isAr, isAr ? 'تعذر تحميل حالة التواصل' : 'Could not load social status'));
    }
  }, [storeId, isAr, loadAnalytics]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const showFail = (e: unknown, fallback: string) => {
    setAlert({ title: isAr ? 'تعذر التنفيذ' : 'Could not complete', message: humanError(e, isAr, fallback) });
  };

  const loadProducts = async () => {
    try {
      const rows = await fetchProducts(storeId);
      setProducts(Array.isArray(rows) ? rows : []);
    } catch (e) {
      setProducts([]);
      showFail(e, isAr ? 'تعذر تحميل المنتجات' : 'Could not load products');
    }
  };

  const loadUtm = async () => {
    try {
      const res = await fetchStoreUtmLinksApi(storeId);
      setUtmRows(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setUtmRows([]);
      showFail(e, isAr ? 'تعذر تحميل روابط التتبع' : 'Could not load tracking links');
    }
  };

  const openPage = async (next: PageId) => {
    setPage(next);
    setMoreOpen(false);
    setPageError('');
    if (next === 'create') {
      setCreateStep(postKind === 'product' && !selectedProduct ? 0 : 1);
      void loadProducts();
      return;
    }
    if (next === 'tracking') {
      setBusy(true);
      await loadUtm();
      setBusy(false);
      return;
    }
    if (['official', 'overview', 'accounts', 'settings', 'ai'].includes(next)) return;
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
      if (['calendar', 'posts', 'analytics'].includes(next)) {
        const res = await fetchBundlePosts(storeId);
        setPosts(itemsOf(res));
      }
      if (next === 'analytics') {
        await loadAnalytics(connected.map((a) => String(a.type)));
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
      if (status?.has_key) setPageError(humanError(e, isAr, isAr ? 'تعذر تحميل الصفحة' : 'Could not load this page'));
      if (['calendar', 'posts'].includes(next)) setPosts([]);
      if (next === 'comments') setComments([]);
      if (next === 'inbox' || next === 'chat') setConversations([]);
      if (next === 'automation') setAutomations([]);
    } finally {
      setBusy(false);
    }
  };

  const connect = async (type: string, serverUrl?: string) => {
    if (type === 'TELEGRAM') {
      setAlert({
        title: isAr ? 'تيليغرام غير متاح' : 'Telegram is not available',
        message: isAr
          ? 'الواجهة المركزية لا تدعم ربط تيليغرام بعد. لن يظهر الحساب متصلاً.'
          : 'The central API does not support Telegram connect yet. The account will stay Not Connected.',
      });
      return;
    }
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

  const composedText = () => {
    const tags = hashes.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
    const link =
      selectedProduct && postKind === 'product'
        ? `\n${storefrontBase(activeStore)}/product/${encodeURIComponent(selectedProduct.id)}`
        : '';
    return `${text.trim()}${tags ? `\n${tags}` : ''}${link}`.trim();
  };

  const submitPost = (mode: 'DRAFT' | 'SCHEDULED', whenIso?: string) => {
    const body = composedText();
    setBusy(true);
    void createBundlePost(storeId, {
      text: body,
      mediaUrl: mediaUrl || selectedProduct?.image || '',
      socialAccountTypes: picked,
      status: mode,
      postDate: whenIso || new Date().toISOString(),
    })
      .then(() => {
        toast(isAr ? 'أُرسل المنشور للواجهة الحقيقية' : 'Post sent to the live API', 'success');
        setText('');
        setHashes([]);
        setCreateStep(1);
        return openPage('posts');
      })
      .catch((err) => showFail(err, isAr ? 'تعذر النشر' : 'Post failed'))
      .finally(() => setBusy(false));
  };

  const pickProduct = (product: Product) => {
    setSelectedProduct(product);
    setPostKind('product');
    setMediaUrl(product.image || '');
    const price = product.discountedPrice ?? product.price;
    const desc = isAr ? product.descriptionAr || product.description : product.descriptionEn || product.description;
    setText(`${productName(product, isAr)}${desc ? `\n${desc}` : ''}\n${isAr ? 'السعر' : 'Price'}: ${money(Number(price || 0), isAr)}`);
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
  const mediaLooksVideo = /\.(mp4|webm|mov)(\?|$)/i.test((mediaUrl || selectedProduct?.videoUrl || '').trim());
  const previewMedia = mediaUrl || selectedProduct?.image || '';
  const maxDay = Math.max(1, ...daySeries.map((d) => d.posts));
  const chartPoints = daySeries
    .map((d, i) => {
      const x = (i / Math.max(1, daySeries.length - 1)) * 320;
      const y = 150 - (d.posts / maxDay) * 120;
      return `${x},${y}`;
    })
    .join(' ');
  const chartArea = `0,160 ${chartPoints} 320,160`;
  const yTop = maxDay;
  const yMid = maxDay <= 1 ? 0.5 : Math.round(maxDay / 2);
  const donutTotal = Math.max(0, totals.views);
  let donutOffset = 0;
  const topPlatform = [...platformStats].sort((a, b) => b.views - a.views)[0];
  const connectedCount = connected.length;
  const showcaseCount = SHOWCASE.length;
  const titleBlock = (() => {
    if (page === 'accounts') {
      return {
        title: isAr ? 'ربط حسابات التواصل' : 'Connect Social Accounts',
        sub: isAr ? 'اربط حسابات متجرك لإدارة المحتوى والنشر والتحليل من مكان واحد.' : 'Link your store social accounts to manage, publish, and analyze your content from one place.',
      };
    }
    if (page === 'create') {
      return {
        title: createStep === 0 ? (isAr ? 'اختر منتجاً للمنشور' : 'Select Product for Post') : isAr ? 'إنشاء منشور' : 'Create Post',
        sub:
          createStep === 0
            ? isAr
              ? 'اختر منتجاً من متجرك وحوّله إلى منشور.'
              : 'Choose a product from your store and turn it into a social media post.'
            : isAr
              ? 'أنشئ المحتوى وخصصه وانشره عبر المنصات.'
              : 'Create, customize, and publish your content across multiple social media platforms.',
      };
    }
    if (page === 'posts') {
      return {
        title: isAr ? 'منشورات التواصل' : 'Social Media Posts',
        sub: isAr ? 'أدر المنشورات وحالتها وأداءها عبر المنصات.' : 'Manage your posts, view their status, and track performance across all platforms.',
      };
    }
    if (page === 'tracking') {
      return {
        title: isAr ? 'روابط تتبع الطلبات' : 'Order Tracking Links',
        sub: isAr ? 'رابط فريد لكل منصة لتتبع مصدر الطلبات والمبيعات.' : 'Unique links for each platform to track the source of orders and sales accurately.',
      };
    }
    if (page === 'analytics') {
      return { title: isAr ? 'التحليلات' : 'Analytics', sub: isAr ? 'أرقام حقيقية من الواجهة المركزية فقط.' : 'Real numbers from the central API only.' };
    }
    if (page === 'calendar') {
      return { title: isAr ? 'تقويم المحتوى' : 'Content Calendar', sub: isAr ? 'المنشورات الحقيقية حسب التاريخ.' : 'Real posts by date.' };
    }
    return {
      title: isAr ? 'التواصل الاجتماعي' : 'Social Media',
      sub: isAr ? 'أدر حساباتك، أنشئ المحتوى، جدول المنشورات، وتابع الأداء.' : 'Manage your social accounts, create content, schedule posts, and track performance.',
    };
  })();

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
          {activeConv ? String(activeConversation?.participantDisplayName || activeConv) : isAr ? 'اختر محادثة' : 'Choose a conversation'}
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

  const previewCard = (
    <aside className="u-social-card u-social-preview">
      <header>
        <strong>{isAr ? 'معاينة المنشور' : 'Preview'}</strong>
      </header>
      <div className="u-social-tools">
        {(picked.length ? picked : SHOWCASE.slice(0, 5)).map((type) => (
          <SocialPlatformMark key={type} type={type} className="w-6 h-6" />
        ))}
      </div>
      <div className="u-social-preview__phone">
        <div className="u-social-acc-row">
          <strong>{connected[0]?.username || activeStore.slug || activeStore.name}</strong>
        </div>
        {previewMedia ? mediaLooksVideo ? <video src={previewMedia} controls /> : <img src={previewMedia} alt="" /> : <div className="u-social-preview__empty">{isAr ? 'لا توجد وسائط بعد.' : 'No media yet.'}</div>}
        <p>{composedText() || (isAr ? 'سيظهر نص المنشور هنا.' : 'Post text will appear here.')}</p>
      </div>
    </aside>
  );

  return (
    <div className="u-social-workspace" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="u-social-workspace__shell">
        <div className="u-social-top">
          <div>
            <h1>{titleBlock.title}</h1>
            <p>{titleBlock.sub}</p>
          </div>
          {page !== 'create' ? (
            <button type="button" className="unity-btn-primary u-social-cta" onClick={() => void openPage('create')}>
              <Plus className="w-4 h-4" />
              {isAr ? 'إنشاء منشور' : 'Create Post'}
            </button>
          ) : null}
        </div>

        <div className="u-social-tabs" role="tablist">
          {PRIMARY.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" className={page === item.id ? 'is-active' : ''} onClick={() => void openPage(item.id)}>
                <Icon className="w-3.5 h-3.5" />
                <span>{isAr ? item.ar : item.en}</span>
              </button>
            );
          })}
          <div className="u-social-more">
            <button type="button" className={MORE.some((item) => item.id === page) ? 'is-active' : ''} onClick={() => setMoreOpen((v) => !v)}>
              <Settings2 className="w-3.5 h-3.5" />
              {isAr ? 'المزيد' : 'More'}
            </button>
            {moreOpen ? (
              <div className="u-social-more__menu">
                {MORE.map((item) => (
                  <button key={item.id} type="button" onClick={() => void openPage(item.id)}>
                    {isAr ? item.ar : item.en}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {page === 'official' ? <StoreSocialPublisher onNavigateTab={onNavigateTab} /> : null}

        {page !== 'official' ? (
          <div className="u-social-workspace__body">
            {error ? <p className="u-social-banner">{error}</p> : null}
            {pageError && pageError !== error ? <p className="u-social-banner">{pageError}</p> : null}
            {status && !status.has_key && !error ? (
              <p className="u-social-banner">
                {isAr ? 'المفتاح المركزي غير محفوظ بعد. احفظوه من إعدادات التكامل في لوحة الإدارة.' : 'The central API key is not saved yet. Save it from Master Integrations.'}
              </p>
            ) : null}

            {page === 'overview' ? (
              <>
                <div className="u-social-kpis">
                  {[
                    [isAr ? 'إجمالي المنشورات' : 'Total Posts', String(totals.posts), Send],
                    [isAr ? 'إجمالي المشاهدات' : 'Total Views', String(totals.views), Eye],
                    [isAr ? 'إجمالي التفاعل' : 'Total Engagements', String(totals.engagements), Heart],
                    [isAr ? 'نقرات المتجر' : 'Store Clicks', String(totals.clicks), MousePointerClick],
                  ].map(([label, value, Icon]) => (
                    <article key={String(label)} className="u-social-kpi">
                      <span className="u-social-kpi__icon">{React.createElement(Icon as typeof Send, { className: 'w-4 h-4' })}</span>
                      <div>
                        <span>{label as string}</span>
                        <strong>{value as string}</strong>
                        <span className="u-social-muted">{isAr ? 'من البيانات الحقيقية' : 'From live data'}</span>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="u-social-split">
                  <section className="u-social-card">
                    <header>
                      <strong>{isAr ? 'الأداء عبر الوقت' : 'Performance Over Time'}</strong>
                      <span className="u-social-muted">{isAr ? 'عدد المنشورات الحقيقي · ١٤ يوماً' : 'Real post count · 14 days'}</span>
                    </header>
                    <div className="u-social-chart-wrap">
                      <div className="u-social-chart-y" aria-hidden>
                        <span>{yTop}</span>
                        <span>{yMid}</span>
                        <span>0</span>
                      </div>
                      <div>
                        <svg className="u-social-chart" viewBox="0 0 320 160" preserveAspectRatio="none" role="img" aria-label={isAr ? 'مخطط المنشورات' : 'Posts chart'}>
                          {[20, 60, 100, 140].map((y) => (
                            <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="var(--border)" strokeWidth="1" />
                          ))}
                          <polygon fill="color-mix(in srgb, var(--accent) 16%, transparent)" points={chartArea} />
                          <polyline fill="none" stroke="var(--accent)" strokeWidth="3" points={chartPoints} />
                        </svg>
                        <div className="u-social-chart-x">
                          <span>{daySeries[0]?.label}</span>
                          <span>{daySeries[6]?.label}</span>
                          <span>{daySeries[13]?.label}</span>
                        </div>
                      </div>
                    </div>
                  </section>
                  <section className="u-social-card">
                    <header>
                      <strong>{isAr ? 'الحسابات المتصلة' : 'Connected Accounts'}</strong>
                      <button type="button" onClick={() => void openPage('accounts')}>
                        {isAr ? 'إدارة' : 'Manage'}
                      </button>
                    </header>
                    {SHOWCASE.slice(0, 5).map((type) => {
                      const acc = accountMap.get(type);
                      return (
                        <div key={type} className="u-social-acc-row">
                          <SocialPlatformMark type={type} />
                          <div>
                            <strong>{platformName(type, isAr)}</strong>
                            <span className="u-social-muted">{acc?.username || acc?.display_name || (isAr ? 'غير مربوط' : 'Not linked')}</span>
                          </div>
                          <span className={`u-social-badge ${acc?.is_connected ? 'is-on' : 'is-off'}`}>
                            {acc?.is_connected ? (isAr ? 'متصل' : 'Connected') : isAr ? 'غير متصل' : 'Not Connected'}
                          </span>
                        </div>
                      );
                    })}
                  </section>
                </div>
                <div className="u-social-split">
                  <section className="u-social-card">
                    <header>
                      <strong>{isAr ? 'أحدث المنشورات' : 'Recent Posts'}</strong>
                      <button type="button" onClick={() => void openPage('posts')}>
                        {isAr ? 'عرض الكل' : 'View All'}
                      </button>
                    </header>
                    {posts.length === 0 ? <p className="u-social-muted">{isAr ? 'لا توجد منشورات.' : 'No records found.'}</p> : null}
                    {posts.slice(0, 4).map((row) => (
                      <div key={String(row.id || postTitle(row, isAr))} className="u-social-recent">
                        {postPlatforms(row)[0] ? <SocialPlatformMark type={postPlatforms(row)[0]} /> : null}
                        <div>
                          <strong>{postTitle(row, isAr)}</strong>
                          <span className="u-social-muted">{fmtWhen(String(row.postDate || row.createdAt || ''))}</span>
                        </div>
                        <span className={`u-social-badge ${['PUBLISHED', 'POSTED', 'SUCCESS'].includes(postStatus(row)) ? 'is-on' : 'is-off'}`}>{postStatus(row) || '—'}</span>
                      </div>
                    ))}
                  </section>
                  <section className="u-social-card">
                    <header>
                      <strong>{isAr ? 'أفضل المنصات' : 'Top Platforms'}</strong>
                    </header>
                    <div className="u-social-donut-wrap">
                      <svg className="u-social-donut" viewBox="0 0 42 42" aria-hidden>
                        <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--border)" strokeWidth="6" />
                        {platformStats.map((row, i) => {
                          const share = donutTotal ? (row.views / donutTotal) * 100 : 0;
                          const dash = `${share} ${100 - share}`;
                          const el = (
                            <circle
                              key={row.type}
                              cx="21"
                              cy="21"
                              r="15.9"
                              fill="none"
                              stroke={DONUT[i % DONUT.length]}
                              strokeWidth="6"
                              strokeDasharray={dash}
                              strokeDashoffset={-donutOffset}
                            />
                          );
                          donutOffset += share;
                          return el;
                        })}
                        <text x="21" y="20" textAnchor="middle" fontSize="5" fontWeight="800" fill="currentColor">
                          {totals.views}
                        </text>
                        <text x="21" y="26" textAnchor="middle" fontSize="3.2" fill="currentColor">
                          {isAr ? 'مشاهدات' : 'Views'}
                        </text>
                      </svg>
                      <div>
                        {platformStats.length === 0 ? <p className="u-social-muted">{isAr ? 'لا توجد أرقام منصات بعد.' : 'No platform numbers yet.'}</p> : null}
                        {platformStats.map((row) => (
                          <div key={row.type} className="u-social-acc-row">
                            <SocialPlatformMark type={row.type} className="w-5 h-5" />
                            <div>
                              <strong>{platformName(row.type, isAr)}</strong>
                            </div>
                            <span className="u-social-muted">
                              {pct(row.views, donutTotal)} · {row.views}
                            </span>
                          </div>
                        ))}
                        {topPlatform ? <p className="u-social-muted">{isAr ? `الأعلى: ${platformName(topPlatform.type, true)}` : `Top: ${platformName(topPlatform.type, false)}`}</p> : null}
                      </div>
                    </div>
                  </section>
                </div>
              </>
            ) : null}

            {page === 'accounts' ? (
              <>
                <div className="u-social-hero">
                  <div className="u-social-hero__copy">
                    <h2>{isAr ? 'اربط حساباتك وأدرها' : 'Connect & Manage Your Social Accounts'}</h2>
                    <p className="u-social-muted">
                      {isAr ? 'اربط الحسابات، أنشئ المنشورات، جدول المحتوى، وتابع الأداء عبر المنصات.' : 'Link your accounts, create and schedule posts, track performance, and grow your store across all platforms.'}
                    </p>
                    <div className="u-social-hero__icons">
                      {SHOWCASE.map((type) => (
                        <SocialPlatformMark key={type} type={type} />
                      ))}
                    </div>
                  </div>
                  <section className="u-social-card">
                    <header>
                      <strong>{isAr ? 'حالة الربط' : 'Connection Status'}</strong>
                    </header>
                    <div className="u-social-status">
                      <svg viewBox="0 0 42 42" aria-hidden>
                        <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--border)" strokeWidth="6" />
                        <circle
                          cx="21"
                          cy="21"
                          r="15.9"
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="6"
                          strokeDasharray={`${showcaseCount ? (connectedCount / showcaseCount) * 100 : 0} ${100 - (showcaseCount ? (connectedCount / showcaseCount) * 100 : 0)}`}
                          strokeDashoffset="25"
                        />
                        <text x="21" y="20" textAnchor="middle" fontSize="6" fontWeight="800" fill="currentColor">
                          {connectedCount}/{showcaseCount}
                        </text>
                        <text x="21" y="26" textAnchor="middle" fontSize="3.2" fill="currentColor">
                          {isAr ? 'متصل' : 'Connected'}
                        </text>
                      </svg>
                      <div>
                        <strong dir="ltr">
                          {connectedCount} / {showcaseCount}
                        </strong>
                        <p className="u-social-muted">{isAr ? 'متصل' : 'Connected'}</p>
                        <div className="u-social-legend">
                          <span>
                            <i style={{ background: 'var(--accent)' }} />
                            {isAr ? `متصل (${connectedCount})` : `Connected (${connectedCount})`}
                          </span>
                          <span>
                            <i style={{ background: 'var(--border)' }} />
                            {isAr ? `غير متصل (${Math.max(0, showcaseCount - connectedCount)})` : `Not Connected (${Math.max(0, showcaseCount - connectedCount)})`}
                          </span>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
                <div className="u-social-toolbar">
                  <button type="button" className={accountFilter === 'all' ? 'unity-btn-primary' : 'u-social-ghost'} onClick={() => setAccountFilter('all')}>
                    {isAr ? `كل المنصات (${SHOWCASE.length})` : `All Platforms (${SHOWCASE.length})`}
                  </button>
                  <button type="button" className={accountFilter === 'on' ? 'unity-btn-primary' : 'u-social-ghost'} onClick={() => setAccountFilter('on')}>
                    {isAr ? `متصل (${connectedCount})` : `Connected (${connectedCount})`}
                  </button>
                  <button type="button" className={accountFilter === 'off' ? 'unity-btn-primary' : 'u-social-ghost'} onClick={() => setAccountFilter('off')}>
                    {isAr ? `غير متصل (${Math.max(0, showcaseCount - connectedCount)})` : `Not Connected (${Math.max(0, showcaseCount - connectedCount)})`}
                  </button>
                  <label className="u-social-search">
                    <Search className="w-4 h-4" />
                    <input value={accountQuery} onChange={(e) => setAccountQuery(e.target.value)} placeholder={isAr ? 'بحث المنصات أو الحسابات' : 'Search platforms or accounts...'} />
                  </label>
                  <button type="button" className="unity-btn-primary" onClick={() => document.getElementById('u-social-acc-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                    {isAr ? 'ربط حساب' : 'Connect Account'}
                  </button>
                </div>
                <div className="u-social-acc-grid" id="u-social-acc-grid">
                  {showcaseAccounts.map((acc) => {
                    const type = String(acc.type);
                    const locked = type === 'TWITTER' && !status?.twitter_unlocked;
                    return (
                      <article key={type} className="u-social-acc-card">
                        <header>
                          {acc.avatar_url ? <img src={acc.avatar_url} alt="" /> : <SocialPlatformMark type={type} />}
                          <div>
                            <strong>{platformName(type, isAr)}</strong>
                            <p>{platformHint(type, isAr)}</p>
                          </div>
                        </header>
                        <span className={`u-social-badge ${acc.is_connected ? 'is-on' : 'is-off'}`}>
                          {acc.is_connected ? (isAr ? 'متصل (1)' : 'Connected (1)') : isAr ? 'غير متصل' : 'Not Connected'}
                        </span>
                        {acc.is_connected ? (
                          <div className="u-social-acc-user">
                            <span>{acc.username || acc.display_name || (isAr ? 'حساب مربوط' : 'Linked account')}</span>
                            <button type="button" className="u-social-linkish" onClick={() => setAccountSettings(acc)}>
                              {isAr ? 'إدارة' : 'Manage'}
                            </button>
                          </div>
                        ) : null}
                        {locked ? (
                          <button type="button" className="unity-btn-primary" onClick={() => void connect(type)}>
                            {isAr ? 'يتطلب رسوم الفتح' : 'Unlock fee required'}
                          </button>
                        ) : acc.is_connected ? (
                          <button
                            type="button"
                            className="u-social-ghost"
                            disabled={busy}
                            onClick={() =>
                              void disconnectBundleAccount(storeId, type)
                                .then(() => loadStatus())
                                .catch((e) => showFail(e, isAr ? 'تعذر الفصل' : 'Disconnect failed'))
                            }
                          >
                            {isAr ? 'فصل الحساب' : 'Disconnect'}
                          </button>
                        ) : (
                          <button type="button" className="unity-btn-primary" disabled={busy} onClick={() => void connect(type)}>
                            <Link2 className="w-3.5 h-3.5" />
                            {isAr ? 'ربط الحساب' : 'Connect Account'}
                          </button>
                        )}
                        {acc.is_connected ? (
                          <button type="button" className="u-social-ghost" disabled={busy} onClick={() => void connect(type)}>
                            {isAr ? 'إعادة الربط' : 'Add Another Account'}
                          </button>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
                <div className="u-social-feat">
                  <div className="u-social-feat__title">
                    <strong>{isAr ? 'إدارة الحسابات' : 'Account Management Features'}</strong>
                    <p className="u-social-muted">{isAr ? 'الربط الحقيقي فقط بعد نجاح الواجهة.' : 'Connected only after a real API success.'}</p>
                  </div>
                  {[
                    [isAr ? 'حسابات متعددة' : 'Multiple Accounts', isAr ? 'اربط أكثر من حساب لكل منصة إن دعم المزود.' : 'Link more than one account per platform when the provider allows it.'],
                    [isAr ? 'إعادة الربط' : 'Reconnection', isAr ? 'أعد الربط عندما ينتهي الرمز.' : 'Re-link accounts when access expires.'],
                    [isAr ? 'فصل الحساب' : 'Disconnect', isAr ? 'افصل أي حساب مربوط في أي وقت.' : 'Remove a linked account anytime.'],
                    [isAr ? 'الصلاحيات' : 'Permissions', isAr ? 'صلاحيات الفريق تبقى من وحدة الموظفين.' : 'Who can create, edit, and publish stays in Employees.'],
                  ].map(([title, copy]) => (
                    <article key={title}>
                      <strong>{title}</strong>
                      <p className="u-social-muted">{copy}</p>
                    </article>
                  ))}
                </div>
              </>
            ) : null}

            {page === 'create' && createStep === 0 ? (
              <>
                <div className="u-social-steps">
                  {[
                    [1, isAr ? 'اختيار المنتج' : 'Select Product'],
                    [2, isAr ? 'تعديل المحتوى' : 'Edit Content'],
                    [3, isAr ? 'المنصات' : 'Platforms'],
                    [4, isAr ? 'الجدولة والنشر' : 'Schedule & Publish'],
                  ].map(([n, label]) => (
                    <span key={String(n)} className={n === 1 ? 'is-on' : ''}>
                      <b>{n}</b>
                      {label}
                    </span>
                  ))}
                </div>
                <div className="u-social-pick">
                  <section className="u-social-card">
                    <div className="u-social-pick-filters">
                      <input className="u-social-field" value={productQuery} onChange={(e) => { setProductQuery(e.target.value); setProductPage(1); }} placeholder={isAr ? 'بحث المنتجات' : 'Search products...'} />
                      <select className="u-social-field" value={productCat} onChange={(e) => { setProductCat(e.target.value); setProductPage(1); }}>
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat === 'all' ? (isAr ? 'كل التصنيفات' : 'All Categories') : cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    {pagedProducts.length === 0 ? <p className="u-social-muted">{isAr ? 'لا توجد منتجات.' : 'No records found.'}</p> : null}
                    {pagedProducts.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        className={`u-social-prod-card ${selectedProduct?.id === product.id ? 'is-on' : ''}`}
                        onClick={() => pickProduct(product)}
                      >
                        {product.image ? <img src={product.image} alt="" /> : <span className="u-social-kpi__icon" />}
                        <div>
                          <strong>{productName(product, isAr)}</strong>
                          <span className="u-social-muted">{money(Number(product.discountedPrice ?? product.price ?? 0), isAr)}</span>
                        </div>
                        <span className={`u-social-badge ${product.stock > 5 ? 'is-on' : product.stock > 0 ? 'is-warn' : 'is-bad'}`}>
                          {product.stock > 5 ? (isAr ? 'متوفر' : 'In Stock') : product.stock > 0 ? (isAr ? `كمية منخفضة (${product.stock})` : `Low Stock (${product.stock})`) : isAr ? 'غير متوفر' : 'Out of stock'}
                        </span>
                        <span className="u-social-radio" aria-hidden />
                      </button>
                    ))}
                    <div className="u-social-pager">
                      <span className="u-social-muted">{isAr ? `صفحة ${productPage} من ${productPages}` : `Page ${productPage} of ${productPages}`}</span>
                      <div className="u-social-tools">
                        <button type="button" disabled={productPage <= 1} onClick={() => setProductPage((p) => p - 1)}>
                          ‹
                        </button>
                        {Array.from({ length: productPages }).slice(0, 6).map((_, i) => (
                          <button key={i} type="button" className={productPage === i + 1 ? 'unity-btn-primary' : ''} onClick={() => setProductPage(i + 1)}>
                            {i + 1}
                          </button>
                        ))}
                        <button type="button" disabled={productPage >= productPages} onClick={() => setProductPage((p) => p + 1)}>
                          ›
                        </button>
                      </div>
                    </div>
                  </section>
                  <section className="u-social-card u-social-workspace__composer">
                    <strong>{isAr ? 'منشور من المنتج' : 'Post from Product'}</strong>
                    {selectedProduct ? (
                      <div className="u-social-prod">
                        {selectedProduct.image ? <img src={selectedProduct.image} alt="" /> : null}
                        <div>
                          <strong>{productName(selectedProduct, isAr)}</strong>
                          <span className="u-social-muted">{money(Number(selectedProduct.discountedPrice ?? selectedProduct.price ?? 0), isAr)}</span>
                        </div>
                        <span className={`u-social-badge ${selectedProduct.stock > 5 ? 'is-on' : selectedProduct.stock > 0 ? 'is-warn' : 'is-bad'}`}>
                          {selectedProduct.stock > 5 ? (isAr ? 'متوفر' : 'In Stock') : selectedProduct.stock > 0 ? (isAr ? 'كمية منخفضة' : 'Low Stock') : isAr ? 'غير متوفر' : 'Out of stock'}
                        </span>
                      </div>
                    ) : (
                      <p className="u-social-muted">{isAr ? 'اختر منتجاً من القائمة.' : 'Choose a product from the list.'}</p>
                    )}
                    <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2200} />
                    <span className="u-social-muted">{text.length} / 2,200</span>
                    <div className="u-social-media-box">
                      {previewMedia ? (mediaLooksVideo ? <video src={previewMedia} controls /> : <img src={previewMedia} alt="" style={{ width: '100%', height: 92, objectFit: 'cover', borderRadius: '0.7rem' }} />) : isAr ? 'أضف رابط صورة أو فيديو' : 'Add a photo or video URL'}
                    </div>
                    <input className="u-social-field" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder={isAr ? 'رابط صورة أو فيديو' : 'Media URL'} dir="ltr" />
                  </section>
                  {previewCard}
                  <div className="u-social-foot" style={{ gridColumn: '1 / -1' }}>
                    <button type="button" className="u-social-ghost" onClick={() => setPage('overview')}>
                      {isAr ? 'رجوع' : 'Back'}
                    </button>
                    <button type="button" className="unity-btn-primary" disabled={!selectedProduct} onClick={() => setCreateStep(1)}>
                      {isAr ? 'التالي: اختيار المنصات' : 'Next: Choose Platforms'}
                    </button>
                  </div>
                </div>
              </>
            ) : null}

            {page === 'create' && createStep > 0 ? (
              <>
                <div className="u-social-steps">
                  {[
                    [1, isAr ? 'المحتوى' : 'Content'],
                    [2, isAr ? 'المنصات' : 'Platforms'],
                    [3, isAr ? 'الجدولة' : 'Schedule'],
                    [4, isAr ? 'المراجعة' : 'Review'],
                  ].map(([n, label]) => (
                    <span key={String(n)} className={createStep === n ? 'is-on' : ''}>
                      <b>{n}</b>
                      {label}
                    </span>
                  ))}
                </div>
                <div className="u-social-create">
                  <section className="u-social-card u-social-workspace__composer">
                    {createStep === 1 ? (
                      <>
                        <div className="u-social-type">
                          <button type="button" className={postKind === 'product' ? 'is-on' : ''} onClick={() => { setPostKind('product'); setCreateStep(0); void loadProducts(); }}>
                            <strong>{isAr ? 'منشور منتج' : 'Product Post'}</strong>
                            <p className="u-social-muted">{isAr ? 'أنشئ منشوراً من منتج المتجر.' : 'Create a post from a store product.'}</p>
                          </button>
                          <button type="button" className={postKind === 'custom' ? 'is-on' : ''} onClick={() => { setPostKind('custom'); setSelectedProduct(null); }}>
                            <strong>{isAr ? 'منشور مخصص' : 'Custom Post'}</strong>
                            <p className="u-social-muted">{isAr ? 'أنشئ منشوراً جديداً بدون منتج.' : 'Create a new post without a product.'}</p>
                          </button>
                        </div>
                        {selectedProduct ? (
                          <div className="u-social-prod">
                            {selectedProduct.image ? <img src={selectedProduct.image} alt="" /> : null}
                            <div>
                              <strong>{productName(selectedProduct, isAr)}</strong>
                              <span className="u-social-muted">{money(Number(selectedProduct.discountedPrice ?? selectedProduct.price ?? 0), isAr)}</span>
                            </div>
                          </div>
                        ) : null}
                        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2200} placeholder={isAr ? 'نص المنشور' : 'Post text'} />
                        <span className="u-social-muted">{text.length} / 2,200</span>
                        <div className="u-social-tools">
                          <button
                            type="button"
                            className="u-social-ghost"
                            onClick={() => {
                              const tag = hashDraft.trim().replace(/^#/, '');
                              if (!tag) return;
                              setHashes((prev) => (prev.includes(tag) ? prev : [...prev, tag]));
                              setHashDraft('');
                            }}
                          >
                            {isAr ? 'وسم' : 'Hashtags'}
                          </button>
                          <input className="u-social-field" style={{ width: 140 }} value={hashDraft} onChange={(e) => setHashDraft(e.target.value)} placeholder={isAr ? 'أضف وسماً' : 'Add hashtag'} />
                          <button type="button" className="u-social-ghost" onClick={() => void openPage('ai')}>
                            {isAr ? 'كتابة ذكية' : 'AI Write'}
                          </button>
                        </div>
                        <div className="u-social-chips">
                          {hashes.map((tag) => (
                            <span key={tag}>#{tag}</span>
                          ))}
                        </div>
                        <input className="u-social-field" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder={isAr ? 'رابط صورة أو فيديو · حتى ١٠ ملفات' : 'Media URL · JPG, PNG, MP4, MOV'} dir="ltr" />
                        <button type="button" className="u-social-ghost" disabled={busy || !composedText() || picked.length === 0} onClick={() => submitPost('DRAFT')}>
                          {isAr ? 'حفظ مسودة' : 'Save as Draft'}
                        </button>
                      </>
                    ) : null}
                    {createStep === 2 ? (
                      <>
                        <strong>{isAr ? 'اختر المنصات' : 'Choose platforms'}</strong>
                        {connected.length === 0 ? <p className="u-social-muted">{isAr ? 'لا توجد قناة متصلة.' : 'No connected channel.'}</p> : null}
                        {connected.map((acc) => (
                          <label key={acc.type} className="u-social-acc-row">
                            <input
                              type="checkbox"
                              checked={picked.includes(String(acc.type))}
                              onChange={(e) => setPicked((prev) => (e.target.checked ? [...prev, String(acc.type)] : prev.filter((x) => x !== acc.type)))}
                            />
                            <SocialPlatformMark type={String(acc.type)} />
                            <div>
                              <strong>{platformName(String(acc.type), isAr)}</strong>
                              <span className="u-social-muted">{acc.username || acc.display_name || ''}</span>
                            </div>
                          </label>
                        ))}
                      </>
                    ) : null}
                    {createStep === 3 ? (
                      <>
                        <strong>{isAr ? 'الجدولة' : 'Schedule'}</strong>
                        <input className="u-social-field" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
                        <p className="u-social-muted">{isAr ? 'اترك الوقت فارغاً للنشر الآن عبر الواجهة الحقيقية.' : 'Leave the time empty to publish now through the live API.'}</p>
                      </>
                    ) : null}
                    {createStep === 4 ? (
                      <>
                        <strong>{isAr ? 'مراجعة قبل الإرسال' : 'Review before send'}</strong>
                        <p>{composedText() || (isAr ? 'لا يوجد نص.' : 'No text yet.')}</p>
                        <p className="u-social-muted">{picked.join(', ') || (isAr ? 'لا منصات' : 'No platforms')}</p>
                        <button type="button" className="unity-btn-primary" disabled={busy || !composedText() || picked.length === 0} onClick={() => submitPost('SCHEDULED', when ? new Date(when).toISOString() : undefined)}>
                          {when ? (isAr ? 'جدولة' : 'Schedule') : isAr ? 'نشر الآن' : 'Publish now'}
                        </button>
                      </>
                    ) : null}
                  </section>
                  <section className="u-social-card">
                    <header>
                      <strong>{isAr ? 'تخصيص حسب المنصة' : 'Customize by Platform'}</strong>
                    </header>
                    <label className="u-social-acc-row">
                      <input type="checkbox" checked={sameContent} onChange={(e) => setSameContent(e.target.checked)} />
                      <span>{isAr ? 'نفس المحتوى لكل المنصات' : 'Use the same content for all platforms'}</span>
                    </label>
                    {SHOWCASE.map((type) => {
                      const acc = accountMap.get(type);
                      const on = Boolean(acc?.is_connected);
                      return (
                        <label key={type} className="u-social-acc-row">
                          <input
                            type="checkbox"
                            disabled={!on}
                            checked={picked.includes(type)}
                            onChange={(e) => setPicked((prev) => (e.target.checked ? [...prev, type] : prev.filter((x) => x !== type)))}
                          />
                          <SocialPlatformMark type={type} />
                          <div>
                            <strong>{platformName(type, isAr)}</strong>
                            <span className="u-social-muted">{on ? acc?.username || acc?.display_name || (isAr ? 'متصل' : 'Connected') : isAr ? 'غير متصل' : 'Not Connected'}</span>
                          </div>
                        </label>
                      );
                    })}
                    {!sameContent ? <p className="u-social-muted">{isAr ? 'النص الحالي يُرسل كما هو. تخصيص منفصل لكل منصة غير متاح في الواجهة الحالية.' : 'The current text is sent as-is. Per-platform copy is not available on the current API.'}</p> : null}
                  </section>
                  {previewCard}
                </div>
                <div className="u-social-foot">
                  <button type="button" className="u-social-ghost" onClick={() => setCreateStep((s) => (s <= 1 ? (postKind === 'product' ? 0 : 1) : s - 1))}>
                    {isAr ? 'رجوع' : 'Back'}
                  </button>
                  {createStep < 4 ? (
                    <button type="button" className="unity-btn-primary" onClick={() => setCreateStep((s) => s + 1)}>
                      {createStep === 1 ? (isAr ? 'التالي: المنصات' : 'Next: Platforms') : createStep === 2 ? (isAr ? 'التالي: الجدولة' : 'Next: Schedule') : isAr ? 'التالي: المراجعة' : 'Next: Review'}
                    </button>
                  ) : null}
                </div>
              </>
            ) : null}

            {page === 'posts' ? (
              <>
                <div className="u-social-filters">
                  {(
                    [
                      ['all', isAr ? `كل المنشورات (${posts.length})` : `All Posts (${posts.length})`],
                      ['SCHEDULED', isAr ? `مجدول (${scheduledPosts.length})` : `Scheduled (${scheduledPosts.length})`],
                      ['PUBLISHED', isAr ? `منشور (${publishedPosts.length})` : `Published (${publishedPosts.length})`],
                      ['DRAFT', isAr ? `مسودة (${draftPosts.length})` : `Drafts (${draftPosts.length})`],
                      ['FAILED', isAr ? `فشل (${failedPosts.length})` : `Failed (${failedPosts.length})`],
                    ] as const
                  ).map(([id, label]) => (
                    <button key={id} type="button" className={postFilter === id ? 'unity-btn-primary' : 'u-social-ghost'} onClick={() => { setPostFilter(id); setListPage(1); }}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="u-social-posts">
                  <section className="u-social-card">
                    <div className="u-social-filters">
                      <input value={postQuery} onChange={(e) => { setPostQuery(e.target.value); setListPage(1); }} placeholder={isAr ? 'بحث المنشورات' : 'Search posts...'} />
                      <select value={postPlatform} onChange={(e) => { setPostPlatform(e.target.value); setListPage(1); }}>
                        <option value="all">{isAr ? 'كل المنصات' : 'All Platforms'}</option>
                        {BUNDLE_PLATFORMS.map((p) => (
                          <option key={p} value={p}>
                            {platformName(p, isAr)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="u-social-workspace__table">
                      <table>
                        <thead>
                          <tr>
                            <th>{isAr ? 'المنشور' : 'Post'}</th>
                            <th>{isAr ? 'المنصات' : 'Platforms'}</th>
                            <th>{isAr ? 'الحالة' : 'Status'}</th>
                            <th>{isAr ? 'الوقت' : 'Scheduled Time'}</th>
                            <th>{isAr ? 'الأداء' : 'Performance'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedPosts.length === 0 ? (
                            <tr>
                              <td colSpan={5}>{isAr ? 'لا توجد سجلات.' : 'No records found.'}</td>
                            </tr>
                          ) : (
                            pagedPosts.map((row) => (
                              <tr key={String(row.id || postTitle(row, isAr))}>
                                <td>{postTitle(row, isAr)}</td>
                                <td>
                                  <span className="u-social-tools">
                                    {postPlatforms(row).slice(0, 4).map((type) => (
                                      <SocialPlatformMark key={type} type={type} className="w-4 h-4" />
                                    ))}
                                  </span>
                                </td>
                                <td>
                                  <span className={`u-social-badge ${['PUBLISHED', 'POSTED', 'SUCCESS'].includes(postStatus(row)) ? 'is-on' : postStatus(row) === 'SCHEDULED' ? 'is-warn' : 'is-off'}`}>
                                    {postStatus(row) || '—'}
                                  </span>
                                </td>
                                <td>{fmtWhen(String(row.postDate || row.createdAt || ''))}</td>
                                <td>
                                  {['PUBLISHED', 'POSTED', 'SUCCESS', 'SENT'].includes(postStatus(row))
                                    ? `${numFrom(row, /view|impression|reach/i)} · ${numFrom(row, /like/i)} · ${numFrom(row, /comment/i)}`
                                    : '—'}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                    <div className="u-social-pager">
                      <span className="u-social-muted">
                        {isAr ? `عرض ${pagedPosts.length} من ${filteredPosts.length}` : `Showing ${pagedPosts.length} of ${filteredPosts.length} posts`}
                      </span>
                      <div className="u-social-tools">
                        {Array.from({ length: postPages }).slice(0, 8).map((_, i) => (
                          <button key={i} type="button" className={listPage === i + 1 ? 'is-on' : ''} onClick={() => setListPage(i + 1)}>
                            {i + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>
                  <div style={{ display: 'grid', gap: '0.75rem' }}>
                    <section className="u-social-card">
                      <header>
                        <strong>{isAr ? 'تقويم المحتوى' : 'Content Calendar'}</strong>
                      </header>
                      <p className="u-social-muted">{monthCursor.toLocaleString(isAr ? 'ar' : 'en', { month: 'long', year: 'numeric' })}</p>
                      <div className="u-social-mini-cal">
                        {week.map((d) => (
                          <span key={d}>{d}</span>
                        ))}
                        {Array.from({ length: lead }).map((_, i) => (
                          <span key={`e-${i}`} />
                        ))}
                        {Array.from({ length: monthDays }).map((_, i) => {
                          const day = i + 1;
                          const hit = posts.some((row) => {
                            const date = postWhen(row);
                            return date && date.getFullYear() === monthCursor.getFullYear() && date.getMonth() === monthCursor.getMonth() && date.getDate() === day;
                          });
                          return (
                            <b key={day} className={hit ? 'is-hit' : ''}>
                              {day}
                            </b>
                          );
                        })}
                      </div>
                    </section>
                    <section className="u-social-card">
                      <header>
                        <strong>{isAr ? 'نظرة المنشورات' : 'Posts Overview'}</strong>
                      </header>
                      <div className="u-social-donut-wrap">
                        <svg className="u-social-donut" viewBox="0 0 42 42" aria-hidden>
                          <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--border)" strokeWidth="6" />
                          <circle
                            cx="21"
                            cy="21"
                            r="15.9"
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="6"
                            strokeDasharray={`${posts.length ? (publishedPosts.length / posts.length) * 100 : 0} 100`}
                          />
                          <text x="21" y="20" textAnchor="middle" fontSize="5" fontWeight="800" fill="currentColor">
                            {posts.length}
                          </text>
                          <text x="21" y="26" textAnchor="middle" fontSize="3.2" fill="currentColor">
                            {isAr ? 'منشورات' : 'Posts'}
                          </text>
                        </svg>
                        <div className="u-social-legend">
                          <span>
                            <i style={{ background: '#10b981' }} />
                            {isAr ? 'منشور' : 'Published'} {publishedPosts.length} · {pct(publishedPosts.length, posts.length)}
                          </span>
                          <span>
                            <i style={{ background: '#3b82f6' }} />
                            {isAr ? 'مجدول' : 'Scheduled'} {scheduledPosts.length} · {pct(scheduledPosts.length, posts.length)}
                          </span>
                          <span>
                            <i style={{ background: '#94a3b8' }} />
                            {isAr ? 'مسودات' : 'Drafts'} {draftPosts.length} · {pct(draftPosts.length, posts.length)}
                          </span>
                        </div>
                      </div>
                    </section>
                  </div>
                </div>
              </>
            ) : null}

            {page === 'tracking' ? (
              <>
                <div className="u-social-track-kpis">
                  {[
                    [isAr ? 'إجمالي الطلبات' : 'Total Orders', String(utmOrders), ShoppingBag],
                    [isAr ? 'إجمالي المبيعات' : 'Total Sales', money(utmSales, isAr), Wallet],
                    [isAr ? 'معدل التحويل' : 'Conversion Rate', pct(utmOrders, utmClicks), Target],
                    [isAr ? 'أفضل منصة' : 'Top Platform', utmByPlatform[0] ? utmByPlatform[0][0] : isAr ? 'لا يوجد' : 'None', BarChart3],
                  ].map(([label, value, Icon]) => (
                    <article key={String(label)} className="u-social-kpi">
                      <span className="u-social-kpi__icon">{React.createElement(Icon as typeof Send, { className: 'w-4 h-4' })}</span>
                      <div>
                        <span>{label as string}</span>
                        <strong>{value as string}</strong>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="u-social-track-split">
                  <section className="u-social-card">
                    <header>
                      <strong>{isAr ? 'الطلبات حسب المنصة' : 'Orders by Platform'}</strong>
                    </header>
                    {utmByPlatform.length === 0 ? <p className="u-social-muted">{isAr ? 'لا توجد روابط تتبع.' : 'No records found.'}</p> : null}
                    <div className="u-social-track-charts">
                      <div className="u-social-donut-wrap">
                        <svg className="u-social-donut" viewBox="0 0 42 42" aria-hidden>
                          <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--border)" strokeWidth="6" />
                          {utmByPlatform.map(([key, row], i) => {
                            const share = utmOrders ? (row.orders / utmOrders) * 100 : 0;
                            const offset = utmByPlatform.slice(0, i).reduce((sum, [, prev]) => sum + (utmOrders ? (prev.orders / utmOrders) * 100 : 0), 0);
                            return (
                              <circle
                                key={key}
                                cx="21"
                                cy="21"
                                r="15.9"
                                fill="none"
                                stroke={DONUT[i % DONUT.length]}
                                strokeWidth="6"
                                strokeDasharray={`${share} ${100 - share}`}
                                strokeDashoffset={-offset}
                              />
                            );
                          })}
                          <text x="21" y="20" textAnchor="middle" fontSize="5" fontWeight="800" fill="currentColor">
                            {utmOrders}
                          </text>
                          <text x="21" y="26" textAnchor="middle" fontSize="3.2" fill="currentColor">
                            {isAr ? 'طلبات' : 'Orders'}
                          </text>
                        </svg>
                        <div className="u-social-legend">
                          {utmByPlatform.map(([key, row], i) => (
                            <span key={key}>
                              <i style={{ background: DONUT[i % DONUT.length] }} />
                              {key} {row.orders} · {pct(row.orders, utmOrders)}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="u-social-bars">
                        {utmByPlatform.map(([key, row]) => (
                          <i key={key}>
                            <em style={{ height: `${Math.max(8, (row.orders / Math.max(1, utmOrders)) * 120)}px` }} />
                            {row.orders}
                            <span>{key}</span>
                          </i>
                        ))}
                      </div>
                    </div>
                  </section>
                  <div style={{ display: 'grid', gap: '0.75rem' }}>
                    <section className="u-social-card">
                      <header>
                        <strong>{isAr ? 'كيف يعمل؟' : 'How It Works?'}</strong>
                      </header>
                      <div className="u-social-how">
                        <p>
                          <b>1</b>
                          <span>{isAr ? 'أنشئ رابطاً فريداً لكل منصة.' : 'Create a unique link for each platform.'}</span>
                        </p>
                        <p>
                          <b>2</b>
                          <span>{isAr ? 'شارك الرابط على الحساب أو الحملة.' : 'Share the link on your accounts or campaigns.'}</span>
                        </p>
                        <p>
                          <b>3</b>
                          <span>{isAr ? 'عند إتمام الطلب يُحفظ المصدر تلقائياً.' : 'When a customer places an order, the source is recorded automatically.'}</span>
                        </p>
                      </div>
                    </section>
                    <section className="u-social-card">
                      <header>
                        <strong>{isAr ? 'الفوائد' : 'Benefits'}</strong>
                      </header>
                      <div className="u-social-benefits">
                        <p>✓ {isAr ? 'تتبع عدد الطلبات لكل منصة.' : 'Track the number of orders per platform.'}</p>
                        <p>✓ {isAr ? 'قياس المبيعات لكل قناة.' : 'Measure sales for each marketing channel.'}</p>
                        <p>✓ {isAr ? 'معرفة أفضل منصة أداءً.' : 'Identify the best-performing platform.'}</p>
                      </div>
                    </section>
                  </div>
                </div>
                <section className="u-social-card">
                  <div className="u-social-filters">
                    <button type="button" className="unity-btn-primary" onClick={() => setUtmOpen(true)}>
                      {isAr ? 'إنشاء رابط تتبع' : 'Create Tracking Link'}
                    </button>
                    <select value={utmFilter} onChange={(e) => setUtmFilter(e.target.value)}>
                      <option value="all">{isAr ? 'كل الروابط' : 'All Links'}</option>
                      {utmByPlatform.map(([key]) => (
                        <option key={key} value={key}>
                          {key}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="u-social-workspace__table">
                    <table>
                      <thead>
                        <tr>
                          <th />
                          <th>{isAr ? 'التحويل' : 'Conversion Rate'}</th>
                          <th>{isAr ? 'المبيعات' : 'Sales'}</th>
                          <th>{isAr ? 'الطلبات' : 'Orders'}</th>
                          <th>{isAr ? 'الرابط' : 'Tracking Link'}</th>
                          <th>{isAr ? 'المنصة' : 'Platform'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {utmVisible.length === 0 ? (
                          <tr>
                            <td colSpan={6}>{isAr ? 'لا توجد سجلات.' : 'No records found.'}</td>
                          </tr>
                        ) : (
                          utmVisible.map((row) => (
                            <tr key={row.id}>
                              <td>
                                <button
                                  type="button"
                                  className="u-social-ghost"
                                  onClick={() =>
                                    void deleteStoreUtmLinkApi(storeId, row.id)
                                      .then(() => loadUtm())
                                      .catch((e) => showFail(e, isAr ? 'تعذر الحذف' : 'Delete failed'))
                                  }
                                >
                                  {isAr ? 'حذف' : 'Delete'}
                                </button>
                              </td>
                              <td>
                                <span className="u-social-badge is-on">{pct(row.conversions || 0, row.clicks || 0)}</span>
                              </td>
                              <td>{money(row.revenue || 0, isAr)}</td>
                              <td>{row.conversions || 0}</td>
                              <td>
                                <button
                                  type="button"
                                  className="u-social-linkish"
                                  onClick={() => {
                                    void navigator.clipboard.writeText(row.url).then(() => toast(isAr ? 'نُسخ الرابط' : 'Link copied', 'success'));
                                  }}
                                >
                                  {row.url}
                                </button>
                              </td>
                              <td>{row.platform_key || row.source}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            ) : null}

            {page === 'calendar' ? (
              <div className="u-social-cal">
                <div className="u-social-cal__views">
                  {(
                    [
                      ['day', isAr ? 'يوم' : 'Day'],
                      ['week', isAr ? 'أسبوع' : 'Week'],
                      ['month', isAr ? 'شهر' : 'Month'],
                    ] as const
                  ).map(([id, label]) => (
                    <button key={id} type="button" className={calView === id ? 'unity-btn-primary' : 'u-social-workspace__ghost'} onClick={() => setCalView(id)}>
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
                              <em key={String(row.id || row.title)}>{postTitle(row, isAr)}</em>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : null}
                {posts.length === 0 ? <p>{isAr ? 'لا توجد منشورات في التقويم.' : 'No calendar posts yet.'}</p> : null}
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
                  <p>{isAr ? 'الرد التلقائي يعمل لإنستغرام وفيسبوك وتيك توك بعد الخطة المدفوعة وتفعيل المزود.' : 'Auto reply works for Instagram, Facebook, and TikTok after the paid plan and provider enablement.'}</p>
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
                  {flowPlatform !== 'TIKTOK' ? <textarea value={flowDm} onChange={(e) => setFlowDm(e.target.value)} placeholder={isAr ? 'رد خاص اختياري' : 'Optional private reply'} /> : null}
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
              <div className="u-social-card u-social-workspace__composer">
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
                      .then((res) => {
                        setAnalytics(res.data);
                        return loadAnalytics(connected.map((a) => String(a.type)));
                      })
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
                {analytics ? (
                  <div className="u-social-kpis">
                    <article className="u-social-kpi">
                      <div>
                        <span>{isAr ? 'المشاهدات' : 'Views'}</span>
                        <strong>{numFrom(analytics, /view|impression|reach/i)}</strong>
                      </div>
                    </article>
                    <article className="u-social-kpi">
                      <div>
                        <span>{isAr ? 'التفاعل' : 'Engagements'}</span>
                        <strong>{numFrom(analytics, /like|comment|share|engage/i)}</strong>
                      </div>
                    </article>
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
              <div className="u-social-card u-social-workspace__composer">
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
          {accountSettings?.messaging_supported && accountSettings.is_connected ? (
            <button
              type="button"
              className="unity-btn-primary"
              onClick={() =>
                void enableBundleMessaging(storeId, String(accountSettings.type))
                  .then(() => toast(isAr ? 'تم تفعيل الرسائل' : 'Messaging enabled', 'success'))
                  .catch((e) => showFail(e, isAr ? 'تعذر تفعيل الرسائل' : 'Messaging enable failed'))
              }
            >
              {isAr ? 'تفعيل الرسائل' : 'Enable messages'}
            </button>
          ) : null}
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

      <GlobalModal isOpen={utmOpen} onClose={() => setUtmOpen(false)} aria-label={isAr ? 'إنشاء رابط تتبع' : 'Create tracking link'}>
        <div className="p-4 space-y-3" style={{ color: 'var(--text)' }}>
          <h2 className="text-sm font-black">{isAr ? 'إنشاء رابط تتبع' : 'Create tracking link'}</h2>
          <select value={utmPlatform} onChange={(e) => setUtmPlatform(e.target.value)} className="w-full rounded-xl border px-3 py-2">
            {['instagram', 'tiktok', 'facebook', 'twitter', 'snapchat', 'youtube'].map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="unity-btn-primary"
            onClick={() => {
              const base = storefrontBase(activeStore);
              const target = `${base}/?utm_source=${encodeURIComponent(utmPlatform)}&utm_medium=social&utm_campaign=order-track`;
              void createStoreUtmLinkApi(storeId, {
                name: `${utmPlatform} order track`,
                platform_key: utmPlatform,
                target_url: target,
                utm_source: utmPlatform,
                utm_medium: 'social',
                utm_campaign: 'order-track',
              })
                .then(() => {
                  toast(isAr ? 'حُفظ رابط التتبع' : 'Tracking link saved', 'success');
                  setUtmOpen(false);
                  return loadUtm();
                })
                .catch((e) => showFail(e, isAr ? 'تعذر حفظ الرابط' : 'Could not save link'));
            }}
          >
            {isAr ? 'حفظ الرابط الحقيقي' : 'Save real link'}
          </button>
        </div>
      </GlobalModal>
    </div>
  );
};
