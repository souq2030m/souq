import React, { useEffect, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { fetchBlogDataApi } from '../../api/tenantApi';
import type { BlogArticleItem } from '../../types/blog';
import { ArticleBody, StorefrontArticleTools } from './StorefrontArticleTools';

export const StorefrontBlogPage: React.FC<{ storeId: string }> = ({ storeId }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const id = storeId || activeStore?.id || '';
  const slug = decodeURIComponent((window.location.pathname.split('/blog/')[1] || '').split('/')[0] || '');
  const [articles, setArticles] = useState<BlogArticleItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    if (!id) {
      setArticles([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchBlogDataApi(id, { status: 'published' })
      .then((res) => {
        if (!cancel) setArticles((res.data || []).filter((a) => a.status === 'published'));
      })
      .catch(() => {
        if (!cancel) setArticles([]);
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [id]);

  const current = slug ? articles.find((a) => a.slug === slug) || null : null;
  const storeQuery = typeof window !== 'undefined' ? window.location.search || '' : '';

  useEffect(() => {
    if (!current) return;
    const title = current.seo?.meta_title || current.title;
    const description = current.seo?.meta_description || current.excerpt || '';
    if (title) document.title = title;
    if (!description) return;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', description);
  }, [current]);

  return (
    <div className="min-h-screen bg-white text-slate-900" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <a href="/" className="text-sm font-bold text-teal-700">
          {isAr ? 'العودة للمتجر' : 'Back to store'}
        </a>
        <h1 className="text-2xl font-black">{isAr ? 'المدونة' : 'Blog'}</h1>
        {loading ? <p className="text-sm text-slate-500">{isAr ? 'جاري التحميل…' : 'Loading…'}</p> : null}
        {!loading && articles.length === 0 ? (
          <p className="text-sm text-slate-500">{isAr ? 'لا توجد مقالات' : 'No articles'}</p>
        ) : null}
        {!slug ? (
          <div className="space-y-3">
            {articles.map((article) => (
              <a key={article.id} href={`/blog/${encodeURIComponent(article.slug)}${storeQuery}`} className="block rounded-2xl border border-slate-200 p-4">
                <p className="font-bold">{article.title}</p>
                <p className="text-sm text-slate-500 mt-1">{article.excerpt}</p>
              </a>
            ))}
          </div>
        ) : null}
        {slug && !loading && !current ? <p className="text-sm text-slate-500">{isAr ? 'المقال غير موجود' : 'Article not found'}</p> : null}
        {current ? (
          <article className="space-y-4">
            <a href={`/blog${storeQuery}`} className="text-sm font-bold text-teal-700">
              {isAr ? 'كل المقالات' : 'All articles'}
            </a>
            <h2 className="text-xl font-black">{current.title}</h2>
            {current.thumbnail ? <img src={current.thumbnail} alt={current.title} className="w-full rounded-2xl object-cover max-h-80" /> : null}
            {current.excerpt ? <p className="text-sm text-slate-600">{current.excerpt}</p> : null}
            <ArticleBody content={current.content} />
            {id ? <StorefrontArticleTools storeId={id} article={current} /> : null}
          </article>
        ) : null}
      </div>
    </div>
  );
};
