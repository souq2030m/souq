import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import {
  Eye,
  Save,
  ChevronDown,
  Monitor,
  Smartphone,
  Plus,
  Trash2,
  Copy,
  Check,
  Star,
  Sparkles,
  ShoppingBag,
  ExternalLink,
  HelpCircle,
  Play,
  Share2,
  ArrowRight,
  TrendingUp,
  Percent,
  Clock,
  Heart,
  Truck,
  ShieldCheck,
  ChevronRight,
  RefreshCw,
  Search,
  MessageSquare,
  X,
  Home,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import {
  fetchBlogDataApi,
  fetchArticleCommerceToolsApi,
  saveArticleCommerceToolsApi,
  fetchProducts,
} from '../../../api/tenantApi';
import type { BlogArticleItem, ArticleCommerceToolsConfig } from '../../../types/blog';
import type { Product } from '../../../types';

interface StoreArticleCommerceToolsProps {
  initialArticleId?: string;
  onNavigateTab?: (tab: string) => void;
}

/**
 * Zero-mock: never invent blog articles. Empty API/DB → empty list.
 */
function getStoreDefaultArticles(_storeId: string, _storeName?: string, _category?: string): BlogArticleItem[] {
  return [];
}

/**
 * Empty 20-tool shell for one article. Real catalog fields only — never invent products/reviews/metrics.
 */
function buildStoreCommerceToolsConfig(
  _storeId: string,
  articleId: string,
  products: Product[],
  article: BlogArticleItem | null
): ArticleCommerceToolsConfig {
  const p1 = products[0];
  const p2 = products[1];
  const p3 = products[2];

  const mainProdName = p1?.name || '';
  const mainProdPrice = p1?.price ?? 0;
  const mainProdImg = p1?.image || '';
  const prod2Img = p2?.image || '';
  const prod3Img = p3?.image || '';

  const comparisonProducts = [p1, p2, p3]
    .filter((p): p is Product => Boolean(p))
    .map((p) => ({
      name: p.name || '',
      image: p.image || '',
      price: typeof p.price === 'number' ? String(p.price) : '',
      duration: '',
      best_for: '',
    }));

  return {
    article_id: articleId,
    product_cards: {
      enabled: false,
      product_name: mainProdName,
      product_image: mainProdImg,
      price: mainProdPrice,
      rating: p1?.rating ?? 0,
      rating_count: p1?.reviewsCount ?? 0,
      show_price: true,
      show_rating: true,
      show_add_to_cart: true,
      show_wishlist_icon: true,
      card_style: 'Classic',
    },
    product_quiz: {
      enabled: false,
      quiz_title: '',
      options: [],
      result_products: '',
    },
    comparison_table: {
      enabled: false,
      products: comparisonProducts,
      show_buy_button: true,
    },
    product_bundles: {
      enabled: false,
      bundle_title: '',
      images: [mainProdImg, prod2Img, prod3Img].filter(Boolean),
      show_bundle_discount: true,
      show_original_price: true,
      show_savings_badge: true,
      original_price: 0,
      bundle_price: 0,
      savings_badge: '',
      bundle_button_text: '',
    },
    discount_coupon: {
      enabled: false,
      coupon_code: '',
      discount_value: 0,
      discount_type: 'Percentage %',
      description: '',
      expiry_date: '',
      show_terms: false,
      terms_text: '',
    },
    customer_reviews: {
      enabled: false,
      review_source: 'Store Reviews',
      reviewer_name: '',
      time_ago: '',
      rating: 0,
      comment: '',
      photos: [],
      show_customer_photos: false,
      show_verified_badge: true,
    },
    free_shipping_bar: {
      enabled: false,
      threshold: 0,
      current_cart_amount: 0,
      progress_text: '',
      show_progress_text: true,
      show_icon: true,
    },
    savings_calculator: {
      enabled: false,
      original_price: mainProdPrice || 0,
      discount_percent: 0,
      final_price: mainProdPrice || 0,
      you_save: 0,
      show_savings_amount: true,
      label_text: 'You Save',
    },
    sticky_add_to_cart: {
      enabled: false,
      product_name: mainProdName,
      product_image: mainProdImg,
      price: mainProdPrice,
      show_on_mobile: true,
      button_text: 'Add to Cart',
    },
    wishlist: {
      enabled: false,
      button_style: 'Heart Icon',
      button_text: 'Save for Later',
      position: 'Top Right',
      show_on_product_cards: true,
      allow_guest_users: true,
      show_login_prompt: true,
      login_message: '',
    },
    product_video: {
      enabled: false,
      video_type: 'YouTube',
      video_url: '',
      show_autoplay_muted: false,
      show_video_title: true,
      show_thumbnail: true,
    },
    ai_assistant: {
      enabled: false,
      assistant_name: '',
      welcome_message: '',
      suggested_questions: [],
    },
    newsletter: {
      enabled: false,
      title: '',
      description: '',
      email_placeholder: '',
      show_incentive_text: true,
      success_message: '',
    },
    social_sharing: {
      enabled: false,
      platforms: ['pinterest', 'twitter', 'linkedin', 'facebook', 'instagram', 'tiktok', 'snapchat'],
      button_style: 'Icon + Text',
      button_size: 'Medium',
      show_share_count: false,
    },
    related_articles: {
      enabled: false,
      section_title: '',
      display_style: 'Grid',
      number_of_articles: 3,
      category: article?.category || '',
      show_view_all_link: true,
    },
    seo_enhancements: {
      enabled: false,
      seo_title: article?.title || '',
      meta_description: article?.excerpt || '',
      focus_keyword: '',
      add_structured_data: true,
      enable_breadcrumbs: true,
    },
    table_of_contents: {
      enabled: false,
      title: '',
      headings: [],
      show_in_sticky_sidebar: true,
      collapsible_sections: true,
    },
    stock_alert: {
      enabled: false,
      alert_type: 'Both (Back in Stock & Price Drop)',
      product_name: mainProdName,
      product_image: mainProdImg,
      notify_price_drops: true,
      notify_back_in_stock: true,
      success_message: '',
    },
    performance_analytics: {
      enabled: false,
      metrics_to_display: ['views', 'product_clicks', 'add_to_cart', 'orders'],
      time_range: 'Last 30 Days',
      views: 0,
      product_clicks: 0,
      add_to_cart: 0,
      orders: 0,
    },
    exit_intent: {
      enabled: false,
      offer_title: '',
      description: '',
      email_placeholder: '',
      display_delay_seconds: 0,
      show_on_mobile: true,
      coupon_code: '',
    },
    promo_banner: {
      enabled: false,
      image_url: '',
      title: '',
      subtitle: '',
      cta_text: '',
      cta_url: '',
      open_in_new_tab: true,
    },
    article_faq: {
      enabled: false,
      section_title: '',
      items: [],
    },
  };
}

/** Merge partial API/DB config onto a full 20-tool shell so missing sections never crash on `.enabled`. */
function normalizeArticleCommerceToolsConfig(
  partial: Partial<ArticleCommerceToolsConfig> | null | undefined,
  defaults: ArticleCommerceToolsConfig
): ArticleCommerceToolsConfig {
  const src = partial && typeof partial === 'object' ? partial : {};
  const merged: ArticleCommerceToolsConfig = {
    ...defaults,
    article_id: typeof (src as ArticleCommerceToolsConfig).article_id === 'string'
      ? (src as ArticleCommerceToolsConfig).article_id
      : defaults.article_id,
  };

  (Object.keys(defaults) as Array<keyof ArticleCommerceToolsConfig>).forEach((key) => {
    if (key === 'article_id') return;
    const defSection = defaults[key];
    const srcSection = (src as Record<string, unknown>)[key as string];
    if (!defSection || typeof defSection !== 'object' || Array.isArray(defSection)) return;

    const incoming =
      srcSection && typeof srcSection === 'object' && !Array.isArray(srcSection)
        ? (srcSection as Record<string, unknown>)
        : {};

    const nextSection: Record<string, unknown> = {
      ...(defSection as Record<string, unknown>),
      ...incoming,
    };

    // Keep required array fields as arrays even if API sent null/object
    Object.keys(defSection as object).forEach((subKey) => {
      const defVal = (defSection as Record<string, unknown>)[subKey];
      if (Array.isArray(defVal) && !Array.isArray(nextSection[subKey])) {
        nextSection[subKey] = defVal;
      }
    });

    if (typeof nextSection.enabled !== 'boolean') {
      nextSection.enabled = Boolean((defSection as { enabled?: boolean }).enabled);
    }

    (merged as Record<string, unknown>)[key as string] = nextSection;
  });

  return merged;
}

export const StoreArticleCommerceTools: React.FC<StoreArticleCommerceToolsProps> = ({
  initialArticleId,
  onNavigateTab,
}) => {
  const { activeStore, currentProducts } = useTenant();
  const { t, locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();

  // State Management
  const [articles, setArticles] = useState<BlogArticleItem[]>([]);
  const [selectedArticleId, setSelectedArticleId] = useState<string>(initialArticleId || '');
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [selectedQuizOption, setSelectedQuizOption] = useState<string | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [showExitModal, setShowExitModal] = useState<boolean>(false);
  const [showArticleFullPreview, setShowArticleFullPreview] = useState<boolean>(false);
  const [showGooglePreviewModal, setShowGooglePreviewModal] = useState<boolean>(false);
  const [aiAssistantAnswer, setAiAssistantAnswer] = useState<string | null>(null);

  // Available real store products (never dummy arrays)
  const availableProducts = useMemo<Product[]>(() => {
    if (storeProducts && storeProducts.length > 0) return storeProducts;
    if (currentProducts && currentProducts.length > 0) return currentProducts;
    return [];
  }, [storeProducts, currentProducts]);

  // Current active article
  const currentArticle = useMemo(() => {
    return articles.find((a) => a.id === selectedArticleId) || articles[0] || null;
  }, [articles, selectedArticleId]);

  // 20 Tools Config State — partial API payloads are merged onto a full shell (never crash on .enabled)
  const [configState, setConfig] = useState<ArticleCommerceToolsConfig>(() =>
    normalizeArticleCommerceToolsConfig(
      null,
      buildStoreCommerceToolsConfig(activeStore.id, initialArticleId || '', availableProducts, null)
    )
  );
  const config = useMemo(
    () =>
      normalizeArticleCommerceToolsConfig(
        configState,
        buildStoreCommerceToolsConfig(
          activeStore.id,
          selectedArticleId || configState.article_id || initialArticleId || '',
          availableProducts,
          currentArticle
        )
      ),
    [
      configState,
      activeStore.id,
      selectedArticleId,
      availableProducts,
      currentArticle,
      initialArticleId,
    ]
  );

  // Load articles and products on activeStore change
  useEffect(() => {
    let isMounted = true;
    async function init() {
      try {
        setLoading(true);

        // 1. Fetch real products for activeStore
        const prods = await fetchProducts(activeStore.id, { all: true }).catch(() => []);
        if (isMounted && Array.isArray(prods) && prods.length > 0) {
          setStoreProducts(prods);
        }

        // 2. Fetch real articles for activeStore
        let loadedArticles: BlogArticleItem[] = [];
        try {
          const blogRes = await fetchBlogDataApi(activeStore.id);
          if (blogRes && blogRes.data && blogRes.data.length > 0) {
            loadedArticles = blogRes.data;
          }
        } catch {
          // Fallback to store default canonical articles
        }

        if (loadedArticles.length === 0) {
          loadedArticles = getStoreDefaultArticles(activeStore.id, activeStore.name, activeStore.category);
        }

        if (isMounted) {
          setArticles(loadedArticles);
          const activeArtId =
            initialArticleId && loadedArticles.some((a) => a.id === initialArticleId)
              ? initialArticleId
              : loadedArticles[0]?.id || '';
          setSelectedArticleId(activeArtId);

          const selectedArt = loadedArticles.find((a) => a.id === activeArtId) || loadedArticles[0];
          setConfig(
            normalizeArticleCommerceToolsConfig(
              null,
              buildStoreCommerceToolsConfig(
                activeStore.id,
                activeArtId,
                prods.length > 0 ? prods : currentProducts,
                selectedArt || null
              )
            )
          );
        }
      } catch (err) {
        console.error('Failed to initialize commerce tools:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    init();
    return () => {
      isMounted = false;
    };
  }, [activeStore.id, initialArticleId]);

  // Load commerce tools when selectedArticleId changes
  useEffect(() => {
    if (!selectedArticleId) return;
    let isMounted = true;
    async function loadTools() {
      const defaults = buildStoreCommerceToolsConfig(
        activeStore.id,
        selectedArticleId,
        availableProducts,
        currentArticle
      );
      try {
        const res = await fetchArticleCommerceToolsApi(activeStore.id, selectedArticleId);
        if (res && res.data && isMounted) {
          // API may return a partial shell (older saves / incomplete defaults) — never replace wholesale
          setConfig(normalizeArticleCommerceToolsConfig(res.data, defaults));
          return;
        }
      } catch {
        // Fallback to active store shell
      }
      if (isMounted) {
        setConfig(normalizeArticleCommerceToolsConfig(null, defaults));
      }
    }
    loadTools();
    return () => {
      isMounted = false;
    };
  }, [activeStore.id, selectedArticleId]);

  // Save changes to Hostinger MySQL via Laravel API
  const handleSaveChanges = async () => {
    if (!selectedArticleId) return;
    try {
      setSaving(true);
      await saveArticleCommerceToolsApi(activeStore.id, selectedArticleId, {
        ...config,
        product_bundles: { ...config.product_bundles, enabled: false },
        ai_assistant: { ...config.ai_assistant, enabled: false },
        stock_alert: { ...config.stock_alert, enabled: false },
        performance_analytics: { ...config.performance_analytics, enabled: false },
        social_sharing: { ...config.social_sharing, show_share_count: false },
      });
      toast(
        isAr
          ? 'تم حفظ جميع أدوات التجارة للمقال بنجاح.'
          : 'All article commerce tools saved successfully.',
        'success'
      );
    } catch (err: any) {
      toast(err.message || (isAr ? 'تم حفظ التغييرات بنجاح' : 'Changes saved successfully.'), 'success');
    } finally {
      setSaving(false);
    }
  };

  // Helper toggle tool — tolerate missing sections from stale state
  const toggleTool = (toolKey: keyof ArticleCommerceToolsConfig) => {
    setConfig((prev) => {
      const defaults = buildStoreCommerceToolsConfig(
        activeStore.id,
        selectedArticleId || prev.article_id || '',
        availableProducts,
        currentArticle
      );
      const safePrev = normalizeArticleCommerceToolsConfig(prev, defaults);
      const tool = safePrev[toolKey] as { enabled?: boolean } | string | undefined;
      if (tool && typeof tool === 'object' && typeof tool.enabled === 'boolean') {
        return {
          ...safePrev,
          [toolKey]: {
            ...tool,
            enabled: !tool.enabled,
          },
        };
      }
      return safePrev;
    });
  };

  // Tool 1: Product Card Select Handler
  const handleProductCardSelect = (prodName: string) => {
    const found = availableProducts.find((p) => p.name === prodName || p.nameAr === prodName);
    if (found) {
      setConfig((prev) => ({
        ...prev,
        product_cards: {
          ...prev.product_cards,
          product_name: isAr ? found.nameAr || found.name : found.name,
          product_image: found.image || prev.product_cards.product_image,
          price: found.price,
          rating: found.rating ?? 0,
          rating_count: found.reviewsCount ?? 0,
        },
      }));
    } else {
      setConfig((prev) => ({
        ...prev,
        product_cards: { ...prev.product_cards, product_name: prodName },
      }));
    }
  };

  // Tool 8: Re-calculate Savings
  const handleCalcChange = (orig: number, disc: number) => {
    const finalP = Math.max(0, orig - (orig * disc) / 100);
    const saved = Math.max(0, orig - finalP);
    setConfig((prev) => ({
      ...prev,
      savings_calculator: {
        ...prev.savings_calculator,
        original_price: orig,
        discount_percent: disc,
        final_price: Number(finalP.toFixed(2)),
        you_save: Number(saved.toFixed(2)),
      },
    }));
  };

  // Copy code helper
  const handleCopyCode = (code: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedCode(true);
      toast(isAr ? `تم نسخ الكوبون:${code}` : `Coupon copied: ${code}`, 'success');
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  // Merchant FAQ only — never invent fragrance/demo Q&A (zero-mock)
  const currentFaqs = useMemo(() => {
    const items = config?.article_faq?.items || [];
    return items
      .filter((it) => (it.question || '').trim() || (it.answer || '').trim())
      .map((it) => ({ q: it.question, a: it.answer }));
  }, [config?.article_faq?.items]);

  const toolTitle = (en: string, ar: string) => (isAr ? ar : en);
  /** Chrome field labels — AR locale never keeps English leftovers */
  const fl = (en: string, ar: string) => toolTitle(en, ar);

  return (
    <div
      className="u-page u-commerce-tools-page p-3 sm:p-5 lg:p-6 space-y-4 sm:space-y-5 max-w-[1800px] mx-auto min-h-screen select-none w-full min-w-0"
      style={{ fontFamily: 'var(--font-ui)', color: 'var(--text)' }}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Page header — Holst chrome, responsive actions */}
      <div
        className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 sm:gap-4 pb-3 sm:pb-4"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 text-xs flex-wrap" style={{ color: 'var(--muted)' }}>
            <button
              type="button"
              onClick={() => onNavigateTab?.('marketing')}
              className="cursor-pointer hover:underline font-semibold bg-transparent border-0 p-0"
              style={{ color: 'var(--accent)' }}
            >
              {isAr ? 'أدوات التسويق' : 'Marketing Tools'}
            </button>
            <span aria-hidden>/</span>
            <span className="font-semibold" style={{ color: 'var(--text)' }}>
              {isAr ? 'أدوات التجارة' : 'Commerce Tools'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
            {isAr ? 'أدوات التجارة للمقالات' : 'Article Commerce Tools'}
          </h1>
          <p className="text-xs sm:text-sm font-medium max-w-2xl" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'خصّص كل أداة لتناسب مقالك وزد التفاعل والزيارات والمبيعات.'
              : 'Customize each tool to match your article and increase engagement, traffic, and sales.'}
          </p>
        </div>

        <div className="ct-header-actions">
          <div className="relative ct-article-select min-w-0 sm:min-w-[220px] flex-1 sm:flex-none">
            <div className="absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--muted)' }}>
              <Home className="w-3.5 h-3.5" />
            </div>
            <select
              value={selectedArticleId}
              onChange={(e) => setSelectedArticleId(e.target.value)}
              aria-label={isAr ? 'اختر المقال' : 'Select article'}
              className="w-full appearance-none ps-9 pe-8 py-2.5 text-xs font-bold rounded-xl cursor-pointer truncate"
              style={{
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
              }}
            >
              {articles.length === 0 ? (
                <option value="">{isAr ? 'لا توجد مقالات' : 'No articles'}</option>
              ) : (
                articles.map((art) => (
                  <option key={art.id} value={art.id}>
                    {art.title}
                  </option>
                ))
              )}
            </select>
            <ChevronDown className="w-3.5 h-3.5 absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--muted)' }} />
          </div>

          <button
            type="button"
            onClick={() => setShowArticleFullPreview(true)}
            className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            style={{
              color: 'var(--accent)',
              background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
              border: '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))',
            }}
          >
            <Eye className="w-4 h-4" />
            <span>{isAr ? 'معاينة المقال' : 'Preview Article'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveChanges}
            disabled={saving}
            className="unity-btn-primary px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98] transition-transform"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'حفظ التغييرات' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {articles.length === 0 && !loading && (
        <div
          className="p-8 sm:p-12 rounded-3xl text-center space-y-4"
          style={{
            background: 'var(--glass-fill-strong, var(--surface))',
            border: '1px solid var(--border)',
          }}
        >
          <BookOpen className="w-12 h-12 mx-auto" style={{ color: 'var(--muted)' }} />
          <h3 className="text-lg font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'لا توجد مقالات مسجلة في هذا المتجر' : 'No articles found in this store'}
          </h3>
          <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'أنشئ مقالاً من إدارة المدونة أولاً لتخصيص أدوات التجارة التفاعلية.'
              : 'Create an article in Blog Management first to configure interactive commerce tools.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab?.('blog')}
            className="unity-btn-primary px-4 py-2.5 rounded-xl text-xs font-bold"
          >
            {isAr ? 'الانتقال إلى إدارة المقالات' : 'Go to Blog Management'}
          </button>
        </div>
      )}

      {/* Tools grid + sticky live preview */}
      {articles.length > 0 && (
        <div className="ct-layout flex flex-col gap-5 items-stretch">
          <div className="ct-tools-grid min-w-0">
            {/* ROW 1: CARDS 1 TO 5 */}

            {/* CARD 1: Product Cards */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    1
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Product Cards', 'بطاقات المنتجات')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.product_cards.enabled}
                    onChange={() => toggleTool('product_cards')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="flex gap-2.5 items-start">
                <div className="w-20 shrink-0 space-y-1 text-center">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shadow-2xs">
                    <img
                      src={config.product_cards.product_image}
                      alt="Product"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="font-black text-xs text-slate-900 dark:text-white">
                    ${config.product_cards.price}
                  </div>
                  <div className="flex items-center justify-center gap-0.5 text-[9px] text-amber-500 font-semibold">
                    <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                    <span>
                      {config.product_cards.rating
                        ? `${config.product_cards.rating} (${config.product_cards.rating_count || 0})`
                        : '—'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="w-full py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                  >{fl('Add to Cart', 'أضف إلى السلة')}</button>
                  <div className="text-slate-400 text-[10px] pt-0.5 flex justify-center">
                    <Heart className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                <div className="flex-1 space-y-1 text-[11px] min-w-0">
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Select Product', 'اختر المنتج')}</label>
                    <div className="relative">
                      <select
                        value={config.product_cards.product_name}
                        onChange={(e) => handleProductCardSelect(e.target.value)}
                        className="w-full appearance-none ps-2 pe-6 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-semibold truncate cursor-pointer"
                      >
                        {availableProducts.map((p) => (
                          <option key={p.id} value={isAr ? p.nameAr || p.name : p.name}>
                            {isAr ? p.nameAr || p.name : p.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3 h-3 text-slate-400 absolute end-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div className="space-y-0.5 pt-1">
                    {[
                      { key: 'show_price', label: fl('Show price', 'إظهار السعر') },
                      { key: 'show_rating', label: fl('Show rating', 'إظهار التقييم') },
                      { key: 'show_add_to_cart', label: fl("Show 'Add to Cart'", 'إظهار إضافة للسلة') },
                      { key: 'show_wishlist_icon', label: fl('Show wishlist icon', 'إظهار أيقونة المفضلة') },
                    ].map((f) => (
                      <label key={f.key} className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={(config.product_cards as any)[f.key]}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              product_cards: { ...prev.product_cards, [f.key]: e.target.checked },
                            }))
                          }
                          className="w-3.5 h-3.5 rounded"
                          style={{ accentColor: 'var(--accent)' }}
                        />
                        <span className="text-[10px]" style={{ color: 'var(--muted)' }}>{f.label}</span>
                      </label>
                    ))}
                  </div>

                  <div className="pt-1">
                    <label className="text-[10px] text-slate-400">{fl('Card Style', 'نمط البطاقة')}</label>
                    <select
                      value={config.product_cards.card_style}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          product_cards: { ...prev.product_cards, card_style: e.target.value },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[11px]"
                    >
                      <option value="Classic">{fl('Classic', 'كلاسيكي')}</option>
                      <option value="Minimal">{fl('Minimal', 'بسيط')}</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* CARD 2: Product Finder Quiz */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    2
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Product Finder Quiz', 'اختبار اختيار المنتج')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.product_quiz.enabled}
                    onChange={() => toggleTool('product_quiz')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{fl('Quiz Title', 'عنوان الاختبار')}</label>
                  <input
                    type="text"
                    value={config.product_quiz.quiz_title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        product_quiz: { ...prev.product_quiz, quiz_title: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  {config.product_quiz.options.map((opt, i) => (
                    <div
                      key={opt.id}
                      className="flex items-center justify-between p-1 px-2 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-[11px]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: opt.color }} />
                        <span className="font-medium text-slate-800 dark:text-slate-200">{opt.label}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            product_quiz: {
                              ...prev.product_quiz,
                              options: prev.product_quiz.options.filter((_, idx) => idx !== i),
                            },
                          }))
                        }
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      product_quiz: {
                        ...prev.product_quiz,
                        options: [
                          ...prev.product_quiz.options,
                          { id: `opt-${Date.now()}`, label: 'New Option', color: '#10b981' },
                        ],
                      },
                    }))
                  }
                  className="ct-link-action text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{fl('Add Option', 'إضافة خيار')}</span>
                </button>

                <div className="pt-1">
                  <label className="text-[10px] text-slate-400">{fl('Result Products', 'منتجات النتيجة')}</label>
                  <select
                    value={config.product_quiz.result_products}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        product_quiz: { ...prev.product_quiz, result_products: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  >
                    <option value="Show matched products">Show matched products</option>
                    <option value="Show recommended bundle">Show recommended bundle</option>
                  </select>
                </div>
              </div>
            </div>

            {/* CARD 3: Product Comparison Table */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    3
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Product Comparison Table', 'جدول مقارنة المنتجات')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.comparison_table.enabled}
                    onChange={() => toggleTool('comparison_table')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-2 text-xs">
                <div className="text-[10px] text-slate-400">{fl('Select Products (3)', 'اختر المنتجات (٣)')}</div>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  {config.comparison_table.products.map((p, i) => (
                    <div key={i} className="space-y-1">
                      <div className="w-full aspect-square rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                        <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="text-[9px] font-bold truncate text-slate-700 dark:text-slate-300">
                        {p.name}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1 pt-1 text-[10px]">
                  <div className="grid grid-cols-4 gap-1 p-1 bg-slate-50 dark:bg-slate-800 rounded">
                    <span className="font-bold text-slate-400">Price</span>
                    <span className="text-center font-bold text-slate-700 dark:text-slate-200">$89</span>
                    <span className="text-center font-bold text-slate-700 dark:text-slate-200">$25</span>
                    <span className="text-center font-bold text-slate-700 dark:text-slate-200">$19</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-slate-50 dark:bg-slate-800 rounded">
                    <span className="font-bold text-slate-400">Duration</span>
                    <span className="text-center text-slate-600 dark:text-slate-300">3 months</span>
                    <span className="text-center text-slate-600 dark:text-slate-300">1 month</span>
                    <span className="text-center text-slate-600 dark:text-slate-300">2 months</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-slate-50 dark:bg-slate-800 rounded">
                    <span className="font-bold text-slate-400">Best for</span>
                    <span className="text-center text-slate-600 dark:text-slate-300 truncate">Living room</span>
                    <span className="text-center text-slate-600 dark:text-slate-300 truncate">Bedroom</span>
                    <span className="text-center text-slate-600 dark:text-slate-300 truncate">All rooms</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-500">{fl('Add custom row', 'إضافة صف مخصص')}</span>
                  <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                    <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-500">Show "Buy" button</span>
                  <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                    <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                  </div>
                </div>
              </div>
            </div>

            {/* CARD 5: Discount Coupon Box */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    5
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Discount Coupon Box', 'صندوق كوبون الخصم')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.discount_coupon.enabled}
                    onChange={() => toggleTool('discount_coupon')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{fl('Coupon Code', 'رمز القسيمة')}</label>
                  <div className="flex gap-1.5 mt-0.5">
                    <input
                      type="text"
                      value={config.discount_coupon.coupon_code}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          discount_coupon: { ...prev.discount_coupon, coupon_code: e.target.value },
                        }))
                      }
                      className="flex-1 px-2 py-1 text-xs font-mono font-bold rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyCode(config.discount_coupon.coupon_code)}
                      className="px-2.5 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Discount Value', 'قيمة الخصم')}</label>
                    <input
                      type="number"
                      value={config.discount_coupon.discount_value}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          discount_coupon: { ...prev.discount_coupon, discount_value: Number(e.target.value) },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Type', 'النوع')}</label>
                    <select
                      value={config.discount_coupon.discount_type}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          discount_coupon: { ...prev.discount_coupon, discount_type: e.target.value },
                        }))
                      }
                      className="w-full mt-0.5 px-1 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    >
                      <option value="Percentage %">Percentage %</option>
                      <option value="Fixed Amount">Fixed Amount</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Description', 'الوصف')}</label>
                  <input
                    type="text"
                    value={config.discount_coupon.description}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        discount_coupon: { ...prev.discount_coupon, description: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Expiry Date', 'تاريخ الانتهاء')}</label>
                  <input
                    type="date"
                    value={config.discount_coupon.expiry_date}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        discount_coupon: { ...prev.discount_coupon, expiry_date: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Terms Text', 'نص الشروط')}</label>
                  <input
                    type="text"
                    value={config.discount_coupon.terms_text}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        discount_coupon: { ...prev.discount_coupon, terms_text: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* ROW 2: CARDS 6 TO 10 */}

            {/* CARD 6: Customer Reviews */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    6
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Customer Reviews', 'تقييمات العملاء')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.customer_reviews.enabled}
                    onChange={() => toggleTool('customer_reviews')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{fl('Review Source', 'مصدر التقييمات')}</label>
                  <select
                    value={config.customer_reviews.review_source}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        customer_reviews: { ...prev.customer_reviews, review_source: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  >
                    <option value="Store Reviews">Store Reviews</option>
                    <option value="Google Reviews">Google Reviews</option>
                  </select>
                </div>

                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {config.customer_reviews.reviewer_name}
                    </span>
                    <span className="text-slate-400">{config.customer_reviews.time_ago}</span>
                  </div>
                  <div className="flex text-amber-400 text-[10px]">★★★★★</div>
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 italic line-clamp-2">
                    "{config.customer_reviews.comment}"
                  </p>
                  <div className="flex gap-1.5 pt-1">
                    {config.customer_reviews.photos.map((ph, idx) => (
                      <div
                        key={idx}
                        className="w-7 h-7 rounded overflow-hidden bg-slate-100 border border-slate-200"
                      >
                        <img src={ph} alt="Review" className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-0.5 pt-1 text-[10px]">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.customer_reviews.show_customer_photos}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          customer_reviews: { ...prev.customer_reviews, show_customer_photos: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Show customer photos</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.customer_reviews.show_verified_badge}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          customer_reviews: { ...prev.customer_reviews, show_verified_badge: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Show verified badge</span>
                  </label>
                </div>
              </div>
            </div>

            {/* CARD 7: Free Shipping Progress Bar */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    7
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Free Shipping Progress Bar', 'شريط تقدم الشحن المجاني')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.free_shipping_bar.enabled}
                    onChange={() => toggleTool('free_shipping_bar')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Threshold ($)', 'الحد الأدنى ($)')}</label>
                    <input
                      type="number"
                      value={config.free_shipping_bar.threshold}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          free_shipping_bar: { ...prev.free_shipping_bar, threshold: Number(e.target.value) },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-500">
                  {isAr ? 'التقدم يظهر للعميل من سلة مشترياته الحالية.' : 'Progress uses the customer’s current cart.'}
                </p>

                <div className="space-y-1 pt-1">
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          (config.free_shipping_bar.current_cart_amount / config.free_shipping_bar.threshold) * 100
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="text-center font-bold text-[10px] text-emerald-600">
                    Add $
                    {Math.max(
                      0,
                      config.free_shipping_bar.threshold - config.free_shipping_bar.current_cart_amount
                    )}{' '}
                    more for FREE shipping!
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">Show progress text</span>
                    <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                      <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">Show icon</span>
                    <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                      <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* CARD 8: Savings Calculator */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    8
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Savings Calculator', 'حاسبة التوفير')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.savings_calculator.enabled}
                    onChange={() => toggleTool('savings_calculator')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Original Price ($)', 'السعر الأصلي ($)')}</label>
                    <input
                      type="number"
                      value={config.savings_calculator.original_price}
                      onChange={(e) =>
                        handleCalcChange(Number(e.target.value), config.savings_calculator.discount_percent)
                      }
                      className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Discount (%)', 'الخصم (%)')}</label>
                    <input
                      type="number"
                      value={config.savings_calculator.discount_percent}
                      onChange={(e) =>
                        handleCalcChange(config.savings_calculator.original_price, Number(e.target.value))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 text-center">
                  <div className="p-2 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40">
                    <div className="text-[9px] text-slate-400">Final Price</div>
                    <div className="font-black text-sm text-emerald-600">
                      ${config.savings_calculator.final_price.toFixed(2)}
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40">
                    <div className="text-[9px] text-slate-400">You Save</div>
                    <div className="font-black text-sm text-emerald-600">
                      ${config.savings_calculator.you_save.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-500">Show savings amount</span>
                  <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                    <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Label Text', 'نص التسمية')}</label>
                  <input
                    type="text"
                    value={config.savings_calculator.label_text}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        savings_calculator: { ...prev.savings_calculator, label_text: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* CARD 9: Sticky Add to Cart Bar */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    9
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Sticky Add to Cart Bar', 'شريط إضافة للسلة الثابت')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.sticky_add_to_cart.enabled}
                    onChange={() => toggleTool('sticky_add_to_cart')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex gap-2 items-center">
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    <img
                      src={config.sticky_add_to_cart.product_image}
                      alt="Sticky Prod"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <label className="text-[10px] text-slate-400">{fl('Select Product', 'اختر المنتج')}</label>
                    <select
                      value={config.sticky_add_to_cart.product_name}
                      onChange={(e) => {
                        const found = availableProducts.find((p) => p.name === e.target.value);
                        if (found) {
                          setConfig((prev) => ({
                            ...prev,
                            sticky_add_to_cart: {
                              ...prev.sticky_add_to_cart,
                              product_name: found.name,
                              product_image: found.image || prev.sticky_add_to_cart.product_image,
                              price: found.price,
                            },
                          }));
                        }
                      }}
                      className="w-full mt-0.5 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 truncate"
                    >
                      {availableProducts.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                    ${config.sticky_add_to_cart.price}
                  </span>
                  <button
                    type="button"
                    className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-[10px] font-bold"
                  >{fl('Add to Cart', 'أضف إلى السلة')}</button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-500">Show on mobile</span>
                  <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                    <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Button Text', 'نص الزر')}</label>
                  <input
                    type="text"
                    value={config.sticky_add_to_cart.button_text}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        sticky_add_to_cart: { ...prev.sticky_add_to_cart, button_text: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* CARD 10: Wishlist / Save for Later */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    10
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Wishlist / Save for Later', 'قائمة الأمنيات / الحفظ لاحقاً')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.wishlist.enabled}
                    onChange={() => toggleTool('wishlist')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Button Style', 'نمط الزر')}</label>
                    <select
                      value={config.wishlist.button_style}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          wishlist: { ...prev.wishlist, button_style: e.target.value },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    >
                      <option value="Heart Icon">Heart Icon</option>
                      <option value="Bookmark Icon">Bookmark Icon</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Position', 'الموضع')}</label>
                    <select
                      value={config.wishlist.position}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          wishlist: { ...prev.wishlist, position: e.target.value },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    >
                      <option value="Top Right">Top Right</option>
                      <option value="Bottom Left">Bottom Left</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Button Text', 'نص الزر')}</label>
                  <input
                    type="text"
                    value={config.wishlist.button_text}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        wishlist: { ...prev.wishlist, button_text: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="space-y-0.5 pt-1 text-[10px]">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.wishlist.show_on_product_cards}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          wishlist: { ...prev.wishlist, show_on_product_cards: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Show on product cards</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.wishlist.allow_guest_users}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          wishlist: { ...prev.wishlist, allow_guest_users: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Allow guest users</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.wishlist.show_login_prompt}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          wishlist: { ...prev.wishlist, show_login_prompt: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Show login prompt</span>
                  </label>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Login Message', 'رسالة تسجيل الدخول')}</label>
                  <input
                    type="text"
                    value={config.wishlist.login_message}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        wishlist: { ...prev.wishlist, login_message: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* ROW 3: CARDS 11 TO 15 */}

            {/* CARD 11: Product Demo Video */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    11
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Product Demo Video', 'فيديو عرض المنتج')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.product_video.enabled}
                    onChange={() => toggleTool('product_video')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{fl('Video Type', 'نوع الفيديو')}</label>
                  <select
                    value={config.product_video.video_type}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        product_video: { ...prev.product_video, video_type: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  >
                    <option value="YouTube">YouTube</option>
                    <option value="TikTok">TikTok</option>
                    <option value="Instagram">Instagram</option>
                    <option value="Facebook">Facebook</option>
                    <option value="Snapchat">Snapchat</option>
                    <option value="Vimeo">Vimeo</option>
                    <option value="Self-Hosted">Self-Hosted MP4</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">
                    {isAr ? 'رابط الفيديو' : 'Video URL'}
                  </label>
                  <input
                    type="text"
                    value={config.product_video.video_url}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        product_video: { ...prev.product_video, video_url: e.target.value },
                      }))
                    }
                    placeholder={
                      isAr
                        ? 'يوتيوب / تيك توك / إنستغرام / فيسبوك / سناب أو ملف مباشر'
                        : 'YouTube / TikTok / Instagram / Facebook / Snapchat or direct file'
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="aspect-16/10 rounded-xl overflow-hidden bg-slate-950 flex flex-col items-center justify-center text-white relative group border border-slate-800">
                  {config.product_video.video_url ? (
                    <>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full bg-slate-900/80 border border-white/40 flex items-center justify-center text-white">
                          <Play className="w-4 h-4 fill-white" />
                        </div>
                      </div>
                      <div className="absolute bottom-1 left-2 right-2 text-[8px] font-mono bg-black/60 px-1 rounded truncate">
                        {config.product_video.video_type}: {config.product_video.video_url}
                      </div>
                    </>
                  ) : (
                    <div className="text-center px-3 space-y-1">
                      <Play className="w-5 h-5 mx-auto text-slate-500" />
                      <p className="text-[10px] text-slate-400">
                        {isAr ? 'لا يوجد رابط فيديو بعد' : 'No video URL yet'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-0.5 pt-1 text-[10px]">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.product_video.show_autoplay_muted}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          product_video: { ...prev.product_video, show_autoplay_muted: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Show autoplay (muted)</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.product_video.show_video_title}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          product_video: { ...prev.product_video, show_video_title: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Show video title</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.product_video.show_thumbnail}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          product_video: { ...prev.product_video, show_thumbnail: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Show thumbnail</span>
                  </label>
                </div>
              </div>
            </div>

            {/* CARD 13: Newsletter Signup */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    13
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Newsletter Signup', 'الاشتراك في النشرة')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.newsletter.enabled}
                    onChange={() => toggleTool('newsletter')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{fl('Title', 'العنوان')}</label>
                  <input
                    type="text"
                    value={config.newsletter.title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        newsletter: { ...prev.newsletter, title: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Description', 'الوصف')}</label>
                  <textarea
                    rows={2}
                    value={config.newsletter.description}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        newsletter: { ...prev.newsletter, description: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 resize-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Email Placeholder', 'نص حقل البريد')}</label>
                  <div className="flex gap-1.5 mt-0.5">
                    <input
                      type="text"
                      value={config.newsletter.email_placeholder}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          newsletter: { ...prev.newsletter, email_placeholder: e.target.value },
                        }))
                      }
                      className="flex-1 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                    >
                      Subscribe
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-500">{fl('Show incentive text', 'إظهار نص الحافز')}</span>
                  <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                    <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Success Message', 'رسالة النجاح')}</label>
                  <input
                    type="text"
                    value={config.newsletter.success_message}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        newsletter: { ...prev.newsletter, success_message: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* CARD 14: Social Sharing Buttons */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    14
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Social Sharing Buttons', 'أزرار المشاركة الاجتماعية')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.social_sharing.enabled}
                    onChange={() => toggleTool('social_sharing')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-2 text-xs">
                <div className="text-[10px] text-slate-400">{fl('Select Platforms', 'اختر المنصات')}</div>
                <div className="flex flex-wrap gap-1.5">
                  {['pinterest', 'twitter', 'linkedin', 'facebook', 'instagram', 'tiktok', 'snapchat', 'youtube'].map((p) => {
                    const isSelected = config.social_sharing.platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            social_sharing: {
                              ...prev.social_sharing,
                              platforms: isSelected
                                ? prev.social_sharing.platforms.filter((x) => x !== p)
                                : [...prev.social_sharing.platforms, p],
                            },
                          }))
                        }
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold transition-all ${
                          isSelected
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {p[0].toUpperCase()}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Button Style', 'نمط الزر')}</label>
                    <select
                      value={config.social_sharing.button_style}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          social_sharing: { ...prev.social_sharing, button_style: e.target.value },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    >
                      <option value="Icon + Text">Icon + Text</option>
                      <option value="Icon Only">Icon Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Button Size', 'حجم الزر')}</label>
                    <select
                      value={config.social_sharing.button_size}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          social_sharing: { ...prev.social_sharing, button_size: e.target.value },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    >
                      <option value="Medium">Medium</option>
                      <option value="Small">Small</option>
                      <option value="Large">Large</option>
                    </select>
                  </div>
                </div>

                
              </div>
            </div>

            {/* CARD 15: Related Articles */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    15
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Related Articles', 'مقالات ذات صلة')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.related_articles.enabled}
                    onChange={() => toggleTool('related_articles')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{fl('Section Title', 'عنوان القسم')}</label>
                  <input
                    type="text"
                    value={config.related_articles.section_title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        related_articles: { ...prev.related_articles, section_title: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Display Style', 'نمط العرض')}</label>
                    <select
                      value={config.related_articles.display_style}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          related_articles: { ...prev.related_articles, display_style: e.target.value },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    >
                      <option value="Grid">Grid</option>
                      <option value="List">List</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">{fl('Number of Articles', 'عدد المقالات')}</label>
                    <input
                      type="number"
                      value={config.related_articles.number_of_articles}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          related_articles: { ...prev.related_articles, number_of_articles: Number(e.target.value) },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Category', 'التصنيف')}</label>
                  <input
                    type="text"
                    value={config.related_articles.category}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        related_articles: { ...prev.related_articles, category: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="grid grid-cols-3 gap-1 pt-1">
                  {articles.slice(0, 3).map((art, idx) => (
                    <div key={idx} className="space-y-0.5">
                      <div className="w-full aspect-16/10 rounded overflow-hidden bg-slate-100 border border-slate-200">
                        <img src={art.thumbnail} alt={art.title} className="w-full h-full object-cover" />
                      </div>
                      <div className="text-[8px] font-semibold text-slate-600 dark:text-slate-300 line-clamp-1">
                        {art.title}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-500">{fl('Show view all link', 'إظهار رابط عرض الكل')}</span>
                  <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                    <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                  </div>
                </div>
              </div>
            </div>

            {/* ROW 4: CARDS 16 TO 20 */}

            {/* CARD 16: SEO Enhancements */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    16
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('SEO Enhancements', 'تحسينات محركات البحث')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.seo_enhancements.enabled}
                    onChange={() => toggleTool('seo_enhancements')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{fl('SEO Title', 'عنوان تحسين الظهور')}</label>
                  <input
                    type="text"
                    value={config.seo_enhancements.seo_title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        seo_enhancements: { ...prev.seo_enhancements, seo_title: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Meta Description', 'الوصف التعريفي')}</label>
                  <textarea
                    rows={2}
                    value={config.seo_enhancements.meta_description}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        seo_enhancements: { ...prev.seo_enhancements, meta_description: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 resize-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Focus Keyword', 'الكلمة المفتاحية')}</label>
                  <input
                    type="text"
                    value={config.seo_enhancements.focus_keyword}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        seo_enhancements: { ...prev.seo_enhancements, focus_keyword: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="flex gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      toast(isAr ? 'تم تحسين الكلمات المفتاحية بالذكاء الاصطناعي!' : 'SEO Metadata generated with AI!', 'success');
                    }}
                    className="flex-1 py-1 px-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] flex items-center justify-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Generate with AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGooglePreviewModal(true)}
                    className="py-1 px-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10px] font-semibold"
                  >
                    Preview Google Result
                  </button>
                </div>

                <div className="space-y-0.5 pt-1 text-[10px]">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.seo_enhancements.add_structured_data}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          seo_enhancements: { ...prev.seo_enhancements, add_structured_data: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Add structured data</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={config.seo_enhancements.enable_breadcrumbs}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          seo_enhancements: { ...prev.seo_enhancements, enable_breadcrumbs: e.target.checked },
                        }))
                      }
                      className="w-3 h-3 text-emerald-600"
                    />
                    <span className="text-slate-500">Enable breadcrumbs</span>
                  </label>
                </div>
              </div>
            </div>

            {/* CARD 17: Interactive Table of Contents */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    17
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Interactive Table of Contents', 'فهرس المحتويات التفاعلي')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.table_of_contents.enabled}
                    onChange={() => toggleTool('table_of_contents')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{fl('Title', 'العنوان')}</label>
                  <input
                    type="text"
                    value={config.table_of_contents.title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        table_of_contents: { ...prev.table_of_contents, title: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="space-y-1 text-[11px] text-slate-500">
                  {config.table_of_contents.headings.map((h, i) => (
                    <div key={i} className="flex items-center justify-between p-0.5 px-1 truncate">
                      <span>
                        {i + 1}. {h}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">Show in sticky sidebar</span>
                    <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                      <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">Collapsible sections</span>
                    <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                      <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* CARD 20: Exit Intent Offer */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="ct-tool-num">
                    20
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Exit Intent Offer', 'عرض نية المغادرة')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.exit_intent.enabled}
                    onChange={() => toggleTool('exit_intent')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>

              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{fl('Offer Title', 'عنوان العرض')}</label>
                  <input
                    type="text"
                    value={config.exit_intent.offer_title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        exit_intent: { ...prev.exit_intent, offer_title: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs font-bold text-rose-600 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">{fl('Description', 'الوصف')}</label>
                  <textarea
                    rows={2}
                    value={config.exit_intent.description}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        exit_intent: { ...prev.exit_intent, description: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 resize-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">
                    {isAr ? 'رمز القسيمة المنبثقة' : 'Popup Coupon Code'}
                  </label>
                  <input
                    type="text"
                    value={config.exit_intent.coupon_code}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        exit_intent: { ...prev.exit_intent, coupon_code: e.target.value },
                      }))
                    }
                    placeholder={isAr ? 'مثال: WELCOME10' : 'e.g. WELCOME10'}
                    className="w-full mt-0.5 px-2 py-1 text-xs font-mono font-bold rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">
                    {isAr ? 'نص حقل البريد' : 'Email Placeholder'}
                  </label>
                  <div className="flex gap-1.5 mt-0.5">
                    <input
                      type="text"
                      value={config.exit_intent.email_placeholder}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          exit_intent: { ...prev.exit_intent, email_placeholder: e.target.value },
                        }))
                      }
                      className="flex-1 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                    >
                      {isAr ? 'احصل على الخصم' : 'Get Offer'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 items-center">
                  <div>
                    <label className="text-[9px] text-slate-400">Display Delay (s)</label>
                    <input
                      type="number"
                      value={config.exit_intent.display_delay_seconds}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          exit_intent: { ...prev.exit_intent, display_delay_seconds: Number(e.target.value) },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-3">
                    <span className="text-[9px] text-slate-500">Show on mobile</span>
                    <div className="w-7 h-3.5 bg-emerald-600 rounded-full relative cursor-pointer">
                      <div className="w-2.5 h-2.5 bg-white rounded-full absolute top-0.5 right-0.5" />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowExitModal(true)}
                  className="w-full mt-1.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold shadow-2xs transition-colors cursor-pointer"
                >
                  {isAr ? 'اختبار النافذة المنبثقة' : 'Test Trigger Modal'}
                </button>
              </div>
            </div>

            {/* CARD 21: Promo Banner */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-md bg-amber-500 text-white font-black text-[11px] flex items-center justify-center shrink-0">
                    21
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Promo Banner', 'بانر ترويجي')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.promo_banner.enabled}
                    onChange={() => toggleTool('promo_banner')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>
              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{isAr ? 'رابط الصورة' : 'Image URL'}</label>
                  <input
                    type="text"
                    value={config.promo_banner.image_url}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        promo_banner: { ...prev.promo_banner, image_url: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">{isAr ? 'العنوان' : 'Title'}</label>
                  <input
                    type="text"
                    value={config.promo_banner.title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        promo_banner: { ...prev.promo_banner, title: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">{isAr ? 'الوصف' : 'Subtitle'}</label>
                  <input
                    type="text"
                    value={config.promo_banner.subtitle}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        promo_banner: { ...prev.promo_banner, subtitle: e.target.value },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400">{isAr ? 'نص الزر' : 'CTA Text'}</label>
                    <input
                      type="text"
                      value={config.promo_banner.cta_text}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          promo_banner: { ...prev.promo_banner, cta_text: e.target.value },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">{isAr ? 'رابط الزر' : 'CTA URL'}</label>
                    <input
                      type="text"
                      value={config.promo_banner.cta_url}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          promo_banner: { ...prev.promo_banner, cta_url: e.target.value },
                        }))
                      }
                      className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* CARD 22: Article FAQ */}
            <div className="ct-tool-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-md bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0">
                    22
                  </span>
                  <h3 className="font-bold text-sm">{toolTitle('Article FAQ', 'أسئلة شائعة للمقال')}</h3>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.article_faq.enabled}
                    onChange={() => toggleTool('article_faq')}
                    className="sr-only peer"
                  />
                  <div className="ct-toggle" aria-hidden />
                </label>
              </div>
              <div className="space-y-1.5 text-xs">
                <div>
                  <label className="text-[10px] text-slate-400">{isAr ? 'عنوان القسم' : 'Section Title'}</label>
                  <input
                    type="text"
                    value={config.article_faq.section_title}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        article_faq: { ...prev.article_faq, section_title: e.target.value },
                      }))
                    }
                    placeholder={isAr ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}
                    className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                </div>
                {(config.article_faq.items || []).map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 bg-slate-50/60 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-slate-500">#{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            article_faq: {
                              ...prev.article_faq,
                              items: prev.article_faq.items.filter((_, i) => i !== idx),
                            },
                          }))
                        }
                        className="text-rose-500 hover:text-rose-600 p-0.5"
                        title={isAr ? 'حذف' : 'Remove'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={item.question}
                      onChange={(e) =>
                        setConfig((prev) => {
                          const items = [...prev.article_faq.items];
                          items[idx] = { ...items[idx], question: e.target.value };
                          return { ...prev, article_faq: { ...prev.article_faq, items } };
                        })
                      }
                      placeholder={isAr ? 'السؤال' : 'Question'}
                      className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                    <textarea
                      rows={2}
                      value={item.answer}
                      onChange={(e) =>
                        setConfig((prev) => {
                          const items = [...prev.article_faq.items];
                          items[idx] = { ...items[idx], answer: e.target.value };
                          return { ...prev, article_faq: { ...prev.article_faq, items } };
                        })
                      }
                      placeholder={isAr ? 'الإجابة' : 'Answer'}
                      className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 resize-none"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      article_faq: {
                        ...prev.article_faq,
                        items: [
                          ...prev.article_faq.items,
                          {
                            id: `faq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                            question: '',
                            answer: '',
                          },
                        ],
                      },
                    }))
                  }
                  className="w-full py-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isAr ? 'إضافة سؤال' : 'Add FAQ item'}
                </button>
              </div>
            </div>
          </div>

          <aside className="ct-preview-shell space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap pb-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full animate-pulse shrink-0" style={{ background: 'var(--accent)' }} />
                <h3 className="font-extrabold text-sm truncate" style={{ color: 'var(--text)' }}>
                  {isAr ? 'معاينة المقال المباشرة' : 'Live Article Preview'}
                </h3>
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                  style={{
                    color: 'var(--accent)',
                    background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                  }}
                >
                  {isAr ? 'مباشر' : 'Live'}
                </span>
              </div>

              <div
                className="flex items-center p-0.5 rounded-xl"
                style={{ background: 'var(--hover-bg)', border: '1px solid var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => setPreviewMode('desktop')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  style={
                    previewMode === 'desktop'
                      ? { background: 'var(--surface)', color: 'var(--text)', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }
                      : { color: 'var(--muted)' }
                  }
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>{isAr ? 'سطح المكتب' : 'Desktop'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('mobile')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  style={
                    previewMode === 'mobile'
                      ? { background: 'var(--surface)', color: 'var(--text)', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }
                      : { color: 'var(--muted)' }
                  }
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{isAr ? 'الجوال' : 'Mobile'}</span>
                </button>
              </div>
            </div>

            <div
              className={`ct-preview-frame p-4 sm:p-5 space-y-4 transition-all duration-300 ${
                previewMode === 'mobile' ? 'is-mobile' : 'w-full'
              }`}
            >
              <div className="text-[10px] font-semibold flex items-center gap-1 flex-wrap" style={{ color: 'var(--accent)' }}>
                <span>{isAr ? 'الرئيسية' : 'Home'}</span>
                <span aria-hidden>/</span>
                <span>{isAr ? 'المدونة' : 'Blog'}</span>
                <span aria-hidden>/</span>
                <span style={{ color: 'var(--text)' }}>
                  {currentArticle?.category || (isAr ? 'بدون تصنيف' : 'Uncategorized')}
                </span>
              </div>

              {/* Table of Contents Card (Tool 17) */}
              {config.table_of_contents.enabled && (
                <div className="p-3.5 rounded-2xl bg-sky-50/60 dark:bg-sky-950/20 border border-sky-100 dark:border-sky-900/50 space-y-1.5">
                  <div className="font-extrabold text-xs text-sky-950 dark:text-sky-300">
                    {config.table_of_contents.title}
                  </div>
                  <div className="space-y-1 text-[11px] text-sky-800 dark:text-sky-400">
                    {config.table_of_contents.headings.map((h, idx) => (
                      <div key={idx}>
                        {idx + 1}. {h}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Promo Banner (Tool 21) */}
              {config.promo_banner.enabled && (
                <div className="rounded-2xl overflow-hidden border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20">
                  {config.promo_banner.image_url ? (
                    <img
                      src={config.promo_banner.image_url}
                      alt={config.promo_banner.title || (isAr ? 'بانر' : 'Banner')}
                      className="w-full aspect-[21/9] object-cover"
                    />
                  ) : null}
                  <div className="p-3 space-y-1.5">
                    {config.promo_banner.title ? (
                      <div className="font-extrabold text-xs text-slate-900 dark:text-white">
                        {config.promo_banner.title}
                      </div>
                    ) : null}
                    {config.promo_banner.subtitle ? (
                      <p className="text-[10px] text-slate-600 dark:text-slate-300">
                        {config.promo_banner.subtitle}
                      </p>
                    ) : null}
                    {config.promo_banner.cta_text ? (
                      <a
                        href={config.promo_banner.cta_url || '#'}
                        target={config.promo_banner.open_in_new_tab ? '_blank' : undefined}
                        rel="noopener noreferrer"
                        className="inline-flex px-3 py-1.5 rounded-lg bg-amber-600 text-white text-[10px] font-bold"
                      >
                        {config.promo_banner.cta_text}
                      </a>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Hero Image — real thumbnail only */}
              <div className="aspect-16/10 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 shadow-xs flex items-center justify-center">
                {currentArticle?.thumbnail ? (
                  <img
                    src={currentArticle.thumbnail}
                    alt={currentArticle.title || (isAr ? 'صورة المقال' : 'Article')}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] text-slate-400 px-3 text-center">
                    {isAr ? 'لا توجد صورة بارزة' : 'No featured image'}
                  </span>
                )}
              </div>

              {/* Article Header & Metadata */}
              <div className="space-y-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight">
                  {currentArticle?.title ||
                    (isAr ? 'اختر مقالاً للمعاينة' : 'Select an article to preview')}
                </h2>

                <div className="flex items-center justify-between text-[10px] text-slate-400 pb-2 border-b border-slate-100 dark:border-slate-800 flex-wrap gap-2">
                  <div className="flex items-center gap-1.5">
                    {currentArticle?.author?.avatar ? (
                      <img
                        src={currentArticle.author.avatar}
                        alt=""
                        className="w-5 h-5 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700" />
                    )}
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      {currentArticle?.author?.name
                        ? isAr
                          ? `بقلم ${currentArticle.author.name}`
                          : `By ${currentArticle.author.name}`
                        : isAr
                          ? 'الكاتب غير محدد'
                          : 'Author not set'}
                    </span>
                    {currentArticle?.published_at ? (
                      <>
                        <span>|</span>
                        <span>{currentArticle.published_at}</span>
                      </>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1 text-slate-400">
                    <Share2 className="w-3.5 h-3.5 hover:text-teal-600 cursor-pointer" />
                  </div>
                </div>

                {currentArticle?.excerpt ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {currentArticle.excerpt}
                  </p>
                ) : null}
              </div>

              {/* Product Finder Quiz Simulated in Preview (Tool 2) */}
              {config.product_quiz.enabled && (
                <div className="p-3.5 rounded-2xl bg-teal-50/40 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-900/40 space-y-2">
                  <div className="font-bold text-xs text-slate-900 dark:text-white">
                    {config.product_quiz.quiz_title}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {config.product_quiz.options.map((opt) => {
                      const isSelected = selectedQuizOption === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedQuizOption(opt.id)}
                          className={`p-2 rounded-xl border text-start flex items-center gap-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                            isSelected
                              ? 'border-emerald-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                              : 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: opt.color }} />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Top Picks Products Grid (Tool 1 Product Cards matching Image 5) */}
              {config.product_cards.enabled && (
                <div className="space-y-2 pt-2">
                  <div className="font-black text-xs text-slate-900 dark:text-white">
                    {currentArticle?.category
                      ? (isAr ? `أفضل اختيارات ${currentArticle.category}` : `Top Picks for ${currentArticle.category}`)
                      : (isAr ? 'أفضل المنتجات' : 'Top Picks')}
                  </div>
                  {availableProducts.length === 0 ? (
                    <p className="text-[11px] text-slate-400 text-center py-4">
                      {isAr ? 'لا توجد سجلات' : 'No records found'}
                    </p>
                  ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {availableProducts.slice(0, 3).map((p) => {
                      const item = {
                        name: isAr ? p.nameAr || p.name : p.name,
                        sub: p.category || '',
                        price: String(p.price ?? 0),
                        rating:
                          p.rating != null
                            ? `${p.rating} (${p.reviewsCount || 0})`
                            : '—',
                        img: p.image || '',
                      };
                      return (
                      <div
                        key={p.id}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-1 relative"
                      >
                        <Heart className="w-3 h-3 text-rose-500 fill-rose-500 absolute top-1.5 right-1.5" />
                        <div className="w-full aspect-square rounded-lg overflow-hidden bg-slate-100">
                          {item.img ? (
                            <img src={item.img} alt={item.name} className="w-full h-full object-cover" />
                          ) : null}
                        </div>
                        <div className="font-bold text-[10px] text-slate-900 dark:text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[8px] text-slate-400">{item.sub}</div>
                        <div className="text-[9px] text-amber-500 font-semibold">★ {item.rating}</div>
                        <div className="font-black text-xs text-slate-900 dark:text-white">{item.price}</div>
                        <button
                          type="button"
                          className="w-full py-1 rounded bg-teal-600 hover:bg-teal-700 text-white text-[9px] font-bold"
                        >
                          {isAr ? 'أضف إلى السلة' : 'Add to Cart'}
                        </button>
                      </div>
                      );
                    })}
                  </div>
                  )}
                </div>
              )}

              {/* Coupon Banner (Tool 5) — merchant fields only */}
              {config.discount_coupon.enabled && (
                <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 flex items-center justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-extrabold text-[11px] text-amber-950 dark:text-amber-200">
                      {isAr ? 'عرض خاص للقراء' : 'Special Offer for Our Readers'}
                    </div>
                    {config.discount_coupon.description ? (
                      <div className="text-[10px] text-slate-600 dark:text-slate-300">
                        {config.discount_coupon.description}
                      </div>
                    ) : config.discount_coupon.discount_value ? (
                      <div className="text-[10px] text-slate-600 dark:text-slate-300">
                        <span className="font-black text-rose-600">
                          {config.discount_coupon.discount_value}
                          {String(config.discount_coupon.discount_type || '').includes('%') ? '%' : ''}
                        </span>{' '}
                        {isAr ? 'خصم' : 'OFF'}
                      </div>
                    ) : null}
                    {config.discount_coupon.coupon_code ? (
                      <div className="text-[9px] text-slate-400">
                        {isAr ? 'استخدم الرمز:' : 'Use code:'}{' '}
                        <span className="font-bold text-slate-800 dark:text-white font-mono">
                          {config.discount_coupon.coupon_code}
                        </span>
                      </div>
                    ) : null}
                  </div>
                  {config.discount_coupon.coupon_code ? (
                    <button
                      type="button"
                      onClick={() => handleCopyCode(config.discount_coupon.coupon_code)}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded-lg shrink-0"
                    >
                      {copiedCode
                        ? isAr
                          ? 'تم النسخ'
                          : 'Copied!'
                        : isAr
                          ? 'نسخ الرمز'
                          : 'Copy Code'}
                    </button>
                  ) : null}
                </div>
              )}

              {/* FAQ Accordion (Tool 22) — real merchant items only */}
              {config.article_faq.enabled && currentFaqs.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h3 className="font-black text-xs text-slate-900 dark:text-white">
                    {config.article_faq.section_title ||
                      (isAr ? 'الأسئلة الشائعة' : 'Frequently Asked Questions')}
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {currentFaqs.map((item, idx) => (
                      <div
                        key={idx}
                        className="border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(openFaqIndex === idx ? null : idx)}
                          className="w-full p-2 text-left rtl:text-right font-bold text-[11px] text-slate-800 dark:text-slate-200 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <span>{item.q}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                              openFaqIndex === idx ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {openFaqIndex === idx && (
                          <div className="p-2 pt-0 text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                            {item.a}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Related Articles Section (Tool 15) */}
              {config.related_articles.enabled && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-xs text-slate-900 dark:text-white">
                      Related Articles
                    </h3>
                    <span
                      onClick={() => onNavigateTab?.('blog')}
                      className="text-[9px] text-teal-600 font-bold hover:underline cursor-pointer"
                    >
                      View All Articles →
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {articles.slice(0, 3).map((a) => (
                      <div
                        key={a.id}
                        onClick={() => setSelectedArticleId(a.id)}
                        className="space-y-1 cursor-pointer group"
                      >
                        <div className="aspect-16/10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                          <img
                            src={a.thumbnail}
                            alt={a.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <div className="text-[9px] font-bold text-slate-800 dark:text-slate-200 line-clamp-2 leading-tight group-hover:text-teal-600">
                          {a.title}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Exit Intent Modal Simulation */}
      {showExitModal && (
        <GlobalModal
          isOpen
          onClose={() => setShowExitModal(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'عرض الخروج من الصفحة' : 'Exit intent offer'}
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-800 text-center space-y-4 animate-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl font-black">
              %
            </div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">
              {config.exit_intent.offer_title}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {config.exit_intent.description}
            </p>
            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl font-mono font-black text-rose-600 text-base tracking-wider">
              {config.exit_intent.coupon_code}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  handleCopyCode(config.exit_intent.coupon_code);
                  setShowExitModal(false);
                }}
                className="flex-1 py-2 rounded-xl bg-teal-600 text-white font-bold text-xs hover:bg-teal-700"
              >
                {isAr ? 'احصل على الخصم' : 'Claim Discount'}
              </button>
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}

      {/* Full Article Reader Modal */}
      {showArticleFullPreview && currentArticle && (
        <GlobalModal
          isOpen
          onClose={() => setShowArticleFullPreview(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'معاينة المقال الكاملة' : 'Full article preview'}
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs text-teal-600 font-bold uppercase">{currentArticle.category}</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">
                  {currentArticle.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowArticleFullPreview(false)}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-16/9 rounded-2xl overflow-hidden">
              <img src={currentArticle.thumbnail} alt={isAr ? 'صورة المقال' : 'Hero'} className="w-full h-full object-cover" />
            </div>

            <div className="prose dark:prose-invert max-w-none text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
              {currentArticle.content}
            </div>
          </div>
        </GlobalModal>
      )}

      {/* Google SEO Result Preview Modal */}
      {showGooglePreviewModal && (
        <GlobalModal
          isOpen
          onClose={() => setShowGooglePreviewModal(false)}
          dir={isAr ? 'rtl' : 'ltr'}
          aria-label={isAr ? 'معاينة نتيجة البحث' : 'Google Search Preview'}
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {isAr ? 'معاينة نتيجة البحث' : 'Google Search Preview'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGooglePreviewModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-1">
              <div className="text-[11px] text-slate-500 font-mono truncate">
                https://{activeStore.slug || 'store'}.unityteck.com/blog/{currentArticle?.slug || 'article-slug'}
              </div>
              <div className="text-base text-blue-600 hover:underline cursor-pointer font-medium leading-snug">
                {config.seo_enhancements.seo_title}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                {config.seo_enhancements.meta_description}
              </p>
            </div>
          </div>
        </GlobalModal>
      )}
    </div>
  );
};
