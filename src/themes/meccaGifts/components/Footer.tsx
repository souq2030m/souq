import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useTenant } from '../../../context/TenantContext';
import { isSouqCommonTenant } from '../../souqCommon/isSouqCommonTenant';
import {
  Mail,
  Heart,
  CheckCircle2,
  Phone,
  ShieldCheck,
  Edit3,
} from 'lucide-react';
import { resolveStoreContact } from '../../settings/storeContact';
import {
  InstagramBrandIcon,
  XBrandIcon,
  TikTokIcon,
  WhatsAppBrandIcon,
} from '../../../components/common/BrandIcons';
import {
  MadaIcon,
  ApplePayIcon,
  VisaIcon,
  TabbyIcon,
  TamaraIcon,
} from '../../coffeeRoasters/components/PaymentIcons';

export interface FooterCustomProps {
  isBuilderMode?: boolean;
  selectedSubElement?: string;
  onSelectSubElement?: (subKey: 'brand' | 'contacts' | 'links' | 'social' | 'payments' | 'newsletter') => void;
  settings?: Record<string, any>;
}

export const Footer: React.FC<FooterCustomProps> = ({
  isBuilderMode = false,
  selectedSubElement,
  onSelectSubElement,
  settings = {},
}) => {
  const { language, setCurrentPage, setSelectedCategory, products } = useApp();
  const { activeStore } = useTenant();
  const isAr = language === 'ar';
  const isCoffee = activeStore?.id === 'store-coffee' || (activeStore?.category && activeStore.category.includes('قهوة'));
  const isAuto = activeStore?.id === 'store-transport' || (activeStore?.category && (activeStore.category.includes('سيار') || activeStore.category.includes('نقل')));
  const isSouq = !isCoffee && !isAuto && (isSouqCommonTenant(activeStore) || (activeStore?.id && activeStore.id !== 'store-1'));

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);

  const s = settings || {};

  const storeNameAr = s.storeNameAr || s.brandNameAr || activeStore?.nameAr || activeStore?.name || (isCoffee ? 'محمصة القهوة المختصة' : isAuto ? 'نقليات ومعدات الجزيرة' : isSouq ? 'متجري' : 'هدايا مكة');
  const storeNameEn = s.storeNameEn || s.brandNameEn || activeStore?.nameEn || activeStore?.name || (isCoffee ? 'Specialty Coffee Roasters' : isAuto ? 'Saudia Transport Logistics' : isSouq ? 'My Store' : 'Hadaya Flowers & Gifts');
  
  const defaultDescAr = isCoffee
    ? 'محاصيل بن مختصة طازجة التحميص، أدوات ترشيح V60 ومعدات إسبريسو احترافية لتجربة قهوة لا تُنسى في كل صباح.'
    : isAuto
    ? 'خدمات تأجير ونقل وشحن معتمد بأعلى معايير الأمان والسرعة على مدار الساعة.'
    : isSouq
    ? 'منتجات مختارة وموثوقة بجودة عالية وتوصيل سريع لجميع مدن المملكة العربية السعودية مع وسائل دفع آمنة متعددة.'
    : 'زهور طبيعية وهدايا فاخرة لكل مناسبة، صُممت بعناية وأناقة لتصل إلى أحبابك بأعلى معايير الإتقان والتوصيل السريع.';
  const defaultDescEn = isCoffee
    ? 'Single origin specialty coffee, precision pour-over tools, and pro espresso gear crafted for coffee connoisseurs.'
    : isAuto
    ? 'Certified transport, logistics, and heavy fleet solutions with 24/7 round-the-clock reliability.'
    : isSouq
    ? 'Selected high quality products with fast nationwide shipping across Saudi Arabia and secure multiple payment options.'
    : 'Premium flowers and gifts for every occasion. Fresh, elegant and delivered with love across the Kingdom.';

  const storeDescAr = s.storeDescAr || defaultDescAr;
  const storeDescEn = s.storeDescEn || defaultDescEn;

  const dynamicCategories = React.useMemo(() => {
    if (products && products.length > 0) {
      const unique = Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
      if (unique.length > 0) return unique.slice(0, 5);
    }
    return isCoffee
      ? ['قهوة مختصة', 'أدوات ترشيح', 'محاصيل بن', 'إكسسوارات']
      : isAuto
      ? ['مركبات VIP', 'نقل بضائع', 'معدات ثقيلة', 'تأجير أساطيل']
      : isSouq
      ? ['منتجات مميزة', 'وصل حديثاً', 'عروض خاصة', 'كافة المنتجات']
      : ['زهور طبيعية', 'هدايا وشوكولاتة', 'كيك ومناسبات', 'تشكيلات فاخرة'];
  }, [products, isCoffee, isAuto, isSouq]);

  const contact = activeStore?.id
    ? resolveStoreContact(activeStore.id, activeStore)
    : null;
  const whatsappNumber = contact?.whatsapp || contact?.whatsappDigits || s.whatsappNumber || '';
  const phoneNumber = contact?.phone || s.phoneNumber || '';
  const emailAddress = contact?.email || s.emailAddress || '';
  const vatNumber = s.vatNumber || activeStore?.taxNumber || '';
  const crNumber = s.crNumber || activeStore?.crNumber || '';

  const instagramUrl = s.instagramUrl || 'https://www.instagram.com';
  const twitterUrl = s.twitterUrl || 'https://x.com';
  const tiktokUrl = s.tiktokUrl || 'https://www.tiktok.com';

  const copyrightTextAr = s.copyrightAr || `© ${new Date().getFullYear()} ${storeNameAr}. جميع الحقوق محفوظة.`;
  const copyrightTextEn = s.copyrightEn || `© ${new Date().getFullYear()} ${storeNameEn}. All rights reserved.`;

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail) return;
    setNewsletterSubscribed(true);
    setNewsletterEmail('');
    setTimeout(() => setNewsletterSubscribed(false), 5000);
  };

  const renderEditBadge = (labelAr: string, labelEn: string, subKey: any) => {
    if (!isBuilderMode) return null;
    const isSelected = selectedSubElement === subKey;
    return (
      <div
        className={`absolute top-2 start-2 z-30 px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 shadow-md transition-all ${
          isSelected
            ? 'bg-amber-400 text-slate-950 font-black shadow-lg scale-105'
            : 'bg-slate-900/90 text-white opacity-0 group-hover/elem:opacity-100 backdrop-blur-xs'
        }`}
      >
        <Edit3 className="w-3 h-3 text-amber-500" />
        <span>{isAr ? labelAr : labelEn}</span>
      </div>
    );
  };

  const footerBgClass = isCoffee
    ? 'bg-[#1e1009] text-stone-300 border-[#382114]'
    : isAuto
    ? 'bg-[#090d16] text-slate-300 border-slate-800'
    : isSouq
    ? 'bg-[#0f172a] text-slate-300 border-slate-800'
    : 'bg-[#0b241a] text-[#ded8cb] border-[#183d2c]';

  return (
    <footer
      className={`${footerBgClass} pt-14 pb-20 md:pb-10 border-t relative select-none`}
      style={{
        backgroundColor: s.bgColor || undefined,
        color: s.textColor || undefined,
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Footer Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-12 border-b border-white/10">
          
          {/* Brand Info & Socials (4 Cols) */}
          <div
            onClick={(e) => {
              if (isBuilderMode) {
                e.stopPropagation();
                onSelectSubElement?.('brand');
              }
            }}
            className={`lg:col-span-4 space-y-4 relative group/elem p-2 rounded-2xl transition-all ${
              isBuilderMode ? 'cursor-pointer hover:bg-white/5' : ''
            } ${isBuilderMode && selectedSubElement === 'brand' ? 'ring-2 ring-amber-400 bg-white/5' : ''}`}
          >
            {renderEditBadge('هوية ووصف المتجر (انقر للتعديل)', 'Brand Identity (Click to edit)', 'brand')}

            <div
              onClick={() => {
                if (isBuilderMode) return;
                setCurrentPage('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="cursor-pointer select-none"
            >
              {s.logoUrl ? (
                <img src={s.logoUrl} alt={storeNameEn} className="h-10 object-contain mb-2" />
              ) : (
                <>
                  <h3 className="text-2xl font-bold font-serif text-white tracking-wide">
                    {isAr ? storeNameAr : storeNameEn}
                  </h3>
                  <p className="text-[10px] tracking-[0.2em] uppercase text-[#cca65b] font-medium mt-0.5">
                    {isAr
                      ? (isCoffee ? 'محاصيل بن وأدوات تحضير' : isAuto ? 'خدمات نقل وشحن متكاملة' : isSouq ? (activeStore?.category || 'تجزئة عامة ومنتجات متنوعة') : (activeStore?.category || 'عطور وهدايا فاخرة'))
                      : (isCoffee ? 'SPECIALTY COFFEE & ROASTERS' : isAuto ? 'TRANSPORT & LOGISTICS' : isSouq ? (activeStore?.categoryEn?.toUpperCase() || 'GENERAL RETAIL') : 'FLOWERS & LUXURY GIFTS')}
                  </p>
                </>
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#b8b0a0] leading-relaxed max-w-sm font-light">
              {isAr ? storeDescAr : storeDescEn}
            </p>

            {/* Social Icons */}
            <div
              onClick={(e) => {
                if (isBuilderMode) {
                  e.stopPropagation();
                  onSelectSubElement?.('social');
                }
              }}
              className={`flex items-center gap-3 pt-2 relative group/social ${
                isBuilderMode ? 'p-1 rounded-xl hover:bg-white/10' : ''
              } ${isBuilderMode && selectedSubElement === 'social' ? 'ring-2 ring-amber-400 bg-white/10' : ''}`}
            >
              {isBuilderMode && selectedSubElement === 'social' && (
                <span className="text-[9px] bg-amber-400 text-slate-950 font-bold px-1.5 py-0.5 rounded absolute -top-4 start-0">
                  {isAr ? 'حسابات التواصل' : 'Social Media'}
                </span>
              )}
              <a
                href={instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#d4af37] text-white hover:text-[#0b241a] flex items-center justify-center transition-colors shadow-2xs"
                aria-label="Instagram"
              >
                <InstagramBrandIcon className="w-4 h-4" />
              </a>
              <a
                href={twitterUrl}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#d4af37] text-white hover:text-[#0b241a] flex items-center justify-center transition-colors shadow-2xs"
                aria-label="X Twitter"
              >
                <XBrandIcon className="w-4 h-4" />
              </a>
              <a
                href={tiktokUrl}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#d4af37] text-white hover:text-[#0b241a] flex items-center justify-center transition-colors shadow-2xs"
                aria-label="TikTok"
              >
                <TikTokIcon className="w-4 h-4" />
              </a>
              <a
                href={`https://wa.me/${whatsappNumber.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-[#25D366]/25 hover:bg-[#25D366] text-[#25D366] hover:text-white flex items-center justify-center transition-colors shadow-2xs"
                aria-label="WhatsApp"
              >
                <WhatsAppBrandIcon className="w-4 h-4" />
              </a>
            </div>

            {/* Payment Method Badges — real Saudi / BNPL marks */}
            <div
              onClick={(e) => {
                if (isBuilderMode) {
                  e.stopPropagation();
                  onSelectSubElement?.('payments');
                }
              }}
              className={`pt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold ${
                isBuilderMode ? 'p-1 rounded-xl hover:bg-white/10' : ''
              } ${isBuilderMode && selectedSubElement === 'payments' ? 'ring-2 ring-amber-400 bg-white/10' : ''}`}
            >
              <VisaIcon className="h-6 w-auto" />
              <MadaIcon className="h-6 w-auto" />
              <ApplePayIcon className="h-6 w-auto" />
              <TabbyIcon className="h-6 w-auto" />
              <TamaraIcon className="h-6 w-auto" />
            </div>
          </div>

          {/* Quick Links (2 Cols) */}
          <div
            onClick={(e) => {
              if (isBuilderMode) {
                e.stopPropagation();
                onSelectSubElement?.('links');
              }
            }}
            className={`lg:col-span-2 space-y-3 relative group/elem p-2 rounded-2xl transition-all ${
              isBuilderMode ? 'cursor-pointer hover:bg-white/5' : ''
            } ${isBuilderMode && selectedSubElement === 'links' ? 'ring-2 ring-amber-400 bg-white/5' : ''}`}
          >
            {renderEditBadge('القوائم والروابط', 'Menu Links', 'links')}

            <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
              {isAr ? 'روابط سريعة' : 'Quick Links'}
            </h4>
            <ul className="space-y-2 text-xs text-[#b8b0a0]">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (isBuilderMode) return;
                    setCurrentPage('home');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {isAr ? 'الرئيسية' : 'Home'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (isBuilderMode) return;
                    setCurrentPage('about');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {isAr ? 'من نحن' : 'About Us'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (isBuilderMode) return;
                    setCurrentPage('catalog');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {isAr ? 'كافة المنتجات' : 'All Products'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (isBuilderMode) return;
                    setCurrentPage('track-order');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {isAr ? 'تتبع طلبك' : 'Track Order'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (isBuilderMode) return;
                    setCurrentPage('contact');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {isAr ? 'الشكاوى والاقتراحات' : 'Complaints & Support'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (isBuilderMode) return;
                    setCurrentPage('privacy');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
                </button>
              </li>
            </ul>
          </div>

          {/* Categories Column (2 Cols) */}
          <div
            onClick={(e) => {
              if (isBuilderMode) {
                e.stopPropagation();
                onSelectSubElement?.('links');
              }
            }}
            className="lg:col-span-2 space-y-3 p-2 rounded-2xl"
          >
            <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
              {isAr ? 'التصنيفات' : 'Categories'}
            </h4>
            <ul className="space-y-2 text-xs text-[#b8b0a0]">
              {dynamicCategories.map((cat, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => {
                      if (isBuilderMode) return;
                      setSelectedCategory(cat);
                      setCurrentPage('catalog');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {cat}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Service & ZATCA Tax Compliance (2 Cols) */}
          <div
            onClick={(e) => {
              if (isBuilderMode) {
                e.stopPropagation();
                onSelectSubElement?.('contacts');
              }
            }}
            className={`lg:col-span-2 space-y-3 relative group/elem p-2 rounded-2xl transition-all ${
              isBuilderMode ? 'cursor-pointer hover:bg-white/5' : ''
            } ${isBuilderMode && selectedSubElement === 'contacts' ? 'ring-2 ring-amber-400 bg-white/5' : ''}`}
          >
            {renderEditBadge('بيانات الاتصال والضريبة', 'Contacts & Legal', 'contacts')}

            <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>{isAr ? 'بيانات التوثيق والضريبة' : 'Tax & Support'}</span>
            </h4>
            <div className="space-y-2 text-xs text-[#b8b0a0]">
              {phoneNumber ? (
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="font-mono text-[11px]" dir="ltr">{phoneNumber}</span>
                </div>
              ) : null}
              {emailAddress ? (
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="text-[11px] break-all">{emailAddress}</span>
                </div>
              ) : null}
              {!phoneNumber && !emailAddress ? (
                <button
                  type="button"
                  onClick={() => {
                    if (isBuilderMode) return;
                    setCurrentPage('contact');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-[11px] text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  {isAr ? 'تواصل معنا عبر صفحة الدعم' : 'Contact us via Support'}
                </button>
              ) : null}
              {(vatNumber || crNumber) ? (
                <div className="pt-2 text-[10px] space-y-1 text-slate-300 border-t border-white/10 font-mono">
                  {vatNumber ? <div>{isAr ? `الرقم الضريبي: ${vatNumber}` : `VAT: ${vatNumber}`}</div> : null}
                  {crNumber ? <div>{isAr ? `السجل التجاري: ${crNumber}` : `CR: ${crNumber}`}</div> : null}
                </div>
              ) : null}
            </div>
          </div>

          {/* Newsletter in footer — Souq uses dedicated `newsletter` home block (PDF: single CTA) */}
          {!isSouq && (
          <div
            onClick={(e) => {
              if (isBuilderMode) {
                e.stopPropagation();
                onSelectSubElement?.('newsletter');
              }
            }}
            className="lg:col-span-2 space-y-3 p-2 rounded-2xl"
          >
            <h4 className="text-xs sm:text-sm font-bold text-white">
              {isAr ? 'النشرة البريدية' : 'Newsletter'}
            </h4>
            
            <form onSubmit={handleSubscribe} className="space-y-2">
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={isAr ? 'بريدك الإلكتروني' : 'Your email'}
                className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/40 text-xs focus:outline-none focus:border-[#d4af37]"
              />
              <button
                type="submit"
                className="w-full py-2 px-3 rounded-lg bg-[#d4af37] hover:bg-[#bfa054] text-[#0b241a] font-bold text-xs transition-colors cursor-pointer"
              >
                {isAr ? 'اشتراك' : 'Subscribe'}
              </button>
            </form>

            {newsletterSubscribed && (
              <p className="text-[11px] text-[#2ecc71] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'تم الاشتراك بنجاح!' : 'Subscribed successfully!'}</span>
              </p>
            )}
          </div>
          )}

        </div>

        {/* Bottom Bar: Copyright & Made with Love in Saudi Arabia */}
        <div
          onClick={(e) => {
            if (isBuilderMode) {
              e.stopPropagation();
              onSelectSubElement?.('brand');
            }
          }}
          className={`pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9a9182] ${
            isBuilderMode ? 'cursor-pointer hover:text-white' : ''
          }`}
        >
          <p>{isAr ? copyrightTextAr : copyrightTextEn}</p>

          <p className="flex items-center gap-1.5 font-medium">
            <span>{isAr ? 'صُنع بـ' : 'Made with'}</span>
            <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500 inline" />
            <span>{isAr ? 'في المملكة العربية السعودية' : 'in Saudi Arabia'}</span>
          </p>
        </div>

      </div>
    </footer>
  );
};
