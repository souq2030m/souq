import React, { memo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BadgeCheck, ChevronLeft, ChevronRight, ShieldCheck, Star } from 'lucide-react';
import { CATEGORY_IMAGES } from '../../data/defaultTheme';
import { Locale, ThemeConfig } from '../../types/theme';

/* ============================================================================
 * 1. AUTHENTIC OFFICIAL WHATSAPP VECTOR BRAND ICON
 * ========================================================================== */
export const WhatsAppBrandIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 28.9l6.67-1.75a12.75 12.75 0 0 0 6.24 1.62h.01c7.06 0 12.8-5.73 12.8-12.8 0-3.42-1.33-6.64-3.75-9.05a12.72 12.72 0 0 0-9.06-3.72zm0 23.4h-.01a10.6 10.6 0 0 1-5.41-1.48l-.39-.23-3.96 1.04 1.06-3.86-.25-.4a10.62 10.62 0 0 1-1.63-5.67c0-5.86 4.77-10.63 10.64-10.63 2.84 0 5.51 1.11 7.52 3.12a10.56 10.56 0 0 1 3.11 7.52c0 5.87-4.77 10.6-10.68 10.6zm5.83-7.95c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.58-.95-.85-1.59-1.89-1.78-2.21-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.14 3.09 1.3 3.3.16.21 2.25 3.43 5.45 4.81.76.33 1.36.53 1.82.67.76.24 1.46.21 2.01.13.61-.09 1.89-.77 2.15-1.52.27-.75.27-1.38.19-1.52-.08-.13-.29-.21-.61-.37z" />
  </svg>
);

/* ============================================================================
 * 2. AUTHENTIC SAUDI PAYMENT & SHIPPING CARRIER BRAND BADGES (CRISP SVGs)
 * ========================================================================== */
export const PaymentAndCarrierBadges: React.FC<{ locale: Locale; compact?: boolean }> = memo(
  function PaymentAndCarrierBadges({ locale, compact = false }) {
    const pad = compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2';
    return (
      <div className="flex flex-wrap items-center gap-2">
        {/* Mada */}
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-white dark:bg-[#1A1719] ${pad} shadow-2xs`}
          title="Mada Saudi Payment Network"
        >
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-sm bg-[#0070BA] text-[9px] font-black text-white">
            m
          </span>
          <span className="text-[11px] font-extrabold tracking-tight text-[#004B87] dark:text-sky-300">
            mada مدى
          </span>
        </span>

        {/* Apple Pay */}
        <span
          className={`inline-flex items-center gap-1 rounded-xl border border-[var(--theme-border)] bg-black text-white ${pad} shadow-2xs`}
          title="Apple Pay"
        >
          <svg viewBox="0 0 16 18" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
            <path d="M12.9 9.5c0-2 1.6-3 1.7-3.1-.9-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.3 0-2.6.8-3.2 2-1.4 2.4-.4 5.9 1 7.8.7.9 1.4 2 2.5 1.9 1 0 1.4-.6 2.6-.6 1.2 0 1.5.6 2.6.6 1.1 0 1.7-.9 2.4-1.9.8-1.1 1.1-2.2 1.1-2.2-.1 0-2.2-.8-2.2-2.9zM10.7 3.4c.6-.7 1-1.7.9-2.7-.8 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6.9.1 1.9-.5 2.5-1.2z" />
          </svg>
          <span className="text-[11px] font-semibold tracking-tight">Pay</span>
        </span>

        {/* Visa */}
        <span
          className={`inline-flex items-center rounded-xl border border-[var(--theme-border)] bg-white dark:bg-[#1A1719] ${pad} shadow-2xs`}
          title="Visa"
        >
          <span className="text-[12px] font-black italic tracking-tighter text-[#1A1F71] dark:text-indigo-300">
            VISA
          </span>
        </span>

        {/* Mastercard */}
        <span
          className={`inline-flex items-center gap-1 rounded-xl border border-[var(--theme-border)] bg-white dark:bg-[#1A1719] ${pad} shadow-2xs`}
          title="Mastercard"
        >
          <span className="inline-flex items-center -space-x-1.5" aria-hidden="true">
            <span className="h-3.5 w-3.5 rounded-full bg-[#EB001B]" />
            <span className="h-3.5 w-3.5 rounded-full bg-[#F79E1B]/90" />
          </span>
          <span className="text-[10.5px] font-bold text-[var(--theme-text)]">Mastercard</span>
        </span>

        {/* Tabby */}
        <span
          className={`inline-flex items-center rounded-xl bg-[#3BFFC0] text-[#111827] ${pad} shadow-2xs`}
          title="Tabby 4x"
        >
          <span className="text-[11px] font-black tracking-tight">tabby</span>
        </span>

        {/* Tamara */}
        <span
          className={`inline-flex items-center rounded-xl bg-gradient-to-r from-[#FF9F7A] to-[#D977C4] text-white ${pad} shadow-2xs`}
          title="Tamara 4x"
        >
          <span className="text-[11px] font-extrabold tracking-tight">tamara</span>
        </span>

        {/* SMSA Express */}
        <span
          className={`inline-flex items-center gap-1 rounded-xl border border-[#FF6B00]/30 bg-[#FFF7F0] dark:bg-[#2B1A0D] ${pad} shadow-2xs`}
          title={locale === 'ar' ? 'سمسا إكسبرس' : 'SMSA Express'}
        >
          <span className="text-[11px] font-black tracking-wide text-[#E65100] dark:text-orange-300">
            SMSA
          </span>
          <span className="text-[9.5px] font-semibold text-[#6D28D9] dark:text-purple-300">
            EXPRESS
          </span>
        </span>

        {/* Aramex */}
        <span
          className={`inline-flex items-center rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2B1012] ${pad} shadow-2xs`}
          title="Aramex"
        >
          <span className="text-[11px] font-black tracking-tight text-[#DC2626] dark:text-rose-400">
            aramex
          </span>
        </span>
      </div>
    );
  }
);

/* ============================================================================
 * 3. LUXURY BRAND LOGO CAROUSEL + VERIFIED SAUDI PARTNERS & OUR CLIENTS
 * ========================================================================== */
const BRAND_LOGOS = [
  {
    id: 'diriyah',
    monogram: 'DA',
    name: 'DIRIYAH ATELIER',
    sub: { en: 'Heritage Silk House', ar: 'دار حرير الدرعية' },
  },
  {
    id: 'alula',
    monogram: 'AU',
    name: 'AL-ULA SILK GUILD',
    sub: { en: 'Grade-6A Mulberry', ar: 'حرير طبيعي معتمد' },
  },
  {
    id: 'riyadh',
    monogram: 'RC',
    name: 'RIYADH COUTURE',
    sub: { en: 'Official Runway', ar: 'أسبوع أزياء الرياض' },
  },
  {
    id: 'redsea',
    monogram: 'RS',
    name: 'RED SEA MAISON',
    sub: { en: 'Jeddah Flagship', ar: 'بوتيك جدة الفاخر' },
  },
  {
    id: 'kafd',
    monogram: 'KH',
    name: 'KAFD HOROLOGY',
    sub: { en: 'Swiss Movements', ar: 'ساعات سويسرية' },
  },
  {
    id: 'arabia',
    monogram: 'AP',
    name: 'ARABIA PRIVE',
    sub: { en: 'GCC VIP Lounge', ar: 'نادي النخبة الخليجي' },
  },
  {
    id: 'najd',
    monogram: 'NO',
    name: 'NAJD OUD LAB',
    sub: { en: 'Royal Cambodian Oud', ar: 'عود كمبودي ملكي' },
  },
];

export const LuxuryBrandsAndClientsSection: React.FC<{
  config: ThemeConfig;
  locale: Locale;
  isMobilePreview: boolean;
}> = memo(function LuxuryBrandsAndClientsSection({ config, locale, isMobilePreview }) {
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;
  const [carouselStyle, setCarouselStyle] = useState<'marquee' | 'spotlight'>('marquee');
  const [spotIdx, setSpotIdx] = useState(0);
  const isRtl = locale === 'ar';

  const verifiedClients = [
    {
      name: { en: 'Al-Anoud Al-Saud', ar: 'العنود آل سعود' },
      city: { en: 'Riyadh · Al Olaya', ar: 'الرياض · حي العليا' },
      piece: { en: 'Al-Ula Gold-Embroidered Silk Abaya', ar: 'عباية العلا حرير مطرز بالذهب' },
      quote: {
        en: 'The silk drape and antique gold embroidery arrived in Riyadh within 18 hours inside a scented couture box. Truly unmatched quality.',
        ar: 'انسيابية الحرير والتطريز الذهبي المعتق وصلت للرياض خلال 18 ساعة في صندوق فاخر ومعطر. جودة استثنائية بالفعل.',
      },
      image: CATEGORY_IMAGES.abayas,
    },
    {
      name: { en: 'Lama Al-Ghamdi', ar: 'لمى الغامدي' },
      city: { en: 'Jeddah · Al Shati', ar: 'جدة · حي الشاطئ' },
      piece: { en: 'Diriyah Plum Pleated Silk Dress', ar: 'فستان الدرعية حرير مطوي برقوقي' },
      quote: {
        en: 'Tailoring fits like bespoke couture. Redeeming my loyalty points and checking out with verified tracking gave total peace of mind.',
        ar: 'التفصيل متقن كأنه خياطة خاصة. استبدال نقاط الولاء وتتبع الشحنة الموثق منحني راحة وثقة تامة.',
      },
      image: CATEGORY_IMAGES.dresses,
    },
    {
      name: { en: 'Reem Al-Dosari', ar: 'ريم الدوسري' },
      city: { en: 'Khobar · Corniche', ar: 'الخبر · الكورنيش' },
      piece: { en: 'Maison Structured Calfskin Top-Handle', ar: 'حقيبة دار سيليا جلد عجل طبيعي' },
      quote: {
        en: 'Sent a Selia digital gift card for my sister’s wedding and ordered this calfskin handbag for myself — effortless Arabic & English concierge.',
        ar: 'أرسلت بطاقة إهداء إلكترونية لأختي وطلبت هذه الحقيبة الجلدية لنفسي — خدمة عملاء راقية بالعربية والإنجليزية.',
      },
      image: CATEGORY_IMAGES.bags,
    },
  ];

  const doubledLogos = [...BRAND_LOGOS, ...BRAND_LOGOS];

  return (
    <section
      id="clients-brands"
      aria-labelledby="clients-brands-heading"
      className="perf-section w-full bg-[var(--theme-bg)] py-14 sm:py-18 border-b border-[var(--theme-border)] overflow-x-clip"
    >
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Part A: Luxury Brand Logo Infinite Carousel + Verified Gateways */}
        <div className="rounded-[20px] sm:rounded-[26px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-4 sm:p-8 shadow-[0_18px_46px_-28px_rgba(36,22,26,0.2)]">
          {/* Mobile: always stack full-width — never squeeze heading beside toggle */}
          <div className="flex flex-col gap-3 sm:gap-5 pb-5 sm:pb-6 border-b border-[var(--theme-border)] lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 w-full flex-1">
              <div className="flex items-center gap-2 text-[10px] sm:text-xs font-semibold tracking-[0.12em] uppercase text-[var(--theme-primary)] mb-1">
                <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 leading-snug">
                  {locale === 'ar'
                    ? 'شركاؤنا المعتمدون وبيوت الأزياء'
                    : 'Authenticated Houses, Payment & Shipping'}
                </span>
              </div>
              <h2
                id="clients-brands-heading"
                className="font-theme-display w-full text-[20px] sm:text-2xl lg:text-3xl font-semibold leading-snug tracking-tight text-[var(--theme-text)]"
              >
                {locale === 'ar'
                  ? 'بيوت الأزياء وشركاء الثقة في المملكة'
                  : 'Maison Partners & Verified Saudi Gateways'}
              </h2>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:shrink-0">
              <div className="inline-flex max-w-full items-center rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] p-1">
                <button
                  type="button"
                  onClick={() => setCarouselStyle('marquee')}
                  className={`rounded-full px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    carouselStyle === 'marquee'
                      ? 'bg-[var(--theme-primary)] text-white'
                      : 'text-[var(--theme-text-muted)]'
                  }`}
                >
                  {locale === 'ar' ? 'شريط متحرك' : 'Infinite Glide'}
                </button>
                <button
                  type="button"
                  onClick={() => setCarouselStyle('spotlight')}
                  className={`rounded-full px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    carouselStyle === 'spotlight'
                      ? 'bg-[var(--theme-primary)] text-white'
                      : 'text-[var(--theme-text-muted)]'
                  }`}
                >
                  {locale === 'ar' ? 'بطاقات تفاعلية' : 'Crest Carousel'}
                </button>
              </div>
            </div>
          </div>

          {/* Brand Logo Carousel Track */}
          {carouselStyle === 'marquee' ? (
            <div className="relative mt-6 overflow-hidden pause-on-hover">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 start-0 z-10 w-10 bg-gradient-to-r rtl:bg-gradient-to-l from-[var(--theme-header-bg)] to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 end-0 z-10 w-10 bg-gradient-to-l rtl:bg-gradient-to-r from-[var(--theme-header-bg)] to-transparent"
              />
              <div
                className={`flex w-max gap-4 ${
                  motionEnabled ? (isRtl ? 'animate-marquee-rtl' : 'animate-marquee-ltr') : ''
                }`}
                style={{ ['--marquee-duration' as string]: '28s' }}
              >
                {doubledLogos.map((house, i) => (
                  <div
                    key={`${house.id}_${i}`}
                    className="group flex min-w-[205px] items-center gap-3.5 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/55 px-4 py-3.5 transition-all hover:border-[var(--theme-primary)]/45 hover:bg-[var(--theme-header-bg)]"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--theme-primary)]/30 bg-[var(--theme-primary)]/10 font-theme-display text-base font-bold tracking-wider text-[var(--theme-primary)] transition-colors group-hover:bg-[var(--theme-primary)] group-hover:text-white">
                      {house.monogram}
                    </span>
                    <div className="min-w-0 text-start">
                      <p className="font-theme-display text-sm font-bold tracking-[0.11em] text-[var(--theme-text)] whitespace-nowrap">
                        {house.name}
                      </p>
                      <p className="text-[10px] text-[var(--theme-text-muted)] whitespace-nowrap">
                        {house.sub[locale]}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="text-xs text-[var(--theme-text-muted)]">
                  {locale === 'ar' ? 'تصفّحي شركاء الدار المعتمدين' : 'Browse verified luxury partners'}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSpotIdx((p) => (p - 1 + BRAND_LOGOS.length) % BRAND_LOGOS.length)}
                    aria-label="Previous brand"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--theme-border)] hover:border-[var(--theme-primary)] cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpotIdx((p) => (p + 1) % BRAND_LOGOS.length)}
                    aria-label="Next brand"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--theme-primary)] text-white cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div
                className={`grid ${
                  isMobilePreview ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
                } gap-3`}
              >
                {[0, 1, 2, 3].map((offset) => {
                  const house = BRAND_LOGOS[(spotIdx + offset) % BRAND_LOGOS.length];
                  return (
                    <div
                      key={house.id}
                      className="flex flex-col items-center justify-center rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-secondary)]/55 px-3 py-5 text-center transition-all hover:border-[var(--theme-primary)]/45 hover:-translate-y-0.5"
                    >
                      <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--theme-primary)] text-white font-theme-display text-sm font-bold tracking-wider">
                        {house.monogram}
                      </span>
                      <span className="font-theme-display text-sm font-bold tracking-[0.12em] text-[var(--theme-text)]">
                        {house.name}
                      </span>
                      <span className="mt-1 text-[10px] font-medium text-[var(--theme-text-muted)]">
                        {house.sub[locale]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-text-muted)]">
              {locale === 'ar' ? 'بوابات الدفع والشحن المعتمدة' : 'Verified Payment & Carrier Partners'}
            </span>
            <PaymentAndCarrierBadges locale={locale} />
          </div>
        </div>

        {/* Part B: Our Clients — Real Saudi Couture Photography & Verified Reviews */}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-semibold tracking-[0.14em] uppercase text-[var(--theme-primary)]">
                {locale === 'ar' ? 'عميلات دار سيليا' : 'Our Clients Across KSA'}
              </span>
              <h3 className="font-theme-display text-[20px] sm:text-3xl lg:text-4xl font-semibold leading-snug text-[var(--theme-text)] mt-1">
                {locale === 'ar' ? 'آراء موثّقة من عميلاتنا' : 'Worn & Loved in Riyadh, Jeddah & Khobar'}
              </h3>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <BadgeCheck className="h-4 w-4" aria-hidden="true" />
              <span>{locale === 'ar' ? 'تقييمات مشتريات حقيقية موثقة' : '100% Verified Client Reviews'}</span>
            </div>
          </div>

          <div
            className={`grid grid-cols-1 ${
              isMobilePreview ? 'gap-4' : 'md:grid-cols-3 gap-6'
            }`}
          >
            {verifiedClients.map((client, idx) => (
              <motion.article
                key={client.name.en}
                initial={motionEnabled ? { opacity: 0, y: 16 } : false}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className="flex flex-col justify-between overflow-hidden rounded-[22px] border border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-5 shadow-[0_14px_34px_-24px_rgba(36,22,26,0.25)]"
              >
                <div>
                  <div className="flex items-center gap-3.5 mb-4">
                    <img
                      src={client.image}
                      alt={client.piece[locale]}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="h-14 w-14 rounded-2xl object-cover object-top border border-[var(--theme-border)] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                          {client.name[locale]}
                        </p>
                        <BadgeCheck className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
                      </div>
                      <p className="text-[11px] text-[var(--theme-text-muted)]">{client.city[locale]}</p>
                      <div className="mt-1 flex items-center gap-0.5 text-amber-400" aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((s) => (
                          <Star key={s} className="h-3 w-3 fill-current" />
                        ))}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--theme-text-muted)]">
                    “{client.quote[locale]}”
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--theme-primary)] truncate">
                    {client.piece[locale]}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold shrink-0 ms-2">
                    {locale === 'ar' ? 'مشتري موثق' : 'Verified'}
                  </span>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
