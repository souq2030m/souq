import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Clock, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BlogArticleItem,
  BlogTemplateId,
  Locale,
  ThemeConfig,
} from '../../types/theme';
import { formatNumerals } from '../../utils/formatters';
import { getActiveDeviceConfig, getHeadingScaleClass } from '../../utils/responsiveStyles';

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

interface BlogArticlesSectionProps {
  config: ThemeConfig;
  locale: Locale;
  isMobilePreview: boolean;
  onSelectTemplate?: (template: BlogTemplateId) => void;
  onSelectProductById?: (productId: string) => void;
}

export const BlogArticlesSection: React.FC<BlogArticlesSectionProps> = React.memo(
  function BlogArticlesSection({
    config,
    locale,
    isMobilePreview,
    onSelectTemplate,
    onSelectProductById,
  }) {
    const blog = config.blog;
    const [activeArticle, setActiveArticle] = useState<BlogArticleItem | null>(null);
    const prefersReducedMotion = useReducedMotion();
    const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;
    const deviceCfg = getActiveDeviceConfig(config, isMobilePreview);

    useEffect(() => {
      if (!activeArticle) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setActiveArticle(null);
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [activeArticle]);

    if (!blog?.enabled) return null;

    const visibleItems = (blog.items || []).filter((item) => item.enabled);
    if (visibleItems.length === 0) return null;

    const template: BlogTemplateId =
      blog.selectedTemplate === 'blog_editorial_grid'
        ? 'blog_editorial_grid'
        : 'blog_magazine_featured';

    const leadArticle = visibleItems[0];
    const sideArticles = visibleItems.slice(1, 4);

    const formatReadTime = (mins: number) =>
      locale === 'ar'
        ? `${formatNumerals(mins, config.general.useArabicNumerals)} دقائق قراءة`
        : `${formatNumerals(mins, config.general.useArabicNumerals)} min read`;

    const linkedProduct = activeArticle?.linkedProductId
      ? config.catalog.find((p) => p.id === activeArticle.linkedProductId)
      : undefined;

    return (
      <section
        id="blog"
        aria-labelledby="maison-blog-heading"
        className="perf-section w-full bg-[var(--theme-bg)] py-14 sm:py-20 border-b border-[var(--theme-border)]"
      >
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          {/* Editorial Header + 2-Design Switcher */}
          <div
            className={`mb-10 flex ${
              isMobilePreview
                ? 'flex-col items-start gap-4'
                : 'flex-col md:flex-row md:items-end justify-between gap-6'
            }`}
          >
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--theme-primary)] mb-2">
                {blog.kicker[locale]}
              </p>
              <h2
                id="maison-blog-heading"
                className={`font-theme-display font-semibold tracking-tight text-[var(--theme-text)] ${getHeadingScaleClass(
                  deviceCfg.textScale,
                  isMobilePreview
                )}`}
              >
                {blog.heading[locale]}
              </h2>
              {blog.subtitle?.[locale] && (
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--theme-text-muted)]">
                  {blog.subtitle[locale]}
                </p>
              )}
            </div>

            {onSelectTemplate && (
              <div
                role="tablist"
                aria-label={locale === 'ar' ? 'تصميم المجلة' : 'Journal layout'}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-1 shrink-0"
              >
                {(
                  [
                    {
                      id: 'blog_magazine_featured',
                      en: '01 Magazine Split',
                      ar: '01 مجلة مميزة',
                    },
                    {
                      id: 'blog_editorial_grid',
                      en: '02 Editorial Grid',
                      ar: '02 شبكة المقالات',
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={template === item.id}
                    onClick={() => onSelectTemplate(item.id)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      template === item.id
                        ? 'bg-[var(--theme-primary)] text-white'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {locale === 'ar' ? item.ar : item.en}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* =================================================================
           * DESIGN 01: ASYMMETRIC LUXURY MAGAZINE FEATURED SPLIT
           * =============================================================== */}
          {template === 'blog_magazine_featured' && leadArticle && (
            <div
              className={`grid grid-cols-1 ${
                isMobilePreview ? 'gap-8' : 'lg:grid-cols-12 gap-8 lg:gap-10 items-start'
              }`}
            >
              {/* Primary Lead Story */}
              <motion.article
                whileHover={motionEnabled ? { y: -2 } : undefined}
                transition={{ duration: 0.25, ease: LUXURY_EASE }}
                onClick={() => setActiveArticle(leadArticle)}
                className={`group cursor-pointer ${isMobilePreview ? '' : 'lg:col-span-7'}`}
              >
                <div className="overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)] aspect-[16/10]">
                  <img
                    src={leadArticle.coverImage}
                    alt={leadArticle.title[locale]}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </div>

                <div className="pt-5 space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-text-muted)]">
                    <span className="text-[var(--theme-primary)]">
                      {leadArticle.category[locale]}
                    </span>
                    <span className="mx-2 opacity-40">·</span>
                    <span>{leadArticle.publishedAt}</span>
                    <span className="mx-2 opacity-40">·</span>
                    <span className="tabular-nums">{formatReadTime(leadArticle.readTimeMinutes)}</span>
                  </p>

                  <h3 className="font-theme-display text-2xl sm:text-3xl font-semibold leading-snug text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors">
                    {leadArticle.title[locale]}
                  </h3>

                  <p className="text-sm leading-relaxed text-[var(--theme-text-muted)] max-w-2xl">
                    {leadArticle.excerpt[locale]}
                  </p>

                  <div className="pt-1 flex items-center justify-between gap-4 border-t border-[var(--theme-border)]/70">
                    <span className="pt-3 text-xs text-[var(--theme-text-muted)]">
                      {leadArticle.author[locale]}
                    </span>
                    <span className="pt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-primary)]">
                      <span>{locale === 'ar' ? 'قراءة المقال الكامل' : 'Read Full Story'}</span>
                      <ArrowRight
                        className={`h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 ${
                          locale === 'ar' ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </motion.article>

              {/* Secondary Stacked Editorial Index */}
              <div
                className={`${
                  isMobilePreview ? '' : 'lg:col-span-5'
                } divide-y divide-[var(--theme-border)] border-t border-b border-[var(--theme-border)]`}
              >
                {sideArticles.map((article, idx) => (
                  <article
                    key={article.id}
                    onClick={() => setActiveArticle(article)}
                    className="group flex items-start gap-4 py-5 cursor-pointer transition-colors hover:bg-[var(--theme-bg-secondary)]/45 px-2 -mx-2 rounded-xl"
                  >
                    <div className="h-24 w-28 sm:h-28 sm:w-32 shrink-0 overflow-hidden rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]">
                      <img
                        src={article.coverImage}
                        alt={article.title[locale]}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--theme-text-muted)]">
                        <span className="font-theme-mono text-[var(--theme-primary)] tabular-nums me-1.5">
                          {formatNumerals(
                            String(idx + 2).padStart(2, '0'),
                            config.general.useArabicNumerals
                          )}
                        </span>
                        <span>{article.category[locale]}</span>
                        <span className="mx-1.5 opacity-40">·</span>
                        <span className="tabular-nums">{formatReadTime(article.readTimeMinutes)}</span>
                      </p>

                      <h3 className="font-theme-display text-base sm:text-lg font-semibold leading-snug text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors line-clamp-2">
                        {article.title[locale]}
                      </h3>

                      <p className="text-xs leading-relaxed text-[var(--theme-text-muted)] line-clamp-2">
                        {article.excerpt[locale]}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* =================================================================
           * DESIGN 02: CLEAN 3-COLUMN LUXURY EDITORIAL GRID
           * =============================================================== */}
          {template === 'blog_editorial_grid' && (
            <div
              className={`grid grid-cols-1 ${
                isMobilePreview ? 'gap-6' : 'md:grid-cols-2 lg:grid-cols-3 gap-7'
              }`}
            >
              {visibleItems.map((article) => (
                <motion.article
                  key={article.id}
                  whileHover={motionEnabled ? { y: -3 } : undefined}
                  transition={{ duration: 0.25, ease: LUXURY_EASE }}
                  onClick={() => setActiveArticle(article)}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] cursor-pointer transition-shadow hover:shadow-[0_18px_42px_-28px_rgba(36,22,26,0.28)]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[var(--theme-bg-secondary)]">
                    <img
                      src={article.coverImage}
                      alt={article.title[locale]}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  </div>

                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.13em] text-[var(--theme-text-muted)] mb-2">
                      <span className="text-[var(--theme-primary)]">
                        {article.category[locale]}
                      </span>
                      <span className="mx-1.5 opacity-40">·</span>
                      <span>{article.publishedAt}</span>
                      <span className="mx-1.5 opacity-40">·</span>
                      <span className="tabular-nums">{formatReadTime(article.readTimeMinutes)}</span>
                    </p>

                    <h3 className="font-theme-display text-lg sm:text-xl font-semibold leading-snug text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors mb-2.5 line-clamp-2">
                      {article.title[locale]}
                    </h3>

                    <p className="text-xs sm:text-sm leading-relaxed text-[var(--theme-text-muted)] line-clamp-3 flex-1">
                      {article.excerpt[locale]}
                    </p>

                    <div className="mt-5 pt-3.5 border-t border-[var(--theme-border)] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--theme-text-muted)] truncate">
                        {article.author[locale]}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-primary)] shrink-0">
                        <span>{locale === 'ar' ? 'اقرئي' : 'Read'}</span>
                        <ArrowRight
                          className={`h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 ${
                            locale === 'ar' ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>

        {/* =================================================================
         * INTERACTIVE FULL ARTICLE READER MODAL
         * =============================================================== */}
        <AnimatePresence>
          {activeArticle && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="article-modal-title"
              className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6"
              onClick={() => setActiveArticle(null)}
            >
              <motion.div
                initial={motionEnabled ? { opacity: 0, y: 18, scale: 0.98 } : false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={motionEnabled ? { opacity: 0, y: 12, scale: 0.98 } : { opacity: 0 }}
                transition={{ duration: 0.25, ease: LUXURY_EASE }}
                onClick={(e) => e.stopPropagation()}
                className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-2xl"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--theme-bg-secondary)]">
                  <img
                    src={activeArticle.coverImage}
                    alt={activeArticle.title[locale]}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setActiveArticle(null)}
                    aria-label={locale === 'ar' ? 'إغلاق المقال' : 'Close article'}
                    className="absolute top-3 end-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="p-6 sm:p-8 space-y-5">
                  <div className="space-y-2">
                    <p className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-text-muted)]">
                      <span className="text-[var(--theme-primary)]">
                        {activeArticle.category[locale]}
                      </span>
                      <span className="opacity-40">·</span>
                      <span>{activeArticle.publishedAt}</span>
                      <span className="opacity-40">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatReadTime(activeArticle.readTimeMinutes)}
                      </span>
                    </p>

                    <h3
                      id="article-modal-title"
                      className="font-theme-display text-2xl sm:text-3xl font-semibold leading-snug text-[var(--theme-text)]"
                    >
                      {activeArticle.title[locale]}
                    </h3>

                    <p className="text-xs text-[var(--theme-text-muted)] flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
                      <span>{activeArticle.author[locale]}</span>
                    </p>
                  </div>

                  <div className="border-t border-[var(--theme-border)] pt-5 space-y-4">
                    {(activeArticle.content[locale] || activeArticle.excerpt[locale])
                      .split('\n\n')
                      .filter(Boolean)
                      .map((paragraph, i) => (
                        <p
                          key={i}
                          className="text-sm sm:text-[15px] leading-relaxed text-[var(--theme-text)]/90"
                        >
                          {paragraph}
                        </p>
                      ))}
                  </div>

                  {linkedProduct && onSelectProductById && (
                    <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/60 p-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={linkedProduct.primaryImage}
                          alt={linkedProduct.title[locale]}
                          referrerPolicy="no-referrer"
                          className="h-14 w-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--theme-primary)]">
                            {locale === 'ar' ? 'القطعة المذكورة في المقال' : 'Featured in This Story'}
                          </p>
                          <p className="text-sm font-semibold text-[var(--theme-text)] truncate">
                            {linkedProduct.title[locale]}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveArticle(null);
                          onSelectProductById(linkedProduct.id);
                        }}
                        className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white hover:brightness-110 shrink-0 cursor-pointer"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{locale === 'ar' ? 'تسوقي القطعة' : 'Shop Piece'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </section>
    );
  }
);
