import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bold,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Eye,
  FileText,
  Hash,
  Heart,
  ImagePlus,
  Italic,
  Layers,
  LayoutGrid,
  Link2,
  List,
  Lock,
  MessageCircle,
  MoreHorizontal,
  MousePointerClick,
  Package,
  PenSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Settings2,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Sparkles,
  ShoppingBag,
  Target,
  Underline,
  Unlink,
  UploadCloud,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { GlobalModal } from '../common/GlobalModal';
import { ModernSegmentedTabs } from '../common/ModernSegmentedTabs';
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
  | 'comments'
  | 'inbox'
  | 'automation'
  | 'ai'
  | 'settings';

const PRIMARY: Array<{ id: PageId; en: string; ar: string; icon: typeof Share2 }> = [
  { id: 'overview', en: 'Overview', ar: 'نظرة عامة', icon: LayoutGrid },
  { id: 'accounts', en: 'Accounts', ar: 'الحسابات', icon: Users },
  { id: 'create', en: 'Create Post', ar: 'إنشاء منشور', icon: PenSquare },
  { id: 'calendar', en: 'Calendar', ar: 'التقويم', icon: CalendarDays },
  { id: 'posts', en: 'Posts', ar: 'المنشورات', icon: FileText },
  { id: 'analytics', en: 'Analytics', ar: 'التحليلات', icon: BarChart3 },
  { id: 'tracking', en: 'Order Tracking', ar: 'تتبع الطلبات', icon: Link2 },
];

const MORE: Array<{ id: PageId; en: string; ar: string; pro?: boolean }> = [
  { id: 'comments', en: 'Comments', ar: 'التعليقات' },
  { id: 'inbox', en: 'Inbox', ar: 'صندوق الوارد', pro: true },
  { id: 'automation', en: 'Automation', ar: 'الأتمتة', pro: true },
  { id: 'ai', en: 'AI Assistant', ar: 'المساعد الذكي' },
  { id: 'settings', en: 'Settings', ar: 'الإعدادات' },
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

const COMPOSER_PLATFORMS = [
  'INSTAGRAM',
  'TIKTOK',
  'FACEBOOK',
  'TWITTER',
  'SNAPCHAT',
  'YOUTUBE',
  'LINKEDIN',
] as const;

const PREVIEW_PLATFORMS = ['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'TWITTER', 'SNAPCHAT'] as const;

const QUICK_EMOJIS = ['✨', '🔥', '🎉', '🛍️', '💎', '🚀', '❤️', '⭐'];

const DONUT = ['#14b8a6', '#0a3d4a', '#1877F2', '#eab308', '#64748b', '#ef4444', '#8b5cf6'];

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

function platformAccountKind(type: string, isAr: boolean): string {
  if (type === 'FACEBOOK') return isAr ? 'صفحة' : 'Page';
  if (type === 'YOUTUBE' || type === 'TELEGRAM') return isAr ? 'قناة' : 'Channel';
  return isAr ? 'حساب تجاري' : 'Business Account';
}

function platformHint(type: string, isAr: boolean): string {
  const map: Record<string, [string, string]> = {
    INSTAGRAM: ['انشر المنشورات والريلز والقصص.', 'Publish posts, reels, and stories.'],
    TIKTOK: ['انشر الفيديو والمحتوى القصير.', 'Publish videos and short content.'],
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

function postStatusMeta(status: string, isAr: boolean): { label: string; tone: 'on' | 'info' | 'off' | 'bad' } {
  if (['PUBLISHED', 'POSTED', 'SUCCESS', 'SENT'].includes(status)) {
    return { label: isAr ? 'منشور' : 'Published', tone: 'on' };
  }
  if (status === 'SCHEDULED') {
    return { label: isAr ? 'مجدول' : 'Scheduled', tone: 'info' };
  }
  if (['FAILED', 'ERROR', 'REJECTED'].includes(status)) {
    return { label: isAr ? 'فشل' : 'Failed', tone: 'bad' };
  }
  if (['DRAFT', 'PENDING', 'REVIEW'].includes(status)) {
    return { label: isAr ? 'مسودة' : 'Draft', tone: 'off' };
  }
  return { label: status || '—', tone: 'off' };
}

function postTitle(row: Record<string, unknown>, isAr: boolean): string {
  return String(row.title || row.text || row.id || (isAr ? 'منشور' : 'Post'));
}

function postThumb(row: Record<string, unknown>): string {
  const direct = row.mediaUrl || row.thumbnailUrl || row.imageUrl || row.image;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  const list = row.mediaUrls || row.media;
  if (Array.isArray(list) && typeof list[0] === 'string') return list[0];
  return '';
}

function postIsProduct(row: Record<string, unknown>): boolean {
  const kind = String(row.postType || row.type || '').toLowerCase();
  if (kind.includes('product')) return true;
  if (row.productId || row.product_id) return true;
  const text = String(row.text || row.title || '');
  return /\/product\//i.test(text);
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
  if (store.slug) return `https://${store.slug}.souq-point.com`;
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

function compactNum(n: number, isAr: boolean): string {
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString(isAr ? 'ar' : 'en');
}

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const StoreSocialWorkspace: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();
  const storeId = activeStore.id;
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);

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
  const [selectedCalDay, setSelectedCalDay] = useState<number | null>(null);
  const [createStep, setCreateStep] = useState(1);
  const [postKind, setPostKind] = useState<'product' | 'custom'>('product');
  const [products, setProducts] = useState<Product[]>([]);
  const [productQuery, setProductQuery] = useState('');
  const [productCat, setProductCat] = useState('all');
  const [productPage, setProductPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [hashDraft, setHashDraft] = useState('');
  const [hashes, setHashes] = useState<string[]>([]);
  const [linkMode, setLinkMode] = useState<'product' | 'custom'>('product');
  const [customLink, setCustomLink] = useState('');
  const [showEmojiBar, setShowEmojiBar] = useState(false);
  const [showMediaInput, setShowMediaInput] = useState(false);
  const [previewPlatform, setPreviewPlatform] = useState<string>('INSTAGRAM');
  const [sameContent, setSameContent] = useState(true);
  const [accountFilter, setAccountFilter] = useState<'all' | 'on' | 'off'>('all');
  const [accountQuery, setAccountQuery] = useState('');

  const [postFilter, setPostFilter] = useState<'all' | 'SCHEDULED' | 'PUBLISHED' | 'DRAFT' | 'FAILED'>('all');
  const [postQuery, setPostQuery] = useState('');
  const [postPlatform, setPostPlatform] = useState('all');
  const [postTypeFilter, setPostTypeFilter] = useState<'all' | 'product' | 'custom'>('all');
  const [selectedPostIds, setSelectedPostIds] = useState<string[]>([]);
  const [postDetail, setPostDetail] = useState<Record<string, unknown> | null>(null);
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
  const [payMethod, setPayMethod] = useState<'bank' | 'stcpay' | 'mada'>('bank');
  const [proModalFeature, setProModalFeature] = useState<string | null>(null);
  const [mastodonFor, setMastodonFor] = useState('');
  const [mastodonUrl, setMastodonUrl] = useState('');

  const [utmRows, setUtmRows] = useState<StoreUtmLinkRow[]>([]);
  const [utmOpen, setUtmOpen] = useState(false);
  const [utmPlatform, setUtmPlatform] = useState('instagram');
  const [utmFilter, setUtmFilter] = useState('all');

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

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
    const visibleTypes = q ? types : SHOWCASE;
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
    const days: Array<{ label: string; posts: number; engagements: number }> = [];
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const dayPosts = posts.filter((row) => {
        const whenDate = postWhen(row);
        return whenDate && whenDate.getFullYear() === d.getFullYear() && whenDate.getMonth() === d.getMonth() && whenDate.getDate() === d.getDate();
      });
      const eng = dayPosts.reduce((sum, row) => sum + numFrom(row, /like|comment|share|engage/i), 0);
      days.push({
        label: d.toLocaleDateString(isAr ? 'ar' : 'en', { month: 'short', day: 'numeric' }),
        posts: dayPosts.length,
        engagements: eng,
      });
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
      if (postTypeFilter === 'product' && !postIsProduct(row)) return false;
      if (postTypeFilter === 'custom' && postIsProduct(row)) return false;
      if (selectedCalDay !== null) {
        const date = postWhen(row);
        if (
          !date ||
          date.getFullYear() !== monthCursor.getFullYear() ||
          date.getMonth() !== monthCursor.getMonth() ||
          date.getDate() !== selectedCalDay
        ) {
          return false;
        }
      }
      const q = postQuery.trim().toLowerCase();
      if (!q) return true;
      return postTitle(row, isAr).toLowerCase().includes(q);
    });
  }, [isAr, monthCursor, postFilter, postPlatform, postQuery, postTypeFilter, posts, selectedCalDay]);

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
      setCreateStep(1);
      void loadProducts();
      return;
    }
    if (next === 'tracking') {
      setBusy(true);
      await loadUtm();
      setBusy(false);
      return;
    }
    if (['overview', 'accounts', 'settings', 'ai'].includes(next)) return;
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
      if (next === 'inbox') {
        if (status?.messaging_paid_plan) {
          const res = await fetchBundleConversations(storeId);
          setConversations(itemsOf(res));
        } else {
          setConversations([]);
        }
      }
      if (next === 'automation') {
        if (status?.analytics_paid_plan) {
          const res = await fetchBundleAutomations(storeId);
          setAutomations(itemsOf(res));
        } else {
          setAutomations([]);
        }
      }
    } catch (e) {
      if (status?.has_key) setPageError(humanError(e, isAr, isAr ? 'تعذر تحميل الصفحة' : 'Could not load this page'));
      if (['calendar', 'posts'].includes(next)) setPosts([]);
      if (next === 'comments') setComments([]);
      if (next === 'inbox') setConversations([]);
      if (next === 'automation') setAutomations([]);
    } finally {
      setBusy(false);
    }
  };

  const proPriceShort = useMemo(() => {
    if (status?.merchant_price_sar != null) {
      return isAr ? `${Number(status.merchant_price_sar).toLocaleString('ar')} ر.س` : `SAR ${Number(status.merchant_price_sar).toLocaleString('en')}`;
    }
    const usd = Number(status?.paid_price_usd ?? 100);
    return isAr ? `${usd.toLocaleString('ar')} دولار` : `$${usd.toLocaleString('en')}`;
  }, [isAr, status?.merchant_price_sar, status?.paid_price_usd]);

  const proPriceMonthly = useMemo(
    () => (isAr ? `${proPriceShort} / شهرياً` : `${proPriceShort} / month`),
    [isAr, proPriceShort],
  );

  const openProUpgrade = (featureTitle: string) => {
    setProModalFeature(featureTitle);
  };

  const submitProPayment = async () => {
    if (payRef.trim().length < 3) return;
    setBusy(true);
    try {
      await submitBundlePayment(storeId, {
        transaction_ref: payRef.trim(),
        sender_name: payName.trim(),
        notes: `${payMethod}${proModalFeature ? ` · ${proModalFeature}` : ''}`,
      });
      toast(
        isAr ? 'تم إرسال طلب الدفع وبانتظار موافقة الإدارة للتفعيل' : 'Payment submitted — waiting for Master Admin approval',
        'success',
      );
      setPayRef('');
      setPayName('');
      setProModalFeature(null);
      await loadStatus();
    } catch (e) {
      showFail(e, isAr ? 'تعذر إرسال طلب الدفع' : 'Payment request failed');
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
      openProUpgrade(isAr ? 'ربط حساب إكس (تويتر)' : 'Connect X (Twitter)');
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

  const productLinkUrl = selectedProduct
    ? `${storefrontBase(activeStore)}/product/${encodeURIComponent(selectedProduct.id)}`
    : '';
  const activeLinkUrl = linkMode === 'product' ? productLinkUrl : customLink.trim();

  const composedText = () => {
    const tags = hashes.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
    const link = activeLinkUrl ? `\n${activeLinkUrl}` : '';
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
    setLinkMode('product');
    setMediaUrl(product.image || '');
    const price = product.discountedPrice ?? product.price;
    const desc = isAr ? product.descriptionAr || product.description : product.descriptionEn || product.description;
    setText(`${productName(product, isAr)}${desc ? `\n${desc}` : ''}\n${isAr ? 'السعر' : 'Price'}: ${money(Number(price || 0), isAr)}`);
  };

  const addHashtag = () => {
    const tag = hashDraft.trim().replace(/^#/, '').replace(/\s+/g, '');
    if (!tag || hashes.length >= 30) return;
    setHashes((prev) => (prev.includes(tag) ? prev : [...prev, tag]));
    setHashDraft('');
  };

  const insertFormat = (prefix: string, suffix = '') => {
    const el = composerRef.current;
    if (!el) {
      setText((prev) => `${prev}${prefix}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const selected = text.slice(start, end);
    const next = `${text.slice(0, start)}${prefix}${selected}${suffix}${text.slice(end)}`;
    setText(next.slice(0, 2200));
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + prefix.length + selected.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const selectedAuto = autoAccounts.find((a) => String(a.type) === flowPlatform) || autoAccounts[0];
  const monthStart = new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1);
  const monthDays = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0).getDate();
  const lead = monthStart.getDay();
  const today = new Date();
  const week = isAr ? ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const na = isAr ? 'غير متاح' : 'Not available';
  const fmtWhen = (raw?: string | null) => {
    if (!raw) return na;
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? na : date.toLocaleString(isAr ? 'ar' : 'en');
  };
  const fmtDateParts = (raw?: string | null): { date: string; time: string } => {
    if (!raw) return { date: '—', time: '' };
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return { date: '—', time: '' };
    return {
      date: date.toLocaleDateString(isAr ? 'ar' : 'en', { month: 'short', day: 'numeric', year: 'numeric' }),
      time: date.toLocaleTimeString(isAr ? 'ar' : 'en', { hour: 'numeric', minute: '2-digit' }),
    };
  };
  const shiftCal = (dir: number) => {
    setSelectedCalDay(null);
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
  const visibleComments = comments.filter((row) => {
    const q = commentQuery.trim().toLowerCase();
    if (!q) return true;
    return `${row.authorName || ''} ${row.text || ''} ${row.title || ''}`.toLowerCase().includes(q);
  });
  const mediaLooksVideo = /\.(mp4|webm|mov)(\?|$)/i.test((mediaUrl || selectedProduct?.videoUrl || '').trim());
  const previewMedia = mediaUrl || selectedProduct?.image || '';

  const maxDayMetric = Math.max(1, ...daySeries.map((d) => Math.max(d.posts, d.engagements)));
  const chartW = 540;
  const chartH = 190;
  const padTop = 14;
  const padBottom = 18;
  const plotH = chartH - padTop - padBottom;
  const postsPts = daySeries.map((d, i) => ({
    x: (i / Math.max(1, daySeries.length - 1)) * chartW,
    y: padTop + plotH - (d.posts / maxDayMetric) * plotH,
  }));
  const engPts = daySeries.map((d, i) => ({
    x: (i / Math.max(1, daySeries.length - 1)) * chartW,
    y: padTop + plotH - (d.engagements / maxDayMetric) * plotH,
  }));
  const postsLinePath = buildSmoothPath(postsPts);
  const postsAreaPath = postsPts.length
    ? `${postsLinePath} L ${chartW} ${padTop + plotH} L 0 ${padTop + plotH} Z`
    : '';
  const engLinePath = buildSmoothPath(engPts);
  const engAreaPath = engPts.length
    ? `${engLinePath} L ${chartW} ${padTop + plotH} L 0 ${padTop + plotH} Z`
    : '';
  const yTicks = [maxDayMetric, Math.round(maxDayMetric * 0.66), Math.round(maxDayMetric * 0.33), 0];
  const xTickIndices = [0, 2, 5, 8, 10, 13];

  const topPlatformRows = useMemo(() => {
    const byType = new Map(platformStats.map((r) => [r.type, r.views]));
    const flagship = ['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'SNAPCHAT', 'TWITTER'];
    const base = platformStats.length
      ? [...platformStats].sort((a, b) => b.views - a.views).slice(0, 5)
      : flagship.map((type) => ({ type, views: byType.get(type) ?? 0, engagements: 0, clicks: 0 }));
    return base;
  }, [platformStats]);

  const donutTotal = Math.max(0, totals.views);
  let donutOffset = 0;
  const connectedCount = connected.length;
  const showcaseCount = SHOWCASE.length;
  const notConnectedCount = Math.max(0, showcaseCount - connectedCount);
  const FlowArrow = isAr ? ArrowLeft : ArrowRight;

  const titleBlock = (() => {
    if (page === 'accounts') {
      return {
        title: isAr ? 'ربط حسابات التواصل' : 'Connect Social Accounts',
        sub: isAr
          ? 'اربط حسابات متجرك لإدارة المحتوى والنشر والتحليل من مكان واحد.'
          : "Link your store's social media accounts to manage, publish, and analyze your content from one place.",
      };
    }
    if (page === 'create') {
      return {
        title: createStep === 0 ? (isAr ? 'اختر منتجاً للمنشور' : 'Select Product for Post') : isAr ? 'إنشاء منشور' : 'Create Post',
        sub:
          createStep === 0
            ? isAr
              ? 'اختر منتجاً من متجرك وحوّله إلى منشور على منصات التواصل.'
              : 'Choose a product from your store and turn it into a social media post.'
            : isAr
              ? 'أنشئ المحتوى وخصصه وانشره عبر منصات التواصل الاجتماعي.'
              : 'Create, customize, and publish your content across multiple social media platforms.',
      };
    }
    if (page === 'posts') {
      return {
        title: isAr ? 'منشورات التواصل الاجتماعي' : 'Social Media Posts',
        sub: isAr
          ? 'أدر منشوراتك، تابع حالتها، وراقب أداءها عبر جميع المنصات.'
          : 'Manage your posts, view their status, and track performance across all platforms.',
      };
    }
    if (page === 'tracking') {
      return {
        title: isAr ? 'روابط تتبع الطلبات' : 'Order Tracking Links',
        sub: isAr
          ? 'رابط فريد لكل منصة لتتبع مصدر الطلبات والمبيعات بدقة.'
          : 'Unique links for each platform to track the source of orders and sales accurately.',
      };
    }
    if (page === 'analytics') {
      return {
        title: isAr ? 'التحليلات' : 'Analytics',
        sub: isAr ? 'أرقام حقيقية من الواجهة المركزية فقط.' : 'Real numbers from the central API only.',
      };
    }
    if (page === 'calendar') {
      return {
        title: isAr ? 'تقويم المحتوى' : 'Content Calendar',
        sub: isAr ? 'المنشورات المجدولة والمنشورة حسب التاريخ.' : 'Scheduled and published posts by date.',
      };
    }
    if (page === 'comments') {
      return {
        title: isAr ? 'تعليقات المنصات' : 'Social Comments',
        sub: isAr ? 'اجلب التعليقات الحقيقية وردّ عليها مباشرة من لوحة المتجر.' : 'Import real comments and reply directly from your store dashboard.',
      };
    }
    if (page === 'inbox') {
      return {
        title: isAr ? 'صندوق الوارد الموحد' : 'Unified Inbox',
        sub: isAr ? 'إدارة رسائل عملاء إنستغرام وفيسبوك من مكان واحد.' : 'Manage Instagram and Facebook customer messages from one place.',
      };
    }
    if (page === 'automation') {
      return {
        title: isAr ? 'أتمتة الردود التلقائية' : 'Auto-Reply Automation',
        sub: isAr ? 'أنشئ قواعد رد تلقائي للتعليقات والرسائل على المنصات المتصلة.' : 'Create automatic reply rules for comments and DMs on connected platforms.',
      };
    }
    if (page === 'ai') {
      return {
        title: isAr ? 'المساعد الذكي للمحتوى' : 'AI Social Assistant',
        sub: isAr ? 'توليد أفكار ومحتوى تسويقي لمتجرك.' : 'Generate marketing copy and content ideas for your store.',
      };
    }
    if (page === 'settings') {
      return {
        title: isAr ? 'إعدادات الباقة والفوترة' : 'Social Plan & Billing',
        sub: isAr ? 'إدارة باقة التواصل الاجتماعي وترقية المزايا الاحترافية.' : 'Manage your social plan, free slots, and Pro feature upgrades.',
      };
    }
    return {
      title: isAr ? 'التواصل الاجتماعي' : 'Social Media',
      sub: isAr
        ? 'أدر حساباتك، أنشئ المحتوى، جدول المنشورات، وتابع الأداء.'
        : 'Manage your social accounts, create content, schedule posts, and track performance.',
    };
  })();

  const renderProBanner = (featureTitle: string, description: string, bullets: string[]) => (
    <section className="u-social-pro-banner">
      <div className="u-social-pro-banner__main">
        <span className="u-social-pro-banner__icon">
          <Crown className="w-5 h-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="u-social-pro-banner__title-row">
            <strong>{featureTitle}</strong>
            <span className="u-social-pro-pill">
              <Lock className="w-3 h-3" />
              {isAr ? 'باقة احترافية' : 'Pro Plan'}
            </span>
          </div>
          <p>{description}</p>
          <div className="u-social-pro-banner__bullets">
            {bullets.map((b) => (
              <span key={b}>
                <Check className="w-3.5 h-3.5" />
                {b}
              </span>
            ))}
          </div>
          {status?.payment?.status === 'pending' ? (
            <span className="u-social-badge is-warn">
              {isAr ? 'طلب الدفع قيد مراجعة الإدارة' : 'Payment request pending Master approval'}
            </span>
          ) : null}
        </div>
      </div>
      <div className="u-social-pro-banner__cta">
        <div className="u-social-pro-price">
          <span className="u-social-muted">{isAr ? 'سعر الترقية' : 'Upgrade Price'}</span>
          <strong>{proPriceShort}</strong>
          <span className="u-social-muted">{isAr ? 'شهرياً · تفعيل بعد اعتماد الدفع' : 'per month · activated on approval'}</span>
        </div>
        <button
          type="button"
          className="unity-btn-primary u-social-cta"
          onClick={() => openProUpgrade(featureTitle)}
        >
          <CreditCard className="w-4 h-4" />
          <span>{isAr ? `ترقية والدفع (${proPriceShort})` : `Upgrade & Pay (${proPriceShort})`}</span>
        </button>
      </div>
    </section>
  );

  const renderInbox = () => (
    <div className="u-social-chat">
      <aside>
        <header>{isAr ? 'صندوق الوارد' : 'Unified Inbox'}</header>
        <p>{isAr ? 'الرسائل متاحة لإنستغرام وفيسبوك بعد تفعيل الباقة الاحترافية.' : 'Messages work for Instagram and Facebook once Pro is active.'}</p>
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

  const previewHandle =
    connected.find((a) => String(a.type) === previewPlatform)?.username ||
    connected[0]?.username ||
    activeStore.slug ||
    activeStore.name ||
    (isAr ? 'متجري' : 'mystore');

  const renderPreviewCard = (compactTabs = false) => (
    <aside className="u-social-card u-social-preview">
      <header>
        <strong>{compactTabs ? (isAr ? 'معاينة المنشور' : 'Post Preview') : isAr ? 'المعاينة' : 'Preview'}</strong>
      </header>
      <div className="u-social-preview__tabs" role="tablist" aria-label={isAr ? 'منصة المعاينة' : 'Preview platform'}>
        {PREVIEW_PLATFORMS.map((type) => {
          const active = previewPlatform === type;
          return (
            <button
              key={type}
              type="button"
              className={active ? 'is-active' : ''}
              onClick={() => setPreviewPlatform(type)}
              title={platformName(type, isAr)}
            >
              <SocialPlatformMark type={type} className="w-5 h-5" />
              {compactTabs || active ? <span>{platformName(type, isAr).split(' ')[0]}</span> : null}
            </button>
          );
        })}
      </div>
      <div className="u-social-preview__phone">
        <div className="u-social-preview__head">
          <div className="u-social-preview__who">
            <span className="u-social-preview__avatar">
              {activeStore.logo && /^(https?:|\/|data:image\/)/i.test(activeStore.logo) ? (
                <img src={activeStore.logo} alt="" />
              ) : (
                <SocialPlatformMark type={previewPlatform} className="w-5 h-5" />
              )}
            </span>
            <strong>{previewHandle}</strong>
          </div>
          <MoreHorizontal className="w-4 h-4 u-social-muted-icon" aria-hidden />
        </div>
        <div className="u-social-preview__media">
          {previewMedia ? (
            mediaLooksVideo ? (
              <video src={previewMedia} controls />
            ) : (
              <img src={previewMedia} alt="" />
            )
          ) : (
            <div className="u-social-preview__empty">
              <ImagePlus className="w-7 h-7" aria-hidden />
              <span>{isAr ? 'أضف صورة أو اختر منتجاً للمعاينة' : 'Add media or select a product to preview'}</span>
            </div>
          )}
        </div>
        <div className="u-social-preview__actions" aria-hidden>
          <div>
            <Heart className="w-4 h-4" />
            <MessageCircle className="w-4 h-4" />
            <Send className="w-4 h-4" />
          </div>
          <Bookmark className="w-4 h-4" />
        </div>
        <div className="u-social-preview__caption">
          <p>
            <strong>{previewHandle}</strong>{' '}
            {text.trim() || (isAr ? 'سيظهر نص المنشور هنا مباشرة أثناء الكتابة.' : 'Your post caption will appear here as you write.')}
          </p>
          {hashes.length > 0 ? (
            <p className="u-social-preview__tags">
              {hashes.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}
            </p>
          ) : null}
          {activeLinkUrl ? (
            <p className="u-social-preview__link" dir="ltr">
              {activeLinkUrl}
            </p>
          ) : null}
        </div>
      </div>
      <div className="u-social-preview__dots" aria-hidden>
        <span className="is-on" />
        <span />
        <span />
        <span />
      </div>
    </aside>
  );

  const primaryTabItems = useMemo(
    () =>
      PRIMARY.map((item) => ({
        id: item.id,
        label: isAr ? item.ar : item.en,
        icon: item.icon,
      })),
    [isAr],
  );

  const accountTabItems = useMemo(
    () => [
      { id: 'all' as const, label: isAr ? `كل المنصات (${showcaseCount})` : `All Platforms (${showcaseCount})`, icon: LayoutGrid },
      { id: 'on' as const, label: isAr ? `متصل (${connectedCount})` : `Connected (${connectedCount})`, icon: Check },
      { id: 'off' as const, label: isAr ? `غير متصل (${notConnectedCount})` : `Not Connected (${notConnectedCount})`, icon: Circle },
    ],
    [connectedCount, isAr, notConnectedCount, showcaseCount],
  );

  const postStatusTabItems = useMemo(
    () => [
      { id: 'all' as const, label: isAr ? `كل المنشورات (${posts.length})` : `All Posts (${posts.length})`, icon: Layers },
      { id: 'SCHEDULED' as const, label: isAr ? `مجدول (${scheduledPosts.length})` : `Scheduled (${scheduledPosts.length})`, icon: CalendarDays },
      { id: 'PUBLISHED' as const, label: isAr ? `منشور (${publishedPosts.length})` : `Published (${publishedPosts.length})`, icon: Check },
      { id: 'DRAFT' as const, label: isAr ? `مسودات (${draftPosts.length})` : `Drafts (${draftPosts.length})`, icon: FileText },
      { id: 'FAILED' as const, label: isAr ? `فشل (${failedPosts.length})` : `Failed (${failedPosts.length})`, icon: X },
    ],
    [draftPosts.length, failedPosts.length, isAr, posts.length, publishedPosts.length, scheduledPosts.length],
  );

  const postsDonutSegments = useMemo(() => {
    const total = posts.length;
    if (!total) return [];
    const list = [
      { key: 'published', value: publishedPosts.length, color: '#10b981' },
      { key: 'scheduled', value: scheduledPosts.length, color: '#3b82f6' },
      { key: 'drafts', value: draftPosts.length, color: '#94a3b8' },
      { key: 'failed', value: failedPosts.length, color: '#f43f5e' },
    ];
    let offset = 0;
    return list.map((seg) => {
      const share = (seg.value / total) * 100;
      const out = { ...seg, share, offset };
      offset += share;
      return out;
    });
  }, [draftPosts.length, failedPosts.length, posts.length, publishedPosts.length, scheduledPosts.length]);

  const monthRangeLabel = useMemo(() => {
    const start = new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1);
    const end = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0);
    const fmt = (d: Date) => d.toLocaleDateString(isAr ? 'ar' : 'en', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${fmt(start)} – ${fmt(end)}`;
  }, [isAr, monthCursor]);

  const showingStart = filteredPosts.length === 0 ? 0 : (listPage - 1) * 5 + 1;
  const showingEnd = Math.min(filteredPosts.length, listPage * 5);

  return (
    <div className="u-social-workspace" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="u-social-workspace__shell">
        <div className="u-social-top">
          <div>
            <h1>{titleBlock.title}</h1>
            <p>{titleBlock.sub}</p>
          </div>
        </div>

        <div className="u-social-nav-row">
          <div className="u-social-nav-left">
            <ModernSegmentedTabs
              items={primaryTabItems}
              value={PRIMARY.some((p) => p.id === page) ? page : undefined}
              onChange={(id) => void openPage(id)}
              aria-label={isAr ? 'أقسام التواصل الاجتماعي' : 'Social media sections'}
              className="u-social-seg-nav"
            />
            <div className="u-social-more" ref={moreRef}>
              <button
                type="button"
                className={`u-social-more__btn ${MORE.some((item) => item.id === page) ? 'is-active' : ''}`}
                onClick={() => setMoreOpen((v) => !v)}
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'المزيد' : 'More'}</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {moreOpen ? (
                <div className="u-social-more__menu">
                  {MORE.map((item) => {
                    const showProTag = Boolean(item.pro && !status?.analytics_paid_plan && !status?.messaging_paid_plan);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={page === item.id ? 'is-active' : ''}
                        onClick={() => void openPage(item.id)}
                      >
                        <span>{isAr ? item.ar : item.en}</span>
                        {showProTag ? <em className="u-social-more__pro">{isAr ? 'احترافي' : 'PRO'}</em> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
          {page !== 'create' && page !== 'posts' ? (
            <button type="button" className="unity-btn-primary u-social-cta" onClick={() => void openPage('create')}>
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إنشاء منشور' : 'Create Post'}</span>
            </button>
          ) : null}
        </div>

        <div className="u-social-workspace__body">
          {error ? <p className="u-social-banner">{error}</p> : null}
          {pageError && pageError !== error ? <p className="u-social-banner">{pageError}</p> : null}
          {status && !status.has_key && !error ? (
            <p className="u-social-banner">
              {isAr
                ? 'المفتاح المركزي غير محفوظ بعد. احفظوه من إعدادات التكامل في لوحة الإدارة.'
                : 'The central API key is not saved yet. Save it from Master Integrations.'}
            </p>
          ) : null}
          {status?.needs_payment
            ? renderProBanner(
                isAr ? 'ترقية مساحة المتجر للباقة الاحترافية' : 'Upgrade Store Social Slot to Pro',
                isAr
                  ? 'تم استهلاك جميع المساحات المجانية (٣ متاجر). قم بالترقية لتفعيل الربط والنشر لمتجرك.'
                  : 'All 3 free store slots are currently used. Upgrade to unlock social publishing for this store.',
                [
                  isAr ? 'مساحة متجر مخصصة ومعزولة' : 'Dedicated isolated store slot',
                  isAr ? 'فتح إكس والتحليلات والرسائل والأتمتة' : 'Unlocks X, Analytics, Inbox & Automations',
                ],
              )
            : null}

            {/* ===================== OVERVIEW (IMAGE 1) ===================== */}
            {page === 'overview' ? (
              <>
                <div className="u-social-kpis">
                  {(
                    [
                      {
                        label: isAr ? 'إجمالي المنشورات' : 'Total Posts',
                        value: compactNum(totals.posts, isAr),
                        Icon: Send,
                        tone: 'teal',
                      },
                      {
                        label: isAr ? 'إجمالي المشاهدات' : 'Total Views',
                        value: compactNum(totals.views, isAr),
                        Icon: Eye,
                        tone: 'aqua',
                      },
                      {
                        label: isAr ? 'إجمالي التفاعل' : 'Total Engagements',
                        value: compactNum(totals.engagements, isAr),
                        Icon: Heart,
                        tone: 'rose',
                      },
                      {
                        label: isAr ? 'نقرات المتجر' : 'Store Clicks',
                        value: compactNum(totals.clicks, isAr),
                        Icon: MousePointerClick,
                        tone: 'sky',
                      },
                    ] as const
                  ).map(({ label, value, Icon, tone }) => (
                    <article key={label} className="u-social-kpi">
                      <span className={`u-social-kpi__icon is-${tone}`}>
                        <Icon className="w-5 h-5" />
                      </span>
                      <div className="u-social-kpi__main">
                        <span className="u-social-kpi__label">{label}</span>
                        <strong className="u-social-kpi__val">{value}</strong>
                      </div>
                      <div className="u-social-kpi__meta">
                        <span className="u-social-kpi__pill">{isAr ? 'مباشر' : 'Live'}</span>
                        <span className="u-social-muted">{isAr ? 'آخر ٣٠ يوماً' : 'Last 30 days'}</span>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="u-social-split">
                  <section className="u-social-card u-social-card--elevated">
                    <header className="u-social-card__head">
                      <strong>{isAr ? 'الأداء عبر الوقت' : 'Performance Over Time'}</strong>
                      <div className="u-social-chart-legend">
                        <span>
                          <i style={{ background: '#14b8a6' }} />
                          {isAr ? 'المنشورات' : 'Posts'}
                        </span>
                        <span>
                          <i style={{ background: '#0a3d4a' }} />
                          {isAr ? 'التفاعل' : 'Engagements'}
                        </span>
                      </div>
                    </header>
                    <div className="u-social-chart-wrap">
                      <div className="u-social-chart-y" aria-hidden>
                        {yTicks.map((tick, idx) => (
                          <span key={`${tick}-${idx}`}>{compactNum(tick, isAr)}</span>
                        ))}
                      </div>
                      <div className="u-social-chart-area">
                        <svg
                          className="u-social-chart"
                          viewBox={`0 0 ${chartW} ${chartH}`}
                          preserveAspectRatio="none"
                          role="img"
                          aria-label={isAr ? 'مخطط الأداء عبر الوقت' : 'Performance over time chart'}
                        >
                          <defs>
                            <linearGradient id="uSocialTealFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.34" />
                              <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.02" />
                            </linearGradient>
                            <linearGradient id="uSocialNavyFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#0a3d4a" stopOpacity="0.22" />
                              <stop offset="100%" stopColor="#0a3d4a" stopOpacity="0.01" />
                            </linearGradient>
                          </defs>
                          {[0, 0.33, 0.66, 1].map((ratio) => {
                            const y = padTop + plotH * ratio;
                            return (
                              <line
                                key={ratio}
                                x1="0"
                                y1={y}
                                x2={chartW}
                                y2={y}
                                stroke="var(--border)"
                                strokeOpacity="0.65"
                                strokeWidth="1"
                              />
                            );
                          })}
                          {postsAreaPath ? <path d={postsAreaPath} fill="url(#uSocialTealFill)" /> : null}
                          {engAreaPath ? <path d={engAreaPath} fill="url(#uSocialNavyFill)" /> : null}
                          {postsLinePath ? (
                            <path d={postsLinePath} fill="none" stroke="#14b8a6" strokeWidth="2.6" strokeLinecap="round" />
                          ) : null}
                          {engLinePath ? (
                            <path d={engLinePath} fill="none" stroke="#0a3d4a" strokeWidth="2.2" strokeLinecap="round" />
                          ) : null}
                          {postsPts.length > 0 ? (
                            <circle
                              cx={postsPts[postsPts.length - 1].x}
                              cy={postsPts[postsPts.length - 1].y}
                              r="4.5"
                              fill="var(--surface)"
                              stroke="#14b8a6"
                              strokeWidth="2.5"
                            />
                          ) : null}
                          {engPts.length > 0 ? (
                            <circle
                              cx={engPts[engPts.length - 1].x}
                              cy={engPts[engPts.length - 1].y}
                              r="4"
                              fill="var(--surface)"
                              stroke="#0a3d4a"
                              strokeWidth="2.2"
                            />
                          ) : null}
                        </svg>
                        <div className="u-social-chart-x">
                          {xTickIndices.map((idx) => (
                            <span key={idx}>{daySeries[idx]?.label || ''}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="u-social-card u-social-card--elevated">
                    <header className="u-social-card__head">
                      <strong>{isAr ? 'الحسابات المتصلة' : 'Connected Accounts'}</strong>
                      <button type="button" className="u-social-link-arrow" onClick={() => void openPage('accounts')}>
                        <span>{isAr ? 'إدارة' : 'Manage'}</span>
                        <FlowArrow className="w-3.5 h-3.5" />
                      </button>
                    </header>
                    <div className="u-social-acc-list">
                      {SHOWCASE.slice(0, 5).map((type) => {
                        const acc = accountMap.get(type);
                        return (
                          <div key={type} className="u-social-acc-row">
                            <SocialPlatformMark type={type} className="w-8 h-8 shrink-0" />
                            <div className="u-social-acc-row__info">
                              <strong>{platformName(type, isAr)}</strong>
                              <span className="u-social-muted">
                                {acc?.username || acc?.display_name || (isAr ? 'غير مربوط' : 'Not linked')}
                              </span>
                            </div>
                            <span className={`u-social-badge ${acc?.is_connected ? 'is-on' : 'is-off'}`}>
                              {acc?.is_connected ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  {isAr ? 'متصل' : 'Connected'}
                                </>
                              ) : isAr ? (
                                'غير متصل'
                              ) : (
                                'Not Connected'
                              )}
                            </span>
                            <button
                              type="button"
                              className="u-social-icon-btn"
                              aria-label={isAr ? 'إعدادات الحساب' : 'Account settings'}
                              onClick={() =>
                                setAccountSettings(
                                  acc || {
                                    type,
                                    is_connected: false,
                                    comments_supported: false,
                                    messaging_supported: false,
                                    twitter_paid: type === 'TWITTER',
                                  },
                                )
                              }
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>

                <div className="u-social-split">
                  <section className="u-social-card u-social-card--elevated">
                    <header className="u-social-card__head">
                      <strong>{isAr ? 'أحدث المنشورات' : 'Recent Posts'}</strong>
                      <button type="button" className="u-social-link-arrow" onClick={() => void openPage('posts')}>
                        <span>{isAr ? 'عرض الكل' : 'View All'}</span>
                        <FlowArrow className="w-3.5 h-3.5" />
                      </button>
                    </header>
                    {posts.length === 0 ? (
                      <div className="u-social-empty-box">
                        <p className="u-social-muted">{isAr ? 'لا توجد منشورات بعد.' : 'No posts yet.'}</p>
                        <button type="button" className="u-social-ghost" onClick={() => void openPage('create')}>
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إنشاء أول منشور' : 'Create your first post'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="u-social-recent-list">
                        {posts.slice(0, 3).map((row) => {
                          const st = postStatusMeta(postStatus(row), isAr);
                          const thumb = postThumb(row);
                          const firstPlat = postPlatforms(row)[0];
                          const whenParts = fmtDateParts(String(row.postDate || row.createdAt || ''));
                          const viewsVal = numFrom(row, /view|impression|reach/i);
                          const likesVal = numFrom(row, /like/i);
                          const commentsVal = numFrom(row, /comment/i);
                          return (
                            <div key={String(row.id || postTitle(row, isAr))} className="u-social-recent">
                              <div className="u-social-recent__thumb">
                                {thumb ? (
                                  <img src={thumb} alt="" />
                                ) : (
                                  <span className="u-social-recent__placeholder">
                                    <FileText className="w-5 h-5" />
                                  </span>
                                )}
                                {firstPlat ? (
                                  <span className="u-social-recent__plat">
                                    <SocialPlatformMark type={firstPlat} className="w-4 h-4" />
                                  </span>
                                ) : null}
                              </div>
                              <div className="u-social-recent__info">
                                <strong>{postTitle(row, isAr)}</strong>
                                <span className="u-social-muted">
                                  {whenParts.date}
                                  {whenParts.time ? ` · ${whenParts.time}` : ''}
                                </span>
                                <span className={`u-social-badge is-${st.tone}`}>{st.label}</span>
                              </div>
                              <div className="u-social-recent__metrics">
                                <span>
                                  <Eye className="w-3.5 h-3.5" />
                                  {compactNum(viewsVal, isAr)}
                                </span>
                                <span>
                                  <Heart className="w-3.5 h-3.5" />
                                  {compactNum(likesVal, isAr)}
                                </span>
                                <span>
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  {compactNum(commentsVal, isAr)}
                                </span>
                              </div>
                              <button
                                type="button"
                                className="u-social-icon-btn"
                                aria-label={isAr ? 'تفاصيل المنشور' : 'Post details'}
                                onClick={() => setPostDetail(row)}
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section className="u-social-card u-social-card--elevated">
                    <header className="u-social-card__head">
                      <strong>{isAr ? 'أفضل المنصات (المشاهدات)' : 'Top Platforms (Views)'}</strong>
                    </header>
                    <div className="u-social-donut-wrap">
                      <svg className="u-social-donut" viewBox="0 0 42 42" aria-hidden>
                        <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--border)" strokeWidth="5.2" />
                        {topPlatformRows.map((row, i) => {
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
                              strokeWidth="5.2"
                              strokeDasharray={dash}
                              strokeDashoffset={25 - donutOffset}
                            />
                          );
                          donutOffset += share;
                          return el;
                        })}
                        <text x="21" y="20" textAnchor="middle" fontSize="5.2" fontWeight="900" fill="currentColor">
                          {compactNum(totals.views, isAr)}
                        </text>
                        <text x="21" y="25.5" textAnchor="middle" fontSize="2.7" fontWeight="700" fill="var(--muted)">
                          {isAr ? 'إجمالي المشاهدات' : 'Total Views'}
                        </text>
                      </svg>
                      <div className="u-social-top-plats">
                        {topPlatformRows.map((row, i) => (
                          <div key={row.type} className="u-social-top-plat">
                            <span className="u-social-top-plat__name">
                              <i style={{ background: DONUT[i % DONUT.length] }} />
                              <SocialPlatformMark type={row.type} className="w-5 h-5 shrink-0" />
                              <strong>{platformName(row.type, isAr)}</strong>
                            </span>
                            <span className="u-social-top-plat__pct">{pct(row.views, donutTotal)}</span>
                            <span className="u-social-top-plat__num">{compactNum(row.views, isAr)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                </div>
              </>
            ) : null}

            {/* ===================== ACCOUNTS (IMAGE 2) ===================== */}
            {page === 'accounts' ? (
              <>
                <div className="u-social-hero">
                  <div className="u-social-hero__banner">
                    <div className="u-social-hero__text">
                      <h2>{isAr ? 'اربط حساباتك وأدرها من مكان واحد' : 'Connect & Manage Your Social Accounts'}</h2>
                      <p>
                        {isAr
                          ? 'اربط حساباتك، أنشئ المحتوى وجدول المنشورات، تابع الأداء، وطوّر متجرك عبر جميع المنصات.'
                          : 'Link your accounts, create and schedule posts, track performance, and grow your store across all platforms.'}
                      </p>
                    </div>
                    <div className="u-social-hero__stage" aria-hidden>
                      <div className="u-social-hero__orbit" />
                      <div className="u-social-hero__phone">
                        <span className="u-social-hero__notch" />
                        <span className="u-social-hero__emblem">
                          <Share2 className="w-5 h-5" />
                        </span>
                      </div>
                      <span className="u-social-orbit-icon is-p1"><SocialPlatformMark type="INSTAGRAM" className="w-8 h-8" /></span>
                      <span className="u-social-orbit-icon is-p2"><SocialPlatformMark type="TIKTOK" className="w-8 h-8" /></span>
                      <span className="u-social-orbit-icon is-p3"><SocialPlatformMark type="SNAPCHAT" className="w-8 h-8" /></span>
                      <span className="u-social-orbit-icon is-p4"><SocialPlatformMark type="TWITTER" className="w-7 h-7" /></span>
                      <span className="u-social-orbit-icon is-p5"><SocialPlatformMark type="YOUTUBE" className="w-7 h-7" /></span>
                      <span className="u-social-orbit-icon is-p6"><SocialPlatformMark type="FACEBOOK" className="w-8 h-8" /></span>
                      <span className="u-social-orbit-icon is-p7"><SocialPlatformMark type="LINKEDIN" className="w-7 h-7" /></span>
                      <span className="u-social-orbit-icon is-p8"><SocialPlatformMark type="PINTEREST" className="w-7 h-7" /></span>
                      <span className="u-social-orbit-icon is-p9"><SocialPlatformMark type="THREADS" className="w-7 h-7" /></span>
                      <span className="u-social-orbit-icon is-p10"><SocialPlatformMark type="TELEGRAM" className="w-7 h-7" /></span>
                    </div>
                  </div>

                  <section className="u-social-card u-social-card--elevated">
                    <header className="u-social-card__head">
                      <strong>{isAr ? 'حالة الربط' : 'Connection Status'}</strong>
                    </header>
                    <div className="u-social-status">
                      <svg viewBox="0 0 42 42" aria-hidden>
                        <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--border)" strokeWidth="4.8" />
                        <circle
                          cx="21"
                          cy="21"
                          r="15.9"
                          fill="none"
                          stroke="#14b8a6"
                          strokeWidth="4.8"
                          strokeLinecap="round"
                          strokeDasharray={`${showcaseCount ? (connectedCount / showcaseCount) * 100 : 0} ${100 - (showcaseCount ? (connectedCount / showcaseCount) * 100 : 0)}`}
                          strokeDashoffset="25"
                        />
                        <text x="21" y="20" textAnchor="middle" fontSize="5.4" fontWeight="900" fill="currentColor">
                          {connectedCount} / {showcaseCount}
                        </text>
                        <text x="21" y="25.5" textAnchor="middle" fontSize="2.9" fontWeight="700" fill="var(--muted)">
                          {isAr ? 'متصل' : 'Connected'}
                        </text>
                      </svg>
                      <div className="u-social-legend">
                        <span>
                          <i style={{ background: '#14b8a6' }} />
                          {isAr ? `متصل (${connectedCount})` : `Connected (${connectedCount})`}
                        </span>
                        <span>
                          <i style={{ background: 'var(--border)' }} />
                          {isAr ? `غير متصل (${notConnectedCount})` : `Not Connected (${notConnectedCount})`}
                        </span>
                      </div>
                    </div>
                  </section>
                </div>

                <div className="u-social-accounts-bar">
                  <ModernSegmentedTabs
                    items={accountTabItems}
                    value={accountFilter}
                    onChange={(val) => setAccountFilter(val)}
                    aria-label={isAr ? 'تصفية المنصات' : 'Filter platforms'}
                  />
                  <div className="u-social-accounts-bar__right">
                    <label className="u-social-search-box">
                      <Search className="w-4 h-4" />
                      <input
                        value={accountQuery}
                        onChange={(e) => setAccountQuery(e.target.value)}
                        placeholder={isAr ? 'بحث المنصات أو الحسابات...' : 'Search platforms or accounts...'}
                      />
                    </label>
                    <button
                      type="button"
                      className="unity-btn-primary u-social-cta"
                      onClick={() => document.getElementById('u-social-acc-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isAr ? 'ربط حساب' : 'Connect Account'}</span>
                    </button>
                  </div>
                </div>

                <div className="u-social-acc-grid" id="u-social-acc-grid">
                  {showcaseAccounts.map((acc) => {
                    const type = String(acc.type);
                    const locked = type === 'TWITTER' && !status?.twitter_unlocked;
                    return (
                      <article key={type} className={`u-social-acc-card ${acc.is_connected ? 'is-connected' : ''}`}>
                        <div className="u-social-acc-card__top">
                          <header>
                            <SocialPlatformMark type={type} className="w-9 h-9 shrink-0" />
                            <div className="min-w-0">
                              <strong>{platformName(type, isAr)}</strong>
                              <p>{platformHint(type, isAr)}</p>
                            </div>
                          </header>

                          <div className="u-social-acc-card__status">
                            <span className={`u-social-badge ${acc.is_connected ? 'is-on' : 'is-off'}`}>
                              {acc.is_connected ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  {isAr ? 'متصل (1)' : 'Connected (1)'}
                                </>
                              ) : (
                                <>
                                  <span className="u-social-dot" />
                                  {isAr ? 'غير متصل' : 'Not Connected'}
                                </>
                              )}
                            </span>
                            {acc.is_connected ? <ChevronDown className="w-3.5 h-3.5 u-social-muted-icon" aria-hidden /> : null}
                          </div>

                          {acc.is_connected ? (
                            <div className="u-social-acc-user">
                              <div className="u-social-acc-user__id">
                                {acc.avatar_url ? (
                                  <img src={acc.avatar_url} alt="" />
                                ) : (
                                  <span className="u-social-acc-user__fallback">
                                    <SocialPlatformMark type={type} className="w-4 h-4" />
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <strong>{acc.username || acc.display_name || (isAr ? 'حساب مربوط' : 'Linked account')}</strong>
                                  <span>{platformAccountKind(type, isAr)}</span>
                                </div>
                              </div>
                              <div className="u-social-acc-user__ops">
                                <button
                                  type="button"
                                  className="u-social-icon-btn"
                                  aria-label={isAr ? 'إعدادات الحساب' : 'Account settings'}
                                  onClick={() => setAccountSettings(acc)}
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  className="u-social-icon-btn"
                                  aria-label={isAr ? 'خيارات الحساب' : 'Account options'}
                                  onClick={() => setAccountSettings(acc)}
                                >
                                  <MoreHorizontal className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>

                        <div className="u-social-acc-card__foot">
                          {locked ? (
                            <button
                              type="button"
                              className="unity-btn-primary"
                              onClick={() => openProUpgrade(isAr ? 'ربط حساب إكس (تويتر)' : 'Connect X (Twitter)')}
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>{isAr ? `فتح احترافي · ${proPriceShort}` : `Unlock Pro · ${proPriceShort}`}</span>
                            </button>
                          ) : acc.is_connected ? (
                            <div className="u-social-acc-card__dual">
                              <button type="button" className="u-social-soft-btn" disabled={busy} onClick={() => void connect(type)}>
                                <Plus className="w-3.5 h-3.5" />
                                <span>{isAr ? 'إضافة حساب آخر' : 'Add Another Account'}</span>
                              </button>
                              <button
                                type="button"
                                className="u-social-link-danger"
                                disabled={busy}
                                onClick={() =>
                                  void disconnectBundleAccount(storeId, type)
                                    .then(() => loadStatus())
                                    .catch((e) => showFail(e, isAr ? 'تعذر الفصل' : 'Disconnect failed'))
                                }
                              >
                                {isAr ? 'فصل' : 'Disconnect'}
                              </button>
                            </div>
                          ) : (
                            <button type="button" className="unity-btn-primary" disabled={busy} onClick={() => void connect(type)}>
                              <Link2 className="w-3.5 h-3.5" />
                              <span>{isAr ? 'ربط الحساب' : 'Connect Account'}</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                <section className="u-social-feat-card">
                  <div className="u-social-feat-card__head">
                    <span className="u-social-feat-card__gear">
                      <Settings className="w-5 h-5" />
                    </span>
                    <strong>{isAr ? 'ميزات إدارة الحسابات' : 'Account Management Features'}</strong>
                  </div>
                  {(
                    [
                      {
                        Icon: Users,
                        title: isAr ? 'حسابات متعددة' : 'Multiple Accounts',
                        copy: isAr ? 'اربط أكثر من حساب لكل منصة عند دعم المزود.' : 'Link more than one account per platform.',
                      },
                      {
                        Icon: RefreshCw,
                        title: isAr ? 'إعادة الربط' : 'Reconnection',
                        copy: isAr ? 'أعد ربط الحسابات عند انتهاء صلاحية الوصول.' : 'Re-link accounts when access expires.',
                      },
                      {
                        Icon: Unlink,
                        title: isAr ? 'فصل الحساب' : 'Disconnect',
                        copy: isAr ? 'أزل أي حساب مربوط في أي وقت بسهولة.' : 'Remove a linked account anytime.',
                      },
                      {
                        Icon: ShieldCheck,
                        title: isAr ? 'الصلاحيات' : 'Permissions',
                        copy: isAr ? 'تحكم بمن يمكنه إنشاء وتعديل ونشر المحتوى.' : 'Control who can create, edit, and publish posts.',
                      },
                    ] as const
                  ).map(({ Icon, title, copy }) => (
                    <div key={title} className="u-social-feat-item">
                      <span className="u-social-feat-item__icon">
                        <Icon className="w-4 h-4" />
                      </span>
                      <div>
                        <strong>{title}</strong>
                        <p>{copy}</p>
                      </div>
                    </div>
                  ))}
                </section>
              </>
            ) : null}

            {/* ===================== SELECT PRODUCT FOR POST (IMAGE 4) ===================== */}
            {page === 'create' && createStep === 0 ? (
              <>
                <div className="u-social-steps" role="list">
                  {[
                    [1, isAr ? 'اختيار المنتج' : 'Select Product'],
                    [2, isAr ? 'تعديل المحتوى' : 'Edit Content'],
                    [3, isAr ? 'المنصات' : 'Platforms'],
                    [4, isAr ? 'الجدولة والنشر' : 'Schedule & Publish'],
                  ].map(([n, label]) => (
                    <button
                      key={String(n)}
                      type="button"
                      className={`u-social-step ${n === 1 ? 'is-on' : ''}`}
                      onClick={() => {
                        if (n === 2) setCreateStep(1);
                        if (n === 3) setCreateStep(2);
                        if (n === 4) setCreateStep(3);
                      }}
                    >
                      <b>{n}</b>
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <div className="u-social-pick">
                  <section className="u-social-card u-social-card--elevated u-social-pick__list">
                    <div className="u-social-pick-filters">
                      <label className="u-social-search-box">
                        <Search className="w-4 h-4" />
                        <input
                          value={productQuery}
                          onChange={(e) => {
                            setProductQuery(e.target.value);
                            setProductPage(1);
                          }}
                          placeholder={isAr ? 'بحث المنتجات...' : 'Search products...'}
                        />
                      </label>
                      <select
                        className="u-social-field"
                        value={productCat}
                        onChange={(e) => {
                          setProductCat(e.target.value);
                          setProductPage(1);
                        }}
                      >
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat === 'all' ? (isAr ? 'كل التصنيفات' : 'All Categories') : cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="u-social-prod-stack">
                      {pagedProducts.length === 0 ? (
                        <p className="u-social-muted u-social-empty-inline">{isAr ? 'لا توجد منتجات.' : 'No products found.'}</p>
                      ) : null}
                      {pagedProducts.map((product) => (
                        <button
                          key={product.id}
                          type="button"
                          className={`u-social-prod-card ${selectedProduct?.id === product.id ? 'is-on' : ''}`}
                          onClick={() => pickProduct(product)}
                        >
                          {product.image ? (
                            <img src={product.image} alt="" />
                          ) : (
                            <span className="u-social-prod-card__empty">
                              <Package className="w-5 h-5" />
                            </span>
                          )}
                          <div className="u-social-prod-card__info">
                            <strong>{productName(product, isAr)}</strong>
                            <div className="u-social-prod-card__sub">
                              <span className="u-social-prod-card__price">
                                {money(Number(product.discountedPrice ?? product.price ?? 0), isAr)}
                              </span>
                              <span className={`u-social-badge ${product.stock > 5 ? 'is-on' : product.stock > 0 ? 'is-warn' : 'is-bad'}`}>
                                {product.stock > 5
                                  ? isAr
                                    ? 'متوفر'
                                    : 'In Stock'
                                  : product.stock > 0
                                    ? isAr
                                      ? `مخزون منخفض (${product.stock})`
                                      : `Low Stock (${product.stock})`
                                    : isAr
                                      ? 'نفد المخزون'
                                      : 'Out of stock'}
                              </span>
                            </div>
                          </div>
                          <span className="u-social-radio" aria-hidden />
                        </button>
                      ))}
                    </div>

                    <div className="u-social-pager u-social-pager--center">
                      <button
                        type="button"
                        disabled={productPage <= 1}
                        onClick={() => setProductPage((p) => p - 1)}
                        aria-label={isAr ? 'السابق' : 'Previous'}
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      {Array.from({ length: productPages })
                        .slice(0, 6)
                        .map((_, i) => (
                          <button
                            key={i}
                            type="button"
                            className={productPage === i + 1 ? 'is-on' : ''}
                            onClick={() => setProductPage(i + 1)}
                          >
                            {i + 1}
                          </button>
                        ))}
                      <button
                        type="button"
                        disabled={productPage >= productPages}
                        onClick={() => setProductPage((p) => p + 1)}
                        aria-label={isAr ? 'التالي' : 'Next'}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </section>

                  <section className="u-social-card u-social-card--elevated u-social-workspace__composer">
                    <header className="u-social-card__head">
                      <strong>{isAr ? 'منشور من المنتج' : 'Post from Product'}</strong>
                    </header>
                    {selectedProduct ? (
                      <div className="u-social-selected-prod">
                        {selectedProduct.image ? (
                          <img src={selectedProduct.image} alt="" />
                        ) : (
                          <span className="u-social-prod-card__empty">
                            <Package className="w-5 h-5" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <strong>{productName(selectedProduct, isAr)}</strong>
                          <div className="u-social-prod-card__sub">
                            <span className="u-social-prod-card__price">
                              {money(Number(selectedProduct.discountedPrice ?? selectedProduct.price ?? 0), isAr)}
                            </span>
                            <span className={`u-social-badge ${selectedProduct.stock > 5 ? 'is-on' : selectedProduct.stock > 0 ? 'is-warn' : 'is-bad'}`}>
                              {selectedProduct.stock > 5
                                ? isAr
                                  ? 'متوفر'
                                  : 'In Stock'
                                : selectedProduct.stock > 0
                                  ? isAr
                                    ? 'مخزون منخفض'
                                    : 'Low Stock'
                                  : isAr
                                    ? 'نفد المخزون'
                                    : 'Out of stock'}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="u-social-muted">{isAr ? 'اختر منتجاً من القائمة لملء المنشور.' : 'Choose a product from the list to build your post.'}</p>
                    )}

                    <label className="u-social-field-label">{isAr ? 'محتوى المنشور' : 'Post Content'}</label>
                    <div className="u-social-editor-box">
                      <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        maxLength={2200}
                        placeholder={isAr ? 'اكتب وصفاً جذاباً للمنتج...' : 'Write engaging copy for this product...'}
                      />
                      <span className="u-social-editor-count">{text.length} / 2,200</span>
                    </div>

                    <label className="u-social-field-label">
                      {isAr ? `الوسائط (${previewMedia ? 1 : 0}/10)` : `Media (${previewMedia ? 1 : 0}/10)`}
                    </label>
                    <div className="u-social-media-row">
                      {previewMedia ? (
                        <div className="u-social-media-thumb">
                          {mediaLooksVideo ? <video src={previewMedia} /> : <img src={previewMedia} alt="" />}
                          <button
                            type="button"
                            className="u-social-media-thumb__rm"
                            aria-label={isAr ? 'إزالة الوسائط' : 'Remove media'}
                            onClick={() => setMediaUrl('')}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : null}
                      <button type="button" className="u-social-media-drop" onClick={() => setShowMediaInput((v) => !v)}>
                        <UploadCloud className="w-5 h-5" />
                        <strong>{isAr ? 'إضافة وسائط' : 'Add Media'}</strong>
                        <span>{isAr ? '(صورة أو فيديو)' : '(Photo or Video)'}</span>
                      </button>
                    </div>
                    {showMediaInput || !previewMedia ? (
                      <input
                        className="u-social-field"
                        value={mediaUrl}
                        onChange={(e) => setMediaUrl(e.target.value)}
                        placeholder={isAr ? 'رابط الصورة أو الفيديو الآمن' : 'Photo or video URL (HTTPS)'}
                        dir="ltr"
                      />
                    ) : null}
                  </section>

                  {renderPreviewCard(true)}
                </div>

                <div className="u-social-foot">
                  <span />
                  <div className="u-social-foot__right">
                    <button type="button" className="u-social-ghost" onClick={() => setCreateStep(1)}>
                      {isAr ? 'رجوع' : 'Back'}
                    </button>
                    <button
                      type="button"
                      className="unity-btn-primary u-social-cta"
                      disabled={!selectedProduct}
                      onClick={() => setCreateStep(1)}
                    >
                      <span>{isAr ? 'التالي: تعديل المحتوى' : 'Next: Edit Content'}</span>
                      <FlowArrow className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </>
            ) : null}

            {/* ===================== CREATE POST (IMAGE 3) ===================== */}
            {page === 'create' && createStep > 0 ? (
              <>
                <div className="u-social-steps" role="list">
                  {[
                    [1, isAr ? 'المحتوى' : 'Content'],
                    [2, isAr ? 'المنصات' : 'Platforms'],
                    [3, isAr ? 'الجدولة' : 'Schedule'],
                    [4, isAr ? 'المراجعة' : 'Review'],
                  ].map(([n, label]) => (
                    <button
                      key={String(n)}
                      type="button"
                      className={`u-social-step ${createStep === n ? 'is-on' : ''} ${createStep > Number(n) ? 'is-done' : ''}`}
                      onClick={() => setCreateStep(Number(n))}
                    >
                      <b>{n}</b>
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <div className="u-social-create">
                  <section className="u-social-card u-social-card--elevated u-social-workspace__composer">
                    {createStep === 1 ? (
                      <>
                        <label className="u-social-field-label">{isAr ? 'نوع المنشور' : 'Post Type'}</label>
                        <div className="u-social-type">
                          <button
                            type="button"
                            className={postKind === 'product' ? 'is-on' : ''}
                            onClick={() => {
                              setPostKind('product');
                              setLinkMode('product');
                              if (!selectedProduct) {
                                setCreateStep(0);
                                void loadProducts();
                              }
                            }}
                          >
                            <span className="u-social-type__icon">
                              <Package className="w-5 h-5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <strong>{isAr ? 'منشور منتج' : 'Product Post'}</strong>
                              <p>{isAr ? 'أنشئ منشوراً من منتج المتجر.' : 'Create a post from a store product.'}</p>
                            </div>
                            <span className="u-social-radio" aria-hidden />
                          </button>

                          <button
                            type="button"
                            className={postKind === 'custom' ? 'is-on' : ''}
                            onClick={() => {
                              setPostKind('custom');
                              setSelectedProduct(null);
                              setLinkMode('custom');
                            }}
                          >
                            <span className="u-social-type__icon">
                              <PenSquare className="w-5 h-5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <strong>{isAr ? 'منشور مخصص' : 'Custom Post'}</strong>
                              <p>{isAr ? 'أنشئ منشوراً جديداً بدون منتج.' : 'Create a new post without a product.'}</p>
                            </div>
                            <span className="u-social-radio" aria-hidden />
                          </button>
                        </div>

                        {postKind === 'product' ? (
                          <>
                            <label className="u-social-field-label">{isAr ? 'اختر المنتج' : 'Select Product'}</label>
                            <button
                              type="button"
                              className="u-social-product-picker-btn"
                              onClick={() => {
                                setCreateStep(0);
                                void loadProducts();
                              }}
                            >
                              {selectedProduct ? (
                                <>
                                  {selectedProduct.image ? (
                                    <img src={selectedProduct.image} alt="" />
                                  ) : (
                                    <span className="u-social-prod-card__empty">
                                      <Package className="w-4 h-4" />
                                    </span>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <strong>{productName(selectedProduct, isAr)}</strong>
                                    <div className="u-social-prod-card__sub">
                                      <span className="u-social-prod-card__price">
                                        {money(Number(selectedProduct.discountedPrice ?? selectedProduct.price ?? 0), isAr)}
                                      </span>
                                      <span className={`u-social-badge ${selectedProduct.stock > 5 ? 'is-on' : selectedProduct.stock > 0 ? 'is-warn' : 'is-bad'}`}>
                                        {selectedProduct.stock > 5
                                          ? isAr
                                            ? 'متوفر'
                                            : 'In Stock'
                                          : selectedProduct.stock > 0
                                            ? isAr
                                              ? 'مخزون منخفض'
                                              : 'Low Stock'
                                            : isAr
                                              ? 'نفد المخزون'
                                              : 'Out of stock'}
                                      </span>
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <span className="u-social-muted flex-1 text-start">
                                  {isAr ? 'اختر منتجاً من متجرك...' : 'Choose a product from your store...'}
                                </span>
                              )}
                              <ChevronDown className="w-4 h-4 u-social-muted-icon shrink-0" />
                            </button>
                          </>
                        ) : null}

                        <label className="u-social-field-label">{isAr ? 'محتوى المنشور' : 'Post Content'}</label>
                        <div className="u-social-editor-box">
                          <div className="u-social-editor-toolbar">
                            <button type="button" title={isAr ? 'عريض' : 'Bold'} onClick={() => insertFormat('**', '**')}>
                              <Bold className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" title={isAr ? 'مائل' : 'Italic'} onClick={() => insertFormat('_', '_')}>
                              <Italic className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" title={isAr ? 'تسطير' : 'Underline'} onClick={() => insertFormat('__', '__')}>
                              <Underline className="w-3.5 h-3.5" />
                            </button>
                            <span className="u-social-editor-sep" />
                            <button type="button" title={isAr ? 'محاذاة' : 'Align start'} onClick={() => insertFormat('\n')}>
                              <AlignLeft className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" title={isAr ? 'توسيط' : 'Align center'} onClick={() => insertFormat('\n✨ ')}>
                              <AlignCenter className="w-3.5 h-3.5" />
                            </button>
                            <span className="u-social-editor-sep" />
                            <button type="button" title={isAr ? 'إدراج رابط' : 'Insert link'} onClick={() => setLinkMode('custom')}>
                              <Link2 className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" title={isAr ? 'قائمة نقطية' : 'Bullet list'} onClick={() => insertFormat('\n• ')}>
                              <List className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            ref={composerRef}
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            maxLength={2200}
                            placeholder={isAr ? 'اكتب نص المنشور هنا...' : 'Write your social media post content...'}
                          />
                          <span className="u-social-editor-count">{text.length} / 2,200</span>
                        </div>

                        <div className="u-social-action-pills">
                          <button type="button" className={showMediaInput ? 'is-on' : ''} onClick={() => setShowMediaInput((v) => !v)}>
                            <ImagePlus className="w-3.5 h-3.5" />
                            <span>{isAr ? 'إضافة وسائط' : 'Add Media'}</span>
                          </button>
                          <button type="button" className="is-on" onClick={addHashtag}>
                            <Hash className="w-3.5 h-3.5" />
                            <span>{isAr ? 'وسوم' : 'Hashtags'}</span>
                          </button>
                          <button type="button" onClick={() => setLinkMode('custom')}>
                            <Link2 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'إضافة رابط' : 'Add Link'}</span>
                          </button>
                          <button type="button" className={showEmojiBar ? 'is-on' : ''} onClick={() => setShowEmojiBar((v) => !v)}>
                            <Smile className="w-3.5 h-3.5" />
                            <span>{isAr ? 'رموز' : 'Emojis'}</span>
                          </button>
                          <button type="button" onClick={() => void openPage('ai')}>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{isAr ? 'كتابة ذكية' : 'AI Write'}</span>
                          </button>
                        </div>

                        {showEmojiBar ? (
                          <div className="u-social-emoji-strip">
                            {QUICK_EMOJIS.map((emoji) => (
                              <button key={emoji} type="button" onClick={() => insertFormat(emoji)}>
                                {emoji}
                              </button>
                            ))}
                          </div>
                        ) : null}

                        <div className="u-social-subblock">
                          <span className="u-social-subblock__label">
                            {isAr ? `الوسوم (${hashes.length}/30)` : `Hashtags (${hashes.length}/30)`}
                          </span>
                          <div className="u-social-hash-bar">
                            <div className="u-social-chips">
                              {hashes.map((tag) => (
                                <span key={tag}>
                                  #{tag}
                                  <button
                                    type="button"
                                    aria-label={isAr ? 'حذف الوسم' : 'Remove hashtag'}
                                    onClick={() => setHashes((prev) => prev.filter((item) => item !== tag))}
                                  >
                                    ×
                                  </button>
                                </span>
                              ))}
                            </div>
                            <input
                              className="u-social-hash-input"
                              value={hashDraft}
                              onChange={(e) => setHashDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ',') {
                                  e.preventDefault();
                                  addHashtag();
                                }
                              }}
                              placeholder={isAr ? 'أضف وسماً واضغط إدخال...' : 'Add hashtag...'}
                            />
                          </div>
                        </div>

                        <div className="u-social-subblock">
                          <span className="u-social-subblock__label">{isAr ? 'الرابط' : 'Link'}</span>
                          <div className="u-social-link-bar">
                            <button
                              type="button"
                              className={`u-social-link-mode ${linkMode === 'product' ? 'is-on' : ''}`}
                              onClick={() => setLinkMode('product')}
                            >
                              <span className="u-social-radio-sm" />
                              <span>{isAr ? 'رابط المنتج' : 'Product Link'}</span>
                            </button>
                            <div className="u-social-link-input-wrap">
                              <Link2 className="w-3.5 h-3.5 u-social-muted-icon shrink-0" />
                              <input
                                dir="ltr"
                                value={linkMode === 'product' ? productLinkUrl : customLink}
                                readOnly={linkMode === 'product'}
                                onChange={(e) => setCustomLink(e.target.value)}
                                placeholder={
                                  linkMode === 'product'
                                    ? isAr
                                      ? 'اختر منتجاً لتوليد الرابط'
                                      : 'Select a product to generate link'
                                    : 'https://...'
                                }
                              />
                              {activeLinkUrl ? (
                                <button
                                  type="button"
                                  className="u-social-icon-btn"
                                  aria-label={isAr ? 'نسخ الرابط' : 'Copy link'}
                                  onClick={() =>
                                    void navigator.clipboard
                                      .writeText(activeLinkUrl)
                                      .then(() => toast(isAr ? 'تم نسخ الرابط' : 'Link copied', 'success'))
                                  }
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              ) : null}
                            </div>
                            <button
                              type="button"
                              className={`u-social-link-mode ${linkMode === 'custom' ? 'is-on' : ''}`}
                              onClick={() => setLinkMode('custom')}
                            >
                              <span className="u-social-radio-sm" />
                              <span>{isAr ? 'رابط مخصص' : 'Custom Link'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="u-social-subblock">
                          <span className="u-social-subblock__label">
                            {isAr ? `الوسائط (${previewMedia ? 1 : 0}/10)` : `Media (${previewMedia ? 1 : 0}/10)`}
                          </span>
                          <div className="u-social-media-row">
                            {previewMedia ? (
                              <div className="u-social-media-thumb">
                                {mediaLooksVideo ? <video src={previewMedia} /> : <img src={previewMedia} alt="" />}
                                <button
                                  type="button"
                                  className="u-social-media-thumb__rm"
                                  aria-label={isAr ? 'إزالة الوسائط' : 'Remove media'}
                                  onClick={() => setMediaUrl('')}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : null}
                            <button type="button" className="u-social-media-drop" onClick={() => setShowMediaInput((v) => !v)}>
                              <UploadCloud className="w-5 h-5" />
                              <strong>{isAr ? 'إضافة وسائط' : 'Add Media'}</strong>
                              <span>{isAr ? '(صورة أو فيديو)' : '(Photo or Video)'}</span>
                            </button>
                            <div className="u-social-media-specs">
                              <span>{isAr ? 'الصيغ: صورة أو فيديو' : 'Supported: JPG, PNG, MP4, MOV'}</span>
                              <span>{isAr ? 'الحد الأقصى: ١٠٠ ميجابايت' : 'Max size: 100 MB'}</span>
                              <span>{isAr ? 'حتى ١٠ ملفات' : 'Up to 10 files'}</span>
                            </div>
                          </div>
                          {showMediaInput ? (
                            <input
                              className="u-social-field"
                              value={mediaUrl}
                              onChange={(e) => setMediaUrl(e.target.value)}
                              placeholder={isAr ? 'أدخل رابط الصورة أو الفيديو الآمن' : 'Enter photo or video URL (HTTPS)'}
                              dir="ltr"
                            />
                          ) : null}
                        </div>
                      </>
                    ) : null}

                    {createStep === 2 ? (
                      <>
                        <header className="u-social-card__head">
                          <strong>{isAr ? 'اختر المنصات المتصلة للنشر' : 'Choose Connected Platforms'}</strong>
                        </header>
                        {connected.length === 0 ? (
                          <div className="u-social-empty-box">
                            <p className="u-social-muted">{isAr ? 'لا توجد قناة متصلة بعد.' : 'No connected channels yet.'}</p>
                            <button type="button" className="unity-btn-primary" onClick={() => void openPage('accounts')}>
                              <Link2 className="w-3.5 h-3.5" />
                              <span>{isAr ? 'ربط حساب الآن' : 'Connect an account'}</span>
                            </button>
                          </div>
                        ) : (
                          <div className="u-social-acc-list">
                            {connected.map((acc) => (
                              <label key={acc.type} className="u-social-plat-row">
                                <input
                                  type="checkbox"
                                  checked={picked.includes(String(acc.type))}
                                  onChange={(e) =>
                                    setPicked((prev) =>
                                      e.target.checked ? [...prev, String(acc.type)] : prev.filter((x) => x !== acc.type),
                                    )
                                  }
                                />
                                <SocialPlatformMark type={String(acc.type)} className="w-7 h-7 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <strong>{platformName(String(acc.type), isAr)}</strong>
                                  <span className="u-social-muted">{acc.username || acc.display_name || ''}</span>
                                </div>
                              </label>
                            ))}
                          </div>
                        )}
                      </>
                    ) : null}

                    {createStep === 3 ? (
                      <>
                        <header className="u-social-card__head">
                          <strong>{isAr ? 'جدولة النشر' : 'Schedule Publication'}</strong>
                        </header>
                        <label className="u-social-field-label">{isAr ? 'تاريخ ووقت النشر' : 'Date & Time'}</label>
                        <input className="u-social-field" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
                        <p className="u-social-muted">
                          {isAr
                            ? 'اترك الوقت فارغاً للنشر فوراً عبر الواجهة الحقيقية، أو اختر موعداً للجدولة.'
                            : 'Leave the time empty to publish immediately through the live API, or pick a date to schedule.'}
                        </p>
                      </>
                    ) : null}

                    {createStep === 4 ? (
                      <>
                        <header className="u-social-card__head">
                          <strong>{isAr ? 'مراجعة المنشور قبل الإرسال' : 'Review Before Sending'}</strong>
                        </header>
                        <div className="u-social-review-box">
                          <span className="u-social-field-label">{isAr ? 'النص النهائي' : 'Final Copy'}</span>
                          <p>{composedText() || (isAr ? 'لا يوجد نص بعد.' : 'No text yet.')}</p>
                        </div>
                        <div className="u-social-review-box">
                          <span className="u-social-field-label">{isAr ? 'المنصات المختارة' : 'Selected Platforms'}</span>
                          <div className="u-social-tools">
                            {picked.length === 0 ? (
                              <span className="u-social-muted">{isAr ? 'لم تُختر منصة بعد.' : 'No platforms selected yet.'}</span>
                            ) : (
                              picked.map((type) => (
                                <span key={type} className="u-social-badge is-on">
                                  {platformName(type, isAr)}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="unity-btn-primary u-social-cta"
                          disabled={busy || !composedText() || picked.length === 0}
                          onClick={() => submitPost('SCHEDULED', when ? new Date(when).toISOString() : undefined)}
                        >
                          <Send className="w-4 h-4" />
                          <span>{when ? (isAr ? 'تأكيد الجدولة' : 'Confirm Schedule') : isAr ? 'نشر الآن' : 'Publish Now'}</span>
                        </button>
                      </>
                    ) : null}
                  </section>

                  <section className="u-social-card u-social-card--elevated u-social-custom-col">
                    <header className="u-social-card__head">
                      <strong>{isAr ? 'تخصيص حسب المنصة' : 'Customize by Platform'}</strong>
                    </header>
                    <label className="u-social-switch-row">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={sameContent}
                        className={`u-social-switch ${sameContent ? 'is-on' : ''}`}
                        onClick={() => setSameContent((v) => !v)}
                      >
                        <span />
                      </button>
                      <span>{isAr ? 'استخدام نفس المحتوى لكل المنصات' : 'Use the same content for all platforms'}</span>
                    </label>
                    <div className="u-social-plat-list">
                      {COMPOSER_PLATFORMS.map((type) => {
                        const acc = accountMap.get(type);
                        const on = Boolean(acc?.is_connected);
                        const checked = picked.includes(type);
                        return (
                          <div key={type} className={`u-social-plat-row ${!on ? 'is-off' : ''}`}>
                            <label className="u-social-plat-row__left">
                              <input
                                type="checkbox"
                                disabled={!on}
                                checked={checked}
                                onChange={(e) =>
                                  setPicked((prev) => (e.target.checked ? [...prev, type] : prev.filter((x) => x !== type)))
                                }
                              />
                              <SocialPlatformMark type={type} className="w-7 h-7 shrink-0" />
                              <div className="min-w-0">
                                <strong>{platformName(type, isAr)}</strong>
                                {!on ? <span className="u-social-muted">{isAr ? 'غير متصل' : 'Not Connected'}</span> : null}
                              </div>
                            </label>
                            <button
                              type="button"
                              className="u-social-customize-pill"
                              onClick={() => {
                                if (PREVIEW_PLATFORMS.includes(type as (typeof PREVIEW_PLATFORMS)[number])) {
                                  setPreviewPlatform(type);
                                }
                                if (!on) {
                                  setAlert({
                                    title: platformName(type, isAr),
                                    message: isAr
                                      ? 'اربط هذا الحساب أولاً من صفحة الحسابات لتتمكن من النشر عليه.'
                                      : 'Connect this account first from Accounts to publish to it.',
                                  });
                                } else {
                                  setSameContent(false);
                                }
                              }}
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                              <span>{isAr ? 'تخصيص' : 'Customize'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    {!sameContent ? (
                      <p className="u-social-muted u-social-custom-note">
                        {isAr
                          ? 'النص الحالي يُرسل كما هو. التخصيص المنفصل لكل منصة غير متاح في الواجهة الحالية.'
                          : 'The current text is sent as-is. Per-platform copy overrides are not supported on the current API.'}
                      </p>
                    ) : null}
                  </section>

                  {renderPreviewCard(false)}
                </div>

                <div className="u-social-foot">
                  <button
                    type="button"
                    className="u-social-ghost"
                    disabled={busy || !composedText() || picked.length === 0}
                    onClick={() => submitPost('DRAFT')}
                  >
                    <FileText className="w-4 h-4" />
                    <span>{isAr ? 'حفظ كمسودة' : 'Save as Draft'}</span>
                  </button>
                  <div className="u-social-foot__right">
                    <button
                      type="button"
                      className="u-social-ghost"
                      onClick={() => setCreateStep((s) => (s <= 1 ? (postKind === 'product' ? 0 : 1) : s - 1))}
                    >
                      {isAr ? 'رجوع' : 'Back'}
                    </button>
                    {createStep < 4 ? (
                      <button type="button" className="unity-btn-primary u-social-cta" onClick={() => setCreateStep((s) => s + 1)}>
                        <span>
                          {createStep === 1
                            ? isAr
                              ? 'التالي: المنصات'
                              : 'Next: Platforms'
                            : createStep === 2
                              ? isAr
                                ? 'التالي: الجدولة'
                                : 'Next: Schedule'
                              : isAr
                                ? 'التالي: المراجعة'
                                : 'Next: Review'}
                        </span>
                        <FlowArrow className="w-4 h-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              </>
            ) : null}

            {/* ===================== POSTS (IMAGES 5 & 6) ===================== */}
            {page === 'posts' ? (
              <>
                <div className="u-social-posts-top">
                  <ModernSegmentedTabs
                    items={postStatusTabItems}
                    value={postFilter}
                    onChange={(val) => {
                      setPostFilter(val);
                      setListPage(1);
                    }}
                    aria-label={isAr ? 'حالة المنشورات' : 'Post status filter'}
                  />
                  <button type="button" className="unity-btn-primary u-social-cta" onClick={() => void openPage('create')}>
                    <Plus className="w-4 h-4" />
                    <span>{isAr ? 'إنشاء منشور' : 'Create Post'}</span>
                  </button>
                </div>

                <div className="u-social-posts">
                  <section className="u-social-card u-social-card--elevated u-social-posts-main">
                    <div className="u-social-posts-filters">
                      <label className="u-social-search-box">
                        <Search className="w-4 h-4" />
                        <input
                          value={postQuery}
                          onChange={(e) => {
                            setPostQuery(e.target.value);
                            setListPage(1);
                          }}
                          placeholder={isAr ? 'بحث المنشورات...' : 'Search posts...'}
                        />
                      </label>
                      <select
                        className="u-social-field"
                        value={postPlatform}
                        onChange={(e) => {
                          setPostPlatform(e.target.value);
                          setListPage(1);
                        }}
                      >
                        <option value="all">{isAr ? 'كل المنصات' : 'All Platforms'}</option>
                        {BUNDLE_PLATFORMS.map((p) => (
                          <option key={p} value={p}>
                            {platformName(p, isAr)}
                          </option>
                        ))}
                      </select>
                      <select
                        className="u-social-field"
                        value={postTypeFilter}
                        onChange={(e) => {
                          setPostTypeFilter(e.target.value as 'all' | 'product' | 'custom');
                          setListPage(1);
                        }}
                      >
                        <option value="all">{isAr ? 'كل الأنواع' : 'All Post Types'}</option>
                        <option value="product">{isAr ? 'منشور منتج' : 'Product Post'}</option>
                        <option value="custom">{isAr ? 'منشور مخصص' : 'Custom Post'}</option>
                      </select>
                      <div className="u-social-date-pill">
                        <CalendarDays className="w-4 h-4" />
                        <span>
                          {selectedCalDay !== null
                            ? new Date(monthCursor.getFullYear(), monthCursor.getMonth(), selectedCalDay).toLocaleDateString(
                                isAr ? 'ar' : 'en',
                                { month: 'short', day: 'numeric', year: 'numeric' },
                              )
                            : monthRangeLabel}
                        </span>
                        {selectedCalDay !== null ? (
                          <button
                            type="button"
                            className="u-social-date-pill__clear"
                            aria-label={isAr ? 'مسح التاريخ' : 'Clear date'}
                            onClick={() => setSelectedCalDay(null)}
                          >
                            ×
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="u-social-workspace__table">
                      <table>
                        <thead>
                          <tr>
                            <th className="u-social-col-chk">
                              <input
                                type="checkbox"
                                aria-label={isAr ? 'تحديد الكل' : 'Select all'}
                                checked={pagedPosts.length > 0 && pagedPosts.every((r) => selectedPostIds.includes(String(r.id || postTitle(r, isAr))))}
                                onChange={(e) => {
                                  const ids = pagedPosts.map((r) => String(r.id || postTitle(r, isAr)));
                                  setSelectedPostIds(e.target.checked ? ids : []);
                                }}
                              />
                            </th>
                            <th>{isAr ? 'المنشور' : 'Post'}</th>
                            <th>{isAr ? 'المنصات' : 'Platforms'}</th>
                            <th>{isAr ? 'الحالة' : 'Status'}</th>
                            <th>{isAr ? 'وقت الجدولة' : 'Scheduled Time'}</th>
                            <th>{isAr ? 'الأداء' : 'Performance'}</th>
                            <th className="u-social-col-act" />
                          </tr>
                        </thead>
                        <tbody>
                          {pagedPosts.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="u-social-table-empty">
                                {isAr ? 'لا توجد منشورات مطابقة.' : 'No matching posts found.'}
                              </td>
                            </tr>
                          ) : (
                            pagedPosts.map((row) => {
                              const rowId = String(row.id || postTitle(row, isAr));
                              const st = postStatusMeta(postStatus(row), isAr);
                              const plats = postPlatforms(row);
                              const thumb = postThumb(row);
                              const isProd = postIsProduct(row);
                              const dateParts = fmtDateParts(String(row.postDate || row.createdAt || ''));
                              const isPub = ['PUBLISHED', 'POSTED', 'SUCCESS', 'SENT'].includes(postStatus(row));
                              const viewsVal = numFrom(row, /view|impression|reach/i);
                              const likesVal = numFrom(row, /like/i);
                              const commentsVal = numFrom(row, /comment/i);
                              return (
                                <tr key={rowId}>
                                  <td className="u-social-col-chk">
                                    <input
                                      type="checkbox"
                                      checked={selectedPostIds.includes(rowId)}
                                      onChange={(e) =>
                                        setSelectedPostIds((prev) =>
                                          e.target.checked ? [...prev, rowId] : prev.filter((id) => id !== rowId),
                                        )
                                      }
                                    />
                                  </td>
                                  <td>
                                    <div className="u-social-table-post">
                                      <div className="u-social-table-post__thumb">
                                        {thumb ? (
                                          <img src={thumb} alt="" />
                                        ) : (
                                          <span className="u-social-recent__placeholder">
                                            {isProd ? <Package className="w-4 h-4" /> : <PenSquare className="w-4 h-4" />}
                                          </span>
                                        )}
                                      </div>
                                      <div className="min-w-0">
                                        <strong>{postTitle(row, isAr)}</strong>
                                        <span className={`u-social-kind-tag ${isProd ? 'is-prod' : ''}`}>
                                          {isProd ? <Package className="w-3 h-3" /> : <PenSquare className="w-3 h-3" />}
                                          {isProd ? (isAr ? 'منشور منتج' : 'Product Post') : isAr ? 'منشور مخصص' : 'Custom Post'}
                                        </span>
                                      </div>
                                    </div>
                                  </td>
                                  <td>
                                    <div className="u-social-plat-cluster">
                                      {plats.slice(0, 3).map((type) => (
                                        <SocialPlatformMark key={type} type={type} className="w-5 h-5" />
                                      ))}
                                      {plats.length > 3 ? <span className="u-social-plat-more">+{plats.length - 3}</span> : null}
                                    </div>
                                  </td>
                                  <td>
                                    <span className={`u-social-badge is-${st.tone}`}>
                                      {st.tone === 'on' ? <Check className="w-3 h-3" /> : null}
                                      {st.tone === 'info' ? <CalendarDays className="w-3 h-3" /> : null}
                                      {st.tone === 'off' ? <FileText className="w-3 h-3" /> : null}
                                      {st.tone === 'bad' ? <X className="w-3 h-3" /> : null}
                                      {st.label}
                                    </span>
                                  </td>
                                  <td>
                                    <div className="u-social-time-cell">
                                      <strong>{dateParts.date}</strong>
                                      {dateParts.time ? <span>{dateParts.time}</span> : null}
                                    </div>
                                  </td>
                                  <td>
                                    {isPub ? (
                                      <div className="u-social-perf-cell">
                                        <span>
                                          <Eye className="w-3.5 h-3.5" />
                                          {compactNum(viewsVal, isAr)}
                                        </span>
                                        <span>
                                          <Heart className="w-3.5 h-3.5" />
                                          {compactNum(likesVal, isAr)}
                                        </span>
                                        <span>
                                          <MessageCircle className="w-3.5 h-3.5" />
                                          {compactNum(commentsVal, isAr)}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="u-social-muted">—</span>
                                    )}
                                  </td>
                                  <td className="u-social-col-act">
                                    <button
                                      type="button"
                                      className="u-social-icon-btn"
                                      aria-label={isAr ? 'خيارات المنشور' : 'Post actions'}
                                      onClick={() => setPostDetail(row)}
                                    >
                                      <MoreHorizontal className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="u-social-pager">
                      <span className="u-social-muted">
                        {isAr
                          ? `عرض ${showingStart}–${showingEnd} من ${filteredPosts.length} منشور`
                          : `Showing ${showingStart}–${showingEnd} of ${filteredPosts.length} posts`}
                      </span>
                      <div className="u-social-tools">
                        <button
                          type="button"
                          disabled={listPage <= 1}
                          onClick={() => setListPage((p) => p - 1)}
                          aria-label={isAr ? 'السابق' : 'Previous'}
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        {Array.from({ length: postPages })
                          .slice(0, 6)
                          .map((_, i) => (
                            <button key={i} type="button" className={listPage === i + 1 ? 'is-on' : ''} onClick={() => setListPage(i + 1)}>
                              {i + 1}
                            </button>
                          ))}
                        <button
                          type="button"
                          disabled={listPage >= postPages}
                          onClick={() => setListPage((p) => p + 1)}
                          aria-label={isAr ? 'التالي' : 'Next'}
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </section>

                  <aside className="u-social-posts-side">
                    <section className="u-social-card u-social-card--elevated">
                      <header className="u-social-card__head">
                        <strong>{isAr ? 'تقويم المحتوى' : 'Content Calendar'}</strong>
                      </header>
                      <div className="u-social-mini-cal-nav">
                        <button
                          type="button"
                          className="u-social-icon-btn"
                          aria-label={isAr ? 'الشهر السابق' : 'Previous month'}
                          onClick={() => {
                            setSelectedCalDay(null);
                            setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1));
                          }}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <strong>{monthCursor.toLocaleString(isAr ? 'ar' : 'en', { month: 'short', year: 'numeric' })}</strong>
                        <button
                          type="button"
                          className="u-social-icon-btn"
                          aria-label={isAr ? 'الشهر التالي' : 'Next month'}
                          onClick={() => {
                            setSelectedCalDay(null);
                            setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1));
                          }}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="u-social-mini-cal">
                        {week.map((d) => (
                          <span key={d}>{d}</span>
                        ))}
                        {Array.from({ length: lead }).map((_, i) => (
                          <span key={`e-${i}`} />
                        ))}
                        {Array.from({ length: monthDays }).map((_, i) => {
                          const day = i + 1;
                          const isToday =
                            today.getFullYear() === monthCursor.getFullYear() &&
                            today.getMonth() === monthCursor.getMonth() &&
                            today.getDate() === day;
                          const hit = posts.some((row) => {
                            const date = postWhen(row);
                            return (
                              date &&
                              date.getFullYear() === monthCursor.getFullYear() &&
                              date.getMonth() === monthCursor.getMonth() &&
                              date.getDate() === day
                            );
                          });
                          const selected = selectedCalDay === day;
                          return (
                            <button
                              key={day}
                              type="button"
                              className={`u-social-mini-cal__day ${selected ? 'is-selected' : isToday ? 'is-today' : hit ? 'is-hit' : ''}`}
                              onClick={() => {
                                setSelectedCalDay((prev) => (prev === day ? null : day));
                                setListPage(1);
                              }}
                            >
                              {day}
                              {hit ? <i aria-hidden /> : null}
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <section className="u-social-card u-social-card--elevated">
                      <header className="u-social-card__head">
                        <strong>{isAr ? 'ملخص المنشورات' : 'Posts Overview'}</strong>
                      </header>
                      <div className="u-social-donut-wrap u-social-donut-wrap--compact">
                        <svg className="u-social-donut" viewBox="0 0 42 42" aria-hidden>
                          <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--border)" strokeWidth="5.4" />
                          {postsDonutSegments.map((seg) => (
                            <circle
                              key={seg.key}
                              cx="21"
                              cy="21"
                              r="15.9"
                              fill="none"
                              stroke={seg.color}
                              strokeWidth="5.4"
                              strokeDasharray={`${seg.share} ${100 - seg.share}`}
                              strokeDashoffset={25 - seg.offset}
                            />
                          ))}
                          <text x="21" y="20" textAnchor="middle" fontSize="6" fontWeight="900" fill="currentColor">
                            {posts.length}
                          </text>
                          <text x="21" y="25.5" textAnchor="middle" fontSize="2.7" fontWeight="700" fill="var(--muted)">
                            {isAr ? 'إجمالي المنشورات' : 'Total Posts'}
                          </text>
                        </svg>
                        <div className="u-social-overview-legend">
                          <div>
                            <span>
                              <i style={{ background: '#10b981' }} />
                              {isAr ? 'منشور' : 'Published'}
                            </span>
                            <strong>{publishedPosts.length}</strong>
                            <em>{pct(publishedPosts.length, posts.length)}</em>
                          </div>
                          <div>
                            <span>
                              <i style={{ background: '#3b82f6' }} />
                              {isAr ? 'مجدول' : 'Scheduled'}
                            </span>
                            <strong>{scheduledPosts.length}</strong>
                            <em>{pct(scheduledPosts.length, posts.length)}</em>
                          </div>
                          <div>
                            <span>
                              <i style={{ background: '#94a3b8' }} />
                              {isAr ? 'مسودات' : 'Drafts'}
                            </span>
                            <strong>{draftPosts.length}</strong>
                            <em>{pct(draftPosts.length, posts.length)}</em>
                          </div>
                        </div>
                      </div>
                    </section>
                  </aside>
                </div>
              </>
            ) : null}

            {/* ===================== ORDER TRACKING ===================== */}
            {page === 'tracking' ? (
              <>
                <div className="u-social-track-kpis">
                  {[
                    [isAr ? 'إجمالي الطلبات' : 'Total Orders', String(utmOrders), ShoppingBag, 'teal'],
                    [isAr ? 'إجمالي المبيعات' : 'Total Sales', money(utmSales, isAr), Wallet, 'aqua'],
                    [isAr ? 'معدل التحويل' : 'Conversion Rate', pct(utmOrders, utmClicks), Target, 'rose'],
                    [isAr ? 'أفضل منصة' : 'Top Platform', utmByPlatform[0] ? utmByPlatform[0][0] : isAr ? 'لا يوجد' : 'None', BarChart3, 'sky'],
                  ].map(([label, value, Icon, tone]) => (
                    <article key={String(label)} className="u-social-kpi">
                      <span className={`u-social-kpi__icon is-${String(tone)}`}>
                        {React.createElement(Icon as typeof Send, { className: 'w-5 h-5' })}
                      </span>
                      <div className="u-social-kpi__main">
                        <span className="u-social-kpi__label">{label as string}</span>
                        <strong className="u-social-kpi__val">{value as string}</strong>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="u-social-track-split">
                  <section className="u-social-card u-social-card--elevated">
                    <header className="u-social-card__head">
                      <strong>{isAr ? 'الطلبات حسب المنصة' : 'Orders by Platform'}</strong>
                    </header>
                    {utmByPlatform.length === 0 ? <p className="u-social-muted">{isAr ? 'لا توجد روابط تتبع.' : 'No records found.'}</p> : null}
                    <div className="u-social-track-charts">
                      <div className="u-social-donut-wrap">
                        <svg className="u-social-donut" viewBox="0 0 42 42" aria-hidden>
                          <circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--border)" strokeWidth="5.4" />
                          {utmByPlatform.map(([key, row], i) => {
                            const share = utmOrders ? (row.orders / utmOrders) * 100 : 0;
                            const offset = utmByPlatform
                              .slice(0, i)
                              .reduce((sum, [, prev]) => sum + (utmOrders ? (prev.orders / utmOrders) * 100 : 0), 0);
                            return (
                              <circle
                                key={key}
                                cx="21"
                                cy="21"
                                r="15.9"
                                fill="none"
                                stroke={DONUT[i % DONUT.length]}
                                strokeWidth="5.4"
                                strokeDasharray={`${share} ${100 - share}`}
                                strokeDashoffset={25 - offset}
                              />
                            );
                          })}
                          <text x="21" y="20" textAnchor="middle" fontSize="5.4" fontWeight="900" fill="currentColor">
                            {utmOrders}
                          </text>
                          <text x="21" y="25.5" textAnchor="middle" fontSize="3" fill="var(--muted)">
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
                  <div className="u-social-posts-side">
                    <section className="u-social-card u-social-card--elevated">
                      <header className="u-social-card__head">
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
                    <section className="u-social-card u-social-card--elevated">
                      <header className="u-social-card__head">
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
                <section className="u-social-card u-social-card--elevated">
                  <div className="u-social-filters">
                    <button type="button" className="unity-btn-primary u-social-cta" onClick={() => setUtmOpen(true)}>
                      <Plus className="w-4 h-4" />
                      <span>{isAr ? 'إنشاء رابط تتبع' : 'Create Tracking Link'}</span>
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
                            <td colSpan={6} className="u-social-table-empty">
                              {isAr ? 'لا توجد سجلات.' : 'No records found.'}
                            </td>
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

            {/* ===================== CALENDAR ===================== */}
            {page === 'calendar' ? (
              <div className="u-social-cal u-social-card--elevated">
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
                {calView === 'week' ? (
                  <div className="u-social-cal__grid">
                    {Array.from({ length: 7 }).map((_, idx) => {
                      const d = new Date(monthCursor);
                      d.setDate(monthCursor.getDate() - monthCursor.getDay() + idx);
                      const hits = posts.filter((row) => {
                        const date = postWhen(row);
                        return date && date.getFullYear() === d.getFullYear() && date.getMonth() === d.getMonth() && date.getDate() === d.getDate();
                      });
                      return (
                        <div key={idx} className="u-social-cal__cell">
                          <span className="u-social-muted">{week[idx]} {d.getDate()}</span>
                          {hits.length === 0 ? <span className="u-social-muted">—</span> : null}
                          {hits.map((row) => (
                            <em key={String(row.id || row.title)}>{postTitle(row, isAr)}</em>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {calView === 'day' ? (
                  <div className="u-social-workspace__list">
                    {(() => {
                      const hits = posts.filter((row) => {
                        const date = postWhen(row);
                        return (
                          date &&
                          date.getFullYear() === monthCursor.getFullYear() &&
                          date.getMonth() === monthCursor.getMonth() &&
                          date.getDate() === monthCursor.getDate()
                        );
                      });
                      if (hits.length === 0) {
                        return <p className="u-social-muted">{isAr ? 'لا توجد منشورات في هذا اليوم.' : 'No posts scheduled for this day.'}</p>;
                      }
                      return hits.map((row) => (
                        <article key={String(row.id || postTitle(row, isAr))}>
                          <strong>{postTitle(row, isAr)}</strong>
                          <span className="u-social-muted">{fmtWhen(String(row.postDate || row.createdAt || ''))}</span>
                        </article>
                      ));
                    })()}
                  </div>
                ) : null}
                {posts.length === 0 && calView === 'month' ? <p>{isAr ? 'لا توجد منشورات في التقويم.' : 'No calendar posts yet.'}</p> : null}
              </div>
            ) : null}

            {/* ===================== COMMENTS ===================== */}
            {page === 'comments' ? (
              <div className="u-social-workspace__split">
                <form
                  className="u-social-workspace__composer u-social-card--elevated"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void importBundleComments(storeId, commentPostId, commentType)
                      .then(() => fetchBundleComments(storeId, commentPostId))
                      .then((res) => setComments(itemsOf(res)))
                      .catch((err) => showFail(err, isAr ? 'تعذر جلب التعليقات' : 'Import failed'));
                  }}
                >
                  <header className="u-social-card__head">
                    <strong>{isAr ? 'جلب والرد على التعليقات' : 'Import & Reply to Comments'}</strong>
                    <span className="u-social-badge is-on">{isAr ? 'مجاني · ٥٠/شهر' : 'Free · 50/mo'}</span>
                  </header>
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

            {page === 'inbox' ? (
              <>
                {!status?.messaging_paid_plan
                  ? renderProBanner(
                      isAr ? 'صندوق الرسائل الموحد (إنستغرام وفيسبوك)' : 'Unified Social Inbox (Instagram & Facebook DMs)',
                      isAr
                        ? 'استقبل رسائل العملاء وردّ عليها مباشرة من لوحة التحكم بعد الترقية للباقة الاحترافية.'
                        : 'Receive and reply to customer direct messages directly from your dashboard with the Pro Plan.',
                      [
                        isAr ? 'رسائل إنستغرام وفيسبوك المباشرة' : 'Instagram & Facebook Direct Messages',
                        isAr ? 'تاريخ محادثات كامل للعميل' : 'Full customer conversation history',
                        isAr ? 'تفعيل فوري بعد موافقة الإدارة' : 'Activates upon Master approval',
                      ],
                    )
                  : null}
                {renderInbox()}
              </>
            ) : null}

            {page === 'automation' ? (
              <>
                {!status?.analytics_paid_plan
                  ? renderProBanner(
                      isAr ? 'أتمتة الرد التلقائي على التعليقات والرسائل' : 'Auto-Reply & DM Automation',
                      isAr
                        ? 'رد تلقائياً على تعليقات ورسائل العملاء بالكلمات المفتاحية على إنستغرام وفيسبوك وتيك توك مع الباقة الاحترافية.'
                        : 'Automatically reply to customer comments and DMs by keyword across Instagram, Facebook, and TikTok with Pro.',
                      [
                        isAr ? 'رد علني ورسالة خاصة تلقائية' : 'Automatic public reply & private DM',
                        isAr ? 'قواعد كلمات مفتاحية غير محدودة' : 'Keyword-triggered engagement flows',
                        isAr ? 'يعمل ٢٤/٧ عبر الواجهة الحقيقية' : 'Runs 24/7 via the live API',
                      ],
                    )
                  : null}
                <div className="u-social-workspace__split">
                  <form
                    className="u-social-workspace__composer u-social-card--elevated"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!status?.analytics_paid_plan) {
                        openProUpgrade(isAr ? 'أتمتة الرد التلقائي' : 'Auto-Reply Automation');
                        return;
                      }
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
                    <p>{isAr ? 'الرد التلقائي يعمل لإنستغرام وفيسبوك وتيك توك بعد تفعيل الباقة الاحترافية.' : 'Auto reply works for Instagram, Facebook, and TikTok once Pro is active.'}</p>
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
                    <button
                      type="submit"
                      className="unity-btn-primary"
                      disabled={status?.analytics_paid_plan ? !flowName.trim() || !flowReply.trim() || !selectedAuto : false}
                    >
                      {status?.analytics_paid_plan
                        ? isAr
                          ? 'حفظ ونشر القاعدة'
                          : 'Save and publish rule'
                        : isAr
                          ? `ترقية وتفعيل الأتمتة (${proPriceShort})`
                          : `Upgrade to Unlock Automation (${proPriceShort})`}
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
              </>
            ) : null}

            {page === 'analytics' ? (
              <>
                {!status?.analytics_paid_plan
                  ? renderProBanner(
                      isAr ? 'تحليلات الأداء والمشاهدات المتقدمة' : 'Advanced Social Analytics & Insights',
                      isAr
                        ? 'احصل على المشاهدات الحقيقية والتفاعل والنقرات لكل منصة مباشرة عبر الواجهة بعد الترقية للباقة الاحترافية.'
                        : 'Unlock live views, impressions, engagements, and per-platform analytics from the central API with Pro.',
                      [
                        isAr ? 'مشاهدات وتفاعل حقيقي لكل منصة' : 'Live views & engagements per platform',
                        isAr ? '١٠٬٠٠٠ منشور و٥٬٠٠٠ تعليق شهرياً' : '10,000 posts & 5,000 comments / month',
                        isAr ? 'يشمل الرسائل والأتمتة وإكس' : 'Includes Inbox, Automations & X unlock',
                      ],
                    )
                  : null}
                <div className="u-social-card u-social-card--elevated u-social-workspace__composer">
                  <div className="u-social-filters">
                    <select value={analyticsType} onChange={(e) => setAnalyticsType(e.target.value)}>
                      {BUNDLE_PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {platformName(p, isAr)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="unity-btn-primary u-social-cta"
                      onClick={() => {
                        if (!status?.analytics_paid_plan) {
                          openProUpgrade(isAr ? 'تحليلات الأداء المتقدمة' : 'Advanced Social Analytics');
                          return;
                        }
                        void fetchBundleAnalytics(storeId, analyticsType)
                          .then((res) => {
                            setAnalytics(res.data);
                            return loadAnalytics(connected.map((a) => String(a.type)));
                          })
                          .catch((e) => {
                            setAnalytics(null);
                            showFail(e, isAr ? 'تعذر جلب التحليلات' : 'Analytics failed');
                          });
                      }}
                    >
                      {status?.analytics_paid_plan
                        ? isAr
                          ? 'جلب التحليلات'
                          : 'Load analytics'
                        : isAr
                          ? `ترقية للتحليلات (${proPriceShort})`
                          : `Upgrade for Analytics (${proPriceShort})`}
                    </button>
                  </div>
                  {analytics ? (
                    <div className="u-social-kpis">
                      <article className="u-social-kpi">
                        <span className="u-social-kpi__icon is-aqua"><Eye className="w-5 h-5" /></span>
                        <div className="u-social-kpi__main">
                          <span className="u-social-kpi__label">{isAr ? 'المشاهدات' : 'Views'}</span>
                          <strong className="u-social-kpi__val">{compactNum(numFrom(analytics, /view|impression|reach/i), isAr)}</strong>
                        </div>
                      </article>
                      <article className="u-social-kpi">
                        <span className="u-social-kpi__icon is-rose"><Heart className="w-5 h-5" /></span>
                        <div className="u-social-kpi__main">
                          <span className="u-social-kpi__label">{isAr ? 'التفاعل' : 'Engagements'}</span>
                          <strong className="u-social-kpi__val">{compactNum(numFrom(analytics, /like|comment|share|engage/i), isAr)}</strong>
                        </div>
                      </article>
                    </div>
                  ) : (
                    <p className="u-social-muted">{isAr ? 'لا توجد أرقام تحليلات بعد.' : 'No analytics numbers yet.'}</p>
                  )}
                </div>
              </>
            ) : null}

            {page === 'ai' ? <SocialAiAgentsPanel enabled={aiEnabled} onEnabledChange={setAiEnabled} /> : null}

            {page === 'settings' ? (
              <div className="u-social-split">
                <section className="u-social-card u-social-card--elevated u-social-workspace__composer">
                  <header className="u-social-card__head">
                    <strong>{isAr ? 'تفاصيل الباقة الحالية' : 'Current Plan Details'}</strong>
                    <span className={`u-social-badge ${status?.plan_state === 'paid' ? 'is-on' : 'is-info'}`}>
                      {status?.plan_state === 'paid'
                        ? isAr
                          ? 'باقة احترافية نشطة'
                          : 'Pro Active'
                        : status?.plan_state === 'trial'
                          ? isAr
                            ? 'تجربة نشطة'
                            : 'Trial Active'
                          : isAr
                            ? 'الباقة المجانية'
                            : 'Free Plan'}
                    </span>
                  </header>
                  <div className="u-social-plan-stats">
                    <div>
                      <span className="u-social-muted">{isAr ? 'المتاجر المجانية المستخدمة' : 'Free Store Slots Used'}</span>
                      <strong>{status?.free_teams_used ?? 0} / {status?.free_team_limit ?? 3}</strong>
                    </div>
                    <div>
                      <span className="u-social-muted">{isAr ? 'سعر الباقة الاحترافية' : 'Pro Upgrade Price'}</span>
                      <strong>{proPriceMonthly}</strong>
                    </div>
                    <div>
                      <span className="u-social-muted">{isAr ? 'آخر طلب دفع' : 'Latest Payment'}</span>
                      <strong>{status?.payment ? payLabel(status.payment.status, isAr) : isAr ? 'لا يوجد' : 'None'}</strong>
                    </div>
                  </div>
                  <p className="u-social-muted">
                    {status?.trial_active
                      ? isAr
                        ? `تجربة المزود نشطة حتى ${status.trial_ends_at || '—'} · المتبقي ${status.trial_remaining_days ?? '—'} يوم.`
                        : `Provider trial is active until ${status.trial_ends_at || '—'} · ${status.trial_remaining_days ?? '—'} days left.`
                      : isAr
                        ? 'الباقة المجانية تشمل ربط المنصات و٢٠ منشوراً و٥٠ تعليقاً شهرياً. الترقية للاحترافية تفتح التحليلات والرسائل والأتمتة وإكس.'
                        : 'Free plan includes platform connect, 20 posts/month, and 50 comments/month. Pro unlocks Analytics, Inbox, Automations, and X.'}
                  </p>
                </section>

                <section className="u-social-card u-social-card--elevated u-social-workspace__composer">
                  <header className="u-social-card__head">
                    <strong>{isAr ? `طلب ترقية ودفع (${proPriceShort})` : `Upgrade & Submit Payment (${proPriceShort})`}</strong>
                  </header>
                  <select className="u-social-field" value={payMethod} onChange={(e) => setPayMethod(e.target.value as 'bank' | 'stcpay' | 'mada')}>
                    <option value="bank">{isAr ? 'تحويل بنكي' : 'Bank Transfer'}</option>
                    <option value="stcpay">{isAr ? 'محفظة إس تي سي باي' : 'STC Pay'}</option>
                    <option value="mada">{isAr ? 'تحويل مدى' : 'Mada Transfer'}</option>
                  </select>
                  <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder={isAr ? 'رقم الحوالة / المرجع' : 'Transfer reference number'} />
                  <input value={payName} onChange={(e) => setPayName(e.target.value)} placeholder={isAr ? 'اسم المحوّل' : 'Sender name'} />
                  <button
                    type="button"
                    className="unity-btn-primary u-social-cta"
                    disabled={busy || payRef.trim().length < 3}
                    onClick={() => void submitProPayment()}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{isAr ? `إرسال طلب الدفع (${proPriceShort})` : `Submit Payment (${proPriceShort})`}</span>
                  </button>
                </section>
              </div>
            ) : null}
          </div>
      </div>

      <GlobalModal
        isOpen={Boolean(proModalFeature)}
        onClose={() => setProModalFeature(null)}
        aria-label={isAr ? 'الترقية للباقة الاحترافية' : 'Upgrade to Pro Plan'}
      >
        <div className="p-5 space-y-4" style={{ color: 'var(--text)' }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="u-social-pro-pill">
                <Crown className="w-3 h-3" />
                {isAr ? 'الباقة الاحترافية للتواصل' : 'Social Media Pro Plan'}
              </span>
              <h2 className="text-base font-black mt-2">{proModalFeature}</h2>
            </div>
            <div className="text-end">
              <strong className="text-lg font-black block" style={{ color: 'var(--accent)' }}>
                {proPriceShort}
              </strong>
              <span className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                {isAr ? 'شهرياً' : 'per month'}
              </span>
            </div>
          </div>

          <div className="u-social-pro-modal-list">
            <span><Check className="w-3.5 h-3.5" /> {isAr ? 'فتح ربط حساب إكس (تويتر)' : 'Unlock X (Twitter) publishing'}</span>
            <span><Check className="w-3.5 h-3.5" /> {isAr ? 'تحليلات المشاهدات والتفاعل الحقيقية' : 'Live Views & Engagement Analytics'}</span>
            <span><Check className="w-3.5 h-3.5" /> {isAr ? 'صندوق الرسائل الموحد (إنستغرام وفيسبوك)' : 'Unified Inbox (Instagram & Facebook DMs)'}</span>
            <span><Check className="w-3.5 h-3.5" /> {isAr ? 'أتمتة الردود التلقائية + ١٠٬٠٠٠ منشور شهرياً' : 'Auto-Reply Automations + 10,000 posts/mo'}</span>
          </div>

          {status?.payment?.status === 'pending' ? (
            <p className="u-social-badge is-warn">
              {isAr ? 'لديك طلب دفع قيد المراجعة بالفعل لدى الإدارة.' : 'You already have a payment request awaiting Master approval.'}
            </p>
          ) : null}

          <div className="space-y-2.5">
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as 'bank' | 'stcpay' | 'mada')}
              className="u-social-field"
            >
              <option value="bank">{isAr ? 'تحويل بنكي' : 'Bank Transfer'}</option>
              <option value="stcpay">{isAr ? 'محفظة إس تي سي باي' : 'STC Pay'}</option>
              <option value="mada">{isAr ? 'تحويل مدى' : 'Mada Transfer'}</option>
            </select>
            <input
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              className="u-social-field"
              placeholder={isAr ? 'رقم الحوالة / المرجع (مطلوب)' : 'Transfer reference number (required)'}
            />
            <input
              value={payName}
              onChange={(e) => setPayName(e.target.value)}
              className="u-social-field"
              placeholder={isAr ? 'اسم المحوّل' : 'Sender name'}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button type="button" className="u-social-ghost" onClick={() => setProModalFeature(null)}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              className="unity-btn-primary u-social-cta"
              disabled={busy || payRef.trim().length < 3}
              onClick={() => void submitProPayment()}
            >
              <CreditCard className="w-4 h-4" />
              <span>{isAr ? `تأكيد الدفع (${proPriceShort})` : `Pay & Request Unlock (${proPriceShort})`}</span>
            </button>
          </div>
        </div>
      </GlobalModal>

      <GlobalModal isOpen={Boolean(alert)} onClose={() => setAlert(null)} aria-label={alert?.title || (isAr ? 'تنبيه التواصل' : 'Social alert')}>
        <div className="p-4 space-y-2" style={{ color: 'var(--text)' }}>
          <h2 className="text-sm font-black">{alert?.title}</h2>
          <p className="text-sm font-semibold">{alert?.message}</p>
        </div>
      </GlobalModal>

      <GlobalModal isOpen={Boolean(postDetail)} onClose={() => setPostDetail(null)} aria-label={isAr ? 'تفاصيل المنشور' : 'Post details'}>
        <div className="p-4 space-y-3" style={{ color: 'var(--text)' }}>
          <h2 className="text-sm font-black">{postDetail ? postTitle(postDetail, isAr) : ''}</h2>
          {postDetail ? (
            <>
              <p className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                {fmtWhen(String(postDetail.postDate || postDetail.createdAt || ''))}
              </p>
              <p className="text-sm font-semibold whitespace-pre-wrap">{String(postDetail.text || postDetail.title || '')}</p>
              <div className="flex flex-wrap gap-2">
                {postPlatforms(postDetail).map((type) => (
                  <span key={type} className="u-social-badge is-on">
                    {platformName(type, isAr)}
                  </span>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </GlobalModal>

      <GlobalModal isOpen={Boolean(accountSettings)} onClose={() => setAccountSettings(null)} aria-label={isAr ? 'إعدادات الحساب' : 'Account settings'}>
        <div className="p-4 space-y-2.5" style={{ color: 'var(--text)' }}>
          <h2 className="text-sm font-black">{isAr ? 'إعدادات الحساب' : 'Account settings'}</h2>
          <p className="text-sm font-semibold">{platformName(String(accountSettings?.type || ''), isAr)}</p>
          <p className="text-sm font-semibold">{accountSettings?.username || accountSettings?.display_name || (isAr ? 'لا يوجد حساب مربوط' : 'No linked account')}</p>
          <p className="text-sm font-semibold">{accountSettings?.is_connected ? (isAr ? 'متصل' : 'Connected') : isAr ? 'غير متصل' : 'Not Connected'}</p>
          <p className="text-sm font-semibold">
            {isAr ? 'تاريخ الربط' : 'Connected'}: {fmtWhen(accountSettings?.connected_at)}
          </p>
          <p className="text-sm font-semibold">
            {isAr ? 'آخر مزامنة' : 'Last sync'}: {fmtWhen(accountSettings?.last_sync_at)}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {accountSettings && !accountSettings.is_connected ? (
              <button
                type="button"
                className="unity-btn-primary"
                onClick={() => {
                  const t = String(accountSettings.type);
                  setAccountSettings(null);
                  void connect(t);
                }}
              >
                {isAr ? 'ربط الحساب' : 'Connect Account'}
              </button>
            ) : null}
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
            {accountSettings?.is_connected ? (
              <button
                type="button"
                className="u-social-ghost"
                onClick={() => {
                  const t = String(accountSettings.type);
                  setAccountSettings(null);
                  void disconnectBundleAccount(storeId, t)
                    .then(() => loadStatus())
                    .catch((e) => showFail(e, isAr ? 'تعذر الفصل' : 'Disconnect failed'));
                }}
              >
                {isAr ? 'فصل الحساب' : 'Disconnect'}
              </button>
            ) : null}
          </div>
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
                {platformName(p.toUpperCase(), isAr)}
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
