import React, { Suspense, useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { CURRENCIES, type DisplayCurrency } from '../../../i18n/prefs';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import { FloatingPopover } from '../../common/FloatingPopover';
import {
  readAllThemeSettings,
  writeAllThemeSettings,
  getSeasonalThemeColors,
  type AllThemeSettings,
} from '../../../themes/settings/themeSettingsStore';
import {
  Monitor,
  Laptop,
  Tablet,
  Smartphone,
  Save,
  Send,
  X,
  Plus,
  Eye,
  EyeOff,
  Layers,
  Palette,
  Sliders,
  Code,
  Type,
  Layout,
  Image as ImageIcon,
  Sparkles,
  ShoppingBag,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Check,
  Sun,
  Moon,
  Globe,
  Star,
  ExternalLink,
  Heart,
  MessageCircle,
  Phone,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ShoppingCart,
  Truck,
  ShieldCheck,
  Clock,
  Award,
  Play,
  Video,
  Search,
  CheckCircle2,
  Percent,
  BarChart2,
  SlidersHorizontal,
  Flame,
  HelpCircle,
  Zap,
  CreditCard,
  Package,
  Boxes,
  FileCheck,
  MessageSquare,
  Maximize2,
  Filter,
  CheckCircle,
  Copy,
  ClipboardPaste,
  CopyPlus,
  Trash2,
  LayoutGrid,
  Menu,
  Home,
  Lock,
  RotateCcw,
  Info,
  MapPin,
  Flower2,
  GripVertical,
  Gift,
  BookmarkPlus,
  FolderHeart,
  AlertTriangle,
  RefreshCw,
  Undo2,
  Redo2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Link as LinkIcon,
  Unlink as UnlinkIcon,
  BookOpen,
  Folder,
  Megaphone,
  Crown,
  FileText,
} from 'lucide-react';

import {
  BuilderProductPage,
  BuilderCartPage,
  BuilderCheckoutPage,
  BuilderThankYouPage,
  BuilderAboutPage,
  BuilderContactPage,
  BuilderStoreLocatorPage,
  BuilderTrackOrderPage,
  BuilderPrivacyPage,
  BuilderReturnPolicyPage,
} from './builderPages/BuilderAllPages';
import { SouqFoundationBuilderPagePreview } from './builderPages/SouqFoundationBuilderPagePreview';
import {
  BuilderTypographyControl,
  type TypographySettings,
} from './typography/BuilderTypographyControl';
import { BuilderSiteCodePanel } from './BuilderSiteCodePanel';
import {
  applyStoreCustomCodeLive,
  normalizeStoreCustomCode,
  scopeStoreCss,
  type StoreCustomCodeSettings,
  EMPTY_STORE_CUSTOM_CODE,
} from '../../../themes/settings/storeScopedCustomCode';
import {
  IconLibraryModal,
  AVAILABLE_ICONS,
} from './icons/IconLibraryModal';
import {
  BuilderAddSectionModal,
  type NewSectionPayload,
} from './grid/BuilderAddSectionModal';
import { DynamicProductRow } from '../../storefront/DynamicProductRow';
import { ShortcodeGeneratorModal } from '../ShortcodeGeneratorModal';
import { ConnectedWorkspaceBanner } from '../../common/ConnectedWorkspaceBanner';
import { getTemplatesForSection, type SectionTemplate } from './templates/sectionTemplates';
import { isSouqCommonTenant } from '../../../themes/souqCommon/isSouqCommonTenant';
import { getDefaultStoreTheme } from '../../../auth/defaultTheme';
import {
  getCustomTemplatesForStore,
  saveCustomSectionTemplate,
  deleteCustomSectionTemplate,
  type CustomSectionTemplate,
} from './templates/customTemplatesStore';
import {
  parseShortcode,
  generateShortcode,
  type ProductRowConfig,
} from '../../../utils/productRowShortcodes';

// Official Mecca Gifts Theme Components (lazy — Souq builder must not download Flora chrome)
const Header = React.lazy(() =>
  import('../../../themes/meccaGifts/components/Header').then((m) => ({ default: m.Header })),
);
const Footer = React.lazy(() =>
  import('../../../themes/meccaGifts/components/Footer').then((m) => ({ default: m.Footer })),
);
import { HeaderElementInspector } from './header/HeaderElementInspector';
import { UniversalSectionInspector } from './inspectors/UniversalSectionInspector';
import { SouqTopBarBuilderInspector } from './inspectors/SouqTopBarBuilderInspector';
import { SouqNavbarBuilderInspector } from './inspectors/SouqNavbarBuilderInspector';
import { SouqHeroSliderBuilderInspector } from './inspectors/SouqHeroSliderBuilderInspector';
import { SouqFeaturedCategoriesBuilderInspector } from './inspectors/SouqFeaturedCategoriesBuilderInspector';
import { SouqProductRailBuilderInspector } from './inspectors/SouqProductRailBuilderInspector';
import { SouqAdvancedProductsBuilderInspector } from './inspectors/SouqAdvancedProductsBuilderInspector';
import {
  SouqTopBar,
  type SouqTopBarBuilderRegion,
} from '../../../themes/souqCommon/components/SouqTopBar';
import {
  SouqNavbar,
  type SouqNavbarBuilderRegion,
} from '../../../themes/souqCommon/components/SouqNavbar';
import { SouqHeroSlider } from '../../../themes/souqCommon/components/SouqHeroSlider';
import { SouqFeaturedCategories } from '../../../themes/souqCommon/components/SouqFeaturedCategories';
import {
  SouqTopProducts,
  SouqUpcomingProducts,
} from '../../../themes/souqCommon/components/SouqProductRail';
import { SouqAdvancedProducts } from '../../../themes/souqCommon/components/SouqAdvancedProducts';
import { SouqFoundationShellSkeleton } from '../../../themes/souqCommon/components/SouqFoundationShellSkeleton';
import {
  normalizeSouqTopBarSettings,
  ensureSouqTopBarTemplateFilled,
  type SouqTopBarSettings,
} from '../../../themes/souqCommon/topBarConfig';
import {
  ensureSouqNavbarTemplateFilled,
  navbarToHeaderPatch,
  type SouqNavbarSettings,
} from '../../../themes/souqCommon/navbarConfig';
import {
  ensureSouqHeroSliderTemplateFilled,
  type SouqHeroSliderSettings,
} from '../../../themes/souqCommon/heroSliderConfig';
import {
  ensureSouqFeaturedCategoriesTemplateFilled,
  type SouqFeaturedCategoriesSettings,
} from '../../../themes/souqCommon/featuredCategoriesConfig';
import {
  ensureSouqTopProductsTemplateFilled,
  ensureSouqUpcomingProductsTemplateFilled,
  ensureSouqAdvancedProductsTemplateFilled,
  filterSouqTopProducts,
  filterSouqUpcomingProducts,
  filterSouqAdvancedProducts,
  type SouqProductRailSettings,
  type SouqAdvancedProductsSettings,
} from '../../../themes/souqCommon/souqProductSectionsConfig';
import {
  readStoreIdentity,
  resolveStoreDisplayName,
} from '../../../themes/settings/storeIdentity';
import { fetchWidgetCategories } from '../../../api/tenantApi';
import {
  HeaderCustomSettings,
  HeaderSubElementKey,
  DEFAULT_HEADER_SETTINGS,
  getDefaultHeaderSettings,
} from '../../../themes/settings/headerCustomSettings';
const CoffeeHeader = React.lazy(() =>
  import('../../../themes/coffeeRoasters/components/Header').then((m) => ({ default: m.Header })),
);
const CoffeeFooter = React.lazy(() =>
  import('../../../themes/coffeeRoasters/components/Footer').then((m) => ({ default: m.Footer })),
);
const MotionHeroSlider = React.lazy(() =>
  import('../../../themes/meccaGifts/components/MotionHeroSlider').then((m) => ({ default: m.MotionHeroSlider })),
);
const MarqueeBanner = React.lazy(() =>
  import('../../../themes/meccaGifts/components/MarqueeBanner').then((m) => ({ default: m.MarqueeBanner })),
);
const TopCircularCategories = React.lazy(() =>
  import('../../../themes/meccaGifts/components/TopCircularCategories').then((m) => ({ default: m.TopCircularCategories })),
);
const DiscountedBouquets3DGallery = React.lazy(() =>
  import('../../../themes/meccaGifts/components/DiscountedBouquets3DGallery').then((m) => ({ default: m.DiscountedBouquets3DGallery })),
);
const ProductSectionSlider = React.lazy(() =>
  import('../../../themes/meccaGifts/components/ProductSectionSlider').then((m) => ({ default: m.ProductSectionSlider })),
);
const PromoBannersPair = React.lazy(() =>
  import('../../../themes/meccaGifts/components/PromoBannersPair').then((m) => ({ default: m.PromoBannersPair })),
);
const PromoCountdownBanner = React.lazy(() =>
  import('../../../themes/meccaGifts/components/PromoCountdownBanner').then((m) => ({ default: m.PromoCountdownBanner })),
);
const SocialReelsSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/SocialReelsSection').then((m) => ({ default: m.SocialReelsSection })),
);
const VideoSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/VideoSection').then((m) => ({ default: m.VideoSection })),
);
const StoreFeaturesBar = React.lazy(() =>
  import('../../../themes/meccaGifts/components/StoreFeaturesBar').then((m) => ({ default: m.StoreFeaturesBar })),
);
const MetricsSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/MetricsSection').then((m) => ({ default: m.MetricsSection })),
);
const CategoryGrid = React.lazy(() =>
  import('../../../themes/meccaGifts/components/CategoryGrid').then((m) => ({ default: m.CategoryGrid })),
);
const BestSellersSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/BestSellersSection').then((m) => ({ default: m.BestSellersSection })),
);
const ShopByCategorySection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/ShopByCategorySection').then((m) => ({ default: m.ShopByCategorySection })),
);
const FeaturedCollectionsSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/FeaturedCollectionsSection').then((m) => ({ default: m.FeaturedCollectionsSection })),
);
const OccasionAndWhyUsSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/OccasionAndWhyUsSection').then((m) => ({ default: m.OccasionAndWhyUsSection })),
);
const CustomGiftBanner = React.lazy(() =>
  import('../../../themes/meccaGifts/components/CustomGiftBanner').then((m) => ({ default: m.CustomGiftBanner })),
);
const TrendingThisWeekSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/TrendingThisWeekSection').then((m) => ({ default: m.TrendingThisWeekSection })),
);
const TestimonialsSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/TestimonialsSection').then((m) => ({ default: m.TestimonialsSection })),
);
const FaqSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/FaqSection').then((m) => ({ default: m.FaqSection })),
);
const NewsletterSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/NewsletterSection').then((m) => ({ default: m.NewsletterSection })),
);
const MagazineSection = React.lazy(() =>
  import('../../../themes/meccaGifts/components/MagazineSection').then((m) => ({ default: m.MagazineSection })),
);
const OfferVideoBanner = React.lazy(() =>
  import('../../../themes/meccaGifts/components/OfferVideoBanner').then((m) => ({ default: m.OfferVideoBanner })),
);

const CoffeeHeroSlider3D = React.lazy(() =>
  import('../../../themes/coffeeRoasters/components/HeroSlider3D').then((m) => ({ default: m.HeroSlider3D })),
);
const CoffeeFlagshipSection = React.lazy(() =>
  import('../../../themes/coffeeRoasters/components/FlagshipThreeJsSection').then((m) => ({
    default: m.FlagshipThreeJsSection,
  })),
);
const CoffeeMachineStory = React.lazy(() =>
  import('../../../themes/coffeeRoasters/components/MachineStoryCinematic').then((m) => ({
    default: m.MachineStoryCinematic,
  })),
);
const CoffeeProductsListPage = React.lazy(() =>
  import('../../../themes/coffeeRoasters/components/ProductsListPage').then((m) => ({ default: m.ProductsListPage })),
);

import {
  createCanonicalBlocks,
  getLiveOrStoredBlocks,
  loadBuilderDraftFromApi,
  saveThemeBlocks,
  syncThemeWithLive,
  OBSOLETE_FLORA_BLOCK_IDS,
} from '../../../services/liveThemeSyncService';
import { isApiEnabled } from '../../../api/client';
import {
  createThemePageApi,
  fetchThemePageApi,
  fetchThemeRevisionsApi,
  publishThemePageApi,
  restoreThemeRevisionApi,
  fetchStoreSettingsApi,
  updateThemePageApi,
  updateThemeSettingsApi,
  type ThemePageRecord,
} from '../../../api/tenantApi';
import { toUserFriendlyError } from '../../../utils/userFriendlyError';
import {
  isClipboardShortcut,
  isHistoryShortcut,
  pushHistory,
  redoHistory,
  seedHistory,
  undoHistory,
} from './builderHistory';
import { ThemeSuggestPanel } from './ThemeSuggestPanel';
/* draftAfterSave: dynamic import on coffee save only */
import {
  blocksFromLayout,
  builderPageFromQuery,
  builderPageMeta,
  builderPageTitles,
  resolveBuilderPreviewPage,
  stashPageDraft,
} from './builderPages';
import { deviceStyleCss, frameWidthPx, visibleFrameBlocks } from './builderDeviceFrame';
import { coffeeCanvasMode, showRestoreAllBanner } from './coffeeCanvasMode';
import {
  BLOCK_SELECTED_CLASS,
  builderCanvasRailInset,
  builderRailAsideClass,
  flashBlockSelection,
  scrollBlockIntoCanvasView,
} from './builderCanvasStability';
import {
  CoffeeBuilderSectionInspector,
  coffeeBlockUsesRefInspector,
} from './CoffeeBuilderSectionInspector';
import {
  coffeeLayerTitle,
  coffeeSettingsKeyForBlock,
  setCoffeeSliceEnabled,
} from './coffeeBuilderSectionMap';
import {
  applyChromeSafeDrop,
  blocksForPublish,
  clampInsertIndexForChrome,
  columnTemplate,
  countVisibleH1,
  createCoalescedSaver,
  duplicateBlockChromeSafe,
  isFixedChromeBlock,
  moveBlockChromeSafe,
  nestIntoColumns,
  pasteBlockChromeSafe,
  rowSection,
  snapshotBlockForClipboard,
  stripHeavyDataUrls,
  widgetPosition,
  withVisibility,
  type RowPreset,
} from './builderInteractions';
/* CoffeeBuilderBlocks loaded on-demand for coffee store only */
type CoffeeBlocksApi = typeof import('./CoffeeBuilderBlocks');
let coffeeBlocksApi: CoffeeBlocksApi | null = null;
let COFFEE_BUILDER_BLOCK_TYPES: ReadonlySet<string> = new Set();
let COFFEE_FULL_BLEED_TYPES: ReadonlySet<string> = new Set();
const loadCoffeeBlocksApi = () =>
  coffeeBlocksApi
    ? Promise.resolve(coffeeBlocksApi)
    : import('./CoffeeBuilderBlocks').then((m) => {
        coffeeBlocksApi = m;
        COFFEE_BUILDER_BLOCK_TYPES = m.COFFEE_BUILDER_BLOCK_TYPES;
        COFFEE_FULL_BLEED_TYPES = m.COFFEE_FULL_BLEED_TYPES;
        return m;
      });
import { resolveCoffeeThemeSettings } from '../../../themes/settings/coffeeThemeDefaults';
import { useBuilderApp } from './builderPreviewBridge';
import { BuilderProviders } from './BuilderProviders';
import { resolveStoreTheme, getThemeManifest } from '../../../themes/registry';
import { getStoreDisplayName } from '../../../utils/storeLocalization';
const CatalogPage = React.lazy(() =>
  import('../../../themes/meccaGifts/pages/CatalogPage').then((m) => ({ default: m.CatalogPage })),
);
type Product = any;
import { fetchBlogDataApi } from '../../../api/tenantApi';
import type { BlogArticleItem } from '../../../types/blog';
import {
  BuilderWidgetLibrary,
  getCoffeePageBuilderWidgetCatalog,
  type WidgetDefinition,
} from './widgets/BuilderWidgetLibrary';
import { HeadingWidget } from './widgets/HeadingWidget';
import { ContentWidget, isContentWidget } from './widgets/ContentWidget';

export interface VisualThemeBuilderProps {
  isOpen: boolean;
  onClose: () => void;
  onPublishSuccess?: () => void;
  themeId?: string;
  initialPage?: PreviewPage;
}

type DeviceMode = 'desktop' | 'laptop' | 'tablet' | 'mobile';
type PreviewPage =
  | 'home'
  | 'catalog'
  | 'product'
  | 'cart'
  | 'checkout'
  | 'thankyou'
  | 'faq'
  | 'reviews'
  | '404'
  | 'custom'
  | 'about'
  | 'contact'
  | 'location'
  | 'track-order'
  | 'privacy'
  | 'return';
type SeasonalPreset = 'Default' | 'Eid' | 'Ramadan' | 'Valentine';

interface BlockElement {
  id: string;
  type: string;
  titleEn: string;
  titleAr: string;
  visible: boolean;
  visibleDesktop?: boolean;
  visibleTablet?: boolean;
  visibleMobile?: boolean;
  style?: {
    desktop?: { padding?: string | number; margin?: string | number; gap?: string | number; fontSize?: string | number; align?: string; color?: string };
    tablet?: { padding?: string | number; margin?: string | number; gap?: string | number; fontSize?: string | number; align?: string; color?: string };
    mobile?: { padding?: string | number; margin?: string | number; gap?: string | number; fontSize?: string | number; align?: string; color?: string };
  };
  templateStyle: string;
  settings: Record<string, any>;
  customHtml?: string;
  customCss?: string;
  customJs?: string;
}

const getBlockIcon = (type: string) => {
  switch (type) {
    case 'announcement':
    case 'announcement_bar':
    case 'top_bar':
      return Megaphone;
    case 'marquee_banner': return Flame;
    case 'header':
    case 'navbar': return Layout;
    case 'hero_slider':
    case 'hero': return Sparkles;
    case 'featured_categories': return LayoutGrid;
    case 'top_products':
    case 'upcoming_products':
    case 'advanced_products':
      return ShoppingBag;
    case 'circle_categories': return LayoutGrid;
    case 'discounted_bouquets_3d': return ShoppingBag;
    case 'product_section_natural': return ShoppingBag;
    case 'product_tabs': return ShoppingBag;
    case 'dynamic_product_row': return ShoppingBag;
    case 'shortcode_widget': return Code;
    case 'image_grid': return ImageIcon;
    case 'promo_banners_pair': return ImageIcon;
    case 'promo_countdown_banner': return Clock;
    case 'product_section_luxury': return Award;
    case 'product_section_chocolate': return Gift;
    case 'product_section_cake': return Sparkles;
    case 'product_section_coffee': return Zap;
    case 'product_section_vases': return Boxes;
    case 'product_section_mawajeeb': return Package;
    case 'social_reels': return Video;
    case 'video_section': return Play;
    case 'features': return ShieldCheck;
    case 'store_features_bar': return ShieldCheck;
    case 'special_offer': return Clock;
    case 'reviews': return Star;
    case 'statistics': return BarChart2;
    case 'metrics_section': return BarChart2;
    case 'faq': return HelpCircle;
    case 'magazine_section': return Sparkles;
    case 'newsletter': return Flame;
    case 'footer': return Layers;
    case 'cart':
    case 'cart_drawer':
    case 'builder_cart': return ShoppingCart;
    case 'featured_posts':
    case 'typer_articles': return BookOpen;
    default: return Layout;
  }
};

export const FeaturedPostsBlock: React.FC<{
  settings: Record<string, any>;
  isAr: boolean;
  compact?: boolean;
  storeId?: string;
}> = ({ settings, isAr, compact = false, storeId }) => {
  const { activeStore } = useTenant();
  const resolvedStoreId = (storeId || activeStore?.id || '').trim();
  const label = settings.columnLabel || '1';
  const labelFontSize = settings.labelFontSize ?? 82;
  const headingText = isAr
    ? (settings.headingAr || settings.headingText || 'قصص وتجارب حصرية')
    : (settings.headingEn || settings.headingText || 'Travel Stories');
  const HeadingTag = (settings.headingLevel || 'h3') as 'h1' | 'h2' | 'h3' | 'h4';
  const postSource = settings.postSource || 'latest';
  const maxPosts = settings.maxPosts || (compact ? 2 : 3);
  const showImage = settings.showImage !== false;
  const showCategory = settings.showCategory !== false;
  const showMeta = settings.showMeta !== false;
  const showTag = settings.showTag !== false;

  const [articles, setArticles] = useState<BlogArticleItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!resolvedStoreId) {
      setArticles([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchBlogDataApi(resolvedStoreId, { status: 'published' })
      .then((res) => {
        if (cancelled) return;
        setArticles(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (!cancelled) setArticles([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedStoreId]);

  const displayedArticles = useMemo(() => {
    let list = [...articles];
    if (postSource === 'most_liked') {
      list = [...list].sort((a, b) => (b.views || 0) - (a.views || 0));
    }
    return list.slice(0, maxPosts);
  }, [articles, postSource, maxPosts]);

  return (
    <div className={`w-full ${compact ? 'p-2' : 'p-6 max-w-7xl mx-auto'}`}>
      {label && (
        <div
          style={{ fontSize: `${labelFontSize}px` }}
          className="font-black text-slate-900 leading-none select-none tracking-tight font-serif"
        >
          {label}
        </div>
      )}

      <HeadingTag className="text-xl sm:text-2xl font-bold text-slate-900 mt-2 mb-4 tracking-tight border-b pb-2 border-slate-200/80 flex items-center justify-between">
        <span>{headingText}</span>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[color:var(--portal-50)] text-[color:var(--accent)] font-bold uppercase">
          {postSource === 'latest' ? (isAr ? 'الأحدث' : 'Latest') : (isAr ? 'الأكثر مشاهدة' : 'Most Viewed')}
        </span>
      </HeadingTag>

      {loading && displayedArticles.length === 0 ? (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 animate-pulse">
          {Array.from({ length: Math.min(maxPosts, 3) }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-slate-200 bg-slate-100 h-40" />
          ))}
        </div>
      ) : displayedArticles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          {isAr ? 'لا توجد مقالات' : 'No records found'}
        </div>
      ) : (
        <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
          {displayedArticles.map((art) => {
            const anyArt = art as BlogArticleItem & {
              titleAr?: string;
              titleEn?: string;
              categoryAr?: string;
              categoryEn?: string;
              image?: string;
              readTime?: string;
            };
            const title = isAr
              ? (anyArt.titleAr || art.title || '')
              : (anyArt.titleEn || art.title || '');
            const category = isAr
              ? (anyArt.categoryAr || art.category || '')
              : (anyArt.categoryEn || art.category || '');
            const image = art.thumbnail || anyArt.image || '';
            const authorName = art.author?.name || '';
            const commentCount = typeof art.comments === 'number' ? art.comments : 0;
            return (
              <article
                key={art.id}
                className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:shadow-lg hover:border-[color:var(--accent)] transition-all flex flex-col justify-between"
              >
                {showImage && image ? (
                  <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100 relative">
                    <img
                      src={image}
                      alt={title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                    {showCategory && category ? (
                      <span className="absolute top-2.5 start-2.5 bg-slate-900/85 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {category}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    {showMeta && (authorName || commentCount > 0 || anyArt.readTime) ? (
                      <div className="flex items-center gap-2 text-[10px] text-slate-400 mb-1 flex-wrap">
                        {anyArt.readTime ? (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{anyArt.readTime}</span>
                          </span>
                        ) : null}
                        {authorName ? (
                          <>
                            {anyArt.readTime ? <span>•</span> : null}
                            <span>{isAr ? `بواسطة ${authorName}` : `By ${authorName}`}</span>
                          </>
                        ) : null}
                        {commentCount > 0 ? (
                          <>
                            <span>•</span>
                            <span>{commentCount}</span>
                          </>
                        ) : null}
                      </div>
                    ) : null}
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[color:var(--accent)] transition-colors line-clamp-2 leading-snug">
                      {title}
                    </h4>
                  </div>

                  {showTag && art.featured ? (
                    <div className="flex items-center gap-1 pt-1 flex-wrap">
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[color:var(--portal-50)] text-[color:var(--accent)]">
                        {isAr ? 'مميز' : 'Featured'}
                      </span>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface CanvasBlockItemProps {
  b: BlockElement;
  idx: number;
  totalBlocks: number;
  isSelected: boolean;
  storeId?: string;
  themeId?: string;
  headerSubElement?: HeaderSubElementKey;
  heroSlideIndex?: number | null;
  heroSubElement?: 'slide' | 'title' | 'subtitle' | 'btn1' | 'btn2' | 'image' | null;
  onSelectHeroSubElement?: (blockId: string, subKey: 'slide' | 'title' | 'subtitle' | 'btn1' | 'btn2' | 'image', slideIdx: number) => void;
  selectedCategoryIndex?: number | null;
  onSelectCategory?: (blockId: string, catIdx: number) => void;
  footerSubElement?: string | null;
  onSelectFooterSubElement?: (blockId: string, subKey: string) => void;
  isAr: boolean;
  device: DeviceMode;
  sectionProducts: any;
  onSelect: (id: string) => void;
  onSelectHeaderSubElement?: (blockId: string, subKey: HeaderSubElementKey) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onToggleVisibility: (id: string) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onCopy: (id: string) => void;
  onInsertAbove: (idx: number) => void;
  onDragStart: (e: React.DragEvent, idx: number) => void;
  onDropOnColumnWidget?: (blockId: string, colIdx: number, widget: any) => void;
  onAddColumnWidgetClick?: (blockId: string, colIdx: number) => void;
  isDraggingThisBlock?: boolean;
  onDropOnBlock?: (targetIdx: number, position: 'above' | 'below', e: React.DragEvent) => void;
  /** Resolved layer / chrome label (section heading when coffee). */
  layerLabel?: string;
  /** PowerPoint-style Top Bar: canvas region → inspector */
  onSelectTopBarRegion?: (region: SouqTopBarBuilderRegion) => void;
  topBarFocusRegion?: SouqTopBarBuilderRegion | null;
  topBarFocusMode?: boolean;
  onSelectNavbarRegion?: (region: SouqNavbarBuilderRegion) => void;
  navbarFocusRegion?: SouqNavbarBuilderRegion | null;
  souqNavCategories?: Array<{ id: string; nameEn: string; nameAr: string; url: string; imageUrl?: string }>;
}

const CanvasBlockItem: React.FC<CanvasBlockItemProps> = React.memo(
  ({
    b,
    idx,
    totalBlocks,
    isSelected,
    storeId,
    themeId,
    headerSubElement,
    heroSlideIndex,
    heroSubElement,
    onSelectHeroSubElement,
    selectedCategoryIndex,
    onSelectCategory,
    footerSubElement,
    onSelectFooterSubElement,
    isAr,
    device,
    sectionProducts,
    onSelect,
    onSelectHeaderSubElement,
    onMove,
    onToggleVisibility,
    onDelete,
    onDuplicate,
    onCopy,
    onInsertAbove,
    onDragStart,
    onDropOnColumnWidget,
    onAddColumnWidgetClick,
    isDraggingThisBlock,
    layerLabel,
    onDropOnBlock,
    onSelectTopBarRegion,
    topBarFocusRegion = null,
    topBarFocusMode = false,
    onSelectNavbarRegion,
    navbarFocusRegion = null,
    souqNavCategories = [],
  }) => {
    const { activeStore } = useTenant();
    const { setLocale, currency, setCurrency } = usePrefs();
    const isCoffeeStore = activeStore?.id === 'store-coffee' || activeStore?.domain?.includes('coffee');
    const builderThemeId = String(themeId || '').toLowerCase();
    const isCarStore =
      builderThemeId.includes('saudia') ||
      builderThemeId.includes('transport') ||
      builderThemeId === 'theme-saudia-transport';
    const isSouqDefaultStore =
      activeStore?.id === 'store-souq-default' || activeStore?.slug === 'souq-default';
    const [canvasDropTarget, setCanvasDropTarget] = useState<'above' | 'below' | null>(null);
    const [canvasPreviewDark, setCanvasPreviewDark] = useState(false);

    // Coffee / sparse canvas blocks often omit `settings` — keep every `b.settings.*` access safe
    if (!b.settings || typeof b.settings !== 'object') {
      (b as { settings: Record<string, any> }).settings = {};
    }

    const handleBlockDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      const rect = e.currentTarget.getBoundingClientRect();
      const relY = e.clientY - rect.top;
      const pos = relY < rect.height / 2 ? 'above' : 'below';
      if (canvasDropTarget !== pos) {
        setCanvasDropTarget(pos);
      }
    };

    const handleBlockDragLeave = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setCanvasDropTarget(null);
    };

    const handleBlockDrop = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const pos = canvasDropTarget || 'below';
      setCanvasDropTarget(null);
      onDropOnBlock?.(idx, pos, e);
    };

    // Section Scoped Custom CSS Injection (store_id wrapper)
    useEffect(() => {
      if (!b.customCss) return;
      const sid = activeStore?.id || storeId || '';
      const styleId = `selia_style_${sid}_${b.id}`;
      let styleTag = document.getElementById(styleId);
      if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = styleId;
        if (sid) styleTag.setAttribute('data-store-id', sid);
        document.head.appendChild(styleTag);
      }
      styleTag.textContent = sid ? scopeStoreCss(b.customCss, sid) : b.customCss;
      return () => {
        const tag = document.getElementById(styleId);
        if (tag) tag.remove();
      };
    }, [b.id, b.customCss, activeStore?.id, storeId]);

    // Section Scoped Safe Custom JS Execution
    useEffect(() => {
      if (!b.customJs || !b.customJs.trim()) return;
      try {
        const fn = new Function('sectionId', 'container', b.customJs);
        const el = document.getElementById(`selia_block_${b.id}`);
        if (el) fn(b.id, el);
      } catch (err) {
        // Safe sandbox catch
      }
    }, [b.id, b.customJs]);

    const chromeFixed = isFixedChromeBlock(b);

    const renderSectionToolbar = () => (
      <>
        {/* Elementor Pro Top Tab Handle [ + | ::: | x ] — chrome: insert only, no drag/delete */}
        <div
          draggable={!chromeFixed}
          onDragStart={(e) => {
            e.stopPropagation();
            if (chromeFixed) {
              e.preventDefault();
              return;
            }
            onDragStart(e, idx);
          }}
          className={`absolute -top-3.5 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all z-40 flex items-center shadow-md rounded-md text-white text-xs overflow-hidden border select-none ${
            chromeFixed
              ? 'bg-[color:var(--portal-cta)] border-[color:var(--accent)] cursor-default'
              : 'bg-cyan-600 hover:bg-cyan-700 border-cyan-400 cursor-grab active:cursor-grabbing'
          }`}
          title={
            chromeFixed
              ? (isAr ? 'عنصر ثابت — التعديل فقط' : 'Fixed chrome — edit only')
              : (isAr ? 'اسحب القسم لنقله مباشرة على الصفحة' : 'Drag to reorder section directly on canvas')
          }
        >
          {!chromeFixed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInsertAbove(idx);
              }}
              className="p-1 hover:bg-cyan-700 cursor-pointer"
              title={isAr ? 'إدراج قسم بالأعلى (+)' : 'Add Section Above (+)'}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
          {!chromeFixed && (
            <div
              className="px-2 py-1 hover:bg-cyan-700 cursor-grab active:cursor-grabbing flex items-center gap-0.5"
              title={isAr ? 'اسحب لإعادة الترتيب' : 'Drag to Reorder Section'}
            >
              <GripVertical className="w-3.5 h-3.5" />
            </div>
          )}
          {chromeFixed ? (
            <div className="px-2 py-1 flex items-center gap-1 font-bold">
              <span>{isAr ? 'ثابت' : 'Fixed'}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(b.id);
              }}
              className="p-1 hover:bg-rose-600 cursor-pointer"
              title={isAr ? 'إخفاء القسم (يمكن الاستعادة من الطبقات)' : 'Hide section (restore from Layers)'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Top Bar chrome strip — in-flow so 80% zoom never clips / hides the label */}
        {chromeFixed || b.type === 'top_bar' ? (
          <div
            className={`relative z-40 flex items-center justify-between gap-2 px-2 py-1.5 border-b pointer-events-none ${
              isSelected ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'
            }`}
            style={{ borderColor: 'rgba(148,163,184,0.35)', background: 'rgba(15,23,42,0.04)' }}
          >
            <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-900/90 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-md max-w-[70%] min-w-0">
              <span className="truncate">{layerLabel || (isAr ? b.titleAr : b.titleEn)}</span>
              <span className="text-[9px] bg-[color:var(--portal-cta)] px-1.5 py-0.5 rounded text-white shrink-0">
                {isAr ? 'ثابت' : 'Fixed'}
              </span>
            </div>
            <div className="pointer-events-auto flex items-center gap-0.5 bg-white text-slate-700 p-0.5 rounded-lg shadow border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(b.id);
                }}
                className="p-1 hover:bg-indigo-50 hover:text-indigo-600 rounded-md cursor-pointer"
                title={isAr ? 'تعديل الإعدادات' : 'Edit Settings'}
              >
                <Sliders className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVisibility(b.id);
                }}
                className="p-1 hover:bg-rose-50 hover:text-rose-600 rounded-md cursor-pointer"
                title={b.visible === false ? (isAr ? 'إظهار' : 'Show') : (isAr ? 'إخفاء' : 'Hide')}
              >
                {b.visible === false ? (
                  <Eye className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        ) : null}
        {!(chromeFixed || b.type === 'top_bar') ? (
        <div
          className={`absolute top-2 start-2 end-2 transition-opacity z-40 flex items-center justify-between pointer-events-none ${
            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-900/90 text-white text-[11px] font-bold px-3 py-1 rounded-xl shadow-lg backdrop-blur-xs">
            {!chromeFixed && (
              <span
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  onDragStart(e, idx);
                }}
                className="text-slate-400 cursor-grab active:cursor-grabbing p-0.5"
              >
                <GripVertical className="w-3.5 h-3.5" />
              </span>
            )}
            <span>{layerLabel || (isAr ? b.titleAr : b.titleEn)}</span>
            {chromeFixed && (
              <span className="text-[9px] bg-[color:var(--portal-cta)] px-1.5 py-0.5 rounded text-white">
                {isAr ? 'ثابت' : 'Fixed'}
              </span>
            )}
            <span className="text-[9px] bg-indigo-600 px-1.5 py-0.5 rounded font-mono text-white">
              {b.templateStyle}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1 bg-white text-slate-700 p-1 rounded-xl shadow-lg border border-slate-200">
            <button
              type="button"
              disabled={chromeFixed || idx === 0}
              onClick={(e) => {
                e.stopPropagation();
                onMove(b.id, -1);
              }}
              className="p-1 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg disabled:opacity-20 cursor-pointer"
              title={
                chromeFixed
                  ? (isAr ? 'عنصر ثابت' : 'Fixed')
                  : (isAr ? 'تحريك للأعلى' : 'Move Up')
              }
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={chromeFixed || idx === totalBlocks - 1}
              onClick={(e) => {
                e.stopPropagation();
                onMove(b.id, 1);
              }}
              className="p-1 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg disabled:opacity-20 cursor-pointer"
              title={
                chromeFixed
                  ? (isAr ? 'عنصر ثابت' : 'Fixed')
                  : (isAr ? 'تحريك للأسفل' : 'Move Down')
              }
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            {!chromeFixed && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCopy(b.id);
                }}
                className="p-1 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg cursor-pointer"
                title={isAr ? 'نسخ القسم' : 'Copy section'}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}
            {!chromeFixed && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate(b.id);
                }}
                className="p-1 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg cursor-pointer"
                title={isAr ? 'تكرار القسم' : 'Duplicate section'}
              >
                <CopyPlus className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(b.id);
              }}
              className="p-1 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg cursor-pointer"
              title={isAr ? 'تعديل الإعدادات' : 'Edit Settings'}
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleVisibility(b.id);
              }}
              className="p-1 hover:bg-rose-50 hover:text-rose-600 rounded-lg cursor-pointer"
              title={
                b.visible === false
                  ? isAr
                    ? 'استعادة / إظهار'
                    : 'Restore / Show'
                  : isAr
                    ? 'إخفاء القسم'
                    : 'Hide Section'
              }
            >
              {b.visible === false ? (
                <Eye className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
            </button>
            {!chromeFixed && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(b.id);
                }}
                className="p-1 hover:bg-rose-50 hover:text-rose-600 rounded-lg cursor-pointer"
                title={
                  isAr
                    ? 'إخفاء القسم (يمكن الاستعادة من الطبقات)'
                    : 'Hide section (restore from Layers)'
                }
                data-canvas-delete-section
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
        ) : null}
      </>
    );

    const wrapBlock = (
      content: React.ReactNode,
      extraClass: string = '',
      forceFullBleed = false,
      /** HiBrew live preview — same chrome as storefront; ignore Elementor section bg/padding paint */
      coffeeNative = false,
    ) => {
      // Coffee / legacy blocks may omit settings — never crash the canvas
      const s = (b.settings && typeof b.settings === 'object' ? b.settings : {}) as Record<string, any>;

      const bgPositionValue = coffeeNative
        ? undefined
        : s.bgPosition === 'custom'
          ? `${s.bgCustomX ?? 70}${s.bgCustomXUnit || 'px'} ${s.bgCustomY ?? 66}${s.bgCustomYUnit || 'px'}`
          : (s.bgPosition && s.bgPosition !== 'default' ? s.bgPosition : undefined);
      const bgRepeatValue = coffeeNative ? undefined : (s.bgRepeat || (s.bgImage ? 'no-repeat' : undefined));
      const bgSizeValue = coffeeNative
        ? undefined
        : s.bgSize && s.bgSize !== 'default'
          ? s.bgSize
          : (s.bgPosition === 'custom' ? 'auto' : undefined);
      const bgAttachmentValue = coffeeNative
        ? undefined
        : s.bgAttachment && s.bgAttachment !== 'default'
          ? s.bgAttachment
          : undefined;
      const bgImageValue = coffeeNative || !s.bgImage ? undefined : `url("${s.bgImage}")`;
      const isFullWidth = forceFullBleed || s.contentWidth === 'full' || s.isFullWidth;

      return (
        <div
          id={`selia_block_${b.id}`}
          key={b.id}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(b.id);
          }}
          onDragOver={handleBlockDragOver}
          onDragLeave={handleBlockDragLeave}
          onDrop={handleBlockDrop}
          className={`group relative cursor-pointer ${extraClass} ${
            coffeeNative ? 'bg-transparent' : ''
          } ${
            b.type === 'header' || b.type === 'navbar' || b.type === 'top_bar'
              ? 'overflow-visible z-[70] vb-chrome-block'
              : ''
          } ${
            isDraggingThisBlock
              ? `opacity-35 grayscale outline outline-2 outline-dashed outline-cyan-400 scale-[0.99] ${
                  b.type === 'header' || b.type === 'navbar' || b.type === 'top_bar'
                    ? 'outline-offset-[3px]'
                    : 'outline-offset-[-2px]'
                }`
              : ''
          } ${
            // Top Bar: when a sub-layer (utility/promo/cta) is focused, do NOT ring the whole block
            isSelected &&
            !(
              (b.type === 'top_bar' || b.id === 'top_bar') &&
              topBarFocusRegion &&
              topBarFocusRegion !== 'design'
            )
              ? BLOCK_SELECTED_CLASS
              : b.type === 'header' || b.type === 'navbar' || b.type === 'top_bar'
                ? 'hover:outline hover:outline-1 hover:outline-cyan-300 hover:outline-offset-[2px]'
                : 'hover:outline hover:outline-1 hover:outline-cyan-300 hover:outline-offset-[-1px]'
          }`}
          style={{
            paddingTop: coffeeNative
              ? undefined
              : device === 'mobile' && s.mobilePaddingTop
                ? `${s.mobilePaddingTop}px`
                : (s.paddingTop ? `${s.paddingTop}px` : undefined),
            paddingBottom: coffeeNative
              ? undefined
              : device === 'mobile' && s.mobilePaddingBottom
                ? `${s.mobilePaddingBottom}px`
                : (s.paddingBottom ? `${s.paddingBottom}px` : undefined),
            marginTop: coffeeNative ? undefined : (s.marginTop ? `${s.marginTop}px` : undefined),
            marginBottom: coffeeNative ? undefined : (s.marginBottom ? `${s.marginBottom}px` : undefined),
            minHeight: coffeeNative
              ? undefined
              : s.minHeight != null && s.minHeight !== ''
                ? `${Number(s.minHeight)}px`
                : undefined,
            backgroundColor: coffeeNative ? undefined : (s.bgColor || undefined),
            backgroundImage: bgImageValue,
            backgroundPosition: bgPositionValue,
            backgroundRepeat: bgRepeatValue,
            backgroundSize: bgSizeValue,
            backgroundAttachment: bgAttachmentValue,
            ...deviceStyleCss(b, device),
          }}
        >
          {/* Active Canvas Drop Indicator: Above */}
          {canvasDropTarget === 'above' && (
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-cyan-500 via-emerald-400 to-cyan-500 z-50 shadow-[0_0_14px_rgba(6,182,212,0.95)] pointer-events-none flex items-center justify-center animate-pulse">
              <span className="px-3 py-0.5 rounded-full bg-cyan-600 text-white text-[10px] font-black shadow-md -translate-y-3 flex items-center gap-1 border border-cyan-300">
                <GripVertical className="w-3 h-3" />
                <span>{isAr ? 'إفلات هنا للإدراج بالأعلى' : 'Drop Here to Insert Above'}</span>
              </span>
            </div>
          )}

          {/* Active Canvas Drop Indicator: Below */}
          {canvasDropTarget === 'below' && (
            <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r from-cyan-500 via-emerald-400 to-cyan-500 z-50 shadow-[0_0_14px_rgba(6,182,212,0.95)] pointer-events-none flex items-center justify-center animate-pulse">
              <span className="px-3 py-0.5 rounded-full bg-cyan-600 text-white text-[10px] font-black shadow-md translate-y-3 flex items-center gap-1 border border-cyan-300">
                <GripVertical className="w-3 h-3" />
                <span>{isAr ? 'إفلات هنا للإدراج بالأسفل' : 'Drop Here to Insert Below'}</span>
              </span>
            </div>
          )}

          {renderSectionToolbar()}
          <div className={isFullWidth ? 'w-full' : 'max-w-7xl mx-auto'}>
            {content}
          </div>
          {b.customHtml && (
            <div
              className="custom-html-container my-2"
              dangerouslySetInnerHTML={{ __html: b.customHtml }}
            />
          )}
        </div>
      );
    };

    // Coffee Artisan — Word C-ANN…C-REV live previews (never flower Mecca components)
    const coffeePreview = coffeeBlocksApi?.renderCoffeeBuilderBlock({
      type: b.type,
      isAr,
      activeStore,
      builderDevice: device === 'laptop' ? 'desktop' : device,
      blockSettings: b.settings,
    });
    if (coffeePreview) {
      const isCoffeeHeaderChrome = b.type === 'header' || b.type === 'navbar';
      return wrapBlock(
        coffeePreview,
        isCoffeeHeaderChrome ? 'overflow-visible relative z-[55]' : '',
        COFFEE_FULL_BLEED_TYPES.has(b.type),
        true,
      );
    }
    // Bleco / transport: never paint Mecca floral components on the car canvas (lifetime lock).
    // Live Al-Saeedi storefront is Customize Themes + SaudiaTransportThemeView — not Flora blocks.
    if (isCarStore && !isContentWidget(b.type) && b.type !== 'heading' && b.type !== 'w_heading' && b.type !== 'columns_container') {
      return wrapBlock(
        <div
          className="w-full py-6 px-4 text-center border border-dashed rounded-xl bg-slate-50"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
          data-car-builder-honest="1"
        >
          <p className="text-xs font-bold mb-1" style={{ color: 'var(--text)' }}>
            {isAr ? (b.titleAr || b.titleEn || b.type) : (b.titleEn || b.titleAr || b.type)}
          </p>
          <p className="text-[11px] leading-relaxed max-w-md mx-auto">
            {isAr
              ? 'متجر السيارات (بلاكو): واجهة المتجر الحية من «تخصيص الثيم» وليست من قوالب الزهور. احفظ وانشر من التخصيص لمعاينة حقيقية.'
              : 'Car (Bleco) storefront: live UI comes from Customize Themes — not floral templates. Save & publish there for a real preview.'}
          </p>
        </div>,
        '',
        true,
        true,
      );
    }
    if (b.type === 'heading' || b.type === 'w_heading') {
      return wrapBlock(
        <HeadingWidget settings={b.settings} isAr={isAr} device={device} />,
      );
    }
    if (isContentWidget(b.type)) {
      return wrapBlock(
        <ContentWidget type={b.type} settings={b.settings} isAr={isAr} device={device} storeId={activeStore?.id || ''} />,
      );
    }
    if (coffeeCanvasMode(isCoffeeStore, 1, b.type, COFFEE_BUILDER_BLOCK_TYPES) === 'compact') {
      return wrapBlock(
        <div className="w-full py-3 px-4 text-center text-xs text-neutral-500 bg-neutral-50 border border-dashed border-neutral-200">
          {isAr ? 'لا معاينة لهذا القسم في واجهة المتجر' : 'No storefront preview for this section'}
        </div>,
        '',
        false,
        true,
      );
    }

    // 1. TOP BAR / ANNOUNCEMENT — Souq default uses full SouqTopBar (Customize + Builder parity)
    if (b.type === 'announcement' || b.type === 'announcement_bar' || b.type === 'top_bar') {
      if (isSouqDefaultStore || b.type === 'top_bar') {
        const topBarSettings = ensureSouqTopBarTemplateFilled(
          (b.settings?.topBar as SouqTopBarSettings | undefined) || b.settings || {},
        );
        const currencyKeys = Object.keys(CURRENCIES) as DisplayCurrency[];
        return wrapBlock(
          <SouqTopBar
            storeId={activeStore?.id || storeId || 'store-souq-default'}
            settings={{
              ...topBarSettings,
              enabled: true,
              stickyOnScroll: false,
              desktopVersion: true,
              mobileVersion: true,
              hideImportantLinks: false,
              hideSocialLinks: false,
            }}
            locale={isAr ? 'ar' : 'en'}
            onToggleLocale={() => setLocale(isAr ? 'en' : 'ar')}
            currencyCode={currency}
            currencyLabel={
              isAr
                ? CURRENCIES[currency]?.symbolAr || currency
                : CURRENCIES[currency]?.code || currency
            }
            onCycleCurrency={() => {
              const i = currencyKeys.indexOf(currency);
              setCurrency(currencyKeys[(i + 1) % currencyKeys.length] || 'SAR');
            }}
            isDark={canvasPreviewDark}
            onToggleDark={() => setCanvasPreviewDark((d) => !d)}
            forceVisible
            litePreview
            isHomePage
            onSelectRegion={onSelectTopBarRegion}
            focusRegion={topBarFocusRegion}
            focusMode={topBarFocusMode}
          />,
          'overflow-visible z-[70] vb-chrome-block w-full min-h-[72px]',
          true,
        );
      }
      const ann = (b.settings && typeof b.settings === 'object' ? b.settings : {}) as Record<string, any>;
      return wrapBlock(
        <div
          className="px-4 py-2.5 text-xs font-semibold border-b transition-all"
          style={{
            backgroundColor: ann.bgColor || '#102a1c',
            color: ann.textColor || '#e6ca98',
          }}
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 truncate">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
              <span className="truncate">{isAr ? ann.textAr || 'توصيل سريع لجميع مدن المملكة' : ann.textEn || 'Express delivery across Saudi Arabia'}</span>
            </div>
            {ann.showButton && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#e6ca98] text-[#102a1c] text-[10px] font-extrabold shadow-xs shrink-0">
                {isAr ? ann.buttonTextAr || 'اطلب الآن' : ann.buttonTextEn || 'Order Now'}
              </span>
            )}
          </div>
        </div>
      );
    }

    if (b.type === 'header' || b.type === 'navbar') {
      if (isCoffeeStore) {
        return wrapBlock(
          <div className="hibrew-theme-root coffee-builder-preview coffee-builder-header @container w-full max-w-full min-w-0 overflow-visible relative z-[55]">
            <>
              <CoffeeHeader />
            </>
          </div>,
          'overflow-visible z-[55]',
          true,
          true,
        );
      }
      if (isSouqDefaultStore) {
        const nb = ensureSouqNavbarTemplateFilled(
          (b.settings?.navbar as SouqNavbarSettings | undefined) || b.settings || {},
        );
        const ident = readStoreIdentity(activeStore?.id || storeId || 'store-souq-default', activeStore);
        return wrapBlock(
          <SouqNavbar
            storeId={activeStore?.id || storeId || 'store-souq-default'}
            settings={{ ...nb, enabled: true, stickyNav: false }}
            locale={isAr ? 'ar' : 'en'}
            storeName={resolveStoreDisplayName(ident, isAr, activeStore?.name || '')}
            logoUrl={String(ident?.logoUrl || activeStore?.logo || '').trim()}
            categories={souqNavCategories}
            forceVisible
            litePreview
            globalPrimary="#0d9488"
            onSelectRegion={onSelectNavbarRegion}
            focusRegion={navbarFocusRegion}
          />,
          'overflow-visible z-[55] vb-chrome-block w-full min-h-[56px]',
          true,
        );
      }
      const headerSettings = b.settings?.headerCustom || getDefaultHeaderSettings(activeStore);
      return wrapBlock(
        <Header
          isBuilderMode={true}
          customSettings={headerSettings}
          selectedSubElement={isSelected ? headerSubElement : undefined}
          onSelectSubElement={(subKey) => {
            onSelect(b.id);
            onSelectHeaderSubElement?.(b.id, subKey);
          }}
        />
      );
    }
    // Helper to filter and sort products per block settings
    const getBlockProducts = (fallbackList: any[]) => {
      let list = [...fallbackList];
      if (b.settings.categoryFilter && b.settings.categoryFilter !== 'all') {
        const cat = b.settings.categoryFilter.toLowerCase();
        const filtered = list.filter((p) =>
          (p.category && p.category.toLowerCase().includes(cat)) ||
          (p.categorySlug && p.categorySlug.toLowerCase().includes(cat))
        );
        if (filtered.length > 0) list = filtered;
      }
      if (b.settings.sortBy === 'newest') {
        list = [...list].reverse();
      } else if (b.settings.sortBy === 'price_low') {
        list = [...list].sort((x, y) => x.price - y.price);
      } else if (b.settings.sortBy === 'price_high') {
        list = [...list].sort((x, y) => y.price - x.price);
      } else if (b.settings.sortBy === 'rating') {
        list = [...list].sort((x, y) => (y.rating || 0) - (x.rating || 0));
      }
      return list;
    };

    if (b.type === 'hero_slider' || b.type === 'hero') {
      if (isCoffeeStore) {
        return wrapBlock(
          <div className="hibrew-theme-root w-full">
            <>
              <CoffeeHeroSlider3D />
            </>
          </div>
        );
      }
      if (isSouqDefaultStore) {
        const heroSettings = ensureSouqHeroSliderTemplateFilled(
          (b.settings?.heroSlider as SouqHeroSliderSettings | undefined) || b.settings || {},
        );
        return wrapBlock(
          <SouqHeroSlider
            storeId={storeId || activeStore?.id || 'store-souq-default'}
            settings={heroSettings}
            locale={isAr ? 'ar' : 'en'}
            forceVisible
            litePreview
            onSelectRegion={() => onSelect(b.id)}
          />,
        );
      }
      return wrapBlock(
        <MotionHeroSlider
          isBuilderMode={true}
          slides={b.settings?.slides}
          activeSlideIndex={isSelected ? (heroSlideIndex ?? undefined) : undefined}
          selectedSubElement={isSelected ? heroSubElement : null}
          onSelectSubElement={(subKey, slideIdx) => {
            onSelect(b.id);
            onSelectHeroSubElement?.(b.id, subKey, slideIdx);
          }}
          onSlideChange={(slideIdx) => {
            onSelectHeroSubElement?.(b.id, heroSubElement || 'slide', slideIdx);
          }}
        />
      );
    }
    if (b.type === 'featured_categories' || b.id === 'featured_categories') {
      if (isSouqDefaultStore) {
        const cats = ensureSouqFeaturedCategoriesTemplateFilled(
          (b.settings?.featuredCategories as SouqFeaturedCategoriesSettings | undefined) ||
            b.settings ||
            {},
        );
        return wrapBlock(
          <SouqFeaturedCategories
            storeId={storeId || activeStore?.id || 'store-souq-default'}
            settings={cats}
            locale={isAr ? 'ar' : 'en'}
            forceVisible
            litePreview
            onSelectRegion={() => onSelect(b.id)}
          />,
        );
      }
    }
    if (b.type === 'top_products' || b.id === 'top_products') {
      if (isSouqDefaultStore) {
        const rail = ensureSouqTopProductsTemplateFilled(
          (b.settings?.topProducts as SouqProductRailSettings | undefined) || b.settings || {},
        );
        const catalog = getBlockProducts(sectionProducts.natural || []);
        return wrapBlock(
          <SouqTopProducts
            storeId={storeId || activeStore?.id || 'store-souq-default'}
            settings={rail}
            products={filterSouqTopProducts(catalog, rail.limit)}
            locale={isAr ? 'ar' : 'en'}
            forceVisible
            litePreview
          />,
        );
      }
    }
    if (b.type === 'upcoming_products' || b.id === 'upcoming_products') {
      if (isSouqDefaultStore) {
        const rail = ensureSouqUpcomingProductsTemplateFilled(
          (b.settings?.upcomingProducts as SouqProductRailSettings | undefined) || b.settings || {},
        );
        const catalog = getBlockProducts(sectionProducts.natural || []);
        return wrapBlock(
          <SouqUpcomingProducts
            storeId={storeId || activeStore?.id || 'store-souq-default'}
            settings={rail}
            products={filterSouqUpcomingProducts(catalog, rail.limit)}
            locale={isAr ? 'ar' : 'en'}
            forceVisible
            litePreview
          />,
        );
      }
    }
    if (b.type === 'advanced_products' || b.id === 'advanced_products') {
      if (isSouqDefaultStore) {
        const adv = ensureSouqAdvancedProductsTemplateFilled(
          (b.settings?.advancedProducts as SouqAdvancedProductsSettings | undefined) ||
            b.settings ||
            {},
        );
        const catalog = getBlockProducts(sectionProducts.natural || []);
        return wrapBlock(
          <SouqAdvancedProducts
            storeId={storeId || activeStore?.id || 'store-souq-default'}
            settings={adv}
            products={filterSouqAdvancedProducts(catalog, adv.selectedProductIds || [], adv.limit)}
            locale={isAr ? 'ar' : 'en'}
            forceVisible
            litePreview
          />,
        );
      }
    }
    if (b.type === 'marquee_banner') return wrapBlock(<MarqueeBanner />);
    if (b.type === 'circle_categories') {
      return wrapBlock(
        <TopCircularCategories
          isBuilderMode={true}
          categories={b.settings?.categories}
          columns={b.settings?.columns}
          titleAr={b.settings?.titleAr || b.settings?.mainTitleAr}
          titleEn={b.settings?.titleEn || b.settings?.mainTitleEn}
          selectedCategoryIndex={isSelected ? selectedCategoryIndex : null}
          onSelectCategory={(catIdx) => {
            onSelect(b.id);
            onSelectCategory?.(b.id, catIdx);
          }}
        />
      );
    }
    if (b.type === 'discounted_bouquets_3d') return wrapBlock(<DiscountedBouquets3DGallery />);

    if (b.type === 'product_section_natural') {
      const defaultTitle = isCoffeeStore
        ? (isAr ? 'منتجات المتجر' : 'Store Products')
        : (isAr ? 'باقات الورود الطبيعية' : 'Natural Fresh Flower Bouquets');
      const defaultSub = isCoffeeStore
        ? (isAr ? 'محاصيل مختصة فردية المصدر ومحمصة حديثاً بأعلى معايير الجودة العالمية' : 'Freshly roasted single-origin micro-lots meeting world specialty standards')
        : (isAr ? 'أجود أنواع الجوري الهولندي والإكوادوري المنسق بأيدي أمهر الخبراء' : 'Finest Dutch and Ecuadorian long-stem roses tailored by master florists');
      return wrapBlock(
        <ProductSectionSlider
          title={isAr ? (b.settings.titleAr || b.settings.mainTitleAr || defaultTitle) : (b.settings.titleEn || b.settings.mainTitleEn || defaultTitle)}
          titleEn={b.settings.titleEn || b.settings.mainTitleEn || defaultTitle}
          subtitle={isAr ? (b.settings.subtitleAr || defaultSub) : (b.settings.subtitleEn || defaultSub)}
          subtitleEn={b.settings.subtitleEn || defaultSub}
          products={getBlockProducts(sectionProducts.natural)}
          categorySlug={b.settings.categoryFilter || (isCoffeeStore ? "coffee-beans" : "natural-bouquets")}
          limit={b.settings.limit || 6}
          columns={b.settings.columns || 4}
          layout={b.settings.layout || 'slider'}
          badgeText={b.settings.badgeText}
          badgeTextEn={b.settings.badgeTextEn}
        />
      );
    }

    if (b.type === 'promo_banners_pair') return wrapBlock(<PromoBannersPair />);
    if (b.type === 'promo_countdown_banner') return wrapBlock(<PromoCountdownBanner />);

    if (b.type === 'product_section_luxury') {
      const defaultTitle = isAr ? 'منتجات مميزة' : 'Featured Products';
      const defaultSub = isAr ? 'اكتشف أفضل منتجات متجرك' : 'Discover the best products from your store';
      return wrapBlock(
        <ProductSectionSlider
          title={isAr ? (b.settings.titleAr || b.settings.mainTitleAr || defaultTitle) : (b.settings.titleEn || b.settings.mainTitleEn || defaultTitle)}
          titleEn={b.settings.titleEn || b.settings.mainTitleEn || defaultTitle}
          subtitle={isAr ? (b.settings.subtitleAr || defaultSub) : (b.settings.subtitleEn || defaultSub)}
          subtitleEn={b.settings.subtitleEn || defaultSub}
          products={getBlockProducts(sectionProducts.luxury)}
          categorySlug={b.settings.categoryFilter || (isCoffeeStore ? "brewing-gear" : "luxury-gifts")}
          limit={b.settings.limit || 6}
          columns={b.settings.columns || 4}
          layout={b.settings.layout || 'slider'}
          badgeText={b.settings.badgeText}
          badgeTextEn={b.settings.badgeTextEn}
        />
      );
    }

    if (b.type === 'product_section_chocolate') {
      const defaultTitle = isAr ? 'عروض خاصة' : 'Special Offers';
      const defaultSub = isAr ? 'منتجات مختارة بعروض حصرية من متجرك' : 'Selected products with exclusive offers from your store';
      return wrapBlock(
        <ProductSectionSlider
          title={isAr ? (b.settings.titleAr || b.settings.mainTitleAr || defaultTitle) : (b.settings.titleEn || b.settings.mainTitleEn || defaultTitle)}
          titleEn={b.settings.titleEn || b.settings.mainTitleEn || defaultTitle}
          subtitle={isAr ? (b.settings.subtitleAr || defaultSub) : (b.settings.subtitleEn || defaultSub)}
          subtitleEn={b.settings.subtitleEn || defaultSub}
          products={getBlockProducts(sectionProducts.chocolate)}
          categorySlug={b.settings.categoryFilter || (isCoffeeStore ? "signature-lots" : "chocolate-roses")}
          limit={b.settings.limit || 6}
          columns={b.settings.columns || 4}
          layout={b.settings.layout || 'slider'}
          badgeText={b.settings.badgeText}
          badgeTextEn={b.settings.badgeTextEn}
        />
      );
    }

    if (b.type === 'product_section_cake') {
      const defaultTitle = isAr ? 'وصل حديثاً' : 'New Arrivals';
      const defaultSub = isAr ? 'أحدث المنتجات المضافة إلى متجرك' : 'Latest products added to your store';
      return wrapBlock(
        <ProductSectionSlider
          title={isAr ? (b.settings.titleAr || b.settings.mainTitleAr || defaultTitle) : (b.settings.titleEn || b.settings.mainTitleEn || defaultTitle)}
          titleEn={b.settings.titleEn || b.settings.mainTitleEn || defaultTitle}
          subtitle={isAr ? (b.settings.subtitleAr || defaultSub) : (b.settings.subtitleEn || defaultSub)}
          subtitleEn={b.settings.subtitleEn || defaultSub}
          products={getBlockProducts(sectionProducts.cake)}
          categorySlug={b.settings.categoryFilter || (isCoffeeStore ? "espresso-machines" : "cake-roses")}
          limit={b.settings.limit || 6}
          columns={b.settings.columns || 4}
          layout={b.settings.layout || 'slider'}
          badgeText={b.settings.badgeText}
          badgeTextEn={b.settings.badgeTextEn}
        />
      );
    }

    if (b.type === 'product_section_coffee') {
      const defaultTitle = isCoffeeStore
        ? (isAr ? 'خلطات الإسبريسو الحرفية الأكثر طلباً' : 'Top-Rated Artisan Espresso Blends')
        : (isAr ? 'ورد و قهوة و حلا' : 'Roses, Arabic Coffee & Sweets');
      const defaultSub = isCoffeeStore
        ? (isAr ? 'قوام حريري كريمي متوازن ومثالي لمشروبات الحليب واللاتيه والكورتادو' : 'Silky, balanced crema ideal for milk drinks, lattes, and cortados')
        : (isAr ? 'أصالة الضيافة الحجازية مع القهوة العربية والتمور المحشوة والحلويات' : 'Authentic Hijazi hospitality blending Arabic cardamom coffee with blooms');
      return wrapBlock(
        <ProductSectionSlider
          title={isAr ? (b.settings.titleAr || b.settings.mainTitleAr || defaultTitle) : (b.settings.titleEn || b.settings.mainTitleEn || defaultTitle)}
          titleEn={b.settings.titleEn || b.settings.mainTitleEn || defaultTitle}
          subtitle={isAr ? (b.settings.subtitleAr || defaultSub) : (b.settings.subtitleEn || defaultSub)}
          subtitleEn={b.settings.subtitleEn || defaultSub}
          products={getBlockProducts(sectionProducts.coffee)}
          categorySlug={b.settings.categoryFilter || (isCoffeeStore ? "espresso-blends" : "coffee-sweets")}
          limit={b.settings.limit || 6}
          columns={b.settings.columns || 4}
          layout={b.settings.layout || 'slider'}
          badgeText={b.settings.badgeText}
          badgeTextEn={b.settings.badgeTextEn}
        />
      );
    }

    if (b.type === 'product_section_vases') {
      const defaultTitle = isCoffeeStore
        ? (isAr ? 'أكواب وسيرفرات زجاجية وسيراميك' : 'Ceramic & Glass Barista Drinkware')
        : (isAr ? 'فازات ورود طبيعية' : 'Natural Flower Vases');
      const defaultSub = isCoffeeStore
        ? (isAr ? 'سيرفرات مقاومة للحرارة وأكواب مصممة لإبراز النكهات العطرية' : 'Heat-resistant servers and sensory cups crafted to highlight aromatics')
        : (isAr ? 'فازات كريستالية وسيراميك راقية تدوم طويلاً لتزيين المجالس والمكاتب' : 'Hand-cut crystal and fluted ceramic vases elevating homes and offices');
      return wrapBlock(
        <ProductSectionSlider
          title={isAr ? (b.settings.titleAr || b.settings.mainTitleAr || defaultTitle) : (b.settings.titleEn || b.settings.mainTitleEn || defaultTitle)}
          titleEn={b.settings.titleEn || b.settings.mainTitleEn || defaultTitle}
          subtitle={isAr ? (b.settings.subtitleAr || defaultSub) : (b.settings.subtitleEn || defaultSub)}
          subtitleEn={b.settings.subtitleEn || defaultSub}
          products={getBlockProducts(sectionProducts.vases)}
          categorySlug={b.settings.categoryFilter || (isCoffeeStore ? "drinkware-servers" : "flower-vases")}
          limit={b.settings.limit || 6}
          columns={b.settings.columns || 4}
          layout={b.settings.layout || 'slider'}
          badgeText={b.settings.badgeText}
          badgeTextEn={b.settings.badgeTextEn}
        />
      );
    }

    if (b.type === 'product_section_mawajeeb') {
      const defaultTitle = isCoffeeStore
        ? (isAr ? 'بوكسات ومحاصيل الضيافة الفاخرة' : 'Hospitality Reserve & Gift Boxes')
        : (isAr ? 'لوحات مواجيب وتراث حجازي' : 'Mawajeeb Wooden Plaques & Heritage');
      const defaultSub = isCoffeeStore
        ? (isAr ? 'مجموعات تذوق راقية تجمع أندر المحاصيل العالمية للضيافة والإهداء' : 'Exquisite tasting sets gathering the rarest world coffees for gifting')
        : (isAr ? 'لوحات تذكارية وتراث حجازي عريق مع ورد وبخور مروكي فاخر' : 'Hand-carved wooden heritage plaques with authentic Maroki oud and fresh roses');
      return wrapBlock(
        <ProductSectionSlider
          title={isAr ? (b.settings.titleAr || b.settings.mainTitleAr || defaultTitle) : (b.settings.titleEn || b.settings.mainTitleEn || defaultTitle)}
          titleEn={b.settings.titleEn || b.settings.mainTitleEn || defaultTitle}
          subtitle={isAr ? (b.settings.subtitleAr || defaultSub) : (b.settings.subtitleEn || defaultSub)}
          subtitleEn={b.settings.subtitleEn || defaultSub}
          products={getBlockProducts(sectionProducts.mawajeeb)}
          categorySlug={b.settings.categoryFilter || (isCoffeeStore ? "reserve-boxes" : "mawajeeb")}
          limit={b.settings.limit || 4}
          columns={b.settings.columns || 4}
          layout={b.settings.layout || 'slider'}
          badgeText={b.settings.badgeText}
          badgeTextEn={b.settings.badgeTextEn}
        />
      );
    }

    if (b.type === 'category_grid' || b.type === 'categories_grid') {
      return wrapBlock(
        <TopCircularCategories
          isBuilderMode={true}
          categories={b.settings?.categories}
          columns={b.settings?.columns}
          titleAr={b.settings?.titleAr || b.settings?.mainTitleAr}
          titleEn={b.settings?.titleEn || b.settings?.mainTitleEn}
          selectedCategoryIndex={isSelected ? selectedCategoryIndex : null}
          onSelectCategory={(catIdx) => {
            onSelect(b.id);
            onSelectCategory?.(b.id, catIdx);
          }}
        />
      );
    }
    if (b.type === 'featured_machines' || b.type === 'barista_tools' || b.type === 'seat_covers' || b.type === 'floor_mats') {
      if (isCoffeeStore && b.type === 'featured_machines') {
        return wrapBlock(
          <div className="hibrew-theme-root w-full">
            <>
              <CoffeeFlagshipSection />
            </>
          </div>
        );
      }
      const defaultTitle = isAr ? b.titleAr : b.titleEn;
      const catSlug = b.type === 'featured_machines' ? 'coffee-machines' :
                      b.type === 'barista_tools' ? 'barista-tools' :
                      b.type === 'seat_covers' ? 'seat-covers' : 'floor-mats';
      return wrapBlock(
        <ProductSectionSlider
          title={defaultTitle}
          titleEn={b.titleEn}
          subtitle={isAr ? (b.settings.subtitleAr || `أفضل تشكيلة ${b.titleAr} بضمان الجودة`) : (b.settings.subtitleEn || `Top collection of ${b.titleEn} with quality guarantee`)}
          subtitleEn={b.settings.subtitleEn}
          products={getBlockProducts(sectionProducts.natural)}
          categorySlug={b.settings.categoryFilter || catSlug}
          limit={b.settings.limit || 6}
          columns={b.settings.columns || 4}
          layout={b.settings.layout || 'slider'}
          badgeText={b.settings.badgeText}
          badgeTextEn={b.settings.badgeTextEn}
        />
      );
    }
    if (b.type === 'categories' || b.type === 'vehicle_filter') return wrapBlock(<ShopByCategorySection />);
    if (b.type === 'workshop_features') return wrapBlock(<StoreFeaturesBar />);
    if (b.type === 'customer_reviews') return wrapBlock(<TestimonialsSection />);
    if (b.type === 'video_showcase') {
      if (isCoffeeStore) {
        return wrapBlock(
          <div className="hibrew-theme-root w-full">
            <CoffeeMachineStory />
          </div>
        );
      }
      return wrapBlock(<VideoSection />);
    }
    if (b.type === 'best_sellers') return wrapBlock(<BestSellersSection />);
    if (b.type === 'shop_by_category') return wrapBlock(<ShopByCategorySection />);
    if (b.type === 'featured_collections' || b.type === 'metrics_section' || b.type === 'statistics') return wrapBlock(<FeaturedCollectionsSection />);
    if (b.type === 'store_features_bar' || b.type === 'features') return wrapBlock(<StoreFeaturesBar />);
    if (b.type === 'occasion_why_us') return wrapBlock(<OccasionAndWhyUsSection />);
    if (b.type === 'custom_gift_banner') return wrapBlock(<CustomGiftBanner />);
    if (b.type === 'offer_video_banner') return wrapBlock(<OfferVideoBanner />);
    if (b.type === 'trending_this_week') return wrapBlock(<TrendingThisWeekSection />);
    if (b.type === 'social_reels') return wrapBlock(<SocialReelsSection />);
    if (b.type === 'video_section') {
      if (isCoffeeStore) {
        return wrapBlock(
          <div className="hibrew-theme-root w-full">
            <CoffeeMachineStory />
          </div>
        );
      }
      return wrapBlock(<VideoSection />);
    }
    if (b.type === 'reviews' || b.type === 'testimonials') return wrapBlock(<TestimonialsSection />);
    if (b.type === 'faq') return wrapBlock(<FaqSection />);
    if (b.type === 'magazine_section') return wrapBlock(<MagazineSection />);
    if (b.type === 'newsletter') return wrapBlock(<NewsletterSection />);
    if (b.type === 'footer') {
      if (isCoffeeStore) {
        return wrapBlock(
          <div className="hibrew-theme-root w-full">
            <>
              <CoffeeFooter />
            </>
          </div>
        );
      }
      return wrapBlock(
        <Footer
          isBuilderMode={true}
          settings={b.settings}
          selectedSubElement={isSelected ? (footerSubElement || 'brand') : undefined}
          onSelectSubElement={(subKey) => {
            onSelect(b.id);
            onSelectFooterSubElement?.(b.id, subKey);
          }}
        />
      );
    }
    if (b.type === 'special_offer') return wrapBlock(<PromoCountdownBanner />);

    if (b.type === 'product_tabs') {
      const defaultTitle = isCoffeeStore
        ? (isAr ? 'محاصيل مختصة مميزة والأكثر طلباً' : 'Featured & Bestseller Specialty Roasts')
        : (isAr ? 'الباقات المميزة والأكثر طلباً' : 'Featured & Bestseller Bouquets');
      const defaultSub = isCoffeeStore
        ? (isAr ? 'تشكيلة منتقاة بعناية لمحبي القهوة الفاخرة وعشاق الإسبريسو والفلتر' : 'Carefully selected coffees for specialty lovers, filter, and espresso')
        : (isAr ? 'تشكيلة منتقاة بعناية تناسب جميع المناسبات' : 'Carefully selected arrangements for every occasion');
      return wrapBlock(
        <ProductSectionSlider
          title={isAr ? (b.settings.mainTitleAr || defaultTitle) : (b.settings.mainTitleEn || defaultTitle)}
          titleEn={b.settings.mainTitleEn || defaultTitle}
          subtitle={isAr ? (b.settings.subtitleAr || defaultSub) : (b.settings.subtitleEn || defaultSub)}
          subtitleEn={b.settings.subtitleEn || defaultSub}
          products={getBlockProducts(sectionProducts.natural)}
          categorySlug={b.settings.categoryFilter || (isCoffeeStore ? "coffee-beans" : "natural-bouquets")}
          limit={b.settings.limit || 6}
          columns={b.settings.columns || 4}
          layout={b.settings.layout || 'slider'}
          badgeText={b.settings.badgeText}
          badgeTextEn={b.settings.badgeTextEn}
        />
      );
    }

    if (b.type === 'text_editor' || b.type === 'w_text') {
      const isCallout = b.templateStyle?.includes('callout') || b.settings.boxStyle === 'callout';
      const isTwoCol = b.settings.columns === 2 || b.templateStyle?.includes('two') || b.templateStyle?.includes('editorial');
      const text = isAr ? (b.settings.textAr || b.settings.contentAr || 'تفاصيل ومحتوى مخصص للقسم بتنسيق متقدم يعكس فخامة متجر هدايا مكة وخدماته الملكية...') : (b.settings.textEn || b.settings.contentEn || 'Custom formatted editorial paragraph text reflecting the luxury of Mecca gifts store...');
      const fontSize = b.settings.fontSize || 15;
      const textColor = b.settings.textColor || (isCallout ? '#FAF9F5' : '#334155');
      const bgColor = isCallout ? (b.settings.bgColor || '#102a1c') : undefined;

      return wrapBlock(
        <div className="py-4 px-4 max-w-5xl mx-auto">
          {isCallout ? (
            <div className="p-6 rounded-2xl border flex items-start gap-4 shadow-sm" style={{ backgroundColor: bgColor, borderColor: b.settings.accentColor || '#e6ca98' }}>
              <span className="text-3xl font-serif leading-none" style={{ color: b.settings.accentColor || '#e6ca98' }}>“</span>
              <p className="text-sm font-medium leading-relaxed" style={{ color: textColor }}>
                {text}
              </p>
            </div>
          ) : (
            <div
              className={`leading-relaxed ${isTwoCol ? 'md:columns-2 gap-8' : ''}`}
              style={{ fontSize: `${fontSize}px`, color: textColor }}
            >
              <p>{text}</p>
            </div>
          )}
        </div>
      );
    }

    if (b.type === 'button_cta' || b.type === 'w_button') {
      const isDual = b.settings.layout === 'dual_buttons' || b.templateStyle?.includes('dual');
      const btnText = isAr ? (b.settings.buttonTextAr || 'تسوّق الآن واحصل على باقتك') : (b.settings.buttonTextEn || 'Shop Now & Get Your Bouquet');
      const btnBg = b.settings.bgColor || '#102a1c';
      const btnTextCol = b.settings.textColor || '#e6ca98';
      const btnBorder = b.settings.borderColor || '#e6ca98';
      const radius = b.settings.borderRadius ?? 9999;

      return wrapBlock(
        <div className="py-4 px-4 flex items-center justify-center">
          {isDual ? (
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <a
                href={b.settings.buttonUrl || '#catalog'}
                onClick={(e) => e.preventDefault()}
                className="px-6 py-3 rounded-xl bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-md hover:bg-emerald-800 transition-all hover:scale-105 cursor-pointer"
              >
                <span>💬</span>
                <span>{isAr ? 'مستشار الهدايا عبر الواتساب' : 'WhatsApp Concierge'}</span>
              </a>
              <a
                href={b.settings.buttonUrl || '#catalog'}
                onClick={(e) => e.preventDefault()}
                className="px-6 py-3 rounded-xl bg-[#102a1c] text-[#e6ca98] border border-[#e6ca98] font-bold text-xs flex items-center gap-2 shadow-md hover:bg-slate-900 transition-all hover:scale-105 cursor-pointer"
              >
                <span>🛍</span>
                <span>{btnText}</span>
              </a>
            </div>
          ) : (
            <a
              href={b.settings.buttonUrl || '#catalog'}
              onClick={(e) => e.preventDefault()}
              style={{
                backgroundColor: btnBg,
                color: btnTextCol,
                borderColor: btnBorder,
                borderRadius: `${radius}px`,
              }}
              className="px-8 py-3.5 border-2 font-black text-xs flex items-center gap-2 shadow-lg transition-all hover:scale-105 hover:shadow-xl cursor-pointer"
            >
              <span>🛍</span>
              <span>{btnText}</span>
            </a>
          )}
        </div>
      );
    }

    // FEATURED POSTS / TYPER ARTICLES WIDGET
    if (b.type === 'featured_posts' || b.type === 'typer_articles') {
      return wrapBlock(
        <FeaturedPostsBlock
          settings={b.settings}
          isAr={isAr}
          compact={false}
          storeId={storeId}
        />
      );
    }

    if (b.type === 'columns_container' || b.type === 'w_columns' || b.type.startsWith('cols_') || b.type === 'custom_grid') {
      const cols = b.settings.layoutColumns || '3';
      const colGap = b.settings.columnGap === 'wide' ? 32 : (typeof b.settings.columnGap === 'number' ? b.settings.columnGap : 16);
      const rowGap = b.settings.rowGap ?? 16;
      const autoFlow = b.settings.autoFlow || 'row';
      const justifyItems = b.settings.justifyItems || 'stretch';
      const alignItems = b.settings.alignItems || 'stretch';
      const justifyContent = b.settings.justifyContent || 'start';
      const alignContent = b.settings.alignContent || 'start';
      const gridOutline = b.settings.gridOutline ?? true;

      const colCount =
        cols === '25-25-50' || cols === '50-25-25' || cols === '25-50-25' || cols === '16-66-16' || cols === '3' || cols === '33-33-33' ? 3 :
        cols === '8' ? 8 : cols === '6' ? 6 : cols === '5' ? 5 : cols === '4' ? 4 : cols === '2' || cols === '2-asym-left' || cols === '2-asym-right' || cols === 'bento' ? 2 : 1;
      
      const gridTemplateCols = 
        cols === '1' ? '1fr' :
        cols === '2' ? 'repeat(2, 1fr)' :
        cols === '3' || cols === '33-33-33' ? 'repeat(3, 1fr)' :
        cols === '25-25-50' ? '25% 25% 50%' :
        cols === '50-25-25' ? '50% 25% 25%' :
        cols === '25-50-25' ? '25% 50% 25%' :
        cols === '16-66-16' ? '16.66% 66.66% 16.66%' :
        cols === '4' ? 'repeat(4, 1fr)' :
        cols === '5' ? 'repeat(5, 1fr)' :
        cols === '6' ? 'repeat(6, 1fr)' :
        cols === '8' ? 'repeat(8, 1fr)' :
        cols === '2-asym-left' ? '2fr 1fr' :
        cols === '2-asym-right' ? '1fr 2fr' :
        cols === 'bento' ? '2fr 1fr' : 'repeat(auto-fit, minmax(200px, 1fr))';

      return wrapBlock(
        <div className={`p-6 rounded-2xl transition-all ${b.settings.bgColor ? '' : 'bg-white'} ${gridOutline ? 'outline-2 outline-dashed outline-[color:var(--portal-400)] bg-[color:var(--portal-50)]/10 shadow-xs' : 'border border-slate-200'}`}>
          <div className="w-full space-y-3">
            {gridOutline && (
              <div className="flex items-center justify-between text-[10px] font-mono text-[color:var(--accent)] font-bold bg-[color:var(--portal-50)]/80 px-2.5 py-1 rounded-lg">
                <span>✦ Elementor Container Grid: {cols} Cols</span>
                <span>Gap: {colGap}px (Wide)</span>
              </div>
            )}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: device === 'mobile' ? columnTemplate(String(cols), 390) : gridTemplateCols,
                columnGap: `${colGap}px`,
                rowGap: `${rowGap}px`,
                gridAutoFlow: autoFlow as any,
                justifyItems: justifyItems as any,
                alignItems: alignItems as any,
                justifyContent: justifyContent as any,
                alignContent: alignContent as any,
              }}
            >
              {[...Array(colCount)].map((_, colIdx) => {
                const colWidgets =
                  (Array.isArray(b.settings.columnsData?.[colIdx])
                    ? b.settings.columnsData[colIdx]
                    : null) ??
                  (Array.isArray(b.settings.columnWidgets?.[colIdx])
                    ? b.settings.columnWidgets[colIdx]
                    : []) ??
                  [];
                return (
                  <div
                    key={colIdx}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'copy';
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      try {
                        const raw = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
                        if (raw) {
                          const parsed = JSON.parse(raw);
                          if (parsed.type === 'builder-widget' && parsed.widget) {
                            onDropOnColumnWidget?.(b.id, colIdx, parsed.widget);
                          }
                        }
                      } catch {}
                    }}
                    className={`p-4 rounded-2xl border-2 border-dashed flex flex-col justify-between min-h-[170px] transition-all relative ${
                      gridOutline
                        ? 'border-[color:var(--portal-200)] hover:border-[color:var(--accent)] bg-[color:var(--portal-50)]/20 text-[color:var(--portal-950)] shadow-2xs'
                        : 'border-slate-300 hover:border-[color:var(--accent)] bg-slate-50/40 text-slate-800'
                    }`}
                  >
                    {/* Header badge */}
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-dashed border-slate-200/80">
                      <span className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shadow-2xs ${gridOutline ? 'bg-[color:var(--accent)] text-white' : 'bg-slate-700 text-white'}`}>
                        {colIdx + 1}
                      </span>
                      <span className="text-[11px] font-bold text-slate-700">
                        {isAr ? `العمود ${colIdx + 1}` : `Column ${colIdx + 1}`}
                      </span>
                    </div>

                    {/* Column Content if populated */}
                    <div className="space-y-3 w-full flex-1">
                      {colWidgets.length > 0 ? (
                        colWidgets.map((cw: any, cwIdx: number) => (
                          <div key={cw.id || cwIdx} className="w-full" style={{ position: widgetPosition(cw) }}>
                            {cw.type === 'featured_posts' ? (
                              <FeaturedPostsBlock settings={cw.settings} isAr={isAr} compact={true} storeId={storeId} />
                            ) : cw.type === 'text_editor' ? (
                              <div style={{ fontSize: `${cw.settings.fontSize || 82}px`, fontWeight: cw.settings.fontWeight || 900 }} className="text-slate-900 leading-none font-serif select-none">
                                {cw.settings.text || String(colIdx + 1)}
                              </div>
                            ) : cw.type === 'heading' || cw.type === 'w_heading' ? (
                              <HeadingWidget settings={cw.settings} isAr={isAr} device={device} />
                            ) : (
                              <div className="p-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 shadow-2xs">{cw.title || cw.type}</div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="flex flex-col items-center justify-center py-4 text-center">
                          <span className="text-xs font-bold text-slate-600">
                            {isAr ? 'حاوية العمود (فارغ)' : 'Empty Column Container'}
                          </span>
                          <span className="text-[10px] text-slate-400 mt-0.5">
                            {isAr ? 'اسحب عنصراً أو انقر علامة (+)' : 'Drag widget here or click (+)'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Dashed dropzone with (+) button - exactly matching Image 3! */}
                    <div className="mt-3 w-full pt-2.5 border-t border-dashed border-slate-200 flex flex-col items-center justify-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddColumnWidgetClick?.(b.id, colIdx);
                        }}
                        className="w-8 h-8 rounded-full bg-[color:var(--accent)] hover:bg-[color:var(--portal-800)] text-white flex items-center justify-center shadow-md transition-all hover:scale-115 cursor-pointer"
                        title={isAr ? `إضافة عنصر في العمود ${colIdx + 1}` : `Add widget to Column ${colIdx + 1}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <span className="text-[9px] text-slate-400 mt-1 font-bold">
                        {isAr ? 'إدراج محتوى' : 'Add Widget'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (b.type === 'dynamic_product_row' || b.type === 'shortcode_widget') {
      const parsedConfig = b.settings.shortcode ? parseShortcode(b.settings.shortcode) : null;
      const rowConfig: Partial<ProductRowConfig> = {
        id: b.id,
        titleAr: b.settings.titleAr || b.settings.mainTitleAr || b.titleAr,
        titleEn: b.settings.titleEn || b.settings.mainTitleEn || b.titleEn,
        subtitleAr: b.settings.subtitleAr,
        subtitleEn: b.settings.subtitleEn,
        filterType: (b.settings.filterType || parsedConfig?.filterType || 'category') as any,
        categorySlug: b.settings.categorySlug || parsedConfig?.categorySlug || 'natural-bouquets',
        categoryName: b.settings.categoryName || parsedConfig?.categoryName,
        brandName: b.settings.brandName || parsedConfig?.brandName,
        collectionType: b.settings.collectionType || parsedConfig?.collectionType,
        selectedProductIds: b.settings.selectedProductIds || parsedConfig?.selectedProductIds,
        limit: b.settings.limit || parsedConfig?.limit || 6,
        columns: b.settings.columns || parsedConfig?.columns || 4,
        layout: b.settings.layout || parsedConfig?.layout || 'slider',
        badgeTextAr: b.settings.badgeTextAr,
        badgeTextEn: b.settings.badgeTextEn,
        viewAllLink: b.settings.viewAllLink || '#catalog',
      };

      return wrapBlock(<DynamicProductRow config={rowConfig} isBuilderPreview={true} />);
    }

    // Default Fallback Custom Row
    const cols = b.settings.layoutColumns || '1';
    const colGridClass =
      cols === '2' ? 'grid grid-cols-1 md:grid-cols-2 gap-4' :
      cols === '3' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4' :
      cols === '4' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4' :
      cols === '5' ? 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3' :
      cols === '8' ? 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2' :
      cols === '2-asym-left' ? 'grid grid-cols-1 lg:grid-cols-3 gap-4' :
      cols === '2-asym-right' ? 'grid grid-cols-1 lg:grid-cols-3 gap-4' :
      cols === 'bento' ? 'grid grid-cols-1 md:grid-cols-3 gap-4' :
      'grid grid-cols-1 gap-4';

    const colCount = cols === '8' ? 8 : cols === '5' ? 5 : cols === '4' ? 4 : cols === '3' ? 3 : cols === '2' ? 2 : 1;

    return wrapBlock(
      <div className="p-6 bg-white rounded-2xl border border-slate-200">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                {b.templateStyle} · {cols} Columns
              </span>
              <h3 className="text-base font-black text-slate-900 mt-1" style={{ fontSize: b.settings.titleFontSize ? `${b.settings.titleFontSize}px` : undefined }}>
                {isAr ? b.titleAr : b.titleEn}
              </h3>
            </div>
            <span className="text-[11px] font-bold text-slate-400">
              {isAr ? 'شبكة قابلة للتخصيص' : 'Custom Grid Row'}
            </span>
          </div>

          <div className={colGridClass}>
            {[...Array(colCount)].map((_, colIdx) => (
              <div
                key={colIdx}
                className={`p-4 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/30 flex flex-col items-center justify-center text-center min-h-[100px] ${
                  cols === '2-asym-left' && colIdx === 0 ? 'lg:col-span-2' : ''
                } ${
                  cols === '2-asym-right' && colIdx === 1 ? 'lg:col-span-2' : ''
                } ${
                  cols === 'bento' && colIdx === 0 ? 'md:col-span-2' : ''
                }`}
              >
                <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 text-xs font-black flex items-center justify-center mb-1">
                  {colIdx + 1}
                </span>
                <span className="text-xs font-bold text-indigo-900">
                  {isAr ? `عمود${insertIndex}` : `Column ${insertIndex}`}
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">
                  {isAr ? 'عنصر / محتوى قابل للتحرير' : 'Editable Widget Container'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  },
);

const ELEMENTOR_STRUCTURE_PRESETS = [
  {
    id: '1',
    titleAr: '١ عمود (١٠٠٪)',
    titleEn: '1 Column (100%)',
    preview: <div className="h-5 w-full bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />,
  },
  {
    id: '2',
    titleAr: 'عمودان متساويان (٥٠٪ / ٥٠٪)',
    titleEn: '2 Columns (50% / 50%)',
    preview: (
      <div className="flex gap-1 h-5 w-full">
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
      </div>
    ),
  },
  {
    id: '3',
    titleAr: '٣ أعمدة (٣٣٪ / ٣٣٪ / ٣٣٪)',
    titleEn: '3 Columns (33% each)',
    preview: (
      <div className="flex gap-1 h-5 w-full">
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
      </div>
    ),
  },
  {
    id: '25-25-50',
    titleAr: '٣ أعمدة (٢٥٪ / ٢٥٪ / ٥٠٪)',
    titleEn: '3 columns (25%, 25%, 50%)',
    preview: (
      <div className="flex gap-1 h-5 w-full">
        <div className="w-1/4 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="w-1/4 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="w-1/2 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
      </div>
    ),
  },
  {
    id: '50-25-25',
    titleAr: '٣ أعمدة (٥٠٪ / ٢٥٪ / ٢٥٪)',
    titleEn: '3 Columns (50%, 25%, 25%)',
    preview: (
      <div className="flex gap-1 h-5 w-full">
        <div className="w-1/2 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="w-1/4 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="w-1/4 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
      </div>
    ),
  },
  {
    id: '25-50-25',
    titleAr: '٣ أعمدة (٢٥٪ / ٥٠٪ / ٢٥٪)',
    titleEn: '3 Columns (25%, 50%, 25%)',
    preview: (
      <div className="flex gap-1 h-5 w-full">
        <div className="w-1/4 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="w-1/2 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="w-1/4 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
      </div>
    ),
  },
  {
    id: '16-66-16',
    titleAr: '٣ أعمدة (١٦٪ / ٦٦٪ / ١٦٪)',
    titleEn: '3 Columns (16%, 66%, 16%)',
    preview: (
      <div className="flex gap-1 h-5 w-full">
        <div className="w-[16%] bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="w-[68%] bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="w-[16%] bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
      </div>
    ),
  },
  {
    id: '4',
    titleAr: '٤ أعمدة (٢٥٪)',
    titleEn: '4 Columns (25% each)',
    preview: (
      <div className="flex gap-0.5 h-5 w-full">
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
      </div>
    ),
  },
  {
    id: '2-asym-left',
    titleAr: 'عريض + جانبي (٦٦٪ / ٣٣٪)',
    titleEn: 'Asymmetric Left (66% / 33%)',
    preview: (
      <div className="flex gap-1 h-5 w-full">
        <div className="flex-2 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="flex-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
      </div>
    ),
  },
  {
    id: 'bento',
    titleAr: 'شبكة بينتو العصرية',
    titleEn: 'Modern Bento Grid',
    preview: (
      <div className="grid grid-cols-3 gap-1 h-5 w-full">
        <div className="col-span-2 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
        <div className="col-span-1 bg-slate-300 rounded-xs group-hover:bg-[color:var(--accent)] transition-colors" />
      </div>
    ),
  },
];

const CanvasSectionInserter: React.FC<{
  isAr: boolean;
  insertIndex: number;
  activeOpenIndex: number | null;
  setActiveOpenIndex: (idx: number | null) => void;
  onSelectStructure: (cols: string, targetIndex: number) => void;
  onOpenSectionModal: (targetIndex: number) => void;
  onDropItem: (targetIndex: number, e: React.DragEvent) => void;
  isDragging: boolean;
}> = ({
  isAr,
  insertIndex,
  activeOpenIndex,
  setActiveOpenIndex,
  onSelectStructure,
  onOpenSectionModal,
  onDropItem,
  isDragging,
}) => {
  const [isOver, setIsOver] = useState(false);
  const isOpen = activeOpenIndex === insertIndex;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(e) => {
        setIsOver(false);
        onDropItem(insertIndex, e);
      }}
      className={`relative transition-all py-1.5 px-4 my-1 z-30 ${
        isOver
          ? 'py-8 border-2 border-dashed border-[color:var(--accent)] bg-[color:var(--portal-50)]/60 rounded-2xl shadow-lg ring-4 ring-[color:var(--portal-200)]/30'
          : isDragging
            ? 'py-4 border-2 border-dashed border-indigo-300 bg-indigo-50/40 rounded-xl'
            : ''
      }`}
    >
      {isOver ? (
        <div className="flex items-center justify-center gap-2 text-[color:var(--accent)] font-extrabold text-xs animate-bounce">
          <Plus className="w-4 h-4" />
          <span>{isAr ? `أفلت القسم أو العنصر هنا` : `Drop section / widget here (Position #${insertIndex})`}</span>
        </div>
      ) : isOpen ? (
        <div className="p-6 border-2 border-dashed border-[color:var(--accent)] rounded-3xl bg-white shadow-xl animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[color:var(--accent)] text-white flex items-center justify-center text-xs font-black shadow-xs">
                +
              </span>
              <div>
                <span className="text-xs font-black text-slate-900 uppercase tracking-wider block">
                  {isAr ? 'اختر بنية وتقسيم الأعمدة' : 'SELECT YOUR STRUCTURE / CONTAINER'}
                </span>
                <span className="text-[10px] text-slate-500 font-medium block">
                  {isAr ? `إدراج حاوية أو قسم جديد في الموضع #${insertIndex}` : `Insert new container or section at position #${insertIndex}`}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveOpenIndex(null)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 md:grid-cols-10 gap-2">
            {ELEMENTOR_STRUCTURE_PRESETS.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  onSelectStructure(st.id, insertIndex);
                }}
                className={`group p-2.5 rounded-xl border bg-white hover:border-[color:var(--accent)] hover:shadow-md transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                  st.id === '25-25-50' ? 'border-[color:var(--accent)] ring-2 ring-[color:var(--portal-200)]/40 bg-[color:var(--portal-50)]/20' : 'border-slate-200'
                }`}
                title={isAr ? st.titleAr : st.titleEn}
              >
                {st.preview}
                <span className="text-[9px] font-bold text-slate-600 group-hover:text-[color:var(--accent)] truncate max-w-full">
                  {st.id}
                </span>
              </button>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectStructure('25-25-50', insertIndex)}
              className="px-3 py-1.5 rounded-xl bg-[color:var(--portal-50)] hover:bg-[color:var(--portal-50)] text-[color:var(--accent)] font-bold text-xs flex items-center gap-1.5 cursor-pointer border border-[color:var(--portal-200)] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isAr ? 'إدراج قسم المقالات المميزة' : 'Insert Featured Posts (25, 25, 50)'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenSectionModal(insertIndex)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isAr ? 'تصفح مكتبة القوالب الكاملة...' : 'Browse Full Template Library...'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="group/inserter flex items-center justify-center relative py-1">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-dashed border-slate-200 group-hover/inserter:border-[color:var(--portal-400)] transition-colors" />
          </div>
          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveOpenIndex(insertIndex)}
              className="w-7 h-7 rounded-full bg-[color:var(--accent)] hover:bg-[color:var(--portal-800)] text-white flex items-center justify-center shadow-md transition-all hover:scale-125 cursor-pointer"
              title={isAr ? `إضافة قسم هنا (#${insertIndex})` : `Add section here (#${insertIndex})`}
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenSectionModal(insertIndex)}
              className="opacity-0 group-hover/inserter:opacity-100 transition-opacity w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-900 text-white flex items-center justify-center shadow-md hover:scale-110 cursor-pointer"
              title={isAr ? 'إدراج من القوالب' : 'Add from Templates'}
            >
              <FolderHeart className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const CanvasStructurePicker: React.FC<{
  isAr: boolean;
  onSelectStructure: (cols: string) => void;
}> = ({ isAr, onSelectStructure }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="p-6 my-6 mx-4 border-2 border-dashed border-slate-300 hover:border-[color:var(--accent)] rounded-3xl bg-slate-50/70 transition-all text-center">
      {!isOpen ? (
        <div className="flex flex-col items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="w-12 h-12 rounded-2xl bg-[color:var(--accent)] hover:bg-[color:var(--portal-800)] text-white flex items-center justify-center shadow-lg transition-transform hover:scale-110 cursor-pointer"
            title={isAr ? 'إدراج بنية تقسيم جديدة' : 'Select Structure'}
          >
            <Plus className="w-6 h-6" />
          </button>
          <span className="text-xs font-black text-slate-800">
            {isAr ? 'اختر تقسيم الأعمدة' : 'Select a column layout'}
          </span>
          <span className="text-[10px] text-slate-500 font-medium">
            {isAr ? 'انقر على علامة (+) لاختيار تقسيم الأعمدة المناسب فوراً مثل' : 'Click (+) to pick a column layout structure like Elementor Pro'}
          </span>
        </div>
      ) : (
        <div className="space-y-4 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
              {isAr ? 'حدد تقسيم الأعمدة' : 'Select a column layout'}
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 md:grid-cols-10 gap-2">
            {ELEMENTOR_STRUCTURE_PRESETS.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  onSelectStructure(st.id);
                  setIsOpen(false);
                }}
                className={`group p-2.5 rounded-xl border bg-white hover:border-[color:var(--accent)] hover:shadow-md transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                  st.id === '25-25-50' ? 'border-[color:var(--accent)] ring-2 ring-[color:var(--portal-200)]/40 bg-[color:var(--portal-50)]/20' : 'border-slate-200'
                }`}
                title={isAr ? st.titleAr : st.titleEn}
              >
                {st.preview}
                <span className="text-[9px] font-bold text-slate-600 group-hover:text-[color:var(--accent)] truncate max-w-full">
                  {st.id}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

function createInitialBlocksForTheme(themeId: string, store?: any): BlockElement[] {
  return createCanonicalBlocks(themeId, store) as BlockElement[];
}

const LazyCoffeeBuilderProductPreview = React.lazy(() =>
  import('./CoffeeBuilderProductPreview').then((m) => ({ default: m.CoffeeBuilderProductPreview })),
);

const VisualThemeBuilderInner: React.FC<VisualThemeBuilderProps> = ({
  isOpen,
  onClose,
  onPublishSuccess,
  themeId,
  initialPage,
}) => {
  const {
    activeStore,
    currentProducts,
    setStoreTheme,
    setStoreHomepageStyle,
    storeActiveTheme,
    storeActiveHomepage,
    themes,
  } = useTenant();
  const { locale, setLocale, money } = usePrefs();
  const { language, setLanguage } = useBuilderApp();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const handleToggleLanguage = (newLang: 'ar' | 'en') => {
    // Admin chrome is source of truth — preview context follows one-way.
    setLocale(newLang);
    setLanguage(newLang);
  };

  // Keep preview context synced with active locale (never write prefs from preview)
  useEffect(() => {
    if (language !== locale) {
      setLanguage(locale as 'ar' | 'en');
    }
  }, [locale, language, setLanguage]);

  const cleanPropThemeId = useMemo(() => {
    if (
      typeof themeId === 'string' &&
      themeId.trim() &&
      !themeId.includes('[object') &&
      themeId !== 'undefined' &&
      themeId !== 'null'
    ) {
      return themeId.trim();
    }
    return undefined;
  }, [themeId]);

  const liveStoreThemeId =
    storeActiveTheme[activeStore.id] ||
    themes.find((t) => t.id === getDefaultStoreTheme(activeStore.id))?.id ||
    getDefaultStoreTheme(activeStore.id) ||
    themes[0]?.id;

  const [currentThemeId, setCurrentThemeId] = useState<string>(
    () => cleanPropThemeId || liveStoreThemeId
  );
  const currentThemeObj = useMemo(
    () => themes.find((t) => t.id === currentThemeId) || themes[0],
    [themes, currentThemeId],
  );
  const isEditingActiveTheme = currentThemeId === liveStoreThemeId;
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const isCoffeeStore =
    activeStore.id === 'store-coffee' ||
    activeStore.domain?.includes('coffee') ||
    currentThemeId.includes('coffee');

  const isCarStore =
    currentThemeId.includes('saudia') ||
    currentThemeId.includes('transport');

  const isSouqBuilder = isSouqCommonTenant(activeStore, currentThemeId);
  const [coffeeBlocksReady, setCoffeeBlocksReady] = useState(0);
  void coffeeBlocksReady;
  const isSouqFoundationStore =
    activeStore?.id === 'store-souq-default' ||
    activeStore?.slug === 'souq-default' ||
    String(currentThemeId || '').includes('global-foundation');
  const sectionTplMode = isSouqBuilder && !isCoffeeStore && !isCarStore ? 'souq' : 'default';

  const activeThemeManifest = useMemo(() => {
    return resolveStoreTheme(activeStore.id, currentThemeId, activeStore.category);
  }, [activeStore.id, currentThemeId, activeStore.category]);

  const themeDisplayLabel = useMemo(() => {
    if (activeThemeManifest) {
      return isAr ? activeThemeManifest.nameAr : activeThemeManifest.name;
    }
    if (isCarStore) {
      return isAr ? 'ثيم بلاكو للنقل والسيارات' : 'Blacko Saudi Transport';
    }
    if (isCoffeeStore) {
      return isAr ? 'ثيم الباريستا' : 'Artisan Roastery';
    }
    if (currentThemeObj?.name?.includes('—')) {
      return currentThemeObj.name.split('—')[1]?.trim() || currentThemeObj.name;
    }
    return currentThemeObj?.name || 'Theme';
  }, [activeThemeManifest, isCarStore, isCoffeeStore, isAr, currentThemeObj]);

  // Sync if themeId prop changes or activeStore changes
  useEffect(() => {
    const nextThemeId =
      cleanPropThemeId ||
      storeActiveTheme[activeStore.id] ||
      themes[0]?.id ||
      'theme-flora-luxe';
    if (nextThemeId && nextThemeId !== currentThemeId) {
      setCurrentThemeId(nextThemeId);
    }
  }, [cleanPropThemeId, activeStore.id, storeActiveTheme, themes]);

  // Keep themeId synced to sessionStorage; URL stays short (omit default coffee themeId)
  useEffect(() => {
    if (currentThemeId && !currentThemeId.includes('[object')) {
      try {
        sessionStorage.setItem(`unityteck_visual_builder_theme_${activeStore.id}`, currentThemeId);
        sessionStorage.setItem('unityteck_visual_builder_theme', currentThemeId);
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('page');
          url.searchParams.delete('product');
          url.searchParams.delete('productId');
          url.searchParams.delete('tab');
          url.searchParams.set('builder', '1');
          if (currentThemeId === 'theme-coffee-artisan' && isCoffeeStore) {
            url.searchParams.delete('themeId');
          } else {
            url.searchParams.set('themeId', currentThemeId);
          }
          window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
        }
      } catch {}
    }
  }, [currentThemeId, activeStore.id, isCoffeeStore]);

  // Real-world screen size detection for responsive Page Builder UI
  const [screenSize, setScreenSize] = useState<{ isMobile: boolean; isTablet: boolean }>(() => {
    if (typeof window !== 'undefined') {
      const w = window.innerWidth;
      return { isMobile: w < 768, isTablet: w >= 768 && w < 1024 };
    }
    return { isMobile: false, isTablet: false };
  });

  useEffect(() => {
    const handleResize = () => {
      if (typeof window === 'undefined') return;
      const w = window.innerWidth;
      setScreenSize({ isMobile: w < 768, isTablet: w >= 768 && w < 1024 });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Builder Viewport & Page Navigation
  const [device, setDevice] = useState<DeviceMode>(() => {
    if (typeof window !== 'undefined') {
      if (window.innerWidth < 768) return 'mobile';
      if (window.innerWidth < 1024) return 'tablet';
    }
    return 'desktop';
  });

  // Sync active viewport device with AppContext so all theme components adapt immediately
  const { setBuilderDevice } = useBuilderApp();
  useEffect(() => {
    setBuilderDevice?.(device);
  }, [device, setBuilderDevice]);

  const [previewPage, setPreviewPage] = useState<PreviewPage>(() => {
    try {
      if (typeof window !== 'undefined') {
        return resolveBuilderPreviewPage({
          initialPage,
          sessionPage: sessionStorage.getItem('unityteck_visual_builder_page'),
          builderOpen: true,
        }) as PreviewPage;
      }
    } catch {}
    return initialPage || 'home';
  });

  // Apply page switch from sidebar / parent when builder opens on a target page
  useEffect(() => {
    if (!initialPage) return;
    const allowed = ['home', 'catalog', 'product', 'cart', 'checkout', 'thankyou', 'faq', 'reviews', '404', 'about', 'contact', 'location', 'track-order', 'privacy', 'return'];
    const next = initialPage === 'custom' ? 'catalog' : initialPage;
    if (allowed.includes(next) && next !== previewPage) {
      setPreviewPage(next as PreviewPage);
    }
  }, [initialPage, isOpen]);

  // Keep previewPage synced to URL & sessionStorage so reloads stay on active subpage
  useEffect(() => {
    try {
      sessionStorage.setItem('unityteck_visual_builder_page', previewPage);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('page');
        url.searchParams.delete('product');
        url.searchParams.delete('productId');
        url.searchParams.set('builder', '1');
        url.searchParams.set('builderPage', previewPage);
        window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
      }
    } catch {}
  }, [previewPage]);
  const [selectedBlockId, setSelectedBlockId] = useState<string>(() => {
    if (activeStore?.id === 'store-coffee' || currentThemeId?.includes?.('coffee')) {
      return 'announcement_bar';
    }
    if (
      activeStore?.id === 'store-souq-default' ||
      activeStore?.slug === 'souq-default' ||
      String(currentThemeId || '').includes('global-foundation')
    ) {
      return 'top_bar';
    }
    return 'sec_natural_flowers';
  });
  const [activeTab, setActiveTab] = useState<'content' | 'templates' | 'styling' | 'layout' | 'code' | 'ai'>('content');

  useEffect(() => {
    if (activeTab === 'ai') setActiveTab('content');
    if (isCoffeeStore && (activeTab === 'templates' || activeTab === 'code')) setActiveTab('content');
  }, [isCoffeeStore, activeTab]);

  useEffect(() => {
    if (!isOpen || !isSouqFoundationStore) return;
    // Phase 6: chrome + cats + Top / Upcoming / Advanced products
    setSelectedBlockId((prev) => {
      if (
        prev === 'header' ||
        prev === 'top_bar' ||
        prev === 'hero_slider' ||
        prev === 'featured_categories' ||
        prev === 'top_products' ||
        prev === 'upcoming_products' ||
        prev === 'advanced_products'
      )
        return prev;
      return 'top_products';
    });
    setBlocks((prev) => {
      const hasTop = prev.some((b) => b.type === 'top_bar' || b.id === 'top_bar');
      const hasHeader = prev.some(
        (b) => b.id === 'header' || b.type === 'header' || b.type === 'navbar',
      );
      const hasSlider = prev.some((b) => b.type === 'hero_slider' || b.id === 'hero_slider');
      const hasCats = prev.some(
        (b) => b.type === 'featured_categories' || b.id === 'featured_categories',
      );
      const hasTopProducts = prev.some((b) => b.type === 'top_products' || b.id === 'top_products');
      const hasUpcoming = prev.some(
        (b) => b.type === 'upcoming_products' || b.id === 'upcoming_products',
      );
      const hasAdvanced = prev.some(
        (b) => b.type === 'advanced_products' || b.id === 'advanced_products',
      );
      if (hasTop && hasHeader && hasSlider && hasCats && hasTopProducts && hasUpcoming && hasAdvanced)
        return prev;
      const seeded = createInitialBlocksForTheme(
        currentThemeId || 'theme-souq-global-foundation',
        activeStore,
      );
      return seeded.map((db: any) => ({
        ...db,
        settings: {
          ...(db.settings || {}),
          ...(db.type === 'top_bar' || db.id === 'top_bar'
            ? { topBar: ensureSouqTopBarTemplateFilled(db.settings?.topBar || null) }
            : {}),
          ...(db.type === 'header' || db.id === 'header' || db.type === 'navbar'
            ? { navbar: ensureSouqNavbarTemplateFilled(db.settings?.navbar || null) }
            : {}),
          ...(db.type === 'hero_slider' || db.id === 'hero_slider'
            ? { heroSlider: ensureSouqHeroSliderTemplateFilled(db.settings?.heroSlider || null) }
            : {}),
          ...(db.type === 'featured_categories' || db.id === 'featured_categories'
            ? {
                featuredCategories: ensureSouqFeaturedCategoriesTemplateFilled(
                  db.settings?.featuredCategories || null,
                ),
              }
            : {}),
          ...(db.type === 'top_products' || db.id === 'top_products'
            ? { topProducts: ensureSouqTopProductsTemplateFilled(db.settings?.topProducts || null) }
            : {}),
          ...(db.type === 'upcoming_products' || db.id === 'upcoming_products'
            ? {
                upcomingProducts: ensureSouqUpcomingProductsTemplateFilled(
                  db.settings?.upcomingProducts || null,
                ),
              }
            : {}),
          ...(db.type === 'advanced_products' || db.id === 'advanced_products'
            ? {
                advancedProducts: ensureSouqAdvancedProductsTemplateFilled(
                  db.settings?.advancedProducts || null,
                ),
              }
            : {}),
        },
      }));
    });
  }, [isOpen, isSouqFoundationStore, currentThemeId, activeStore]);

  useEffect(() => {
    if (!isOpen || !isSouqFoundationStore || !activeStore?.id) return;
    let cancelled = false;
    void fetchWidgetCategories(activeStore.id)
      .then((rows) => {
        if (cancelled) return;
        setSouqNavCategories(
          (rows || []).map((c) => ({
            id: String(c.id),
            nameEn: String(c.name || ''),
            nameAr: String(c.name_ar || c.name || ''),
            url: c.slug
              ? `/category/${encodeURIComponent(c.slug)}`
              : `/category/${encodeURIComponent(c.id)}`,
            imageUrl: c.image_url || undefined,
          })),
        );
      })
      .catch(() => {
        if (!cancelled) setSouqNavCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isSouqFoundationStore, activeStore?.id]);

  useEffect(() => {
    if (!isCoffeeStore) return;
    let cancelled = false;
    loadCoffeeBlocksApi().then(() => {
      if (cancelled) return;
      setCoffeeBlocksReady((v) => v + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [isCoffeeStore]);

  const [canvasDarkMode, setCanvasDarkMode] = useState(false);
  const [previewModeOnly, setPreviewModeOnly] = useState(false);
  const [leftTab, setLeftTab] = useState<'widgets' | 'layers'>(() =>
    isCoffeeStore || isSouqFoundationStore ? 'layers' : 'widgets',
  );
  const [headerSubElement, setHeaderSubElement] = useState<HeaderSubElementKey>('general');
  const [headerLayerExpanded, setHeaderLayerExpanded] = useState<boolean>(true);
  const [topBarLayerExpanded, setTopBarLayerExpanded] = useState(true);
  const [topBarFocusSection, setTopBarFocusSection] = useState<
    'design' | 'messages' | 'utility' | 'style' | 'motion' | 'more'
  >('utility');
  /** Builder-only: dim non-selected Top Bar regions (storefront publish unchanged). */
  const [topBarFocusMode, setTopBarFocusMode] = useState(true);
  const [navbarFocusRegion, setNavbarFocusRegion] = useState<SouqNavbarBuilderRegion | null>(null);
  const [souqNavCategories, setSouqNavCategories] = useState<
    Array<{ id: string; nameEn: string; nameAr: string; url: string; imageUrl?: string }>
  >([]);
  /** PowerPoint ribbon: Top Bar–only vs whole-store Global colors/fonts. */
  const [ribbonStyleScope, setRibbonStyleScope] = useState<'topbar' | 'global'>('topbar');
  const [globalRibbonTick, setGlobalRibbonTick] = useState(0);
  const [selectedCategoryIndex, setSelectedCategoryIndex] = useState<number | null>(null);
  const [footerSubElement, setFooterSubElement] = useState<string | null>('brand');
  const [heroSlideIndex, setHeroSlideIndex] = useState<number>(0);
  const [heroSubElement, setHeroSubElement] = useState<'slide' | 'title' | 'subtitle' | 'btn1' | 'btn2' | 'image' | null>('image');

  // Topbar Dropdown Menus State & Refs
  const [pageDropdownOpen, setPageDropdownOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [seasonDropdownOpen, setSeasonDropdownOpen] = useState(false);
  const [toolsDropdownOpen, setToolsDropdownOpen] = useState(false);
  const pageDropdownRef = useRef<HTMLDivElement>(null);
  const themeDropdownRef = useRef<HTMLDivElement>(null);
  const seasonDropdownRef = useRef<HTMLDivElement>(null);
  /** Anchor only — Tools menu portals via FloatingPopover (escapes topbar overlap). */
  const toolsButtonRef = useRef<HTMLButtonElement>(null);
  /** Legacy alias — keeps Fast Refresh / older HMR closures from throwing ReferenceError. */
  const toolsDropdownRef = toolsButtonRef;
  void toolsDropdownRef;

  // Close topbar dropdowns on outside click or Escape key
  // Tools menu: FloatingPopover owns outside-click + Escape (body portal).
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (pageDropdownOpen && pageDropdownRef.current && !pageDropdownRef.current.contains(target)) {
        setPageDropdownOpen(false);
      }
      if (themeDropdownOpen && themeDropdownRef.current && !themeDropdownRef.current.contains(target)) {
        setThemeDropdownOpen(false);
      }
      if (seasonDropdownOpen && seasonDropdownRef.current && !seasonDropdownRef.current.contains(target)) {
        setSeasonDropdownOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setPageDropdownOpen(false);
      setThemeDropdownOpen(false);
      setSeasonDropdownOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [pageDropdownOpen, themeDropdownOpen, seasonDropdownOpen]);

  const [showAddSectionModal, setShowAddSectionModal] = useState(false);
  const [showIconLibrary, setShowIconLibrary] = useState(false);
  const [showShortcodeModal, setShowShortcodeModal] = useState(false);

  // Canvas Inserter & Column Picker States (Elementor Section & Column (+) Buttons)
  const [activeOpenInserterIndex, setActiveOpenInserterIndex] = useState<number | null>(null);
  const [insertTargetIndex, setInsertTargetIndex] = useState<number | null>(null);
  const [columnPickerTarget, setColumnPickerTarget] = useState<{ blockId: string; colIdx: number } | null>(null);

  // Custom Templates Modal State
  const [showSaveCustomTplModal, setShowSaveCustomTplModal] = useState(false);
  const [customTplNameEn, setCustomTplNameEn] = useState('');
  const [customTplNameAr, setCustomTplNameAr] = useState('');
  const [customTplDescEn, setCustomTplDescEn] = useState('');
  const [customTplDescAr, setCustomTplDescAr] = useState('');
  const [tplTab, setTplTab] = useState<'builtin' | 'custom'>('builtin');
  const [customTemplatesList, setCustomTemplatesList] = useState<CustomSectionTemplate[]>([]);

  // Sidebars Width & Mouse Resizing State
  const [leftSidebarWidth, setLeftSidebarWidth] = useState<number>(280);
  const [leftSidebarVisible, setLeftSidebarVisible] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) return false;
    return true;
  });
  const [rightSidebarWidth, setRightSidebarWidth] = useState<number>(370);
  const [rightSidebarVisible, setRightSidebarVisible] = useState<boolean>(false);
  /** Elementor / Shopify rail: settings left OR widgets — never both + squeezed canvas */
  const elementorSingleRail = true;
  const leftRailOpen =
    leftSidebarVisible && !previewModeOnly && !(elementorSingleRail && rightSidebarVisible);
  const rightRailOpen = rightSidebarVisible && !previewModeOnly;
  const canvasRailInset = builderCanvasRailInset({
    leftOpen: leftRailOpen,
    rightOpen: rightRailOpen,
    leftWidth: leftSidebarWidth,
    rightWidth: rightSidebarWidth,
    singleRail: elementorSingleRail,
    desktop: !screenSize.isMobile && !screenSize.isTablet,
  });
  const [isDraggingLeft, setIsDraggingLeft] = useState<boolean>(false);
  const [isDraggingRight, setIsDraggingRight] = useState<boolean>(false);
  const [draggedBlockIdx, setDraggedBlockIdx] = useState<number | null>(null);
  const [dragOverBlockIdx, setDragOverBlockIdx] = useState<number | null>(null);

  // Mobile Menu Icon & Typography Settings
  const [mobileMenuIcon, setMobileMenuIcon] = useState<string>('menu');
  const [typographySettings, setTypographySettings] = useState<TypographySettings>({
    fontFamily: 'Cairo',
    sizeDesktop: 16,
    sizeTablet: 15,
    sizeMobile: 14,
    weight: '600',
    transform: 'none',
    lineHeight: 1.6,
    letterSpacing: 0,
  });
  const [siteCustomCode, setSiteCustomCode] = useState<StoreCustomCodeSettings>(() => {
    try {
      const full = readAllThemeSettings(activeStore.id, activeStore);
      const fromCode = normalizeStoreCustomCode(full.customCode);
      if (!fromCode.customFontFamily && full.general?.fontFamily) {
        fromCode.customFontFamily = full.general.fontFamily;
      }
      if (!fromCode.customFontUrl && full.general?.customFontUrl) {
        fromCode.customFontUrl = full.general.customFontUrl;
      }
      return fromCode;
    } catch {
      return { ...EMPTY_STORE_CUSTOM_CODE };
    }
  });
  const [siteCodePanelOpen, setSiteCodePanelOpen] = useState(false);
  const [siteCodeSaving, setSiteCodeSaving] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');

  // Reload store-scoped font/CSS when active store changes (no cross-tenant leak)
  useEffect(() => {
    try {
      const full = readAllThemeSettings(activeStore.id, activeStore);
      const fromCode = normalizeStoreCustomCode(full.customCode);
      if (!fromCode.customFontFamily && full.general?.fontFamily) {
        fromCode.customFontFamily = full.general.fontFamily;
      }
      if (!fromCode.customFontUrl && full.general?.customFontUrl) {
        fromCode.customFontUrl = full.general.customFontUrl;
      }
      setSiteCustomCode(fromCode);
      if (fromCode.customFontFamily) {
        setTypographySettings((prev) => ({
          ...prev,
          fontFamily: fromCode.customFontFamily || prev.fontFamily,
          customFontUrl: fromCode.customFontUrl || prev.customFontUrl,
        }));
      }
      applyStoreCustomCodeLive(activeStore.id, fromCode);
    } catch {
      setSiteCustomCode({ ...EMPTY_STORE_CUSTOM_CODE });
    }
  }, [activeStore.id]);

  // Seasonal Theme Preset Selection
  const [seasonalTheme, setSeasonalTheme] = useState<SeasonalPreset>(() => {
    // Souq Phase 1: Default page only
    if (
      activeStore?.id === 'store-souq-default' ||
      activeStore?.slug === 'souq-default'
    ) {
      return 'Default';
    }
    const cur = storeActiveHomepage[activeStore.id] || '';
    if (cur.includes('Ramadan')) return 'Ramadan';
    if (cur.includes('Eid')) return 'Eid';
    if (cur.includes('Valentine')) return 'Valentine';
    return 'Default';
  });

  useEffect(() => {
    if (!isSouqFoundationStore) return;
    if (seasonalTheme !== 'Default') setSeasonalTheme('Default');
    setSeasonDropdownOpen(false);
  }, [isSouqFoundationStore, seasonalTheme]);

  // Dynamic products per section derived from store catalog
  const sectionProducts = useMemo(() => {
    const isCoffeeStore =
      activeStore.id === 'store-coffee' ||
      activeStore.domain?.includes('coffee') ||
      currentThemeId.includes('coffee');
    const isFlowerStore =
      activeStore.id === 'store-mecca' ||
      activeStore.domain?.includes('gift') ||
      activeStore.slug?.includes('flower') ||
      currentThemeId.includes('flower') ||
      currentThemeId.includes('luxury_gifts');

    const list = currentProducts && currentProducts.length > 0 ? currentProducts.map((p) => {
      const isArName = /[\u0600-\u06FF]/.test(p.nameAr || p.name || '');
      const nameAr = p.nameAr || (isArName ? p.name : p.subtitleAr || p.name);
      const nameEn = (!isArName ? p.name : (p.subtitle || p.sku || p.name));
      const pAny = p as any;

      const defaultNameAr = isCoffeeStore ? '' : isFlowerStore ? 'باقة ورد طبيعي' : 'منتج مميز';
      const defaultNameEn = isCoffeeStore ? '' : isFlowerStore ? 'Fresh Flower Bouquet' : 'Featured Product';
      // Zero-mock: never invent Unsplash / fake ratings — empty image stays empty or host placeholder only for canvas shell.
      const defaultImg = isCoffeeStore
        ? ''
        : isFlowerStore
        ? '/images/souq-placeholder-media.svg'
        : '/images/souq-placeholder-media.svg';
      const defaultCatAr = isCoffeeStore ? '' : isFlowerStore ? 'باقات الورود الطبيعية' : 'منتجات المتجر';
      const defaultCatEn = isCoffeeStore ? '' : isFlowerStore ? 'Natural Flower Bouquets' : 'Store Products';
      const defaultCatSlug = isCoffeeStore ? '' : isFlowerStore ? 'bouquets' : 'products';
      const defaultOccasions = isCoffeeStore ? [] : isFlowerStore ? ['هدايا الحرم', 'مناسبات خاصة'] : ['عروض حصرية', 'منتجات مميزة'];
      const defaultTags = isCoffeeStore ? [] : isFlowerStore ? ['طبيعي', 'هولندي', 'فاخر'] : ['أصلي', 'جودة عالية', 'توصيل سريع'];
      const defaultDescAr = isCoffeeStore ? '' : isFlowerStore ? 'تنسيق فاخر من أجود أنواع الزهور والورود الطبيعية.' : 'منتج عالي الجودة بأفضل المواصفات وضمان الجودة.';
      const defaultDescEn = isCoffeeStore ? '' : isFlowerStore ? 'Luxury fresh floral arrangement crafted with premium blooms.' : 'Premium quality product with authentic craftsmanship.';

      return {
        id: String(p.id),
        name: nameAr || defaultNameAr,
        nameEn: nameEn || defaultNameEn,
        price: Number(p.discountedPrice || p.price || 0),
        originalPrice: p.originalPrice ? Number(p.originalPrice) : (p.discountedPrice && p.discountedPrice < p.price ? Number(p.price) : undefined),
        rating: typeof pAny.rating === 'number' ? pAny.rating : undefined,
        reviewsCount: isCoffeeStore ? (p.salesCount || 0) : (p.salesCount || 135),
        image: p.image || defaultImg,
        additionalImages: p.galleryUrls && p.galleryUrls.length > 0 ? p.galleryUrls : [p.image || defaultImg],
        category: p.category || defaultCatAr,
        categoryEn: pAny.categoryEn || p.category || defaultCatEn,
        categorySlug: pAny.categorySlug || (p.category ? p.category.toLowerCase().replace(/\s+/g, '-') : defaultCatSlug),
        occasions: p.tags || defaultOccasions,
        tags: p.tags || defaultTags,
        badge: p.originalPrice ? 'عرض خاص' : undefined,
        badgeEn: p.originalPrice ? 'Special Offer' : undefined,
        description: p.descriptionAr || p.description || defaultDescAr,
        descriptionEn: p.description || p.descriptionAr || defaultDescEn,
        flowerTypes: isCoffeeStore ? undefined : (pAny.flowerTypes || (isFlowerStore ? ['جوري هولندي فاخر', 'بيبي روز', 'يوكاليبتوس'] : undefined)),
        dimensions: isCoffeeStore ? undefined : (pAny.dimensions || (isFlowerStore ? 'ارتفاع 50 سم × عرض 35 سم' : undefined)),
        inStock: p.stock !== undefined ? p.stock > 0 : true,
        featured: true,
      };
    }) : [];

    const filterByKeywords = (keywords: string[], fallback: Product[], maxLimit: number = 6) => {
      const matched = list.filter((p) => {
        const text = `${p.name} ${p.nameEn} ${p.category} ${p.categoryEn || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        return keywords.some((k) => text.includes(k.toLowerCase()));
      });
      if (matched.length >= maxLimit) return matched.slice(0, maxLimit);
      const existingIds = new Set(matched.map((m) => m.id));
      // Fallback strictly to store's own items unless explicitly a flower store
      const safeFallback = isFlowerStore ? fallback : list;
      const rest = safeFallback.filter((f) => !existingIds.has(f.id));
      return [...matched, ...rest].slice(0, maxLimit);
    };

    if (isCoffeeStore) {
      return {
        natural: filterByKeywords(['إثيوبيا', 'غيشا', 'مختص', 'beans', 'حبوب', 'filter'], list, 6),
        luxury: filterByKeywords(['طقم', 'v60', 'kit', 'إسبريسو', 'ماكينة', 'gear'], list, 6),
        chocolate: filterByKeywords(['كولومبيا', 'reserve', 'محصول', 'roast', 'blend'], list, 6),
        cake: filterByKeywords(['ميزان', 'طاحونة', 'grinder', 'scale', 'kettle', 'إبريق'], list, 6),
        coffee: filterByKeywords(['قهوة', 'إسبريسو', 'coffee', 'espresso', 'باريستا'], list, 6),
        vases: filterByKeywords(['سيرفر', 'أكواب', 'server', 'cup', 'glass'], list, 6),
        mawajeeb: filterByKeywords(['حصري', 'مايكرولوت', 'micro-lot'], list, 4),
      };
    }

    if (!isFlowerStore) {
      return {
        natural: filterByKeywords(['جديد', 'new', 'مميز', 'featured'], list, 6),
        luxury: filterByKeywords(['فاخر', 'vip', 'luxury', 'طقم', 'pro'], list, 6),
        chocolate: filterByKeywords(['عرض', 'sale', 'offer', 'خصم'], list, 6),
        cake: filterByKeywords(['أفضل', 'best', 'top', 'شائع'], list, 6),
        coffee: filterByKeywords(['إكسسوار', 'ملحق', 'accessory'], list, 6),
        vases: filterByKeywords(['منتج', 'أصلي', 'standard'], list, 6),
        mawajeeb: filterByKeywords(['حصري', 'خاص', 'exclusive'], list, 4),
      };
    }

    // Zero-mock: fill shelves from this store's live catalog only (never meccaGifts mockData).
    return {
      natural: filterByKeywords(['طبيعي', 'باقة', 'rose', 'bouquet', 'peony', 'valent'], list, 6),
      luxury: filterByKeywords(['ملكي', 'سلة', 'طقم', 'vip', 'hamper', 'luxury', 'men', 'نساء'], list, 6),
      chocolate: filterByKeywords(['شوكول', 'باتشي', 'بستاني', 'choc'], list, 6),
      cake: filterByKeywords(['كيك', 'حلا', 'cake', 'ريد فيلفت', 'ميلاد'], list, 6),
      coffee: filterByKeywords(['قهوة', 'ضيافة', 'coffee'], list, 6),
      vases: filterByKeywords(['فاز', 'كريستال', 'lily', 'orchid', 'vase'], list, 6),
      mawajeeb: filterByKeywords(['مواجيب', 'تراث', 'خشب', 'بخور'], list, 4),
    };
  }, [currentProducts, activeStore.id, activeStore.domain, currentThemeId]);

  // Master Initial Blocks per store & theme
  const [blocks, setBlocks] = useState<BlockElement[]>(() =>
    (getLiveOrStoredBlocks(activeStore.id, currentThemeId, activeStore, { forBuilderDraft: true }) as BlockElement[]) ||
    createInitialBlocksForTheme(currentThemeId, activeStore),
  );

  const selectedBlock = useMemo(() => {
    const raw = blocks.find((b) => b.id === selectedBlockId) || blocks[0];
    if (!raw) {
      return {
        id: '_empty',
        type: 'section',
        titleEn: 'No section',
        titleAr: 'لا يوجد قسم',
        templateStyle: '',
        settings: {},
      } as BlockElement;
    }
    return {
      ...raw,
      settings: raw.settings && typeof raw.settings === 'object' ? raw.settings : {},
    };
  }, [blocks, selectedBlockId]);

  // Load Store Isolated Custom Templates on mount & block change
  useEffect(() => {
    if (isSouqFoundationStore) {
      setCustomTemplatesList([]);
      return;
    }
    const list = getCustomTemplatesForStore(activeStore.id, selectedBlock?.type);
    setCustomTemplatesList(list);
  }, [activeStore.id, selectedBlock?.type, isSouqFoundationStore]);

  // Session undo stack. Server history is theme_pages revisions (PB-03).
  const [history, setHistory] = useState<BlockElement[][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const historyRef = useRef<{ stack: BlockElement[][]; index: number }>({ stack: [], index: -1 });
  /** Session clipboard for Copy/Paste (not OS clipboard). Chrome blocks never stored. */
  const [blockClipboard, setBlockClipboard] = useState<BlockElement | null>(null);
  const blockClipboardRef = useRef<BlockElement | null>(null);
  const selectedBlockIdRef = useRef<string | null>(null);
  const skipHistoryRef = useRef(false);
  const blocksRef = useRef<BlockElement[]>([]);
  const pageDraftsRef = useRef<Record<string, BlockElement[]>>({});
  const quietSaveRef = useRef<() => void>(() => {});
  const saveDebouncerRef = useRef(createCoalescedSaver(280, () => quietSaveRef.current()));
  const activePageRef = useRef<ThemePageRecord | null>(null);
  const [pageBusy, setPageBusy] = useState(false);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [revisionsBusy, setRevisionsBusy] = useState(false);
  const [revisions, setRevisions] = useState<Array<{ id: string; created_at?: string }>>([]);
  const [restoreTarget, setRestoreTarget] = useState<string | null>(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [builderClosed, setBuilderClosed] = useState(false);
  /** Bumps when coffee slice.enabled / headings change so Layers re-read settings. */
  const [coffeeSettingsTick, setCoffeeSettingsTick] = useState(0);

  useEffect(() => {
    if (!isCoffeeStore || !activeStore?.id) return;
    const onSettings = (e: Event) => {
      const detail = (e as CustomEvent).detail as { storeId?: string } | undefined;
      if (!detail?.storeId || detail.storeId === activeStore.id) {
        setCoffeeSettingsTick((n) => n + 1);
      }
    };
    window.addEventListener('unityteck-theme-settings', onSettings as EventListener);
    return () => window.removeEventListener('unityteck-theme-settings', onSettings as EventListener);
  }, [isCoffeeStore, activeStore?.id]);

  useEffect(() => {
    if (!isOpen || !activeStore?.id || !isApiEnabled()) {
      setBuilderClosed(false);
      return;
    }
    let stop = false;
    void fetchStoreSettingsApi(activeStore.id)
      .then((settings) => {
        if (!stop) setBuilderClosed(settings?.theme_builder === false);
      })
      .catch(() => {
        if (!stop) setBuilderClosed(false);
      });
    return () => {
      stop = true;
    };
  }, [isOpen, activeStore?.id]);

  const applyTree = useCallback((loaded: BlockElement[], replaceHistory: boolean) => {
    if (replaceHistory) {
      const seeded = seedHistory(loaded);
      historyRef.current = seeded;
      setHistory(seeded.stack);
      setHistoryIndex(seeded.index);
    }
    skipHistoryRef.current = true;
    setBlocks((prev) => {
      if (prev === loaded) {
        skipHistoryRef.current = false;
        return prev;
      }
      return loaded;
    });
    setHasUnsavedChanges(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadBuilderDraftFromApi(activeStore.id, currentThemeId, activeStore)
      .then((next) => {
        if (cancelled || !next?.length) return;
        applyTree(next as BlockElement[], true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeStore.id, currentThemeId, applyTree]);

  useEffect(() => {
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      return;
    }
    if (historyRef.current.index < 0) {
      const seeded = seedHistory(blocks);
      historyRef.current = seeded;
      setHistory(seeded.stack);
      setHistoryIndex(seeded.index);
      return;
    }
    const next = pushHistory(historyRef.current, blocks, (a, b) => a === b);
    if (next === historyRef.current) return;
    historyRef.current = next;
    setHistory(next.stack);
    setHistoryIndex(next.index);
  }, [blocks]);

  const handleUndo = useCallback(() => {
    const next = undoHistory(historyRef.current);
    if (next === historyRef.current) return;
    historyRef.current = next;
    setHistory(next.stack);
    setHistoryIndex(next.index);
    skipHistoryRef.current = true;
    setBlocks(next.stack[next.index]);
    toast(isAr ? 'تم التراجع خطوة للخلف' : 'Undo step', 'info');
  }, [isAr, toast]);

  const handleRedo = useCallback(() => {
    const next = redoHistory(historyRef.current);
    if (next === historyRef.current) return;
    historyRef.current = next;
    setHistory(next.stack);
    setHistoryIndex(next.index);
    skipHistoryRef.current = true;
    setBlocks(next.stack[next.index]);
    toast(isAr ? 'تمت إعادة الخطوة' : 'Redo step', 'info');
  }, [isAr, toast]);

  useEffect(() => {
    selectedBlockIdRef.current = selectedBlockId;
  }, [selectedBlockId]);

  const handleCopyBlock = useCallback(
    (id?: string | null) => {
      const targetId = id || selectedBlockIdRef.current;
      if (!targetId) {
        toast(isAr ? 'حدد قسماً أولاً للنسخ' : 'Select a section to copy first', 'info');
        return;
      }
      const snap = snapshotBlockForClipboard(blocksRef.current, targetId);
      if (!snap) {
        toast(
          isAr
            ? 'لا يمكن نسخ الشريط العلوي أو القائمة أو التذييل'
            : 'Top bar, navbar, and footer cannot be copied',
          'info',
        );
        return;
      }
      blockClipboardRef.current = snap;
      setBlockClipboard(snap);
      toast(isAr ? 'تم نسخ القسم' : 'Section copied', 'success');
    },
    [isAr, toast],
  );

  const handlePasteBlock = useCallback(() => {
    const clip = blockClipboardRef.current;
    if (!clip) {
      toast(isAr ? 'لا يوجد قسم منسوخ للصق' : 'Nothing to paste — copy a section first', 'info');
      return;
    }
    const afterId = selectedBlockIdRef.current;
    const newId = `${clip.id}_paste_${Date.now()}`;
    setBlocks((prev) => {
      const next = pasteBlockChromeSafe(prev, clip, newId, afterId);
      if (next === prev) return prev;
      return next;
    });
    setSelectedBlockId(newId);
    toast(isAr ? 'تم لصق القسم' : 'Section pasted', 'success');
  }, [isAr, toast]);

  const handleDuplicateBlock = useCallback(
    (id: string) => {
      const block = blocksRef.current.find((b) => b.id === id);
      if (isFixedChromeBlock(block)) {
        toast(
          isAr
            ? 'لا يمكن تكرار الشريط العلوي أو القائمة أو التذييل'
            : 'Top bar, navbar, and footer cannot be duplicated',
          'info',
        );
        return;
      }
      const newId = `${id}_copy_${Date.now()}`;
      setBlocks((prev) => duplicateBlockChromeSafe(prev, id, newId));
      setSelectedBlockId(newId);
      toast(isAr ? 'تم تكرار القسم بنجاح' : 'Section duplicated successfully', 'success');
    },
    [isAr, toast],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) {
        return;
      }
      const historyAction = isHistoryShortcut(e);
      if (historyAction) {
        e.preventDefault();
        if (historyAction === 'undo') handleUndo();
        else handleRedo();
        return;
      }
      const clipAction = isClipboardShortcut(e);
      if (!clipAction) return;
      e.preventDefault();
      if (clipAction === 'copy') handleCopyBlock();
      else if (clipAction === 'paste') handlePasteBlock();
      else if (clipAction === 'duplicate' && selectedBlockIdRef.current) {
        handleDuplicateBlock(selectedBlockIdRef.current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo, handleCopyBlock, handlePasteBlock, handleDuplicateBlock]);

  // Optimized Throttled Mouse Dragging Listeners
  useEffect(() => {
    let animFrameId: number | null = null;

    const handleMouseMove = (e: MouseEvent) => {
      if (animFrameId !== null) return;
      animFrameId = requestAnimationFrame(() => {
        animFrameId = null;
        if (isDraggingLeft) {
          const newWidth = isAr ? window.innerWidth - e.clientX : e.clientX;
          if (newWidth >= 180 && newWidth <= 480) {
            setLeftSidebarWidth(newWidth);
          }
        } else if (isDraggingRight) {
          const newWidth = isAr ? e.clientX : window.innerWidth - e.clientX;
          if (newWidth >= 260 && newWidth <= 600) {
            setRightSidebarWidth(newWidth);
          }
        }
      });
    };

    const handleMouseUp = () => {
      if (animFrameId !== null) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      setIsDraggingLeft(false);
      setIsDraggingRight(false);
    };

    if (isDraggingLeft || isDraggingRight) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    } else {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      if (animFrameId !== null) cancelAnimationFrame(animFrameId);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isDraggingLeft, isDraggingRight, isAr]);

  // Session Persistence & Debounced Auto-Save (Store & Theme Isolated)
  // localStorage mirror + Hostinger draft API via quietSave (store_id only)
  const draftStorageKey = `selia_builder_draft_${activeStore.id}_${currentThemeId}`;

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        setSaveStatus('saving');
        const draftData = {
          themeId: currentThemeId,
          blocks,
          seasonalTheme,
          typographySettings,
          mobileMenuIcon,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem(draftStorageKey, JSON.stringify(draftData));
        setLastSavedTime(new Date().toLocaleTimeString(isAr ? 'ar-SA' : 'en-US'));
        setSaveStatus('saved');
        setHasUnsavedChanges(false);
        // Debounced MySQL draft write for this store_id only (live canvas already reflects blocks)
        saveDebouncerRef.current.push();
      } catch {
        setSaveStatus('error');
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [blocks, seasonalTheme, typographySettings, mobileMenuIcon, activeStore.id, currentThemeId, draftStorageKey, isAr]);

  // Initial Restore on mount or when themeId changes (Store & Theme Isolated)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.blocks && Array.isArray(parsed.blocks) && parsed.blocks.length > 0) {
          // Self-heal: ensure all blocks have required fields & isolate header per store
          const isCoffeeNow = (currentThemeId && currentThemeId.includes('coffee')) || activeStore.id === 'store-coffee';
          const isCarNow = Boolean(currentThemeId && (currentThemeId.includes('saudia') || currentThemeId.includes('transport')));
          const isNotHadayaNow = isCoffeeNow || isCarNow || (activeStore.id && activeStore.id !== 'store-1');

          const healed = parsed.blocks.map((b: any) => {
            let bSettings = b.settings || {};
            if (b.type === 'header' || b.id === 'header') {
              const hCustom = bSettings.headerCustom;
              const hasWrongFlowerDefaults = isNotHadayaNow && (
                !hCustom ||
                hCustom.logo?.titleAr === 'هدايا مكة' ||
                hCustom.logo?.titleEn === 'Hadaya Makkah' ||
                hCustom.announcement?.messages?.some((m: any) => m.textEn?.includes('Holland') || m.textEn?.includes('Flowers')) ||
                hCustom.navigation?.links?.some((l: any) => l.labelEn?.includes('Flower') || l.labelAr?.includes('باقات الورد'))
              );
              if (hasWrongFlowerDefaults) {
                bSettings = {
                  ...bSettings,
                  headerCustom: getDefaultHeaderSettings(activeStore, currentThemeId),
                };
              }
            }

            return {
              id: b.id || `block_${Date.now()}_${Math.random()}`,
              type: b.type || 'generic',
              titleEn: b.titleEn || 'Section',
              titleAr: b.titleAr || 'قسم',
              visible: b.visible !== false,
              templateStyle: b.templateStyle || 'tpl-default-clean',
              settings: bSettings,
              customHtml: b.customHtml || '',
              customCss: b.customCss || '',
              customJs: b.customJs || '',
            };
          });

          const defaultBlocks = createInitialBlocksForTheme(currentThemeId, activeStore);
          let finalBlocks = healed;

            // Souq default foundation: Phase 3 = Top Bar + Navbar + Slider
          if (
            activeStore?.id === 'store-souq-default' ||
            activeStore?.slug === 'souq-default' ||
            String(currentThemeId || '').includes('global-foundation')
          ) {
            const themeLocal = readAllThemeSettings(activeStore.id, activeStore) as any;
            const existingTop = healed.find(
              (b: any) =>
                b.id === 'top_bar' ||
                b.type === 'top_bar' ||
                b.type === 'announcement' ||
                b.type === 'announcement_bar',
            );
            const existingHeader = healed.find(
              (b: any) => b.id === 'header' || b.type === 'header' || b.type === 'navbar',
            );
            const existingSlider = healed.find(
              (b: any) => b.id === 'hero_slider' || b.type === 'hero_slider' || b.type === 'hero',
            );
            const existingCats = healed.find(
              (b: any) =>
                b.id === 'featured_categories' || b.type === 'featured_categories',
            );
            const existingTopProducts = healed.find(
              (b: any) => b.id === 'top_products' || b.type === 'top_products',
            );
            const existingUpcoming = healed.find(
              (b: any) => b.id === 'upcoming_products' || b.type === 'upcoming_products',
            );
            const existingAdvanced = healed.find(
              (b: any) => b.id === 'advanced_products' || b.type === 'advanced_products',
            );
            const phase6 = defaultBlocks.map((db: any) => {
              if (db.type === 'top_bar' || db.id === 'top_bar') {
                const mergedTop = ensureSouqTopBarTemplateFilled(
                  existingTop?.settings?.topBar ||
                    db.settings?.topBar ||
                    normalizeSouqTopBarSettings(themeLocal),
                );
                return {
                  ...db,
                  visible: existingTop ? existingTop.visible !== false : true,
                  settings: {
                    ...(db.settings || {}),
                    ...(existingTop?.settings || {}),
                    topBar: mergedTop,
                  },
                };
              }
              if (db.type === 'header' || db.id === 'header' || db.type === 'navbar') {
                const mergedNb = ensureSouqNavbarTemplateFilled(
                  existingHeader?.settings?.navbar ||
                    db.settings?.navbar ||
                    themeLocal,
                );
                return {
                  ...db,
                  visible: existingHeader ? existingHeader.visible !== false : true,
                  settings: {
                    ...(db.settings || {}),
                    ...(existingHeader?.settings || {}),
                    navbar: mergedNb,
                  },
                };
              }
              if (db.type === 'hero_slider' || db.id === 'hero_slider') {
                const mergedHero = ensureSouqHeroSliderTemplateFilled(
                  existingSlider?.settings?.heroSlider ||
                    db.settings?.heroSlider ||
                    themeLocal,
                );
                return {
                  ...db,
                  visible: existingSlider ? existingSlider.visible !== false : true,
                  settings: {
                    ...(db.settings || {}),
                    ...(existingSlider?.settings || {}),
                    heroSlider: mergedHero,
                  },
                };
              }
              if (db.type === 'featured_categories' || db.id === 'featured_categories') {
                const mergedCats = ensureSouqFeaturedCategoriesTemplateFilled(
                  existingCats?.settings?.featuredCategories ||
                    db.settings?.featuredCategories ||
                    themeLocal,
                );
                return {
                  ...db,
                  visible: existingCats ? existingCats.visible !== false : true,
                  settings: {
                    ...(db.settings || {}),
                    ...(existingCats?.settings || {}),
                    featuredCategories: mergedCats,
                  },
                };
              }
              if (db.type === 'top_products' || db.id === 'top_products') {
                const merged = ensureSouqTopProductsTemplateFilled(
                  existingTopProducts?.settings?.topProducts ||
                    db.settings?.topProducts ||
                    themeLocal.topProducts,
                );
                return {
                  ...db,
                  visible: existingTopProducts ? existingTopProducts.visible !== false : true,
                  settings: {
                    ...(db.settings || {}),
                    ...(existingTopProducts?.settings || {}),
                    topProducts: merged,
                  },
                };
              }
              if (db.type === 'upcoming_products' || db.id === 'upcoming_products') {
                const merged = ensureSouqUpcomingProductsTemplateFilled(
                  existingUpcoming?.settings?.upcomingProducts ||
                    db.settings?.upcomingProducts ||
                    themeLocal.upcomingProducts,
                );
                return {
                  ...db,
                  visible: existingUpcoming ? existingUpcoming.visible !== false : true,
                  settings: {
                    ...(db.settings || {}),
                    ...(existingUpcoming?.settings || {}),
                    upcomingProducts: merged,
                  },
                };
              }
              if (db.type === 'advanced_products' || db.id === 'advanced_products') {
                const merged = ensureSouqAdvancedProductsTemplateFilled(
                  existingAdvanced?.settings?.advancedProducts ||
                    db.settings?.advancedProducts ||
                    themeLocal.advancedProducts,
                );
                return {
                  ...db,
                  visible: existingAdvanced ? existingAdvanced.visible !== false : true,
                  settings: {
                    ...(db.settings || {}),
                    ...(existingAdvanced?.settings || {}),
                    advancedProducts: merged,
                  },
                };
              }
              return db;
            });
            finalBlocks = phase6;
            setBlocks(finalBlocks);
            if (parsed.seasonalTheme) setSeasonalTheme(parsed.seasonalTheme);
            if (parsed.typographySettings) setTypographySettings(parsed.typographySettings);
            if (parsed.mobileMenuIcon) setMobileMenuIcon(parsed.mobileMenuIcon);
            setHasUnsavedChanges(false);
            return;
          }

          // Coffee: strip retired C-BAN stacked promo banners block from saved layouts
          if (
            currentThemeId.includes('coffee') ||
            activeStore?.id === 'store-coffee' ||
            activeStore?.domain?.includes?.('coffee')
          ) {
            finalBlocks = finalBlocks.filter((b: any) => b.type !== 'banners' && b.id !== 'banners');
          }

          // If flora-luxe draft has obsolete removed sections from the old design, purge them and ensure fresh live sections
          if (currentThemeId === 'theme-flora-luxe' || (!currentThemeId.includes('coffee') && !currentThemeId.includes('transport') && !currentThemeId.includes('saudia'))) {
            const hasObsolete = healed.some((b: any) => OBSOLETE_FLORA_BLOCK_IDS.includes(b.id || b.type));
            if (hasObsolete) {
              const cleaned = healed.filter((b: any) => !OBSOLETE_FLORA_BLOCK_IDS.includes(b.id || b.type));
              const existingTypes = new Set(cleaned.map((b: any) => b.type));
              const missing = defaultBlocks.filter((db: any) => !existingTypes.has(db.type));
              finalBlocks = [...cleaned, ...missing];
            }
          }

          // If draft has fewer than 6 sections, automatically merge missing essential theme sections
          // so that Category Grid, Products, Best Sellers, Footer, etc. are never missing!
          if (finalBlocks.length < 6) {
            const existingTypes = new Set(finalBlocks.map((b: any) => b.type));
            const missing = defaultBlocks.filter((db: any) => !existingTypes.has(db.type));
            finalBlocks = [...finalBlocks, ...missing];
          }

          setBlocks(finalBlocks);
          if (parsed.seasonalTheme) setSeasonalTheme(parsed.seasonalTheme);
          if (parsed.typographySettings) setTypographySettings(parsed.typographySettings);
          if (parsed.mobileMenuIcon) setMobileMenuIcon(parsed.mobileMenuIcon);
          setHasUnsavedChanges(false);
          return;
        }
      }
    } catch {
      // Auto-healed with defaults
    }

    // When no draft exists for this specific store & theme, dynamically load tailored defaults
    setBlocks(createInitialBlocksForTheme(currentThemeId, activeStore));
    setHasUnsavedChanges(false);
  }, [activeStore.id, currentThemeId, draftStorageKey]);

  // Restore all 24 default storefront sections
  const handleResetAllBlocksToDefault = useCallback(() => {
    const full = createInitialBlocksForTheme(currentThemeId, activeStore);
    setBlocks(full);
    setSelectedBlockId(full[0]?.id || 'header');
    setHasUnsavedChanges(true);
    const n = full.length;
    toast(
      isAr
        ? `تمت استعادة ${n} قسماً افتراضياً لهذا الثيم. احفظ المسودة ثم انشر لتطبيقها على الواجهة.`
        : `Restored ${n} default sections for this theme. Save draft, then Publish to apply on the live storefront.`,
      'success',
    );
  }, [currentThemeId, activeStore, isAr, toast]);

  // Add Widget from Library
  const handleAddWidget = useCallback((widget: WidgetDefinition) => {
    const newId = `widget_${widget.type}_${Date.now()}`;
    const newBlock: BlockElement = {
      id: newId,
      type: widget.type,
      titleAr: widget.titleAr,
      titleEn: widget.titleEn,
      visible: true,
      templateStyle: widget.templateStyle,
      settings: { ...widget.defaultSettings },
    };
    setBlocks((prev) => {
      const copy = [...prev];
      const insertAt = clampInsertIndexForChrome(copy, copy.length);
      copy.splice(insertAt, 0, newBlock);
      return copy;
    });
    setSelectedBlockId(newId);
    setHasUnsavedChanges(true);
    toast(
      isAr ? `تمت إضافة العنصر: "${widget.titleAr || widget.titleEn}" إلى الصفحة!` : `Added widget "${widget.titleEn}" to page!`,
      'success',
    );
  }, [isAr, toast]);

  // Quick 1-Click Structure Inserter (Elementor Grid Container with 25-25-50 Support)
  const handleQuickAddStructure = useCallback((cols: string, targetIndex?: number) => {
    const preset: RowPreset = cols === '2' || cols === '3' || cols === '4' || cols === '25-25-50' ? cols : '1';
    const newId = `sec_grid_${Date.now()}`;
    const section = rowSection(preset, newId);
    const newBlock: BlockElement = {
      id: newId,
      type: 'columns_container',
      titleAr: preset === '25-25-50' ? 'صف بثلاثة أعمدة' : 'صف أعمدة',
      titleEn: preset === '25-25-50' ? 'Three column row' : 'Column row',
      visible: true,
      templateStyle: 'cols-equal',
      settings: {
        layoutColumns: section.layoutColumns,
        columns: section.columns,
        columnGap: section.columnGap,
        rowGap: 16,
        gridOutline: false,
        columnsData: {},
      },
    };

    setBlocks((prev) => {
      const copy = [...prev];
      const rawIdx =
        typeof targetIndex === 'number' && targetIndex >= 0 && targetIndex <= prev.length
          ? targetIndex
          : prev.length;
      const insertAt = clampInsertIndexForChrome(copy, rawIdx);
      copy.splice(insertAt, 0, newBlock);
      return copy;
    });

    setSelectedBlockId(newId);
    setActiveTab('layout');
    setRightSidebarVisible(true);
    setActiveOpenInserterIndex(null);
    setHasUnsavedChanges(true);
    toast(
      isAr ? 'تمت إضافة صف الأعمدة' : 'Column row added',
      'success',
    );
  }, [isAr, toast]);

  // Handle dropping a widget or reordered section onto a canvas inserter
  const handleDropOnCanvasInserter = useCallback(
    (targetIndex: number, e: React.DragEvent) => {
      e.preventDefault();
      // Check if dropped from widget library
      const rawWidget = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (rawWidget) {
        try {
          const parsed = JSON.parse(rawWidget);
          if (parsed.type === 'builder-widget' && parsed.widget) {
            const w = parsed.widget as WidgetDefinition;
            const newId = `widget_${w.type}_${Date.now()}`;
            const newBlock: BlockElement = {
              id: newId,
              type: w.type,
              titleAr: w.titleAr,
              titleEn: w.titleEn,
              visible: true,
              templateStyle: w.templateStyle,
              settings: { ...w.defaultSettings },
            };
            setBlocks((prev) => {
              const copy = [...prev];
              const insertAt = clampInsertIndexForChrome(copy, targetIndex);
              copy.splice(insertAt, 0, newBlock);
              return copy;
            });
            setSelectedBlockId(newId);
            setHasUnsavedChanges(true);
            toast(
              isAr ? `تم إفلات وإضافة "${blocks.length}"!` : `Dropped widget "${blocks.length}"!`,
              'success',
            );
            return;
          }
        } catch {
          // not json, proceed
        }
      }

      // Check if dragging another section to reorder
      if (draggedBlockIdx !== null) {
        if (draggedBlockIdx === targetIndex || draggedBlockIdx === targetIndex - 1) {
          setDraggedBlockIdx(null);
          return;
        }
        if (isFixedChromeBlock(blocks[draggedBlockIdx])) {
          setDraggedBlockIdx(null);
          toast(
            isAr
              ? 'الشريط العلوي والقائمة والتذييل ثابتة ولا يمكن سحبها'
              : 'Top bar, navbar, and footer are fixed and cannot be dragged',
            'info',
          );
          return;
        }
        let accepted = false;
        setBlocks((prev) => {
          const adjTarget = targetIndex > draggedBlockIdx ? targetIndex - 1 : targetIndex;
          const moved = applyChromeSafeDrop(prev, draggedBlockIdx, Math.max(0, Math.min(prev.length - 1, adjTarget)));
          accepted = moved.accepted;
          return moved.accepted ? moved.items : prev;
        });
        setDraggedBlockIdx(null);
        toast(
          accepted
            ? (isAr ? 'تم نقل القسم بنجاح' : 'Section moved successfully')
            : (isAr
              ? 'الشريط العلوي والقائمة والتذييل ثابتة — يمكن ترتيب بقية العناصر فقط'
              : 'Top bar, navbar, and footer stay fixed — only other widgets can be reordered'),
          accepted ? 'success' : 'info',
        );
      }
    },
    [blocks, draggedBlockIdx, isAr, toast],
  );

  // Handle dropping a widget or reordered section directly onto any canvas section
  const handleDropOnCanvasBlock = useCallback(
    (targetBlockIdx: number, position: 'above' | 'below', e: React.DragEvent) => {
      e.preventDefault();

      // 1. Check if dropped from widget library
      const rawWidget = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (rawWidget) {
        try {
          const parsed = JSON.parse(rawWidget);
          if (parsed.type === 'builder-widget' && parsed.widget) {
            const w = parsed.widget as WidgetDefinition;
            const newId = `widget_${w.type}_${Date.now()}`;
            const newBlock: BlockElement = {
              id: newId,
              type: w.type,
              titleAr: w.titleAr,
              titleEn: w.titleEn,
              visible: true,
              templateStyle: w.templateStyle,
              settings: { ...w.defaultSettings },
            };
            const insertIdx = position === 'above' ? targetBlockIdx : targetBlockIdx + 1;
            setBlocks((prev) => {
              const copy = [...prev];
              const clamped = clampInsertIndexForChrome(copy, insertIdx);
              copy.splice(clamped, 0, newBlock);
              return copy;
            });
            setSelectedBlockId(newId);
            setHasUnsavedChanges(true);
            toast(
              isAr ? `تم إفلات وإدراج العنصر "${w.titleAr || w.titleEn}" مباشرة على الصفحة!` : `Dropped widget "${w.titleEn}" directly onto canvas!`,
              'success',
            );
            return;
          }
        } catch {
          // not widget JSON, continue to section reorder
        }
      }

      // 2. Direct on-canvas section reorder:
      let sourceIdx = draggedBlockIdx;
      if (sourceIdx === null) {
        const rawText = e.dataTransfer.getData('text/plain');
        if (rawText && !isNaN(Number(rawText))) {
          sourceIdx = Number(rawText);
        }
      }

      if (sourceIdx !== null && sourceIdx !== undefined && !isNaN(sourceIdx)) {
        if (isFixedChromeBlock(blocks[sourceIdx]) || isFixedChromeBlock(blocks[targetBlockIdx])) {
          setDraggedBlockIdx(null);
          toast(
            isAr
              ? 'الشريط العلوي والقائمة والتذييل ثابتة — يمكن ترتيب بقية العناصر فقط'
              : 'Top bar, navbar, and footer stay fixed — only other widgets can be reordered',
            'info',
          );
          return;
        }
        let destIdx = position === 'above' ? targetBlockIdx : targetBlockIdx + 1;
        if (sourceIdx === destIdx || (sourceIdx + 1 === destIdx && position === 'below')) {
          setDraggedBlockIdx(null);
          return;
        }
        let accepted = false;
        setBlocks((prev) => {
          const adjustedDest = destIdx > sourceIdx! ? destIdx - 1 : destIdx;
          const moved = applyChromeSafeDrop(prev, sourceIdx!, Math.max(0, Math.min(prev.length - 1, adjustedDest)));
          accepted = moved.accepted;
          return moved.accepted ? moved.items : prev;
        });
        setDraggedBlockIdx(null);
        if (accepted) setHasUnsavedChanges(true);
        toast(
          accepted
            ? (isAr
              ? 'تم إعادة ترتيب القسم بالسحب والإفلات المباشر على الصفحة!'
              : 'Section reordered via direct on-canvas drag & drop!')
            : (isAr
              ? 'الشريط العلوي والقائمة والتذييل ثابتة — يمكن ترتيب بقية العناصر فقط'
              : 'Top bar, navbar, and footer stay fixed — only other widgets can be reordered'),
          accepted ? 'success' : 'info',
        );
      }
    },
    [blocks, draggedBlockIdx, isAr, toast],
  );

  // Handle dropping a widget into a specific column of a container
  const handleDropOnColumnWidget = useCallback(
    (blockId: string, colIdx: number, widgetData: any) => {
      setBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== blockId) return b;
          const currentCols = b.settings?.columnsData || {};
          const columnCount = Array.isArray(b.settings?.columns) ? b.settings.columns.length : 1;
          const newWidget = {
            id: `cw_${widgetData.type || 'widget'}_${Date.now()}`,
            type: widgetData.type || 'widget',
            title: widgetData.titleEn || widgetData.titleAr || widgetData.type,
            settings: widgetData.defaultSettings || widgetData.settings || {},
            overlap: false,
          };
          const nested = nestIntoColumns(currentCols, Math.max(columnCount, colIdx + 1), colIdx, newWidget);
          if (!nested.accepted) return b;
          return {
            ...b,
            settings: {
              ...b.settings,
              columnsData: nested.columnsData,
              columnWidgets: nested.columnsData,
            },
          };
        }),
      );
      setHasUnsavedChanges(true);
      toast(isAr ? `تم إضافة العنصر للعمود ${colIdx + 1}` : `Widget added to Column ${colIdx + 1}`, 'success');
    },
    [isAr, toast],
  );

  // Quick add widget to column from ColumnWidgetPickerModal
  const handleAddWidgetToColumn = useCallback(
    (blockId: string, colIdx: number, widgetType: string, label?: string, customSettings?: any) => {
      setBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== blockId) return b;
          const currentCols = b.settings?.columnsData || {};
          const columnCount = Array.isArray(b.settings?.columns) ? b.settings.columns.length : colIdx + 1;
          const newWidget = {
            id: `cw_${widgetType}_${Date.now()}`,
            type: widgetType,
            title: label || widgetType,
            settings: customSettings || {},
          };
          const nested = nestIntoColumns(currentCols, Math.max(columnCount, colIdx + 1), colIdx, newWidget);
          if (!nested.accepted) return b;
          return {
            ...b,
            settings: {
              ...b.settings,
              columnsData: nested.columnsData,
              columnWidgets: nested.columnsData,
            },
          };
        }),
      );
      setHasUnsavedChanges(true);
      setColumnPickerTarget(null);
      toast(isAr ? `تمت إضافة العنصر في العمود ${colIdx + 1}` : `Widget added to Column ${colIdx + 1}`, 'success');
    },
    [isAr, toast],
  );

  // AI Content Application
  const handleAiApplyContent = useCallback((content: {
    titleAr?: string;
    titleEn?: string;
    subtitleAr?: string;
    subtitleEn?: string;
    contentAr?: string;
    contentEn?: string;
    seoTitleAr?: string;
    seoMetaDescAr?: string;
  }) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id === selectedBlockId) {
          return {
            ...b,
            titleAr: content.titleAr || b.titleAr,
            titleEn: content.titleEn || b.titleEn,
            settings: {
              ...b.settings,
              ...(content.titleAr ? { titleAr: content.titleAr, headingAr: content.titleAr, mainTitleAr: content.titleAr } : {}),
              ...(content.titleEn ? { titleEn: content.titleEn, headingEn: content.titleEn, mainTitleEn: content.titleEn } : {}),
              ...(content.subtitleAr ? { subtitleAr: content.subtitleAr, subheadingAr: content.subtitleAr } : {}),
              ...(content.subtitleEn ? { subtitleEn: content.subtitleEn, subheadingEn: content.subtitleEn } : {}),
              ...(content.contentAr ? { textAr: content.contentAr } : {}),
              ...(content.contentEn ? { textEn: content.contentEn } : {}),
            },
          };
        }
        return b;
      }),
    );
    setHasUnsavedChanges(true);
    toast(
      isAr ? 'تم تطبيق اقتراح الذكاء الاصطناعي بنجاح!' : 'AI content applied successfully!',
      'success',
    );
  }, [selectedBlockId, isAr, toast]);

  // AI Add Section
  const handleAiAddSection = useCallback((sec: {
    type: string;
    titleAr: string;
    titleEn: string;
    templateStyle: string;
  }) => {
    const newId = `sec_ai_${sec.type}_${Date.now()}`;
    const newBlock: BlockElement = {
      id: newId,
      type: sec.type,
      titleAr: sec.titleAr,
      titleEn: sec.titleEn,
      visible: true,
      templateStyle: sec.templateStyle,
      settings: {},
    };
    setBlocks((prev) => [...prev, newBlock]);
    setSelectedBlockId(newId);
    setHasUnsavedChanges(true);
    toast(
      isAr ? `تمت إضافة القسم المقترح "${sec.titleAr || sec.titleEn}"` : `Added suggested section "${sec.titleEn}"`,
      'success',
    );
  }, [isAr, toast]);

  // Handle Updates to Settings
  const handleUpdateBlockSetting = useCallback((key: string, value: any) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id === selectedBlockId) {
          return {
            ...b,
            settings: {
              ...b.settings,
              [key]: value,
            },
          };
        }
        return b;
      }),
    );
    setHasUnsavedChanges(true);
    saveDebouncerRef.current.push();
  }, [selectedBlockId]);

  // Handle Custom Code Update
  const handleUpdateBlockCode = useCallback((type: 'customHtml' | 'customCss' | 'customJs', code: string) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id === selectedBlockId) {
          return {
            ...b,
            [type]: code,
          };
        }
        return b;
      }),
    );
  }, [selectedBlockId]);

  // Handle Instant Template Application
  const handleUpdateTemplateStyle = (templateKey: string, presetSettings?: Record<string, any>) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id === selectedBlockId) {
          const isSouqHero =
            b.type === 'hero_slider' || b.id === 'hero_slider' || b.type === 'hero';
          const designFromTpl =
            templateKey === 'hero-split-content'
              ? 'option-2-split-content'
              : templateKey === 'hero-classic' || templateKey === 'hero-souq-common'
                ? 'option-1-classic-full'
                : undefined;
          const prevHero = ensureSouqHeroSliderTemplateFilled(
            (b.settings?.heroSlider as SouqHeroSliderSettings | undefined) || b.settings || {},
          );
          return {
            ...b,
            templateStyle: templateKey,
            settings: {
              ...b.settings,
              ...(presetSettings || {}),
              tabsStyle: b.id === 'product_tabs' ? templateKey : b.settings.tabsStyle,
              ...(isSouqHero && designFromTpl
                ? {
                    heroSlider: {
                      ...prevHero,
                      designOption: designFromTpl,
                    },
                  }
                : {}),
            },
          };
        }
        return b;
      }),
    );
    toast(
      isAr
        ? `تم تطبيق النموذج المختار فوراً على القسم!`
        : `Applied template style in real-time!`,
      'success',
    );
  };

  // Handle Apply Custom Saved Template
  const handleApplyCustomTemplate = (tpl: CustomSectionTemplate) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id === selectedBlockId) {
          return {
            ...b,
            templateStyle: tpl.templateStyle || b.templateStyle,
            settings: {
              ...b.settings,
              ...(tpl.settings || {}),
            },
            customHtml: tpl.customHtml || b.customHtml,
            customCss: tpl.customCss || b.customCss,
          };
        }
        return b;
      }),
    );
    toast(
      isAr ? `تم تطبيق قالبك المخصص:${tpl.nameAr || tpl.nameEn}` : `Applied custom template: ${tpl.nameEn}`,
      'success',
    );
  };

  // Save Current Section as Custom Template
  const handleSaveAsCustomTemplate = () => {
    if (!selectedBlock) return;
    const nameEn = customTplNameEn.trim() || `${selectedBlock.titleEn} Template`;
    const nameAr = customTplNameAr.trim() || `${selectedBlock.titleAr} قالب`;
    
    saveCustomSectionTemplate(activeStore.id, {
      blockType: selectedBlock.type,
      nameEn,
      nameAr,
      badge: 'Custom',
      descEn: customTplDescEn || `Customized ${selectedBlock.titleEn} layout`,
      descAr: customTplDescAr || `تصميم مخصص لقسم ${selectedBlock.titleAr}`,
      templateStyle: selectedBlock.templateStyle,
      settings: selectedBlock.settings,
      customCss: selectedBlock.customCss,
      customHtml: selectedBlock.customHtml,
    });

    const updated = getCustomTemplatesForStore(activeStore.id, selectedBlock.type);
    setCustomTemplatesList(updated);
    setShowSaveCustomTplModal(false);
    setCustomTplNameEn('');
    setCustomTplNameAr('');
    setCustomTplDescEn('');
    setCustomTplDescAr('');
    toast(
      isAr ? 'تم حفظ القالب المخصص بنجاح في مكتبتك الخاصة بالمتجر!' : 'Saved custom template to store library!',
      'success',
    );
  };

  // Delete Custom Template
  const handleDeleteCustomTemplate = (id: string, name: string) => {
    deleteCustomSectionTemplate(activeStore.id, id);
    setCustomTemplatesList((prev) => prev.filter((t) => t.id !== id));
    toast(
      isAr ? `تم حذف القالب "${name}"` : `Deleted template "${name}"`,
      'info',
    );
  };

  const handleSelectBlock = useCallback((id: string) => {
    setSelectedBlockId(id);
    setRightSidebarVisible(true);
    setLeftSidebarVisible(false);
    if (previewPage !== 'home') {
      setPreviewPage('home');
    }
    // Vertical-only nearest scroll — never yank canvas left/right (ring-offset was shifting page)
    setTimeout(() => {
      const el = document.getElementById(`selia_block_${id}`);
      scrollBlockIntoCanvasView(el);
      flashBlockSelection(el);
    }, 100);
  }, [previewPage]);

  const isTopBarSelected =
    selectedBlock?.type === 'top_bar' ||
    selectedBlock?.id === 'top_bar' ||
    ((activeStore?.id === 'store-souq-default' || activeStore?.slug === 'souq-default') &&
      (selectedBlock?.type === 'announcement' || selectedBlock?.type === 'announcement_bar'));

  const selectedTopBarSettings = useMemo(() => {
    if (!isTopBarSelected || !selectedBlock) return null;
    return ensureSouqTopBarTemplateFilled(
      (selectedBlock.settings?.topBar as SouqTopBarSettings | undefined) ||
        selectedBlock.settings ||
        {},
    );
  }, [isTopBarSelected, selectedBlock]);

  const topBarCanvasFocusRegion = useMemo((): SouqTopBarBuilderRegion => {
    switch (topBarFocusSection) {
      case 'utility':
        return 'utility';
      case 'messages':
        return 'messages';
      case 'more':
        return 'cta';
      default:
        return 'design';
    }
  }, [topBarFocusSection]);

  const patchSelectedTopBar = useCallback(
    (patch: Partial<SouqTopBarSettings>) => {
      if (!selectedBlock || !isTopBarSelected) return;
      const current = ensureSouqTopBarTemplateFilled(
        (selectedBlock.settings?.topBar as SouqTopBarSettings | undefined) ||
          selectedBlock.settings ||
          {},
      );
      handleUpdateBlockSetting('topBar', { ...current, ...patch });
    },
    [selectedBlock, isTopBarSelected, handleUpdateBlockSetting],
  );

  const globalRibbonSnap = useMemo(() => {
    void globalRibbonTick;
    const full = readAllThemeSettings(activeStore.id, activeStore) as Record<string, any>;
    const branding = (full.branding || {}) as Record<string, any>;
    const colors = (full.colors || {}) as Record<string, any>;
    const light = (colors.light || {}) as Record<string, any>;
    const general = (full.general || {}) as Record<string, any>;
    return {
      primaryColor: String(branding.primaryColor || '#0f766e'),
      accentColor: String(
        branding.accentColor || colors.promoLabelBgColor || light.promoLabelBg || '#d97706',
      ),
      buttonBgColor: String(colors.buttonBgColor || branding.primaryColor || '#0f766e'),
      iconColor: String(colors.iconColor || branding.primaryColor || '#0f766e'),
      mainTextColor: String(colors.mainTextColor || light.text || '#0f172a'),
      baseFontSize: Number(general.baseFontSize || branding.baseFontSize || 16) || 16,
    };
  }, [activeStore, globalRibbonTick]);

  const patchGlobalRibbon = useCallback(
    (patch: Partial<{
      primaryColor: string;
      accentColor: string;
      buttonBgColor: string;
      iconColor: string;
      mainTextColor: string;
      baseFontSize: number;
    }>) => {
      if (!activeStore?.id) return;
      const full = readAllThemeSettings(activeStore.id, activeStore) as Record<string, any>;
      const next = {
        ...full,
        branding: {
          ...(full.branding || {}),
          ...(patch.primaryColor ? { primaryColor: patch.primaryColor } : {}),
          ...(patch.accentColor ? { accentColor: patch.accentColor } : {}),
          ...(typeof patch.baseFontSize === 'number' ? { baseFontSize: patch.baseFontSize } : {}),
        },
        colors: {
          ...(full.colors || {}),
          ...(patch.accentColor ? { promoLabelBgColor: patch.accentColor } : {}),
          ...(patch.buttonBgColor ? { buttonBgColor: patch.buttonBgColor } : {}),
          ...(patch.iconColor ? { iconColor: patch.iconColor } : {}),
          ...(patch.mainTextColor ? { mainTextColor: patch.mainTextColor } : {}),
        },
        general: {
          ...(full.general || {}),
          ...(typeof patch.baseFontSize === 'number' ? { baseFontSize: patch.baseFontSize } : {}),
        },
      };
      writeAllThemeSettings(activeStore.id, next as any, currentThemeId, { syncApi: false });
      window.dispatchEvent(
        new CustomEvent('unityteck-theme-settings', { detail: { storeId: activeStore.id } }),
      );
      setGlobalRibbonTick((t) => t + 1);
    },
    [activeStore, currentThemeId],
  );

  const handleTopBarSelectRegion = useCallback(
    (region: SouqTopBarBuilderRegion) => {
      const topBarBlock =
        blocks.find((b) => b.type === 'top_bar' || b.id === 'top_bar') ||
        blocks.find(
          (b) =>
            (activeStore?.id === 'store-souq-default' || activeStore?.slug === 'souq-default') &&
            (b.type === 'announcement' || b.type === 'announcement_bar'),
        );
      if (topBarBlock) {
        handleSelectBlock(topBarBlock.id);
      }
      const sectionMap: Record<
        SouqTopBarBuilderRegion,
        'design' | 'messages' | 'utility' | 'style' | 'motion' | 'more'
      > = {
        design: 'design',
        messages: 'messages',
        utility: 'utility',
        cta: 'more',
      };
      setTopBarFocusSection(sectionMap[region]);
      setRibbonStyleScope('topbar');
      // One layer at a time — dim siblings (PowerPoint-style)
      if (region !== 'design') setTopBarFocusMode(true);
      setRightSidebarVisible(true);
      if (elementorSingleRail) setLeftSidebarVisible(false);
      setActiveTab('content');
    },
    [blocks, activeStore?.id, activeStore?.slug, handleSelectBlock, elementorSingleRail],
  );

  const handleNavbarSelectRegion = useCallback(
    (region: SouqNavbarBuilderRegion) => {
      const headerBlock = blocks.find(
        (b) => b.id === 'header' || b.type === 'header' || b.type === 'navbar',
      );
      if (headerBlock) handleSelectBlock(headerBlock.id);
      setNavbarFocusRegion(region);
      setRightSidebarVisible(true);
      if (elementorSingleRail) setLeftSidebarVisible(false);
      setActiveTab('content');
    },
    [blocks, handleSelectBlock, elementorSingleRail],
  );

  const syncCoffeeSectionEnabled = useCallback(
    (block: BlockElement | undefined, enabled: boolean) => {
      if (!isCoffeeStore || !block || !activeStore?.id) return;
      if (!coffeeSettingsKeyForBlock(block)) return;
      const full = readAllThemeSettings(activeStore.id, activeStore) as unknown as Record<string, unknown>;
      const next = setCoffeeSliceEnabled(full, block, enabled);
      writeAllThemeSettings(activeStore.id, next as any, currentThemeId, { syncApi: false });
      window.dispatchEvent(
        new CustomEvent('unityteck-theme-settings', { detail: { storeId: activeStore.id } }),
      );
      setCoffeeSettingsTick((n) => n + 1);
    },
    [isCoffeeStore, activeStore, currentThemeId],
  );

  const handleToggleBlockVisibility = useCallback((id: string) => {
    setBlocks((prev) => {
      const block = prev.find((b) => b.id === id);
      const nextVisible = block ? !block.visible : true;
      if (block) syncCoffeeSectionEnabled(block, nextVisible);
      return prev.map((b) => (b.id === id ? { ...b, visible: nextVisible } : b));
    });
  }, [syncCoffeeSectionEnabled]);

  const handleMoveBlock = useCallback((id: string, direction: -1 | 1) => {
    const block = blocks.find((b) => b.id === id);
    if (isFixedChromeBlock(block)) {
      toast(
        isAr
          ? 'الشريط العلوي والقائمة والتذييل ثابتة ولا يمكن نقلها'
          : 'Top bar, navbar, and footer are fixed and cannot be moved',
        'info',
      );
      return;
    }
    setBlocks((prev) => moveBlockChromeSafe(prev, id, direction));
  }, [blocks, isAr, toast]);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    const block = blocks[index];
    if (isFixedChromeBlock(block)) {
      e.preventDefault();
      e.stopPropagation();
      toast(
        isAr
          ? 'الشريط العلوي والقائمة والتذييل ثابتة ولا يمكن سحبها'
          : 'Top bar, navbar, and footer are fixed and cannot be dragged',
        'info',
      );
      return;
    }
    setDraggedBlockIdx(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (isFixedChromeBlock(blocks[index])) {
      e.dataTransfer.dropEffect = 'none';
      return;
    }
    e.dataTransfer.dropEffect = 'move';
    if (dragOverBlockIdx !== index) {
      setDragOverBlockIdx(index);
    }
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedBlockIdx === null || draggedBlockIdx === dropIndex) {
      setDraggedBlockIdx(null);
      setDragOverBlockIdx(null);
      return;
    }
    let accepted = false;
    setBlocks((prev) => {
      const moved = applyChromeSafeDrop(prev, draggedBlockIdx, dropIndex);
      accepted = moved.accepted;
      return moved.accepted ? moved.items : prev;
    });
    setDraggedBlockIdx(null);
    setDragOverBlockIdx(null);
    if (accepted) {
      toast(isAr ? 'تم إعادة ترتيب القسم بالسحب والإفلات' : 'Section reordered via drag and drop', 'success');
    } else {
      toast(
        isAr
          ? 'الشريط العلوي والقائمة والتذييل ثابتة — يمكن ترتيب بقية العناصر فقط'
          : 'Top bar, navbar, and footer stay fixed — only other widgets can be reordered',
        'info',
      );
    }
  };

  /** Close / delete = soft-hide (keep in Layers so merchant can restore via eye). */
  const handleDeleteBlock = (id: string) => {
    const block = blocks.find((b) => b.id === id);
    if (isFixedChromeBlock(block)) {
      toast(
        isAr
          ? 'لا يمكن حذف الشريط العلوي أو القائمة أو التذييل'
          : 'Top bar, navbar, and footer cannot be deleted',
        'info',
      );
      return;
    }
    if (!block) return;
    if (block.visible === false) {
      toast(
        isAr
          ? 'القسم مخفي بالفعل — استخدم العين لإظهاره مجدداً'
          : 'Section already hidden — use the eye icon to restore it',
        'info',
      );
      return;
    }
    syncCoffeeSectionEnabled(block, false);
    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, visible: false } : b)),
    );
    toast(
      isAr
        ? 'تم إخفاء القسم من الواجهة — يمكنك إظهاره من الطبقات (أيقونة العين)'
        : 'Section hidden from storefront — restore anytime from Layers (eye icon)',
      'info',
    );
  };

  const handleAddNewSection = (payload: NewSectionPayload) => {
    const newId = `section_${payload.blockType}_${Date.now()}`;
    const initialSettings: Record<string, any> = {
      topSpacing: 16,
      bottomSpacing: 24,
      layoutColumns: payload.layoutColumns,
    };

    if (payload.blockType === 'dynamic_product_row' || payload.blockType === 'shortcode_widget') {
      initialSettings.filterType = 'category';
      initialSettings.categorySlug = 'natural-bouquets';
      initialSettings.categoryName = 'باقات الورود الطبيعية';
      initialSettings.limit = 6;
      initialSettings.columns = 4;
      initialSettings.layout = 'slider';
      initialSettings.shortcode = '[products category="natural-bouquets" limit="6" layout="slider"]';
      initialSettings.titleAr = payload.titleAr || 'باقات الورود الطبيعية';
      initialSettings.titleEn = payload.titleEn || 'Natural Flower Bouquets';
      initialSettings.subtitleAr = 'أجود أنواع الجوري الهولندي والإكوادوري المنسق بأيدي أمهر الخبراء بمكة';
      initialSettings.subtitleEn = 'Finest Dutch and Ecuadorian long-stem roses tailored by master florists';
    }

    if (payload.blockType === 'featured_posts') {
      initialSettings.titleAr = payload.titleAr || 'المقالات المميزة';
      initialSettings.titleEn = payload.titleEn || 'Featured Posts';
      initialSettings.subtitleAr = 'أحدث مقالات وتغطيات متجرنا الحصرية';
      initialSettings.subtitleEn = 'Top trending stories & editorial reviews';
      initialSettings.counterLabel = '1';
      initialSettings.counterFontSize = 82;
      initialSettings.postCategory = 'Trending Category';
      initialSettings.postSource = 'latest';
      initialSettings.maxPosts = 3;
      initialSettings.showImage = true;
      initialSettings.showMeta = true;
      initialSettings.showTag = true;
      initialSettings.contentWidth = 'full';
      initialSettings.bgType = 'classic';
      initialSettings.bgPosition = 'custom';
      initialSettings.bgCustomX = 70;
      initialSettings.bgCustomY = 66;
      initialSettings.bgRepeat = 'no-repeat';
    }

    if (payload.blockType === 'columns_container') {
      const isFeatured = payload.layoutColumns === '25-25-50';
      initialSettings.columnGap = isFeatured ? 32 : 16;
      initialSettings.contentWidth = isFeatured ? 'full' : 'boxed';
      initialSettings.bgType = isFeatured ? 'classic' : 'none';
      initialSettings.bgPosition = isFeatured ? 'custom' : 'center';
      initialSettings.bgCustomX = isFeatured ? 70 : 0;
      initialSettings.bgCustomY = isFeatured ? 66 : 0;
      initialSettings.bgRepeat = isFeatured ? 'no-repeat' : 'repeat';
      if (isFeatured) {
        initialSettings.columnsData = {
          0: [
            { id: `cw_l_1_${Date.now()}`, type: 'counter_label', title: '1', settings: { text: '1', fontSize: 82 } },
            { id: `cw_h_1_${Date.now()}`, type: 'heading', title: 'Category 1', settings: { text: 'Category 1', htmlTag: 'h3' } },
            { id: `cw_a_1_${Date.now()}`, type: 'featured_posts', title: 'Typer Articles', settings: { postSource: 'latest', maxPosts: 2, showImage: true, showMeta: true } },
          ],
          1: [
            { id: `cw_l_2_${Date.now()}`, type: 'counter_label', title: '2', settings: { text: '2', fontSize: 82 } },
            { id: `cw_h_2_${Date.now()}`, type: 'heading', title: 'Category 2', settings: { text: 'Category 2', htmlTag: 'h3' } },
            { id: `cw_a_2_${Date.now()}`, type: 'featured_posts', title: 'Typer Articles', settings: { postSource: 'most_liked', maxPosts: 2, showImage: true, showMeta: true } },
          ],
          2: [
            { id: `cw_l_3_${Date.now()}`, type: 'counter_label', title: '3', settings: { text: '3', fontSize: 82 } },
            { id: `cw_h_3_${Date.now()}`, type: 'heading', title: 'Category 3', settings: { text: 'Category 3', htmlTag: 'h3' } },
            { id: `cw_a_3_${Date.now()}`, type: 'featured_posts', title: 'Typer Articles', settings: { postSource: 'latest', maxPosts: 4, showImage: true, showMeta: true } },
          ],
        };
      }
    }

    const newBlock: BlockElement = {
      id: newId,
      type: payload.blockType as any,
      titleEn: payload.titleEn,
      titleAr: payload.titleAr,
      visible: true,
      templateStyle: payload.templateStyle,
      settings: initialSettings,
    };

    setBlocks((prev) => {
      if (typeof insertTargetIndex === 'number' && insertTargetIndex >= 0 && insertTargetIndex <= prev.length) {
        const copy = [...prev];
        copy.splice(insertTargetIndex, 0, newBlock);
        return copy;
      }
      return [...prev, newBlock];
    });

    setInsertTargetIndex(null);
    setSelectedBlockId(newId);
    setActiveTab('content');
    setRightSidebarVisible(true);
    toast(
      isAr ? `تمت إضافة قسم${payload.titleAr || payload.titleEn}بنجاح` : `Added ${payload.titleEn} successfully`,
      'success',
    );
  };

  // Seasonal Theme Switcher Handler
  const handleSeasonalChange = (season: SeasonalPreset) => {
    // Souq Phase 1: locked to Default only (no Eid / Ramadan / Valentine pages)
    if (isSouqFoundationStore && season !== 'Default') return;
    setSeasonalTheme(season);
    const styleKey =
      season === 'Default'
        ? 'Default Commerce'
        : season === 'Eid'
          ? 'Eid Home'
          : season === 'Ramadan'
            ? 'Ramadan Home'
            : 'Valentine Home';
    setStoreHomepageStyle(activeStore.id, styleKey);

    const colors = getSeasonalThemeColors(styleKey);
    setBlocks((prev) =>
      prev.map((b) => ({
        ...b,
        settings: {
          ...b.settings,
          accentColor: colors.accent,
        },
      })),
    );

    toast(
      isAr ? `تم تفعيل قالب الموسم:${season === 'Ramadan' ? 'رمضان كريم': season === 'Eid' ? 'العيد المبارك': season === 'Valentine' ? 'باقات الحب': 'الافتراضي العصري'}` : `Switched seasonal style to: ${season} Edition!`,
      'success',
    );
  };

  const rememberPage = (page: ThemePageRecord | null) => {
    activePageRef.current = page;
  };

  const loadPageDraft = async (pageId: PreviewPage) => {
    pageDraftsRef.current = stashPageDraft(pageDraftsRef.current, previewPage, blocksRef.current);
    if (!isApiEnabled()) {
      const cached = pageDraftsRef.current[pageId];
      if (cached?.length) applyTree(cached, true);
      return;
    }
    const meta = builderPageMeta(pageId);
    try {
      const page = await fetchThemePageApi(activeStore.id, meta.slug);
      if (!page) {
        rememberPage(null);
        if (pageDraftsRef.current[pageId]?.length) applyTree(pageDraftsRef.current[pageId], true);
        return;
      }
      rememberPage(page);
      const loaded = blocksFromLayout(page.draft_layout);
      if (loaded) applyTree(loaded as BlockElement[], true);
      else if (pageDraftsRef.current[pageId]?.length) applyTree(pageDraftsRef.current[pageId], true);
    } catch {
      rememberPage(null);
      if (pageDraftsRef.current[pageId]?.length) applyTree(pageDraftsRef.current[pageId], true);
    }
  };

  const ensureThemePage = async (layout: Record<string, unknown>) => {
    const meta = builderPageMeta(previewPage);
    const current = activePageRef.current;
    // Partial draft save only — never send blank slug/type/titles (gateway preserves them).
    // Skip updated_at stamp: Hostinger gateway does not conflict-check; stale stamps caused
    // needless 409s against Laravel and confused retries after a failed Save.
    if (current && current.slug === meta.slug) {
      return updateThemePageApi(activeStore.id, current.id, {
        draft_layout: layout,
      });
    }
    try {
      const existing = await fetchThemePageApi(activeStore.id, meta.slug);
      if (!existing) throw new Error('page not found');
      return updateThemePageApi(activeStore.id, existing.id, {
        draft_layout: layout,
      });
    } catch {
      const titles = builderPageTitles(previewPage);
      const created = await createThemePageApi(activeStore.id, {
        slug: meta.slug,
        type: meta.type,
        title_en: titles.title_en,
        title_ar: titles.title_ar,
        draft_layout: layout,
      });
      if (meta.type === 'custom') {
        return updateThemePageApi(activeStore.id, created.id, { draft_layout: layout });
      }
      return created;
    }
  };

  blocksRef.current = blocks;
  quietSaveRef.current = () => {
    if (!isApiEnabled()) return;
    const layout = stripHeavyDataUrls({
      blocks: blocksRef.current,
      themeId: currentThemeId,
      seasonalTheme,
      typographySettings,
      mobileMenuIcon,
    });
    void ensureThemePage(layout)
      .then((page) => {
        rememberPage(page);
        setLastSavedTime(new Date().toLocaleTimeString(isAr ? 'ar-SA' : 'en-US'));
        setSaveStatus('saved');
        setHasUnsavedChanges(false);
        // Live preview listeners (coffee hero / chrome) — same store only
        try {
          window.dispatchEvent(new CustomEvent('unityteck-theme-settings', { detail: { storeId: activeStore.id } }));
        } catch {
          /* ignore */
        }
      })
      .catch(() => {
        setSaveStatus('error');
      });
  };

  // Real Database Publish Live Sync
  const handlePublishLive = async () => {
    if (pageBusy) return;
    if (!isApiEnabled()) {
      toast(isAr ? 'واجهة المتجر غير متصلة' : 'Store API is not connected', 'error');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast(
        isAr ? 'تعذر الاتصال. تحقق من الإنترنت ثم حاول مرة أخرى.' : 'Unable to connect. Check your internet and try again.',
        'error',
      );
      return;
    }
    setPageBusy(true);
    const isTransientPublishError = (err: unknown) => {
      const msg = toUserFriendlyError(err, isAr ? 'ar' : 'en').toLowerCase();
      return /unable to connect|took too long|unavailable|offline|try again shortly|تعذر الاتصال|وقتاً طويلاً|غير متاحة|طرفنا/.test(
        msg,
      );
    };
    const publishThemeSettingsResilient = async (settings: Record<string, unknown>) => {
      const fullBody = { theme_id: currentThemeId, settings, publish: true as const };
      try {
        await updateThemeSettingsApi(activeStore.id, fullBody);
        return;
      } catch (firstErr) {
        if (!isTransientPublishError(firstErr)) throw firstErr;
        await new Promise((r) => setTimeout(r, 700));
        try {
          await updateThemeSettingsApi(activeStore.id, fullBody);
          return;
        } catch {
          // Split: save draft body, then lean publish (avoids one huge merge+cache-bust round trip)
          try {
            await updateThemeSettingsApi(activeStore.id, {
              theme_id: currentThemeId,
              settings,
            });
            await updateThemeSettingsApi(activeStore.id, {
              theme_id: currentThemeId,
              publish: true,
            });
            return;
          } catch {
            // Last resort — promote whatever draft already sits on Hostinger
            await updateThemeSettingsApi(activeStore.id, {
              theme_id: currentThemeId,
              publish: true,
            });
          }
        }
      }
    };
    try {
      const full = readAllThemeSettings(activeStore.id, activeStore);
      const annBlock = blocks.find((b) => b.id === 'announcement' || b.type === 'announcement' || b.type === 'announcement_bar');
      const tabsBlock = blocks.find((b) => b.id === 'product_tabs' || b.type === 'product_tabs' || b.type === 'featured_products');
      const sliderBlock = blocks.find(
        (b) =>
          b.id === 'hero_slider' ||
          b.id === 'hero_banners' ||
          b.type === 'hero_slider' ||
          b.type === 'hero_banners' ||
          b.type === 'hero',
      );
      const headerBlock = blocks.find((b) => b.id === 'header' || b.type === 'header' || b.type === 'navbar');

      if (headerBlock?.settings?.headerCustom) {
        full.customHeader = headerBlock.settings.headerCustom;
      }

      const topBarBlock = blocks.find(
        (b) => b.id === 'top_bar' || b.type === 'top_bar',
      );
      if (topBarBlock?.settings?.topBar) {
        const tb = normalizeSouqTopBarSettings({ topBar: topBarBlock.settings.topBar });
        tb.enabled = topBarBlock.visible !== false && tb.enabled;
        (full as any).topBar = tb;
        full.header = {
          ...(full.header || {}),
          hideTopBar: !tb.enabled,
          darkTopBar: tb.darkTopBar,
          hideImportantLinks: tb.hideImportantLinks,
          hideSocial: tb.hideSocialLinks,
        };
        full.announcementBar = {
          ...(full.announcementBar || {}),
          enabled: tb.enabled,
          bgColor: tb.bgColor,
          textColor: tb.textColor,
          desktopVersion: tb.desktopVersion,
          mobileVersion: tb.mobileVersion,
          messages: (tb.messages || []).map((m) => ({
            id: m.id,
            text: m.textEn,
            textEn: m.textEn,
            textAr: m.textAr,
            icon: m.icon,
            link: m.linkUrl,
            active: m.active,
          })),
        };
      }

      if (headerBlock?.settings?.navbar) {
        const nb = ensureSouqNavbarTemplateFilled(headerBlock.settings.navbar);
        nb.enabled = headerBlock.visible !== false && nb.enabled;
        (full as any).navbar = nb;
        full.header = {
          ...(full.header || {}),
          ...navbarToHeaderPatch(nb),
          hideTopBar: (full.header as any)?.hideTopBar,
          darkTopBar: (full.header as any)?.darkTopBar,
          hideImportantLinks: (full.header as any)?.hideImportantLinks,
          hideSocial: (full.header as any)?.hideSocial,
        };
      }

      if (sliderBlock?.settings?.heroSlider) {
        const hs = ensureSouqHeroSliderTemplateFilled(sliderBlock.settings.heroSlider);
        hs.enabled = sliderBlock.visible !== false && hs.enabled;
        (full as any).heroSlider = hs;
      } else if (
        sliderBlock &&
        (activeStore?.id === 'store-souq-default' ||
          activeStore?.slug === 'souq-default' ||
          String(currentThemeId || '').includes('global-foundation'))
      ) {
        const hs = ensureSouqHeroSliderTemplateFilled(sliderBlock.settings || {});
        hs.enabled = sliderBlock.visible !== false && hs.enabled;
        (full as any).heroSlider = hs;
      }

      const catsBlock = blocks.find(
        (b) => b.id === 'featured_categories' || b.type === 'featured_categories',
      );
      if (catsBlock?.settings?.featuredCategories) {
        const fc = ensureSouqFeaturedCategoriesTemplateFilled(
          catsBlock.settings.featuredCategories,
        );
        fc.enabled = catsBlock.visible !== false && fc.enabled;
        (full as any).featuredCategories = fc;
      }

      const topProductsBlock = blocks.find(
        (b) => b.id === 'top_products' || b.type === 'top_products',
      );
      if (topProductsBlock?.settings?.topProducts) {
        const tp = ensureSouqTopProductsTemplateFilled(topProductsBlock.settings.topProducts);
        tp.enabled = topProductsBlock.visible !== false && tp.enabled;
        (full as any).topProducts = tp;
      }

      const upcomingBlock = blocks.find(
        (b) => b.id === 'upcoming_products' || b.type === 'upcoming_products',
      );
      if (upcomingBlock?.settings?.upcomingProducts) {
        const up = ensureSouqUpcomingProductsTemplateFilled(upcomingBlock.settings.upcomingProducts);
        up.enabled = upcomingBlock.visible !== false && up.enabled;
        (full as any).upcomingProducts = up;
      }

      const advancedBlock = blocks.find(
        (b) => b.id === 'advanced_products' || b.type === 'advanced_products',
      );
      if (advancedBlock?.settings?.advancedProducts) {
        const ap = ensureSouqAdvancedProductsTemplateFilled(advancedBlock.settings.advancedProducts);
        ap.enabled = advancedBlock.visible !== false && ap.enabled;
        (full as any).advancedProducts = ap;
      }

      if (!topBarBlock?.settings?.topBar && annBlock) {
        full.announcementBar.enabled = annBlock.visible;
        full.announcementBar.bgColor = annBlock.settings.bgColor;
        full.announcementBar.textColor = annBlock.settings.textColor;
        if (annBlock.settings.textEn) {
          full.announcementBar.messages[0] = {
            id: 'm1',
            text: isAr ? annBlock.settings.textAr : annBlock.settings.textEn,
            link: annBlock.settings.buttonUrl || '#',
            icon: 'Megaphone',
            active: true,
          };
        }
      }

      // Coffee: every hide/close on Layers must flip the matching theme slice.enabled
      // so live storefront matches builder (not only announcement/tabs).
      if (isCoffeeStore) {
        let coffeeSynced = full as unknown as Record<string, unknown>;
        for (const b of blocks) {
          if (!coffeeSettingsKeyForBlock(b)) continue;
          coffeeSynced = setCoffeeSliceEnabled(coffeeSynced, b, b.visible !== false);
        }
        Object.assign(full, coffeeSynced);
      }

      if (tabsBlock) {
        full.tabs.enabled = tabsBlock.visible;
        full.tabs.mainTitle = isAr ? tabsBlock.settings.mainTitleAr : tabsBlock.settings.mainTitleEn;
        full.tabs.subtitle = isAr ? tabsBlock.settings.subtitleAr : tabsBlock.settings.subtitleEn;
        full.tabs.tabsStyle = tabsBlock.settings.tabsStyle || 'buttons';
        full.tabs.displayType = tabsBlock.settings.displayType || 'grid';
        full.tabs.numberOfProducts = tabsBlock.settings.limit || 8;
        (full.tabs as any).cardStyle = tabsBlock.settings.cardStyle || '3d_tilt';
      }

      if (sliderBlock) {
        const banners = Array.isArray(sliderBlock.settings?.heroBanners?.banners)
          ? sliderBlock.settings.heroBanners.banners
          : Array.isArray(sliderBlock.settings?.slides)
            ? sliderBlock.settings.slides
            : [];
        if (banners.length > 0) {
          const mode =
            sliderBlock.settings?.heroBanners?.contentMode === 'image_only'
              || sliderBlock.settings?.contentMode === 'image_only'
              ? 'image_only'
              : (full.heroBanners?.contentMode === 'image_only' ? 'image_only' : 'full');
          full.heroBanners = {
            ...(full.heroBanners || {}),
            // Keep visibility from Layers soft-hide (do not force enabled:true)
            enabled: sliderBlock.visible !== false,
            autoplay: Boolean(sliderBlock.settings?.autoplay ?? sliderBlock.settings?.heroBanners?.autoplay),
            contentMode: mode,
            banners,
          };
        }
      }

      // Save custom fonts / CSS and mobile icon — this store_id only
      const codeToSave = normalizeStoreCustomCode({
        ...siteCustomCode,
        customFontFamily: siteCustomCode.customFontFamily || typographySettings.fontFamily || '',
        customFontUrl: siteCustomCode.customFontUrl || typographySettings.customFontUrl || '',
      });
      full.general.fontFamily = codeToSave.customFontFamily || typographySettings.fontFamily;
      full.general.customFontUrl = codeToSave.customFontUrl || typographySettings.customFontUrl;
      full.general.mobileMenuIcon = mobileMenuIcon;
      full.customCode = codeToSave;

      // Activate published theme for this store
      setStoreTheme(activeStore.id, currentThemeId);
      setStoreHomepageStyle(activeStore.id, seasonalTheme);

      // Write local + await Hostinger theme-settings (coffee hero lives here)
      const safeSettings = stripHeavyDataUrls(full);
      writeAllThemeSettings(activeStore.id, safeSettings, currentThemeId, { syncApi: false });
      await publishThemeSettingsResilient(safeSettings as unknown as Record<string, unknown>);
      applyStoreCustomCodeLive(activeStore.id, codeToSave);

      const layout = stripHeavyDataUrls({
        blocks: blocksForPublish(blocks),
        themeId: currentThemeId,
        seasonalTheme,
        typographySettings,
        mobileMenuIcon,
        customCss: codeToSave.enableCustomCss ? codeToSave.customCss : '',
        customCode: codeToSave,
      });

      let pagePublished = false;
      try {
        let saved: ThemePageRecord;
        try {
          saved = await ensureThemePage(layout);
        } catch (pageErr: any) {
          const msg = String(pageErr?.message || '');
          // Stale stamp — reload page row once then retry
          if (/updated elsewhere|409|conflict/i.test(msg) || isTransientPublishError(pageErr)) {
            activePageRef.current = null;
            saved = await ensureThemePage(layout);
          } else {
            throw pageErr;
          }
        }

        const published = await publishThemePageApi(activeStore.id, saved.id);
        rememberPage(published);
        pagePublished = true;
        const h1Count = countVisibleH1(published.published_layout ?? blocks);
        const seoWarnings = published.seo_warnings ?? [];
        if (h1Count !== 1 || seoWarnings.includes('missing-h1') || seoWarnings.includes('multiple-h1')) {
          toast(
            isAr
              ? 'تحذير: الصفحة تحتاج عنواناً رئيسياً واحداً فقط'
              : 'Warning: this page needs exactly one main heading',
            'info',
          );
        }
      } catch (pageErr: any) {
        // Coffee hero/chrome already persisted via theme-settings — do not fail the whole publish
        if (isCoffeeStore) {
          toast(
            isAr
              ? 'تم حفظ إعدادات الثيم مباشرة. تخطيط الصفحة سيُعاد لاحقاً.'
              : 'Theme settings published live. Page layout will retry on next save.',
            'info',
          );
        } else {
          throw pageErr;
        }
      }

      saveThemeBlocks(activeStore.id, currentThemeId, blocks as any, {
        isPublished: true,
        seasonalTheme,
        typographySettings,
        mobileMenuIcon,
      });
      setLastSavedTime(new Date().toLocaleTimeString(isAr ? 'ar-SA' : 'en-US'));
      setHasUnsavedChanges(false);

      if (pagePublished || isCoffeeStore) {
        toast(
          isAr
            ? 'تم نشر التعديلات وتفعيل الثيم بنجاح على المتجر المباشر!'
            : 'Theme changes and configuration published live!',
          'success',
        );
        if (onPublishSuccess) onPublishSuccess();
      }
    } catch (err: unknown) {
      const friendly = toUserFriendlyError(err, isAr ? 'ar' : 'en');
      toast(isAr ? `تعذر النشر المباشر: ${friendly}` : `Publish failed: ${friendly}`, 'error');
    } finally {
      setPageBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    const codeDraft = normalizeStoreCustomCode({
      ...siteCustomCode,
      customFontFamily: siteCustomCode.customFontFamily || typographySettings.fontFamily || '',
      customFontUrl: siteCustomCode.customFontUrl || typographySettings.customFontUrl || '',
    });
    const layout = {
      blocks,
      themeId: currentThemeId,
      seasonalTheme,
      typographySettings,
      mobileMenuIcon,
      customCss: codeDraft.enableCustomCss ? codeDraft.customCss : '',
      customCode: codeDraft,
    };
    try {
      if (!isApiEnabled()) {
        toast(isAr ? 'واجهة المتجر غير متصلة' : 'Store API is not connected', 'error');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        void import('../../../themes/coffeeRoasters/themeFlow').then((m) => {
          try {
            m.draftAfterSave(blocks, null, false);
          } catch {
            /* ignore */
          }
        });
        toast(
          isAr ? 'تعذر حفظ المسودة. النسخة المحلية باقية.' : 'Draft save failed. The local draft is kept.',
          'error',
        );
        return;
      }
      setPageBusy(true);
      const saved = await ensureThemePage(layout);
      rememberPage(saved);
      saveThemeBlocks(activeStore.id, currentThemeId, blocks as any, {
        isPublished: false,
        seasonalTheme,
        typographySettings,
        mobileMenuIcon,
      });
      setLastSavedTime(new Date().toLocaleTimeString(isAr ? 'ar-SA' : 'en-US'));
      setHasUnsavedChanges(false);
      toast(
        isAr ? 'تم حفظ مسودة التصميم بنجاح' : 'Design draft saved successfully!',
        'success',
      );
    } catch (err: any) {
      toast(
        isAr ? `تعذر حفظ المسودة:${err?.message || 'خطأ غير معروف'}` : `Draft save failed: ${err?.message || 'Unknown error'}`,
        'error',
      );
    } finally {
      setPageBusy(false);
    }
  };

  const openRevisionHistory = async () => {
    setRevisionsOpen((open) => !open);
    if (!isApiEnabled()) {
      setRevisions([]);
      return;
    }
    const meta = builderPageMeta(previewPage);
    setRevisionsBusy(true);
    try {
      let page = activePageRef.current;
      if (!page || page.slug !== meta.slug) {
        page = await fetchThemePageApi(activeStore.id, meta.slug);
        rememberPage(page);
      }
      if (!page) {
        setRevisions([]);
        return;
      }
      const rows = await fetchThemeRevisionsApi(activeStore.id, page.id);
      setRevisions(Array.isArray(rows) ? rows : []);
    } catch {
      setRevisions([]);
    } finally {
      setRevisionsBusy(false);
    }
  };

  const restoreRevision = async (revisionId: string) => {
    if (!isApiEnabled()) return;
    setPageBusy(true);
    try {
      const page = await restoreThemeRevisionApi(activeStore.id, revisionId);
      rememberPage(page);
      const loaded = blocksFromLayout(page.draft_layout);
      if (loaded) applyTree(loaded as BlockElement[], true);
      setRevisionsOpen(false);
      toast(isAr ? 'تمت استعادة النسخة' : 'Revision restored', 'success');
    } catch (err: any) {
      toast(
        isAr ? `تعذرت الاستعادة:${err?.message || 'خطأ غير معروف'}` : `Restore failed: ${err?.message || 'Unknown error'}`,
        'error',
      );
    } finally {
      setPageBusy(false);
    }
  };

  const handleSyncWithLive = useCallback(() => {
    const liveBlocks = syncThemeWithLive(activeStore.id, currentThemeId, activeStore);
    setBlocks(liveBlocks as BlockElement[]);
    setSelectedBlockId(liveBlocks[0]?.id || 'header');
    setHasUnsavedChanges(false);
    toast(
      isAr ? 'تمت مزامنة واستعادة تصميم وأقسام المتجر المباشر بنجاح!' : 'Store design and sections synced successfully with the live storefront!',
      'success',
    );
  }, [activeStore, currentThemeId, isAr, toast]);

  // All 11 Builder Pages Configuration
  const ALL_BUILDER_PAGES: Array<{
    id: PreviewPage;
    icon: React.ComponentType<{ className?: string }>;
    labelAr: string;
    labelEn: string;
    badge?: string;
  }> = [
    { id: 'home', icon: Home, labelAr: 'الرئيسية', labelEn: 'Home Page' },
    { id: 'catalog', icon: LayoutGrid, labelAr: 'صفحة المتجر', labelEn: 'Shop page' },
    { id: 'product', icon: ShoppingBag, labelAr: 'تفاصيل المنتج', labelEn: 'Product Details Page', badge: 'VIP' },
    { id: 'cart', icon: ShoppingCart, labelAr: 'سلة المشتريات', labelEn: 'Shopping Bag / Cart' },
    { id: 'checkout', icon: CreditCard, labelAr: 'الدفع', labelEn: 'Saudi Checkout (ZATCA)', badge: 'SA' },
    { id: 'thankyou', icon: CheckCircle2, labelAr: 'تأكيد الطلب', labelEn: 'Thank you' },
    { id: 'faq', icon: HelpCircle, labelAr: 'الأسئلة الشائعة', labelEn: 'Questions' },
    { id: 'reviews', icon: Star, labelAr: 'التقييمات', labelEn: 'Reviews' },
    { id: 'about', icon: Info, labelAr: 'من نحن', labelEn: 'About' },
    { id: 'contact', icon: Phone, labelAr: 'اتصل بنا', labelEn: 'Contact' },
    { id: '404', icon: Info, labelAr: 'صفحة غير موجودة', labelEn: 'Missing page' },
    { id: 'location', icon: MapPin, labelAr: 'فروع المتجر', labelEn: 'Store Locator' },
    { id: 'track-order', icon: Truck, labelAr: 'تتبع الطلب', labelEn: 'Live Delivery Tracker', badge: 'Live' },
    { id: 'privacy', icon: Lock, labelAr: 'سياسة الخصوصية', labelEn: 'Privacy Policy' },
    { id: 'return', icon: RotateCcw, labelAr: 'سياسة الإرجاع', labelEn: 'Return Policy' },
  ];

  const currentActivePageObj = ALL_BUILDER_PAGES.find((p) => p.id === previewPage) || ALL_BUILDER_PAGES[0];

  const visibleBlocks = useMemo(() => blocks.filter((b) => b.visible), [blocks]);
  const frameBlocks = useMemo(
    () => visibleFrameBlocks(blocks, device),
    [blocks, device],
  );
  const coffeeThemeSettingsForLayers = useMemo(() => {
    if (!isCoffeeStore || !activeStore?.id) return null;
    void coffeeSettingsTick;
    // Same source as coffee canvas preview (includes seed headings like "Shop HiBrew by Category")
    try {
      const resolved = resolveCoffeeThemeSettings(activeStore.id, activeStore);
      return resolved as unknown as Record<string, unknown>;
    } catch {
      return readAllThemeSettings(activeStore.id, activeStore) as unknown as Record<string, unknown>;
    }
  }, [isCoffeeStore, activeStore, coffeeSettingsTick]);
  const framePx = frameWidthPx(device);

  if (!isOpen) return null;

  const builderOverlay = (
    <div
      data-portal="store"
      data-surface="theme-builder"
      data-store-id={activeStore.id}
      className={`fixed inset-0 z-[99999] flex flex-col bg-[color:var(--bg,#e2f4f0)] text-[color:var(--text)] overflow-hidden font-sans ${
        ''
      }`}
      dir={isAr ? 'rtl' : 'ltr'}
      lang={isAr ? 'ar' : 'en'}
      style={{
        fontFamily:
          siteCustomCode.customFontFamily ||
          typographySettings.fontFamily ||
          (isAr ? 'var(--font-ui-ar, var(--font-ui))' : 'var(--font-ui-en, var(--font-ui))'),
      }}
    >
      {builderClosed && (
        <p data-builder-unavailable="1" className="m-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {isAr ? 'منشئ الصفحات غير متاح لهذا المتجر.' : 'The page builder is not available for this store.'}
        </p>
      )}
      {suggestOpen && (
        <ThemeSuggestPanel
          isAr={isAr}
          storeId={activeStore.id}
          pageId={activePageRef.current?.id || ''}
          widgetId={selectedBlock?.id || ''}
          onClose={() => setSuggestOpen(false)}
          onApplied={() => {
            toast(isAr ? 'تم تطبيق الحقول المختارة' : 'Selected fields applied', 'success');
          }}
        />
      )}
      {/* ========================================================
          1. TWO-ROW TOPBAR — stacked rows, no overlap / clickable
          ======================================================== */}
      <header
        data-vb-topbar="on"
        className="px-2 sm:px-3 pt-2 pb-2 bg-white border-b border-slate-200/90 shadow-2xs flex flex-col gap-2 shrink-0 z-[100] relative w-full select-none overflow-visible"
        style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', overflow: 'visible' }}
      >
        {/* Row 1: Branding + primary publish actions */}
        <div
          data-vb-topbar-row="1"
          className="relative z-[1] flex items-center justify-between gap-2 w-full min-w-0 min-h-9 shrink-0 bg-white"
        >
        {/* Left: Branding & All-Pages & Theme Dropdown */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 overflow-visible">
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title={isAr ? 'الرجوع للمتجر' : 'Back to Store'}
            aria-label="Back"
          >
            <ChevronLeft className="w-5 h-5 rtl:rotate-180" />
          </button>

          <div className="hidden xl:flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-xs shadow-indigo-200 shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <div className="truncate max-w-[140px]">
              <span className="font-extrabold text-xs text-slate-900 truncate block">
                {getStoreDisplayName(activeStore, locale)}
              </span>
            </div>
          </div>

          <div className="h-5 w-px bg-slate-200 mx-0.5 hidden xl:block" />

          {/* ALL PAGES SWITCHER DROPDOWN */}
          <div className="relative" ref={pageDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setPageDropdownOpen(!pageDropdownOpen);
                setThemeDropdownOpen(false);
                setSeasonDropdownOpen(false);
                setToolsDropdownOpen(false);
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer shadow-2xs shrink-0 max-w-full overflow-hidden"
              title={isAr ? 'تغيير صفحة المتجر' : 'Switch Store Page'}
            >
              {(() => {
                const PageIcon = currentActivePageObj.icon;
                return <PageIcon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
              })()}
              <span className="truncate min-w-0 max-w-[70px] sm:max-w-[110px] md:max-w-[140px]">
                {isAr ? currentActivePageObj.labelAr : currentActivePageObj.labelEn}
              </span>
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform shrink-0 relative z-[1] ${pageDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {pageDropdownOpen && (
              <div className="absolute top-full mt-2 start-0 w-64 sm:w-72 bg-white rounded-2xl shadow-2xl ring-1 ring-slate-900/10 border border-slate-200/90 p-1.5 z-[130] space-y-0.5 max-h-[75vh] overflow-y-auto animate-in fade-in-50 zoom-in-95 duration-150">
                <div className="px-3 py-1 text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100 mb-1">
                  {isAr ? 'صفحات المتجر' : 'Store Pages'}
                </div>
                {ALL_BUILDER_PAGES.map((p) => {
                  const shortPath =
                    p.id === 'home'
                      ? '/'
                      : p.id === 'catalog'
                        ? '/shop'
                        : p.id === 'track-order'
                          ? '/track-order'
                          : p.id === 'location'
                            ? '/locations'
                            : p.id === 'return'
                              ? '/returns'
                              : p.id === 'privacy'
                                ? '/privacy'
                                : `/${p.id}`;
                  const isActive = previewPage === p.id;
                  const PIcon = p.icon;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPreviewPage(p.id);
                        setPageDropdownOpen(false);
                        void loadPageDraft(p.id);
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-bold text-start flex items-center justify-between transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 font-extrabold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 truncate">
                        <PIcon className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span className="truncate">{isAr ? p.labelAr : p.labelEn}</span>
                        <span className="text-[10px] font-mono font-semibold text-slate-400 shrink-0" dir="ltr">
                          {shortPath}
                        </span>
                      </span>
                      {isActive && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* THEME SELECTOR & ACTIVE STATUS */}
          <div className="relative" ref={themeDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setThemeDropdownOpen(!themeDropdownOpen);
                setPageDropdownOpen(false);
                setSeasonDropdownOpen(false);
                setToolsDropdownOpen(false);
              }}
              className="px-2 sm:px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-950 text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer shadow-2xs shrink-0 max-w-full overflow-hidden"
              title={isAr ? 'اختيار الثيم' : 'Select Theme'}
            >
              <Palette className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="truncate min-w-0 max-w-[72px] sm:max-w-[110px] md:max-w-[140px] lg:max-w-[170px]">
                {themeDisplayLabel}
              </span>
              {isEditingActiveTheme ? (
                <span className="hidden sm:inline-flex items-center text-[9px] leading-none bg-emerald-600 text-white px-1.5 py-0.5 rounded font-bold shrink-0 relative z-[1]">
                  {isAr ? 'نشط' : 'Live'}
                </span>
              ) : (
                <span className="hidden sm:inline-flex items-center text-[9px] leading-none bg-amber-500 text-white px-1.5 py-0.5 rounded font-bold shrink-0 relative z-[1]">
                  {isAr ? 'مسودة' : 'Draft'}
                </span>
              )}
              <ChevronDown className={`w-3 h-3 text-indigo-400 transition-transform shrink-0 ${themeDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {themeDropdownOpen && (
              <div className="absolute top-full mt-2 start-0 w-72 bg-white rounded-2xl shadow-2xl ring-1 ring-slate-900/10 border border-slate-200/90 p-2 z-[130] space-y-1 max-h-[75vh] overflow-y-auto animate-in fade-in-50 zoom-in-95 duration-150">
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                  {isAr ? 'اختر الثيم للتحرير والمعاينة:' : 'Select Theme to Customize:'}
                </div>
                {themes.map((t) => {
                  const isCurrent = t.id === currentThemeId;
                  const isLive = t.id === liveStoreThemeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        if (hasUnsavedChanges) {
                          toast(
                            isAr
                              ? 'احفظ المسودة قبل تغيير النمط'
                              : 'Save the draft before switching theme',
                            'info',
                          );
                          return;
                        }
                        setCurrentThemeId(t.id);
                        setThemeDropdownOpen(false);
                      }}
                      className={`w-full p-2 rounded-xl text-start flex flex-col gap-0.5 transition-colors cursor-pointer ${
                        isCurrent ? 'bg-indigo-50 border border-indigo-200' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                        <span className="truncate">{t.name}</span>
                        {isLive && (
                          <span className="text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold shrink-0">
                            {isAr ? 'النشط بالمتجر' : 'Active Store'}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 truncate">{t.tagline}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

          {/* Row 1 end: Preview / Suggestions / Save / Publish */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewModeOnly(!previewModeOnly)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-2xs shrink-0 ${
                previewModeOnly
                  ? 'bg-amber-500 text-white border-amber-600 shadow-amber-200'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
              title={isAr ? 'معاينة حية للمتجر كزائر حقيقي' : 'Live Store Preview'}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? (previewModeOnly ? 'إنهاء' : 'معاينة') : (previewModeOnly ? 'Exit' : 'Preview')}</span>
            </button>
            <button
              type="button"
              onClick={() => setSuggestOpen((open) => !open)}
              className="hidden md:inline-flex px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shrink-0"
              title={isAr ? 'اقتراحات' : 'Suggestions'}
            >
              <span className="whitespace-nowrap">{isAr ? 'اقتراحات' : 'Suggestions'}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={pageBusy}
              aria-busy={pageBusy}
              className="px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer inline-flex items-center gap-1 shadow-2xs transition-colors shrink-0 disabled:opacity-50"
              title={isAr ? 'حفظ المسودة' : 'Save Draft'}
            >
              <Save className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">{isAr ? 'حفظ' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={handlePublishLive}
              disabled={pageBusy}
              aria-busy={pageBusy}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] shadow-xs shadow-indigo-200 cursor-pointer inline-flex items-center gap-1.5 transition-colors shrink-0 disabled:opacity-50"
              title={isAr ? 'نشر التعديلات للمتجر مباشرة' : 'Publish Live to Store'}
            >
              <Send className="w-3.5 h-3.5 rtl:-scale-x-100" />
              <span className="whitespace-nowrap">{isAr ? 'نشر' : 'Publish'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Device viewport + editor tools — ABOVE Row 1 so Tools dropdown never under Preview/Save */}
        <div
          data-vb-topbar-row="2"
          className="relative z-[5] flex items-center justify-between gap-2 w-full min-w-0 min-h-9 shrink-0 flex-nowrap overflow-x-auto overflow-y-visible pt-0.5 border-t border-slate-100 bg-white"
        >
        {/* Center: Device Viewport & Editor Undo/Redo & Season */}
        <div className="relative flex items-center justify-start gap-1 sm:gap-1.5 shrink-0">
          {/* Device Viewport Switcher (Always accessible on all screen sizes) */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 gap-0.5 shrink-0">
            {[
              { mode: 'desktop' as DeviceMode, icon: <Monitor className="w-3.5 h-3.5" />, label: isAr ? 'حاسوب' : 'Desktop', showClass: 'flex' },
              { mode: 'laptop' as DeviceMode, icon: <Laptop className="w-3.5 h-3.5" />, label: isAr ? 'محمول' : 'Laptop', showClass: 'hidden xl:flex' },
              { mode: 'tablet' as DeviceMode, icon: <Tablet className="w-3.5 h-3.5" />, label: isAr ? 'جهاز لوحي' : 'Tablet', showClass: 'flex' },
              { mode: 'mobile' as DeviceMode, icon: <Smartphone className="w-3.5 h-3.5" />, label: isAr ? 'جوال' : 'Mobile', showClass: 'flex' },
            ].map((d) => (
              <button
                key={d.mode}
                type="button"
                onClick={() => setDevice(d.mode)}
                className={`p-1.5 px-2 rounded-lg text-xs font-semibold items-center gap-1 transition-all cursor-pointer ${d.showClass} ${
                  device === d.mode
                    ? 'bg-white text-indigo-700 shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title={d.label}
              >
                {d.icon}
                <span className="hidden lg:inline text-[11px]">{d.label}</span>
              </button>
            ))}
          </div>

          {/* Undo / Redo / Copy / Paste / Duplicate */}
          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              title={isAr ? 'تراجع' : 'Undo'}
            >
              <Undo2 className="w-3.5 h-3.5 rtl:-scale-x-100" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              title={isAr ? 'إعادة' : 'Redo'}
            >
              <Redo2 className="w-3.5 h-3.5 rtl:-scale-x-100" />
            </button>
            <button
              type="button"
              onClick={() => handleCopyBlock(selectedBlockId)}
              disabled={!selectedBlockId || isFixedChromeBlock(blocks.find((b) => b.id === selectedBlockId))}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              title={isAr ? 'نسخ' : 'Copy'}
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handlePasteBlock}
              disabled={!blockClipboard}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              title={isAr ? 'لصق' : 'Paste'}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => selectedBlockId && handleDuplicateBlock(selectedBlockId)}
              disabled={!selectedBlockId || isFixedChromeBlock(blocks.find((b) => b.id === selectedBlockId))}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              title={isAr ? 'تكرار' : 'Duplicate'}
            >
              <CopyPlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => { void openRevisionHistory(); }}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 cursor-pointer transition-colors"
              title={isAr ? 'سجل النسخ' : 'Revision history'}
              aria-busy={revisionsBusy}
            >
              <Clock className="w-3.5 h-3.5" />
            </button>
          </div>
          {revisionsOpen && (
            <div className="absolute top-full mt-2 start-1/2 -translate-x-1/2 w-64 bg-white rounded-2xl shadow-2xl ring-1 ring-slate-900/10 border border-slate-200 p-2 z-[140] max-h-64 overflow-y-auto">
              <div className="px-2 py-1 text-[10px] font-bold text-slate-500 border-b border-slate-100 mb-1">
                {isAr ? 'سجل النسخ' : 'Revision history'}
              </div>
              {revisionsBusy ? (
                <div className="px-2 py-3 text-xs text-slate-500">{isAr ? 'جار التحميل' : 'Loading'}</div>
              ) : revisions.length === 0 ? (
                <div className="px-2 py-3 text-xs text-slate-500">{isAr ? 'لا توجد نسخ محفوظة' : 'No saved revisions'}</div>
              ) : revisions.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setRestoreTarget(row.id)}
                  className="w-full text-start px-2 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {row.created_at
                    ? new Date(row.created_at).toLocaleString(isAr ? 'ar-SA' : 'en-US')
                    : row.id}
                </button>
              ))}
            </div>
          )}
          {restoreTarget && (
            <div className="absolute top-full mt-2 start-1/2 -translate-x-1/2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-[150]" data-restore-confirm="1">
              <p className="text-xs font-bold text-slate-800 mb-2">
                {isAr ? 'هل تريد استعادة هذه النسخة؟' : 'Restore this revision?'}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="flex-1 rounded-lg bg-slate-900 text-white text-xs font-bold py-1.5"
                  onClick={() => {
                    const id = restoreTarget;
                    setRestoreTarget(null);
                    void restoreRevision(id);
                  }}
                >
                  {isAr ? 'استعادة' : 'Restore'}
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-lg border border-slate-200 text-xs font-bold py-1.5"
                  onClick={() => setRestoreTarget(null)}
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>
          )}

          {/* SEASONAL PRESETS — Flora only. Souq Phase 1 = Default page only (no Eid/Ramadan/Valentine). */}
          {!isSouqFoundationStore && (
          <div className="relative hidden xl:block" ref={seasonDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setSeasonDropdownOpen(!seasonDropdownOpen);
                setPageDropdownOpen(false);
                setThemeDropdownOpen(false);
                setToolsDropdownOpen(false);
              }}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs shrink-0"
              title={isAr ? 'الثيم الموسمي' : 'Seasonal Theme'}
            >
              <span className="flex items-center gap-1.5">
                {seasonalTheme === 'Ramadan' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-amber-500" />
                    <span>{isAr ? 'رمضان' : 'Ramadan'}</span>
                  </>
                ) : seasonalTheme === 'Eid' ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{isAr ? 'العيد' : 'Eid'}</span>
                  </>
                ) : seasonalTheme === 'Valentine' ? (
                  <>
                    <Heart className="w-3.5 h-3.5 text-rose-500" />
                    <span>{isAr ? 'عيد الحب' : 'Valentine'}</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{isAr ? 'الافتراضي' : 'Default'}</span>
                  </>
                )}
              </span>
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform shrink-0 ${seasonDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {seasonDropdownOpen && (
              <div className="absolute top-full mt-2 start-0 w-52 sm:w-56 bg-white rounded-2xl shadow-2xl ring-1 ring-slate-900/10 border border-slate-200/90 p-1.5 z-[130] space-y-0.5 animate-in fade-in-50 zoom-in-95 duration-150">
                {[
                  { id: 'Default' as SeasonalPreset, icon: Zap, iconColor: 'text-indigo-500', labelAr: 'الافتراضي العصري', labelEn: 'Default Emerald' },
                  { id: 'Eid' as SeasonalPreset, icon: Sparkles, iconColor: 'text-emerald-500', labelAr: 'العيد المبارك', labelEn: 'Eid Royal' },
                  { id: 'Ramadan' as SeasonalPreset, icon: Moon, iconColor: 'text-amber-500', labelAr: 'رمضان المبارك', labelEn: 'Ramadan Kareem' },
                  { id: 'Valentine' as SeasonalPreset, icon: Heart, iconColor: 'text-rose-500', labelAr: 'عيد الحب والرومانسية', labelEn: 'Valentine Rose' },
                ].map((s) => {
                  const SIcon = s.icon;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        handleSeasonalChange(s.id);
                        setSeasonDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-xs font-bold text-start flex items-center justify-between cursor-pointer ${
                        seasonalTheme === s.id
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <SIcon className={`w-4 h-4 ${s.iconColor}`} />
                        <span>{isAr ? s.labelAr : s.labelEn}</span>
                      </span>
                      {seasonalTheme === s.id && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>

        {/* Right: Editor tools — nowrap so labels never stack under each other */}
        <div
          data-vb-editor-tools="1"
          className="flex items-center gap-1 sm:gap-1.5 shrink-0 flex-nowrap justify-end max-w-full overflow-x-auto overflow-y-visible"
        >
          {/* Toggle Sidebar Buttons (Accessible across all screens) */}
          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !leftSidebarVisible;
                setLeftSidebarVisible(next);
                if (next && elementorSingleRail) setRightSidebarVisible(false);
                if (screenSize.isMobile || screenSize.isTablet) setRightSidebarVisible(false);
              }}
              className={`p-1.5 px-2 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer ${
                leftSidebarVisible ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              title={isAr ? 'إظهار / إخفاء أقسام الصفحة' : 'Toggle Left Blocks Outline'}
              aria-label={isAr ? 'الأقسام' : 'Blocks'}
              aria-pressed={leftSidebarVisible}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline text-[10px] whitespace-nowrap">{isAr ? 'الأقسام' : 'Blocks'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !rightSidebarVisible;
                setRightSidebarVisible(next);
                if (next && elementorSingleRail) setLeftSidebarVisible(false);
                if (screenSize.isMobile || screenSize.isTablet) setLeftSidebarVisible(false);
              }}
              className={`p-1.5 px-2 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer ${
                rightSidebarVisible ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              title={isAr ? 'إظهار / إخفاء لوحة التعديل' : 'Toggle Right Inspector'}
              aria-label={isAr ? 'العناصر' : 'Inspector'}
              aria-pressed={rightSidebarVisible}
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline text-[10px] whitespace-nowrap">{isAr ? 'العناصر' : 'Inspector'}</span>
            </button>
          </div>

          {/* Sleek 1-Click Bilingual Language Switcher */}
          <button
            type="button"
            onClick={() => handleToggleLanguage(isAr ? 'en' : 'ar')}
            className="px-2 sm:px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0"
            title={isAr ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic'}
            aria-label={isAr ? 'إنجليزي' : 'Arabic'}
          >
            <Globe className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="hidden sm:inline font-extrabold text-[11px] whitespace-nowrap">{isAr ? 'إنجليزي' : 'Arabic'}</span>
          </button>

          {/* Shortcode Generator */}
          <button
            type="button"
            onClick={() => setShowShortcodeModal(true)}
            className="inline-flex px-2.5 py-1.5 rounded-xl text-xs font-bold border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 cursor-pointer items-center gap-1 shadow-2xs transition-colors shrink-0"
            title={isAr ? 'توليد ونسخ كود قصير للمنتجات' : 'Generate & Copy Product Shortcodes'}
            aria-label={isAr ? 'الأكواد' : 'Shortcodes'}
          >
            <Code className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">{isAr ? 'الأكواد' : 'Shortcodes'}</span>
          </button>

          {/* Tools — menu portals to document.body so Preview/Save never cover it */}
          <div className="relative shrink-0">
            <button
              ref={toolsButtonRef}
              type="button"
              onClick={() => {
                setToolsDropdownOpen((open) => !open);
                setPageDropdownOpen(false);
                setThemeDropdownOpen(false);
                setSeasonDropdownOpen(false);
              }}
              className="px-2 sm:px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shadow-2xs shrink-0 inline-flex items-center gap-1"
              title={isAr ? 'أدوات العرض والخيارات' : 'View Tools & Options'}
              aria-label={isAr ? 'الأدوات' : 'Tools'}
              aria-expanded={toolsDropdownOpen}
              aria-haspopup="menu"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span className="hidden sm:inline text-[11px] font-bold whitespace-nowrap">{isAr ? 'الأدوات' : 'Tools'}</span>
            </button>

            <FloatingPopover
              open={toolsDropdownOpen}
              anchorRef={toolsButtonRef}
              onClose={() => setToolsDropdownOpen(false)}
              width={288}
              align="end"
              preferBelow
              estimatedHeight={360}
              className="rounded-2xl shadow-2xl ring-1 ring-slate-900/10 border border-slate-200/90 bg-white p-3 space-y-2.5 text-xs"
            >
              <div data-vb-tools-menu="1" className="space-y-2.5" role="menu">
                <div className="px-1 py-0.5 text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                  {isAr ? 'إعدادات وأدوات المحرر' : 'Editor Tools & Settings'}
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="font-bold text-slate-700">{isAr ? 'خلفية مساحة العمل' : 'Canvas Theme'}</span>
                  <button
                    type="button"
                    onClick={() => setCanvasDarkMode(!canvasDarkMode)}
                    className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer transition-colors"
                    title={
                      canvasDarkMode
                        ? isAr
                          ? 'التبديل إلى الوضع الفاتح'
                          : 'Switch to Light'
                        : isAr
                          ? 'التبديل إلى الوضع الداكن'
                          : 'Switch to Dark'
                    }
                    aria-label={isAr ? 'خلفية مساحة العمل' : 'Canvas Theme'}
                  >
                    {canvasDarkMode ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {!isSouqFoundationStore && (
                <div className="py-1 border-b border-slate-100 space-y-1.5">
                  <span className="font-bold text-slate-700 block">{isAr ? 'الثيم الموسمي:' : 'Seasonal Theme:'}</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'Default' as SeasonalPreset, icon: Zap, label: isAr ? 'الافتراضي' : 'Default' },
                      { id: 'Eid' as SeasonalPreset, icon: Sparkles, label: isAr ? 'العيد' : 'Eid' },
                      { id: 'Ramadan' as SeasonalPreset, icon: Moon, label: isAr ? 'رمضان' : 'Ramadan' },
                      { id: 'Valentine' as SeasonalPreset, icon: Heart, label: isAr ? 'الحب' : 'Valentine' },
                    ].map((s) => {
                      const Icon = s.icon;
                      const isSel = seasonalTheme === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            handleSeasonalChange(s.id);
                            setToolsDropdownOpen(false);
                          }}
                          className={`p-1.5 px-2 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                            isSel ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-100'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="truncate">{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                )}

                <div className="pt-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowShortcodeModal(true);
                      setToolsDropdownOpen(false);
                    }}
                    className="w-full py-2 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <Code className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{isAr ? 'مولد الأكواد المختصرة' : 'Product Shortcodes'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180 text-emerald-600" />
                  </button>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSiteCodePanelOpen(true);
                      setToolsDropdownOpen(false);
                    }}
                    className="w-full py-2 px-2.5 rounded-xl font-bold text-xs flex items-center justify-between cursor-pointer transition-colors"
                    style={{
                      background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                      color: 'var(--text)',
                    }}
                  >
                    <span className="flex items-center gap-1.5">
                      <Type className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>{isAr ? 'خط مخصص وتنسيقات مخصصة' : 'Custom Font & Custom CSS'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" style={{ color: 'var(--accent)' }} />
                  </button>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleResetAllBlocksToDefault();
                      setToolsDropdownOpen(false);
                    }}
                    className="w-full py-2 px-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-xs flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <RotateCcw className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">{isAr ? 'استعادة كافة أقسام المتجر (24 قسماً)' : 'Restore All Store Sections (24)'}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180 text-indigo-600 shrink-0" />
                  </button>
                </div>

                {lastSavedTime && (
                  <div className="text-[10px] text-slate-400 text-center font-mono pt-1 flex items-center justify-center gap-1 border-t border-slate-100">
                    <Check className="w-3 h-3 text-emerald-500" />
                    <span>{isAr ? `حفظ تلقائي:${lastSavedTime}` : `Auto-saved: ${lastSavedTime}`}</span>
                  </div>
                )}
              </div>
            </FloatingPopover>
          </div>
        </div>
        </div>

        {/* Row 3: PowerPoint-style ribbon — Align + Global/Top Bar style (Souq Phase 1) */}
        {isSouqFoundationStore && isTopBarSelected && selectedTopBarSettings && !previewModeOnly && (
          <div
            data-vb-topbar-row="align"
            className="relative z-[4] flex flex-col gap-1.5 w-full min-w-0 shrink-0 pt-1 border-t border-emerald-100 bg-emerald-50/40"
            role="toolbar"
            aria-label={isAr ? 'أدوات الشريط العلوي' : 'Top Bar ribbon tools'}
          >
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full min-w-0">
              {/* Scope: Top Bar (this section) vs Global (whole store) */}
              <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-xl border border-emerald-200 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setRibbonStyleScope('topbar');
                    setTopBarFocusSection('style');
                    setRightSidebarVisible(true);
                    if (elementorSingleRail) setLeftSidebarVisible(false);
                  }}
                  className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                    ribbonStyleScope === 'topbar'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-emerald-50'
                  }`}
                  aria-pressed={ribbonStyleScope === 'topbar'}
                  title={
                    isAr
                      ? 'ألوان وخط الشريط العلوي فقط'
                      : 'Top Bar only — bg / text / icon / button'
                  }
                >
                  {isAr ? 'الشريط فقط' : 'Top Bar'}
                </button>
                <button
                  type="button"
                  onClick={() => setRibbonStyleScope('global')}
                  className={`px-2 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                    ribbonStyleScope === 'global'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-indigo-50'
                  }`}
                  aria-pressed={ribbonStyleScope === 'global'}
                  title={
                    isAr
                      ? 'ألوان وخطوط المتجر الشاملة (كل الأقسام)'
                      : 'Global store colors & fonts (all sections)'
                  }
                >
                  {isAr ? 'شامل' : 'Global'}
                </button>
              </div>

              <span className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-800/80 px-1 shrink-0">
                {isAr ? 'محاذاة' : 'Align'}
              </span>
              <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-xl border border-emerald-200 shrink-0">
                {(
                  [
                    { id: 'start' as const, icon: AlignLeft, labelAr: 'بداية', labelEn: 'Start' },
                    { id: 'center' as const, icon: AlignCenter, labelAr: 'وسط', labelEn: 'Center' },
                    { id: 'end' as const, icon: AlignRight, labelAr: 'نهاية', labelEn: 'End' },
                  ] as const
                ).map((a) => {
                  const Icon = a.icon;
                  const active = (selectedTopBarSettings.textAlign || 'center') === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => patchSelectedTopBar({ textAlign: a.id })}
                      className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
                      }`}
                      title={isAr ? a.labelAr : a.labelEn}
                      aria-label={isAr ? a.labelAr : a.labelEn}
                      aria-pressed={active}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              <span className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-800/80 px-1 shrink-0">
                {isAr ? 'العرض' : 'Width'}
              </span>
              <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-xl border border-emerald-200 shrink-0">
                {(
                  [
                    { id: 'boxed' as const, labelAr: 'محدود', labelEn: 'Boxed' },
                    { id: 'full' as const, labelAr: 'كامل', labelEn: 'Full' },
                  ] as const
                ).map((w) => {
                  const active = (selectedTopBarSettings.contentWidth || 'boxed') === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => patchSelectedTopBar({ contentWidth: w.id })}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
                      }`}
                      aria-pressed={active}
                    >
                      {isAr ? w.labelAr : w.labelEn}
                    </button>
                  );
                })}
              </div>

              <div className="h-5 w-px bg-emerald-200 hidden sm:block shrink-0" />

              {/* Single-select layers (one at a time) — not multi-toggle */}
              <span className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-800/80 px-1 shrink-0">
                {isAr ? 'طبقة' : 'Layer'}
              </span>
              <div
                className="flex items-center gap-0.5 bg-white p-0.5 rounded-xl border border-emerald-200 shrink-0 flex-wrap"
                role="radiogroup"
                aria-label={isAr ? 'طبقة الشريط العلوي' : 'Top Bar layer'}
              >
                {(
                  [
                    {
                      region: 'utility' as const,
                      section: 'utility' as const,
                      labelAr: 'الخدمات',
                      labelEn: 'Utility',
                    },
                    {
                      region: 'messages' as const,
                      section: 'messages' as const,
                      labelAr: 'العروض',
                      labelEn: 'Promo',
                    },
                    {
                      region: 'cta' as const,
                      section: 'more' as const,
                      labelAr: 'الزر',
                      labelEn: 'CTA',
                    },
                  ] as const
                ).map((layer) => {
                  const active =
                    topBarCanvasFocusRegion === layer.region ||
                    topBarFocusSection === layer.section;
                  return (
                    <button
                      key={layer.region}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleTopBarSelectRegion(layer.region)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-500 hover:bg-emerald-50'
                      }`}
                    >
                      {isAr ? layer.labelAr : layer.labelEn}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-0.5 shrink-0" title={isAr ? 'إظهار / إخفاء' : 'Show / hide'}>
                <button
                  type="button"
                  onClick={() =>
                    patchSelectedTopBar({ showUtilityBar: !selectedTopBarSettings.showUtilityBar })
                  }
                  className={`p-1 rounded-lg cursor-pointer ${
                    selectedTopBarSettings.showUtilityBar ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                  aria-label={isAr ? 'إظهار الخدمات' : 'Toggle utility'}
                >
                  {selectedTopBarSettings.showUtilityBar ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const msgs = selectedTopBarSettings.messages || [];
                    const anyOn = msgs.some((m) => m.active);
                    patchSelectedTopBar({
                      messages: msgs.map((m) => ({ ...m, active: !anyOn })),
                    });
                  }}
                  className={`p-1 rounded-lg cursor-pointer ${
                    (selectedTopBarSettings.messages || []).some((m) => m.active)
                      ? 'text-emerald-700'
                      : 'text-slate-400'
                  }`}
                  aria-label={isAr ? 'إظهار العروض' : 'Toggle promo'}
                >
                  {(selectedTopBarSettings.messages || []).some((m) => m.active) ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    patchSelectedTopBar({ showButton: !selectedTopBarSettings.showButton })
                  }
                  className={`p-1 rounded-lg cursor-pointer ${
                    selectedTopBarSettings.showButton ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                  aria-label={isAr ? 'إظهار الزر' : 'Toggle CTA'}
                >
                  {selectedTopBarSettings.showButton ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setTopBarFocusMode((v) => !v)}
                className={`ms-auto px-2 py-1 rounded-xl text-[10px] font-extrabold border transition-all cursor-pointer shrink-0 inline-flex items-center gap-1 ${
                  topBarFocusMode
                    ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                    : 'bg-white text-slate-600 border-emerald-200 hover:bg-emerald-50'
                }`}
                aria-pressed={topBarFocusMode}
                title={
                  isAr
                    ? 'إظهار العنصر المحدد فقط (تعتيم الباقي)'
                    : 'Focus selected — dim other Top Bar regions'
                }
              >
                <Maximize2 className="w-3 h-3" />
                <span>{isAr ? 'تركيز المحدد' : 'Focus selected'}</span>
              </button>
            </div>

            {/* Style row: Top Bar specific OR Global store tokens */}
            <div
              data-vb-topbar-row="style"
              className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full min-w-0 pb-0.5"
            >
              {ribbonStyleScope === 'topbar' ? (
                <>
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-800/80 px-1 shrink-0 inline-flex items-center gap-1">
                    <Palette className="w-3 h-3" />
                    {topBarCanvasFocusRegion === 'utility'
                      ? isAr
                        ? 'ألوان الخدمات'
                        : 'Utility colors'
                      : topBarCanvasFocusRegion === 'cta'
                        ? isAr
                          ? 'ألوان الزر'
                          : 'CTA colors'
                        : isAr
                          ? 'ألوان العروض'
                          : 'Promo colors'}
                  </span>
                  {topBarCanvasFocusRegion === 'utility' ? (
                    <>
                      {(
                        [
                          {
                            key: 'utilityBgColor' as const,
                            labelAr: 'خلفية',
                            labelEn: 'BG',
                            value: selectedTopBarSettings.utilityBgColor || '#0b1120',
                          },
                          {
                            key: 'utilityTextColor' as const,
                            labelAr: 'نص',
                            labelEn: 'Text',
                            value: selectedTopBarSettings.utilityTextColor || '#f8fafc',
                          },
                        ] as const
                      ).map((c) => (
                        <label
                          key={c.key}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-white border border-emerald-200 text-[10px] font-bold text-slate-700 cursor-pointer shrink-0"
                          title={isAr ? c.labelAr : c.labelEn}
                        >
                          <span>{isAr ? c.labelAr : c.labelEn}</span>
                          <input
                            type="color"
                            value={/^#[0-9A-Fa-f]{6}$/.test(c.value) ? c.value : '#0b1120'}
                            onChange={(e) => {
                              patchSelectedTopBar({ [c.key]: e.target.value });
                              setTopBarFocusSection('utility');
                            }}
                            className="w-6 h-6 rounded border-0 p-0 cursor-pointer bg-transparent"
                            aria-label={isAr ? c.labelAr : c.labelEn}
                          />
                        </label>
                      ))}
                    </>
                  ) : topBarCanvasFocusRegion === 'cta' ? (
                    <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-xl border border-emerald-200 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          patchSelectedTopBar({ buttonStyle: 'filled', showButton: true });
                          setTopBarFocusSection('more');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                          (selectedTopBarSettings.buttonStyle || 'filled') === 'filled'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600 hover:bg-emerald-50'
                        }`}
                        aria-pressed={(selectedTopBarSettings.buttonStyle || 'filled') === 'filled'}
                      >
                        {isAr ? 'زر ممتلئ' : 'Btn fill'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          patchSelectedTopBar({ buttonStyle: 'outline', showButton: true });
                          setTopBarFocusSection('more');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                          selectedTopBarSettings.buttonStyle === 'outline'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600 hover:bg-emerald-50'
                        }`}
                        aria-pressed={selectedTopBarSettings.buttonStyle === 'outline'}
                      >
                        {isAr ? 'زر إطار' : 'Btn outline'}
                      </button>
                    </div>
                  ) : (
                    <>
                      {(
                        [
                          {
                            key: 'bgColor' as const,
                            labelAr: 'خلفية',
                            labelEn: 'BG',
                            value: selectedTopBarSettings.bgColor || '#0f766e',
                          },
                          {
                            key: 'textColor' as const,
                            labelAr: 'نص',
                            labelEn: 'Text',
                            value: selectedTopBarSettings.textColor || '#ffffff',
                          },
                          {
                            key: 'iconColor' as const,
                            labelAr: 'أيقونة',
                            labelEn: 'Icon',
                            value: selectedTopBarSettings.iconColor || '#fde68a',
                          },
                        ] as const
                      ).map((c) => (
                        <label
                          key={c.key}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-white border border-emerald-200 text-[10px] font-bold text-slate-700 cursor-pointer shrink-0"
                          title={isAr ? c.labelAr : c.labelEn}
                        >
                          <span>{isAr ? c.labelAr : c.labelEn}</span>
                          <input
                            type="color"
                            value={/^#[0-9A-Fa-f]{6}$/.test(c.value) ? c.value : '#0f766e'}
                            onChange={(e) => {
                              patchSelectedTopBar({ [c.key]: e.target.value });
                              setTopBarFocusSection('messages');
                              handleTopBarSelectRegion('messages');
                            }}
                            className="w-6 h-6 rounded border-0 p-0 cursor-pointer bg-transparent"
                            aria-label={isAr ? c.labelAr : c.labelEn}
                          />
                        </label>
                      ))}
                      <label className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-white border border-emerald-200 text-[10px] font-bold text-slate-700 shrink-0">
                        <Type className="w-3 h-3 text-emerald-700" />
                        <span>{isAr ? 'حجم' : 'Size'}</span>
                        <input
                          type="number"
                          min={11}
                          max={22}
                          value={Number(selectedTopBarSettings.fontSizePx) || 14}
                          onChange={(e) => {
                            const n = Math.min(22, Math.max(11, Number(e.target.value) || 14));
                            patchSelectedTopBar({ fontSizePx: n });
                            setTopBarFocusSection('style');
                          }}
                          className="w-10 text-[10px] font-bold border border-slate-200 rounded px-1 py-0.5"
                          aria-label={isAr ? 'حجم خط الشريط' : 'Top Bar font size'}
                        />
                      </label>
                    </>
                  )}
                </>
              ) : (
                <>
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-indigo-800/80 px-1 shrink-0 inline-flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    {isAr ? 'شامل للمتجر' : 'Store global'}
                  </span>
                  {(
                    [
                      {
                        key: 'primaryColor' as const,
                        labelAr: 'أساسي',
                        labelEn: 'Primary',
                        value: globalRibbonSnap.primaryColor,
                      },
                      {
                        key: 'accentColor' as const,
                        labelAr: 'تمييز',
                        labelEn: 'Accent',
                        value: globalRibbonSnap.accentColor,
                      },
                      {
                        key: 'buttonBgColor' as const,
                        labelAr: 'زر',
                        labelEn: 'Button',
                        value: globalRibbonSnap.buttonBgColor,
                      },
                      {
                        key: 'iconColor' as const,
                        labelAr: 'أيقونة',
                        labelEn: 'Icon',
                        value: globalRibbonSnap.iconColor,
                      },
                      {
                        key: 'mainTextColor' as const,
                        labelAr: 'نص',
                        labelEn: 'Text',
                        value: globalRibbonSnap.mainTextColor,
                      },
                    ] as const
                  ).map((c) => (
                    <label
                      key={c.key}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-white border border-indigo-200 text-[10px] font-bold text-slate-700 cursor-pointer shrink-0"
                      title={isAr ? c.labelAr : c.labelEn}
                    >
                      <span>{isAr ? c.labelAr : c.labelEn}</span>
                      <input
                        type="color"
                        value={/^#[0-9A-Fa-f]{6}$/.test(c.value) ? c.value : '#0f766e'}
                        onChange={(e) => patchGlobalRibbon({ [c.key]: e.target.value })}
                        className="w-6 h-6 rounded border-0 p-0 cursor-pointer bg-transparent"
                        aria-label={isAr ? c.labelAr : c.labelEn}
                      />
                    </label>
                  ))}
                  <label className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-white border border-indigo-200 text-[10px] font-bold text-slate-700 shrink-0">
                    <Type className="w-3 h-3 text-indigo-700" />
                    <span>{isAr ? 'قاعدة' : 'Base'}</span>
                    <input
                      type="number"
                      min={12}
                      max={20}
                      value={globalRibbonSnap.baseFontSize}
                      onChange={(e) => {
                        const n = Math.min(20, Math.max(12, Number(e.target.value) || 16));
                        patchGlobalRibbon({ baseFontSize: n });
                      }}
                      className="w-10 text-[10px] font-bold border border-slate-200 rounded px-1 py-0.5"
                      aria-label={isAr ? 'حجم الخط الشامل' : 'Global base font size'}
                    />
                  </label>
                  <span className="text-[9px] font-semibold text-slate-500 max-w-[220px] leading-tight hidden md:inline">
                    {isAr
                      ? 'الشامل = كل الأقسام · الشريط فقط = هذا العنصر'
                      : 'Global = all sections · Top Bar = this strip only'}
                  </span>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ── Connected Workspace Bar in Builder ── */}
      <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200">
        <ConnectedWorkspaceBanner page="builder" compact={true} />
      </div>

      {/* Live Preview Notification Banner */}
      {previewModeOnly && (
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-white px-4 py-2 flex items-center justify-between text-xs font-bold shadow-md z-[90] animate-in fade-in">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4" />
            <span>{isAr ? 'وضع المعاينة الحية المباشرة — تصفح المتجر بكامل ميزاته كما يراه العملاء' : 'Live Store Preview Mode — Experience your store as customers see it'}</span>
          </div>
          <button
            type="button"
            onClick={() => setPreviewModeOnly(false)}
            className="px-3 py-1 bg-white text-amber-900 rounded-lg hover:bg-amber-50 cursor-pointer shadow-xs font-extrabold text-xs transition-all hover:scale-105"
          >
            {isAr ? 'إنهاء المعاينة والعودة للتعديل' : 'Exit Preview & Return to Editor'}
          </button>
        </div>
      )}

      {/* ========================================================
          2. THREE-PANEL ELEMENTOR WORKSPACE WITH MOUSE RESIZING
          ======================================================== */}
      <div className="vb-workspace flex-1 flex overflow-hidden min-h-0 relative z-0">
        {/* ========================================================
            LEFT SIDEBAR: BLOCKS & LAYOUT OUTLINE (RESIZABLE & DRAWER)
            ======================================================== */}
        {leftRailOpen ? (
          <>
            {/* Mobile / Tablet Backdrop Overlay */}
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 lg:hidden animate-in fade-in duration-200"
              onClick={() => setLeftSidebarVisible(false)}
            />
            <aside
              style={{
                width: screenSize.isMobile ? '88vw' : `${Math.min(leftSidebarWidth, 400)}px`,
                maxWidth: '420px',
              }}
              className={builderRailAsideClass(true)}
            >
              {/* Drawer Mobile Top Close Header */}
              <div className="lg:hidden flex items-center justify-between p-3 border-b border-slate-200 bg-slate-50 shrink-0">
                <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-600" />
                  <span>{isAr ? 'أقسام وطبقات الصفحة' : 'Page Blocks & Layers'}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700 font-mono">
                    {blocks.length}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setLeftSidebarVisible(false)}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Header Tabs: Widgets Library vs Layers Outline */}
            <div className="p-2 border-b border-slate-200 bg-slate-50 flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setLeftTab('layers')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  leftTab === 'layers'
                    ? 'bg-white text-indigo-700 shadow-2xs font-black'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{isAr ? 'الطبقات' : 'Layers'}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 font-mono">
                  {blocks.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setLeftTab('widgets')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  leftTab === 'widgets'
                    ? 'bg-white text-indigo-700 shadow-2xs font-black'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isAr ? 'العناصر' : 'Widgets'}</span>
              </button>
            </div>

            {/* TAB CONTENT */}
            {leftTab === 'widgets' ? (
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                {activeStore?.id === 'store-souq-default' || activeStore?.slug === 'souq-default' ? (
                  <div className="p-4 space-y-2 text-center">
                    <p className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                      {isAr
                        ? 'القالب الافتراضي — الشريط العلوي كامل'
                        : 'Default template — full Top Bar'}
                    </p>
                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                      {isAr
                        ? 'كل طبقات الشريط العلوي جاهزة في «الطبقات» — عدّل الرسائل والروابط والألوان والزر في أي وقت.'
                        : 'All Top Bar layers are ready under Layers — edit messages, links, colors, and CTA anytime.'}
                    </p>
                  </div>
                ) : (
                  <BuilderWidgetLibrary onAddWidget={handleAddWidget} isAr={isAr} isCoffee={isCoffeeStore} />
                )}
              </div>
            ) : (
              <>
                {/* Blocks List */}
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1.5">
                  {blocks.map((b, idx) => {
                    const isSelected = selectedBlockId === b.id;
                    const BIcon = getBlockIcon(b.type);
                    const isHeaderBlock = b.type === 'header' || b.id === 'header';
                    const isTopBarBlock =
                      b.type === 'top_bar' ||
                      b.id === 'top_bar' ||
                      b.type === 'announcement' ||
                      b.type === 'announcement_bar';
                    const isChromeFixed = isFixedChromeBlock(b);
                    return (
                      <div key={b.id} className="space-y-1">
                        <div
                          draggable={!isChromeFixed}
                          onDragStart={(e) => handleDragStart(e, idx)}
                          onDragOver={(e) => handleDragOver(e, idx)}
                          onDrop={(e) => handleDrop(e, idx)}
                          onClick={() => {
                            handleSelectBlock(b.id);
                            if (isHeaderBlock) setHeaderSubElement('general');
                            if (isTopBarBlock) {
                              setTopBarFocusSection('design');
                              setRightSidebarVisible(true);
                            }
                          }}
                          className={`group p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'border-indigo-600 bg-indigo-50/80 text-indigo-950 shadow-xs font-bold'
                              : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                          } ${!b.visible ? 'opacity-50' : ''} ${isChromeFixed ? 'ring-1 ring-[color:var(--accent)]/30' : ''}`}
                          title={
                            [
                              isCoffeeStore
                                ? coffeeLayerTitle(b, isAr, coffeeThemeSettingsForLayers)
                                : isAr
                                  ? b.titleAr
                                  : b.titleEn,
                              isChromeFixed
                                ? isAr
                                  ? 'عنصر ثابت — يمكن التعديل فقط'
                                  : 'Fixed chrome — edit only'
                                : !b.visible
                                  ? isAr
                                    ? 'مخفي — اضغط العين للاستعادة'
                                    : 'Hidden — click eye to restore'
                                  : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          }
                        >
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            {(isHeaderBlock || isTopBarBlock) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isTopBarBlock) setTopBarLayerExpanded(!topBarLayerExpanded);
                                  else setHeaderLayerExpanded(!headerLayerExpanded);
                                }}
                                className="p-0.5 hover:bg-indigo-100 rounded text-indigo-700 cursor-pointer shrink-0"
                                title={
                                  (isTopBarBlock ? topBarLayerExpanded : headerLayerExpanded)
                                    ? isAr
                                      ? 'طي'
                                      : 'Collapse'
                                    : isAr
                                      ? 'توسيع'
                                      : 'Expand'
                                }
                              >
                                <ChevronDown
                                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                    (isTopBarBlock ? topBarLayerExpanded : headerLayerExpanded)
                                      ? 'rotate-0'
                                      : '-rotate-90'
                                  }`}
                                />
                              </button>
                            )}
                            {isChromeFixed ? (
                              <span
                                className="w-3.5 h-3.5 text-[color:var(--accent)] shrink-0 flex items-center justify-center text-[9px] font-black"
                                aria-hidden
                              >
                                ⌖
                              </span>
                            ) : (
                              <GripVertical className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 cursor-grab shrink-0" />
                            )}
                            <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                              <BIcon className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs font-medium leading-snug break-words whitespace-normal min-w-0">
                              {isCoffeeStore
                                ? coffeeLayerTitle(b, isAr, coffeeThemeSettingsForLayers)
                                : isAr
                                  ? b.titleAr
                                  : b.titleEn}
                            </span>
                            {isChromeFixed && (
                              <span className="text-[9px] font-bold text-[color:var(--muted)] shrink-0">
                                {isAr ? 'ثابت' : 'Fixed'}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-0.5 opacity-100 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleBlockVisibility(b.id);
                              }}
                              className="p-1 hover:bg-slate-200 rounded text-slate-500 cursor-pointer"
                              title={
                                b.visible
                                  ? isAr
                                    ? 'إخفاء'
                                    : 'Hide'
                                  : isAr
                                    ? 'استعادة / إظهار'
                                    : 'Restore / Show'
                              }
                            >
                              {b.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-rose-500" />}
                            </button>
                            {!isChromeFixed && b.visible && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyBlock(b.id);
                                }}
                                className="p-1 hover:bg-indigo-100 hover:text-indigo-700 rounded text-indigo-600 cursor-pointer"
                                title={isAr ? 'نسخ' : 'Copy'}
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            )}
                            {!isChromeFixed && b.visible && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDuplicateBlock(b.id);
                                }}
                                className="p-1 hover:bg-indigo-100 hover:text-indigo-700 rounded text-indigo-600 cursor-pointer"
                                title={isAr ? 'تكرار' : 'Duplicate'}
                              >
                                <CopyPlus className="w-3 h-3" />
                              </button>
                            )}
                            {!isChromeFixed && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!b.visible) {
                                    handleToggleBlockVisibility(b.id);
                                    return;
                                  }
                                  handleDeleteBlock(b.id);
                                }}
                                className="p-1 hover:bg-rose-100 hover:text-rose-600 rounded text-slate-400 cursor-pointer"
                                title={
                                  b.visible
                                    ? isAr
                                      ? 'إخفاء القسم (يمكن الاستعادة)'
                                      : 'Hide section (can restore)'
                                    : isAr
                                      ? 'استعادة القسم'
                                      : 'Restore section'
                                }
                              >
                                {b.visible ? <Trash2 className="w-3 h-3" /> : <Eye className="w-3 h-3 text-emerald-600" />}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Nested Header Sub-Elements Tree */}
                        {isHeaderBlock && headerLayerExpanded && (
                          <div className="ms-4 ps-2 border-s-2 border-indigo-200 space-y-1 py-0.5">
                            {[
                              { id: 'announcement' as const, labelAr: '📢 شريط الإعلانات', labelEn: '📢 Top Bar', icon: Megaphone },
                              { id: 'logo' as const, labelAr: '👑 شعار المتجر', labelEn: '👑 Logo & Brand', icon: Crown },
                              { id: 'navigation' as const, labelAr: '🧭 القائمة الرئيسية', labelEn: '🧭 Navigation', icon: Menu },
                              { id: 'actions' as const, labelAr: '🛒 الأيقونات والسلة', labelEn: '🛒 Actions & Cart', icon: ShoppingBag },
                              { id: 'language' as const, labelAr: '🌐 تبديل اللغة', labelEn: '🌐 Language', icon: Globe },
                              { id: 'general' as const, labelAr: '⚙️ حاوية الترويسة', labelEn: '⚙️ Header Container', icon: Sliders },
                            ].map((sub) => {
                              const SubIcon = sub.icon;
                              const isSubSelected = isSelected && headerSubElement === sub.id;
                              return (
                                <div
                                  key={sub.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectBlock(b.id);
                                    setHeaderSubElement(sub.id);
                                  }}
                                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-2 transition-all cursor-pointer ${
                                    isSubSelected
                                      ? 'bg-indigo-600 text-white shadow-xs font-extrabold'
                                      : 'hover:bg-indigo-50 text-slate-600 hover:text-indigo-950'
                                  }`}
                                >
                                  <SubIcon className={`w-3.5 h-3.5 shrink-0 ${isSubSelected ? 'text-amber-300' : 'text-slate-400'}`} />
                                  <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Top Bar Default template — full editable sub-layers (nothing hidden) */}
                        {isTopBarBlock && topBarLayerExpanded && (
                          <div className="ms-4 ps-2 border-s-2 border-emerald-200 space-y-1 py-0.5">
                            {[
                              { id: 'design' as const, labelAr: 'التصميم والتفعيل', labelEn: 'Design & Enable', icon: Layout },
                              { id: 'messages' as const, labelAr: 'رسائل العروض', labelEn: 'Promo Messages', icon: Megaphone },
                              { id: 'utility' as const, labelAr: 'الخدمات والروابط', labelEn: 'Utility & Links', icon: Globe },
                              { id: 'style' as const, labelAr: 'الألوان والخط', labelEn: 'Colors & Type', icon: Sparkles },
                              { id: 'motion' as const, labelAr: 'الحركة والعدّاد', labelEn: 'Motion & Countdown', icon: Clock },
                              { id: 'more' as const, labelAr: 'الزر والمزيد', labelEn: 'CTA & More', icon: Sliders },
                            ].map((sub) => {
                              const SubIcon = sub.icon;
                              const isSubSelected = isSelected && topBarFocusSection === sub.id;
                              return (
                                <div
                                  key={sub.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectBlock(b.id);
                                    setTopBarFocusSection(sub.id);
                                    setRightSidebarVisible(true);
                                    if (elementorSingleRail) setLeftSidebarVisible(false);
                                    setActiveTab('content');
                                  }}
                                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-2 transition-all cursor-pointer ${
                                    isSubSelected
                                      ? 'bg-emerald-600 text-white shadow-xs font-extrabold'
                                      : 'hover:bg-emerald-50 text-slate-600 hover:text-emerald-950'
                                  }`}
                                >
                                  <SubIcon
                                    className={`w-3.5 h-3.5 shrink-0 ${isSubSelected ? 'text-amber-200' : 'text-slate-400'}`}
                                  />
                                  <span className="truncate">{isAr ? sub.labelAr : sub.labelEn}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add Section & Restore All Buttons */}
                <div className="p-3 border-t border-slate-200 bg-slate-50 shrink-0 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setShowAddSectionModal(true)}
                    className="w-full py-2 px-3 rounded-xl border-2 border-dashed border-indigo-300 hover:border-indigo-600 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isAr ? 'إضافة قسم جديد' : 'Add New Section'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAllBlocksToDefault}
                    className="w-full py-1.5 px-3 rounded-xl border border-slate-200 hover:border-indigo-300 bg-white hover:bg-indigo-50/50 text-slate-600 hover:text-indigo-700 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                    title={isAr ? 'استعادة كافة أقسام الصفحة الافتراضية كاملة (24 قسماً)' : 'Restore All Default Sections (24)'}
                  >
                    <RotateCcw className="w-3 h-3 text-indigo-500" />
                    <span>{isAr ? `استعادة كافة الأقسام` : `Restore All Sections (${blocks.length}/24)`}</span>
                  </button>
                </div>
              </>
            )}

            {/* Left Resize Handle (desktop only) */}
            <div
              onMouseDown={() => setIsDraggingLeft(true)}
              className="hidden lg:block absolute top-0 bottom-0 end-0 w-1.5 cursor-col-resize hover:bg-indigo-500 transition-colors z-30"
            />
          </aside>
        </>
        ) : null}

        {/* ========================================================
            CENTER CANVAS: LIVE INTERACTIVE PREVIEW (SMOOTH SCROLL)
            ======================================================== */}
        <main
          id="theme-builder-canvas-scroll"
          tabIndex={0}
          className={`vb-canvas-main flex-1 overflow-x-hidden overflow-y-auto overscroll-contain flex flex-col items-center transition-colors scroll-smooth focus:outline-none ${
            screenSize.isMobile ? 'p-1 pb-24' : 'p-1 sm:p-3'
          } ${canvasDarkMode ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-900'}`}
          style={{
            WebkitOverflowScrolling: 'touch',
            // Themes/Widgets rail overlays — pad canvas so preview stays centered (no left/right overlap)
            paddingInlineStart: canvasRailInset.startPx || undefined,
            paddingInlineEnd: canvasRailInset.endPx || undefined,
          }}
        >
          <div
            data-builder-frame-width={framePx}
            className={`transition-[border-radius,box-shadow,border-width] duration-300 w-full max-w-full box-border ${
              device === 'mobile' || device === 'tablet'
                ? 'overflow-x-clip'
                : 'overflow-visible'
            } ${
              device === 'mobile'
                ? screenSize.isMobile
                  ? 'rounded-none border-0 shadow-none my-0 bg-white builder-device-mobile'
                  : 'shadow-2xl rounded-[40px] border-[10px] border-slate-900 bg-white my-6 builder-device-mobile relative'
                : device === 'tablet'
                  ? screenSize.isTablet || screenSize.isMobile
                    ? 'rounded-none border-0 shadow-none my-0 bg-white builder-device-tablet'
                    : 'shadow-xl rounded-2xl border-[6px] border-slate-700 bg-white my-6 builder-device-tablet relative'
                  : device === 'laptop'
                    ? 'shadow-lg rounded-xl border border-slate-200 bg-white my-4 builder-device-laptop relative overflow-visible'
                    : 'shadow-sm rounded-xl border border-slate-200 bg-white my-1 sm:my-2 builder-device-desktop relative overflow-visible'
            }`}
            style={{ width: '100%', maxWidth: framePx }}
          >
            {/* Authentic Mobile Phone Notch & Dynamic Island Header */}
            {device === 'mobile' && !screenSize.isMobile && (
              <div className="h-7 bg-slate-900 flex items-center justify-center shrink-0 rounded-t-[28px] select-none sticky top-0 z-40 shadow-xs -mt-[1px]">
                <div className="w-24 h-4 bg-black rounded-full flex items-center justify-center gap-2 border border-slate-800 shadow-inner">
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                  <div className="w-2 h-2 rounded-full bg-indigo-950 border border-slate-800 flex items-center justify-center">
                    <div className="w-0.5 h-0.5 rounded-full bg-indigo-400" />
                  </div>
                </div>
              </div>
            )}

            {previewPage === 'home' ? (
              <div className="relative">
                {/* Alert banner if fewer than 6 sections are loaded */}
                {frameBlocks.length === 0 && (
                  <div className="m-3 py-4 px-4 text-center text-xs text-neutral-500 bg-white border border-dashed border-neutral-200 rounded-xl">
                    {isAr ? 'اللوحة فارغة' : 'Canvas is empty'}
                  </div>
                )}
                {showRestoreAllBanner(isCoffeeStore, visibleBlocks.length, {
                  isSouqPhase1: isSouqFoundationStore,
                }) && (
                  <div className="m-3 p-3 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 flex items-center justify-between text-xs text-amber-900 shadow-sm animate-in fade-in">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        {isAr ? `يوجد حالياً${visibleBlocks.length}أقسام فقط. هل ترغب في إظهار كافة أقسام المتجر وتفعيل التمرير الكامل؟` : `Only ${visibleBlocks.length} sections loaded. Would you like to restore all 24 storefront sections with full scrolling?`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetAllBlocksToDefault}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-xs cursor-pointer shrink-0 transition-transform hover:scale-105 active:scale-95"
                    >
                      {isAr ? 'إظهار كافة الأقسام الآن ✦' : 'Show All Sections ✦'}
                    </button>
                  </div>
                )}

                {/* Canvas Inserter at Top — hidden for Souq Phase 1 (Top Bar only) */}
                {!isSouqFoundationStore && (
                  <CanvasSectionInserter
                    isAr={isAr}
                    insertIndex={0}
                    activeOpenIndex={activeOpenInserterIndex}
                    setActiveOpenIndex={setActiveOpenInserterIndex}
                    onSelectStructure={(cols, targetIdx) => handleQuickAddStructure(cols, targetIdx)}
                    onOpenSectionModal={(targetIdx) => {
                      setInsertTargetIndex(targetIdx);
                      setShowAddSectionModal(true);
                    }}
                    onDropItem={handleDropOnCanvasInserter}
                    isDragging={draggedBlockIdx !== null}
                  />
                )}

                <div className="divide-y divide-slate-100">
                  <React.Suspense
                    fallback={
                      isSouqFoundationStore ? (
                        <SouqFoundationShellSkeleton
                          locale={isAr ? 'ar' : 'en'}
                          showTopBar
                          showNavbar
                          showHero
                          compact
                        />
                      ) : (
                        <div className="p-4 text-[11px] font-bold text-slate-500">
                          {isAr ? 'جاري تحميل الأقسام…' : 'Loading sections…'}
                        </div>
                      )
                    }
                  >
                  {frameBlocks.map((b) => {
                    const idx = blocks.findIndex((item) => item.id === b.id);
                    return (
                    <React.Fragment key={b.id}>
                      <CanvasBlockItem
                        b={b}
                        idx={idx}
                        totalBlocks={blocks.length}
                        isSelected={selectedBlockId === b.id}
                        themeId={currentThemeId}
                        layerLabel={
                          isCoffeeStore
                            ? coffeeLayerTitle(b, isAr, coffeeThemeSettingsForLayers)
                            : isAr
                              ? b.titleAr
                              : b.titleEn
                        }
                        headerSubElement={headerSubElement}
                        onSelectHeaderSubElement={(blockId, subKey) => {
                          setSelectedBlockId(blockId);
                          setHeaderSubElement(subKey);
                        }}
                        heroSlideIndex={heroSlideIndex}
                        heroSubElement={heroSubElement}
                        onSelectHeroSubElement={(blockId, subKey, slideIdx) => {
                          setSelectedBlockId(blockId);
                          setHeroSlideIndex(slideIdx);
                          setHeroSubElement(subKey);
                          setActiveTab('content');
                          setRightSidebarVisible(true);
                        }}
                        selectedCategoryIndex={selectedCategoryIndex}
                        onSelectCategory={(blockId, catIdx) => {
                          setSelectedBlockId(blockId);
                          setSelectedCategoryIndex(catIdx);
                          setActiveTab('content');
                          setRightSidebarVisible(true);
                        }}
                        footerSubElement={footerSubElement}
                        onSelectFooterSubElement={(blockId, subKey) => {
                          setSelectedBlockId(blockId);
                          setFooterSubElement(subKey);
                          setActiveTab('content');
                          setRightSidebarVisible(true);
                        }}
                        isAr={isAr}
                        device={device}
                        sectionProducts={sectionProducts}
                        onSelect={handleSelectBlock}
                        onMove={handleMoveBlock}
                        onToggleVisibility={handleToggleBlockVisibility}
                        onDelete={handleDeleteBlock}
                        onDuplicate={handleDuplicateBlock}
                        onCopy={handleCopyBlock}
                        onInsertAbove={(insertIdx) => {
                          setInsertTargetIndex(insertIdx);
                          setActiveOpenInserterIndex(insertIdx);
                        }}
                        onDragStart={handleDragStart}
                        onDropOnColumnWidget={handleDropOnColumnWidget}
                        onAddColumnWidgetClick={(blockId, colIdx) => {
                          setColumnPickerTarget({ blockId, colIdx });
                        }}
                        isDraggingThisBlock={draggedBlockIdx === idx}
                        onDropOnBlock={handleDropOnCanvasBlock}
                        onSelectTopBarRegion={handleTopBarSelectRegion}
                        topBarFocusRegion={topBarCanvasFocusRegion}
                        topBarFocusMode={topBarFocusMode}
                        onSelectNavbarRegion={handleNavbarSelectRegion}
                        navbarFocusRegion={navbarFocusRegion}
                        souqNavCategories={souqNavCategories}
                      />

                      {/* Canvas Inserter AFTER section — hidden for Souq Phase 1 */}
                      {!isSouqFoundationStore && (
                        <CanvasSectionInserter
                          isAr={isAr}
                          insertIndex={idx + 1}
                          activeOpenIndex={activeOpenInserterIndex}
                          setActiveOpenIndex={setActiveOpenInserterIndex}
                          onSelectStructure={(cols, targetIdx) => handleQuickAddStructure(cols, targetIdx)}
                          onOpenSectionModal={(targetIdx) => {
                            setInsertTargetIndex(targetIdx);
                            setShowAddSectionModal(true);
                          }}
                          onDropItem={handleDropOnCanvasInserter}
                          isDragging={draggedBlockIdx !== null}
                        />
                      )}
                    </React.Fragment>
                    );
                  })}
                  </React.Suspense>
                </div>

                {/* Elementor Structure Inserter — hidden for Souq Phase 1 (Top Bar only) */}
                {!isSouqFoundationStore && (
                  <CanvasStructurePicker
                    isAr={isAr}
                    onSelectStructure={(cols) => handleQuickAddStructure(cols, visibleBlocks.length)}
                  />
                )}
              </div>
            ) : isSouqFoundationStore ? (
              <SouqFoundationBuilderPagePreview
                pageId={previewPage}
                isAr={isAr}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
              />
            ) : previewPage === 'catalog' ? (
              isCoffeeStore ? (
                <div className="w-full" data-coffee-builder-shop-preview>
                  <CoffeeProductsListPage />
                </div>
              ) : (
                <React.Suspense fallback={<div className="h-40 bg-slate-50 animate-pulse" aria-hidden />}><CatalogPage /></React.Suspense>
              )
            ) : previewPage === 'product' ? (
              isCoffeeStore ? (
                <React.Suspense fallback={<div className="h-40 bg-slate-50 animate-pulse" aria-hidden />}>
                  <LazyCoffeeBuilderProductPreview isAr={isAr} />
                </React.Suspense>
              ) : (
                <BuilderProductPage
                  isAr={isAr}
                  money={money}
                  onNavigateHome={() => setPreviewPage('home')}
                  onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                  isMobile={device === 'mobile'}
                />
              )
            ) : previewPage === 'cart' ? (
              <BuilderCartPage
                isAr={isAr}
                money={money}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                isMobile={device === 'mobile'}
              />
            ) : previewPage === 'checkout' ? (
              <BuilderCheckoutPage
                isAr={isAr}
                money={money}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                isMobile={device === 'mobile'}
              />
            ) : previewPage === 'thankyou' ? (
              <BuilderThankYouPage
                isAr={isAr}
                money={money}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                isMobile={device === 'mobile'}
              />
            ) : previewPage === 'about' ? (
              <BuilderAboutPage
                isAr={isAr}
                money={money}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                isMobile={device === 'mobile'}
              />
            ) : previewPage === 'contact' ? (
              <BuilderContactPage
                isAr={isAr}
                money={money}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                isMobile={device === 'mobile'}
              />
            ) : previewPage === 'location' ? (
              <BuilderStoreLocatorPage
                isAr={isAr}
                money={money}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                isMobile={device === 'mobile'}
              />
            ) : previewPage === 'track-order' ? (
              <BuilderTrackOrderPage
                isAr={isAr}
                money={money}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                isMobile={device === 'mobile'}
              />
            ) : previewPage === 'privacy' ? (
              <BuilderPrivacyPage
                isAr={isAr}
                money={money}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                isMobile={device === 'mobile'}
              />
            ) : previewPage === 'return' ? (
              <BuilderReturnPolicyPage
                isAr={isAr}
                money={money}
                onNavigateHome={() => setPreviewPage('home')}
                onNavigatePage={(p) => setPreviewPage(p as PreviewPage)}
                isMobile={device === 'mobile'}
              />
            ) : null}

            {/* Authentic Mobile Phone Bottom Home Indicator Bar */}
            {device === 'mobile' && !screenSize.isMobile && (
              <div className="h-7 bg-slate-900 flex items-center justify-center shrink-0 rounded-b-[28px] select-none sticky bottom-0 z-40 shadow-xs -mb-[1px]">
                <div className="w-32 h-1 bg-slate-600 rounded-full" />
              </div>
            )}
          </div>
        </main>

        {/* ========================================================
            RIGHT SIDEBAR: ELEMENTOR INSPECTOR (RESIZABLE & DRAWER)
            ======================================================== */}
        {rightSidebarVisible && !previewModeOnly ? (
          <>
            {/* Mobile / Tablet Backdrop Overlay */}
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 lg:hidden animate-in fade-in duration-200"
              onClick={() => setRightSidebarVisible(false)}
            />
            <aside
              style={{
                width: screenSize.isMobile ? '92vw' : `${Math.min(rightSidebarWidth, 440)}px`,
                maxWidth: '460px',
              }}
              className={builderRailAsideClass(elementorSingleRail)}
            >
              {elementorSingleRail && (
                <p className="hidden lg:flex items-center gap-2 px-3 py-2 border-b border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-600 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setRightSidebarVisible(false);
                      setLeftSidebarVisible(true);
                      setLeftTab('widgets');
                    }}
                    className="px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-[color:var(--portal-50)] text-[color:var(--accent)] cursor-pointer"
                  >
                    {isAr ? '← العناصر' : '← Widgets'}
                  </button>
                  <span>{isAr ? 'إعدادات القسم — معاينة كاملة يميناً' : 'Section settings — full preview on the right'}</span>
                </p>
              )}
              {/* Drawer Mobile Top Close Header */}
              <div className="lg:hidden flex items-center justify-between p-3 border-b border-slate-200 bg-slate-50 shrink-0">
                <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-indigo-600" />
                  <span>{isAr ? 'مفتش خصائص القسم' : 'Block Inspector'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRightSidebarVisible(false);
                    if (elementorSingleRail) setLeftSidebarVisible(true);
                  }}
                  className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Right Resize Handle (desktop only) */}
              <div
                onMouseDown={() => setIsDraggingRight(true)}
                className={`hidden lg:block absolute top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[color:var(--accent)] transition-colors z-30 ${
                  elementorSingleRail ? 'end-0' : 'start-0'
                }`}
              />

            {/* Inspector Top Header */}
            <div className="p-3 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {(() => {
                  const BIcon = getBlockIcon(selectedBlock.type);
                  return (
                    <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <BIcon className="w-4 h-4" />
                    </span>
                  );
                })()}
                <div className="min-w-0">
                  <span className="font-extrabold text-xs text-slate-900 block truncate">
                    {isCoffeeStore
                      ? coffeeLayerTitle(selectedBlock, isAr, coffeeThemeSettingsForLayers)
                      : isAr
                        ? selectedBlock.titleAr
                        : selectedBlock.titleEn}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {selectedBlock.templateStyle}
                  </span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {([
                      ['visibleDesktop', isAr ? 'حاسوب' : 'Desktop'],
                      ['visibleTablet', isAr ? 'جهاز لوحي' : 'Tablet'],
                      ['visibleMobile', isAr ? 'جوال' : 'Mobile'],
                    ] as const).map(([key, label]) => {
                      const on = selectedBlock[key] !== false;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setBlocks((prev) => prev.map((item) => (
                              item.id === selectedBlock.id ? withVisibility(item, { [key]: !on }) : item
                            )));
                            setHasUnsavedChanges(true);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${on ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-400 line-through'}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowSaveCustomTplModal(true)}
                  className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                  title={isAr ? 'حفظ كقالب مخصص للمتجر' : 'Save as Custom Template'}
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRightSidebarVisible(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Coffee / Souq Top Bar: hide generic tabs — dedicated inspectors own Content/Style */}
            {!(
              (isCoffeeStore && coffeeBlockUsesRefInspector(selectedBlock)) ||
              selectedBlock?.type === 'top_bar' ||
              selectedBlock?.id === 'top_bar' ||
              ((activeStore?.id === 'store-souq-default' || activeStore?.slug === 'souq-default') &&
                (selectedBlock?.type === 'announcement' || selectedBlock?.type === 'announcement_bar'))
            ) && (
            <div className="flex border-b border-slate-200 bg-slate-50/70 text-xs font-bold">
              {(
                [
                  { id: 'content' as const, labelAr: 'المحتوى', labelEn: 'Content', icon: Type },
                  { id: 'templates' as const, labelAr: 'النماذج', labelEn: 'Templates', icon: Layout },
                  { id: 'styling' as const, labelAr: 'التنسيق', labelEn: 'Style', icon: Palette },
                  { id: 'layout' as const, labelAr: 'المحاذاة', labelEn: 'Layout', icon: Sliders },
                  { id: 'code' as const, labelAr: 'الأكواد', labelEn: 'Code', icon: Code },
                ].filter((tab) => {
                  if (tab.id === 'templates' && isCoffeeStore) return false;
                  if (tab.id === 'code' && isCoffeeStore) return false;
                  return true;
                })
              ).map((tab) => {
                const TIcon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-1 py-2.5 flex flex-col items-center justify-center gap-0.5 border-b-2 transition-all cursor-pointer ${
                      isActive
                        ? 'border-[color:var(--accent)] text-[color:var(--accent)] bg-white font-extrabold shadow-2xs'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <TIcon className="w-3.5 h-3.5" />
                    <span className="text-[10px]">{isAr ? tab.labelAr : tab.labelEn}</span>
                  </button>
                );
              })}
            </div>
            )}

            {/* Inspector Body — min-h-0 required for flex scroll (no overlap at 80% zoom) */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-3 pb-6">
              {selectedBlock &&
              (selectedBlock.type === 'top_bar' ||
                selectedBlock.id === 'top_bar' ||
                ((activeStore?.id === 'store-souq-default' || activeStore?.slug === 'souq-default') &&
                  (selectedBlock.type === 'announcement' ||
                    selectedBlock.type === 'announcement_bar'))) ? (
                <SouqTopBarBuilderInspector
                  value={ensureSouqTopBarTemplateFilled(
                    (selectedBlock.settings?.topBar as SouqTopBarSettings | undefined) ||
                      selectedBlock.settings ||
                      {},
                  )}
                  focusSection={topBarFocusSection}
                  visible={selectedBlock.visible !== false}
                  onToggleVisible={(vis) => {
                    setBlocks((prev) =>
                      prev.map((blk) =>
                        blk.id === selectedBlock.id ? { ...blk, visible: vis } : blk,
                      ),
                    );
                  }}
                  onChange={(next) => {
                    handleUpdateBlockSetting('topBar', next);
                  }}
                />
              ) : selectedBlock &&
                (activeStore?.id === 'store-souq-default' ||
                  activeStore?.slug === 'souq-default' ||
                  String(currentThemeId || '').includes('global-foundation')) &&
                (selectedBlock.type === 'header' ||
                  selectedBlock.id === 'header' ||
                  selectedBlock.type === 'navbar') ? (
                <SouqNavbarBuilderInspector
                  storeId={activeStore?.id || 'store-souq-default'}
                  storeName={resolveStoreDisplayName(
                    readStoreIdentity(activeStore?.id || 'store-souq-default', activeStore),
                    isAr,
                    activeStore?.name || '',
                  )}
                  logoUrl={String(
                    readStoreIdentity(activeStore?.id || 'store-souq-default', activeStore)?.logoUrl ||
                      activeStore?.logo ||
                      '',
                  ).trim()}
                  value={ensureSouqNavbarTemplateFilled(
                    (selectedBlock.settings?.navbar as SouqNavbarSettings | undefined) ||
                      selectedBlock.settings ||
                      {},
                  )}
                  focusRegion={navbarFocusRegion}
                  categories={souqNavCategories}
                  onChange={(next) => {
                    handleUpdateBlockSetting('navbar', next);
                  }}
                />
              ) : selectedBlock &&
                (activeStore?.id === 'store-souq-default' ||
                  activeStore?.slug === 'souq-default' ||
                  String(currentThemeId || '').includes('global-foundation')) &&
                (selectedBlock.type === 'hero_slider' ||
                  selectedBlock.id === 'hero_slider' ||
                  selectedBlock.type === 'hero') ? (
                <SouqHeroSliderBuilderInspector
                  value={ensureSouqHeroSliderTemplateFilled(
                    (selectedBlock.settings?.heroSlider as SouqHeroSliderSettings | undefined) ||
                      selectedBlock.settings ||
                      {},
                  )}
                  visible={selectedBlock.visible !== false}
                  onToggleVisible={(vis) => {
                    setBlocks((prev) =>
                      prev.map((blk) =>
                        blk.id === selectedBlock.id ? { ...blk, visible: vis } : blk,
                      ),
                    );
                  }}
                  onChange={(next) => {
                    handleUpdateBlockSetting('heroSlider', next);
                  }}
                />
              ) : selectedBlock &&
                (activeStore?.id === 'store-souq-default' ||
                  activeStore?.slug === 'souq-default' ||
                  String(currentThemeId || '').includes('global-foundation')) &&
                (selectedBlock.type === 'featured_categories' ||
                  selectedBlock.id === 'featured_categories') ? (
                <SouqFeaturedCategoriesBuilderInspector
                  value={ensureSouqFeaturedCategoriesTemplateFilled(
                    (selectedBlock.settings?.featuredCategories as
                      | SouqFeaturedCategoriesSettings
                      | undefined) ||
                      selectedBlock.settings ||
                      {},
                  )}
                  visible={selectedBlock.visible !== false}
                  onToggleVisible={(vis) => {
                    setBlocks((prev) =>
                      prev.map((blk) =>
                        blk.id === selectedBlock.id ? { ...blk, visible: vis } : blk,
                      ),
                    );
                  }}
                  onChange={(next) => {
                    handleUpdateBlockSetting('featuredCategories', next);
                  }}
                />
              ) : selectedBlock &&
                (activeStore?.id === 'store-souq-default' ||
                  activeStore?.slug === 'souq-default' ||
                  String(currentThemeId || '').includes('global-foundation')) &&
                (selectedBlock.type === 'top_products' || selectedBlock.id === 'top_products') ? (
                <SouqProductRailBuilderInspector
                  kind="top"
                  value={ensureSouqTopProductsTemplateFilled(
                    (selectedBlock.settings?.topProducts as SouqProductRailSettings | undefined) ||
                      selectedBlock.settings ||
                      {},
                  )}
                  visible={selectedBlock.visible !== false}
                  onToggleVisible={(vis) => {
                    setBlocks((prev) =>
                      prev.map((blk) =>
                        blk.id === selectedBlock.id ? { ...blk, visible: vis } : blk,
                      ),
                    );
                  }}
                  onChange={(next) => {
                    handleUpdateBlockSetting('topProducts', next);
                  }}
                />
              ) : selectedBlock &&
                (activeStore?.id === 'store-souq-default' ||
                  activeStore?.slug === 'souq-default' ||
                  String(currentThemeId || '').includes('global-foundation')) &&
                (selectedBlock.type === 'upcoming_products' ||
                  selectedBlock.id === 'upcoming_products') ? (
                <SouqProductRailBuilderInspector
                  kind="upcoming"
                  value={ensureSouqUpcomingProductsTemplateFilled(
                    (selectedBlock.settings?.upcomingProducts as
                      | SouqProductRailSettings
                      | undefined) ||
                      selectedBlock.settings ||
                      {},
                  )}
                  visible={selectedBlock.visible !== false}
                  onToggleVisible={(vis) => {
                    setBlocks((prev) =>
                      prev.map((blk) =>
                        blk.id === selectedBlock.id ? { ...blk, visible: vis } : blk,
                      ),
                    );
                  }}
                  onChange={(next) => {
                    handleUpdateBlockSetting('upcomingProducts', next);
                  }}
                />
              ) : selectedBlock &&
                (activeStore?.id === 'store-souq-default' ||
                  activeStore?.slug === 'souq-default' ||
                  String(currentThemeId || '').includes('global-foundation')) &&
                (selectedBlock.type === 'advanced_products' ||
                  selectedBlock.id === 'advanced_products') ? (
                <SouqAdvancedProductsBuilderInspector
                  value={ensureSouqAdvancedProductsTemplateFilled(
                    (selectedBlock.settings?.advancedProducts as
                      | SouqAdvancedProductsSettings
                      | undefined) ||
                      selectedBlock.settings ||
                      {},
                  )}
                  visible={selectedBlock.visible !== false}
                  onToggleVisible={(vis) => {
                    setBlocks((prev) =>
                      prev.map((blk) =>
                        blk.id === selectedBlock.id ? { ...blk, visible: vis } : blk,
                      ),
                    );
                  }}
                  onChange={(next) => {
                    handleUpdateBlockSetting('advancedProducts', next);
                  }}
                />
              ) : isCoffeeStore && coffeeBlockUsesRefInspector(selectedBlock) ? (
                <div className="space-y-3">
                  <CoffeeBuilderSectionInspector block={selectedBlock} isAr={isAr} />
                  <button
                    type="button"
                    onClick={() => setSiteCodePanelOpen(true)}
                    className="w-full py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer"
                    style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
                  >
                    <span className="flex items-center gap-2">
                      <Type className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      {isAr ? 'خط مخصص · تنسيقات مخصصة' : 'Custom Font · Custom CSS'}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" style={{ color: 'var(--muted)' }} />
                  </button>
                </div>
              ) : (selectedBlock.type === 'header' || selectedBlock.id === 'header') &&
              (activeTab === 'content' || activeTab === 'templates' || activeTab === 'styling' || activeTab === 'layout') ? (
                <HeaderElementInspector
                  settings={selectedBlock.settings?.headerCustom || getDefaultHeaderSettings(activeStore, currentThemeId)}
                  activeSubElement={headerSubElement}
                  onSelectSubElement={(subElem) => setHeaderSubElement(subElem)}
                  onUpdateSettings={(newSettings) => {
                    handleUpdateBlockSetting('headerCustom', newSettings);
                  }}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  isAr={isAr}
                />
              ) : (
                <>
                  {/* TAB 1: CONTENT */}
                  {activeTab === 'content' && (
                    <div className="space-y-4">
                      {/* Universal Granular Inspector for this section */}
                      <UniversalSectionInspector
                        block={selectedBlock}
                        onUpdateSetting={handleUpdateBlockSetting}
                        activeTab={activeTab}
                        setActiveTab={setActiveTab}
                        isAr={isAr}
                        selectedSubIndex={
                          selectedBlock.type === 'hero_slider' || selectedBlock.type === 'hero'
                            ? heroSlideIndex
                            : selectedCategoryIndex
                        }
                        selectedSubKey={
                          selectedBlock.type === 'hero_slider' || selectedBlock.type === 'hero'
                            ? heroSubElement
                            : footerSubElement
                        }
                        onSelectSubIndex={(idx) => {
                          if (selectedBlock.type === 'hero_slider' || selectedBlock.type === 'hero') {
                            setHeroSlideIndex(idx ?? 0);
                          } else {
                            setSelectedCategoryIndex(idx);
                          }
                        }}
                        onSelectSubKey={(key) => {
                          if (selectedBlock.type === 'hero_slider' || selectedBlock.type === 'hero') {
                            setHeroSubElement(key as any);
                          } else {
                            setFooterSubElement(key);
                          }
                        }}
                      />
                    </div>
                  )}

              {/* TAB 2: TEMPLATES (SECTION SPECIFIC + CUSTOM SAVED TEMPLATES) */}
              {activeTab === 'templates' && (
                <div className="space-y-4">
                  {/* Built-in vs Custom Sub-tab */}
                  <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setTplTab('builtin')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        tplTab === 'builtin'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {isAr ? 'النماذج الجاهزة' : 'Built-in Templates'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTplTab('custom')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                        tplTab === 'custom'
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <FolderHeart className="w-3 h-3 text-rose-500" />
                      <span>{isAr ? 'قوالبي المخصصة' : 'My Templates'}</span>
                      {customTemplatesList.length > 0 && (
                        <span className="px-1.5 py-0.2 bg-indigo-100 text-indigo-700 rounded-full text-[9px]">
                          {customTemplatesList.length}
                        </span>
                      )}
                    </button>
                  </div>

                  {tplTab === 'builtin' ? (
                    <div className="grid grid-cols-1 gap-3">
                      {getTemplatesForSection(selectedBlock.type, isAr, sectionTplMode).length > 0 ? (
                        getTemplatesForSection(selectedBlock.type, isAr, sectionTplMode).map((tpl) => {
                          const isCurrent = selectedBlock.templateStyle === tpl.key;
                          return (
                            <div
                              key={tpl.key}
                              onClick={() => handleUpdateTemplateStyle(tpl.key, tpl.presetSettings)}
                              className={`p-3 rounded-2xl border-2 cursor-pointer transition-all space-y-2 ${
                                isCurrent
                                  ? sectionTplMode === 'souq'
                                    ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] shadow-md ring-2 ring-[color-mix(in_srgb,var(--accent)_25%,transparent)]'
                                    : 'border-indigo-600 bg-indigo-50/70 shadow-md ring-2 ring-indigo-500/20'
                                  : sectionTplMode === 'souq'
                                    ? 'border-slate-200 bg-white hover:border-[var(--accent)] hover:shadow-xs'
                                    : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-xs'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-xs text-slate-900">
                                    {isAr ? tpl.nameAr : tpl.nameEn}
                                  </span>
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                    {tpl.badge}
                                  </span>
                                </div>
                                {isCurrent && (
                                  <span
                                    className={`w-5 h-5 rounded-full text-white flex items-center justify-center text-[10px] shrink-0 ${
                                      sectionTplMode === 'souq' ? 'unity-icon-box' : 'bg-indigo-600'
                                    }`}
                                    style={
                                      sectionTplMode === 'souq'
                                        ? { background: 'var(--portal-cta)' }
                                        : undefined
                                    }
                                  >
                                    <Check className="w-3 h-3 text-white" />
                                  </span>
                                )}
                              </div>
                              {tpl.previewSvg}
                              <p className="text-[10px] text-slate-500 line-clamp-2">
                                {isAr ? tpl.descAr : tpl.descEn}
                              </p>
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-6 text-center text-xs text-slate-400 border-2 border-dashed rounded-2xl">
                          {isAr ? 'لا توجد نماذج إضافية متاحة لهذا القسم' : 'No Templates Available'}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setShowSaveCustomTplModal(true)}
                        className="w-full py-2 px-3 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>{isAr ? 'حفظ التصميم الحالي كقالب جديد' : 'Save Current Style as Template'}</span>
                      </button>

                      {customTemplatesList.length > 0 ? (
                        <div className="grid grid-cols-1 gap-2.5">
                          {customTemplatesList.map((tpl) => (
                            <div
                              key={tpl.id}
                              className="p-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 shadow-2xs space-y-2"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-xs text-slate-900">
                                  {isAr ? tpl.nameAr : tpl.nameEn}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCustomTemplate(tpl.id, isAr ? tpl.nameAr : tpl.nameEn)}
                                  className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <p className="text-[10px] text-slate-500">
                                {isAr ? tpl.descAr : tpl.descEn}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleApplyCustomTemplate(tpl)}
                                className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] cursor-pointer"
                              >
                                {isAr ? 'تطبيق هذا القالب' : 'Apply Template'}
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-6 text-center text-xs text-slate-400 border-2 border-dashed rounded-2xl">
                          {isAr ? 'لم تحفظ أي قوالب مخصصة لهذا القسم بعد.' : 'No custom templates saved yet for this section.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: STYLING */}
              {activeTab === 'styling' && (
                <div className="space-y-4">
                  {/* Colors & Background */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <span className="font-bold text-slate-800 block text-xs">
                      {isAr ? 'ألوان القسم والخلفية' : 'Section Colors & Background'}
                    </span>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">
                          {isAr ? 'لون الخلفية' : 'Background Color'}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={selectedBlock.settings.bgColor || '#ffffff'}
                            onChange={(e) => handleUpdateBlockSetting('bgColor', e.target.value)}
                            className="w-8 h-8 rounded-lg cursor-pointer border border-slate-300"
                          />
                          <input
                            type="text"
                            value={selectedBlock.settings.bgColor || '#ffffff'}
                            onChange={(e) => handleUpdateBlockSetting('bgColor', e.target.value)}
                            className="flex-1 px-2 py-1 border border-slate-300 rounded-lg text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">
                          {isAr ? 'لون النصوص' : 'Text Color'}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={selectedBlock.settings.textColor || '#1e293b'}
                            onChange={(e) => handleUpdateBlockSetting('textColor', e.target.value)}
                            className="w-8 h-8 rounded-lg cursor-pointer border border-slate-300"
                          />
                          <input
                            type="text"
                            value={selectedBlock.settings.textColor || '#1e293b'}
                            onChange={(e) => handleUpdateBlockSetting('textColor', e.target.value)}
                            className="flex-1 px-2 py-1 border border-slate-300 rounded-lg text-xs font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Elementor Background Panel (Step 1 & Screenshot 2) */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-[color:var(--accent)]" />
                        <span>{isAr ? 'صورة وخلفية القسم' : 'Background (Classic / Custom X & Y)'}</span>
                      </span>
                      <span className="text-[10px] font-mono text-[color:var(--accent)] bg-[color:var(--portal-50)] px-2 py-0.5 rounded font-bold">
                        Style Tab
                      </span>
                    </div>

                    {/* Background Type: Classic / Gradient / None */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        {isAr ? 'نوع الخلفية' : 'Background Type'}
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: 'none', labelAr: 'بدون', labelEn: 'None' },
                          { id: 'classic', labelAr: 'تقليدي (صورة)', labelEn: 'Classic (Image)' },
                          { id: 'gradient', labelAr: 'تدرج', labelEn: 'Gradient' },
                        ].map((bt) => {
                          const isAct = (selectedBlock.settings.bgType || 'none') === bt.id;
                          return (
                            <button
                              key={bt.id}
                              type="button"
                              onClick={() => handleUpdateBlockSetting('bgType', bt.id)}
                              className={`py-1.5 px-2 rounded-xl border text-[10px] font-bold transition-all cursor-pointer truncate ${
                                isAct
                                  ? 'bg-[color:var(--accent)] text-white border-[color:var(--accent)] shadow-xs'
                                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {isAr ? bt.labelAr : bt.labelEn}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {selectedBlock.settings.bgType === 'classic' && (
                      <div className="space-y-3 pt-1 border-t border-slate-100">
                        {/* Image URL & Quick Presets */}
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-1">
                            {isAr ? 'رابط صورة الخلفية' : 'Background Image URL'}
                          </label>
                          <input
                            type="text"
                            value={selectedBlock.settings.bgImage || ''}
                            onChange={(e) => handleUpdateBlockSetting('bgImage', e.target.value)}
                            placeholder="/images/… or https://…"
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono bg-white"
                          />
                          <div className="flex gap-1.5 mt-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateBlockSetting(
                                  'bgImage',
                                  '/images/souq-placeholder-hero.svg'
                                )
                              }
                              className="text-[9px] font-bold text-[color:var(--accent)] hover:text-[color:var(--portal-900)] underline cursor-pointer"
                            >
                              {isAr ? 'استخدام صورة افتراضية محلية' : 'Use local placeholder'}
                            </button>
                            {selectedBlock.settings.bgImage && (
                              <button
                                type="button"
                                onClick={() => handleUpdateBlockSetting('bgImage', '')}
                                className="text-[9px] font-bold text-rose-600 hover:text-rose-800 underline cursor-pointer ms-auto"
                              >
                                {isAr ? 'إزالة الصورة' : 'Clear'}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Position (Center / Custom) */}
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-1">
                            {isAr ? 'الموضع' : 'Position'}
                          </label>
                          <select
                            value={selectedBlock.settings?.bgPosition || 'custom'}
                            onChange={(e) => handleUpdateBlockSetting('bgPosition', e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-bold bg-white"
                          >
                            <option value="custom">{isAr ? 'مخصص' : 'Custom (X & Y)'}</option>
                            <option value="center">{isAr ? 'وسط' : 'Center Center'}</option>
                            <option value="top">{isAr ? 'أعلى' : 'Top Center'}</option>
                            <option value="bottom">{isAr ? 'أسفل' : 'Bottom Center'}</option>
                          </select>
                        </div>

                        {/* Custom X & Y Position sliders (Step 1: X 70px, Y 66px) */}
                        {(selectedBlock.settings?.bgPosition || 'custom') === 'custom' && (
                          <div className="p-2.5 rounded-xl bg-[color:var(--portal-50)]/50 border border-[color:var(--portal-200)] space-y-2.5">
                            <div>
                              <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 mb-1">
                                <span>{isAr ? 'موضع X الأفقي' : 'X Position (px)'}</span>
                                <span className="font-mono text-[color:var(--accent)] font-extrabold">{selectedBlock.settings?.bgCustomX ?? 70}px</span>
                              </div>
                              <input
                                type="range"
                                min="0"
                                max="300"
                                step="2"
                                value={selectedBlock.settings?.bgCustomX ?? 70}
                                onChange={(e) => handleUpdateBlockSetting('bgCustomX', Number(e.target.value))}
                                className="w-full accent-[color:var(--accent)] cursor-pointer"
                              />
                            </div>

                            <div>
                              <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 mb-1">
                                <span>{isAr ? 'موضع Y الرأسي' : 'Y Position (px)'}</span>
                                <span className="font-mono text-[color:var(--accent)] font-extrabold">{selectedBlock.settings.bgCustomY ?? 66}px</span>
                              </div>
                              <input
                                type="range"
                                min="0"
                                max="300"
                                step="2"
                                value={selectedBlock.settings.bgCustomY ?? 66}
                                onChange={(e) => handleUpdateBlockSetting('bgCustomY', Number(e.target.value))}
                                className="w-full accent-[color:var(--accent)] cursor-pointer"
                              />
                            </div>
                          </div>
                        )}

                        {/* Repeat: No Repeat (Step 1) */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-1">
                              {isAr ? 'تكرار الصورة' : 'Repeat'}
                            </label>
                            <select
                              value={selectedBlock.settings.bgRepeat || 'no-repeat'}
                              onChange={(e) => handleUpdateBlockSetting('bgRepeat', e.target.value)}
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-bold bg-white"
                            >
                              <option value="no-repeat">{isAr ? 'بدون تكرار' : 'No repeat'}</option>
                              <option value="repeat">{isAr ? 'تكرار' : 'Repeat'}</option>
                              <option value="repeat-x">Repeat-x</option>
                              <option value="repeat-y">Repeat-y</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-1">
                              {isAr ? 'حجم العرض' : 'Display Size'}
                            </label>
                            <select
                              value={selectedBlock.settings.bgSize || 'auto'}
                              onChange={(e) => handleUpdateBlockSetting('bgSize', e.target.value)}
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-bold bg-white"
                            >
                              <option value="auto">{isAr ? 'تلقائي' : 'Auto'}</option>
                              <option value="cover">{isAr ? 'تغطية' : 'Cover'}</option>
                              <option value="contain">{isAr ? 'احتواء' : 'Contain'}</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Typography Control Component */}
                  <BuilderTypographyControl
                    value={typographySettings}
                    onChange={(newTypo) => {
                      setTypographySettings(newTypo);
                      setSiteCustomCode((prev) => ({
                        ...prev,
                        customFontFamily: newTypo.fontFamily || prev.customFontFamily,
                        customFontUrl: newTypo.customFontUrl || prev.customFontUrl,
                      }));
                    }}
                    isAr={isAr}
                  />

                  <button
                    type="button"
                    onClick={() => setSiteCodePanelOpen(true)}
                    className="w-full py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer"
                    style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
                  >
                    <span className="flex items-center gap-2">
                      <Code className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      {isAr ? 'خط مخصص · تنسيقات مخصصة (معزول)' : 'Custom Font · Custom CSS (isolated)'}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" style={{ color: 'var(--muted)' }} />
                  </button>

                  {/* Shadows & Border Radius */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <span className="font-bold text-slate-800 block text-xs">
                      {isAr ? 'الظلال واستدارة الحواف' : 'Elevation & Corner Radius'}
                    </span>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>{isAr ? 'استدارة الحواف' : 'Border Radius (px)'}</span>
                        <span className="font-mono text-indigo-600">{selectedBlock.settings.cardRadius ?? 16}px</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="48"
                        step="2"
                        value={selectedBlock.settings.cardRadius ?? 16}
                        onChange={(e) => handleUpdateBlockSetting('cardRadius', Number(e.target.value))}
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: LAYOUT (FULL ELEMENTOR GRID & FLEXBOX SYSTEM) */}
              {activeTab === 'layout' && (
                <div className="space-y-4">
                  {/* Content Width: Boxed vs Full Width (Step 1 & Screenshot 2) */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-extrabold text-slate-900 text-xs">
                        {isAr ? 'عرض المحتوى' : 'Content Width'}
                      </span>
                      <span className="text-[10px] font-mono text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded">
                        {selectedBlock.settings.contentWidth || 'boxed'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'boxed', labelAr: 'محدد', labelEn: 'Boxed' },
                        { id: 'full', labelAr: 'عرض كامل', labelEn: 'Full Width' },
                      ].map((cw) => {
                        const isAct = (selectedBlock.settings.contentWidth || 'boxed') === cw.id;
                        return (
                          <button
                            key={cw.id}
                            type="button"
                            onClick={() => handleUpdateBlockSetting('contentWidth', cw.id)}
                            className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                              isAct
                                ? 'bg-[color:var(--accent)] text-white border-[color:var(--accent)] shadow-xs'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {isAr ? cw.labelAr : cw.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Columns Gap Presets (Step 2: "ensure column gaps are set to wide") */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-extrabold text-slate-900 text-xs">
                        {isAr ? 'المسافة بين الأعمدة' : 'Columns Gap'}
                      </span>
                      <span className="font-mono text-[color:var(--accent)] text-xs font-extrabold">
                        {selectedBlock.settings.columnGap ?? 16}px
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-bold">
                      {[
                        { labelAr: 'بدون', labelEn: 'No Gap', val: 0 },
                        { labelAr: 'ضيق', labelEn: 'Narrow', val: 8 },
                        { labelAr: 'افتراضي', labelEn: 'Default', val: 16 },
                        { labelAr: 'ممتد', labelEn: 'Extended', val: 24 },
                        { labelAr: 'عريض', labelEn: 'Wide (32px)', val: 32 },
                        { labelAr: 'أعرض', labelEn: 'Wider (48px)', val: 48 },
                      ].map((gap) => {
                        const isCurrent = (selectedBlock.settings.columnGap ?? 16) === gap.val;
                        return (
                          <button
                            key={gap.val}
                            type="button"
                            onClick={() => {
                              handleUpdateBlockSetting('columnGap', gap.val);
                              if (selectedBlock.settings.gapLinked !== false) {
                                handleUpdateBlockSetting('rowGap', gap.val);
                              }
                            }}
                            className={`py-2 px-1 rounded-xl border transition-all cursor-pointer truncate ${
                              isCurrent
                                ? 'bg-[color:var(--accent)] text-white border-[color:var(--accent)] shadow-xs font-black'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {isAr ? gap.labelAr : gap.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Elementor Structure Selector (Screenshot 3 & Step 2: 25, 25, 50) */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                        <LayoutGrid className="w-3.5 h-3.5 text-[color:var(--accent)]" />
                        <span>{isAr ? 'هيكل وبنية الأعمدة' : 'Structure (25, 25, 50)'}</span>
                      </span>
                      <span className="text-[10px] font-mono text-[color:var(--accent)] font-bold bg-[color:var(--portal-50)] px-2 py-0.5 rounded">
                        {selectedBlock.settings.layoutColumns || '1'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { id: '3', labelAr: '33, 33, 33', labelEn: '33, 33, 33' },
                        { id: '25-25-50', labelAr: '٢٥، ٢٥، ٥٠ (مميز)', labelEn: '25, 25, 50 (Featured)' },
                        { id: '50-25-25', labelAr: '50, 25, 25', labelEn: '50, 25, 25' },
                        { id: '25-50-25', labelAr: '25, 50, 25', labelEn: '25, 50, 25' },
                        { id: '16-66-16', labelAr: '16, 66, 16', labelEn: '16, 66, 16' },
                        { id: '4', labelAr: '25, 25, 25, 25', labelEn: '25, 25, 25, 25' },
                      ].map((st) => {
                        const isCurrent = (selectedBlock.settings.layoutColumns || '1') === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleUpdateBlockSetting('layoutColumns', st.id)}
                            className={`py-2 px-2 rounded-xl border text-xs font-bold transition-all cursor-pointer truncate ${
                              isCurrent
                                ? 'bg-[color:var(--accent)] text-white border-[color:var(--accent)] shadow-xs'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {isAr ? st.labelAr : st.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Grid Outline Toggle */}
                  <div className="border border-slate-200 rounded-2xl p-3.5 bg-white shadow-2xs flex items-center justify-between">
                    <div>
                      <span className="font-extrabold text-slate-900 text-xs block">
                        {isAr ? 'مخطط الشبكة التفاعلي' : 'Grid Outline'}
                      </span>
                      <span className="text-[10px] text-slate-500 block">
                        {isAr ? 'إظهار حدود وأعمدة الـ بوضوح' : 'Highlight container & column grid lines'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUpdateBlockSetting('gridOutline', !selectedBlock.settings.gridOutline)}
                      className={`px-3 py-1 rounded-full text-[10px] font-black tracking-wider uppercase transition-all cursor-pointer shadow-xs ${
                        selectedBlock.settings.gridOutline
                          ? 'bg-[color:var(--accent)] text-white ring-2 ring-[color:var(--portal-200)]'
                          : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                      }`}
                    >
                      {selectedBlock.settings.gridOutline ? 'SHOW' : 'HIDE'}
                    </button>
                  </div>

                  {/* Grid Columns Structure & Device Selector */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-black text-slate-900 text-xs flex items-center gap-1.5">
                        <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{isAr ? 'تقسيم وبنية الأعمدة' : 'Columns & Container Structure'}</span>
                      </span>
                      <span className="text-[10px] font-mono text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md font-bold">
                        {selectedBlock.settings.layoutColumns || '1'} {isAr ? 'أعمدة' : 'cols'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
                      {[
                        { key: '1', labelAr: '١ عمود (١٠٠٪)', labelEn: '1 Col (100%)' },
                        { key: '2', labelAr: '٢ متساويان (٥٠/٥٠)', labelEn: '2 Cols (50/50)' },
                        { key: '3', labelAr: '٣ أعمدة (٣٣٪)', labelEn: '3 Cols (33%)' },
                        { key: '4', labelAr: '٤ أعمدة (٢٥٪)', labelEn: '4 Cols (25%)' },
                        { key: '5', labelAr: '٥ أعمدة (٢٠٪)', labelEn: '5 Cols (20%)' },
                        { key: '6', labelAr: '٦ أعمدة (١٦٪)', labelEn: '6 Cols (16%)' },
                        { key: '8', labelAr: '٨ أعمدة (١٢٪)', labelEn: '8 Cols (12%)' },
                        { key: '2-asym-left', labelAr: '٦٦٪ / ٣٣٪', labelEn: 'Asym-L (66/33)' },
                        { key: '2-asym-right', labelAr: '٣٣٪ / ٦٦٪', labelEn: 'Asym-R (33/66)' },
                        { key: 'bento', labelAr: 'شبكة مربعات', labelEn: 'Bento Grid' },
                      ].map((col) => {
                        const isCurrent = (selectedBlock.settings.layoutColumns || '1') === col.key;
                        return (
                          <button
                            key={col.key}
                            type="button"
                            onClick={() => handleUpdateBlockSetting('layoutColumns', col.key)}
                            className={`py-2 px-1 rounded-xl border transition-all cursor-pointer truncate ${
                              isCurrent
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs font-black'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 font-bold'
                            }`}
                          >
                            {isAr ? col.labelAr : col.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Elementor Rows & Flow Controls */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-black text-slate-900 text-xs">
                        {isAr ? 'الصفوف والتدفق التلقائي' : 'Rows & Auto Flow'}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">
                        {selectedBlock.settings.gridRows || 1} fr
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">
                          {isAr ? 'عدد الصفوف' : 'Rows (fr)'}
                        </label>
                        <input
                          type="range"
                          min="1"
                          max="8"
                          step="1"
                          value={selectedBlock.settings.gridRows || 1}
                          onChange={(e) => handleUpdateBlockSetting('gridRows', Number(e.target.value))}
                          className="w-full accent-indigo-600 cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">
                          {isAr ? 'التدفق التلقائي' : 'Auto Flow'}
                        </label>
                        <select
                          value={selectedBlock.settings.autoFlow || 'row'}
                          onChange={(e) => handleUpdateBlockSetting('autoFlow', e.target.value)}
                          className="w-full px-2 py-1 border border-slate-300 rounded-lg text-xs font-bold bg-slate-50"
                        >
                          <option value="row">Row</option>
                          <option value="column">Column</option>
                          <option value="dense">Dense</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Elementor Gaps (Column & Row Gap + Link) */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-black text-slate-900 text-xs">
                        {isAr ? 'المسافات الفاصلة بين العناصر' : 'Gaps (px)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateBlockSetting('gapLinked', !selectedBlock.settings.gapLinked)}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          selectedBlock.settings.gapLinked !== false
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                        title={isAr ? 'ربط / فصل المسافات' : 'Link/Unlink Gaps'}
                      >
                        {selectedBlock.settings.gapLinked !== false ? (
                          <LinkIcon className="w-3.5 h-3.5" />
                        ) : (
                          <UnlinkIcon className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                          <span>{isAr ? 'مسافة الأعمدة' : 'Column Gap'}</span>
                          <span className="font-mono text-indigo-600">{selectedBlock.settings.columnGap ?? 16}px</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="64"
                          step="2"
                          value={selectedBlock.settings.columnGap ?? 16}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            handleUpdateBlockSetting('columnGap', val);
                            if (selectedBlock.settings.gapLinked !== false) {
                              handleUpdateBlockSetting('rowGap', val);
                            }
                          }}
                          className="w-full accent-indigo-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                          <span>{isAr ? 'مسافة الصفوف' : 'Row Gap'}</span>
                          <span className="font-mono text-indigo-600">{selectedBlock.settings.rowGap ?? 16}px</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="64"
                          step="2"
                          value={selectedBlock.settings.rowGap ?? 16}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            handleUpdateBlockSetting('rowGap', val);
                            if (selectedBlock.settings.gapLinked !== false) {
                              handleUpdateBlockSetting('columnGap', val);
                            }
                          }}
                          className="w-full accent-indigo-600 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Elementor Items Alignment & Justification (Screenshot 3) */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <span className="font-black text-slate-900 text-xs block border-b border-slate-100 pb-2">
                      {isAr ? 'المحاذاة وتوزيع العناصر' : 'Items Alignment & Distribution'}
                    </span>

                    {/* Justify Items */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-700">
                        <span>{isAr ? 'محاذاة العناصر أفقياً' : 'Justify Items'}</span>
                        <span className="font-mono text-indigo-600 text-[9px]">{selectedBlock.settings.justifyItems || 'stretch'}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { id: 'start', label: 'Start', icon: AlignLeft },
                          { id: 'center', label: 'Center', icon: AlignCenter },
                          { id: 'end', label: 'End', icon: AlignRight },
                          { id: 'stretch', label: 'Stretch', icon: AlignJustify },
                        ].map((btn) => {
                          const isAct = (selectedBlock.settings.justifyItems || 'stretch') === btn.id;
                          const BIcon = btn.icon;
                          return (
                            <button
                              key={btn.id}
                              type="button"
                              onClick={() => handleUpdateBlockSetting('justifyItems', btn.id)}
                              className={`py-1.5 px-2 rounded-lg border text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                isAct ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <BIcon className="w-3 h-3" />
                              <span>{btn.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Align Items */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-700">
                        <span>{isAr ? 'محاذاة العناصر عمودياً' : 'Align Items'}</span>
                        <span className="font-mono text-indigo-600 text-[9px]">{selectedBlock.settings.alignItems || 'stretch'}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { id: 'start', label: 'Top' },
                          { id: 'center', label: 'Middle' },
                          { id: 'end', label: 'Bottom' },
                          { id: 'stretch', label: 'Stretch' },
                        ].map((btn) => {
                          const isAct = (selectedBlock.settings.alignItems || 'stretch') === btn.id;
                          return (
                            <button
                              key={btn.id}
                              type="button"
                              onClick={() => handleUpdateBlockSetting('alignItems', btn.id)}
                              className={`py-1.5 px-2 rounded-lg border text-[10px] font-bold flex items-center justify-center transition-all cursor-pointer ${
                                isAct ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <span>{btn.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Justify Content */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-700">
                        <span>{isAr ? 'توزيع المحتوى' : 'Justify Content'}</span>
                        <span className="font-mono text-indigo-600 text-[9px]">{selectedBlock.settings.justifyContent || 'start'}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { id: 'start', label: 'Start' },
                          { id: 'center', label: 'Center' },
                          { id: 'end', label: 'End' },
                          { id: 'space-between', label: 'Between' },
                          { id: 'space-around', label: 'Around' },
                          { id: 'space-evenly', label: 'Evenly' },
                        ].map((btn) => {
                          const isAct = (selectedBlock.settings.justifyContent || 'start') === btn.id;
                          return (
                            <button
                              key={btn.id}
                              type="button"
                              onClick={() => handleUpdateBlockSetting('justifyContent', btn.id)}
                              className={`py-1 px-1.5 rounded-lg border text-[9px] font-bold flex items-center justify-center transition-all cursor-pointer ${
                                isAct ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <span>{btn.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Pixel Responsive Spacing (Padding & Margins) */}
                  <div className="border border-slate-200 rounded-2xl p-4 bg-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="font-black text-slate-900 text-xs">
                        {isAr ? 'التحكم بالمسافات بالبكسل' : 'Pixel Responsive Controls'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>{isAr ? 'الهامش الداخلي العلوي' : 'Padding Top (px)'}</span>
                        <span className="font-mono text-indigo-600">
                          {device === 'mobile' ? (selectedBlock.settings.mobilePaddingTop ?? 24) : (selectedBlock.settings.paddingTop ?? 40)}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="140"
                        step="4"
                        value={device === 'mobile' ? (selectedBlock.settings.mobilePaddingTop ?? 24) : (selectedBlock.settings.paddingTop ?? 40)}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (device === 'mobile') handleUpdateBlockSetting('mobilePaddingTop', val);
                          else handleUpdateBlockSetting('paddingTop', val);
                        }}
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                        <span>{isAr ? 'الهامش الداخلي السفلي' : 'Padding Bottom (px)'}</span>
                        <span className="font-mono text-indigo-600">
                          {device === 'mobile' ? (selectedBlock.settings.mobilePaddingBottom ?? 24) : (selectedBlock.settings.paddingBottom ?? 40)}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="140"
                        step="4"
                        value={device === 'mobile' ? (selectedBlock.settings.mobilePaddingBottom ?? 24) : (selectedBlock.settings.paddingBottom ?? 40)}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (device === 'mobile') handleUpdateBlockSetting('mobilePaddingBottom', val);
                          else handleUpdateBlockSetting('paddingBottom', val);
                        }}
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}
                </>
              )}

              {/* TAB 5: CUSTOM CODE (HTML / CSS / JS) */}
              {activeTab === 'code' && (
                <div className="space-y-4">
                  <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-[11px] text-indigo-900 leading-relaxed">
                    {isAr ? 'يمكنك هنا إضافة أكواد مخصصة تُنفَّذ بأمان داخل نطاق هذا القسم فقط دون التأثير على بقية المتجر.' : 'Add custom HTML, CSS, and JavaScript scoped safely to this section in an isolated runtime.'}
                  </div>

                  {/* Custom HTML */}
                  <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-1.5">
                    <span className="font-bold text-slate-800 text-xs flex items-center justify-between">
                      <span>{isAr ? 'كود مخصص' : 'Custom HTML'}</span>
                      <span className="text-[10px] font-mono text-slate-400">Sandbox</span>
                    </span>
                    <textarea
                      rows={4}
                      value={selectedBlock.customHtml || ''}
                      onChange={(e) => handleUpdateBlockCode('customHtml', e.target.value)}
                      placeholder="<div class='custom-badge'>Exclusive Offer</div>"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono bg-slate-50"
                    />
                  </div>

                  {/* Custom CSS */}
                  <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-1.5">
                    <span className="font-bold text-slate-800 text-xs flex items-center justify-between">
                      <span>{isAr ? 'كود مخصص' : 'Custom CSS'}</span>
                      <span className="text-[10px] font-mono text-slate-400">Scoped</span>
                    </span>
                    <textarea
                      rows={5}
                      value={selectedBlock.customCss || ''}
                      onChange={(e) => handleUpdateBlockCode('customCss', e.target.value)}
                      placeholder={`#selia_block_${selectedBlock.id} {\n  transition: all 0.3s ease;\n}`}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono bg-slate-50"
                    />
                  </div>

                  {/* Custom JS */}
                  <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-1.5">
                    <span className="font-bold text-slate-800 text-xs flex items-center justify-between">
                      <span>{isAr ? 'كود مخصص' : 'Custom JavaScript'}</span>
                      <span className="text-[10px] font-mono text-slate-400">Isolated</span>
                    </span>
                    <textarea
                      rows={4}
                      value={selectedBlock.customJs || ''}
                      onChange={(e) => handleUpdateBlockCode('customJs', e.target.value)}
                      placeholder="// console.log('Section mounted', sectionId);"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono bg-slate-50"
                    />
                  </div>
                </div>
              )}

            </div>

            {/* Inspector Footer — only for non–Top-Bar (Top Bar has its own Save inside scroll) */}
            {!(
              selectedBlock?.type === 'top_bar' ||
              selectedBlock?.id === 'top_bar' ||
              ((activeStore?.id === 'store-souq-default' || activeStore?.slug === 'souq-default') &&
                (selectedBlock?.type === 'announcement' || selectedBlock?.type === 'announcement_bar'))
            ) && (
              <div className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePublishLive}
                  className="w-full py-2.5 rounded-xl unity-btn-primary text-white font-extrabold text-xs shadow-md cursor-pointer flex items-center justify-center gap-2 transition-all hover:scale-[1.01]"
                >
                  <Send className="w-3.5 h-3.5 rtl:-scale-x-100" />
                  <span>{isAr ? 'تطبيق ونشر التعديلات فوراً' : 'Apply & Publish Changes Live'}</span>
                </button>
              </div>
            )}
          </aside>
        </>
        ) : null}
      </div>

      {/* ========================================================
          MOBILE BOTTOM ACTION BAR (Touch-first for Mobile/Tablet)
          ======================================================== */}
      {screenSize.isMobile && !previewModeOnly && (
        <div className="fixed bottom-0 inset-x-0 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 z-40 px-3 flex items-center justify-between shadow-xl lg:hidden">
          {/* Toggle Blocks Sheet */}
          <button
            type="button"
            onClick={() => {
              setLeftSidebarVisible(!leftSidebarVisible);
              setRightSidebarVisible(false);
            }}
            className={`flex flex-col items-center gap-0.5 py-1 px-2 rounded-xl text-[10px] font-bold cursor-pointer transition-colors ${
              leftSidebarVisible ? 'text-indigo-600 font-black' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>{isAr ? 'الأقسام' : 'Blocks'}</span>
          </button>

          {/* Toggle Inspector Sheet */}
          <button
            type="button"
            onClick={() => {
              setRightSidebarVisible(!rightSidebarVisible);
              setLeftSidebarVisible(false);
            }}
            className={`flex flex-col items-center gap-0.5 py-1 px-2 rounded-xl text-[10px] font-bold cursor-pointer transition-colors ${
              rightSidebarVisible ? 'text-indigo-600 font-black' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>{isAr ? 'المفتش' : 'Inspector'}</span>
          </button>

          {/* Device Switcher Quick Toggle */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 gap-0.5">
            {[
              { mode: 'mobile' as DeviceMode, icon: <Smartphone className="w-3.5 h-3.5" />, title: isAr ? 'جوال' : 'Mobile' },
              { mode: 'tablet' as DeviceMode, icon: <Tablet className="w-3.5 h-3.5" />, title: isAr ? 'جهاز لوحي' : 'Tablet' },
              { mode: 'desktop' as DeviceMode, icon: <Monitor className="w-3.5 h-3.5" />, title: isAr ? 'حاسوب' : 'Desktop' },
            ].map((d) => (
              <button
                key={d.mode}
                type="button"
                onClick={() => setDevice(d.mode)}
                className={`p-1 rounded-md cursor-pointer transition-all ${
                  device === d.mode
                    ? 'bg-white text-indigo-700 shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title={d.title}
              >
                {d.icon}
              </button>
            ))}
          </div>

          {/* Undo / Redo / Copy / Paste / Duplicate */}
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className="p-2 text-slate-600 disabled:opacity-20 cursor-pointer"
            title={isAr ? 'تراجع' : 'Undo'}
          >
            <Undo2 className="w-4 h-4 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIndex >= history.length - 1}
            className="p-2 text-slate-600 disabled:opacity-20 cursor-pointer"
            title={isAr ? 'إعادة' : 'Redo'}
          >
            <Redo2 className="w-4 h-4 rtl:-scale-x-100" />
          </button>
          <button
            type="button"
            onClick={() => handleCopyBlock(selectedBlockId)}
            disabled={!selectedBlockId || isFixedChromeBlock(blocks.find((b) => b.id === selectedBlockId))}
            className="p-2 text-slate-600 disabled:opacity-20 cursor-pointer"
            title={isAr ? 'نسخ' : 'Copy'}
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handlePasteBlock}
            disabled={!blockClipboard}
            className="p-2 text-slate-600 disabled:opacity-20 cursor-pointer"
            title={isAr ? 'لصق' : 'Paste'}
          >
            <ClipboardPaste className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => selectedBlockId && handleDuplicateBlock(selectedBlockId)}
            disabled={!selectedBlockId || isFixedChromeBlock(blocks.find((b) => b.id === selectedBlockId))}
            className="p-2 text-slate-600 disabled:opacity-20 cursor-pointer"
            title={isAr ? 'تكرار' : 'Duplicate'}
          >
            <CopyPlus className="w-4 h-4" />
          </button>

          {/* Quick Publish Live */}
          <button
            type="button"
            onClick={handlePublishLive}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center gap-1 shadow-md shadow-indigo-200 cursor-pointer active:scale-95 transition-transform"
          >
            <Send className="w-3.5 h-3.5 rtl:-scale-x-100" />
            <span>{isAr ? 'نشر' : 'Publish'}</span>
          </button>
        </div>
      )}

      {/* ========================================================
          3. ADD SECTION MODAL
          ======================================================== */}
      <BuilderAddSectionModal
        isOpen={showAddSectionModal}
        onClose={() => setShowAddSectionModal(false)}
        onAddSection={handleAddNewSection}
        isAr={isAr}
        supportedSections={activeThemeManifest?.supportedSections}
        storeCategory={activeStore.category}
        themeName={isAr ? activeThemeManifest?.nameAr : activeThemeManifest?.name}
      />

      {/* ========================================================
          4. ICON LIBRARY MODAL
          ======================================================== */}
      <IconLibraryModal
        isOpen={showIconLibrary}
        onClose={() => setShowIconLibrary(false)}
        selectedIconId={mobileMenuIcon}
        onSelectIcon={(id) => {
          setMobileMenuIcon(id);
          toast(isAr ? 'تم تحديث أيقونة القائمة بنجاح' : 'Mobile menu icon updated', 'success');
        }}
        isAr={isAr}
        title={isAr ? 'اختر أيقونة زر قائمة الموبايل' : 'Select Mobile Menu Toggle Icon'}
      />

      {siteCodePanelOpen && (
        <GlobalModal
          onClose={() => setSiteCodePanelOpen(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'خط مخصص وتنسيقات مخصصة' : 'Custom Font and Custom CSS'}
          backdropClassName="!bg-slate-950/40"
          contentClassName="w-full max-w-[min(92vw,26rem)] mx-3 sm:mx-4 max-h-[min(88dvh,34rem)] p-0"
        >
          {/* Outer shell: border + radius + overflow hidden — scrollbar never clips the border */}
          <div
            className="flex flex-col w-full max-h-[min(88dvh,34rem)] rounded-2xl border shadow-xl overflow-hidden"
            style={{
              color: 'var(--text)',
              background:
                'linear-gradient(165deg, color-mix(in srgb, var(--surface) 82%, transparent), color-mix(in srgb, var(--surface) 58%, transparent))',
              backdropFilter: 'blur(18px) saturate(1.3)',
              WebkitBackdropFilter: 'blur(18px) saturate(1.3)',
              borderColor: 'color-mix(in srgb, #ffffff 55%, var(--border))',
              boxShadow:
                '0 16px 40px color-mix(in srgb, var(--text) 14%, transparent), inset 0 1px 0 color-mix(in srgb, #ffffff 50%, transparent)',
            }}
            data-glass-modal="site-code"
          >
            <div
              className="flex items-center justify-between gap-2 shrink-0 px-3 pt-3 pb-2 border-b"
              style={{
                borderColor: 'color-mix(in srgb, #ffffff 35%, var(--border))',
                background: 'color-mix(in srgb, var(--surface) 75%, transparent)',
              }}
            >
              <h2 className="text-[13px] font-black tracking-tight">
                {isAr ? 'خط مخصص وتنسيقات مخصصة' : 'Custom Font & Custom CSS'}
              </h2>
              <button
                type="button"
                onClick={() => setSiteCodePanelOpen(false)}
                className="p-1.5 rounded-lg border cursor-pointer shrink-0"
                style={{
                  color: 'var(--muted)',
                  borderColor: 'color-mix(in srgb, #ffffff 40%, var(--border))',
                  background: 'color-mix(in srgb, var(--surface) 55%, transparent)',
                }}
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {/* Scroll only inside — clipped by parent overflow:hidden + radius */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2.5">
              <BuilderSiteCodePanel
                storeId={activeStore.id}
                isAr={isAr}
                value={siteCustomCode}
                onChange={(next) => {
                  setSiteCustomCode(next);
                  if (next.customFontFamily) {
                    setTypographySettings((prev) => ({
                      ...prev,
                      fontFamily: next.customFontFamily || prev.fontFamily,
                      customFontUrl: next.customFontUrl || prev.customFontUrl,
                    }));
                  }
                  setHasUnsavedChanges(true);
                }}
                saving={siteCodeSaving}
                onSave={async (next) => {
                  setSiteCodeSaving(true);
                  try {
                    const full = readAllThemeSettings(activeStore.id, activeStore);
                    full.customCode = next;
                    full.general = {
                      ...full.general,
                      fontFamily: next.customFontFamily || full.general.fontFamily,
                      customFontUrl: next.customFontUrl || full.general.customFontUrl,
                    };
                    writeAllThemeSettings(activeStore.id, full, currentThemeId);
                    applyStoreCustomCodeLive(activeStore.id, next);
                    setSiteCustomCode(next);
                    toast(
                      isAr ? 'تم حفظ الخط والتنسيقات لهذا المتجر' : 'Font and CSS saved for this store',
                      'success',
                    );
                    setSiteCodePanelOpen(false);
                  } catch {
                    toast(isAr ? 'تعذر الحفظ' : 'Save failed', 'error');
                  } finally {
                    setSiteCodeSaving(false);
                  }
                }}
              />
            </div>
          </div>
        </GlobalModal>
      )}

      {/* ========================================================
          5. DYNAMIC SHORTCODE GENERATOR MODAL
          ======================================================== */}
      <ShortcodeGeneratorModal
        isOpen={showShortcodeModal}
        onClose={() => setShowShortcodeModal(false)}
        onInsertShortcode={(sc) => {
          const parsed = parseShortcode(sc);
          if (parsed && selectedBlock) {
            handleUpdateBlockSetting('shortcode', sc);
            if (parsed.filterType) handleUpdateBlockSetting('filterType', parsed.filterType);
            if (parsed.categorySlug) handleUpdateBlockSetting('categorySlug', parsed.categorySlug);
            if (parsed.brandName) handleUpdateBlockSetting('brandName', parsed.brandName);
            if (parsed.limit) handleUpdateBlockSetting('limit', parsed.limit);
            if (parsed.columns) handleUpdateBlockSetting('columns', parsed.columns);
            if (parsed.layout) handleUpdateBlockSetting('layout', parsed.layout);
            if (parsed.titleAr) handleUpdateBlockSetting('titleAr', parsed.titleAr);
          }
          setShowShortcodeModal(false);
        }}
      />

      {/* ========================================================
          6. SAVE AS CUSTOM TEMPLATE MODAL
          ======================================================== */}
      {showSaveCustomTplModal && (
        <GlobalModal
          onClose={() => setShowSaveCustomTplModal(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'حفظ التصميم كقالب مخصص للمتجر' : 'Save as Custom Template'}
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <BookmarkPlus className="w-5 h-5 text-indigo-600" />
                <span>{isAr ? 'حفظ التصميم كقالب مخصص للمتجر' : 'Save as Custom Template'}</span>
              </span>
              <button
                type="button"
                onClick={() => setShowSaveCustomTplModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {isAr
                ? 'سيتم حفظ هذا التنسيق في مكتبة قوالب متجرك لإعادة استخدامه في أي وقت وبشكل معزول تماماً.'
                : 'This customized section style will be stored in your store library for future reuse.'}
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isAr ? 'الاسم' : 'Name'}
                </label>
                <input
                  type="text"
                  dir={isAr ? 'rtl' : 'ltr'}
                  value={isAr ? customTplNameAr : customTplNameEn}
                  onChange={(e) =>
                    isAr ? setCustomTplNameAr(e.target.value) : setCustomTplNameEn(e.target.value)
                  }
                  placeholder={isAr ? selectedBlock.titleAr : selectedBlock.titleEn}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isAr ? 'وصف القالب:' : 'Description:'}
                </label>
                <textarea
                  rows={2}
                  value={customTplDescAr}
                  onChange={(e) => {
                    setCustomTplDescAr(e.target.value);
                    setCustomTplDescEn(e.target.value);
                  }}
                  placeholder={isAr ? 'وصف اختياري لتسهيل معرفة القالب لاحقاً' : 'Optional description'}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSaveCustomTplModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSaveAsCustomTemplate}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-100 cursor-pointer"
              >
                {isAr ? 'حفظ في مكتبتي' : 'Save Template'}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}

      {/* ========================================================
          7. COLUMN WIDGET PICKER MODAL (Elementor Pro Column Module (+)
          ======================================================== */}
      {columnPickerTarget && (
        <GlobalModal
          onClose={() => setColumnPickerTarget(null)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'إدراج عنصر في العمود' : `Insert Module in Column #${columnPickerTarget.colIdx + 1}`}
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[color:var(--accent)] text-white flex items-center justify-center font-black text-sm shadow-xs">
                  +
                </span>
                <div>
                  <span className="font-extrabold text-sm text-slate-900 block">
                    {isAr ? `إدراج عنصر في العمود رقم` : `Insert Module in Column #${columnPickerTarget.colIdx + 1}`}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium block">
                    {isAr ? 'اختر الويدجت المطلوب إضافته داخل هذا العمود مباشرة' : 'Choose a module to drop into this column'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setColumnPickerTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto p-1">
              {isCoffeeStore ? (
                getCoffeePageBuilderWidgetCatalog()
                  .filter((w) => w.type !== 'columns_container')
                  .map((w) => {
                    const WIcon = w.icon;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() =>
                          handleAddWidgetToColumn(
                            columnPickerTarget.blockId,
                            columnPickerTarget.colIdx,
                            w.type,
                            isAr ? w.titleAr : w.titleEn,
                            { ...w.defaultSettings },
                          )
                        }
                        className="p-3 rounded-2xl border-2 border-slate-200 hover:border-[color:var(--accent)] hover:bg-[color:var(--portal-50)]/30 text-start flex flex-col gap-1 transition-all group cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-lg bg-slate-100 text-[color:var(--accent)] flex items-center justify-center">
                          <WIcon className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-black text-slate-800">
                          {isAr ? w.titleAr : w.titleEn}
                        </span>
                      </button>
                    );
                  })
              ) : (
                <>
              {/* Step 3 Module 1: Counter Number Label 82px */}
              <button
                type="button"
                onClick={() =>
                  handleAddWidgetToColumn(
                    columnPickerTarget.blockId,
                    columnPickerTarget.colIdx,
                    'counter_label',
                    String(columnPickerTarget.colIdx + 1),
                    { text: String(columnPickerTarget.colIdx + 1), fontSize: 82 }
                  )
                }
                className="p-3 rounded-2xl border-2 border-slate-200 hover:border-[color:var(--accent)] hover:bg-[color:var(--portal-50)]/20 text-start flex flex-col gap-1 transition-all group cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xl font-black text-[color:var(--accent)] group-hover:scale-110 transition-transform">
                    {columnPickerTarget.colIdx + 1}
                  </span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[color:var(--portal-50)] text-[color:var(--accent)]">82px</span>
                </div>
                <span className="text-xs font-black text-slate-800">
                  {isAr ? 'رقم تسلسلي كبير' : 'Counter Number (82px)'}
                </span>
                <span className="text-[10px] text-slate-500 leading-tight">
                  {isAr ? 'رقم الترتيب المخصص بحجم كبير كما في الخطوة ٣' : 'Huge 82px counter label as per tutorial Step 3'}
                </span>
              </button>

              {/* Step 3 Module 2: Heading H3 */}
              <button
                type="button"
                onClick={() =>
                  handleAddWidgetToColumn(
                    columnPickerTarget.blockId,
                    columnPickerTarget.colIdx,
                    'heading',
                    'Featured Category',
                    { textAr: '', textEn: '', tag: 'h3', htmlTag: 'h3', level: 'h3' }
                  )
                }
                className="p-3 rounded-2xl border-2 border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/20 text-start flex flex-col gap-1 transition-all group cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <Type className="w-5 h-5 text-indigo-600 group-hover:scale-110 transition-transform" />
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">{isAr ? 'مستوى ٣' : 'Level 3'}</span>
                </div>
                <span className="text-xs font-black text-slate-800">
                  {isAr ? 'عنوان التصنيف' : 'Category heading'}
                </span>
                <span className="text-[10px] text-slate-500 leading-tight">
                  {isAr ? 'عنوان للتصنيف بمستوى ثالث' : 'Category heading at level three'}
                </span>
              </button>

              {/* Step 3 Module 3: Typer Articles */}
              <button
                type="button"
                onClick={() =>
                  handleAddWidgetToColumn(
                    columnPickerTarget.blockId,
                    columnPickerTarget.colIdx,
                    'featured_posts',
                    'Typer Articles',
                    { postSource: 'latest', maxPosts: 2, showImage: true, showMeta: true, showTag: true }
                  )
                }
                className="p-3 rounded-2xl border-2 border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/20 text-start flex flex-col gap-1 transition-all group cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <BookOpen className="w-5 h-5 text-emerald-600 group-hover:scale-110 transition-transform" />
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">Articles</span>
                </div>
                <span className="text-xs font-black text-slate-800">
                  {isAr ? 'مقالات' : 'Typer Articles Module'}
                </span>
                <span className="text-[10px] text-slate-500 leading-tight">
                  {isAr ? 'أحدث أو أشهر المقالات مع الصور وبيانات الميتا' : 'Latest or Most Liked articles with thumbnails & meta'}
                </span>
              </button>

              {/* General Text */}
              <button
                type="button"
                onClick={() =>
                  handleAddWidgetToColumn(
                    columnPickerTarget.blockId,
                    columnPickerTarget.colIdx,
                    'text_editor',
                    'Text Editor',
                    { content: isAr ? 'أدخل النص التوضيحي هنا...' : 'Enter your column paragraph here...' }
                  )
                }
                className="p-3 rounded-2xl border-2 border-slate-200 hover:border-amber-500 hover:bg-amber-50/20 text-start flex flex-col gap-1 transition-all group cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <FileText className="w-5 h-5 text-amber-600 group-hover:scale-110 transition-transform" />
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">Text</span>
                </div>
                <span className="text-xs font-black text-slate-800">
                  {isAr ? 'محرر نصوص' : 'Text Editor Module'}
                </span>
                <span className="text-[10px] text-slate-500 leading-tight">
                  {isAr ? 'فقرة نصية حرة قابلة للتعديل' : 'Rich paragraph block'}
                </span>
              </button>
                </>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setColumnPickerTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Close'}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(builderOverlay, document.body);
  }
  return builderOverlay;
};

export const VisualThemeBuilder: React.FC<VisualThemeBuilderProps> = (props) => {
  if (!props.isOpen) return null;
  return (
    <BuilderProviders themeId={props.themeId}>
      <VisualThemeBuilderInner {...props} />
    </BuilderProviders>
  );
};

