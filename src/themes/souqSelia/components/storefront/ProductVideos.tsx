import React, { memo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Maximize2,
  Pause,
  Play,
  Share2,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CurrencyCode,
  Locale,
  LookbookVideoItem,
  ProductItem,
  ProductVideosTemplateId,
  ThemeConfig,
} from '../../types/theme';
import { formatCurrency, formatNumerals } from '../../utils/formatters';
import { getActiveDeviceConfig, getHeadingScaleClass } from '../../utils/responsiveStyles';
import { WhatsAppBrandIcon } from './BrandIconsAndClients';

interface ProductVideosProps {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  isMobilePreview: boolean;
  wishlistIds?: string[];
  onToggleWishlist?: (product: ProductItem) => void;
  onQuickAdd: (product: ProductItem, color?: string, size?: string) => void;
  onOpenQuickView: (product: ProductItem) => void;
  onAskWhatsApp: (product: ProductItem) => void;
  onTrackVideoPlay: (video: LookbookVideoItem) => void;
  onSelectTemplate?: (template: ProductVideosTemplateId) => void;
}

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

export const ProductVideos: React.FC<ProductVideosProps> = memo(function ProductVideos({
  config,
  locale,
  currency,
  isMobilePreview,
  wishlistIds = [],
  onToggleWishlist,
  onQuickAdd,
  onOpenQuickView,
  onAskWhatsApp,
  onTrackVideoPlay,
  onSelectTemplate,
}) {
  const { productVideos, catalog, general, whatsapp } = config;
  const activeVideos = productVideos.items.filter((v) => v.enabled);

  const [activeIdx, setActiveIdx] = useState(0);
  const [modalVideo, setModalVideo] = useState<LookbookVideoItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [likedVideoIds, setLikedVideoIds] = useState<string[]>(['vid_1']);

  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = general.enableAnimations && !prefersReducedMotion;
  const isRtl = locale === 'ar';

  if (!productVideos.enabled || activeVideos.length === 0) return null;

  const safeIdx = ((activeIdx % activeVideos.length) + activeVideos.length) % activeVideos.length;
  const currentVideo = activeVideos[safeIdx];
  const prevIdx = (safeIdx - 1 + activeVideos.length) % activeVideos.length;
  const nextIdx = (safeIdx + 1) % activeVideos.length;

  const findProduct = (productId: string) =>
    catalog.find((p) => p.id === productId) ?? catalog[0];

  const currentProduct = currentVideo ? findProduct(currentVideo.productId) : undefined;
  // Empty live catalog (zero mock) — section stays hidden, never crash on .colors
  if (!currentProduct) return null;
  const productColors = currentProduct.colors ?? [];
  const productSizes = currentProduct.sizes ?? [];
  const activeColor = productColors[selectedColorIdx] ?? productColors[0];
  const activeSize =
    selectedSize && productSizes.includes(selectedSize)
      ? selectedSize
      : productSizes[0] ?? '';

  const PrevChevron = isRtl ? ChevronRight : ChevronLeft;
  const NextChevron = isRtl ? ChevronLeft : ChevronRight;
  const CtaArrow = isRtl ? ArrowLeft : ArrowRight;

  const openCinema = (video: LookbookVideoItem) => {
    setModalVideo(video);
    onTrackVideoPlay(video);
  };

  const selectVideoByIndex = (idx: number) => {
    setActiveIdx(idx);
    setSelectedColorIdx(0);
    setSelectedSize('');
    const vid = activeVideos[idx];
    if (vid) onTrackVideoPlay(vid);
  };

  const toggleVideoLike = (vidId: string) => {
    setLikedVideoIds((prev) =>
      prev.includes(vidId) ? prev.filter((id) => id !== vidId) : [...prev, vidId]
    );
  };

  return (
    <section
      id="videos"
      aria-labelledby="product-videos-heading"
      className="perf-section w-full bg-[var(--theme-bg-secondary)]/55 py-12 sm:py-16 border-b border-[var(--theme-border)]"
    >
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        {/* Section Header + Top 3 Style Switcher */}
        <div
          className={`flex ${
            isMobilePreview ? 'flex-col items-start' : 'flex-col md:flex-row md:items-end'
          } justify-between gap-4 mb-8`}
        >
          <div className="max-w-xl">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="h-[1px] w-7 bg-[var(--theme-primary)]" aria-hidden="true" />
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[var(--theme-primary)]">
                {productVideos.sectionKicker[locale]}
              </p>
            </div>
            <h2
              id="product-videos-heading"
              className={`font-theme-display ${getHeadingScaleClass(
                getActiveDeviceConfig(config, isMobilePreview).textScale,
                isMobilePreview
              )} font-semibold leading-[1.1] tracking-tight text-[var(--theme-text)]`}
            >
              {productVideos.sectionTitle[locale]}
            </h2>
          </div>

          {onSelectTemplate && (
            <div
              className={`inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-1 shadow-xs ${
                isMobilePreview ? 'w-full justify-between' : 'self-start md:self-auto'
              }`}
            >
              {(
                [
                  { id: 'videos_reels_stage', en: '01 Reels Stage', ar: '01 ريلز فاخر' },
                  { id: 'videos_split_shop', en: '02 Split & Shop', ar: '02 فيديو وتسوق' },
                  { id: 'videos_story_banner', en: '03 Story Banner', ar: '03 قصص وعرض' },
                ] as const
              ).map((tpl) => {
                const active = productVideos.selectedTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    className={`rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      isMobilePreview ? 'flex-1 text-center' : ''
                    } ${
                      active
                        ? 'bg-[var(--theme-primary)] text-white shadow-xs'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {locale === 'ar' ? tpl.ar : tpl.en}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ===================================================================
         * DESIGN 01: REELS STAGE (Screenshot 02 — Center Elevated Reel + Flanked Side Reels + Action Stack)
         * ================================================================= */}
        {productVideos.selectedTemplate === 'videos_reels_stage' && (
          <div className="relative overflow-hidden rounded-[26px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] px-4 py-8 sm:px-8 sm:py-10 shadow-[0_20px_50px_-30px_rgba(36,22,26,0.22)]">
            <div className="relative flex items-center justify-center gap-2 sm:gap-3">
              {/* Left Flanking Preview Reel (Desktop/Tablet) */}
              {!isMobilePreview && activeVideos.length > 1 && (
                <button
                  type="button"
                  onClick={() => selectVideoByIndex(prevIdx)}
                  aria-label={activeVideos[prevIdx].title[locale]}
                  className="hidden md:block relative w-[200px] lg:w-[235px] aspect-[9/14] overflow-hidden rounded-[22px] opacity-80 hover:opacity-100 scale-95 hover:scale-[0.98] transition-all duration-300 shadow-lg cursor-pointer shrink-0 bg-[#141013]"
                >
                  <img
                    src={activeVideos[prevIdx].posterImage}
                    alt={activeVideos[prevIdx].title[locale]}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-black/32 flex items-center justify-center">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-black/35 text-white">
                      <Play className="h-4 w-4 fill-current ms-0.5" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              )}

              {/* Center Hero Elevated Luxury Reel Card */}
              <div className="relative w-full max-w-[330px] sm:max-w-[360px] shrink-0">
                <AnimatePresence mode="wait">
                  <motion.article
                    key={currentVideo.id}
                    initial={motionEnabled ? { opacity: 0, scale: 0.96 } : false}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={motionEnabled ? { opacity: 0, scale: 0.96 } : { opacity: 0 }}
                    transition={{ duration: 0.32, ease: LUXURY_EASE }}
                    className="relative aspect-[9/14] w-full overflow-hidden rounded-[26px] bg-[#141013] shadow-[0_28px_65px_-22px_rgba(36,22,26,0.52)] ring-2 ring-[var(--theme-primary)]/20"
                  >
                    <img
                      src={currentVideo.posterImage}
                      alt={currentVideo.title[locale]}
                      referrerPolicy="no-referrer"
                      decoding="async"
                      className="h-full w-full object-cover object-top"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-black/15 to-black/25" />

                    {/* Top Meta Bar */}
                    <div className="absolute top-4 inset-x-4 z-10 flex items-center justify-between text-[11px] text-white/95">
                      <span className="rounded-full bg-black/45 px-3 py-1 font-medium">
                        {currentVideo.promoTag[locale]}
                      </span>
                      <span className="rounded-full bg-black/45 px-2.5 py-1 font-theme-mono tabular-nums">
                        {formatNumerals(currentVideo.duration, general.useArabicNumerals)}
                      </span>
                    </div>

                    {/* Center Play Trigger */}
                    <button
                      type="button"
                      onClick={() => openCinema(currentVideo)}
                      aria-label={locale === 'ar' ? 'تشغيل الفيديو' : 'Play reel'}
                      className="absolute inset-0 flex items-center justify-center cursor-pointer"
                    >
                      <span className="inline-flex h-16 w-16 items-center justify-center rounded-full border-2 border-white/80 bg-black/35 text-white shadow-xl transition-transform duration-200 hover:scale-110 hover:bg-[var(--theme-primary)] hover:border-[var(--theme-primary)]">
                        <Play className="h-6 w-6 fill-current ms-1" aria-hidden="true" />
                      </span>
                    </button>

                    {/* Right-Side Vertical Social & Shop Action Stack (Screenshot 02) */}
                    <div className="absolute end-3.5 bottom-5 z-20 flex flex-col items-center gap-3 text-white">
                      <button
                        type="button"
                        onClick={() => toggleVideoLike(currentVideo.id)}
                        aria-label="Like video"
                        className="flex flex-col items-center gap-0.5 cursor-pointer"
                      >
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/45 transition-colors ${
                            likedVideoIds.includes(currentVideo.id) ? 'text-rose-400' : 'text-white'
                          }`}
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              likedVideoIds.includes(currentVideo.id) ? 'fill-current' : ''
                            }`}
                          />
                        </span>
                        <span className="font-theme-mono text-[10px] font-semibold">
                          {currentVideo.likesCount || '2.4K'}
                        </span>
                      </button>

                      {whatsapp.enabled && (
                        <button
                          type="button"
                          onClick={() => onAskWhatsApp(currentProduct)}
                          aria-label="Inquire on WhatsApp"
                          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white hover:bg-[#16A34A] transition-colors cursor-pointer"
                        >
                          <WhatsAppBrandIcon className="h-4 w-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenQuickView(currentProduct)}
                        aria-label="Share or inspect piece"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white hover:bg-white/25 transition-colors cursor-pointer"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onQuickAdd(
                            currentProduct,
                            productColors[0]?.name[locale],
                            productSizes[0]
                          )
                        }
                        aria-label={locale === 'ar' ? 'أضف للحقيبة' : 'Add piece to bag'}
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--theme-primary)] text-white shadow-lg hover:brightness-110 cursor-pointer"
                      >
                        <ShoppingBag className="h-5 w-5" />
                      </button>
                    </div>

                    {/* Bottom-Start Shoppable Overlay */}
                    <div className="absolute start-4 end-16 bottom-5 z-20 text-white">
                      <button
                        type="button"
                        onClick={() => onOpenQuickView(currentProduct)}
                        className="text-start cursor-pointer group"
                      >
                        <p className="font-theme-display text-xl font-semibold leading-tight group-hover:underline">
                          {currentProduct.title[locale]}
                        </p>
                        <p className="font-theme-mono text-sm font-bold text-[#F7D794] mt-1 tabular-nums">
                          {formatCurrency(
                            currentProduct.priceSar,
                            currency,
                            locale,
                            general.useArabicNumerals
                          )}
                        </p>
                      </button>
                    </div>
                  </motion.article>
                </AnimatePresence>

                {/* Prev / Next Navigation Dots */}
                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => selectVideoByIndex(prevIdx)}
                    aria-label={locale === 'ar' ? 'السابق' : 'Previous reel'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                  >
                    <PrevChevron className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    {activeVideos.map((v, i) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => selectVideoByIndex(i)}
                        aria-label={`Reel ${i + 1}`}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          i === safeIdx
                            ? 'w-7 bg-[var(--theme-primary)]'
                            : 'w-2 bg-[var(--theme-border)]'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => selectVideoByIndex(nextIdx)}
                    aria-label={locale === 'ar' ? 'التالي' : 'Next reel'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] hover:bg-[var(--theme-primary)] hover:text-white transition-colors cursor-pointer"
                  >
                    <NextChevron className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Right Flanking Preview Reel (Desktop/Tablet) */}
              {!isMobilePreview && activeVideos.length > 2 && (
                <button
                  type="button"
                  onClick={() => selectVideoByIndex(nextIdx)}
                  aria-label={activeVideos[nextIdx].title[locale]}
                  className="hidden md:block relative w-[200px] lg:w-[235px] aspect-[9/14] overflow-hidden rounded-[22px] opacity-80 hover:opacity-100 scale-95 hover:scale-[0.98] transition-all duration-300 shadow-lg cursor-pointer shrink-0 bg-[#141013]"
                >
                  <img
                    src={activeVideos[nextIdx].posterImage}
                    alt={activeVideos[nextIdx].title[locale]}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-black/32 flex items-center justify-center">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-black/35 text-white">
                      <Play className="h-4 w-4 fill-current ms-0.5" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
         * DESIGN 02: SPLIT VIDEO & SHOP DETAILS (Screenshot 03 — Cinema Player + Live Purchase Panel)
         * ================================================================= */}
        {productVideos.selectedTemplate === 'videos_split_shop' && (
          <div className="overflow-hidden rounded-[26px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5 sm:p-8 shadow-[0_20px_50px_-30px_rgba(36,22,26,0.22)]">
            <div
              className={`grid grid-cols-1 ${
                isMobilePreview ? 'gap-6' : 'lg:grid-cols-12 gap-8 items-center'
              }`}
            >
              {/* Left Cinema Video Stage (7 cols) */}
              <div className={isMobilePreview ? '' : 'lg:col-span-7'}>
                <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[22px] bg-[#141013] shadow-lg">
                  <img
                    src={currentVideo.posterImage}
                    alt={currentVideo.title[locale]}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-top"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/78 via-black/15 to-transparent" />

                  <button
                    type="button"
                    onClick={() => openCinema(currentVideo)}
                    aria-label="Play full video"
                    className="absolute inset-0 flex items-center justify-center cursor-pointer"
                  >
                    <span className="inline-flex h-16 w-16 items-center justify-center rounded-full border-2 border-white/80 bg-black/40 text-white shadow-xl hover:scale-105 hover:bg-[var(--theme-primary)] hover:border-[var(--theme-primary)] transition-all">
                      <Play className="h-6 w-6 fill-current ms-1" />
                    </span>
                  </button>

                  {/* Bottom Scrubber Transport Bar (Screenshot 03) */}
                  <div className="absolute inset-x-4 bottom-3.5 z-10 flex items-center gap-3 text-white text-[11px]">
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      aria-label="Toggle playback"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/50 hover:bg-black/75 cursor-pointer"
                    >
                      {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                    <span className="font-theme-mono tabular-nums">
                      0:00 / {formatNumerals(currentVideo.duration, general.useArabicNumerals)}
                    </span>
                    <div className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden">
                      <div className="h-full w-2/5 rounded-full bg-white" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsMuted((m) => !m)}
                      aria-label="Mute"
                      className="p-1 hover:text-[#F7D794] cursor-pointer"
                    >
                      {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openCinema(currentVideo)}
                      aria-label="Fullscreen"
                      className="p-1 hover:text-[#F7D794] cursor-pointer"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Mini Video Selector Strip */}
                <div className="mt-3.5 flex items-center gap-2.5 overflow-x-auto overflow-y-hidden no-scrollbar pb-1">
                  {activeVideos.map((vid, idx) => (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => selectVideoByIndex(idx)}
                      className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition-all cursor-pointer ${
                        idx === safeIdx
                          ? 'border-[var(--theme-primary)] shadow-sm'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={vid.posterImage}
                        alt={vid.title[locale]}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-top"
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Interactive Product Purchase Panel (5 cols) */}
              <div className={`${isMobilePreview ? '' : 'lg:col-span-5'} space-y-5`}>
                <div>
                  <span className="text-xs font-semibold tracking-wider uppercase text-[var(--theme-primary)]">
                    {currentProduct.categoryLabel[locale]} · {currentProduct.sku}
                  </span>
                  <h3 className="font-theme-display text-3xl font-semibold text-[var(--theme-text)] mt-1">
                    {currentProduct.title[locale]}
                  </h3>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                    <span className="font-theme-mono text-2xl font-bold text-[var(--theme-primary)] tabular-nums">
                      {formatCurrency(
                        currentProduct.priceSar,
                        currency,
                        locale,
                        general.useArabicNumerals
                      )}
                    </span>
                    {currentProduct.compareAtSar && (
                      <>
                        <span className="font-theme-mono text-sm text-[var(--theme-text-muted)] line-through tabular-nums">
                          {formatCurrency(
                            currentProduct.compareAtSar,
                            currency,
                            locale,
                            general.useArabicNumerals
                          )}
                        </span>
                        <span className="rounded-full bg-[#E11D48] px-2.5 py-0.5 font-theme-mono text-[11px] font-bold text-white">
                          -
                          {Math.round(
                            ((currentProduct.compareAtSar - currentProduct.priceSar) /
                              currentProduct.compareAtSar) *
                              100
                          )}
                          %
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Color Swatches */}
                {productColors.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold mb-2">
                      {locale === 'ar' ? 'اللون:' : 'Shade:'}{' '}
                      <span className="font-normal text-[var(--theme-text-muted)]">
                        {activeColor?.name[locale]}
                      </span>
                    </p>
                    <div className="flex items-center gap-2">
                      {productColors.map((c, idx) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setSelectedColorIdx(idx)}
                          aria-label={c.name[locale]}
                          className={`h-7 w-7 rounded-full border-2 p-0.5 cursor-pointer ${
                            idx === selectedColorIdx ? 'border-[var(--theme-primary)]' : 'border-transparent'
                          }`}
                        >
                          <span
                            className="block h-full w-full rounded-full border border-black/15"
                            style={{ backgroundColor: c.hex }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Size Selector */}
                {productSizes.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold mb-2">
                      {locale === 'ar' ? 'المقاس' : 'Size'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {productSizes.map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setSelectedSize(size)}
                          className={`min-w-[46px] min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                            activeSize === size
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                              : 'border-[var(--theme-border)] hover:border-[var(--theme-primary)]'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add to Cart + Wishlist Row */}
                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={!currentProduct.inStock}
                    onClick={() =>
                      onQuickAdd(currentProduct, activeColor?.name[locale], activeSize)
                    }
                    className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--theme-primary)] px-6 text-xs font-semibold text-white shadow-md hover:brightness-110 disabled:opacity-40 cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>{locale === 'ar' ? 'إضافة إلى السلة' : 'Add to Cart'}</span>
                  </button>

                  {onToggleWishlist && (
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(currentProduct)}
                      aria-label="Wishlist"
                      className={`inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border transition-colors cursor-pointer shrink-0 ${
                        wishlistIds.includes(currentProduct.id)
                          ? 'border-rose-400 text-rose-500 bg-rose-500/5'
                          : 'border-[var(--theme-border)] text-[var(--theme-text)] hover:text-rose-500'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          wishlistIds.includes(currentProduct.id) ? 'fill-current' : ''
                        }`}
                      />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenQuickView(currentProduct)}
                  className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 cursor-pointer"
                >
                  {locale === 'ar' ? 'عرض صفحة تفاصيل المنتج الكاملة ←' : 'View Full Product Page →'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
         * DESIGN 03: STORY CAROUSEL & CINEMA BANNER (Screenshot 01 + 05)
         * ================================================================= */}
        {productVideos.selectedTemplate === 'videos_story_banner' && (
          <div className="space-y-6">
            {/* Circular Luxury Video Story Avatars */}
            <div className="flex items-center justify-start sm:justify-center gap-4 sm:gap-7 overflow-x-auto overflow-y-hidden no-scrollbar py-2">
              {activeVideos.map((vid, idx) => {
                const isActive = idx === safeIdx;
                return (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => selectVideoByIndex(idx)}
                    className="group flex flex-col items-center gap-2 shrink-0 cursor-pointer"
                  >
                    <div
                      className={`relative h-[74px] w-[74px] sm:h-[86px] sm:w-[86px] rounded-full p-[3px] transition-transform duration-300 ${
                        isActive
                          ? 'bg-gradient-to-tr from-[var(--theme-primary)] via-[#D8B48A] to-[var(--theme-primary)] scale-105 shadow-md'
                          : 'bg-[var(--theme-border)] group-hover:scale-105'
                      }`}
                    >
                      <div className="h-full w-full overflow-hidden rounded-full border-2 border-[var(--theme-bg)] bg-[#141013]">
                        <img
                          src={vid.posterImage}
                          alt={vid.title[locale]}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                      <span className="absolute bottom-0.5 end-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--theme-primary)] text-white border-2 border-[var(--theme-bg)]">
                        <Play className="h-2.5 w-2.5 fill-current ms-0.5" />
                      </span>
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        isActive ? 'text-[var(--theme-primary)] font-semibold' : 'text-[var(--theme-text-muted)]'
                      }`}
                    >
                      {vid.categoryLabel ? vid.categoryLabel[locale] : vid.promoTag[locale]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Wide Cinema Fashion Banner + Overlapping Mini Video Strip */}
            <div className="relative overflow-hidden rounded-[26px] border border-[var(--theme-border)] bg-[#23141C] text-white shadow-[0_24px_60px_-28px_rgba(36,22,26,0.45)]">
              <div className="relative min-h-[340px] sm:min-h-[410px] w-full">
                <img
                  src={currentVideo.posterImage}
                  alt={currentVideo.title[locale]}
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover object-top"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-[#24121B]/92 via-[#24121B]/55 to-black/20" />

                <div className="relative z-10 flex flex-col justify-between min-h-[340px] sm:min-h-[410px] p-6 sm:p-10">
                  <div className="max-w-md pt-4">
                    <span className="inline-block rounded-full bg-white/15 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider mb-3">
                      {currentVideo.promoTag[locale]}
                    </span>
                    <h3 className="font-theme-display text-3xl sm:text-4xl lg:text-[44px] font-semibold leading-[1.08] mb-2.5">
                      {currentVideo.title[locale]}
                    </h3>
                    <p className="text-xs sm:text-sm text-white/82 leading-relaxed mb-6">
                      {currentVideo.subtitle[locale]}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openCinema(currentVideo)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-6 text-xs font-semibold text-[#24121B] shadow-md hover:brightness-95 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>{locale === 'ar' ? 'مشاهدة العرض' : 'Watch Lookbook'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenQuickView(currentProduct)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/40 bg-black/25 px-5 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                      >
                        <span>{locale === 'ar' ? 'تسوقي القطعة' : 'Shop Collection'}</span>
                        <CtaArrow className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Overlapping Bottom Mini Video Preview Strip (Screenshot 05) */}
                  <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {activeVideos.slice(0, 4).map((vid, idx) => {
                      const linked = findProduct(vid.productId);
                      const active = idx === safeIdx;
                      return (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() => selectVideoByIndex(idx)}
                          className={`group flex items-center gap-2.5 rounded-2xl border p-2 text-start transition-all cursor-pointer ${
                            active
                              ? 'border-white bg-white/20 shadow-md'
                              : 'border-white/15 bg-black/45 hover:bg-black/60'
                          }`}
                        >
                          <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-xl">
                            <img
                              src={vid.posterImage}
                              alt={vid.title[locale]}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover object-top"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                              <Play className="h-3.5 w-3.5 fill-current text-white" />
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {linked.title[locale]}
                            </p>
                            <p className="font-theme-mono text-[11px] text-[#F7D794] tabular-nums mt-0.5">
                              {formatCurrency(
                                linked.priceSar,
                                currency,
                                locale,
                                general.useArabicNumerals
                              )}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Fullscreen Shoppable Reel Modal */}
      <AnimatePresence>
        {modalVideo && (
          <motion.div
            initial={motionEnabled ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            exit={motionEnabled ? { opacity: 0 } : undefined}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalVideo(null);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={modalVideo.title[locale]}
          >
            <motion.div
              initial={motionEnabled ? { opacity: 0, scale: 0.95 } : false}
              animate={{ opacity: 1, scale: 1 }}
              exit={motionEnabled ? { opacity: 0, scale: 0.96 } : undefined}
              transition={{ duration: 0.22 }}
              className="relative w-full max-w-md overflow-hidden rounded-[24px] bg-[#111212] text-white shadow-2xl border border-white/15"
            >
              <button
                type="button"
                onClick={() => setModalVideo(null)}
                aria-label="Close lookbook viewer"
                className="absolute top-3.5 end-3.5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/85 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="relative aspect-[9/14] w-full overflow-hidden">
                <img
                  src={modalVideo.posterImage}
                  alt={modalVideo.title[locale]}
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="h-full w-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/30" />

                <div className="absolute top-4 start-4 font-theme-mono text-xs text-white/90">
                  {modalVideo.promoTag[locale]} ·{' '}
                  {formatNumerals(modalVideo.duration, general.useArabicNumerals)}
                </div>

                {(() => {
                  const prod = findProduct(modalVideo.productId);
                  return (
                    <div className="absolute inset-x-0 bottom-0 p-6 space-y-4">
                      <div>
                        <h3 className="font-theme-display text-2xl font-semibold">
                          {modalVideo.title[locale]}
                        </h3>
                        <p className="text-xs text-white/80 mt-1">{modalVideo.subtitle[locale]}</p>
                      </div>
                      {prod && (
                        <div className="flex items-center justify-between gap-3 border-t border-white/15 pt-4">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{prod.title[locale]}</p>
                            <p className="font-theme-mono text-sm font-bold text-[#F7D794] tabular-nums">
                              {formatCurrency(
                                prod.priceSar,
                                currency,
                                locale,
                                general.useArabicNumerals
                              )}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onQuickAdd(prod, (prod.colors ?? [])[0]?.name[locale], (prod.sizes ?? [])[0]);
                              setModalVideo(null);
                            }}
                            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[var(--theme-primary)] px-5 text-xs font-semibold text-white hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{locale === 'ar' ? 'إضافة للسلة' : 'Add to Bag'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
});
