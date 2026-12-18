import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Info,
  Link2,
  Megaphone,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { GlobalModal } from '../common/GlobalModal';
import { DateCalendarField } from '../common/DateCalendarField';
import { useToast } from '../common/ToastProvider';
import { apiFetch, isApiEnabled } from '../../api/client';
import { suggestProductCopy } from '../../api/tenantApi';
import {
  fetchSocialAccounts,
  isLiveSocialPlatform,
  scheduleSocialPost,
  type SocialAccountPublic,
  type SocialPlatform,
} from '../../services/socialPublisherService';
import { fetchWhatsAppOverview } from '../../services/whatsappManagerService';

export type ProductPublishPlatform =
  | 'instagram'
  | 'tiktok'
  | 'x'
  | 'facebook'
  | 'youtube'
  | 'whatsapp';

type PlatformCopy = {
  title: string;
  description: string;
  hashtags: string[];
};

type PlatformLimit = {
  title: number;
  description: number;
  hashtags: number;
  livePublish: boolean;
};

const PLATFORMS: ProductPublishPlatform[] = [
  'instagram',
  'tiktok',
  'x',
  'facebook',
  'youtube',
  'whatsapp',
];

const LIMITS: Record<ProductPublishPlatform, PlatformLimit> = {
  instagram: { title: 100, description: 2200, hashtags: 30, livePublish: true },
  tiktok: { title: 100, description: 2200, hashtags: 30, livePublish: true },
  facebook: { title: 255, description: 63206, hashtags: 30, livePublish: true },
  x: { title: 70, description: 280, hashtags: 5, livePublish: false },
  youtube: { title: 100, description: 5000, hashtags: 15, livePublish: false },
  whatsapp: { title: 80, description: 1024, hashtags: 0, livePublish: false },
};

const PLATFORM_LABEL: Record<ProductPublishPlatform, { en: string; ar: string }> = {
  instagram: { en: 'Instagram', ar: 'إنستغرام' },
  tiktok: { en: 'TikTok', ar: 'تيك توك' },
  x: { en: 'X (Twitter)', ar: 'إكس' },
  facebook: { en: 'Facebook', ar: 'فيسبوك' },
  youtube: { en: 'YouTube', ar: 'يوتيوب' },
  whatsapp: { en: 'WhatsApp', ar: 'واتساب' },
};

const emptyCopy = (): PlatformCopy => ({ title: '', description: '', hashtags: [] });

function toHashtag(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/^#+/, '')
    .replace(/\s+/g, '')
    .trim();
  return cleaned ? `#${cleaned}` : '';
}

function clip(text: string, max: number): string {
  const value = String(text || '').trim();
  if (value.length <= max) return value;
  return value.slice(0, Math.max(0, max - 1)).trimEnd();
}

function absoluteMediaUrl(raw: string): string {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value) || value.startsWith('blob:') || value.startsWith('data:')) return value;
  if (value.startsWith('/') && typeof window !== 'undefined') {
    return `${window.location.origin}${value}`;
  }
  return value;
}

function composeCaption(copy: PlatformCopy, limit: PlatformLimit): string {
  const tags = copy.hashtags.filter(Boolean).slice(0, Math.max(limit.hashtags, 0));
  const body = [copy.title, copy.description, tags.join(' ')].filter(Boolean).join('\n\n');
  return clip(body, limit.description);
}

function PlatformGlyph({ platform }: { platform: ProductPublishPlatform }) {
  const cls = 'w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black text-white shrink-0';
  if (platform === 'instagram') {
    return <span className={`${cls} bg-gradient-to-br from-amber-400 via-rose-500 to-violet-600`}>IG</span>;
  }
  if (platform === 'tiktok') {
    return <span className={`${cls} bg-slate-900`}>TT</span>;
  }
  if (platform === 'x') {
    return <span className={`${cls} bg-black`}>X</span>;
  }
  if (platform === 'facebook') {
    return <span className={`${cls} bg-blue-600`}>f</span>;
  }
  if (platform === 'youtube') {
    return <span className={`${cls} bg-red-600`}>YT</span>;
  }
  return <span className={`${cls} bg-emerald-500`}>WA</span>;
}

export type ProductSocialPublishingSectionProps = {
  isAr: boolean;
  storeId: string;
  storeName: string;
  productName: string;
  productDescription: string;
  productImageUrl: string;
  productVideoUrl?: string;
  productPageUrl?: string;
  tags: string[];
  category: string;
  canMutate: boolean;
  saveBusy?: boolean;
  onNavigateTab?: (tab: string) => void;
  onPublishProduct: () => boolean;
  onSaveDraft: () => boolean;
  onCancel: () => void;
};

export const ProductSocialPublishingSection: React.FC<ProductSocialPublishingSectionProps> = ({
  isAr,
  storeId,
  storeName,
  productName,
  productDescription,
  productImageUrl,
  productVideoUrl,
  productPageUrl,
  tags,
  category,
  canMutate,
  saveBusy = false,
  onNavigateTab,
  onPublishProduct,
  onSaveDraft,
  onCancel,
}) => {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<SocialAccountPublic[]>([]);
  const [accountsError, setAccountsError] = useState('');
  const [whatsappConnected, setWhatsappConnected] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);
  const [mode, setMode] = useState<'now' | 'schedule'>('now');
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('10:00');
  const [activePlatform, setActivePlatform] = useState<ProductPublishPlatform>('instagram');
  const [selected, setSelected] = useState<Record<ProductPublishPlatform, boolean>>({
    instagram: true,
    tiktok: true,
    x: true,
    facebook: true,
    youtube: true,
    whatsapp: true,
  });
  const [copies, setCopies] = useState<Record<ProductPublishPlatform, PlatformCopy>>(() => ({
    instagram: emptyCopy(),
    tiktok: emptyCopy(),
    x: emptyCopy(),
    facebook: emptyCopy(),
    youtube: emptyCopy(),
    whatsapp: emptyCopy(),
  }));
  const [hashtagDraft, setHashtagDraft] = useState('');
  const [alert, setAlert] = useState<{ title: string; body: string; tab?: string } | null>(null);

  const loadStatus = useCallback(async () => {
    if (!storeId) {
      setAccounts([]);
      setWhatsappConnected(false);
      return;
    }
    setLoadingStatus(true);
    setAccountsError('');
    try {
      const rows = await fetchSocialAccounts(storeId);
      setAccounts(rows);
    } catch (err: unknown) {
      setAccounts([]);
      setAccountsError(err instanceof Error ? err.message : isAr ? 'تعذر تحميل الحسابات' : 'Could not load social accounts');
    }
    try {
      const wa = await fetchWhatsAppOverview(storeId);
      const connected = Boolean(wa?.connection?.is_connected);
      setWhatsappConnected(connected);
      setWhatsappPhone(connected ? String(wa.connection.phone_number || '') : '');
    } catch {
      try {
        const status = await apiFetch<{ connected?: boolean; phone_number?: string | null }>(
          '/whatsapp/status',
          { storeId, allowNotFound: true },
        );
        const connected = Boolean(status?.connected);
        setWhatsappConnected(connected);
        setWhatsappPhone(connected ? String(status?.phone_number || '') : '');
      } catch {
        setWhatsappConnected(false);
        setWhatsappPhone('');
      }
    } finally {
      setLoadingStatus(false);
    }
  }, [storeId, isAr]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    setCopies((prev) => {
      const next = { ...prev };
      (Object.keys(next) as ProductPublishPlatform[]).forEach((platform) => {
        if (!next[platform].title && productName.trim()) {
          next[platform] = { ...next[platform], title: productName.trim() };
        }
        if (!next[platform].description && productDescription.trim()) {
          next[platform] = {
            ...next[platform],
            description: clip(productDescription.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), LIMITS[platform].description),
          };
        }
        if (next[platform].hashtags.length === 0 && tags.length > 0) {
          next[platform] = {
            ...next[platform],
            hashtags: tags.map(toHashtag).filter(Boolean).slice(0, LIMITS[platform].hashtags || tags.length),
          };
        }
      });
      return next;
    });
  }, [productName, productDescription, tags]);

  const accountByPlatform = useMemo(() => {
    const map = new Map<string, SocialAccountPublic>();
    accounts.forEach((row) => map.set(row.platform, row));
    return map;
  }, [accounts]);

  const isPlatformConnected = (platform: ProductPublishPlatform): boolean => {
    if (platform === 'whatsapp') return whatsappConnected;
    if (platform === 'youtube' || platform === 'x') return false;
    const row = accountByPlatform.get(platform);
    return Boolean(row?.is_connected);
  };

  const realAccountId = (platform: ProductPublishPlatform): string => {
    if (platform === 'whatsapp') return String(whatsappPhone || '').trim();
    const row = accountByPlatform.get(platform);
    return String(row?.platform_user_id || row?.ig_user_id || row?.page_id || '').trim();
  };

  const connectionLabel = (platform: ProductPublishPlatform): string => {
    if (loadingStatus) return isAr ? 'جاري التحقق…' : 'Checking…';
    if (platform === 'youtube' || platform === 'x') {
      return isAr ? 'غير متاح للنشر المباشر' : 'Live publish unavailable';
    }
    if (!isPlatformConnected(platform)) {
      return isAr ? 'غير متصل' : 'Not Connected';
    }
    const id = realAccountId(platform);
    const row = platform === 'whatsapp' ? null : accountByPlatform.get(platform);
    const handle = String(row?.handle || row?.account_name || '').trim();
    if (id && handle) return `${isAr ? 'متصل' : 'Connected'} · ${handle} · ID ${id}`;
    if (id) return `${isAr ? 'متصل' : 'Connected'} · ID ${id}`;
    if (handle) return `${isAr ? 'متصل' : 'Connected'} · ${handle}`;
    return isAr ? 'متصل · المعرّف بانتظار البيانات' : 'Connected · ID waiting for data';
  };

  const current = copies[activePlatform];
  const currentLimit = LIMITS[activePlatform];
  const previewImage = absoluteMediaUrl(productImageUrl);
  const previewVideo = absoluteMediaUrl(productVideoUrl || '');
  const previewCaption = composeCaption(current, currentLimit);

  const patchCopy = (platform: ProductPublishPlatform, patch: Partial<PlatformCopy>) => {
    setCopies((prev) => ({ ...prev, [platform]: { ...prev[platform], ...patch } }));
  };

  const addHashtag = () => {
    const tag = toHashtag(hashtagDraft);
    if (!tag) return;
    const max = currentLimit.hashtags || 30;
    if (current.hashtags.includes(tag)) {
      setHashtagDraft('');
      return;
    }
    if (current.hashtags.length >= max) {
      toast(isAr ? `الحد الأقصى ${max} وسوم` : `Maximum ${max} hashtags`, 'error');
      return;
    }
    patchCopy(activePlatform, { hashtags: [...current.hashtags, tag] });
    setHashtagDraft('');
  };

  const openConnect = (platform: ProductPublishPlatform) => {
    if (platform === 'whatsapp') {
      setAlert({
        title: isAr ? 'واتساب غير متصل' : 'WhatsApp is Not Connected',
        body: isAr
          ? 'اربط حساب واتساب للأعمال لهذا المتجر من صفحة واتساب. لا يتم اعتبار الحساب متصلاً بدون بيانات حقيقية.'
          : 'Connect this store’s WhatsApp Business account from the WhatsApp page. Connected appears only after a real API check.',
        tab: 'whatsapp',
      });
      return;
    }
    if (platform === 'youtube' || platform === 'x') {
      setAlert({
        title: isAr ? 'النشر المباشر غير متاح' : 'Live publish is not available',
        body: isAr
          ? 'يوتيوب وإكس غير مربوطين بواجهة نشر حقيقية بعد. استخدم إنستغرام أو فيسبوك أو تيك توك من مركز النشر.'
          : 'YouTube and X are not wired to a live publish API yet. Use Instagram, Facebook, or TikTok from Social Publishing.',
        tab: 'social',
      });
      return;
    }
    setAlert({
      title: isAr ? 'الحساب غير متصل' : 'Account is Not Connected',
      body: isAr
        ? 'اربط الحساب الحقيقي من مركز النشر الاجتماعي ثم أعد المحاولة. لن يتم تعليم أي منصة كمتصلة بدون اختبار حي.'
        : 'Connect the real account in Social Publishing, then retry. No platform is marked Connected without a live test.',
      tab: 'social',
    });
  };

  const generateWithAi = async () => {
    if (!canMutate) return;
    if (!storeId || !isApiEnabled()) {
      toast(isAr ? 'واجهة البرمجة غير مفعّلة' : 'API is not enabled', 'error');
      return;
    }
    if (productName.trim().length < 2 && !previewImage) {
      toast(isAr ? 'أدخل اسم المنتج أو ارفع صورة أولاً' : 'Enter a product name or upload an image first', 'error');
      return;
    }
    setAiBusy(true);
    try {
      const data = await suggestProductCopy(storeId, {
        name: productName.trim(),
        category: category.trim() || undefined,
        store_name: storeName,
        locale: isAr ? 'ar' : 'en',
        image_url: previewImage || undefined,
        seed: productDescription.replace(/<[^>]+>/g, ' ').trim() || undefined,
      });
      const title = (isAr ? data.title_ar || data.title : data.title_en || data.title) || productName;
      const description =
        (isAr ? data.description_ar || data.description : data.description_en || data.description) ||
        productDescription.replace(/<[^>]+>/g, ' ').trim();
      const tagSource = (isAr ? data.tags_ar : data.tags_en) || data.tags || tags;
      const hashtags = (tagSource || []).map(toHashtag).filter(Boolean);
      setCopies((prev) => {
        const next = { ...prev };
        PLATFORMS.forEach((platform) => {
          const limit = LIMITS[platform];
          next[platform] = {
            title: clip(title, limit.title),
            description: clip(description, limit.description),
            hashtags: hashtags.slice(0, limit.hashtags || hashtags.length),
          };
        });
        return next;
      });
      toast(isAr ? 'تم توليد محتوى المنصات من الذكاء الاصطناعي' : 'Platform content generated from AI', 'success');
    } catch (err: unknown) {
      toast(
        err instanceof Error ? err.message : isAr ? 'فشل توليد المحتوى' : 'AI content generation failed',
        'error',
      );
    } finally {
      setAiBusy(false);
    }
  };

  const scheduledForIso = (): string | null => {
    if (mode !== 'schedule') return null;
    if (!scheduleDate || !scheduleTime) return null;
    const local = new Date(`${scheduleDate}T${scheduleTime}:00`);
    if (Number.isNaN(local.getTime())) return null;
    return local.toISOString();
  };

  const publishSelected = async () => {
    const saved = onPublishProduct();
    if (!saved) return;
    if (!storeId) {
      toast(isAr ? 'المتجر غير محدد' : 'Store is missing', 'error');
      return;
    }
    const chosen = PLATFORMS.filter((p) => selected[p]);
    if (chosen.length === 0) {
      toast(isAr ? 'اختر منصة واحدة على الأقل' : 'Select at least one platform', 'error');
      return;
    }
    if (!previewImage && !previewVideo) {
      toast(isAr ? 'ارفع صورة منتج قبل النشر على المنصات' : 'Upload a product image before publishing to platforms', 'error');
      return;
    }
    if (mode === 'schedule') {
      const iso = scheduledForIso();
      if (!iso || new Date(iso).getTime() <= Date.now()) {
        toast(isAr ? 'اختر وقتاً مستقبلياً للجدولة' : 'Pick a future date and time to schedule', 'error');
        return;
      }
    }

    setPublishBusy(true);
    const notes: string[] = [];
    try {
      for (const platform of chosen) {
        if (platform === 'whatsapp') {
          if (!whatsappConnected) {
            notes.push(isAr ? 'واتساب: غير متصل' : 'WhatsApp: Not Connected');
            continue;
          }
          const text = `${composeCaption(copies.whatsapp, LIMITS.whatsapp)}${productPageUrl ? `\n${productPageUrl}` : ''}`;
          const share = `https://wa.me/${whatsappPhone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
          window.open(share, '_blank', 'noopener,noreferrer');
          notes.push(isAr ? 'واتساب: فُتحت مشاركة الأعمال' : 'WhatsApp: business share opened');
          continue;
        }
        if (!LIMITS[platform].livePublish || !isLiveSocialPlatform(platform)) {
          notes.push(
            isAr
              ? `${PLATFORM_LABEL[platform].ar}: النشر المباشر غير متاح`
              : `${PLATFORM_LABEL[platform].en}: live publish unavailable`,
          );
          continue;
        }
        if (!isPlatformConnected(platform)) {
          notes.push(
            isAr
              ? `${PLATFORM_LABEL[platform].ar}: غير متصل`
              : `${PLATFORM_LABEL[platform].en}: Not Connected`,
          );
          continue;
        }
        const useVideo = Boolean(previewVideo) && (platform === 'tiktok' || platform === 'facebook');
        try {
          await scheduleSocialPost(storeId, {
            platform: platform as SocialPlatform,
            media_type: useVideo ? 'video' : 'image',
            image_url: useVideo ? previewVideo : previewImage,
            caption: composeCaption(copies[platform], LIMITS[platform]),
            publish_now: mode === 'now',
            scheduled_for: mode === 'schedule' ? scheduledForIso() || undefined : undefined,
          });
          notes.push(
            isAr
              ? `${PLATFORM_LABEL[platform].ar}: ${mode === 'now' ? 'تم النشر' : 'تمت الجدولة'}`
              : `${PLATFORM_LABEL[platform].en}: ${mode === 'now' ? 'published' : 'scheduled'}`,
          );
        } catch (err: unknown) {
          notes.push(
            `${isAr ? PLATFORM_LABEL[platform].ar : PLATFORM_LABEL[platform].en}: ${
              err instanceof Error ? err.message : isAr ? 'فشل' : 'failed'
            }`,
          );
        }
      }
      const failed = notes.some((n) => /Not Connected|غير متصل|unavailable|غير متاح|failed|فشل/i.test(n));
      if (failed) {
        setAlert({
          title: isAr ? 'نتيجة النشر' : 'Publish result',
          body: notes.join('\n'),
          tab: notes.some((n) => /Not Connected|غير متصل/i.test(n)) ? 'social' : undefined,
        });
      } else {
        toast(notes.join(' · ') || (isAr ? 'تم النشر' : 'Published'), 'success');
      }
    } finally {
      setPublishBusy(false);
    }
  };

  const copyUrl = async () => {
    if (!productPageUrl) return;
    try {
      await navigator.clipboard.writeText(productPageUrl);
      toast(isAr ? 'تم نسخ رابط المنتج' : 'Product URL copied', 'success');
    } catch {
      toast(isAr ? 'تعذر النسخ' : 'Could not copy', 'error');
    }
  };

  return (
    <section
      id="pe-sec-social-publish"
      className="product-create-section rounded-2xl border-2 p-4 sm:p-5 space-y-4"
      style={{
        borderColor: '#d4a017',
        background: 'color-mix(in srgb, var(--surface) 92%, #fff7e6)',
        animationDelay: '380ms',
      }}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
          <Megaphone className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="font-black text-base sm:text-lg" style={{ color: 'var(--text)' }}>
            {isAr ? 'النشر والتسويق عبر التواصل' : 'Social Publishing & Marketing'}
          </h3>
          <p className="text-[11px] sm:text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'انشر منتجك على حسابات الأعمال المرتبطة، وعدّل العنوان والوصف والوسوم لكل منصة.'
              : 'Publish your product on connected business accounts, and customize the title, description, and hashtags for each platform.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        <div className="xl:col-span-3 rounded-2xl border p-3 space-y-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <p className="text-xs font-black" style={{ color: 'var(--text)' }}>
              {isAr ? 'مساعد التسويق الذكي' : 'AI Marketing Assistant'}
            </p>
          </div>
          <ul className="space-y-1.5 text-[11px]" style={{ color: 'var(--text)' }}>
            {[
              isAr ? 'عناوين جذابة لكل منصة' : 'Catchy titles for each platform',
              isAr ? 'أوصاف تفاعلية' : 'Engaging descriptions',
              isAr ? 'وسوم مناسبة' : 'Relevant hashtags',
              isAr ? 'محتوى محسّن للمنصة' : 'Platform-optimized content',
              isAr ? 'اقتراحات جاهزة للنشر' : 'Ready-to-publish suggestions',
            ].map((line) => (
              <li key={line} className="flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={!canMutate || aiBusy}
            onClick={() => void generateWithAi()}
            className="unity-btn-primary w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            aria-busy={aiBusy || undefined}
          >
            <Sparkles className={`w-4 h-4 ${aiBusy ? 'animate-pulse' : ''}`} />
            {aiBusy ? (isAr ? 'جارٍ التوليد…' : 'Generating…') : isAr ? 'توليد المحتوى بالذكاء الاصطناعي' : 'Generate Content with AI'}
          </button>
        </div>

        <div className="xl:col-span-6 rounded-2xl border p-3 space-y-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <p className="text-xs font-black" style={{ color: 'var(--text)' }}>
              {isAr ? 'ربط حسابات التواصل (حساب أعمال)' : 'Connect Social Media Accounts (Business Account)'}
            </p>
          </div>
          {accountsError ? (
            <p className="text-[11px] text-rose-600">{accountsError}</p>
          ) : null}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PLATFORMS.map((platform) => {
              const connected = isPlatformConnected(platform);
              return (
                <button
                  key={platform}
                  type="button"
                  onClick={() => {
                    if (!connected) openConnect(platform);
                    else setActivePlatform(platform);
                  }}
                  className="rounded-xl border p-2.5 text-start min-w-0"
                  style={{
                    borderColor: connected ? '#10b981' : 'var(--border)',
                    background: connected ? 'color-mix(in srgb, #10b981 8%, var(--surface))' : 'var(--surface)',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PlatformGlyph platform={platform} />
                    <span className="text-[11px] font-bold truncate" style={{ color: 'var(--text)' }}>
                      {isAr ? PLATFORM_LABEL[platform].ar : PLATFORM_LABEL[platform].en}
                    </span>
                  </div>
                  <p
                    className={`mt-1.5 text-[10px] font-bold ${
                      connected ? 'text-emerald-600' : 'text-slate-500'
                    }`}
                  >
                    {connectionLabel(platform)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-3 rounded-2xl border p-3 space-y-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <p className="text-xs font-black" style={{ color: 'var(--text)' }}>
              {isAr ? 'متطلبات النشر' : 'Publishing Requirements'}
            </p>
          </div>
          <ul className="space-y-1.5 text-[11px]" style={{ color: 'var(--text)' }}>
            {[
              isAr ? 'حساب أعمال / احترافي' : 'Business / Professional account',
              isAr ? 'منح صلاحيات النشر عبر الواجهة' : 'Grant publishing permissions (API)',
              isAr ? 'ربط صفحة فيسبوك لإنستغرام' : 'Link a Facebook Page for Instagram',
              isAr ? 'يُفضّل حساب موثّق' : 'Use a verified account (recommended)',
            ].map((line) => (
              <li key={line} className="flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        <div className="xl:col-span-3 rounded-2xl border p-3 space-y-3" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <p className="text-xs font-black" style={{ color: 'var(--text)' }}>
            {isAr ? 'إعداد النشر' : 'Publishing Setup'}
          </p>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="radio" checked={mode === 'now'} onChange={() => setMode('now')} />
            {isAr ? 'انشر الآن' : 'Publish Now'}
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="radio" checked={mode === 'schedule'} onChange={() => setMode('schedule')} />
            {isAr ? 'جدولة النشر' : 'Schedule Publishing'}
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
              {isAr ? 'التاريخ' : 'Date'}
              <DateCalendarField
                value={scheduleDate}
                onChange={setScheduleDate}
                disabled={mode !== 'schedule'}
                isAr={isAr}
                allowFuture
                className="u-pe-social-dt mt-1 rounded-xl border text-xs"
              />
            </label>
            <label className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
              {isAr ? 'الوقت' : 'Time'}
              <span className="u-pe-social-dt relative mt-1 rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                <Clock className="u-pe-social-dt-icon pointer-events-none" />
                <span className="u-pe-social-dt-input text-xs tabular-nums pointer-events-none" dir="ltr">
                  {scheduleTime || (isAr ? 'ساعة:دقيقة' : 'hh:mm')}
                </span>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  disabled={mode !== 'schedule'}
                  className="u-pe-social-dt-input u-date-calendar-input absolute inset-0 opacity-[0.01] cursor-pointer disabled:cursor-not-allowed"
                  aria-label={isAr ? 'اختيار الوقت' : 'Choose time'}
                  onClick={(e) => {
                    const input = e.currentTarget as HTMLInputElement & { showPicker?: () => void };
                    try {
                      input.showPicker?.();
                    } catch {
                      input.focus();
                    }
                  }}
                />
              </span>
            </label>
          </div>
        </div>

        <div className="xl:col-span-3 rounded-2xl border p-3 space-y-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <p className="text-xs font-black" style={{ color: 'var(--text)' }}>
            {isAr
              ? `معاينة المنشور (${PLATFORM_LABEL[activePlatform].ar})`
              : `Post Preview (${PLATFORM_LABEL[activePlatform].en})`}
          </p>
          <div className="rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border)' }}>
            <div className="px-2.5 py-2 flex items-center gap-2">
              <PlatformGlyph platform={activePlatform} />
              <span className="text-[11px] font-bold truncate">{storeName || (isAr ? 'المتجر' : 'Store')}</span>
            </div>
            {previewImage ? (
              <img src={previewImage} alt="" className="w-full h-36 object-cover bg-slate-100" />
            ) : (
              <div className="w-full h-36 flex items-center justify-center text-[11px]" style={{ color: 'var(--muted)', background: 'var(--input-bg)' }}>
                {isAr ? 'لا توجد صورة منتج بعد' : 'No product image yet'}
              </div>
            )}
            <p className="px-2.5 py-2 text-[11px] leading-relaxed line-clamp-4" style={{ color: 'var(--text)' }}>
              {previewCaption || (isAr ? 'سيظهر نص المنشور هنا' : 'Post copy appears here')}
            </p>
          </div>
        </div>

        <div className="xl:col-span-4 rounded-2xl border p-3 space-y-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="flex flex-wrap gap-1.5">
            {PLATFORMS.map((platform) => (
              <button
                key={platform}
                type="button"
                onClick={() => setActivePlatform(platform)}
                className="px-2 py-1 rounded-lg text-[10px] font-bold border"
                style={{
                  borderColor: activePlatform === platform ? 'var(--accent)' : 'var(--border)',
                  color: activePlatform === platform ? 'var(--accent)' : 'var(--text)',
                  background: activePlatform === platform ? 'color-mix(in srgb, var(--accent) 10%, var(--surface))' : 'var(--surface)',
                }}
              >
                {isAr ? PLATFORM_LABEL[platform].ar : PLATFORM_LABEL[platform].en}
              </button>
            ))}
          </div>
          <label className="text-[11px] font-bold block" style={{ color: 'var(--text)' }}>
            {isAr ? 'عنوان المنشور' : 'Post Title'}
            <input
              type="text"
              maxLength={currentLimit.title}
              value={current.title}
              onChange={(e) => patchCopy(activePlatform, { title: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-xl border text-xs focus:outline-none"
              style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
            />
            <span className="text-[10px] font-mono" style={{ color: 'var(--muted)' }}>
              {current.title.length}/{currentLimit.title}
            </span>
          </label>
          <label className="text-[11px] font-bold block" style={{ color: 'var(--text)' }}>
            {isAr ? 'وصف المنشور' : 'Post Description'}
            <textarea
              rows={4}
              maxLength={Math.min(currentLimit.description, 2200)}
              value={current.description}
              onChange={(e) => patchCopy(activePlatform, { description: e.target.value })}
              className="mt-1 w-full p-3 rounded-xl border text-xs leading-relaxed focus:outline-none resize-y"
              style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
            />
            <span className="text-[10px] font-mono" style={{ color: 'var(--muted)' }}>
              {current.description.length}/{currentLimit.description}
            </span>
          </label>
          <div>
            <p className="text-[11px] font-bold" style={{ color: 'var(--text)' }}>
              {isAr ? 'الوسوم' : 'Hashtags'}{' '}
              <span className="font-mono" style={{ color: 'var(--muted)' }}>
                {current.hashtags.length}/{currentLimit.hashtags || 0}
              </span>
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {current.hashtags.map((tag) => (
                <span key={tag} className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 inline-flex items-center gap-1">
                  {tag}
                  <button
                    type="button"
                    onClick={() =>
                      patchCopy(activePlatform, { hashtags: current.hashtags.filter((h) => h !== tag) })
                    }
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            {currentLimit.hashtags > 0 ? (
              <input
                type="text"
                value={hashtagDraft}
                onChange={(e) => setHashtagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addHashtag();
                  }
                }}
                placeholder={isAr ? 'أضف وسمًا ثم Enter' : 'Add a hashtag and press Enter'}
                className="mt-2 w-full px-3 py-2 rounded-xl border text-xs focus:outline-none"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--border)', color: 'var(--input-fg)' }}
              />
            ) : (
              <p className="mt-1 text-[10px]" style={{ color: 'var(--muted)' }}>
                {isAr ? 'الوسوم اختيارية أو غير مستخدمة لهذه المنصة' : 'Hashtags are optional or unused on this platform'}
              </p>
            )}
          </div>
        </div>

        <div className="xl:col-span-2 rounded-2xl border p-3 space-y-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <p className="text-xs font-black" style={{ color: 'var(--text)' }}>
            {isAr ? 'تعديل سريع للمنصات' : 'Quick Edit for Platforms'}
          </p>
          {PLATFORMS.map((platform) => (
            <label key={platform} className="flex items-center gap-2 text-[11px] font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={selected[platform]}
                onChange={() => setSelected((prev) => ({ ...prev, [platform]: !prev[platform] }))}
              />
              <PlatformGlyph platform={platform} />
              <span className="truncate">{isAr ? PLATFORM_LABEL[platform].ar : PLATFORM_LABEL[platform].en}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-black mb-2" style={{ color: 'var(--text)' }}>
          {isAr ? 'متطلبات المحتوى حسب المنصة' : 'Content Requirements by Platform'}
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
          {[
            {
              p: 'instagram' as const,
              lines: isAr
                ? ['صورة: 1080×1080 أو 1080×1350', 'فيديو: حتى 90 ثانية', 'النص ≤ 2200', 'الوسوم ≤ 30']
                : ['Image: 1080 × 1080 or 1080 × 1350', 'Video: 9:16 ≤ 90 sec', 'Text (Caption): ≤ 2,200 chars', 'Hashtags: ≤ 30'],
            },
            {
              p: 'tiktok' as const,
              lines: isAr
                ? ['فيديو: 9:16 حتى 10 دقائق', 'الغلاف: 1080×1920', 'النص ≤ 2200', 'الوسوم ≤ 30']
                : ['Video: 9:16 (≤ 10 min)', 'Cover: 1080 × 1920', 'Text: ≤ 2,200 chars', 'Hashtags: ≤ 30'],
            },
            {
              p: 'facebook' as const,
              lines: isAr
                ? ['صورة: 1200×630 أو 1200×1200', 'فيديو: حتى 120 دقيقة', 'النص ≤ 63,206', 'الوسوم اختيارية']
                : ['Image: 1200 × 630 or 1200 × 1200', 'Video: ≤ 120 min', 'Text: ≤ 63,206 chars', 'Hashtags: optional'],
            },
            {
              p: 'x' as const,
              lines: isAr
                ? ['صورة: 1600×900', 'فيديو: حتى دقيقتين و20 ثانية', 'النص ≤ 280', 'الوسوم ≤ 5']
                : ['Image: 1600 × 900', 'Video: ≤ 2 min 20 sec', 'Text: ≤ 280 chars', 'Hashtags: ≤ 5'],
            },
            {
              p: 'youtube' as const,
              lines: isAr
                ? ['فيديو: 16:9 حتى 15 دقيقة', 'المصغّرة: 1280×720', 'العنوان ≤ 100', 'الوصف ≤ 5,000 · الوسوم اختيارية']
                : ['Video: 16:9 (≤ 15 min)', 'Thumbnail: 1280 × 720', 'Title: ≤ 100 chars', 'Description: ≤ 5,000 chars', 'Hashtags: optional'],
            },
            {
              p: 'whatsapp' as const,
              lines: isAr
                ? ['صورة: 1080×1080', 'فيديو: حتى 60 ثانية', 'النص ≤ 1,024', 'استخدم حساب أعمال']
                : ['Image: 1080 × 1080', 'Video: ≤ 60 sec', 'Text: ≤ 1,024 chars', 'Use a Business account'],
            },
          ].map((card) => (
            <div key={card.p} className="rounded-xl border p-2.5 min-w-0" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
              <div className="flex items-center gap-1.5 mb-1.5">
                <PlatformGlyph platform={card.p} />
                <span className="text-[11px] font-black truncate">
                  {isAr ? PLATFORM_LABEL[card.p].ar : PLATFORM_LABEL[card.p].en}
                </span>
              </div>
              <ul className="space-y-0.5 text-[10px] leading-snug" style={{ color: 'var(--muted)' }}>
                {card.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {productPageUrl ? (
        <button
          type="button"
          onClick={() => void copyUrl()}
          className="text-[11px] font-bold inline-flex items-center gap-1.5"
          style={{ color: 'var(--accent)' }}
        >
          <Copy className="w-3.5 h-3.5" />
          {productPageUrl}
        </button>
      ) : null}

      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <button
          type="button"
          disabled={!canMutate || saveBusy || publishBusy}
          onClick={() => void publishSelected()}
          className="unity-btn-primary flex-1 py-3 rounded-xl text-sm font-black inline-flex items-center justify-center gap-2 disabled:opacity-50"
          aria-busy={publishBusy || undefined}
        >
          <Send className="w-4 h-4" />
          {publishBusy ? (isAr ? 'جارٍ النشر…' : 'Publishing…') : isAr ? 'نشر المنتج' : 'Publish Product'}
        </button>
        <button
          type="button"
          disabled={!canMutate || saveBusy}
          onClick={() => {
            onSaveDraft();
          }}
          className="flex-1 py-3 rounded-xl text-sm font-black border inline-flex items-center justify-center gap-2 disabled:opacity-50"
          style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--surface)' }}
        >
          {isAr ? 'حفظ كمسودة' : 'Save as Draft'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="sm:w-36 py-3 rounded-xl text-sm font-black border inline-flex items-center justify-center gap-2"
          style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--surface)' }}
        >
          <X className="w-4 h-4" />
          {isAr ? 'إلغاء' : 'Cancel'}
        </button>
      </div>

      {alert ? (
        <GlobalModal isOpen onClose={() => setAlert(null)} aria-label={alert.title}>
          <div className="bg-[var(--surface)] rounded-2xl border shadow-2xl max-w-lg w-full p-5 space-y-3" style={{ borderColor: 'var(--border)' }}>
            <h4 className="font-black text-sm" style={{ color: 'var(--text)' }}>
              {alert.title}
            </h4>
            <p className="text-xs whitespace-pre-line leading-relaxed" style={{ color: 'var(--muted)' }}>
              {alert.body}
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAlert(null)}
                className="px-3 py-2 rounded-xl border text-xs font-bold"
                style={{ borderColor: 'var(--border)' }}
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
              {alert.tab ? (
                <button
                  type="button"
                  className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-bold"
                  onClick={() => {
                    const tab = alert.tab;
                    setAlert(null);
                    if (tab) onNavigateTab?.(tab);
                  }}
                >
                  {alert.tab === 'whatsapp'
                    ? isAr
                      ? 'فتح واتساب'
                      : 'Open WhatsApp'
                    : isAr
                      ? 'ربط حساب حقيقي'
                      : 'Connect Real Account'}
                </button>
              ) : null}
            </div>
          </div>
        </GlobalModal>
      ) : null}
    </section>
  );
};
