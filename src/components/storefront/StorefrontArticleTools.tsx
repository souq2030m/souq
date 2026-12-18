import React, { useEffect, useMemo, useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import {
  fetchArticleCommerceToolsApi,
  fetchBlogDataApi,
  fetchStorefrontCatalog,
  fetchStoreReviews,
  subscribeStoreNewsletter,
  validateStorefrontCoupon,
} from '../../api/tenantApi';
import type { ArticleCommerceToolsConfig, BlogArticleItem } from '../../types/blog';
import type { Product } from '../../types';
import { PRODUCT_DESCRIPTION_PROSE_CLASS, looksLikeHtml } from '../common/RichTextEditor';
import { effectiveProductPricing } from '../../utils/productSaleSchedule';

function sellPrice(product: Product): number {
  return effectiveProductPricing(product).price;
}

function headingsFromHtml(html: string): string[] {
  if (!html) return [];
  const found = [...html.matchAll(/<h[1-3][^>]*>(.*?)<\/h[1-3]>/gi)].map((m) =>
    m[1].replace(/<[^>]+>/g, '').trim(),
  );
  return found.filter(Boolean);
}

function productLabel(p: Product, isAr: boolean): string {
  return isAr ? p.nameAr || p.name : p.name;
}

export const StorefrontArticleTools: React.FC<{
  storeId: string;
  article: BlogArticleItem;
}> = ({ storeId, article }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { cart, addToCart } = useTenant();
  const [config, setConfig] = useState<ArticleCommerceToolsConfig | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [articles, setArticles] = useState<BlogArticleItem[]>([]);
  const [reviews, setReviews] = useState<Array<{ author?: string; comment?: string; rating?: number }>>([]);
  const [couponOk, setCouponOk] = useState(false);
  const [exitCouponOk, setExitCouponOk] = useState(false);
  const [email, setEmail] = useState('');
  const [newsMsg, setNewsMsg] = useState('');
  const [quizPick, setQuizPick] = useState<string | null>(null);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [showExit, setShowExit] = useState(false);
  const [wish, setWish] = useState<string[]>([]);

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const res = await fetchArticleCommerceToolsApi(storeId, article.id);
        if (!cancel && res?.data) setConfig(res.data);
      } catch {
        if (!cancel) setConfig(null);
      }
      const catalog = await fetchStorefrontCatalog(storeId).catch(() => []);
      if (!cancel) setProducts(Array.isArray(catalog) ? catalog : []);
      try {
        const blog = await fetchBlogDataApi(storeId, { status: 'published' });
        if (!cancel) setArticles((blog.data || []).filter((a) => a.status === 'published'));
      } catch {
        if (!cancel) setArticles([]);
      }
    })();
    try {
      const raw = localStorage.getItem(`souq_article_wish_${storeId}`);
      setWish(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setWish([]);
    }
    return () => {
      cancel = true;
    };
  }, [storeId, article.id]);

  const selectedProduct = useMemo(() => {
    const name = config?.product_cards?.product_name || '';
    return products.find((p) => p.name === name || p.nameAr === name) || null;
  }, [config, products]);

  useEffect(() => {
    if (!selectedProduct) {
      setReviews([]);
      return;
    }
    void fetchStoreReviews(storeId, { productId: selectedProduct.id, approvedOnly: true }).then((rows) => {
      setReviews(rows.filter((r) => (r.comment || r.commentAr || '').trim()));
    });
  }, [storeId, selectedProduct]);

  useEffect(() => {
    const code = config?.discount_coupon?.coupon_code || '';
    if (!config?.discount_coupon?.enabled || !code) {
      setCouponOk(false);
      return;
    }
    void validateStorefrontCoupon(storeId, code, selectedProduct ? sellPrice(selectedProduct) : 0).then((r) => setCouponOk(Boolean(r.valid)));
  }, [storeId, config?.discount_coupon?.enabled, config?.discount_coupon?.coupon_code, selectedProduct]);

  useEffect(() => {
    const code = config?.exit_intent?.coupon_code || '';
    if (!config?.exit_intent?.enabled || !code) {
      setExitCouponOk(false);
      return;
    }
    void validateStorefrontCoupon(storeId, code, selectedProduct ? sellPrice(selectedProduct) : 0).then((r) => setExitCouponOk(Boolean(r.valid)));
  }, [storeId, config?.exit_intent?.enabled, config?.exit_intent?.coupon_code, selectedProduct]);

  useEffect(() => {
    if (!config?.exit_intent?.enabled || !exitCouponOk) return;
    const key = `souq_article_exit_${storeId}_${article.id}`;
    if (sessionStorage.getItem(key)) return;
    const onLeave = (e: MouseEvent) => {
      if (e.clientY > 8) return;
      sessionStorage.setItem(key, '1');
      setShowExit(true);
    };
    document.addEventListener('mouseout', onLeave);
    return () => document.removeEventListener('mouseout', onLeave);
  }, [config?.exit_intent?.enabled, exitCouponOk, storeId, article.id]);

  if (!config) return null;

  const cartTotal = cart.reduce((sum, row) => sum + (row.unitPrice ?? row.product.price ?? 0) * row.quantity, 0);
  const shipThreshold = Number(config.free_shipping_bar?.threshold || 0);
  const headings =
    (config.table_of_contents?.headings || []).filter(Boolean).length > 0
      ? config.table_of_contents.headings
      : headingsFromHtml(article.content || '');
  const faqItems = (config.article_faq?.items || []).filter((item) => item.question.trim() && item.answer.trim());
  const related = articles.filter((a) => a.id !== article.id).slice(0, config.related_articles?.number_of_articles || 3);
  const quizProduct = products.find(
    (p) => p.name === config.product_quiz?.result_products || p.nameAr === config.product_quiz?.result_products,
  );
  const savingsPrice = selectedProduct ? sellPrice(selectedProduct) : 0;
  const savingsPct = Math.min(100, Math.max(0, Number(config.savings_calculator?.discount_percent || 0)));
  const savingsFinal = Math.round(savingsPrice * (1 - savingsPct / 100) * 100) / 100;

  const storeQuery = typeof window !== 'undefined' ? window.location.search || '' : '';

  const toggleWish = (id: string) => {
    setWish((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem(`souq_article_wish_${storeId}`, JSON.stringify(next));
      return next;
    });
  };

  const share = (platform: string) => {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(article.title);
    const map: Record<string, string> = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      twitter: `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      pinterest: `https://pinterest.com/pin/create/button/?url=${url}&description=${text}`,
      whatsapp: `https://wa.me/?text=${text}%20${url}`,
    };
    const href = map[platform];
    if (href) window.open(href, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4 mt-6" data-article-tools="1">
      {config.seo_enhancements?.enabled && config.seo_enhancements.enable_breadcrumbs ? (
        <nav className="text-xs text-slate-500" aria-label={isAr ? 'مسار الصفحة' : 'Breadcrumb'}>
          <a href={`/${storeQuery}`} className="font-bold text-teal-700">{isAr ? 'الرئيسية' : 'Home'}</a>
          <span> / </span>
          <a href={`/blog${storeQuery}`} className="font-bold text-teal-700">{isAr ? 'المدونة' : 'Blog'}</a>
          <span> / </span>
          <span>{article.title}</span>
        </nav>
      ) : null}
      {config.seo_enhancements?.enabled && config.seo_enhancements.add_structured_data ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Article',
              headline: config.seo_enhancements.seo_title || article.seo?.meta_title || article.title,
              description: config.seo_enhancements.meta_description || article.seo?.meta_description || article.excerpt || '',
              keywords: config.seo_enhancements.focus_keyword || article.seo?.focus_keyword || '',
            }),
          }}
        />
      ) : null}
      {config.promo_banner?.enabled && config.promo_banner.image_url ? (
        <a
          href={config.promo_banner.cta_url || undefined}
          target={config.promo_banner.open_in_new_tab ? '_blank' : undefined}
          rel="noopener noreferrer"
          className="block rounded-2xl overflow-hidden border border-slate-200"
        >
          <img src={config.promo_banner.image_url} alt={config.promo_banner.title || ''} className="w-full object-cover max-h-56" />
          {config.promo_banner.title ? <p className="p-3 text-sm font-bold">{config.promo_banner.title}</p> : null}
        </a>
      ) : null}

      {config.table_of_contents?.enabled && headings.length > 0 ? (
        <nav className="rounded-2xl border border-slate-200 p-3">
          <p className="text-sm font-extrabold mb-2">{config.table_of_contents.title || (isAr ? 'محتويات المقال' : 'Contents')}</p>
          <ol className="space-y-1 text-sm">
            {headings.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ol>
        </nav>
      ) : null}

      {config.product_cards?.enabled && selectedProduct ? (
        <div className="rounded-2xl border border-slate-200 p-3 flex gap-3 items-center">
          {selectedProduct.image ? (
            <img src={selectedProduct.image} alt={productLabel(selectedProduct, isAr)} className="w-20 h-20 rounded-xl object-cover" />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="font-bold text-sm truncate">{productLabel(selectedProduct, isAr)}</p>
            <p className="text-sm font-black">{sellPrice(selectedProduct)}</p>
            <div className="flex gap-2 mt-2">
              {config.product_cards.show_add_to_cart ? (
                <button type="button" className="unity-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold" onClick={() => addToCart(selectedProduct)}>
                  <ShoppingBag className="w-3.5 h-3.5 inline" /> {isAr ? 'أضف إلى السلة' : 'Add to cart'}
                </button>
              ) : null}
              {config.wishlist?.enabled || config.product_cards.show_wishlist_icon ? (
                <button type="button" className="px-3 py-1.5 rounded-lg text-xs font-bold border" onClick={() => toggleWish(selectedProduct.id)}>
                  <Heart className={`w-3.5 h-3.5 inline ${wish.includes(selectedProduct.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
                  {isAr ? 'المفضلة' : 'Wishlist'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {config.comparison_table?.enabled ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-xs">
            <tbody>
              {config.comparison_table.products
                .map((row) => products.find((p) => p.name === row.name || p.nameAr === row.name))
                .filter((p): p is Product => Boolean(p))
                .map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="p-2 font-bold">{productLabel(p, isAr)}</td>
                    <td className="p-2">{sellPrice(p)}</td>
                    {config.comparison_table.show_buy_button ? (
                      <td className="p-2">
                        <button type="button" className="text-xs font-bold" onClick={() => addToCart(p)}>
                          {isAr ? 'أضف إلى السلة' : 'Add'}
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {config.product_quiz?.enabled && (config.product_quiz.options || []).length > 0 ? (
        <div className="rounded-2xl border border-slate-200 p-3 space-y-2">
          <p className="font-bold text-sm">{config.product_quiz.quiz_title}</p>
          <div className="flex flex-wrap gap-2">
            {config.product_quiz.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setQuizPick(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${quizPick === opt.id ? 'bg-teal-600 text-white' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {quizPick && quizProduct ? (
            <button type="button" className="text-xs font-bold" onClick={() => addToCart(quizProduct)}>
              {productLabel(quizProduct, isAr)} — {isAr ? 'أضف إلى السلة' : 'Add to cart'}
            </button>
          ) : null}
        </div>
      ) : null}

      {config.discount_coupon?.enabled && couponOk ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold">{config.discount_coupon.description || (isAr ? 'كود خصم' : 'Coupon')}</p>
            <p className="font-mono font-black">{config.discount_coupon.coupon_code}</p>
          </div>
          <button
            type="button"
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
            onClick={() => navigator.clipboard?.writeText(config.discount_coupon.coupon_code)}
          >
            {isAr ? 'نسخ الرمز' : 'Copy'}
          </button>
        </div>
      ) : null}

      {config.customer_reviews?.enabled && reviews.length > 0 ? (
        <div className="space-y-2">
          <p className="font-bold text-sm">{isAr ? 'تقييمات العملاء' : 'Customer reviews'}</p>
          {reviews.slice(0, 3).map((r, i) => (
            <blockquote key={i} className="rounded-xl border border-slate-200 p-3 text-sm">
              <p>{isAr ? r.commentAr || r.comment : r.comment}</p>
              <footer className="text-xs text-slate-500 mt-1">{r.author}</footer>
            </blockquote>
          ))}
        </div>
      ) : null}

      {config.free_shipping_bar?.enabled && shipThreshold > 0 ? (
        <div className="rounded-2xl border border-slate-200 p-3">
          <p className="text-xs font-bold mb-2">
            {cartTotal >= shipThreshold
              ? isAr
                ? 'الشحن مجاني'
                : 'Free shipping unlocked'
              : isAr
                ? `أضف ${Math.max(0, shipThreshold - cartTotal)} للشحن المجاني`
                : `Add ${Math.max(0, shipThreshold - cartTotal)} for free shipping`}
          </p>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, (cartTotal / shipThreshold) * 100)}%` }} />
          </div>
        </div>
      ) : null}

      {config.savings_calculator?.enabled && selectedProduct && savingsPct > 0 ? (
        <div className="rounded-2xl border border-slate-200 p-3 text-sm">
          <p className="font-bold">{productLabel(selectedProduct, isAr)}</p>
          <p>
            {savingsPrice} → {savingsFinal}
          </p>
          <p className="font-bold text-emerald-700">
            {isAr ? 'توفر' : 'You save'} {Math.round((savingsPrice - savingsFinal) * 100) / 100}
          </p>
        </div>
      ) : null}

      {config.product_video?.enabled && config.product_video.video_url ? (
        <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-video">
          {/youtu/.test(config.product_video.video_url) ? (
            <iframe
              title={article.title}
              className="w-full h-full"
              src={config.product_video.video_url.replace('watch?v=', 'embed/')}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video className="w-full h-full" src={config.product_video.video_url} controls muted={config.product_video.show_autoplay_muted} />
          )}
        </div>
      ) : null}

      {config.newsletter?.enabled ? (
        <form
          className="rounded-2xl border border-slate-200 p-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void subscribeStoreNewsletter(storeId, email)
              .then(() => setNewsMsg(config.newsletter.success_message || (isAr ? 'تم الاشتراك' : 'Subscribed')))
              .catch(() => setNewsMsg(isAr ? 'تعذر الاشتراك' : 'Could not subscribe'));
          }}
        >
          <p className="font-bold text-sm">{config.newsletter.title || (isAr ? 'النشرة البريدية' : 'Newsletter')}</p>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={config.newsletter.email_placeholder || (isAr ? 'البريد الإلكتروني' : 'Email')}
            className="w-full px-3 py-2 rounded-lg border text-sm"
          />
          <button type="submit" className="unity-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold">
            {isAr ? 'اشترك' : 'Subscribe'}
          </button>
          {newsMsg ? <p className="text-xs">{newsMsg}</p> : null}
        </form>
      ) : null}

      {config.social_sharing?.enabled ? (
        <div className="flex flex-wrap gap-2">
          {(config.social_sharing.platforms || []).map((platform) => (
            <button key={platform} type="button" className="px-3 py-1.5 rounded-lg border text-xs font-bold" onClick={() => share(platform)}>
              {isAr
                ? ({ facebook: 'فيسبوك', twitter: 'إكس', linkedin: 'لينكدإن', pinterest: 'بينترست', whatsapp: 'واتساب', instagram: 'إنستغرام', tiktok: 'تيك توك', snapchat: 'سناب شات', youtube: 'يوتيوب' }[platform] || platform)
                : platform}
            </button>
          ))}
        </div>
      ) : null}

      {config.article_faq?.enabled && faqItems.length > 0 ? (
        <div className="space-y-2">
          <p className="font-bold text-sm">{config.article_faq.section_title || (isAr ? 'الأسئلة الشائعة' : 'FAQ')}</p>
          {faqItems.map((item, idx) => (
            <div key={item.id || idx} className="rounded-xl border border-slate-200">
              <button type="button" className="w-full text-start p-3 text-sm font-bold" onClick={() => setFaqOpen(faqOpen === idx ? null : idx)}>
                {item.question}
              </button>
              {faqOpen === idx ? <p className="px-3 pb-3 text-sm text-slate-600">{item.answer}</p> : null}
            </div>
          ))}
        </div>
      ) : null}

      {config.related_articles?.enabled && related.length > 0 ? (
        <div className="space-y-2">
          <p className="font-bold text-sm">{config.related_articles.section_title || (isAr ? 'مقالات ذات صلة' : 'Related articles')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {related.map((a) => (
              <a key={a.id} href={`/blog/${encodeURIComponent(a.slug)}${storeQuery}`} className="rounded-xl border border-slate-200 p-2 text-xs font-bold">
                {a.title}
              </a>
            ))}
          </div>
        </div>
      ) : null}

      {config.sticky_add_to_cart?.enabled && selectedProduct ? (
        <div className="fixed bottom-3 inset-x-3 z-40 rounded-2xl border bg-white shadow-lg p-3 flex items-center justify-between gap-2">
          <span className="text-sm font-bold truncate">{productLabel(selectedProduct, isAr)}</span>
          <button type="button" className="unity-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold" onClick={() => addToCart(selectedProduct)}>
            {config.sticky_add_to_cart.button_text || (isAr ? 'أضف إلى السلة' : 'Add to cart')}
          </button>
        </div>
      ) : null}

      {showExit && exitCouponOk ? (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full space-y-3 text-center">
            <p className="font-black">{config.exit_intent.offer_title}</p>
            <p className="text-sm">{config.exit_intent.description}</p>
            <p className="font-mono font-black">{config.exit_intent.coupon_code}</p>
            <button type="button" className="unity-btn-primary px-4 py-2 rounded-xl text-sm font-bold" onClick={() => setShowExit(false)}>
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export function ArticleBody({ content }: { content: string }) {
  if (!content) return null;
  if (looksLikeHtml(content)) {
    return <div className={`${PRODUCT_DESCRIPTION_PROSE_CLASS} max-w-none text-sm`} dangerouslySetInnerHTML={{ __html: content }} />;
  }
  return <div className="text-sm whitespace-pre-line leading-relaxed">{content}</div>;
}
