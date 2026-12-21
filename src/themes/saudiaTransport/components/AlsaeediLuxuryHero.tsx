import React, { useState, useRef, useEffect } from 'react';
import {
  Car,
  Layers,
  Calendar,
  Palette,
  Search,
  Award,
  ShieldCheck,
  Sparkles,
  MapPin,
  CheckCircle2,
  RotateCcw,
  Flame,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Truck,
  CreditCard,
  ArrowRight,
  ArrowLeft,
  Check,
} from 'lucide-react';
import {
  CAR_BRANDS,
  SEAT_COLORS,
  BLECO_STORE_INFO,
} from '../../../data/blecoStoreData';

export interface AlsaeediLuxuryHeroProps {
  isAr?: boolean;
  formMake: string;
  setFormMake: (val: string) => void;
  formModel: string;
  setFormModel: (val: string) => void;
  formYear: string;
  setFormYear: (val: string) => void;
  formColor: string;
  setFormColor: (val: string) => void;
  availableModels: { modelAr: string; modelEn: string }[];
  availableYears: string[];
  onSubmit: (e?: React.FormEvent) => void;
  onReset: () => void;
  onQuickVehicleSelect?: (make: string, model: string) => void;
  onOpenWhatsApp?: (customMessage?: string) => void;
  onSelectCategory?: (catId: string) => void;
  onOpenFloorMatModal?: () => void;
  onPillClick?: (pillKey: string) => void;
  onToggleLang?: () => void;
  heroImageUrl?: string;
  headlineAr?: string;
  headlineEn?: string;
  subheadAr?: string;
  subheadEn?: string;
}

const HERO_BG_DESKTOP = '/images/bleco_hero_car_luxury_desktop.jpg';
const HERO_BG_MOBILE = '/images/bleco_hero_car_luxury_mobile.jpg';

const POPULAR_SAUDI_CARS = [
  { makeEn: 'toyota', modelEn: 'Land Cruiser', nameAr: 'لاند كروزر', nameEn: 'Land Cruiser' },
  { makeEn: 'toyota', modelEn: 'Camry', nameAr: 'كامري', nameEn: 'Camry' },
  { makeEn: 'lexus', modelEn: 'ES 350', nameAr: 'لكزس إي إس', nameEn: 'Lexus ES' },
  { makeEn: 'nissan', modelEn: 'Patrol', nameAr: 'باترول', nameEn: 'Patrol' },
  { makeEn: 'chevrolet', modelEn: 'Tahoe', nameAr: 'تاهو', nameEn: 'Tahoe' },
  { makeEn: 'gmc', modelEn: 'Yukon', nameAr: 'يوكن', nameEn: 'Yukon' },
];

type FieldKey = 'make' | 'model' | 'year' | 'color';

function FieldShell({
  label,
  icon,
  open,
  onToggle,
  display,
  disabled,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  display: React.ReactNode;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="relative text-start">
      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[var(--alsaeedi-muted)]">
        <span className="text-[var(--alsaeedi-accent)]">{icon}</span>
        <span className="truncate">{label}</span>
      </label>
      <button
        type="button"
        disabled={disabled}
        onClick={onToggle}
        className={`w-full h-11 sm:h-12 rounded-xl px-3 text-xs font-bold flex items-center justify-between gap-1.5 border transition-colors cursor-pointer ${
          disabled
            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
            : open
              ? 'bg-[var(--alsaeedi-accent-soft)] border-[var(--alsaeedi-accent)] text-[var(--alsaeedi-accent)]'
              : 'bg-white border-[var(--alsaeedi-border)] text-[var(--alsaeedi-text)] hover:border-[var(--alsaeedi-accent-border)]'
        }`}
      >
        <span className="truncate text-start flex-1">{display}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[var(--alsaeedi-accent)]' : 'text-slate-400'
          }`}
        />
      </button>
      {open && !disabled && (
        <div className="alsaeedi-overlay-panel absolute top-full start-0 min-w-full sm:w-full mt-1.5 z-50 bg-white rounded-xl border border-[var(--alsaeedi-border)] py-1.5 max-h-60 overflow-y-auto animate-fadeIn">
          {children}
        </div>
      )}
    </div>
  );
}

function OptionRow({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full px-3 py-2 text-start flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer transition-colors ${
        active
          ? 'bg-[var(--alsaeedi-accent-soft)] text-[var(--alsaeedi-accent)] font-bold'
          : 'text-slate-700 hover:bg-[var(--alsaeedi-surface)]'
      }`}
    >
      <span className="truncate flex items-center gap-2">{children}</span>
      {active && <Check className="w-3.5 h-3.5 text-[var(--alsaeedi-accent)] shrink-0" />}
    </button>
  );
}

const AlsaeediLuxuryHeroComponent: React.FC<AlsaeediLuxuryHeroProps> = ({
  isAr = true,
  formMake,
  setFormMake,
  formModel,
  setFormModel,
  formYear,
  setFormYear,
  formColor,
  setFormColor,
  availableModels,
  availableYears,
  onSubmit,
  onReset,
  onQuickVehicleSelect,
  onOpenWhatsApp,
  onSelectCategory,
  onPillClick,
  heroImageUrl = '',
  headlineAr = '',
  headlineEn = '',
  subheadAr = '',
  subheadEn = '',
}) => {
  const rawHero = String(heroImageUrl || '').trim();
  const customHero = /unsplash\.com|souq-placeholder/i.test(rawHero) ? '' : rawHero;

  const slides = [
    {
      id: 'seats',
      badgeAr: 'متجر السعيدي — مكة المكرمة',
      badgeEn: 'Al-Saeedi Bespoke Studio — Makkah',
      titleAr: headlineAr || 'حوّل مقصورة سيارتك إلى فخامة الدرجة الأولى',
      titleEn: headlineEn || 'Upgrade Your Cabin to First-Class Luxury',
      subAr:
        subheadAr ||
        'تلابيس مقاعد جلد ألماني نابا وقماش ياباني بقص ليزري مطابق لمقاس الوكالة مع ضمان سنتين.',
      subEn:
        subheadEn ||
        'German Nappa leather & cooling Japanese fabric tailored by laser to exact OEM contours with a 2-year warranty.',
      ctaPrimaryAr: 'تصفح تلابيس المقاعد',
      ctaPrimaryEn: 'Shop Seat Covers',
      ctaAction: () => onSelectCategory?.('cat-clothing'),
      desktopImg: customHero || HERO_BG_DESKTOP,
      mobileImg: customHero || HERO_BG_MOBILE,
    },
    {
      id: 'mats',
      badgeAr: 'حماية خماسية الطبقات',
      badgeEn: '5-Layer Interior Protection',
      titleAr: 'أرضيات دايموند وليزر بعزل كامل للماء والحرارة',
      titleEn: 'Diamond & Laser Floor Mats Built for KSA Climate',
      subAr:
        'تفصيل مخصص لكل موديل سيارة مع كلبسات تثبيت آمنة وتطريز فاخر بـ 12 لون وكالة.',
      subEn:
        'Custom-molded waterproof protection with secure anti-slip clips and 12 OEM stitching finishes.',
      ctaPrimaryAr: 'استكشف الأرضيات الفاخرة',
      ctaPrimaryEn: 'Explore Floor Mats',
      ctaAction: () => onSelectCategory?.('cat-floors'),
      desktopImg: '/images/categories/vip-5d-laser-mats.jpg',
      mobileImg: '/images/categories/vip-5d-laser-mats.jpg',
    },
    {
      id: 'workshop',
      badgeAr: 'تركيب مجاني بفرع مكة · شحن للمملكة',
      badgeEn: 'Free Makkah Install · Express KSA Shipping',
      titleAr: 'إتقان حرفي بمكة المكرمة وتوصيل سريع لباب منزلك',
      titleEn: 'Master Craftsmanship in Makkah & Fast Doorstep Delivery',
      subAr:
        'احصل على مطابقة فورية لموديل سيارتك مع خيارات الدفع الميسر عبر مدى وتابي وتمارا.',
      subEn:
        'Instant fitment verification for 400+ vehicle models with flexible installments.',
      ctaPrimaryAr: 'ابحث بموديل سيارتك',
      ctaPrimaryEn: 'Match Your Vehicle',
      ctaAction: () => {
        const el = document.getElementById('vehicle-filter-bar');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
      desktopImg: '/images/categories/vip-luxury-seat-covers.jpg',
      mobileImg: '/images/categories/vip-luxury-seat-covers.jpg',
    },
  ];

  const [slideIdx, setSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (heroPaused) return;
    const t = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(t);
  }, [heroPaused, slides.length]);

  const currentSlide = slides[slideIdx] || slides[0];

  const [openDropdown, setOpenDropdown] = useState<FieldKey | null>(null);
  const dropdownRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedBrand = CAR_BRANDS.find(
    (b) => b.nameEn.toLowerCase() === formMake.toLowerCase() || b.id === formMake,
  );
  const selectedColorObj =
    SEAT_COLORS.find(
      (c) => c.nameAr === formColor || c.nameEn.toLowerCase() === formColor.toLowerCase(),
    ) || SEAT_COLORS[0];
  const hasVehicleSelected = formMake !== 'all';
  const fullSelectedTitle = hasVehicleSelected
    ? `${selectedBrand ? (isAr ? selectedBrand.nameAr : selectedBrand.nameEn) : formMake.toUpperCase()} ${formModel !== 'all' ? formModel : ''} ${formYear !== 'all' ? formYear : ''}`.trim()
    : '';

  const currentMakeLabel =
    formMake === 'all'
      ? isAr
        ? 'اختر الماركة'
        : 'Select make'
      : selectedBrand
        ? isAr
          ? selectedBrand.nameAr
          : selectedBrand.nameEn
        : formMake.toUpperCase();

  const currentModelLabel =
    formModel === 'all'
      ? availableModels.length === 0
        ? isAr
          ? 'اختر الماركة أولاً'
          : 'Select make first'
        : isAr
          ? 'اختر الموديل'
          : 'Select model'
      : isAr
        ? availableModels.find((m) => m.modelEn === formModel)?.modelAr || formModel
        : formModel;

  const currentYearLabel = formYear === 'all' ? (isAr ? 'السنة' : 'Year') : formYear;
  const currentColorLabel =
    formColor === 'all'
      ? isAr
        ? 'اللون'
        : 'Color'
      : selectedColorObj
        ? isAr
          ? selectedColorObj.nameAr
          : selectedColorObj.nameEn
        : formColor;

  const hasFilters =
    formMake !== 'all' || formModel !== 'all' || formYear !== 'all' || formColor !== 'all';

  const handleQuickWhatsAppConsultation = () => {
    let msg = isAr
      ? 'السلام عليكم متجر السعيدي، أرغب باستشارة تفصيل لسيارتي'
      : 'Hello Al-Saeedi, I need a custom fit consultation for my car';
    if (hasVehicleSelected) {
      msg += ` (${fullSelectedTitle})`;
      if (formColor !== 'all') {
        msg += isAr ? ` · اللون ${formColor}` : ` · color ${formColor}`;
      }
    }
    if (onOpenWhatsApp) onOpenWhatsApp(msg);
    else {
      window.open(
        `https://wa.me/${BLECO_STORE_INFO.whatsapp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`,
        '_blank',
      );
    }
  };

  const toggle = (key: FieldKey) => setOpenDropdown((prev) => (prev === key ? null : key));

  return (
    <section className="relative bg-[var(--alsaeedi-surface)] border-b border-[var(--alsaeedi-border)] pb-8 sm:pb-12">
      <div className="w-full space-y-4 sm:space-y-6">
        {/* 1. FULL-WIDTH LUXURY HERO CAROUSEL (edge-to-edge, no boxed card) */}
        <div
          className="alsaeedi-hero-bleed relative overflow-hidden border-b border-[var(--alsaeedi-border)] bg-[#141210] min-h-[340px] sm:min-h-[430px] lg:min-h-[520px] flex items-end sm:items-center"
          onMouseEnter={() => setHeroPaused(true)}
          onMouseLeave={() => setHeroPaused(false)}
          onTouchStart={(e) => {
            setHeroPaused(true);
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const startX = touchStartXRef.current;
            const endX = e.changedTouches[0]?.clientX ?? null;
            if (startX != null && endX != null) {
              const diff = endX - startX;
              if (Math.abs(diff) > 40) {
                const dir = (diff < 0 ? 1 : -1) * (isAr ? -1 : 1);
                setSlideIdx((prev) => (prev + dir + slides.length) % slides.length);
              }
            }
            touchStartXRef.current = null;
            window.setTimeout(() => setHeroPaused(false), 3000);
          }}
        >
          {/* Smooth cross-fading slide backgrounds */}
          {slides.map((sl, idx) => {
            const active = idx === slideIdx;
            return (
              <div
                key={sl.id}
                aria-hidden={!active}
                className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                  active ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none -z-10'
                }`}
              >
                <picture>
                  <source media="(min-width: 1024px)" srcSet={sl.desktopImg} />
                  <img
                    src={sl.mobileImg}
                    alt=""
                    className={`h-full w-full object-cover object-center transition-transform duration-[4500ms] ease-out ${
                      active ? 'scale-[1.03]' : 'scale-100'
                    }`}
                    decoding={idx === 0 ? 'sync' : 'async'}
                    fetchPriority={idx === 0 ? 'high' : 'low'}
                  />
                </picture>
                {/* Refined dark luxury vignette for crystal-clear mobile & desktop readability */}
                <div
                  className={`absolute inset-0 ${
                    isAr
                      ? 'bg-gradient-to-t sm:bg-gradient-to-l from-black/85 via-black/60 to-black/25'
                      : 'bg-gradient-to-t sm:bg-gradient-to-r from-black/85 via-black/60 to-black/25'
                  }`}
                />
              </div>
            );
          })}

          {/* Hero Content Copy + Smooth Responsive Buttons */}
          <div className="relative z-10 w-full alsaeedi-page-shell py-5 sm:py-9 lg:py-12">
            <div className="max-w-3xl space-y-3 sm:space-y-4 text-start">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-3 py-1 text-[11px] font-bold text-[#faede4]">
                <Sparkles className="w-3.5 h-3.5 text-[#f3cfa4] shrink-0" />
                <span>{isAr ? currentSlide.badgeAr : currentSlide.badgeEn}</span>
              </span>

              <h1 className="text-[1.45rem] leading-[1.32] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.2] font-black text-white tracking-tight">
                {isAr ? currentSlide.titleAr : currentSlide.titleEn}
              </h1>

              <p className="text-xs sm:text-sm lg:text-base text-white/85 font-medium leading-relaxed max-w-xl">
                {isAr ? currentSlide.subAr : currentSlide.subEn}
              </p>

              {/* Responsive Hero CTA Row */}
              <div className="pt-1.5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={currentSlide.ctaAction}
                  className="alsaeedi-btn-primary h-11 px-5 sm:px-6 text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{isAr ? currentSlide.ctaPrimaryAr : currentSlide.ctaPrimaryEn}</span>
                  {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleQuickWhatsAppConsultation}
                  className="h-11 px-4 sm:px-5 rounded-[0.875rem] bg-white/14 hover:bg-white/22 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{isAr ? 'استشارة تفصيل فورية' : 'Custom Fit Advice'}</span>
                </button>
              </div>

              {/* Interactive Trust Feature Pills */}
              <div className="hidden sm:flex flex-wrap items-center gap-2 pt-2">
                {[
                  { key: 'oem', icon: <Award className="w-3.5 h-3.5" />, ar: 'مطابقة الوكالة', en: 'OEM Laser Fit' },
                  { key: 'warranty', icon: <ShieldCheck className="w-3.5 h-3.5" />, ar: 'ضمان سنتين', en: '2-Year Warranty' },
                  { key: 'weather', icon: <Sparkles className="w-3.5 h-3.5" />, ar: 'عازل ماء وحرارة', en: 'Heat & Spill Shield' },
                  { key: 'makkah', icon: <MapPin className="w-3.5 h-3.5" />, ar: 'تركيب بمكة', en: 'Makkah Studio' },
                ].map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => onPillClick?.(pill.key)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 text-[11px] font-semibold text-white/90 transition-colors cursor-pointer"
                  >
                    <span className="text-[#f3cfa4]">{pill.icon}</span>
                    <span>{isAr ? pill.ar : pill.en}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Carousel Controls & Smooth Progress Dots */}
            <div className="mt-5 sm:mt-6 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {slides.map((sl, idx) => {
                  const active = idx === slideIdx;
                  return (
                    <button
                      key={sl.id}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        active ? 'w-8 bg-[#f3cfa4]' : 'w-2.5 bg-white/40 hover:bg-white/65'
                      }`}
                      aria-label={isAr ? `عرض الشريحة ${idx + 1}` : `Go to slide ${idx + 1}`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)}
                  className="h-8 w-8 rounded-full bg-black/40 hover:bg-black/65 border border-white/20 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                  aria-label={isAr ? 'الشريحة السابقة' : 'Previous slide'}
                >
                  {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
                  className="h-8 w-8 rounded-full bg-black/40 hover:bg-black/65 border border-white/20 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                  aria-label={isAr ? 'الشريحة التالية' : 'Next slide'}
                >
                  {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 2. SLEEK ZERO-SHADOW VEHICLE FITMENT BAR */}
        <div className="alsaeedi-page-shell space-y-4 sm:space-y-6">
        <div
          id="vehicle-filter-bar"
          className="alsaeedi-finder-card w-full p-4 sm:p-6 text-start"
        >
          <div className="flex items-center justify-between gap-3 mb-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[var(--alsaeedi-accent-soft)] border border-[var(--alsaeedi-accent-border)] text-[var(--alsaeedi-accent)] inline-flex items-center justify-center shrink-0">
                <Car className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-black text-[var(--alsaeedi-text)] tracking-tight">
                  {isAr ? 'ابحث بموديل سيارتك للمطابقة الفورية' : 'Instant Vehicle Fitment Finder'}
                </h2>
                <p className="text-[11px] text-[var(--alsaeedi-muted)] truncate">
                  {isAr ? 'اختر الماركة والموديل والسنة واللون' : 'Select make, model, year & interior color'}
                </p>
              </div>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-xl hover:bg-red-100 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
              </button>
            )}
          </div>

          <form
            ref={dropdownRef}
            onSubmit={onSubmit}
            className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3 items-end"
          >
            <FieldShell
              label={isAr ? 'الماركة' : 'Make'}
              icon={<Car className="w-3.5 h-3.5" />}
              open={openDropdown === 'make'}
              onToggle={() => toggle('make')}
              display={currentMakeLabel}
            >
              <OptionRow
                active={formMake === 'all'}
                onClick={() => {
                  setFormMake('all');
                  setFormModel('all');
                  setOpenDropdown(null);
                }}
              >
                {isAr ? 'جميع الماركات' : 'All makes'}
              </OptionRow>
              {CAR_BRANDS.map((b) => (
                <OptionRow
                  key={b.id}
                  active={formMake.toLowerCase() === b.nameEn.toLowerCase()}
                  onClick={() => {
                    setFormMake(b.nameEn.toLowerCase());
                    setFormModel('all');
                    setOpenDropdown(null);
                  }}
                >
                  {isAr ? b.nameAr : b.nameEn}
                </OptionRow>
              ))}
            </FieldShell>

            <FieldShell
              label={isAr ? 'الموديل' : 'Model'}
              icon={<Layers className="w-3.5 h-3.5" />}
              open={openDropdown === 'model'}
              onToggle={() => toggle('model')}
              display={currentModelLabel}
              disabled={availableModels.length === 0}
            >
              <OptionRow
                active={formModel === 'all'}
                onClick={() => {
                  setFormModel('all');
                  setOpenDropdown(null);
                }}
              >
                {isAr ? 'جميع الموديلات' : 'All models'}
              </OptionRow>
              {availableModels.map((m, idx) => (
                <OptionRow
                  key={idx}
                  active={formModel === m.modelEn}
                  onClick={() => {
                    setFormModel(m.modelEn);
                    setOpenDropdown(null);
                  }}
                >
                  {isAr ? m.modelAr : m.modelEn}
                </OptionRow>
              ))}
            </FieldShell>

            <FieldShell
              label={isAr ? 'السنة' : 'Year'}
              icon={<Calendar className="w-3.5 h-3.5" />}
              open={openDropdown === 'year'}
              onToggle={() => toggle('year')}
              display={currentYearLabel}
            >
              <OptionRow
                active={formYear === 'all'}
                onClick={() => {
                  setFormYear('all');
                  setOpenDropdown(null);
                }}
              >
                {isAr ? 'جميع السنوات' : 'All years'}
              </OptionRow>
              {availableYears.map((yr) => (
                <OptionRow
                  key={yr}
                  active={formYear === yr}
                  onClick={() => {
                    setFormYear(yr);
                    setOpenDropdown(null);
                  }}
                >
                  {yr}
                </OptionRow>
              ))}
            </FieldShell>

            <FieldShell
              label={isAr ? 'اللون' : 'Color'}
              icon={<Palette className="w-3.5 h-3.5" />}
              open={openDropdown === 'color'}
              onToggle={() => toggle('color')}
              display={
                <span className="inline-flex items-center gap-2 truncate">
                  {formColor !== 'all' && (
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: selectedColorObj.hex }}
                    />
                  )}
                  <span className="truncate">{currentColorLabel}</span>
                </span>
              }
            >
              <OptionRow
                active={formColor === 'all'}
                onClick={() => {
                  setFormColor('all');
                  setOpenDropdown(null);
                }}
              >
                {isAr ? 'جميع الألوان' : 'All colors'}
              </OptionRow>
              {SEAT_COLORS.map((c) => (
                <OptionRow
                  key={c.id}
                  active={formColor === c.nameAr}
                  onClick={() => {
                    setFormColor(c.nameAr);
                    setOpenDropdown(null);
                  }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                    style={{ backgroundColor: c.hex }}
                  />
                  {isAr ? c.nameAr : c.nameEn}
                </OptionRow>
              ))}
            </FieldShell>

            <div className="col-span-2 lg:col-span-1 pt-0.5 lg:pt-0">
              <button
                type="submit"
                className="alsaeedi-btn-primary w-full h-11 sm:h-12 text-xs font-black flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
              >
                <Search className="w-4 h-4 text-white" />
                <span>{isAr ? 'عرض المطابقة' : 'Find Fitment'}</span>
              </button>
            </div>
          </form>

          {/* Smooth Quick-Pick Carousel Chips */}
          <div className="mt-3.5 pt-3 border-t border-[var(--alsaeedi-border)] flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--alsaeedi-muted)] shrink-0">
              <Flame className="w-3.5 h-3.5 text-[var(--alsaeedi-accent)]" />
              {isAr ? 'الأكثر طلباً:' : 'Popular:'}
            </span>
            <div className="alsaeedi-chip-scroll flex items-center gap-1.5 overflow-x-auto w-full pb-0.5">
              {POPULAR_SAUDI_CARS.map((car, idx) => {
                const isSelected =
                  formMake.toLowerCase() === car.makeEn.toLowerCase() && formModel === car.modelEn;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (onQuickVehicleSelect) onQuickVehicleSelect(car.makeEn, car.modelEn);
                      else {
                        setFormMake(car.makeEn);
                        setFormModel(car.modelEn);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-[var(--alsaeedi-accent)] border-[var(--alsaeedi-accent)] text-white'
                        : 'bg-[var(--alsaeedi-surface)] border-[var(--alsaeedi-border)] text-slate-700 hover:bg-[var(--alsaeedi-accent-soft)] hover:border-[var(--alsaeedi-accent-border)] hover:text-[var(--alsaeedi-accent)]'
                    }`}
                  >
                    {isAr ? car.nameAr : car.nameEn}
                  </button>
                );
              })}
            </div>
          </div>

          {hasVehicleSelected && (
            <div className="mt-3 p-3 rounded-xl bg-[var(--alsaeedi-accent-soft)] border border-[var(--alsaeedi-accent-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-fadeIn">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[var(--alsaeedi-accent)] text-white inline-flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
                <div className="min-w-0 text-start">
                  <p className="font-black text-[var(--alsaeedi-text)] text-xs truncate">
                    {isAr ? `تمت المطابقة: ${fullSelectedTitle}` : `Matched: ${fullSelectedTitle}`}
                  </p>
                  <p className="text-[11px] text-[var(--alsaeedi-accent)] font-semibold truncate">
                    {isAr ? 'تلابيس وأرضيات ليزر متوفرة لهذا الموديل' : 'Laser-fit seat covers & mats ready for this model'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSubmit()}
                  className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-white border border-[var(--alsaeedi-accent-border)] text-[var(--alsaeedi-accent)] text-xs font-black cursor-pointer inline-flex items-center justify-center gap-1"
                >
                  <span>{isAr ? 'استعراض المنتجات' : 'View Products'}</span>
                  {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 3. CLEAN 4-PILLAR HAIRLINE TRUST BAR */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 text-start">
          {[
            {
              icon: <ShieldCheck className="w-4 h-4" />,
              titleAr: 'ضمان ذهبي سنتين',
              titleEn: '2-Year Warranty',
              subAr: 'ضد التقشر وتغير اللون',
              subEn: 'Peel & fade protection',
            },
            {
              icon: <MapPin className="w-4 h-4" />,
              titleAr: 'تركيب احترافي بمكة',
              titleEn: 'Makkah Installation',
              subAr: 'فرع بطحاء قريش',
              subEn: 'Batha Quraish studio',
            },
            {
              icon: <Truck className="w-4 h-4" />,
              titleAr: 'شحن سريع للمملكة',
              titleEn: 'Kingdom-Wide Delivery',
              subAr: 'خلال 3 إلى 5 أيام',
              subEn: 'Express 3–5 day dispatch',
            },
            {
              icon: <CreditCard className="w-4 h-4" />,
              titleAr: 'تقسيط ميسر بدون فوائد',
              titleEn: 'Flexible Installments',
              subAr: 'مدى · تابي · تمارا',
              subEn: 'Mada · Tabby · Tamara',
            },
          ].map((item, i) => (
            <div
              key={i}
              className="alsaeedi-card-chip flex items-center gap-2.5 p-3 bg-white"
            >
              <div className="w-8 h-8 rounded-lg bg-[var(--alsaeedi-accent-soft)] border border-[var(--alsaeedi-accent-border)] text-[var(--alsaeedi-accent)] inline-flex items-center justify-center shrink-0">
                {item.icon}
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-[var(--alsaeedi-text)] text-[11px] sm:text-xs truncate">
                  {isAr ? item.titleAr : item.titleEn}
                </h3>
                <p className="text-[10px] text-[var(--alsaeedi-muted)] truncate">
                  {isAr ? item.subAr : item.subEn}
                </p>
              </div>
            </div>
          ))}
        </div>
        </div>
      </div>
    </section>
  );
};

export const AlsaeediLuxuryHero = React.memo(AlsaeediLuxuryHeroComponent);
export default AlsaeediLuxuryHero;
