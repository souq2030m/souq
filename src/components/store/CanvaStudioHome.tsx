import React, { useEffect, useMemo, useState, useDeferredValue } from 'react';
import {
  Search,
  Home,
  LayoutTemplate,
  FilePlus2,
  Smartphone,
  Ratio,
  RectangleHorizontal,
  Megaphone,
  Images,
  Package,
  Award,
  Monitor,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Heart,
  Upload,
  Type,
  Presentation,
  Filter,
  type LucideIcon,
} from 'lucide-react';
import type { Store } from '../../types';
import {
  listCanvaTemplatesForStore,
  resolveCanvaLayerLabel,
  type CanvaDesignTemplate,
  type CanvaTemplateCategory,
} from '../../data/ksaCanvaTemplates';
import { isCanvaTemplateUnlocked } from '../../services/canvaTemplateAccess';
import {
  getMyCanvaTemplate,
  listMyCanvaTemplates,
  updateMyCanvaTemplatePreview,
  type CanvaMyTemplate,
} from '../../services/canvaMyTemplates';
import {
  coverFileToPreview,
  isSoftHomeThumb,
  optimizeHomeThumb,
  probeSoftHomeThumb,
  renderLayersToCompositeThumb,
} from '../../services/canvaStudioPreview';
import {
  isCanvaFavorite,
  listCanvaFavoriteIds,
  toggleCanvaFavorite,
} from '../../services/canvaFavorites';
import { ensureReadableTextStyle, resolveCanvasApproxColor } from '../../services/canvaTextContrast';
import { useToast } from '../common/ToastProvider';
import { StoreFontSelect } from './fonts/StoreFontSelect';
import {
  STORE_ARABIC_FONT_COUNT,
  STORE_ENGLISH_FONT_COUNT,
  ensureStoreGoogleFontLoaded,
} from '../../data/storeGoogleFontsCatalog';
import {
  resolveDesignTitle,
  detectTemplateLanguage,
  hasArabicChars,
} from '../../services/canvaTemplateTitles';
import {
  loadPptxPackIndex,
  resolvePackThumbUrl,
  matchPptxPackIndexItem,
} from '../../services/canvaPptxPackIndex';
/** Home must own studio CSS — do not wait for editor modal chunk (FOUC). */
import '../../styles/canva-studio-light.css';

export type CanvaHomeOpenTarget =
  | { kind: 'premade'; template: CanvaDesignTemplate }
  | { kind: 'mine'; template: CanvaMyTemplate }
  | { kind: 'blank'; width: number; height: number; label: string; blankId?: string }
  | { kind: 'import'; file?: File }
  | { kind: 'fonts' };

function stubLayerLabel(tpl: CanvaMyTemplate, isAr: boolean): string {
  const n = tpl.layers?.length || tpl.layerCount || 0;
  return `${n} ${isAr ? 'طبقة' : 'layers'}`;
}

function isPptxOrImportTemplate(t: CanvaMyTemplate): boolean {
  const id = String(t.id || '');
  return (
    t.source === 'pptx' ||
    t.source === 'master' ||
    t.source === 'psd' ||
    Boolean(t.fromMaster) ||
    id.startsWith('mytpl-pptx-') ||
    id.startsWith('dsd-pptx-')
  );
}

type Props = {
  store: Pick<
    Store,
    'id' | 'slug' | 'name' | 'nameAr' | 'category' | 'plan' | 'masterGrantedPro' | 'canvaTemplatesPerCategory'
  >;
  isAr: boolean;
  activeImageUrl?: string;
  previewProduct?: {
    name?: string;
    nameAr?: string;
    price?: number | string | null;
    category?: string;
    categoryAr?: string;
  } | null;
  onOpenEditor: (target: CanvaHomeOpenTarget) => void;
  /** Bump after editor save — reload Continue designing thumbs */
  refreshNonce?: number;
};

type FormatChip = {
  id: string;
  labelEn: string;
  labelAr: string;
  w: number;
  h: number;
  Icon: LucideIcon;
  blankId?: string;
  category?: CanvaTemplateCategory | 'all';
};

/** Canva-style per-format icon colors (reference parity). */
const FORMAT_CHIP_TONE: Record<string, string> = {
  blank: 'linear-gradient(145deg,#7c3aed 0%,#a855f7 100%)',
  story: 'linear-gradient(145deg,#db2777 0%,#f97316 100%)',
  portrait: 'linear-gradient(145deg,#ec4899 0%,#8b5cf6 100%)',
  post: 'linear-gradient(145deg,#f43f5e 0%,#fb923c 100%)',
  banner: 'linear-gradient(145deg,#0ea5e9 0%,#6366f1 100%)',
  ads: 'linear-gradient(145deg,#22c55e 0%,#14b8a6 100%)',
  product: 'linear-gradient(145deg,#f59e0b 0%,#ef4444 100%)',
  logo: 'linear-gradient(145deg,#2563eb 0%,#06b6d4 100%)',
  desktop: 'linear-gradient(145deg,#7c3aed 0%,#3b82f6 100%)',
};

const FORMAT_CHIPS: FormatChip[] = [
  { id: 'blank', labelEn: 'Blank', labelAr: 'فارغ', w: 1080, h: 1080, Icon: FilePlus2, blankId: 'blank-square' },
  { id: 'story', labelEn: 'Story', labelAr: 'ستوري', w: 1080, h: 1920, Icon: Smartphone, blankId: 'blank-story', category: 'social' },
  { id: 'portrait', labelEn: 'Portrait', labelAr: 'عمودي', w: 1080, h: 1350, Icon: Ratio, blankId: 'blank-portrait', category: 'social' },
  { id: 'post', labelEn: 'Post', labelAr: 'منشور', w: 1080, h: 1080, Icon: Images, blankId: 'blank-square', category: 'social' },
  { id: 'banner', labelEn: 'Banner', labelAr: 'بنر', w: 1600, h: 600, Icon: RectangleHorizontal, blankId: 'blank-banner', category: 'banner' },
  { id: 'ads', labelEn: 'Ads', labelAr: 'إعلان', w: 1200, h: 628, Icon: Megaphone, blankId: 'blank-ads', category: 'ads' },
  { id: 'product', labelEn: 'Product', labelAr: 'منتج', w: 1080, h: 1080, Icon: Package, blankId: 'blank-product', category: 'product' },
  { id: 'logo', labelEn: 'Logo', labelAr: 'شعار', w: 800, h: 800, Icon: Award, blankId: 'blank-logo', category: 'logo' },
  { id: 'desktop', labelEn: 'Wide', labelAr: 'عريض', w: 1920, h: 1080, Icon: Monitor, blankId: 'blank-banner', category: 'banner' },
];

const CATEGORY_FILTERS: Array<{
  id: 'all' | CanvaTemplateCategory;
  labelEn: string;
  labelAr: string;
  tone: string;
}> = [
  { id: 'all', labelEn: 'All', labelAr: 'الكل', tone: 'linear-gradient(145deg,#64748b,#94a3b8)' },
  { id: 'social', labelEn: 'Social', labelAr: 'منشورات', tone: 'linear-gradient(145deg,#f43f5e,#fb923c)' },
  { id: 'banner', labelEn: 'Banner', labelAr: 'بنرات', tone: 'linear-gradient(145deg,#0ea5e9,#6366f1)' },
  { id: 'product', labelEn: 'Product', labelAr: 'منتجات', tone: 'linear-gradient(145deg,#f59e0b,#ef4444)' },
  { id: 'ads', labelEn: 'Ads', labelAr: 'إعلانات', tone: 'linear-gradient(145deg,#22c55e,#14b8a6)' },
  { id: 'logo', labelEn: 'Logo', labelAr: 'شعارات', tone: 'linear-gradient(145deg,#2563eb,#06b6d4)' },
  { id: 'category', labelEn: 'Category', labelAr: 'تصنيف', tone: 'linear-gradient(145deg,#7c3aed,#a855f7)' },
];

/** Templates library — windowed paint so 1000+ designs stay full-speed. */
const TEMPLATES_GRID_CHUNK = 48;
const TEMPLATES_HYDRATE_PER_PAGE = 48;

function truncate(raw: string, max = 34): string {
  const t = raw.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  return `${t.slice(0, Math.max(0, max - 1)).trim()}…`;
}

function relativeUpdated(iso: string, isAr: boolean): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (mins < 60) return isAr ? `منذ ${mins || 1} د` : `${mins || 1}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return isAr ? `منذ ${hrs} س` : `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return isAr ? `منذ ${days} ي` : `${days}d ago`;
}

/** Canva home row: shared height so tall/wide look aligned and spacious. */
const HOME_THUMB_H = 200;

function canvaRowCardWidthPx(width: number, height: number): number {
  const ratio = Math.max(0.55, Math.min(1.85, width / Math.max(1, height)));
  // Responsive-ish fixed band — equal visual rhythm in horizontal rows
  return Math.round(Math.max(148, Math.min(220, HOME_THUMB_H * ratio)));
}

/** Memoized Premade Card Preview Thumb to prevent unnecessary re-renders */
const PremadeThumb: React.FC<{
  template: CanvaDesignTemplate;
  isAr: boolean;
  storeName: string;
  productName: string;
  priceLabel: string;
  categoryName: string;
  activeImageUrl?: string;
  layout?: 'equal' | 'canvaRow';
}> = React.memo(({
  template,
  isAr,
  storeName,
  productName,
  priceLabel,
  categoryName,
  activeImageUrl,
  layout = 'equal',
}) => {
  const isBlank = template.niche === 'blank';
  const canvasApprox = resolveCanvasApproxColor(
    template.backdropId,
    template.customSolidColor || '#ffffff',
  );
  const badge = template.elements.find((e) => e.type === 'badge');
  const badgeLabel = badge
    ? resolveCanvaLayerLabel(badge, { isAr, storeName, productName, priceLabel, categoryName })
    : '';

  const boxStyle: React.CSSProperties =
    layout === 'canvaRow'
      ? {
          height: HOME_THUMB_H,
          width: '100%',
          background: template.previewGradient || '#f1f5f9',
        }
      : {
          aspectRatio: '3 / 4',
          width: '100%',
          height: 'auto',
          background: template.previewGradient || '#f1f5f9',
        };

  return (
    <div
      className="relative overflow-hidden rounded-2xl ring-1 ring-black/5 shrink-0 shadow-sm"
      style={boxStyle}
    >
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        <div
          className="relative shrink-0 flex items-center justify-center"
          style={
            layout === 'equal'
              ? {
                  width: '100%',
                  height: '100%',
                  background: template.previewGradient || '#f1f5f9',
                }
              : {
                  aspectRatio: `${template.width} / ${template.height}`,
                  height: '100%',
                  maxWidth: '100%',
                  background: template.previewGradient || '#f1f5f9',
                }
          }
        >
          {!isBlank && template.productPosPct.scale > 0 && activeImageUrl ? (
            <img
              src={activeImageUrl}
              alt=""
              className="cs-home-thumb-img absolute inset-0 w-full h-full object-contain bg-white pointer-events-none"
              loading="lazy"
              decoding="async"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          ) : null}
        </div>
      </div>

      {badgeLabel && badge ? (
        <span
          className="absolute top-2.5 start-2.5 z-10 px-2 py-0.5 rounded-full text-[9px] font-black max-w-[80%] truncate shadow-sm backdrop-blur-sm"
          style={{
            color: ensureReadableTextStyle(badge.fontColor || '#fff', badge.bgColor || '#0f172a', canvasApprox)
              .fontColor,
            background:
              ensureReadableTextStyle(badge.fontColor || '#fff', badge.bgColor || '#0f172a', canvasApprox)
                .bgColor || '#0f172a',
          }}
        >
          {truncate(badgeLabel, 18)}
        </span>
      ) : null}

      {isBlank && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500 z-10">
          <FilePlus2 className="w-8 h-8 opacity-70" />
        </div>
      )}

      {template.tier === 'pro' ? (
        <span className="absolute bottom-2.5 end-2.5 z-10 text-[8.5px] font-black px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-sm shadow-sm">
          {isAr ? 'خاص' : 'Pro'}
        </span>
      ) : null}
    </div>
  );
});
PremadeThumb.displayName = 'PremadeThumb';

/** Memoized Professional / Imported Template Card */
const PptxGridCard: React.FC<{
  tpl: CanvaMyTemplate;
  isAr: boolean;
  isOpening: boolean;
  isFav: boolean;
  onOpen: (tpl: CanvaMyTemplate) => void;
  onToggleFav: (id: string, e: React.MouseEvent) => void;
  eager?: boolean;
  /** Bumps when /pptx-studio-pack/index.json loads so ASCII pack-bg thumbs re-bind */
  packIndexTick?: number;
}> = React.memo(({ tpl, isAr, isOpening, isFav, onOpen, onToggleFav, eager, packIndexTick = 0 }) => {
  const displayTitle = resolveDesignTitle(tpl, isAr);
  const badgeLabel =
    tpl.source === 'pptx' || String(tpl.id).startsWith('mytpl-pptx-') || String(tpl.id).startsWith('dsd-pptx-')
      ? isAr ? 'احترافي' : 'PRO'
      : tpl.source === 'psd'
        ? 'PSD'
        : isAr ? 'قالب' : 'Template';
  const previewSrc = resolvePackThumbUrl(tpl) || (/\/pptx-studio-pack\/images\/pack-bg-\d+\./i.test(String(tpl.previewDataUrl || '')) ? tpl.previewDataUrl : undefined);
  const [imgSrc, setImgSrc] = React.useState<string | undefined>(previewSrc);
  React.useEffect(() => {
    setImgSrc(previewSrc);
  }, [previewSrc, tpl.id, packIndexTick]);

  return (
    <div
      role="button"
      tabIndex={isOpening ? -1 : 0}
      aria-disabled={isOpening}
      onClick={() => {
        if (!isOpening) onOpen(tpl);
      }}
      onKeyDown={(e) => {
        if (isOpening) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(tpl);
        }
      }}
      className="cs-canva-home-card text-start cursor-pointer group flex flex-col min-w-0 h-full aria-disabled:opacity-60"
    >
      <div
        className="cs-home-thumb-frame relative w-full overflow-hidden rounded-2xl ring-1 ring-black/5 bg-white shadow-sm transition-shadow group-hover:shadow-md"
        style={{ height: HOME_THUMB_H }}
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt=""
            className="cs-home-thumb-img absolute inset-0 w-full h-full object-contain bg-white"
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={eager ? 'high' : 'auto'}
            onError={() => {
              const hit = matchPptxPackIndexItem(tpl);
              const fallback =
                (hit?.bgUrl && hit.bgUrl !== imgSrc ? hit.bgUrl : undefined) ||
                (hit?.previewUrl && hit.previewUrl !== imgSrc ? hit.previewUrl : undefined);
              if (fallback) setImgSrc(fallback);
              else setImgSrc(undefined);
            }}
          />
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[10px] font-bold text-slate-700 px-3 text-center bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-slate-200">
            <Presentation className="w-8 h-8 text-amber-600 opacity-90" />
            <span className="text-[10px] font-semibold text-slate-700">
              {isOpening ? (isAr ? 'جاري الفتح…' : 'Opening…') : stubLayerLabel(tpl, isAr)}
            </span>
          </span>
        )}

        <span className="absolute top-2 end-2 text-[8.5px] font-black px-2 py-0.5 rounded-full bg-black/60 text-white shadow-sm">
          {badgeLabel}
        </span>

        <button
          type="button"
          aria-label={isFav ? (isAr ? 'إزالة من المفضلة' : 'Remove favorite') : (isAr ? 'إضافة للمفضلة' : 'Add favorite')}
          onClick={(e) => onToggleFav(tpl.id, e)}
          className="absolute top-2 start-2 z-10 w-7 h-7 rounded-full bg-black/45 text-white flex items-center justify-center cursor-pointer hover:bg-black/65 transition-colors"
        >
          <Heart
            className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`}
            style={isFav ? { color: 'var(--accent)' } : undefined}
          />
        </button>
      </div>

      <div className="mt-2 flex flex-col gap-0.5 min-w-0 flex-1">
        <p
          className="cs-home-card-title text-xs sm:text-[13px] font-bold leading-snug break-words group-hover:text-[var(--accent)] transition-colors"
          style={{ color: 'var(--text)' }}
          dir="auto"
          title={displayTitle}
        >
          {displayTitle}
        </p>
        <div className="flex items-center gap-1.5 text-[10px] mt-auto" style={{ color: 'var(--muted)' }}>
          <span className="font-mono">{tpl.width}×{tpl.height}</span>
          <span className="opacity-40">•</span>
          <span>{stubLayerLabel(tpl, isAr)}</span>
        </div>
      </div>
    </div>
  );
});
PptxGridCard.displayName = 'PptxGridCard';

export const CanvaStudioHome: React.FC<Props> = ({
  store,
  isAr,
  activeImageUrl,
  previewProduct = null,
  onOpenEditor,
  refreshNonce = 0,
}) => {
  const [viewMode, setViewMode] = useState<'home' | 'all-pptx'>('home');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [hubTab, setHubTab] = useState<'home' | 'templates'>('home');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CanvaTemplateCategory>('all');
  const [langFilter, setLangFilter] = useState<'all' | 'en' | 'ar'>('all');
  /** Templates page size filter (Story / Post / Banner …) — WxH match only */
  const [sizeFilter, setSizeFilter] = useState<'all' | string>('all');
  const { toast } = useToast();
  const coverInputRef = React.useRef<HTMLInputElement | null>(null);
  const coverTargetIdRef = React.useRef<string | null>(null);
  const [myTemplates, setMyTemplates] = useState<CanvaMyTemplate[]>([]);
  const [pptxHydrating, setPptxHydrating] = useState(true);
  const [pptxOpeningId, setPptxOpeningId] = useState<string | null>(null);
  const [continueLimit, setContinueLimit] = useState(6);
  const [pptxLimit, setPptxLimit] = useState(6);
  const [pptxApiPage, setPptxApiPage] = useState(1);
  const [pptxApiHasMore, setPptxApiHasMore] = useState(false);
  const [pptxLoadingMore, setPptxLoadingMore] = useState(false);
  /** How many filtered cards to paint (window grows via infinite scroll). */
  const [templatesVisibleCount, setTemplatesVisibleCount] = useState(TEMPLATES_GRID_CHUNK);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [homeFontPreview, setHomeFontPreview] = useState(isAr ? 'Cairo' : 'Inter');
  const [showFontTools, setShowFontTools] = useState(false);
  /** Bumps when pack index loads so PPTX cards re-resolve bgUrl thumbs immediately */
  const [packIndexTick, setPackIndexTick] = useState(0);

  const forYouRef = React.useRef<HTMLDivElement | null>(null);
  const mixedSectionRef = React.useRef<HTMLDivElement | null>(null);
  const mixedRowRef = React.useRef<HTMLDivElement | null>(null);
  const pptxRowRef = React.useRef<HTMLDivElement | null>(null);
  const pptxSectionRef = React.useRef<HTMLDivElement | null>(null);
  const homeImportInputRef = React.useRef<HTMLInputElement | null>(null);
  const templatesSentinelRef = React.useRef<HTMLDivElement | null>(null);
  const templatesHydrateLockRef = React.useRef(false);

  useEffect(() => {
    let cancelled = false;
    setPptxHydrating(true);
    setPptxApiPage(1);

    // Failsafe: never leave home stuck loading
    const safetyTimer = window.setTimeout(() => {
      if (!cancelled) setPptxHydrating(false);
    }, 800);

    const patchPngThumbs = (rows: CanvaMyTemplate[]) =>
      rows.map((t) => {
        if (!isPptxOrImportTemplate(t)) return t;
        const next = resolvePackThumbUrl(t);
        // Prefer pack PNG path for grid — skip heavy canvas composites on home
        return next && next !== t.previewDataUrl ? { ...t, previewDataUrl: next } : t;
      });

    void (async () => {
      // 1) INSTANT paint from IndexedDB (0 network) — UI first
      try {
        const cached = await listMyCanvaTemplates(store.id);
        if (!cancelled) {
          setMyTemplates(cached);
          setPptxHydrating(false);
          window.clearTimeout(safetyTimer);
        }
      } catch {
        if (!cancelled) setPptxHydrating(false);
      }

      // 2) Pack index (cached) + lean API stubs in parallel — PNG thumbs without canvas warm
      try {
        const [, hydrateMod] = await Promise.all([
          // Bust once so live ASCII pack-bg-* index wins over stale Arabic image paths
          loadPptxPackIndex(true).catch(() => []),
          import('../../services/canvaPptxPackHydrate'),
        ]);
        if (cancelled) return;
        setPackIndexTick((n) => n + 1);

        // Re-patch cached rows now that pack index (bgUrl PNGs) is ready
        setMyTemplates((prev) => patchPngThumbs(prev));

        const result = await hydrateMod.hydratePptxStudioPackForStore(store.id, {
          page: 1,
          perPage: 6,
        });
        if (cancelled) return;
        setPptxApiHasMore(Boolean(result.hasMore));
        setPptxApiPage(result.page || 1);
        await hydrateMod.syncStudioSavesWithApi(store.id);
        if (cancelled) return;
        const rows = await listMyCanvaTemplates(store.id);
        if (!cancelled) {
          setMyTemplates(patchPngThumbs(rows));
          setPptxHydrating(false);
          window.clearTimeout(safetyTimer);
        }
        // No mount-time canvas composite warm — home uses PNG bgUrl directly (full speed).
        // Click still loads full layers (fonts/icons/bg) via ensurePptxTemplateLayers.
      } catch {
        if (!cancelled) setPptxHydrating(false);
      }
    })();
    setFavoriteIds(listCanvaFavoriteIds(store.id));
    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
    };
  }, [store.id, refreshNonce]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const toggleFavorite = (templateId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCanvaFavorite(store.id, templateId);
    setFavoriteIds(listCanvaFavoriteIds(store.id));
  };

  const storeName = (isAr ? store.nameAr || store.name : store.name) || '';
  const productName = previewProduct
    ? (isAr ? previewProduct.nameAr || previewProduct.name : previewProduct.name) || ''
    : '';
  const priceLabel =
    previewProduct?.price != null && previewProduct.price !== ''
      ? `${previewProduct.price} ${'⃁'}`
      : '';
  const categoryName = previewProduct
    ? (isAr ? previewProduct.categoryAr || previewProduct.category : previewProduct.category) || ''
    : '';

  const catalogList = useMemo(() => {
    let list = listCanvaTemplatesForStore(store, 'all').filter((t) => t.niche !== 'blank');
    if (categoryFilter !== 'all') {
      list = list.filter((t) => t.category === categoryFilter);
    }
    if (langFilter === 'en') {
      list = list.filter((t) => detectTemplateLanguage(t) !== 'ar');
    } else if (langFilter === 'ar') {
      list = list.filter(
        (t) => detectTemplateLanguage(t) === 'ar' || detectTemplateLanguage(t) === 'universal',
      );
    }
    if (deferredSearch.trim()) {
      const q = deferredSearch.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.nameEn.toLowerCase().includes(q) ||
          t.nameAr.includes(deferredSearch.trim()) ||
          t.category.includes(q),
      );
    }
    return list;
  }, [store, deferredSearch, categoryFilter, langFilter]);

  /** Section 1 — for you: prefer social / square-ish unlocked templates (respect niche filter) */
  const forYouTemplates = useMemo(() => {
    const unlocked = catalogList.filter((t) => isCanvaTemplateUnlocked(t, store));
    if (categoryFilter !== 'all') return unlocked.slice(0, 14);
    const social = unlocked.filter((t) => t.category === 'social');
    const pool = social.length >= 6 ? social : unlocked;
    return pool.slice(0, 14);
  }, [catalogList, store, categoryFilter]);

  /** PowerPoint / imported packs — this store_id only */
  const pptxDesigns = useMemo(() => {
    let list = myTemplates.filter((t) => t.storeId === store.id && isPptxOrImportTemplate(t));

    // Category filter
    if (categoryFilter !== 'all') {
      list = list.filter((t) => t.category === categoryFilter);
    }

    // Size / format filter (Templates library)
    if (sizeFilter !== 'all') {
      const chip = FORMAT_CHIPS.find((c) => c.id === sizeFilter);
      if (chip) {
        list = list.filter((t) => t.width === chip.w && t.height === chip.h);
      }
    }

    // Language filter
    if (langFilter === 'en') {
      list = list.filter((t) => detectTemplateLanguage(t) !== 'ar');
    } else if (langFilter === 'ar') {
      list = list.filter((t) => detectTemplateLanguage(t) === 'ar' || detectTemplateLanguage(t) === 'universal');
    }

    // Deferred search filter
    if (deferredSearch.trim()) {
      const q = deferredSearch.trim().toLowerCase();
      list = list.filter((t) => {
        const enTitle = resolveDesignTitle(t, false).toLowerCase();
        const arTitle = resolveDesignTitle(t, true);
        return (
          enTitle.includes(q) ||
          arTitle.includes(deferredSearch.trim()) ||
          t.category.includes(q)
        );
      });
    }

    return [...list].sort((a, b) =>
      String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')),
    );
  }, [myTemplates, store.id, deferredSearch, categoryFilter, langFilter, sizeFilter]);

  const visiblePptxDesigns = useMemo(
    () => pptxDesigns.slice(0, Math.max(TEMPLATES_GRID_CHUNK, templatesVisibleCount)),
    [pptxDesigns, templatesVisibleCount],
  );

  const loadMorePptx = async () => {
    if (pptxLoadingMore || templatesHydrateLockRef.current) return;
    // Local window first (no network) — 1000+ paint stays lean
    if (viewMode === 'all-pptx' && templatesVisibleCount < pptxDesigns.length) {
      setTemplatesVisibleCount((n) => Math.min(n + TEMPLATES_GRID_CHUNK, pptxDesigns.length));
      return;
    }
    if (pptxLimit < pptxDesigns.length) {
      setPptxLimit((n) => n + 12);
      if (viewMode === 'all-pptx') {
        setTemplatesVisibleCount((n) => n + TEMPLATES_GRID_CHUNK);
      }
      return;
    }
    if (!pptxApiHasMore) {
      setPptxLimit((n) => Math.max(n, pptxDesigns.length || 12));
      setTemplatesVisibleCount((n) => Math.max(n, pptxDesigns.length || TEMPLATES_GRID_CHUNK));
      return;
    }
    setPptxLoadingMore(true);
    templatesHydrateLockRef.current = true;
    try {
      const nextPage = pptxApiPage + 1;
      const perPage = viewMode === 'all-pptx' ? TEMPLATES_HYDRATE_PER_PAGE : 15;
      const { hydratePptxStudioPackForStore } = await import('../../services/canvaPptxPackHydrate');
      const result = await hydratePptxStudioPackForStore(store.id, { page: nextPage, perPage });
      setPptxApiPage(result.page || nextPage);
      setPptxApiHasMore(Boolean(result.hasMore));
      const rows = await listMyCanvaTemplates(store.id);
      setMyTemplates(rows);
      setPptxLimit((n) => n + (viewMode === 'all-pptx' ? TEMPLATES_GRID_CHUNK : 12));
      if (viewMode === 'all-pptx') {
        setTemplatesVisibleCount((n) => n + TEMPLATES_GRID_CHUNK);
      }
    } catch {
      /* keep current */
    } finally {
      templatesHydrateLockRef.current = false;
      setPptxLoadingMore(false);
    }
  };

  const openTemplatesPage = React.useCallback(() => {
    setHubTab('templates');
    setTemplatesVisibleCount(TEMPLATES_GRID_CHUNK);
    setViewMode('all-pptx');
  }, []);

  const openHomePage = React.useCallback(() => {
    setHubTab('home');
    setViewMode('home');
  }, []);

  // Reset window when filters change (Templates library)
  useEffect(() => {
    if (viewMode !== 'all-pptx') return;
    setTemplatesVisibleCount(TEMPLATES_GRID_CHUNK);
  }, [categoryFilter, langFilter, sizeFilter, deferredSearch, viewMode]);

  // Templates page enter — prefetch 2 lean API pages (~96 stubs) for instant grid
  useEffect(() => {
    if (viewMode !== 'all-pptx') return;
    let cancelled = false;
    void (async () => {
      try {
        await loadPptxPackIndex(true).catch(() => []);
        if (cancelled) return;
        setPackIndexTick((n) => n + 1);
        const { hydratePptxStudioPackForStore } = await import('../../services/canvaPptxPackHydrate');
        let page = 1;
        let hasMore = true;
        for (let i = 0; i < 2 && hasMore && !cancelled; i += 1) {
          const result = await hydratePptxStudioPackForStore(store.id, {
            page,
            perPage: TEMPLATES_HYDRATE_PER_PAGE,
          });
          hasMore = Boolean(result.hasMore);
          page = (result.page || page) + 1;
          if (!cancelled) {
            setPptxApiPage(result.page || page - 1);
            setPptxApiHasMore(hasMore);
          }
        }
        if (cancelled) return;
        const rows = await listMyCanvaTemplates(store.id);
        if (!cancelled) {
          setMyTemplates(
            rows.map((t) => {
              if (!isPptxOrImportTemplate(t)) return t;
              const next = resolvePackThumbUrl(t);
              return next && next !== t.previewDataUrl ? { ...t, previewDataUrl: next } : t;
            }),
          );
          setPptxHydrating(false);
        }
      } catch {
        if (!cancelled) setPptxHydrating(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [viewMode, store.id]);

  // Infinite scroll sentinel — Templates library only
  useEffect(() => {
    if (viewMode !== 'all-pptx') return;
    const el = templatesSentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.some((e) => e.isIntersecting);
        if (!hit) return;
        if (templatesVisibleCount < pptxDesigns.length || pptxApiHasMore) {
          void loadMorePptx();
        }
      },
      { root: null, rootMargin: '480px 0px', threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadMore closes over latest via refs/state; sentinel rebinds on key deps
  }, [viewMode, templatesVisibleCount, pptxDesigns.length, pptxApiHasMore, pptxLoadingMore]);

  /** Section 2 — continue designing: merchant-saved (non-pack) designs */
  const continueDesigns = useMemo(() => {
    let list = myTemplates.filter(
      (t) => t.storeId === store.id && (!isPptxOrImportTemplate(t) || t.source === 'studio'),
    );
    if (categoryFilter !== 'all') {
      list = list.filter((t) => t.category === categoryFilter);
    }
    if (langFilter === 'en') {
      list = list.filter((t) => detectTemplateLanguage(t) !== 'ar');
    } else if (langFilter === 'ar') {
      list = list.filter(
        (t) => detectTemplateLanguage(t) === 'ar' || detectTemplateLanguage(t) === 'universal',
      );
    }
    if (deferredSearch.trim()) {
      const q = deferredSearch.trim().toLowerCase();
      list = list.filter(
        (t) =>
          resolveDesignTitle(t, false).toLowerCase().includes(q) ||
          resolveDesignTitle(t, true).includes(deferredSearch.trim()) ||
          t.category.includes(q),
      );
    }
    if (favoritesOnly) {
      list = list.filter((t) => favoriteSet.has(t.id) || isCanvaFavorite(store.id, t.id));
    }
    list = [...list].sort((a, b) => {
      const af = favoriteSet.has(a.id) ? 1 : 0;
      const bf = favoriteSet.has(b.id) ? 1 : 0;
      if (af !== bf) return bf - af;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    return list;
  }, [myTemplates, store.id, deferredSearch, favoritesOnly, favoriteSet, categoryFilter, langFilter]);

  /** Soft / old Continue thumbs → rebuild at most 3 (idle) so Design Studio never hangs */
  const softThumbFixedRef = React.useRef<Set<string>>(new Set());
  useEffect(() => {
    softThumbFixedRef.current = new Set();
  }, [store.id, refreshNonce]);

  useEffect(() => {
    let cancelled = false;
    const softOnes = continueDesigns
      .slice(0, 3)
      .filter(
        (t) =>
          (t.source === 'studio' || t.source === 'image' || t.source === 'psd') &&
          !t.customCover &&
          isSoftHomeThumb(t.previewDataUrl) &&
          !softThumbFixedRef.current.has(t.id),
      );
    if (softOnes.length === 0) return;

    const runOne = async (t: (typeof softOnes)[number]) => {
      if (cancelled) return;
      softThumbFixedRef.current.add(t.id);
      try {
        if (!(await probeSoftHomeThumb(t.previewDataUrl))) return;
        const full = await getMyCanvaTemplate(store.id, t.id);
        if (!full?.layers?.length) return;
        let next: string | undefined;
        if (
          full.previewDataUrl?.startsWith('data:image/png') &&
          full.previewDataUrl.length > 400_000
        ) {
          next = await optimizeHomeThumb(full.previewDataUrl);
        } else {
          // Cap composite size — home thumb only; full layers stay in IndexedDB
          const raw = await renderLayersToCompositeThumb(
            full.layers,
            full.width || 1080,
            full.height || 1080,
            480,
          );
          next = raw ? await optimizeHomeThumb(raw) : undefined;
        }
        if (!next || cancelled || next === t.previewDataUrl) return;
        await updateMyCanvaTemplatePreview(store.id, t.id, next);
        if (!cancelled) {
          setMyTemplates((prev) =>
            prev.map((row) => (row.id === t.id ? { ...row, previewDataUrl: next } : row)),
          );
        }
      } catch {
        softThumbFixedRef.current.delete(t.id);
      }
    };

    const start = window.setTimeout(() => {
      const idle =
        typeof window.requestIdleCallback === 'function'
          ? window.requestIdleCallback
          : (cb: IdleRequestCallback) => window.setTimeout(() => cb({ didTimeout: false, timeRemaining: () => 12 } as IdleDeadline), 1200);
      idle(() => {
        void (async () => {
          for (const t of softOnes) {
            if (cancelled) return;
            await runOne(t);
            await new Promise((r) => window.setTimeout(r, 80));
          }
        })();
      });
    }, 1800);

    return () => {
      cancelled = true;
      window.clearTimeout(start);
    };
  }, [continueDesigns, store.id, refreshNonce]);

  /** For you — PRO pack + premade only (never soft Continue saves — those blur the row) */
  const forYouMixed = useMemo(() => {
    type Row = { kind: 'pptx'; tpl: CanvaMyTemplate } | { kind: 'premade'; tpl: CanvaDesignTemplate };
    const rows: Row[] = [];
    const pro = pptxDesigns.filter((t) => isPptxOrImportTemplate(t)).slice(0, 9);
    const premade = forYouTemplates.slice(0, 5);
    let pi = 0;
    let mi = 0;
    while (rows.length < 10 && (pi < pro.length || mi < premade.length)) {
      if (pi < pro.length) {
        rows.push({ kind: 'pptx', tpl: pro[pi] });
        pi += 1;
      }
      if (mi < premade.length && rows.length < 10) {
        rows.push({ kind: 'premade', tpl: premade[mi] });
        mi += 1;
      }
    }
    if (rows.length === 0) {
      return forYouTemplates.slice(0, 10).map((tpl) => ({ kind: 'premade' as const, tpl }));
    }
    return rows;
  }, [pptxDesigns, forYouTemplates]);

  /** Section 3 — mixed sizes carousel (square + portrait + landscape) */
  const mixedTemplates = useMemo(() => {
    const unlocked = catalogList.filter((t) => isCanvaTemplateUnlocked(t, store));
    const byRatio = (t: CanvaDesignTemplate) => {
      const r = t.width / Math.max(1, t.height);
      if (r < 0.75) return 0; // tall
      if (r > 1.25) return 2; // wide
      return 1; // square
    };
    const tall = unlocked.filter((t) => byRatio(t) === 0);
    const square = unlocked.filter((t) => byRatio(t) === 1);
    const wide = unlocked.filter((t) => byRatio(t) === 2);
    const mixed: CanvaDesignTemplate[] = [];
    const max = Math.max(tall.length, square.length, wide.length, 1);
    for (let i = 0; i < max && mixed.length < 24; i++) {
      if (square[i]) mixed.push(square[i]);
      if (tall[i]) mixed.push(tall[i]);
      if (wide[i]) mixed.push(wide[i]);
    }
    return mixed.length > 0 ? mixed : unlocked.slice(0, 18);
  }, [catalogList, store]);

  const openPremade = (tpl: CanvaDesignTemplate) => {
    if (!isCanvaTemplateUnlocked(tpl, store)) return;
    onOpenEditor({ kind: 'premade', template: tpl });
  };

  /** Lazy-load PPTX layers only when merchant clicks (keeps home ultra fast). */
  const openMineTemplate = async (tpl: CanvaMyTemplate) => {
    if (pptxOpeningId) return;
    setPptxOpeningId(tpl.id);
    try {
      // Home list is lean (layers stripped) — always read full IndexedDB row first
      const { getMyCanvaTemplate } = await import('../../services/canvaMyTemplates');
      let ready = (await getMyCanvaTemplate(store.id, tpl.id)) || tpl;
      if (!ready.previewDataUrl && tpl.previewDataUrl) {
        ready = { ...ready, previewDataUrl: tpl.previewDataUrl };
      }
      if (!ready.layers?.length) {
        try {
          const { ensurePptxTemplateLayers } = await import('../../services/canvaPptxPackHydrate');
          ready = await ensurePptxTemplateLayers(store.id, ready);
        } catch {
          /* fall through to preview-only open */
        }
      }
      // Last resort: open preview artwork so editor is never blank for a visible card
      if (!ready.layers?.length) {
        const thumb =
          resolvePackThumbUrl(ready) ||
          resolvePackThumbUrl(tpl) ||
          ready.previewDataUrl ||
          tpl.previewDataUrl;
        if (thumb) {
          const w = ready.width || tpl.width || 1080;
          const h = ready.height || tpl.height || 1080;
          ready = {
            ...ready,
            width: w,
            height: h,
            layers: [
              {
                id: `el-preview-${ready.id}`,
                type: 'image',
                text: '',
                x: Math.round(w / 2),
                y: Math.round(h / 2),
                width: w,
                height: h,
                fontSize: 16,
                fontColor: '#0f172a',
                opacity: 1,
                imageUrl: thumb,
              },
            ],
            layerCount: 1,
          };
        }
      }
      if (!ready.layers?.length) {
        // Still empty — do not leave UI stuck on Opening…
        return;
      }
      onOpenEditor({ kind: 'mine', template: ready });
    } finally {
      setPptxOpeningId(null);
    }
  };

  const openFormat = (chip: FormatChip) => {
    if (chip.category) setCategoryFilter(chip.category);
    onOpenEditor({
      kind: 'blank',
      width: chip.w,
      height: chip.h,
      label: isAr ? chip.labelAr : chip.labelEn,
      blankId: chip.blankId,
    });
  };

  const applyNicheFilter = (id: 'all' | CanvaTemplateCategory) => {
    setCategoryFilter(id);
    setHubTab(id === 'all' ? 'home' : 'templates');
  };

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.7), behavior: 'smooth' });
  };

  /** Preload heavy editor on hover so click opens with 0ms latency */
  const handlePreloadEditor = React.useCallback(() => {
    void import('./CanvaImageStudioModal');
  }, []);

  const sectionHead = (title: string, onSeeAll?: () => void) => (
    <div className="flex items-center justify-between gap-3 mb-3">
      <h2 className="cs-canva-home-title text-lg sm:text-xl font-black tracking-tight" style={{ color: 'var(--text)' }}>
        {title}
      </h2>
      {onSeeAll ? (
        <button
          type="button"
          onClick={onSeeAll}
          className="cs-canva-home-link cs-see-all-btn cursor-pointer shrink-0 hover:underline transition-all"
          style={{ color: 'var(--accent)' }}
        >
          {isAr ? 'الكل' : 'All'}
        </button>
      ) : null}
    </div>
  );

  // ═════════════════════════════════════════════════════════════════════════
  // VIEW MODE: TEMPLATES LIBRARY (Dedicated Full Page — 1000+ windowed)
  // ═════════════════════════════════════════════════════════════════════════
  if (viewMode === 'all-pptx') {
    const showing = visiblePptxDesigns.length;
    const totalFiltered = pptxDesigns.length;
    const hasMoreToShow = showing < totalFiltered || pptxApiHasMore;

    return (
      <div
        className="cs-canva-home cs-templates-library u-page w-full min-w-0 max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 pb-10"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Sticky modern filter chrome */}
        <div className="cs-templates-library-sticky sticky top-0 z-30 -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 pt-2 pb-3 mb-4">
          <div className="flex items-center justify-between gap-3 pt-1 pb-3">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <button
                type="button"
                onClick={openHomePage}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-black cursor-pointer cs-canva-home-pill hover:scale-[1.02] transition-transform"
                style={{ color: 'var(--text)', borderColor: 'var(--border)' }}
              >
                {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{isAr ? 'العودة للرئيسية' : 'Back to Studio Home'}</span>
              </button>
              <div className="inline-flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={openHomePage}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black border cursor-pointer cs-canva-home-pill"
                  style={{ color: 'var(--text)', borderColor: 'var(--glass-border, var(--border))' }}
                >
                  <Home className="w-3.5 h-3.5" />
                  {isAr ? 'الرئيسية' : 'Home'}
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black border cursor-default text-white border-transparent"
                  style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}
                  aria-current="page"
                >
                  <LayoutTemplate className="w-3.5 h-3.5" />
                  {isAr ? 'القوالب' : 'Templates'}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => homeImportInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black text-white cursor-pointer shadow-sm hover:opacity-95 shrink-0"
              style={{ background: 'var(--accent)' }}
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'استيراد ملف جديد' : 'Import New File'}</span>
              <span className="sm:hidden">{isAr ? 'استيراد' : 'Import'}</span>
            </button>
          </div>

          <div className="cs-canva-home-glass rounded-3xl p-4 sm:p-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
              <div className="min-w-0">
                <h1 className="text-lg sm:text-2xl font-black tracking-tight truncate" style={{ color: 'var(--text)' }}>
                  {isAr ? 'مكتبة القوالب' : 'Templates Library'}
                </h1>
                <p className="text-[11px] sm:text-sm mt-0.5 flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--muted)' }}>
                  <Filter className="w-3.5 h-3.5 shrink-0" aria-hidden />
                  <span>
                    {isAr
                      ? `عرض ${showing} من ${totalFiltered}${pptxApiHasMore ? '+' : ''} تصميم — هذا المتجر فقط`
                      : `Showing ${showing} of ${totalFiltered}${pptxApiHasMore ? '+' : ''} designs — this store only`}
                  </span>
                </p>
              </div>
              <div className="w-full lg:w-80 shrink-0">
                <label className="cs-canva-home-search flex items-center gap-2 rounded-full border px-3.5 py-2.5">
                  <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={isAr ? 'ابحث في القوالب…' : 'Search templates…'}
                    className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm outline-none"
                    style={{ color: 'var(--text)' }}
                    autoComplete="off"
                  />
                  {search ? (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="text-xs opacity-60 hover:opacity-100"
                      aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                    >
                      ✕
                    </button>
                  ) : null}
                </label>
              </div>
            </div>

            {/* Format size chips */}
            <div className="mt-3.5 flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
              <button
                type="button"
                onClick={() => setSizeFilter('all')}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-black border cursor-pointer transition-transform hover:scale-[1.03] ${
                  sizeFilter === 'all' ? 'text-white border-transparent' : 'cs-canva-home-pill'
                }`}
                style={
                  sizeFilter === 'all'
                    ? { background: 'var(--accent)', borderColor: 'var(--accent)' }
                    : { color: 'var(--text)', borderColor: 'var(--border)' }
                }
              >
                {isAr ? 'كل المقاسات' : 'All sizes'}
              </button>
              {FORMAT_CHIPS.filter((c) => c.id !== 'blank').map((chip) => {
                const Icon = chip.Icon;
                const active = sizeFilter === chip.id;
                return (
                  <button
                    key={`tpl-size-${chip.id}`}
                    type="button"
                    onClick={() => setSizeFilter(chip.id)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-black border cursor-pointer transition-transform hover:scale-[1.03] ${
                      active ? 'text-white border-transparent' : 'cs-canva-home-pill'
                    }`}
                    style={
                      active
                        ? { background: FORMAT_CHIP_TONE[chip.id] || 'var(--accent)', borderColor: 'transparent' }
                        : { color: 'var(--text)', borderColor: 'var(--border)' }
                    }
                    title={`${chip.w}×${chip.h}`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden />
                    {isAr ? chip.labelAr : chip.labelEn}
                  </button>
                );
              })}
            </div>

            {/* Category + language */}
            <div className="mt-3 pt-3 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {CATEGORY_FILTERS.map((cat) => (
                  <button
                    key={`tpl-cat-${cat.id}`}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-[10px] sm:text-[11px] font-black border cursor-pointer transition-transform hover:scale-[1.03] ${
                      categoryFilter === cat.id ? 'text-white border-transparent shadow-sm' : 'cs-canva-home-pill'
                    }`}
                    style={
                      categoryFilter === cat.id
                        ? { background: cat.tone, borderColor: 'transparent' }
                        : { color: 'var(--text)', borderColor: 'var(--border)' }
                    }
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: categoryFilter === cat.id ? '#fff' : cat.tone }}
                      aria-hidden
                    />
                    {isAr ? cat.labelAr : cat.labelEn}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'all' as const, en: 'All languages', ar: 'كل اللغات' },
                    { id: 'en' as const, en: 'English', ar: 'إنجليزية' },
                    { id: 'ar' as const, en: 'Arabic', ar: 'عربية' },
                  ] as const
                ).map((lang) => (
                  <button
                    key={`tpl-lang-${lang.id}`}
                    type="button"
                    onClick={() => setLangFilter(lang.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-black border cursor-pointer ${
                      langFilter === lang.id ? 'text-white border-transparent' : 'cs-canva-home-pill'
                    }`}
                    style={
                      langFilter === lang.id
                        ? { background: 'var(--accent)', borderColor: 'var(--accent)' }
                        : { color: 'var(--text)', borderColor: 'var(--border)' }
                    }
                  >
                    {isAr ? lang.ar : lang.en}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Windowed grid — never mount 1000+ DOM nodes at once */}
        {pptxHydrating && totalFiltered === 0 ? (
          <div className="cs-templates-library-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={`tpl-skel-${i}`}
                className="rounded-2xl overflow-hidden ring-1 ring-black/5"
                style={{ height: HOME_THUMB_H + 52, background: 'color-mix(in srgb, var(--muted) 12%, transparent)' }}
                aria-hidden
              />
            ))}
          </div>
        ) : totalFiltered === 0 ? (
          <div className="cs-canva-home-glass rounded-3xl p-12 text-center space-y-3">
            <p className="text-base font-bold" style={{ color: 'var(--text)' }}>
              {isAr ? 'لا توجد قوالب مطابقة للتصفية الحالية' : 'No templates match your current filters'}
            </p>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {isAr ? 'جرّب إعادة ضبط خيارات البحث أو التصنيف' : 'Try resetting your search or category filters'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('all');
                setLangFilter('all');
                setSizeFilter('all');
              }}
              className="px-4 py-2 rounded-full text-xs font-black border cursor-pointer cs-canva-home-pill"
              style={{ color: 'var(--text)', borderColor: 'var(--border)' }}
            >
              {isAr ? 'إعادة ضبط التصفية' : 'Reset Filters'}
            </button>
          </div>
        ) : (
          <>
            <div className="cs-templates-library-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 sm:gap-4">
              {visiblePptxDesigns.map((tpl, idx) => (
                <PptxGridCard
                  key={`all-pptx-${tpl.id}`}
                  tpl={tpl}
                  isAr={isAr}
                  isOpening={pptxOpeningId === tpl.id}
                  isFav={favoriteSet.has(tpl.id)}
                  onOpen={openMineTemplate}
                  onToggleFav={toggleFavorite}
                  packIndexTick={packIndexTick}
                  eager={idx < 6}
                />
              ))}
            </div>

            <div ref={templatesSentinelRef} className="h-8 w-full" aria-hidden />

            {hasMoreToShow ? (
              <div className="mt-4 mb-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => void loadMorePptx()}
                  disabled={pptxLoadingMore}
                  className="px-6 py-2.5 rounded-full text-xs font-black border cursor-pointer cs-canva-home-pill shadow-sm hover:scale-[1.02] transition-transform disabled:opacity-60"
                  style={{ color: 'var(--text)', borderColor: 'var(--border)' }}
                >
                  {pptxLoadingMore
                    ? isAr
                      ? 'جاري تحميل المزيد…'
                      : 'Loading more…'
                    : isAr
                      ? 'تحميل المزيد من القوالب'
                      : 'Load More Templates'}
                </button>
              </div>
            ) : (
              <p className="mt-6 text-center text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                {isAr ? `تم عرض كل القوالب (${totalFiltered})` : `All templates shown (${totalFiltered})`}
              </p>
            )}
          </>
        )}

        <input
          ref={homeImportInputRef}
          type="file"
          accept=".pptx,.ppt,.psd,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint,image/vnd.adobe.photoshop,image/png,image/jpeg,image/webp,image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) {
              onOpenEditor({ kind: 'import' });
              return;
            }
            onOpenEditor({ kind: 'import', file });
          }}
        />
      </div>
    );
  }

  // ═════════════════════════════════════════════════════════════════════════
  // VIEW MODE: HOME
  // ═════════════════════════════════════════════════════════════════════════
  return (
    <div
      className="cs-canva-home u-page w-full min-w-0 max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 pb-8 rounded-2xl"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Hero — own glass panel */}
      <section className="cs-canva-home-glass cs-canva-home-hero relative overflow-hidden rounded-3xl mt-2 mb-5 px-4 sm:px-8 pt-8 pb-6 text-center">
        <div className="cs-canva-home-hero-glow pointer-events-none" aria-hidden />
        <h1
          className="relative text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight max-w-3xl mx-auto leading-snug"
          style={{ color: 'var(--accent)' }}
        >
          {isAr ? 'ماذا ستصمم اليوم؟' : 'What will you design today?'}
        </h1>

        <div className="relative mt-4 flex items-center justify-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setHubTab('home')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black border cursor-pointer ${
              hubTab === 'home' ? 'text-white border-transparent' : 'cs-canva-home-pill'
            }`}
            style={
              hubTab === 'home'
                ? { background: 'var(--accent)', borderColor: 'var(--accent)' }
                : { color: 'var(--text)', borderColor: 'var(--glass-border, var(--border))' }
            }
          >
            <Home className="w-3.5 h-3.5" />
            {isAr ? 'الرئيسية' : 'Home'}
          </button>
          <button
            type="button"
            onClick={openTemplatesPage}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black border cursor-pointer ${
              hubTab === 'templates' ? 'text-white border-transparent' : 'cs-canva-home-pill'
            }`}
            style={
              hubTab === 'templates'
                ? { background: 'var(--accent)', borderColor: 'var(--accent)' }
                : { color: 'var(--text)', borderColor: 'var(--glass-border, var(--border))' }
            }
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            {isAr ? 'القوالب' : 'Templates'}
          </button>
        </div>

        <div className="relative mt-4 max-w-2xl mx-auto">
          <label className="cs-canva-home-search flex items-center gap-2 rounded-full border px-4 py-2.5 focus-within:ring-2 focus-within:ring-[color-mix(in_srgb,var(--accent)_35%,transparent)]">
            <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isAr ? 'ابحث عن قوالب وتصاميم…' : 'Search templates and designs…'
              }
              className="flex-1 min-w-0 bg-transparent text-sm outline-none"
              style={{ color: 'var(--text)' }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-xs opacity-60 hover:opacity-100"
              >
                ✕
              </button>
            )}
          </label>
        </div>

        {/* Create formats — Canva circular rainbow icons */}
        <div className="relative mt-6 flex gap-3 sm:gap-3.5 overflow-x-auto pb-2 justify-start sm:justify-center scrollbar-thin px-1">
          {FORMAT_CHIPS.map((chip) => {
            const Icon = chip.Icon;
            const tone = FORMAT_CHIP_TONE[chip.id] || 'var(--accent)';
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => openFormat(chip)}
                className="cs-canva-home-chip shrink-0 flex flex-col items-center gap-1.5 w-[4.1rem] sm:w-[4.5rem] cursor-pointer group"
                title={`${chip.w}×${chip.h}`}
              >
                <span
                  className="cs-canva-home-chip-orb w-12 h-12 sm:w-[3.35rem] sm:h-[3.35rem] rounded-full flex items-center justify-center text-white shadow-md ring-2 ring-white/70"
                  style={{ background: tone }}
                >
                  <Icon className="w-5 h-5" strokeWidth={2.25} />
                </span>
                <span className="text-[10px] font-bold truncate w-full text-center" style={{ color: 'var(--text)' }}>
                  {isAr ? chip.labelAr : chip.labelEn}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => homeImportInputRef.current?.click()}
            className="cs-canva-home-chip shrink-0 flex flex-col items-center gap-1.5 w-[4.1rem] cursor-pointer group"
            title={isAr ? 'استيراد PPTX / PSD / صورة' : 'Import PPTX / PSD / Image'}
          >
            <span
              className="cs-canva-home-chip-orb w-12 h-12 rounded-full flex items-center justify-center text-white shadow-md ring-2 ring-white/70"
              style={{ background: 'linear-gradient(145deg,#1d8b94,#0f766e)' }}
            >
              <Upload className="w-5 h-5" />
            </span>
            <span className="text-[10px] font-bold truncate w-full text-center" style={{ color: 'var(--text)' }}>
              {isAr ? 'استيراد' : 'Import'}
            </span>
          </button>
          <button
            type="button"
            onClick={openTemplatesPage}
            className="cs-canva-home-chip shrink-0 flex flex-col items-center gap-1.5 w-[4.1rem] cursor-pointer group"
            title={isAr ? 'كل القوالب الاحترافية' : 'All PRO templates'}
          >
            <span
              className="cs-canva-home-chip-orb w-12 h-12 rounded-full flex items-center justify-center text-white shadow-md ring-2 ring-white/70"
              style={{ background: 'linear-gradient(145deg,#7c3aed,#db2777)' }}
            >
              <Presentation className="w-5 h-5" />
            </span>
            <span className="text-[10px] font-bold truncate w-full text-center" style={{ color: 'var(--text)' }}>
              {isAr ? 'احترافي' : 'PRO'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowFontTools((v) => !v)}
            className="cs-canva-home-chip shrink-0 flex flex-col items-center gap-1.5 w-[4.1rem] cursor-pointer group"
            title={isAr ? 'الخطوط' : 'Fonts'}
          >
            <span
              className="cs-canva-home-chip-orb w-12 h-12 rounded-full flex items-center justify-center text-white shadow-md ring-2 ring-white/70"
              style={{ background: 'linear-gradient(145deg,#475569,#334155)' }}
            >
              <Type className="w-5 h-5" />
            </span>
            <span className="text-[10px] font-bold truncate w-full text-center" style={{ color: 'var(--text)' }}>
              {isAr ? 'الخطوط' : 'Fonts'}
            </span>
          </button>
        </div>

        {/* Niche + language filters — apply to ALL home sections */}
        <div className="relative mt-4 flex flex-col items-center gap-2">
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {CATEGORY_FILTERS.map((cat) => (
              <button
                key={`home-niche-${cat.id}`}
                type="button"
                onClick={() => applyNicheFilter(cat.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-[10px] sm:text-[11px] font-black border cursor-pointer transition-transform hover:scale-[1.03] ${
                  categoryFilter === cat.id ? 'text-white border-transparent shadow-sm' : 'cs-canva-home-pill'
                }`}
                style={
                  categoryFilter === cat.id
                    ? { background: cat.tone, borderColor: 'transparent' }
                    : { color: 'var(--text)', borderColor: 'var(--glass-border, var(--border))' }
                }
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: categoryFilter === cat.id ? '#fff' : cat.tone }}
                  aria-hidden
                />
                {isAr ? cat.labelAr : cat.labelEn}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {(['all', 'en', 'ar'] as const).map((lang) => (
              <button
                key={`home-lang-${lang}`}
                type="button"
                onClick={() => setLangFilter(lang)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-black border cursor-pointer ${
                  langFilter === lang ? 'text-white border-transparent' : 'cs-canva-home-pill'
                }`}
                style={
                  langFilter === lang
                    ? { background: 'var(--accent)', borderColor: 'var(--accent)' }
                    : { color: 'var(--text)', borderColor: 'var(--border)' }
                }
              >
                {lang === 'all'
                  ? isAr
                    ? 'كل اللغات'
                    : 'All languages'
                  : lang === 'en'
                    ? isAr
                      ? 'إنجليزي'
                      : 'English'
                    : isAr
                      ? 'عربي'
                      : 'Arabic'}
              </button>
            ))}
          </div>
          {(categoryFilter !== 'all' || langFilter !== 'all' || search.trim()) && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setLangFilter('all');
                setSearch('');
              }}
              className="text-[10px] font-bold cursor-pointer hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              {isAr ? 'إعادة ضبط البحث والتصفية' : 'Reset search & filters'}
            </button>
          )}
        </div>

        {showFontTools ? (
          <div className="mt-4 max-w-md mx-auto text-start space-y-1.5 rounded-2xl border px-3 py-3" style={{ borderColor: 'var(--border)' }}>
            <p className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
              {isAr
                ? `خطوط المتجر — عربي ${STORE_ARABIC_FONT_COUNT} · إنجليزي ${STORE_ENGLISH_FONT_COUNT}`
                : `Store fonts — Arabic ${STORE_ARABIC_FONT_COUNT} · English ${STORE_ENGLISH_FONT_COUNT}`}
            </p>
            <StoreFontSelect
              isAr={isAr}
              value={homeFontPreview}
              onChange={(face) => {
                setHomeFontPreview(face);
                ensureStoreGoogleFontLoaded(face);
              }}
              className="w-full"
            />
            <button
              type="button"
              onClick={() => onOpenEditor({ kind: 'fonts' })}
              className="text-[10px] font-bold cursor-pointer hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              {isAr ? 'فتح محرر الخطوط' : 'Open fonts in editor'}
            </button>
          </div>
        ) : null}
        <input
          ref={homeImportInputRef}
          type="file"
          accept=".pptx,.ppt,.psd,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint,image/vnd.adobe.photoshop,image/png,image/jpeg,image/webp,image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) {
              onOpenEditor({ kind: 'import' });
              return;
            }
            onOpenEditor({ kind: 'import', file });
          }}
        />
      </section>

      {/* 1 — For you (own glass panel) */}
      <section className="cs-canva-home-glass rounded-3xl mb-5 px-4 sm:px-6 py-5">
        {sectionHead(
          categoryFilter === 'all'
            ? isAr
              ? 'مقترحة لك'
              : 'For you'
            : isAr
              ? `مقترحة لك · ${CATEGORY_FILTERS.find((c) => c.id === categoryFilter)?.labelAr || ''}`
              : `For you · ${CATEGORY_FILTERS.find((c) => c.id === categoryFilter)?.labelEn || ''}`,
          openTemplatesPage,
        )}
        <div className="relative min-w-0">
          <button
            type="button"
            aria-label={isAr ? 'التالي' : 'Next'}
            onClick={() => scrollRow(forYouRef, isAr ? 1 : -1)}
            className="cs-canva-home-nav hidden sm:flex absolute top-[100px] -translate-y-1/2 z-10 w-9 h-9 rounded-full border items-center justify-center cursor-pointer pointer-events-auto"
            style={{ [isAr ? 'left' : 'right']: '0.25rem' } as React.CSSProperties}
          >
            {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          <div
            ref={forYouRef}
            className="cs-home-row flex gap-3 overflow-x-auto pb-2 pe-10 sm:pe-12 snap-x snap-mandatory scroll-smooth items-stretch"
          >
            {forYouMixed.map((row, idx) =>
              row.kind === 'pptx' ? (
                <div
                  key={`fy-pptx-${row.tpl.id}`}
                  className="cs-home-row-card snap-start shrink-0"
                >
                  <PptxGridCard
                    tpl={row.tpl}
                    isAr={isAr}
                    isOpening={pptxOpeningId === row.tpl.id}
                    isFav={favoriteSet.has(row.tpl.id)}
                    onOpen={(t) => void openMineTemplate(t)}
                    onToggleFav={toggleFavorite}
                    eager={idx < 3}
                    packIndexTick={packIndexTick}
                  />
                </div>
              ) : (
                <button
                  key={`fy-pre-${row.tpl.id}`}
                  type="button"
                  onClick={() => openPremade(row.tpl)}
                  onMouseEnter={handlePreloadEditor}
                  className="cs-canva-home-card cs-home-row-card snap-start shrink-0 text-start cursor-pointer group flex flex-col min-w-0 h-full"
                >
                  <PremadeThumb
                    template={row.tpl}
                    isAr={isAr}
                    storeName={storeName}
                    productName={productName}
                    priceLabel={priceLabel}
                    categoryName={categoryName}
                    activeImageUrl={activeImageUrl}
                    layout="canvaRow"
                  />
                  <div className="mt-2 flex flex-col gap-0.5 min-w-0 flex-1">
                    <p
                      className="cs-home-card-title text-xs sm:text-[13px] font-bold leading-snug break-words group-hover:text-[var(--accent)] transition-colors"
                      style={{ color: 'var(--text)' }}
                      dir="auto"
                      title={isAr ? row.tpl.nameAr : row.tpl.nameEn}
                    >
                      {isAr ? row.tpl.nameAr : row.tpl.nameEn}
                    </p>
                    <p className="text-[10px] font-mono shrink-0 mt-auto" style={{ color: 'var(--muted)' }}>
                      {row.tpl.width}×{row.tpl.height}
                    </p>
                  </div>
                </button>
              ),
            )}
            {forYouMixed.length === 0 && (
              <p className="text-sm py-8" style={{ color: 'var(--muted)' }}>
                {isAr ? 'لا توجد قوالب مطابقة' : 'No matching templates'}
              </p>
            )}
          </div>
        </div>
      </section>

      <input
        ref={coverInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const templateId = coverTargetIdRef.current;
          e.target.value = '';
          coverTargetIdRef.current = null;
          if (!file || !templateId) return;
          void (async () => {
            try {
              const preview = await coverFileToPreview(file);
              const ok = await updateMyCanvaTemplatePreview(store.id, templateId, preview, { customCover: true });
              if (!ok) {
                toast(isAr ? 'تعذر حفظ غلاف البطاقة.' : 'Could not save the card cover.', 'error');
                return;
              }
              setMyTemplates((prev) =>
                prev.map((row) =>
                  row.id === templateId ? { ...row, previewDataUrl: preview, customCover: true } : row,
                ),
              );
              toast(isAr ? 'ظهر الغلاف على البطاقة.' : 'The cover now shows on the card.', 'success');
            } catch (err) {
              const code = err instanceof Error ? err.message : '';
              toast(
                code === 'COVER_SIZE'
                  ? isAr
                    ? 'حجم الصورة أكبر من الحد المسموح.'
                    : 'The image is larger than the allowed size.'
                  : isAr
                    ? 'ارفع صورة PNG أو JPG أو WebP.'
                    : 'Upload a PNG, JPG, or WebP image.',
                'error',
              );
            }
          })();
        }}
      />

      {/* 2 — Continue designing (own glass panel) */}
      <section className="cs-canva-home-glass rounded-3xl mb-5 px-4 sm:px-6 py-5">
        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <h2 className="cs-canva-home-title text-lg sm:text-xl font-black tracking-tight" style={{ color: 'var(--text)' }}>
            {isAr ? 'واصل التصميم' : 'Continue designing'}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black border cursor-pointer ${
                favoritesOnly ? 'text-white border-transparent' : 'cs-canva-home-pill'
              }`}
              style={
                favoritesOnly
                  ? { background: 'var(--accent)', borderColor: 'var(--accent)' }
                  : { color: 'var(--text)', borderColor: 'var(--glass-border, var(--border))' }
              }
            >
              <Heart className={`w-3 h-3 ${favoritesOnly ? 'fill-current' : ''}`} />
              {isAr ? 'المفضلة' : 'Favorites'}
            </button>
            {continueDesigns.length > continueLimit ? (
              <button
                type="button"
                onClick={() => setContinueLimit((n) => Math.max(n, continueDesigns.length || 12))}
                className="cs-canva-home-link cs-see-all-btn cursor-pointer shrink-0"
                style={{ color: 'var(--accent)' }}
              >
                {isAr ? 'الكل' : 'All'}
              </button>
            ) : null}
          </div>
        </div>
        {continueDesigns.length === 0 ? (
          <div className="cs-canva-home-empty rounded-2xl border border-dashed px-4 py-10 text-center text-sm">
            {favoritesOnly
              ? isAr
                ? 'لا توجد تصاميم في المفضلة.'
                : 'No favorite designs yet.'
              : isAr
                ? 'لا توجد تصاميم محفوظة بعد. اختر قالباً من الأسفل للبدء.'
                : 'No saved designs yet. Pick a template below to start.'}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 items-stretch">
              {continueDesigns.slice(0, continueLimit).map((tpl, cIdx) => {
                const fav = favoriteSet.has(tpl.id);
                const title = resolveDesignTitle(tpl, isAr);
                // Studio composite first; pack rows use sharp bgUrl via resolvePackThumbUrl
                const contThumb =
                  (tpl.customCover && tpl.previewDataUrl ? tpl.previewDataUrl : null) ||
                  (tpl.source === 'studio' &&
                  tpl.previewDataUrl &&
                  tpl.previewDataUrl.startsWith('data:image/')
                    ? tpl.previewDataUrl
                    : null) ||
                  resolvePackThumbUrl(tpl) ||
                  tpl.previewDataUrl ||
                  undefined;
                return (
                  <div
                    key={`cont-${tpl.id}`}
                    role="button"
                    tabIndex={pptxOpeningId === tpl.id ? -1 : 0}
                    onClick={() => {
                      if (pptxOpeningId !== tpl.id) void openMineTemplate(tpl);
                    }}
                    onKeyDown={(e) => {
                      if (pptxOpeningId === tpl.id) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void openMineTemplate(tpl);
                      }
                    }}
                    onMouseEnter={handlePreloadEditor}
                    className="cs-canva-home-card text-start cursor-pointer group min-w-0 flex flex-col h-full"
                  >
                    <div
                      className="cs-home-thumb-frame relative w-full rounded-xl overflow-hidden ring-1 ring-black/5 bg-white shadow-sm"
                      style={{ height: HOME_THUMB_H }}
                    >
                      {contThumb ? (
                        <img
                          src={contThumb}
                          alt=""
                          className="cs-home-thumb-img cs-continue-thumb absolute inset-0 w-full h-full object-contain bg-white"
                          loading={cIdx < 4 ? 'eager' : 'lazy'}
                          decoding="async"
                          sizes="(max-width:640px) 45vw, (max-width:1024px) 22vw, 180px"
                        />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-slate-500">
                          {pptxOpeningId === tpl.id
                            ? isAr
                              ? 'جاري الفتح…'
                              : 'Opening…'
                            : stubLayerLabel(tpl, isAr)}
                        </span>
                      )}
                      <span className="absolute top-1.5 end-1.5 text-[8px] font-black px-1.5 py-0.5 rounded-full bg-black/50 text-white">
                        {tpl.fromMaster || tpl.source === 'master'
                          ? isAr
                            ? 'ماستر'
                            : 'Master'
                          : isAr
                            ? 'خاص'
                            : 'Private'}
                      </span>
                      <button
                        type="button"
                        aria-label={isAr ? 'غلاف البطاقة' : 'Card cover'}
                        title={isAr ? 'غلاف البطاقة' : 'Card cover'}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          coverTargetIdRef.current = tpl.id;
                          coverInputRef.current?.click();
                        }}
                        className="absolute bottom-1.5 start-1.5 z-10 px-1.5 py-0.5 rounded-full bg-black/55 text-white text-[8px] font-black cursor-pointer hover:bg-black/70"
                      >
                        {isAr ? 'غلاف' : 'Cover'}
                      </button>
                      <button
                        type="button"
                        aria-label={fav ? (isAr ? 'إزالة من المفضلة' : 'Remove favorite') : (isAr ? 'إضافة للمفضلة' : 'Add favorite')}
                        onClick={(e) => toggleFavorite(tpl.id, e)}
                        className="absolute top-1.5 start-1.5 z-10 w-7 h-7 rounded-full bg-black/45 text-white flex items-center justify-center cursor-pointer hover:bg-black/65"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${fav ? 'fill-current' : ''}`}
                          style={fav ? { color: 'var(--accent)' } : undefined}
                        />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-col gap-0.5 min-w-0 flex-1">
                      <p
                        className="cs-home-card-title text-xs sm:text-[13px] font-bold leading-snug break-words group-hover:text-[var(--accent)] transition-colors"
                        style={{ color: 'var(--text)' }}
                        dir="auto"
                        title={title}
                      >
                        {title}
                      </p>
                      <div
                        className="mt-auto flex items-center justify-between gap-1 text-[10px]"
                        style={{ color: 'var(--muted)' }}
                      >
                        <span className="truncate font-mono">
                          {tpl.width}×{tpl.height}
                          {tpl.updatedAt ? ` · ${relativeUpdated(tpl.updatedAt, isAr)}` : ''}
                        </span>
                        {fav ? (
                          <Heart className="w-3.5 h-3.5 shrink-0 fill-current" style={{ color: 'var(--accent)' }} />
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {continueDesigns.length > continueLimit ? (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => setContinueLimit((n) => n + 12)}
                  className="cs-see-all-btn px-3 py-1 rounded-full border cursor-pointer bg-[var(--surface)]"
                  style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  {isAr ? 'المزيد' : 'More'}
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* 3 — PowerPoint / imported templates (this store only) */}
      <section
        className="cs-canva-home-glass rounded-3xl mb-5 px-4 sm:px-6 py-5"
        ref={pptxSectionRef}
      >
        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <h2
            className="cs-canva-home-title text-lg sm:text-xl font-black tracking-tight"
            style={{ color: 'var(--text)' }}
          >
            {isAr ? 'قوالب التصميم الاحترافية' : 'Professional Design Templates'}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => homeImportInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black text-white cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <Upload className="w-3 h-3" />
              {isAr ? 'استيراد ملف' : 'Import file'}
            </button>
            {pptxDesigns.length > pptxLimit ? (
              <button
                type="button"
                onClick={openTemplatesPage}
                className="cs-canva-home-link cs-see-all-btn cursor-pointer shrink-0 hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                {isAr ? 'الكل' : 'All'}
              </button>
            ) : null}
          </div>
        </div>
        <p className="text-xs mb-3 -mt-1" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'قوالب هذا المتجر فقط — انقر للتعديل في المحرر. يمكنك أيضاً استيراد ملفات التصميم الخاصة بك.'
            : 'This store only — click to edit. Or import your own design templates.'}
        </p>

        {pptxHydrating && pptxDesigns.length === 0 ? (
          <div className="flex gap-3 overflow-hidden pb-3">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div
                key={`pptx-skel-${idx}`}
                className="shrink-0 animate-pulse rounded-2xl bg-slate-100/80 p-2 flex flex-col gap-2"
                style={{ width: 140 }}
              >
                <div
                  className="w-full rounded-xl bg-slate-200/90 flex items-center justify-center"
                  style={{ height: HOME_THUMB_H }}
                >
                  <Presentation className="w-6 h-6 text-slate-400 opacity-50" />
                </div>
                <div className="h-3 w-3/4 rounded bg-slate-200/90" />
                <div className="h-2 w-1/3 rounded bg-slate-200/70" />
              </div>
            ))}
          </div>
        ) : pptxDesigns.length === 0 ? (
          <div className="cs-canva-home-empty rounded-2xl border border-dashed px-4 py-8 text-center space-y-3">
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'لا توجد قوالب مستوردة بعد لهذا المتجر.'
                : 'No imported templates for this store yet.'}
            </p>
            <button
              type="button"
              onClick={() => homeImportInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-black text-white cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <Upload className="w-3.5 h-3.5" />
              {isAr ? 'استيراد قالب الآن' : 'Import template now'}
            </button>
          </div>
        ) : (
          <div className="relative min-w-0">
            <button
              type="button"
              aria-label={isAr ? 'التالي' : 'Next'}
              onClick={() => scrollRow(pptxRowRef, isAr ? 1 : -1)}
              className="cs-canva-home-nav hidden sm:flex absolute top-[100px] -translate-y-1/2 z-10 w-9 h-9 rounded-full border items-center justify-center cursor-pointer"
              style={{ [isAr ? 'left' : 'right']: '0.25rem' } as React.CSSProperties}
            >
              {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            <div
              ref={pptxRowRef}
              className="cs-home-row flex gap-3 overflow-x-auto pb-3 pe-10 sm:pe-12 items-stretch snap-x snap-mandatory scroll-smooth"
            >
              {pptxDesigns.slice(0, pptxLimit).map((tpl, pIdx) => {
                const cardW = canvaRowCardWidthPx(tpl.width, tpl.height);
                const title = resolveDesignTitle(tpl, isAr);
                const badgeLabel =
                  tpl.source === 'pptx' || String(tpl.id).startsWith('mytpl-pptx-')
                    ? isAr ? 'احترافي' : 'PRO'
                    : tpl.source === 'psd'
                      ? 'PSD'
                      : isAr ? 'مستورد' : 'PRO';

                const rowPreviewSrc = resolvePackThumbUrl(tpl) || tpl.previewDataUrl;

                return (
                  <button
                    key={`pptx-${tpl.id}`}
                    type="button"
                    onClick={() => void openMineTemplate(tpl)}
                    onMouseEnter={handlePreloadEditor}
                    disabled={pptxOpeningId === tpl.id}
                    className="cs-canva-home-card cs-home-row-card snap-start shrink-0 text-start cursor-pointer group flex flex-col min-w-0 h-full disabled:opacity-60"
                    style={{ width: cardW }}
                  >
                    <div
                      className="cs-home-thumb-frame relative overflow-hidden rounded-xl ring-1 ring-black/5 bg-white shrink-0"
                      style={{ height: HOME_THUMB_H, width: '100%' }}
                    >
                      {rowPreviewSrc ? (
                        <img
                          src={rowPreviewSrc}
                          alt=""
                          className="cs-home-thumb-img absolute inset-0 w-full h-full object-contain bg-white"
                          loading={pIdx < 4 ? 'eager' : 'lazy'}
                          decoding="async"
                          onError={(e) => {
                            const hit = matchPptxPackIndexItem(tpl);
                            const el = e.currentTarget;
                            if (hit?.bgUrl && el.src !== hit.bgUrl) {
                              el.src = hit.bgUrl;
                            } else if (hit?.previewUrl && el.src !== hit.previewUrl) {
                              el.src = hit.previewUrl;
                            } else {
                              el.style.display = 'none';
                            }
                          }}
                        />
                      ) : (
                        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-[10px] font-bold text-slate-700 px-3 text-center bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-slate-200">
                          <Presentation className="w-6 h-6 text-amber-600 opacity-90" />
                          <span className="text-[10px] font-semibold text-slate-700">
                            {pptxOpeningId === tpl.id
                              ? isAr
                                ? 'جاري الفتح…'
                                : 'Opening…'
                              : stubLayerLabel(tpl, isAr)}
                          </span>
                        </span>
                      )}
                      <span className="absolute top-1.5 end-1.5 text-[8px] font-black px-2 py-0.5 rounded-full bg-black/60 text-white shadow-sm">
                        {badgeLabel}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-col gap-0.5 min-w-0 flex-1">
                      <p
                        className="cs-home-card-title text-xs sm:text-[13px] font-bold leading-snug break-words group-hover:text-[var(--accent)] transition-colors"
                        style={{ color: 'var(--text)' }}
                        dir="auto"
                        title={title}
                      >
                        {title}
                      </p>
                      <div className="flex items-center gap-1.5 text-[10px] mt-auto" style={{ color: 'var(--muted)' }}>
                        <span className="font-mono">{tpl.width}×{tpl.height}</span>
                        <span className="opacity-40">•</span>
                        <span>{stubLayerLabel(tpl, isAr)}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom: compact load-more only when more packs exist */}
            {pptxDesigns.length > pptxLimit ? (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => void loadMorePptx()}
                  disabled={pptxLoadingMore}
                  className="cs-see-all-btn px-3 py-1 rounded-full border cursor-pointer bg-[var(--surface)] disabled:opacity-60"
                  style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  {pptxLoadingMore
                    ? isAr
                      ? '…'
                      : '…'
                    : isAr
                      ? 'المزيد'
                      : 'More'}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* 4 — Templates prepared for you (own glass panel) */}
      <section className="cs-canva-home-glass rounded-3xl mb-4 px-4 sm:px-6 py-5" ref={mixedSectionRef}>
        {sectionHead(isAr ? 'قوالب مُعدّة من أجلك' : 'Templates prepared for you', openTemplatesPage)}
        <p className="text-xs mb-3 -mt-1" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'نفس الارتفاع لكل البطاقات — العرض يتبع المقاس. انقر لفتح المحرر.'
            : 'Same card height for every template — width follows size. Click to open the editor.'}
        </p>
        <div className="relative min-w-0">
          <button
            type="button"
            aria-label={isAr ? 'التالي' : 'Next'}
            onClick={() => scrollRow(mixedRowRef, isAr ? 1 : -1)}
            className="cs-canva-home-nav hidden sm:flex absolute top-[84px] -translate-y-1/2 z-10 w-9 h-9 rounded-full border items-center justify-center cursor-pointer"
            style={{ [isAr ? 'left' : 'right']: '0.25rem' } as React.CSSProperties}
          >
            {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          <div
            ref={mixedRowRef}
            className="flex gap-3 overflow-x-auto pb-3 pe-10 sm:pe-12 items-start snap-x snap-mandatory scroll-smooth"
          >
            {mixedTemplates.map((tpl) => {
              const cardW = canvaRowCardWidthPx(tpl.width, tpl.height);
              return (
                <button
                  key={`mx-${tpl.id}`}
                  type="button"
                  onClick={() => openPremade(tpl)}
                  onMouseEnter={handlePreloadEditor}
                  className="cs-canva-home-card snap-start shrink-0 text-start cursor-pointer group flex flex-col min-w-0"
                  style={{ width: cardW, contentVisibility: 'auto', containIntrinsicSize: `${cardW}px 270px` }}
                >
                  <PremadeThumb
                    template={tpl}
                    isAr={isAr}
                    storeName={storeName}
                    productName={productName}
                    priceLabel={priceLabel}
                    categoryName={categoryName}
                    activeImageUrl={activeImageUrl}
                    layout="canvaRow"
                  />
                  <div className="mt-2 flex flex-col gap-0.5 min-w-0">
                    <p
                      className="text-xs sm:text-[13px] font-bold line-clamp-2 leading-snug break-words group-hover:text-[var(--accent)] transition-colors"
                      style={{ color: 'var(--text)' }}
                      dir="auto"
                      title={isAr ? tpl.nameAr : tpl.nameEn}
                    >
                      {isAr ? tpl.nameAr : tpl.nameEn}
                    </p>
                    <p className="text-[10px] font-mono shrink-0" style={{ color: 'var(--muted)' }}>
                      {tpl.width}×{tpl.height}
                    </p>
                  </div>
                </button>
              );
            })}
            {mixedTemplates.length === 0 && (
              <p className="text-sm py-8 flex items-center gap-2" style={{ color: 'var(--muted)' }}>
                <Sparkles className="w-4 h-4" />
                {isAr ? 'لا توجد قوالب مطابقة' : 'No matching templates'}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
