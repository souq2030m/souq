import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Car, 
  ShieldCheck, 
  Sparkles, 
  MapPin, 
  Search, 
  ShoppingCart, 
  X, 
  Star, 
  ChevronRight, 
  ChevronLeft, 
  ChevronDown,
  ChevronUp,
  CheckCircle2, 
  CheckCircle,
  Check,
  Award, 
  Truck, 
  Plus, 
  Minus, 
  ShoppingBag, 
  Globe, 
  Palette, 
  SlidersHorizontal,
  RefreshCw,
  Phone,
  Calendar,
  FileText,
  Lock,
  Eye,
  ExternalLink,
  ArrowRight,
  Menu,
  Layers,
  CreditCard,
  User
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { submitPublicStorefrontOrder } from '../../utils/submitStorefrontOrder';
import { readTrafficSource } from '../../utils/trafficSource';
import { trackStorefrontEvent } from '../../utils/storefrontAnalytics';
import { readSfCustomer } from '../flowersPremium/sfCustomerSession';
import {
  blecoPageFromLocation,
  blecoProductIdFromLocation,
  pushBlecoHomeUrl,
  pushBlecoPageUrl,
  pushBlecoProductUrl,
  type BlecoProductRouteMode,
} from './blecoStorefrontNav';
import {
  validateStorefrontCoupon,
  fetchStoreReviewsApi,
  fetchWidgetCategories,
  calculateShippingRates,
  uploadStorefrontBankTransferProof,
  type StoreReviewRecord,
} from '../../api/tenantApi';
import { usePrefs } from '../../i18n/PrefsContext';
import { Product, CategoryItem } from '../../types';
import { 
  CAR_BRANDS, 
  CAR_MODELS_MAP, 
  CarModelDef,
  SEAT_COLORS, 
  FLOOR_MAT_COLORS,
  FloorMatColorOption,
  BLECO_CATEGORIES,
  BLECO_STORE_INFO, 
  CarBrandItem, 
  SeatColorOption,
  BlecoBlogPost,
  getProductColors
} from '../../data/blecoStoreData';
import { readAllThemeSettings } from '../settings/themeSettingsStore';
import { AlsaeediLuxuryFooter } from './components/AlsaeediLuxuryFooter';
import { AlsaeediServicesBooking } from './components/AlsaeediServicesBooking';
import { FloorMatLuxuryModal, FloorMatCustomSpecs } from './components/FloorMatLuxuryModal';
import { SeatCoverLuxuryModal, SeatCoverCustomSpecs } from './components/SeatCoverLuxuryModal';
import { VehicleMatchAlertModal } from './components/VehicleMatchAlertModal';
import { CoreTwoCategoriesSection } from './components/CoreTwoCategoriesSection';
import { AutomotiveBlogModal } from './components/AutomotiveBlogModal';
import { LuxuryVehicleCockpit } from './components/LuxuryVehicleCockpit';
import { AlsaeediLuxuryHero } from './components/AlsaeediLuxuryHero';
import { LuxuryToastSystem, ToastItem } from './components/LuxuryToastSystem';
import { ModernLuxuryFloorMatsSection } from './components/ModernLuxuryFloorMatsSection';
import { ModernLuxurySeatCoversSection } from './components/ModernLuxurySeatCoversSection';
import { CustomerAccountModal } from './components/CustomerAccountModal';
import {
  AlsaeediBrandsSkeleton,
  AlsaeediCatalogSkeleton,
  AlsaeediReviewsSkeleton,
} from './components/AlsaeediSkeletons';
import { BlecoCartPage } from './pages/BlecoCartPage';
import { BlecoCheckoutPage } from './pages/BlecoCheckoutPage';
import { BlecoThankYouPage } from './pages/BlecoThankYouPage';
import { BlecoTrackOrderPage } from './pages/BlecoTrackOrderPage';
import {
  writeBlecoLastOrder,
  type BlecoCartItem,
  type BlecoLastOrder,
  type BlecoStorefrontPage,
} from './pages/types';
import type { PaymentMethodId } from '../../components/storefront/checkout/PaymentGatewaySelector';
import { isValidSaudiMobile } from '../../utils/phone';
import './saudiaTransport.css';

interface SaudiaTransportThemeViewProps {
  initialPage?: string;
  isAdmin?: boolean;
}

type CartItem = BlecoCartItem;

// WhatsApp icon SVG glyph
function WhatsAppGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.458 5.704 1.459h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

export const SaudiaTransportThemeView: React.FC<SaudiaTransportThemeViewProps> = ({
  initialPage = 'home',
  isAdmin = false
}) => {
  const { activeStore, addOrder, syncOrderFromApi, recordStoreVisit, currentProducts, addToCart: tenantAddToCart, apiReady } = useTenant();
  const productsLoading = !apiReady;
  const prefs = usePrefs();
  const locale = prefs?.locale;

  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    const handleSync = () => {
      setSyncTick((t) => t + 1);
    };
    window.addEventListener('unityteck-product-updated', handleSync);
    window.addEventListener('unityteck-data', handleSync);
    window.addEventListener('unityteck-categories-updated', handleSync);
    window.addEventListener('unityteck-brands-updated', handleSync);
    window.addEventListener('unityteck-theme-settings', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('unityteck-product-updated', handleSync);
      window.removeEventListener('unityteck-data', handleSync);
      window.removeEventListener('unityteck-categories-updated', handleSync);
      window.removeEventListener('unityteck-brands-updated', handleSync);
      window.removeEventListener('unityteck-theme-settings', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  // Read admin theme settings
  const storeId = activeStore?.id || 'store-bleco';
  const themeSettings = useMemo(() => {
    try {
      return readAllThemeSettings(storeId, activeStore || { name: BLECO_STORE_INFO.nameAr });
    } catch {
      return null;
    }
  }, [storeId, activeStore, syncTick]);

  // Live categories from API (dashboard Categories) — store_id isolated
  const [liveCategories, setLiveCategories] = useState<CategoryItem[]>([]);
  useEffect(() => {
    let cancelled = false;
    if (!storeId) return;
    fetchWidgetCategories(storeId)
      .then((rows) => {
        if (cancelled) return;
        const mapped: CategoryItem[] = (rows || [])
          .filter((r) => r?.id && !String(r.id).startsWith('cat-group-'))
          .map((r) => ({
            id: String(r.id),
            name: r.name_ar || r.name || '',
            nameAr: r.name_ar || r.name || '',
            nameEn: r.name || r.name_ar || '',
            image: r.image_url || undefined,
            productCount: 0,
          }));
        setLiveCategories(mapped);
      })
      .catch(() => {
        if (!cancelled) setLiveCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId, syncTick]);

  const heroFromSettings = useMemo(() => {
    const slide = themeSettings?.slider?.slides?.find((s: { image?: string; enabled?: boolean }) => s?.image) ||
      themeSettings?.slider?.slides?.[0];
    const banner = themeSettings?.banners?.banners?.find((b: { image?: string }) => b?.image) ||
      themeSettings?.banners?.banners?.[0];
    const image =
      (slide as { image?: string } | undefined)?.image ||
      (banner as { image?: string } | undefined)?.image ||
      '';
    return {
      image: String(image || '').trim(),
      headlineAr: String(
        (slide as { titleAr?: string; title?: string } | undefined)?.titleAr ||
          (slide as { titleAr?: string; title?: string } | undefined)?.title ||
          '',
      ).trim(),
      headlineEn: String(
        (slide as { titleEn?: string; title?: string } | undefined)?.titleEn ||
          (slide as { titleEn?: string; title?: string } | undefined)?.title ||
          '',
      ).trim(),
      subheadAr: String(
        (slide as { subtitleAr?: string; subtitle?: string } | undefined)?.subtitleAr ||
          (slide as { subtitleAr?: string; subtitle?: string } | undefined)?.subtitle ||
          '',
      ).trim(),
      subheadEn: String(
        (slide as { subtitleEn?: string; subtitle?: string } | undefined)?.subtitleEn ||
          (slide as { subtitleEn?: string; subtitle?: string } | undefined)?.subtitle ||
          '',
      ).trim(),
    };
  }, [themeSettings]);

  // Bilingual State (AR / EN) — local storefront only; do not write admin prefs (avoids chrome flip).
  const [currentLang, setCurrentLang] = useState<'ar' | 'en'>(locale === 'en' ? 'en' : 'ar');
  const isAr = currentLang === 'ar';

  useEffect(() => {
    const next = locale === 'en' ? 'en' : 'ar';
    setCurrentLang((prev) => (prev === next ? prev : next));
  }, [locale]);

  const toggleLanguage = () => {
    const nextLang = currentLang === 'ar' ? 'en' : 'ar';
    setCurrentLang(nextLang);
  };

  const recordedVisitRef = useRef(false);
  useEffect(() => {
    if (!recordedVisitRef.current) {
      recordedVisitRef.current = true;
      recordStoreVisit?.(storeId);
    }
  }, [storeId, recordStoreVisit]);

  // View Mode: home / catalog / booking / product + full pages (cart, checkout, thankyou, track, profile)
  const [viewMode, setViewMode] = useState<BlecoStorefrontPage>(() => {
    if (typeof window !== 'undefined') {
      const route = blecoProductIdFromLocation();
      if (route.id) return 'product';
      const fromPath = blecoPageFromLocation();
      if (fromPath) return fromPath;
      const hash = window.location.hash.toLowerCase();
      const p = window.location.pathname.toLowerCase();
      if (hash.includes('booking') || hash.includes('services') || p.endsWith('/booking')) {
        return 'booking';
      }
      if (hash.includes('catalog') || p.endsWith('/products') || p.endsWith('/catalog')) {
        return 'catalog';
      }
    }
    return 'home';
  });
  const [productPageId, setProductPageId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return blecoProductIdFromLocation().id;
  });
  const [productPageMode, setProductPageMode] = useState<BlecoProductRouteMode>(() => {
    if (typeof window === 'undefined') return 'product-buy';
    return blecoProductIdFromLocation().mode;
  });

  useEffect(() => {
    const handleHash = () => {
      const h = window.location.hash.toLowerCase();
      if (h.includes('booking') || h.includes('services')) {
        setViewMode('booking');
      } else if (h.includes('catalog')) {
        setViewMode('catalog');
      }
    };
    const handlePop = () => {
      const route = blecoProductIdFromLocation();
      if (route.id) {
        setProductPageId(route.id);
        setProductPageMode(route.mode);
        setViewMode('product');
        return;
      }
      const page = blecoPageFromLocation();
      if (page) {
        setViewMode(page);
        setIsAccountModalOpen(page === 'profile');
        return;
      }
      setViewMode('home');
      setIsAccountModalOpen(false);
    };
    window.addEventListener('hashchange', handleHash);
    window.addEventListener('popstate', handlePop);
    return () => {
      window.removeEventListener('hashchange', handleHash);
      window.removeEventListener('popstate', handlePop);
    };
  }, []);

  useEffect(() => {
    try {
      const storeName = isAr
        ? (activeStore?.nameAr || activeStore?.name || 'متجر السيارات')
        : (activeStore?.nameEn || activeStore?.name || 'Car Store');
      const title = viewMode === 'booking'
        ? (isAr ? `حجز موعد واستفسار | ${storeName}` : `Book Appointment & Inquiries | ${storeName}`)
        : viewMode === 'catalog'
        ? (isAr ? `المنتجات | ${storeName}` : `Products | ${storeName}`)
        : (isAr
          ? `${storeName} | تنجيد وتلابيس مقاعد وأرضيات 5D`
          : `${storeName} | Luxury Seat Covers & 5D Mats`);
      const desc = viewMode === 'booking'
        ? (isAr
          ? `احجز موعد خدمة تنجيد أو استفسر عن تفصيل سيارتك لدى ${storeName} بمكة المكرمة.`
          : `Book automotive upholstery appointment or request custom fitment at ${storeName}.`)
        : viewMode === 'catalog'
        ? (isAr
          ? `تصفح منتجات ${storeName} — تلابيس مقاعد وأرضيات ليزر 5D. الأسعار بالريال والتوصيل داخل المملكة.`
          : `Browse ${storeName} — seat covers and 5D laser mats. Prices in SAR with delivery across Saudi Arabia.`)
        : (isAr
          ? `${storeName} — تنجيد فاخر وتلابيس مقاعد وأرضيات 5D مع ضمان سنتين والتوصيل لجميع مدن المملكة.`
          : `${storeName} — luxury upholstery, seat covers and 5D mats with 2-year warranty and KSA-wide delivery.`);
      document.title = title;

      const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
        let el = document.querySelector(`meta[${attr}="${key}"]`);
        if (!el) {
          el = document.createElement('meta');
          el.setAttribute(attr, key);
          document.head.appendChild(el);
        }
        el.setAttribute('content', content);
      };

      upsertMeta('name', 'description', desc);
      upsertMeta('name', 'robots', 'index,follow');
      upsertMeta('property', 'og:title', title);
      upsertMeta('property', 'og:description', desc);
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:locale', isAr ? 'ar_SA' : 'en_US');
      upsertMeta('name', 'twitter:card', 'summary_large_image');
      upsertMeta('name', 'twitter:title', title);
      upsertMeta('name', 'twitter:description', desc);

      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const path = typeof window !== 'undefined' ? window.location.pathname : '/';
      const canonicalHref = `${origin}${path}`;
      let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      canonical.setAttribute('href', canonicalHref);

      const logo = activeStore?.logo || BLECO_STORE_INFO.logo || '';
      if (logo) {
        upsertMeta('property', 'og:image', logo.startsWith('http') ? logo : `${origin}${logo}`);
      }

      const jsonLdId = 'alsaeedi-jsonld';
      let script = document.getElementById(jsonLdId) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = jsonLdId;
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'AutoPartsStore',
        name: storeName,
        description: desc,
        url: canonicalHref,
        image: logo || undefined,
        telephone: themeSettings?.identity?.whatsapp || BLECO_STORE_INFO.whatsapp,
        address: {
          '@type': 'PostalAddress',
          addressLocality: isAr ? 'مكة المكرمة' : 'Makkah',
          addressCountry: 'SA',
        },
        priceRange: 'SAR',
        areaServed: 'SA',
      });

      if (!isAdmin) {
        document.documentElement.lang = isAr ? 'ar' : 'en';
        document.documentElement.dir = isAr ? 'rtl' : 'ltr';
      }
    } catch {}
  }, [isAr, viewMode, isAdmin, activeStore?.name, activeStore?.nameAr, activeStore?.nameEn, activeStore?.logo, themeSettings?.identity?.whatsapp]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navDropdownOpen, setNavDropdownOpen] = useState(false);
  const [searchBarOpen, setSearchBarOpen] = useState(false);

  // Filter Form State
  const [formMake, setFormMake] = useState<string>('all');
  const [formModel, setFormModel] = useState<string>('all');
  const [formYear, setFormYear] = useState<string>('all');
  const [formColor, setFormColor] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFeedback, setFilterFeedback] = useState<string | null>(null);
  const [homeSeatDisplayLimit, setHomeSeatDisplayLimit] = useState(24);
  const [selectedProductGalleryImg, setSelectedProductGalleryImg] = useState<string | null>(null);
  const [catalogMaterialFilter, setCatalogMaterialFilter] = useState<'all' | 'leather' | 'fabric'>('all');

  // Dynamic models for selected make
  const availableModels = useMemo(() => {
    if (formMake !== 'all' && CAR_MODELS_MAP[formMake]) {
      return CAR_MODELS_MAP[formMake];
    }
    // If all makes, gather unique models across all companies
    const allList: CarModelDef[] = [];
    Object.values(CAR_MODELS_MAP).forEach(models => {
      models.forEach(m => {
        if (!allList.some(x => x.modelEn === m.modelEn)) {
          allList.push(m);
        }
      });
    });
    return allList;
  }, [formMake]);

  // Dynamic years for selected model
  const availableYears = useMemo(() => {
    if (!availableModels || availableModels.length === 0 || formModel === 'all') {
      return ['2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2015'];
    }
    const found = availableModels.find(m => m.modelEn.toLowerCase() === formModel.toLowerCase() || m.modelAr === formModel);
    return found ? found.years : ['2025', '2024', '2023', '2022', '2021', '2020'];
  }, [availableModels, formModel]);

  // Active Brand filter
  const [activeBrand, setActiveBrand] = useState<CarBrandItem | null>(null);

  // Active Category filter
  const [activeCategory, setActiveCategory] = useState<CategoryItem | null>(null);

  // Card Color Swatches State (productId -> selectedColorOption)
  const [cardSelectedColors, setCardSelectedColors] = useState<Record<string, SeatColorOption>>({});

  // Single Product Detail Modal & Customizer
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [detailColor, setDetailColor] = useState<SeatColorOption | null>(null);
  const [detailMaterial, setDetailMaterial] = useState<'fabric' | 'leather' | 'diamond'>('leather');
  const [detailCoverage, setDetailCoverage] = useState<'full' | 'front_only'>('full');
  const [detailQuantity, setDetailQuantity] = useState(1);

  // Modern Luxury Floor Mat Customizer & Showcase Modal
  const [selectedFloorMatModal, setSelectedFloorMatModal] = useState<Product | null>(null);

  // Blog Post Reading Modal
  const [selectedBlogPost, setSelectedBlogPost] = useState<BlecoBlogPost | null>(null);

  // Interactive Accordion State for 9 FAQs

  // Dynamic Price for Customizer
  const computedDetailPrice = useMemo(() => {
    if (!selectedProduct) return 0;
    let base = selectedProduct.discountedPrice || selectedProduct.price;
    if (detailMaterial === 'fabric') base = Math.max(390, base - 70);
    else if (detailMaterial === 'diamond') base += 120;
    if (detailCoverage === 'front_only') base -= 110;
    return Math.max(290, base);
  }, [selectedProduct, detailMaterial, detailCoverage]);

  // Cart State — store_id isolated persistence
  const cartStorageKey = `alsaeedi_cart_${storeId}`;
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const scoped = localStorage.getItem(`alsaeedi_cart_${activeStore?.id || 'store-bleco'}`);
      if (scoped) return JSON.parse(scoped);
      const legacy = localStorage.getItem('alsaeedi_cart');
      return legacy ? JSON.parse(legacy) : [];
    } catch {
      return [];
    }
  });
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

  const navigateBleco = (page: BlecoStorefrontPage) => {
    const slug = (activeStore as { slug?: string } | null)?.slug || null;
    if (page === 'home') {
      pushBlecoHomeUrl(activeStore?.id || storeId, slug);
    } else if (page !== 'product') {
      pushBlecoPageUrl(page, activeStore?.id || storeId, slug);
    }
    setViewMode(page);
    if (page !== 'profile') setIsAccountModalOpen(false);
    if (page === 'profile') setIsAccountModalOpen(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify(cart));
      localStorage.removeItem('alsaeedi_cart');
    } catch {}
  }, [cart, cartStorageKey]);

  // Handle route switching from initialPage prop (Home, Catalog, Product, Cart, Checkout, Profile)
  const prevInitialPageRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!initialPage) return;
    if (prevInitialPageRef.current === initialPage) return;
    prevInitialPageRef.current = initialPage;

    const p = initialPage.toLowerCase().trim();
    if (p === 'catalog' || p === 'shop' || p === 'products' || p === 'fleet') {
      setViewMode('catalog');
      setSelectedProduct(null);
      setIsAccountModalOpen(false);
    } else if (p === 'booking' || p === 'services' || p === 'appointments') {
      setViewMode('booking');
      setSelectedProduct(null);
      setIsAccountModalOpen(false);
    } else if (p === 'cart') {
      setViewMode('cart');
      setIsAccountModalOpen(false);
    } else if (p === 'checkout') {
      setViewMode('checkout');
      setIsAccountModalOpen(false);
    } else if (p === 'thankyou' || p === 'thank-you') {
      setViewMode('thankyou');
      setIsAccountModalOpen(false);
    } else if (p === 'track-order' || p === 'track') {
      setViewMode('track-order');
      setIsAccountModalOpen(false);
    } else if (p === 'profile' || p === 'crm' || p === 'account' || p === 'login' || p === 'orders') {
      setViewMode('profile');
      setIsAccountModalOpen(true);
    } else if (
      p === 'product' ||
      p === 'product-detail' ||
      p === 'detail' ||
      p === 'product-buy' ||
      p === 'buy'
    ) {
      const route = blecoProductIdFromLocation();
      if (route.id) {
        setProductPageId(route.id);
        setProductPageMode(route.mode);
        setViewMode('product');
      }
    } else if (p === 'home') {
      // Never stomp a real mount path (/bleco/products, /bleco/booking, …) with default home.
      const fromPath = blecoPageFromLocation();
      const route = blecoProductIdFromLocation();
      if (route.id) {
        setProductPageId(route.id);
        setProductPageMode(route.mode);
        setViewMode('product');
        return;
      }
      if (fromPath && fromPath !== 'home') {
        setViewMode(fromPath);
        setIsAccountModalOpen(fromPath === 'profile');
        return;
      }
      setViewMode('home');
      setSelectedProduct(null);
      setIsAccountModalOpen(false);
    }
  }, [initialPage, currentProducts]);
  
  // Luxury Animated Toast Stack (Single active notification strictly controlled to prevent spam)
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const lastToastRef = useRef<{ key: string; time: number } | null>(null);

  const addToast = (toast: Omit<ToastItem, 'id'> & { id?: string }) => {
    const now = Date.now();
    const key = `${toast.title || ''}-${toast.message || ''}`;
    // Deduplicate: If same toast was triggered in the last 3.5 seconds, ignore
    if (lastToastRef.current && lastToastRef.current.key === key && now - lastToastRef.current.time < 3500) {
      return;
    }
    lastToastRef.current = { key, time: now };

    const newId = toast.id || `toast-${now}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast: ToastItem = { ...toast, id: newId, duration: toast.duration || 3200 };
    setToasts([newToast]); // Keep strictly 1 active toast at a time
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const showToast = (msg: string) => {
    addToast({
      type: 'success',
      title: isAr ? 'إشعار تنجيد مكة الفاخر' : 'Al-Saeedi VIP Notice',
      message: msg,
      duration: 3200
    });
  };

  const handleQuickVehicleSelect = (makeEn: string, modelEn: string) => {
    setFormMake(makeEn.toLowerCase());
    setFormModel(modelEn);
    const brand = CAR_BRANDS.find(b => b.nameEn.toLowerCase() === makeEn.toLowerCase() || b.id === makeEn);
    const brandName = brand ? (isAr ? brand.nameAr : brand.nameEn) : makeEn.toUpperCase();
    addToast({
      type: 'vehicle-match',
      title: isAr ? `تم تحديد${brandName}(${modelEn})` : `Selected ${brandName} (${modelEn})`,
      message: isAr 
        ? 'تم تفعيل التوافق الليزري المباشر — المقاسات جاهزة للتفصيل مع ضمان سنتين' 
        : 'Instant laser fitment activated — Ready for bespoke crafting with 2-yr warranty',
      metadata: {
        brandLogo: brand?.logo,
        carName: `${brandName} ${modelEn}`
      },
      actionLabel: isAr ? 'تقرير المطابقة' : 'Fitment Report',
      onAction: () => setVehicleMatchModalOpen(true)
    });
  };

  const handlePillClick = (pillKey: string) => {
    if (pillKey === 'oem') {
      addToast({
        type: 'vehicle-match',
        title: isAr ? 'مطابقة الوكالة 100% ليزرياً' : '100% OEM Laser Fit',
        message: isAr ? 'تفصيل ليزري بالمليمتر لمقاعد وأرضيات كل سيارة بدون أي تعديل أو فراغات' : 'Laser cut to exact factory specifications with zero modifications.',
        actionLabel: isAr ? 'فحص سيارتك' : 'Check Car',
        onAction: () => setVehicleMatchModalOpen(true)
      });
    } else if (pillKey === 'warranty') {
      addToast({
        type: 'warranty',
        title: isAr ? 'ضمان ذهبي سنتين كاملتين' : '2-Year VIP Golden Warranty',
        message: isAr ? 'يشمل الاستبدال الفوري ضد التقشير، التمزق، وتغير اللون تحت درجات حرارة الخليج' : 'Comprehensive replacement warranty against peeling, tearing, or color fading.',
      });
    } else if (pillKey === 'weather') {
      addToast({
        type: 'success',
        title: isAr ? 'عزل حراري ومقاومة للماء 55°C' : 'All-Weather Defense 55°C',
        message: isAr ? 'خامات جلد بيئي وأقمشة ألمانية ويابانية تتحمل صيف مكة والخليج الشديد' : 'Specially formulated materials resisting extreme temperatures up to 55°C.',
      });
    } else if (pillKey === 'makkah') {
      addToast({
        type: 'success',
        title: isAr ? 'تركيب مجاني بمكة المكرمة' : 'Free Installation in Makkah',
        message: isAr ? 'خدمة تركيب احترافية مجانية بفرع بطحاء قريش مكة، مع شحن سريع لجميع مدن المملكة' : 'Free professional installation at Batha Quraish branch, or express home delivery.',
      });
    }
  };

  // Live store reviews (API only — empty when none)
  const [storeReviews, setStoreReviews] = useState<StoreReviewRecord[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setReviewsLoading(true);
    fetchStoreReviewsApi(storeId)
      .then((rows) => {
        if (!alive) return;
        const normalized = (Array.isArray(rows) ? rows : []).map((r: any) => ({
          ...r,
          author: r.author || r.name || r.nameEn || '',
          comment: r.comment || r.commentEn || '',
          commentAr: r.commentAr || r.comment || '',
          active: r.active ?? r.isActive ?? r.is_active ?? true,
        }));
        setStoreReviews(normalized.filter((r) => r.active !== false));
      })
      .catch(() => {
        if (alive) setStoreReviews([]);
      })
      .finally(() => {
        if (alive) setReviewsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [storeId]);

  // Checkout State (full page — not modal)
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [shippingFee, setShippingFee] = useState(0);
  const [shippingBusy, setShippingBusy] = useState(false);
  const [shippingLabel, setShippingLabel] = useState<string | null>(null);
  const [orderCompleteData, setOrderCompleteData] = useState<BlecoLastOrder | null>(null);
  const [orderSuccessPopup, setOrderSuccessPopup] = useState<BlecoLastOrder | null>(null);
  const [checkoutForm, setCheckoutForm] = useState({
    name: '',
    phone: '',
    city: 'مكة المكرمة',
    address: '',
    paymentMethod: 'cod' as PaymentMethodId,
    notes: '',
  });
  const [bankProofFile, setBankProofFile] = useState<File | null>(null);
  const checkoutOpen = viewMode === 'checkout';

  useEffect(() => {
    if (!checkoutOpen || !activeStore?.id) return;
    const cartValue = cart.reduce(
      (sum, it) => sum + (Number(it.unitPrice) || 0) * (it.quantity || 1),
      0,
    );
    trackStorefrontEvent(activeStore.id, 'begin_checkout', {
      path: typeof location !== 'undefined' ? location.pathname : '/checkout',
      meta: {
        cart_items: cart.length,
        items_count: cart.reduce((n, it) => n + (it.quantity || 1), 0),
        cart_value: cartValue,
        cart_total: cartValue,
      },
    });
  }, [checkoutOpen, activeStore?.id, cart.length]);

  useEffect(() => {
    if (!checkoutOpen || !activeStore?.id) return;
    if (!checkoutForm.city.trim() && !checkoutForm.address.trim()) return;
    trackStorefrontEvent(activeStore.id, 'add_shipping_info', {
      path: typeof location !== 'undefined' ? location.pathname : '/checkout',
      meta: {
        city: checkoutForm.city || undefined,
        address_set: Boolean(checkoutForm.address.trim()),
        shipping_fee: shippingFee,
      },
    });
  }, [checkoutOpen, activeStore?.id, checkoutForm.city, checkoutForm.address, shippingFee]);

  useEffect(() => {
    if (!checkoutOpen || !activeStore?.id || !checkoutForm.paymentMethod) return;
    trackStorefrontEvent(activeStore.id, 'add_payment_info', {
      path: typeof location !== 'undefined' ? location.pathname : '/checkout',
      meta: { payment_method: checkoutForm.paymentMethod },
    });
  }, [checkoutOpen, activeStore?.id, checkoutForm.paymentMethod]);

  // Super Advanced Vehicle Match Popup Alert State
  const [vehicleMatchModalOpen, setVehicleMatchModalOpen] = useState(false);

  // Handle Search / Filter Form Submit -> Opens vehicle match modal directly without toast clutter
  const handleApplyFilter = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setVehicleMatchModalOpen(true);
  };

  const handleOpenCatalogFromFilter = () => {
    setViewMode('catalog');

    let feedback = isAr ? 'نتائج مطابقة:' : 'Matching Results: ';
    if (formMake !== 'all') feedback += `${formMake.toUpperCase()} `;
    if (formModel !== 'all') feedback += `(${formModel}) `;
    if (formYear !== 'all') feedback += `[${formYear}] `;
    if (formColor !== 'all') feedback += `· ${formColor}`;
    setFilterFeedback(feedback);

    setTimeout(() => {
      const el = document.getElementById('catalog-view-top');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleResetFilter = () => {
    setFormMake('all');
    setFormModel('all');
    setFormYear('all');
    setFormColor('all');
    setSearchQuery('');
    setActiveBrand(null);
    setActiveCategory(null);
    setFilterFeedback(null);
    setViewMode('home');
  };

  // Full Catalog Filtered (For Advance Search View)
  const [catalogSort, setCatalogSort] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [catalogPageLimit, setCatalogPageLimit] = useState(24);

  const storeCatalog = useMemo<Product[]>(() => {
    // Prefer live API products for this store_id only
    if (currentProducts && currentProducts.length > 0) {
      return currentProducts;
    }
    try {
      if (typeof window !== 'undefined' && activeStore?.id) {
        const rawMap = localStorage.getItem('unityteck_products_map');
        if (rawMap) {
          const map = JSON.parse(rawMap);
          if (Array.isArray(map[activeStore.id]) && map[activeStore.id].length > 0) {
            return map[activeStore.id];
          }
        }
      }
    } catch {}
    // Empty store → empty catalog (never BLECO mock pack on live path)
    return [];
  }, [currentProducts, activeStore, syncTick]);

  useEffect(() => {
    if (selectedProduct) {
      const live = storeCatalog.find((p) => p.id === selectedProduct.id);
      if (live && (live.image !== selectedProduct.image || live.price !== selectedProduct.price || live.name !== selectedProduct.name || live.images !== selectedProduct.images)) {
        setSelectedProduct(live);
      }
    }
  }, [storeCatalog]);

  useEffect(() => {
    if (!activeStore?.id || !selectedProduct?.id) return;
    trackStorefrontEvent(activeStore.id, 'product_view', {
      path: typeof location !== 'undefined' ? location.pathname : '/product',
      meta: {
        product_id: selectedProduct.id,
        product_name: selectedProduct.nameAr || selectedProduct.name || undefined,
      },
    });
  }, [activeStore?.id, selectedProduct?.id]);

  /* Scroll reveal — observe + re-observe after async sections (booking/catalog) mount */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const root = document.querySelector('.alsaeedi-theme-container');
    if (!root) return;
    const selector = '.alsaeedi-reveal, .alsaeedi-reveal-left, .alsaeedi-reveal-scale';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      root.querySelectorAll(selector).forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const observed = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { root: null, rootMargin: '80px 0px 80px 0px', threshold: 0.01 },
    );
    const observeNew = () => {
      root.querySelectorAll(selector).forEach((el) => {
        if (el.classList.contains('is-visible') || observed.has(el)) return;
        observed.add(el);
        io.observe(el);
      });
    };
    observeNew();
    const mo = new MutationObserver(() => observeNew());
    mo.observe(root, { childList: true, subtree: true });
    // Safety: never leave mid-viewport content invisible forever
    const safety = window.setTimeout(() => {
      root.querySelectorAll(selector).forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < window.innerHeight + 120) {
          el.classList.add('is-visible');
        }
      });
    }, 1200);
    return () => {
      mo.disconnect();
      io.disconnect();
      window.clearTimeout(safety);
    };
  }, [viewMode, productsLoading, syncTick]);

  // Dynamically computed counts from actual store catalog
  const brandProductCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    storeCatalog.forEach(p => {
      if (p.brand) {
        const b = p.brand.toLowerCase();
        counts[b] = (counts[b] || 0) + 1;
      }
    });
    return counts;
  }, [storeCatalog]);

  const isSeatCoverProduct = (p: Product) => {
    const blob = [p.type, p.id, p.category, p.categoryAr, p.categoryEn, p.name, p.nameAr, p.nameEn]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return (
      p.type === 'seat-cover' ||
      blob.includes('seat') ||
      blob.includes('تلابيس') ||
      blob.includes('تلبيس') ||
      blob.includes('مقعد') ||
      String(p.id || '').startsWith('prod-seat')
    );
  };

  const isFloorMatProduct = (p: Product) => {
    const blob = [p.type, p.id, p.category, p.categoryAr, p.categoryEn, p.name, p.nameAr, p.nameEn]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return (
      p.type === 'floor-mat' ||
      blob.includes('floor') ||
      blob.includes('mat') ||
      blob.includes('أرض') ||
      blob.includes('ارض') ||
      blob.includes('دعاس') ||
      String(p.id || '').startsWith('prod-mat')
    );
  };

  const seatCoversCount = useMemo(() => storeCatalog.filter(isSeatCoverProduct).length, [storeCatalog]);
  const floorMatsCount = useMemo(() => storeCatalog.filter(isFloorMatProduct).length, [storeCatalog]);

  const openBlecoProductPage = (
    product: Product,
    mode: BlecoProductRouteMode = 'product-buy',
    color?: SeatColorOption | null,
    cardImg?: string | null,
  ) => {
    if (color) setDetailColor(color);
    if (cardImg) setSelectedProductGalleryImg(cardImg);
    setProductPageId(product.id);
    setProductPageMode(mode);
    setViewMode('product');
    if (isFloorMatProduct(product)) {
      setSelectedFloorMatModal(product);
      setSelectedProduct(null);
    } else {
      setSelectedProduct(product);
      setSelectedFloorMatModal(null);
    }
    pushBlecoProductUrl(product.id, mode, storeId, activeStore?.slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeBlecoProductPage = () => {
    setProductPageId(null);
    setSelectedProduct(null);
    setSelectedFloorMatModal(null);
    setViewMode('home');
    pushBlecoHomeUrl(storeId, activeStore?.slug);
  };

  const syncBlecoProductFromUrl = () => {
    const route = blecoProductIdFromLocation();
    if (!route.id) {
      setViewMode((prev) => (prev === 'product' ? 'home' : prev));
      setProductPageId(null);
      setSelectedProduct(null);
      setSelectedFloorMatModal(null);
      return;
    }
    const live = storeCatalog.find((p) => String(p.id) === String(route.id));
    if (!live) return;
    setProductPageId(route.id);
    setProductPageMode(route.mode);
    setViewMode('product');
    if (isFloorMatProduct(live)) {
      setSelectedFloorMatModal(live);
      setSelectedProduct(null);
    } else {
      setSelectedProduct(live);
      setSelectedFloorMatModal(null);
    }
  };

  useEffect(() => {
    syncBlecoProductFromUrl();
    const onPop = () => syncBlecoProductFromUrl();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeCatalog, syncTick]);

  const fullFilteredProducts = useMemo(() => {
    return storeCatalog.filter(product => {
      // 1. Category Tab Filter
      if (activeCategory) {
        const id = activeCategory.id;
        const en = (activeCategory.nameEn || '').toLowerCase();
        const ar = activeCategory.nameAr || '';
        const blob = `${product.type || ''} ${product.category || ''} ${product.categoryAr || ''} ${product.name || ''} ${product.nameAr || ''}`.toLowerCase();
        const builtIn =
          (id === 'cat-floors' && (product.type === 'floor-mat' || blob.includes('floor') || blob.includes('ارض') || blob.includes('أرض'))) ||
          (id === 'cat-clothing' && (product.type === 'seat-cover' || blob.includes('seat') || blob.includes('تلبيس') || blob.includes('مقعد')));
        const named = (en && blob.includes(en)) || (ar && blob.includes(ar.toLowerCase()));
        if (!builtIn && !named) return false;
      }

      // 2. Car Brand Filter (Strict: When a brand is selected, ONLY show matching products, do NOT pollute with floor mats)
      if (formMake !== 'all') {
        const bLower = formMake.toLowerCase();
        const matchesMake = (product.brand && product.brand.toLowerCase() === bLower) ||
                            product.tags?.some(t => t.toLowerCase() === bLower) ||
                            (product.name && product.name.toLowerCase().includes(bLower)) ||
                            (product.nameAr && product.nameAr.toLowerCase().includes(bLower));
        if (!matchesMake) return false;
      } else if (activeBrand) {
        const matchesBrand = product.brand?.toLowerCase() === activeBrand.nameEn.toLowerCase() ||
                             product.brand === activeBrand.nameAr ||
                             product.tags?.some(t => t.toLowerCase() === activeBrand.nameEn.toLowerCase() || t === activeBrand.nameAr);
        if (!matchesBrand && product.brand !== 'جميع الماركات') return false;
      }

      // 3. Vehicle Model Filter
      if (formModel !== 'all') {
        const m = formModel.toLowerCase();
        const matchesModel = product.name.toLowerCase().includes(m) || 
                             (product.nameAr && product.nameAr.toLowerCase().includes(m)) ||
                             (product.nameEn && product.nameEn.toLowerCase().includes(m)) ||
                             product.tags?.some(t => t.toLowerCase().includes(m));
        if (!matchesModel) return false;
      }

      // 4. Year Filter
      if (formYear !== 'all') {
        const yr = formYear.toLowerCase();
        const matchesYear = product.name.includes(yr) || 
                            (product.nameAr && product.nameAr.includes(yr)) ||
                            (product.nameEn && product.nameEn.includes(yr)) ||
                            product.tags?.some(t => t.includes(yr));
        if (!matchesYear) return false;
      }

      // 5. Color Filter
      if (formColor !== 'all') {
        const matchesColor = product.name.includes(formColor) || 
                             (product.nameAr && product.nameAr.includes(formColor)) ||
                             product.tags?.some(t => t.includes(formColor)) ||
                             product.colors?.some(c => c.nameAr === formColor || c.nameEn.toLowerCase() === formColor.toLowerCase());
        if (!matchesColor) return false;
      }

      // 6. Material Filter
      if (catalogMaterialFilter !== 'all') {
        if (catalogMaterialFilter === 'leather' && !product.name.includes('جلد') && !product.tags?.includes('جلد')) return false;
        if (catalogMaterialFilter === 'fabric' && !product.name.includes('قماش') && !product.tags?.includes('قماش')) return false;
      }

      // 7. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesQ = product.name.toLowerCase().includes(q) || 
                         (product.nameAr && product.nameAr.toLowerCase().includes(q)) ||
                         (product.nameEn && product.nameEn.toLowerCase().includes(q)) ||
                         (product.brand && product.brand.toLowerCase().includes(q)) || 
                         product.tags?.some(t => t.toLowerCase().includes(q));
        if (!matchesQ) return false;
      }
      return true;
    }).sort((a, b) => {
      const pA = a.discountedPrice || a.price;
      const pB = b.discountedPrice || b.price;
      if (catalogSort === 'price-asc') return pA - pB;
      if (catalogSort === 'price-desc') return pB - pA;
      return (b.salesCount || 0) - (a.salesCount || 0);
    });
  }, [storeCatalog, activeBrand, activeCategory, formMake, formModel, formYear, formColor, catalogMaterialFilter, searchQuery, catalogSort]);

  // Cart Management
  const addToCart = (
    product: Product, 
    quantity = 1, 
    color?: SeatColorOption | null, 
    material?: string, 
    coverage?: string, 
    customPrice?: number,
    customSpecs?: any
  ) => {
    const unitPrice = customPrice || product.discountedPrice || product.price;
    const prodColors = getProductColors(product);
    const selectedCol = color || cardSelectedColors[product.id] || prodColors[0];

    if (activeStore?.id && product?.id) {
      trackStorefrontEvent(activeStore.id, 'add_to_cart', {
        path: typeof location !== 'undefined' ? location.pathname : '/cart',
        meta: {
          product_id: product.id,
          product_name: product.nameAr || product.name || undefined,
          quantity,
        },
      });
    }

    setCart(prev => {
      const existing = prev.find(item => 
        item.product.id === product.id && 
        item.selectedColor?.id === selectedCol?.id &&
        item.selectedMaterial === (material || (isAr ? 'جلد ألماني فاخر' : 'German Leather')) &&
        item.selectedCoverage === (coverage || (isAr ? 'طقم كامل لجميع المقاعد' : 'Full Set'))
      );
      if (existing) {
        return prev.map(item => 
          item.product.id === product.id && 
          item.selectedColor?.id === selectedCol?.id &&
          item.selectedMaterial === (material || (isAr ? 'جلد ألماني فاخر' : 'German Leather')) &&
          item.selectedCoverage === (coverage || (isAr ? 'طقم كامل لجميع المقاعد' : 'Full Set'))
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, {
        product,
        quantity,
        selectedColor: selectedCol,
        selectedMaterial: material || (isAr ? 'جلد ألماني فاخر' : 'German Leather'),
        selectedCoverage: coverage || (isAr ? 'طقم كامل لجميع المقاعد' : 'Full Set'),
        unitPrice,
        specs: customSpecs
      }];
    });

    // Also sync to global tenant cart if present
    if (tenantAddToCart) {
      try {
        tenantAddToCart({
          ...product,
          id: `${product.id}-${selectedCol?.id || 'def'}-${Date.now()}`,
          name: product.name,
          nameAr: product.nameAr,
          price: unitPrice,
          image: selectedCol?.image || product.image,
        } as any);
      } catch (err) {
        console.error('tenantAddToCart error:', err);
      }
    }

    showToast(isAr ? `تمت إضافة "${product.nameAr || product.name}" للسلة بنجاح` : `Added "${product.nameEn || product.name}" to cart`);
  };

  const addFloorMatToCart = (product: Product, quantity: number, specs: FloorMatCustomSpecs) => {
    setCart(prev => {
      return [...prev, {
        product,
        quantity,
        selectedColor: {
          id: specs.color.id,
          nameAr: specs.color.nameAr,
          nameEn: specs.color.nameEn,
          hex: specs.color.baseHex,
          image: product.image
        },
        selectedMaterial: isAr ? 'جلد صناعي صديق للبيئة (11 مل - 5 طبقات ساسو)' : 'Eco Synthetic Leather (11mm 5D SASO)',
        selectedCoverage: specs.coverageLabelAr || (specs.seats === '2_seats'
          ? (isAr ? 'مقعدين (غمارتين)' : '2 Seats (Pickup)')
          : specs.seats === '7_seats' 
            ? (isAr ? '٧ مقاعد (3 صفوف)' : '7 Seats (3 Rows)') 
            : (isAr ? '٥ مقاعد (صفين)' : '5 Seats (2 Rows)')),
        unitPrice: specs.unitPrice,
        specs
      }];
    });
    showToast(isAr ? `تمت إضافة أرضيات${product.nameAr}لسلتك بنجاح!` : `Floor mats added to cart!`);
  };

  const directBuyFloorMat = (product: Product, quantity: number, specs: FloorMatCustomSpecs) => {
    addFloorMatToCart(product, quantity, specs);
    setSelectedFloorMatModal(null);
    navigateBleco('checkout');
  };

  const updateQuantity = (idx: number, qty: number) => {
    if (qty <= 0) {
      setCart(prev => prev.filter((_, i) => i !== idx));
      return;
    }
    setCart(prev => prev.map((item, i) => i === idx ? { ...item, quantity: qty } : item));
  };

  const cartTotal = useMemo(() => cart.reduce((acc, item) => acc + (item.unitPrice * item.quantity), 0), [cart]);
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const checkoutPayable = Math.max(0, cartTotal - couponDiscount) + Math.max(0, shippingFee);

  useEffect(() => {
    if (!checkoutOpen || !storeId || !checkoutForm.city.trim()) {
      setShippingFee(0);
      setShippingLabel(null);
      return;
    }
    let alive = true;
    setShippingBusy(true);
    const productIds = cart.map((it) => it.product.id).filter(Boolean);
    void calculateShippingRates(storeId, {
      city: checkoutForm.city,
      order_total: Math.max(0, cartTotal - couponDiscount),
      product_ids: productIds,
    })
      .then((res) => {
        if (!alive) return;
        const methods = Array.isArray(res.available_methods) ? res.available_methods : [];
        const zoneRate = Number(res?.matched_zone?.rate);
        const paid = methods.filter((m: any) => String(m?.type || '') !== 'free');
        const pool = paid.length ? paid : methods;
        const cheapest = [...pool].sort(
          (a: any, b: any) => (Number(a?.fee) || 0) - (Number(b?.fee) || 0),
        )[0];
        let fee =
          typeof res.calculated_shipping_fee === 'number'
            ? res.calculated_shipping_fee
            : Number(cheapest?.fee ?? cheapest?.rate ?? 0) || 0;
        if (res?.matched_zone && Number.isFinite(zoneRate)) {
          fee = zoneRate;
        }
        setShippingFee(res.is_free_shipping || fee <= 0 ? 0 : Math.max(0, fee));
        const methodName =
          res?.matched_zone?.name ||
          cheapest?.name_ar ||
          cheapest?.name ||
          methods[0]?.name_ar ||
          methods[0]?.name ||
          null;
        setShippingLabel(
          res.is_free_shipping
            ? (isAr ? 'شحن مجاني' : 'Free shipping')
            : methodName
              ? String(methodName)
              : methods.length === 0
                ? (isAr ? 'لا توجد طريقة شحن لهذه المدينة' : 'No shipping method for this city')
                : null,
        );
      })
      .catch(() => {
        if (!alive) return;
        setShippingFee(0);
        setShippingLabel(isAr ? 'تعذر حساب الشحن' : 'Could not calculate shipping');
      })
      .finally(() => {
        if (alive) setShippingBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [checkoutOpen, storeId, checkoutForm.city, cartTotal, couponDiscount, cart.length, isAr]);

  const storeWhatsApp = String(
    themeSettings?.identity?.whatsapp || BLECO_STORE_INFO.whatsapp || '',
  ).replace(/[^0-9]/g, '');

  const applyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) {
      setCouponDiscount(0);
      setCouponMessage(isAr ? 'أدخل رمز الكوبون' : 'Enter a coupon code');
      return;
    }
    setCouponBusy(true);
    setCouponMessage(null);
    try {
      const res = await validateStorefrontCoupon(storeId, code, cartTotal);
      if (res.valid && res.discount > 0) {
        setCouponDiscount(Number(res.discount) || 0);
        setCouponMessage(isAr ? 'تم تطبيق الكوبون بنجاح' : 'Coupon applied successfully');
      } else {
        setCouponDiscount(0);
        setCouponMessage(res.message || (isAr ? 'رمز الكوبون غير صالح' : 'Invalid coupon code'));
      }
    } catch {
      setCouponDiscount(0);
      setCouponMessage(isAr ? 'تعذر التحقق من الكوبون' : 'Could not validate coupon');
    } finally {
      setCouponBusy(false);
    }
  };

  // WhatsApp Order message
  const openWhatsAppOrder = (product?: Product, color?: SeatColorOption | null, price?: number, customMessage?: string) => {
    const phoneNum = themeSettings?.identity?.whatsapp || BLECO_STORE_INFO.whatsapp;
    if (customMessage) {
      window.open(`https://wa.me/${phoneNum.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(customMessage)}`, '_blank');
      return;
    }

    const p = product || selectedProduct;
    const c = color || detailColor || (p?.colors?.[0] || SEAT_COLORS[0]);
    const finalPrice = price || computedDetailPrice || (p ? (p.discountedPrice || p.price) : 0);

    let text = isAr 
      ? `مرحباً متجر السعيدي لتنجيد السيارات، أرغب بالطلب والاستفسار:%0a`
      : `Hello Al-Saeedi Car Upholstery, I would like to order:%0a`;

    if (p) {
      text += `*المنتج:* ${p.nameAr || p.name}%0a*الكود:* ${p.sku}%0a`;
      if (c && p.type === 'seat-cover') text += `*اللون والتطريز:* ${c.nameAr} (${c.nameEn})%0a`;
      text += `*السعر:* ${finalPrice} ⃁%0a`;
    } else if (cart.length > 0) {
      text += `*سلة المشتريات:*%0a`;
      cart.forEach((it, i) => {
        text += `${i + 1}. ${it.product.nameAr || it.product.name} (${it.selectedColor?.nameAr || 'بيج'} - ${it.selectedCoverage || ''}) x ${it.quantity}%0a`;
      });
      text += `*الإجمالي:* ${cartTotal} ⃁%0a`;
    } else {
      text += isAr ? `أريد تفصيل تلبيسة أو أرضيات لسيارتي` : `I want custom tailored seat covers or floor mats`;
    }

    window.open(`https://wa.me/${phoneNum.replace(/[^0-9]/g, '')}?text=${text}`, '_blank');
  };

  // Checkout Submission — live API order + optional coupon discount
  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    const storeIdResolved = storeId || activeStore?.id || 'store-bleco';
    const sfCustomer = readSfCustomer(storeIdResolved);
    if (!checkoutForm.name || !checkoutForm.phone || !checkoutForm.address || !checkoutForm.city) {
      setCheckoutError(isAr ? 'يرجى تعبئة جميع الحقول المطلوبة' : 'Please fill all required fields');
      return;
    }
    if (!isValidSaudiMobile(checkoutForm.phone)) {
      setCheckoutError(isAr ? 'رقم الجوال غير صحيح' : 'Invalid Saudi mobile number');
      return;
    }
    if (cart.length === 0) {
      setCheckoutError(isAr ? 'السلة فارغة' : 'Cart is empty');
      return;
    }
    if (checkoutForm.paymentMethod === 'bank_transfer' && !bankProofFile) {
      setCheckoutError(
        isAr ? 'ارفع صورة التحويل البنكي قبل تأكيد الطلب' : 'Upload bank transfer proof before confirming',
      );
      return;
    }

    const payable = Math.max(0, cartTotal - couponDiscount) + Math.max(0, shippingFee);
    const payLabel = checkoutForm.paymentMethod === 'cod'
      ? 'Cash on Delivery'
      : checkoutForm.paymentMethod === 'bank_transfer'
        ? 'bank_transfer'
        : checkoutForm.paymentMethod;
    const itemsPayload = cart.map((it) => {
      const sp = it.specs as any;
      const carDetail = sp
        ? `[${sp.brandNameAr || sp.brand || ''} ${sp.model || ''} ${sp.year || ''} - ${sp.seatsLabelAr || it.selectedCoverage || ''} - ${it.selectedColor?.nameAr || ''}${sp.includeBundle ? ' + ملمع' : ''}]`
        : `(${it.selectedColor?.nameAr || 'بيج'} - ${it.selectedCoverage || ''})`;
      return {
        id: it.product.id,
        sku: it.product.sku,
        name: `${it.product.nameAr || it.product.name} ${carDetail}`.trim(),
        price: it.unitPrice,
        quantity: it.quantity,
        total: it.unitPrice * it.quantity,
        image: it.selectedColor?.image || it.product.image,
      };
    });

    void (async () => {
      setCheckoutBusy(true);
      try {
        const persisted = await submitPublicStorefrontOrder(
          storeIdResolved,
          {
            customerName: checkoutForm.name,
            customerPhone: checkoutForm.phone,
            customerEmail: sfCustomer?.email || undefined,
            customerId: sfCustomer?.customerId || undefined,
            deliveryLocation: `${checkoutForm.city} - ${checkoutForm.address}`,
            total: payable,
            status: 'pending',
            paymentMethod: payLabel,
            paymentStatus: 'pending',
            source: readTrafficSource().source,
            medium: readTrafficSource().medium || undefined,
            campaign: readTrafficSource().campaign || undefined,
            utmTerm: readTrafficSource().utmTerm || undefined,
            utmContent: readTrafficSource().utmContent || undefined,
            couponCode: couponCode.trim() || undefined,
            shippingFee: Math.max(0, shippingFee),
            customerNotes: [
              checkoutForm.notes,
              couponCode.trim() ? `Coupon: ${couponCode.trim()} (-${couponDiscount} SAR)` : '',
              shippingLabel ? `Shipping: ${shippingLabel}` : '',
            ].filter(Boolean).join(' | ') || undefined,
            items: cart.map((it) => {
              const sp = it.specs as Record<string, unknown> | undefined;
              const selectedOptions: Record<string, string> = {};
              if (it.selectedColor?.nameEn || it.selectedColor?.nameAr) {
                selectedOptions.color = String(it.selectedColor.nameEn || it.selectedColor.nameAr);
              }
              if (it.selectedMaterial) selectedOptions.material = String(it.selectedMaterial);
              if (it.selectedCoverage) selectedOptions.coverage = String(it.selectedCoverage);
              if (sp?.brand || sp?.brandNameAr) {
                selectedOptions.brand = String(sp.brandNameAr || sp.brand || '');
              }
              if (sp?.model) selectedOptions.model = String(sp.model);
              if (sp?.year) selectedOptions.year = String(sp.year);
              const live = it.product as { variations?: Array<{ id: string; options?: Record<string, string>; isActive?: boolean }> };
              const matched = (live.variations || []).find((v) => {
                if (v.isActive === false) return false;
                const opts = v.options || {};
                return Object.entries(selectedOptions).every(([k, val]) => {
                  if (!val) return true;
                  const have = opts[k];
                  if (have == null || have === '') return true;
                  return String(have).trim().toLowerCase() === String(val).trim().toLowerCase();
                });
              });
              return {
                id: it.product.id,
                name: `${it.product.nameAr || it.product.name}`.trim(),
                quantity: it.quantity,
                price: it.unitPrice,
                variationId: matched?.id || null,
                selectedOptions,
              };
            }),
          },
          {
            syncOrderFromApi,
            addOrder,
            toAddOrderPayload: () => ({
              customerName: checkoutForm.name,
              customerPhone: checkoutForm.phone,
              customerEmail: undefined,
              deliveryLocation: `${checkoutForm.city} - ${checkoutForm.address}`,
              itemsCount: cartCount,
              items: itemsPayload,
              total: payable,
              subtotal: cartTotal,
              discount: couponDiscount,
              shipping: shippingFee,
              status: 'pending',
              paymentMethod: payLabel,
              paymentStatus: 'Pending',
              source: readTrafficSource().source,
              customerNotes: [
                checkoutForm.notes,
                couponCode.trim() ? `Coupon: ${couponCode.trim()} (-${couponDiscount} SAR)` : '',
                shippingLabel ? `Shipping: ${shippingLabel}` : '',
              ].filter(Boolean).join(' | '),
              time: new Date().toLocaleTimeString('ar-SA'),
            }),
          },
        );
        const lastOrder: BlecoLastOrder = {
          orderNumber: persisted.orderNumber,
          total: payable,
          subtotal: cartTotal,
          shippingFee,
          discount: couponDiscount,
          customerName: checkoutForm.name,
          customerPhone: checkoutForm.phone,
          city: checkoutForm.city,
          address: checkoutForm.address,
          paymentMethod: checkoutForm.paymentMethod,
          createdAt: new Date().toISOString(),
          items: cart.map((it) => ({
            id: it.product.id,
            name: `${it.product.nameAr || it.product.name}`.trim(),
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            image: it.selectedColor?.image || it.product.image,
          })),
        };
        if (
          checkoutForm.paymentMethod === 'bank_transfer' &&
          bankProofFile &&
          (persisted as { id?: string }).id
        ) {
          try {
            await uploadStorefrontBankTransferProof({
              store_id: storeIdResolved,
              order_id: String((persisted as { id: string }).id),
              proof: bankProofFile,
            });
          } catch {
            /* order already saved */
          }
        }
        writeBlecoLastOrder(storeIdResolved, lastOrder);
        setOrderCompleteData(lastOrder);
        setOrderSuccessPopup(lastOrder);
        setBankProofFile(null);
        setCart([]);
        setCouponCode('');
        setCouponDiscount(0);
        setCouponMessage(null);
        navigateBleco('thankyou');
      } catch {
        setCheckoutError(isAr ? 'تعذر إتمام الطلب. حاول مرة أخرى.' : 'Could not place order. Please try again.');
      } finally {
        setCheckoutBusy(false);
      }
    })();
  };

  const storeDisplayName = isAr 
    ? (activeStore?.nameAr || BLECO_STORE_INFO.nameAr)
    : (activeStore?.nameEn || BLECO_STORE_INFO.nameEn);

  const isProductPage = viewMode === 'product' && !!productPageId;
  const isAnyModalOpen = !!(
    (selectedProduct && !isProductPage) ||
    (selectedFloorMatModal && !isProductPage) ||
    selectedBlogPost ||
    vehicleMatchModalOpen ||
    orderSuccessPopup
  );

  // Global store color variables (syncs Customize Theme colors when set by merchant)
  const globalColorStyle = useMemo(() => {
    const c = themeSettings?.colors;
    const vars: Record<string, string> = {};
    const isDefaultFloraOrPurple = (hex?: string) => {
      const h = String(hex || '').trim().toLowerCase();
      return !h || h === '#3e0f77' || h === '#059669' || h === '#102a1c' || h === '#0f172a';
    };
    if (c?.promoLabelBgColor && !isDefaultFloraOrPurple(c.promoLabelBgColor)) {
      vars['--alsaeedi-accent'] = c.promoLabelBgColor;
    }
    if (c?.mainTextColor && !isDefaultFloraOrPurple(c.mainTextColor)) {
      vars['--alsaeedi-text'] = c.mainTextColor;
    }
    if (c?.productCardBgColor && /^#[0-9a-f]{3,8}$/i.test(c.productCardBgColor)) {
      vars['--alsaeedi-card-bg'] = c.productCardBgColor;
    }
    return vars as React.CSSProperties;
  }, [themeSettings?.colors]);

  // Universal section navigation — works reliably from Home, Catalog, Checkout, Cart, Booking, or PDP
  const navigateToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    setNavDropdownOpen(false);
    setSearchBarOpen(false);
    setSelectedProduct(null);
    setSelectedFloorMatModal(null);
    setProductPageId(null);
    setIsAccountModalOpen(false);

    if (viewMode !== 'home') {
      pushBlecoHomeUrl(activeStore?.id || storeId, (activeStore as { slug?: string } | null)?.slug || null);
      setViewMode('home');
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } else {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navigateToProductLine = (kind: 'seats' | 'mats') => {
    setMobileMenuOpen(false);
    setNavDropdownOpen(false);
    setSearchBarOpen(false);
    if (viewMode === 'catalog') {
      const targetId = kind === 'seats' ? 'cat-clothing' : 'cat-floors';
      const match =
        liveCategories.find((c) => c.id === targetId) ||
        BLECO_CATEGORIES.find((c) => c.id === targetId) ||
        null;
      setActiveCategory(match);
      const topEl = document.getElementById('catalog-view-top');
      if (topEl) topEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    navigateToSection(kind === 'seats' ? 'featured-seats-section' : 'floor-mats-section');
  };

  return (
    <div
      className="alsaeedi-theme-container pb-20 lg:pb-0"
      dir={isAr ? 'rtl' : 'ltr'}
      style={globalColorStyle}
    >
      {/* Luxury Animated Toast & Alert Notification Center */}
      <LuxuryToastSystem 
        toasts={toasts} 
        onDismiss={dismissToast} 
        isAr={isAr} 
        hasOpenModal={isAnyModalOpen}
      />

      {/* LUXURY ANIMATED ORDER SUCCESS POPUP OVERLAY */}
      {orderSuccessPopup && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn"
          onClick={() => setOrderSuccessPopup(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="alsaeedi-overlay-panel alsaeedi-success-pop relative w-full max-w-md rounded-3xl border border-[var(--alsaeedi-border)] bg-white p-6 sm:p-8 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOrderSuccessPopup(null)}
              className="absolute top-4 end-4 h-8 w-8 rounded-full bg-[var(--alsaeedi-surface)] border border-[var(--alsaeedi-border)] text-slate-500 hover:text-slate-900 inline-flex items-center justify-center cursor-pointer"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
              <span className="alsaeedi-ring-ripple absolute inset-0 rounded-full border-2 border-emerald-500/50" />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 border-2 border-emerald-500 text-emerald-600">
                <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                  <path className="alsaeedi-check-path" d="M20 6L9 17l-5-5" />
                </svg>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-black text-emerald-700">
                <Sparkles className="h-3 w-3" />
                <span>{isAr ? 'تم تأكيد الطلب بنجاح' : 'Order Placed Successfully'}</span>
              </span>
              <h3 className="text-lg sm:text-xl font-black text-[var(--alsaeedi-text)]">
                {isAr ? 'شكراً لطلبك من متجر السعيدي' : 'Thank You for Ordering with Al-Saeedi'}
              </h3>
              <p className="text-xs text-[var(--alsaeedi-muted)]">
                {isAr
                  ? 'تم تسجيل طلبك وسيتواصل معك فريقنا لتأكيد المقاس والشحن.'
                  : 'Your order is registered and our team will confirm fitment & shipping.'}
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--alsaeedi-surface)] border border-[var(--alsaeedi-border)] p-3.5 flex items-center justify-between text-xs">
              <span className="font-bold text-[var(--alsaeedi-muted)]">
                {isAr ? 'رقم الطلب:' : 'Order Ref:'}{' '}
                <strong className="font-mono text-[var(--alsaeedi-text)]">{orderSuccessPopup.orderNumber}</strong>
              </span>
              <span className="font-black text-sm text-[var(--alsaeedi-accent)]">
                {orderSuccessPopup.total} ⃁
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setOrderSuccessPopup(null);
                  navigateBleco('thankyou');
                }}
                className="alsaeedi-btn-primary py-3 text-xs font-black cursor-pointer"
              >
                {isAr ? 'عرض الفاتورة' : 'View Invoice'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrderSuccessPopup(null);
                  navigateBleco('track-order');
                }}
                className="alsaeedi-btn-secondary py-3 text-xs font-black cursor-pointer"
              >
                {isAr ? 'تتبع الطلب' : 'Track Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. SLIM TOP MICRO-BAR (DESKTOP ONLY — MOBILE STAYS SINGLE CLEAN BAR) */}
      <div className="alsaeedi-top-announce hidden lg:block">
        <div className="alsaeedi-page-shell flex w-full items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-5 text-xs">
            <span className="flex min-w-0 items-center gap-1.5 text-[var(--alsaeedi-muted)]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--alsaeedi-accent)]" aria-hidden="true" />
              <span className="truncate">{isAr ? 'مكة المكرمة — بطحاء قريش' : 'Makkah Al-Mukarramah — Batha Quraish'}</span>
            </span>
            <span className="flex items-center gap-1.5 text-[var(--alsaeedi-muted)]">
              <Truck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{isAr ? 'شحن سريع لجميع مناطق المملكة (3-5 أيام)' : 'Express 3–5 Day Delivery Across KSA'}</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {storeWhatsApp ? (
              <a
                href={`https://wa.me/${storeWhatsApp}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 text-xs font-bold text-[var(--alsaeedi-accent)] hover:underline"
              >
                <WhatsAppGlyph className="h-3.5 w-3.5 shrink-0" />
                <span dir="ltr">{storeWhatsApp}</span>
              </a>
            ) : null}
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white border border-[var(--alsaeedi-border)] px-3 py-1 text-[11px] font-bold text-[var(--alsaeedi-accent)] transition-colors hover:bg-[var(--alsaeedi-accent-soft)]"
              aria-label={isAr ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic'}
            >
              <Globe className="h-3.5 w-3.5 text-[var(--alsaeedi-accent)]" aria-hidden="true" />
              <span>{isAr ? 'English' : 'العربية'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. MAIN ULTRA-LUXURY RESPONSIVE NAVBAR */}
      <header className="sticky top-0 z-50 bg-white/95 text-[var(--alsaeedi-text)] border-b border-[var(--alsaeedi-border)] backdrop-blur-xl">
        <div className="alsaeedi-page-shell h-15 sm:h-16 flex items-center justify-between gap-2 lg:gap-4">
          {/* Logo & Store Identity (Clean & Responsive — Never Overflows on Mobile) */}
          <button
            type="button"
            onClick={() => {
              handleResetFilter();
              navigateBleco('home');
            }}
            className="flex items-center gap-2 sm:gap-2.5 cursor-pointer min-w-0 text-start"
          >
            <img 
              src={activeStore?.logo || BLECO_STORE_INFO.logo} 
              alt={storeDisplayName} 
              className="h-8 sm:h-9 w-auto max-w-[44px] sm:max-w-[52px] object-contain shrink-0"
            />
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-black text-[var(--alsaeedi-text)] truncate max-w-[135px] sm:max-w-[210px] xl:max-w-[250px] leading-tight">
                {storeDisplayName}
              </span>
              <span className="hidden sm:block text-[10px] text-[var(--alsaeedi-accent)] font-semibold truncate max-w-[190px] xl:max-w-[240px] leading-tight mt-0.5">
                {isAr ? 'تنجيد مقاعد وأرضيات ليزر فاخرة' : 'Luxury Seat Covers & Laser Mats'}
              </span>
            </div>
          </button>

          {/* Desktop Navigation — Only Working Essential Items, Zero Dead Anchors */}
          <nav className="hidden lg:flex items-center justify-center gap-1.5 xl:gap-2 text-xs font-bold text-[var(--alsaeedi-muted)] whitespace-nowrap">
            <button
              type="button"
              onClick={() => {
                handleResetFilter();
                navigateBleco('home');
              }}
              className={`px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                viewMode === 'home'
                  ? 'bg-[var(--alsaeedi-accent-soft)] text-[var(--alsaeedi-accent)] font-black'
                  : 'hover:text-[var(--alsaeedi-text)] hover:bg-[var(--alsaeedi-surface)]'
              }`}
            >
              {isAr ? 'الرئيسية' : 'Home'}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveCategory(null);
                navigateBleco('catalog');
              }}
              className={`px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                viewMode === 'catalog' && !activeCategory
                  ? 'bg-[var(--alsaeedi-accent-soft)] text-[var(--alsaeedi-accent)] font-black'
                  : 'hover:text-[var(--alsaeedi-text)] hover:bg-[var(--alsaeedi-surface)]'
              }`}
            >
              {isAr ? 'جميع المنتجات' : 'All Products'}
            </button>

            <button
              type="button"
              onClick={() => navigateToProductLine('seats')}
              className={`px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                viewMode === 'catalog' && activeCategory?.id === 'cat-clothing'
                  ? 'bg-[var(--alsaeedi-accent-soft)] text-[var(--alsaeedi-accent)] font-black'
                  : 'hover:text-[var(--alsaeedi-text)] hover:bg-[var(--alsaeedi-surface)]'
              }`}
            >
              {isAr ? 'تلابيس المقاعد' : 'Seat Covers'}
            </button>

            <button
              type="button"
              onClick={() => navigateToProductLine('mats')}
              className={`px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                viewMode === 'catalog' && activeCategory?.id === 'cat-floors'
                  ? 'bg-[var(--alsaeedi-accent-soft)] text-[var(--alsaeedi-accent)] font-black'
                  : 'hover:text-[var(--alsaeedi-text)] hover:bg-[var(--alsaeedi-surface)]'
              }`}
            >
              {isAr ? 'أرضيات السيارة' : 'Floor Mats'}
            </button>

            <button
              type="button"
              onClick={() => navigateBleco('booking')}
              className={`px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
                viewMode === 'booking'
                  ? 'bg-[var(--alsaeedi-accent)] text-white font-black'
                  : 'bg-[var(--alsaeedi-accent-soft)] text-[var(--alsaeedi-accent)] hover:bg-[var(--alsaeedi-accent)] hover:text-white font-extrabold'
              }`}
            >
              {isAr ? 'حجز موعد' : 'Book Service'}
            </button>

            <button
              type="button"
              onClick={() => navigateBleco('track-order')}
              className={`px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                viewMode === 'track-order'
                  ? 'bg-[var(--alsaeedi-accent-soft)] text-[var(--alsaeedi-accent)] font-black'
                  : 'hover:text-[var(--alsaeedi-text)] hover:bg-[var(--alsaeedi-surface)]'
              }`}
            >
              {isAr ? 'تتبع الطلب' : 'Track Order'}
            </button>
          </nav>

          {/* Desktop Action Icons (lg+) */}
          <div className="hidden lg:flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchBarOpen((prev) => !prev)}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors ${
                searchBarOpen
                  ? 'bg-[var(--alsaeedi-accent)] border-[var(--alsaeedi-accent)] text-white'
                  : 'bg-[var(--alsaeedi-surface)] border-[var(--alsaeedi-border)] text-slate-700 hover:border-[var(--alsaeedi-accent-border)] hover:text-[var(--alsaeedi-accent)]'
              }`}
              title={isAr ? 'بحث عن سيارة أو موديل' : 'Search car model'}
              aria-label={isAr ? 'بحث' : 'Search'}
            >
              {searchBarOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => navigateBleco('profile')}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--alsaeedi-border)] bg-[var(--alsaeedi-surface)] text-slate-700 transition-colors hover:border-[var(--alsaeedi-accent-border)] hover:text-[var(--alsaeedi-accent)]"
              title={isAr ? 'حسابي والطلبات' : 'My Account & Orders'}
              aria-label={isAr ? 'حسابي' : 'My Account'}
            >
              <User className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => navigateBleco('cart')}
              className="alsaeedi-btn-primary relative flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 px-3.5 text-xs font-bold"
              title={isAr ? 'سلة المشتريات' : 'Shopping Cart'}
              aria-label={isAr ? 'السلة' : 'Cart'}
            >
              <ShoppingCart className="h-4 w-4 shrink-0 text-white" />
              <span>{isAr ? 'السلة' : 'Cart'}</span>
              {cartCount > 0 && (
                <span className="ms-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-black text-[var(--alsaeedi-accent)]">
                  {cartCount}
                </span>
              )}
            </button>
          </div>

          {/* Mobile Action Bar (< lg): ONLY EN/AR Toggle + Cart Icon + Menu Button Icon */}
          <div className="flex lg:hidden shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--alsaeedi-border)] bg-[var(--alsaeedi-surface)] px-2.5 text-[11px] font-extrabold text-[var(--alsaeedi-accent)] active:scale-95 transition-all"
              aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
            >
              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'EN' : 'عربي'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateBleco('cart')}
              className="alsaeedi-btn-primary relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center !rounded-xl active:scale-95"
              aria-label={isAr ? 'السلة' : 'Cart'}
            >
              <ShoppingCart className="h-4 w-4 text-white" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -end-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 border border-white px-1 text-[9px] font-black text-white">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--alsaeedi-border)] bg-[var(--alsaeedi-surface)] text-[var(--alsaeedi-text)] active:scale-95 transition-all"
              aria-label={isAr ? 'فتح القائمة' : 'Open Menu'}
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Collapsible Desktop Search Dropdown Bar */}
        {searchBarOpen && (
          <div className="bg-white border-t border-[var(--alsaeedi-border)] px-4 sm:px-6 py-3 animate-fadeIn">
            <div className="max-w-2xl mx-auto flex items-center gap-2">
              <div className="relative flex-1">
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => { 
                    if (e.key === 'Enter') {
                      handleOpenCatalogFromFilter();
                      setSearchBarOpen(false);
                    }
                  }}
                  autoFocus
                  placeholder={isAr ? "ابحث باسم السيارة أو الموديل (مثال: كامري، لاندكروزر، إلنترا)..." : "Search car make or model (e.g., Camry, Land Cruiser, Sonata)..."}
                  className="alsaeedi-input !py-2 ps-9 pe-9 !text-xs"
                />
                <Search className={`w-3.5 h-3.5 text-[var(--alsaeedi-accent)] absolute ${isAr ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 pointer-events-none`} />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className={`absolute ${isAr ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 cursor-pointer`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  handleOpenCatalogFromFilter();
                  setSearchBarOpen(false);
                }}
                className="alsaeedi-btn-primary px-4 py-2 text-xs font-black shrink-0 cursor-pointer"
              >
                {isAr ? 'بحث' : 'Search'}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* MOBILE SLIDE-OUT DRAWER (CLEAN WORKING ITEMS ONLY) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[100] flex">
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          <div className={`alsaeedi-overlay-panel relative w-[84%] max-w-xs h-full bg-white text-[var(--alsaeedi-text)] z-10 flex flex-col justify-between border-e border-[var(--alsaeedi-border)] ${
            isAr ? 'mr-auto animate-drawer-rtl' : 'ml-auto animate-drawer-ltr'
          }`}>
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-[var(--alsaeedi-border)] pb-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img src={activeStore?.logo || BLECO_STORE_INFO.logo} alt="" className="h-8 w-auto object-contain shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-xs font-black text-[var(--alsaeedi-text)] truncate">{storeDisplayName}</h3>
                    <span className="text-[10px] text-[var(--alsaeedi-accent)] font-bold block truncate">
                      {isAr ? 'مكة المكرمة — بطحاء قريش' : 'Makkah — Batha Quraish'}
                    </span>
                  </div>
                </div>
                <button 
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="h-8 w-8 rounded-lg border border-[var(--alsaeedi-border)] bg-[var(--alsaeedi-surface)] text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
                  aria-label={isAr ? 'إغلاق القائمة' : 'Close Menu'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search Inside Drawer */}
              <div className="relative">
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => { 
                    if (e.key === 'Enter') { 
                      handleOpenCatalogFromFilter(); 
                      setMobileMenuOpen(false); 
                    } 
                  }}
                  placeholder={isAr ? "ابحث بالماركة أو الموديل..." : "Search car model..."}
                  className="alsaeedi-input !py-2.5 ps-9 !text-xs"
                />
                <Search className={`w-4 h-4 text-[var(--alsaeedi-muted)] absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 pointer-events-none`} />
              </div>

              {/* Clean Working Navigation Links */}
              <nav className="space-y-1 text-xs font-bold text-[var(--alsaeedi-text)]">
                <button
                  type="button"
                  onClick={() => {
                    handleResetFilter();
                    setMobileMenuOpen(false);
                    navigateBleco('home');
                  }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-[var(--alsaeedi-surface)] transition-colors cursor-pointer text-start"
                >
                  <Car className="w-4 h-4 text-[var(--alsaeedi-accent)]" />
                  <span>{isAr ? 'الرئيسية' : 'Home'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory(null);
                    setMobileMenuOpen(false);
                    navigateBleco('catalog');
                  }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-[var(--alsaeedi-surface)] transition-colors cursor-pointer text-start"
                >
                  <ShoppingBag className="w-4 h-4 text-[var(--alsaeedi-accent)]" />
                  <span>{isAr ? 'جميع المنتجات' : 'All Products'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateToProductLine('seats')}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-[var(--alsaeedi-surface)] transition-colors cursor-pointer text-start"
                >
                  <Palette className="w-4 h-4 text-[var(--alsaeedi-accent)]" />
                  <span>{isAr ? 'تلابيس المقاعد' : 'Seat Covers'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateToProductLine('mats')}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-[var(--alsaeedi-surface)] transition-colors cursor-pointer text-start"
                >
                  <Sparkles className="w-4 h-4 text-[var(--alsaeedi-accent)]" />
                  <span>{isAr ? 'أرضيات السيارة' : 'Floor Mats'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateBleco('booking');
                  }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl bg-[var(--alsaeedi-accent-soft)] border border-[var(--alsaeedi-accent-border)] text-[var(--alsaeedi-accent)] font-black transition-colors cursor-pointer text-start"
                >
                  <Calendar className="w-4 h-4 text-[var(--alsaeedi-accent)]" />
                  <span>{isAr ? 'حجز موعد خدمة' : 'Book Workshop Service'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateBleco('track-order');
                  }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-[var(--alsaeedi-surface)] transition-colors cursor-pointer text-start"
                >
                  <Truck className="w-4 h-4 text-[var(--alsaeedi-accent)]" />
                  <span>{isAr ? 'تتبع الطلب' : 'Track Order'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateBleco('profile');
                  }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-[var(--alsaeedi-surface)] transition-colors cursor-pointer text-start"
                >
                  <User className="w-4 h-4 text-[var(--alsaeedi-accent)]" />
                  <span>{isAr ? 'حسابي وطلباتي' : 'My Account & Orders'}</span>
                </button>
              </nav>
            </div>

            <div className="p-4 bg-[var(--alsaeedi-surface)] border-t border-[var(--alsaeedi-border)] space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openWhatsAppOrder();
                }}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <WhatsAppGlyph className="w-4 h-4" />
                <span>{isAr ? 'تواصل عبر واتساب' : 'Direct WhatsApp Chat'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 1: HOME PAGE */}
      {viewMode === 'home' && (
        <>
          {/* 3. ULTRA-LUXURY MODERN RESPONSIVE SAUDI HERO SECTION */}
          <AlsaeediLuxuryHero
            isAr={isAr}
            heroImageUrl={heroFromSettings.image}
            headlineAr={heroFromSettings.headlineAr}
            headlineEn={heroFromSettings.headlineEn}
            subheadAr={heroFromSettings.subheadAr}
            subheadEn={heroFromSettings.subheadEn}
            formMake={formMake}
            setFormMake={setFormMake}
            formModel={formModel}
            setFormModel={setFormModel}
            formYear={formYear}
            setFormYear={setFormYear}
            formColor={formColor}
            setFormColor={setFormColor}
            availableModels={availableModels}
            availableYears={availableYears}
            onSubmit={handleApplyFilter}
            onReset={handleResetFilter}
            onQuickVehicleSelect={handleQuickVehicleSelect}
            onPillClick={handlePillClick}
            onOpenWhatsApp={(msg) => openWhatsAppOrder(undefined, undefined, undefined, msg)}
            onSelectCategory={(catId) => {
              const live = liveCategories.find((c) => c.id === catId);
              if (live) {
                setActiveCategory(live);
                setViewMode('catalog');
                return;
              }
              if (catId === 'cat-clothing') {
                const el = document.getElementById('featured-seats-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              } else if (catId === 'cat-floors') {
                const el = document.getElementById('floor-mats-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            onOpenFloorMatModal={() => {
              const liveMat = (currentProducts || []).find(isFloorMatProduct);
              if (liveMat) setSelectedFloorMatModal(liveMat);
              else {
                const el = document.getElementById('floor-mats-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            onToggleLang={toggleLanguage}
          />

          {/* MAIN PAGE BODY */}
          <main className="alsaeedi-page-shell py-8 sm:py-12 alsaeedi-main-stack flex flex-col">

            {/* ========================================================
                SECTION 1: THE 2 CORE CATEGORIES (أقسامنا الرئيسية: تلابيس المقاعد وأرضيات السيارات)
                ======================================================== */}
            <CoreTwoCategoriesSection 
              isAr={isAr}
              activeCategoryId={activeCategory?.id}
              categories={liveCategories
                .filter((c) => c.id === 'cat-clothing' || c.id === 'cat-floors')
                .map((c) => ({
                  id: c.id,
                  nameAr: c.nameAr || c.name,
                  nameEn: c.nameEn || c.name,
                  image: c.image,
                }))}
              onSelectCategory={(catId) => {
                const live = liveCategories.find((c) => c.id === catId);
                if (live) {
                  setActiveCategory(live);
                  setViewMode('catalog');
                  return;
                }
                if (catId === 'cat-clothing') {
                  const el = document.getElementById('featured-seats-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                } else if (catId === 'cat-floors') {
                  const el = document.getElementById('floor-mats-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }
              }}
            />

            {/* ========================================================
                SECTION 4: CAR SEAT COVERS (تلابيس مقاعد ملكية تفصيل وكالة ليزري)
                ======================================================== */}
            {(() => {
              const seatsFromStore = currentProducts?.filter((p) => {
                const blob = [
                  p.type,
                  p.id,
                  p.category,
                  p.categoryAr,
                  p.categoryEn,
                  p.name,
                  p.nameAr,
                  p.nameEn,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase();
                return (
                  p.type === 'seat-cover' ||
                  blob.includes('seat') ||
                  blob.includes('تلابيس') ||
                  blob.includes('تلبيس') ||
                  blob.includes('مقعد') ||
                  String(p.id || '').startsWith('prod-seat')
                );
              });
              const displaySeats = (seatsFromStore && seatsFromStore.length > 0
                ? seatsFromStore
                : []).slice(0, 300);

              return (
                <ModernLuxurySeatCoversSection
                  isAr={isAr}
                  seats={displaySeats}
                  loading={productsLoading}
                  currentProducts={currentProducts}
                  cardSelectedColors={cardSelectedColors}
                  setCardSelectedColors={setCardSelectedColors}
                  onGoToProductPage={(liveProd, mode, activeCol, cardImg) => {
                    openBlecoProductPage(liveProd, mode, activeCol, cardImg);
                    setDetailQuantity(1);
                  }}
                  onSelectProduct={(liveProd, cardImg, activeCol) => {
                    openBlecoProductPage(liveProd, 'product-buy', activeCol, cardImg);
                    setDetailQuantity(1);
                  }}
                  onOpenWhatsApp={(prod, col, price, customMsg) => {
                    openWhatsAppOrder(prod, col, price, customMsg);
                  }}
                  onAddToCart={(prod, qty, col) => {
                    openBlecoProductPage(prod, 'product-buy', col);
                  }}
                  onViewAll={() => {
                    const el = document.getElementById('catalog-view-top');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                    setViewMode('catalog');
                  }}
                />
              );
            })()}

{/* ========================================================
                SECTION 3: CAR FLOOR MATS (أرضيات 5D ليزر فائقة الدقة والرفاهية)
                ======================================================== */}
            <ModernLuxuryFloorMatsSection
              isAr={isAr}
              loading={productsLoading}
              mats={(currentProducts?.filter((p) => {
                const blob = [
                  p.type,
                  p.id,
                  p.category,
                  p.categoryAr,
                  p.categoryEn,
                  p.name,
                  p.nameAr,
                  p.nameEn,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase();
                return (
                  p.type === 'floor-mat' ||
                  blob.includes('floor') ||
                  blob.includes('mat') ||
                  blob.includes('أرض') ||
                  blob.includes('ارض') ||
                  blob.includes('دعاس') ||
                  String(p.id || '').startsWith('prod-mat')
                );
              }) || []).slice(0, 300)}
              onSelectMat={(mat) => openBlecoProductPage(mat, 'product-buy')}
              onOpenWhatsApp={(mat, selectedColorName) => {
                const customMsg = isAr
                  ? `مرحباً متجر السعيدي، أرغب بالطلب والاستفسار عن أرضيات 5D ليزر:\n*النوع:*${mat.nameAr || mat.name}\n${selectedColorName ?`*اللون المفضل:* ${selectedColorName}\n` : ''}*السعر:* ${mat.price} ⃁\n*المطلوب:* تفصيل ليزري لموديل سيارتي.`
                  : `Hello Al-Saeedi Car Services, I would like to order 5D Laser Floor Mats:\n*Type:* ${mat.nameEn || mat.name}\n${selectedColorName ? `*Preferred Color:* ${selectedColorName}\n` : ''}*Price:* ${mat.price} SAR\n*Request:* Laser tailored for my vehicle model.`;
                openWhatsAppOrder(mat, undefined, undefined, customMsg);
              }}
              onViewAll={() => {
                const el = document.getElementById('catalog-view-top');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
                setViewMode('catalog');
              }}
              onAddToCart={addFloorMatToCart}
            />

            {/* ========================================================
                SECTION: BROWSE BY CAR BRAND (filter helper)
                ======================================================== */}
            <section 
              id="brands-section" 
              className="alsaeedi-section alsaeedi-anim-fadeup relative p-4 sm:p-6 lg:p-7 space-y-5"
            >
              {/* Ambient Glows */}
              <div className="absolute -top-24 -right-24 w-64 h-64 bg-radial from-[#d5a027]/12 to-transparent rounded-full blur-xl pointer-events-none" />
              <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-radial from-slate-300/25 to-transparent rounded-full blur-xl pointer-events-none" />

              {/* Section Header */}
              <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-black bg-[#faede4] text-[#915f3c] shadow-2xs">
                    <Sparkles className="w-3.5 h-3.5 text-[#915f3c] alsaeedi-anim-pulse" />
                    <span>{isAr ? 'اختر ماركة سيارتك' : 'Choose your car brand'}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#915f3c] text-white flex items-center justify-center shadow-md shrink-0">
                      <Car className="w-5 h-5 drop-shadow" />
                    </div>
                    <div>
                      <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                        <span>{isAr ? 'تصفح حسب ماركة سيارتك' : 'Browse by Car Brand'}</span>
                      </h3>
                      <p className="text-xs sm:text-[13px] text-slate-500 font-medium mt-0.5">
                        {isAr ? 'اضغط الماركة ثم الموديل لتصفية المنتجات' : 'Tap a brand, then a model to filter products'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
                  {activeBrand ? (
                    <button 
                      onClick={() => {
                        setActiveBrand(null);
                        setFormMake('all');
                        setFormModel('all');
                      }} 
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/80 transition-all cursor-pointer shadow-xs"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>{isAr ? 'عرض جميع الماركات' : 'Clear Filter'}</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800">
                      <Award className="w-3.5 h-3.5 text-[#d5a027]" />
                      <span>{isAr ? `${CAR_BRANDS.length} ماركة` : `${CAR_BRANDS.length} brands`}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Brands Grid with Luxury Circular Emblem Podium */}
              {productsLoading ? (
                <div className="relative z-10">
                  <AlsaeediBrandsSkeleton />
                </div>
              ) : (
              <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 sm:gap-3.5 pt-1 pb-2 alsaeedi-stagger">
                {CAR_BRANDS.map(brand => {
                  const isSelected = activeBrand?.id === brand.id;
                  const modelsCount = CAR_MODELS_MAP[brand.id]?.length || 0;
                  return (
                    <div 
                      key={brand.id}
                      onClick={() => {
                        setActiveBrand(isSelected ? null : brand);
                        setFormMake(isSelected ? 'all' : brand.nameEn.toLowerCase());
                        if (isSelected) setFormModel('all');
                      }}
                      className={`alsaeedi-brand-card p-3 sm:p-3.5 flex flex-col items-center justify-center text-center cursor-pointer group relative isolate ${
                        isSelected ? 'active' : ''
                      }`}
                    >
                      {/* Active indicator checkmark */}
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-gradient-to-r from-[#d5a027] to-[#f6c344] text-slate-900 flex items-center justify-center shadow-xs z-10 animate-fadeIn">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      )}

                      {/* Circular Emblem Shape */}
                      <div className="alsaeedi-brand-emblem my-1">
                        <img 
                          src={brand.logo} 
                          alt={isAr ? brand.nameAr : brand.nameEn} 
                          className="h-8 max-w-[46px] w-auto object-contain filter group-hover:scale-110 transition-transform duration-300 drop-shadow-xs"
                          loading="lazy"
                          onError={(e) => {
                            const target = e.currentTarget;
                            target.style.display = 'none';
                            const fallback = target.nextElementSibling as HTMLElement;
                            if (fallback) fallback.style.display = 'flex';
                          }}
                        />
                        <div 
                          style={{ display: 'none' }}
                          className="w-9 h-9 rounded-full bg-slate-50 text-slate-800 font-black text-xs items-center justify-center border border-slate-200"
                        >
                          {brand.nameEn.slice(0, 2).toUpperCase()}
                        </div>
                      </div>

                      {/* Brand Title */}
                      <span className="text-xs sm:text-[13px] font-black mt-2 text-slate-800 group-hover:text-slate-800 transition-colors line-clamp-1 tracking-tight">
                        {isAr ? brand.nameAr : brand.nameEn}
                      </span>

                      {/* Models count tag */}
                      <span className="text-[10px] font-bold text-slate-400 group-hover:text-[#d5a027] transition-colors mt-0.5">
                        {modelsCount > 0 ? (isAr ? `${modelsCount}موديل` : `${modelsCount} models`) : (isAr ? 'متعدد' : 'All')}
                      </span>
                    </div>
                  );
                })}
              </div>
              )}

              {/* Models Chips if Brand Selected - Luxury VIP Model Picker */}
              {!productsLoading && activeBrand && (
                <div className="relative z-10 p-4 sm:p-5 alsaeedi-card-gold border border-[#d5a027]/40 rounded-2xl space-y-3 alsaeedi-anim-slide">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100/90 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full alsaeedi-card-chip p-1 flex items-center justify-center">
                        <img 
                          src={activeBrand.logo} 
                          alt={activeBrand.nameEn} 
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div>
                        <span className="text-xs sm:text-sm font-black text-slate-800">
                          {isAr ? `موديلات${activeBrand.nameAr}المتوافقة:` : `${activeBrand.nameEn} Compatible Models:`}
                        </span>
                        <p className="text-[11px] text-slate-500">
                          {isAr ? 'اضغط على الموديل للفلترة السريعة وتفصيل المقاس الدقيق' : 'Click a model for instantaneous custom match'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setFormModel('all');
                        handleApplyFilter();
                      }}
                      className="text-xs font-bold text-slate-800 hover:text-[#d5a027] transition-colors cursor-pointer"
                    >
                      {isAr ? `عرض كل منتجات${activeBrand.nameAr}` : `View all ${activeBrand.nameEn}`}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {(CAR_MODELS_MAP[activeBrand.id] || []).map((m, idx) => {
                      const isModelSel = formModel === m.modelEn;
                      return (
                        <button
                          key={idx}
                          onClick={() => {
                            setFormModel(m.modelEn);
                            handleApplyFilter();
                          }}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shadow-xs flex items-center gap-1.5 border ${
                            isModelSel
                              ? 'bg-gradient-to-r from-slate-800 to-slate-700 text-white border-[#d5a027] ring-2 ring-[#d5a027]/30 shadow-md'
                              : 'alsaeedi-card-chip text-slate-800 hover:border-[#d5a027]/60'
                          }`}
                        >
                          <span>{isAr ? m.modelAr : m.modelEn}</span>
                          {isModelSel && <Check className="w-3 h-3 text-[#f6c344]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            <AlsaeediServicesBooking isAr={isAr} storeId={storeId} />

            {/* Customer comments only — no fake KPI scores */}
            <section id="reviews-section" className="alsaeedi-section-soft alsaeedi-anim-fadeup space-y-5 p-4 sm:p-6">
              <div className="text-center space-y-1">
                <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                  {isAr ? 'آراء العملاء' : 'Customer Reviews'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr ? 'تعليقات مشترين من مدن المملكة' : 'Comments from customers across Saudi Arabia'}
                </p>
              </div>

              {reviewsLoading || productsLoading ? (
                <AlsaeediReviewsSkeleton />
              ) : storeReviews.length === 0 ? (
                <div className="rounded-2xl bg-white shadow-2xs px-4 py-10 text-center">
                  <Star className="mx-auto mb-2 h-8 w-8 text-slate-300" aria-hidden="true" />
                  <p className="text-sm font-bold text-slate-700">
                    {isAr ? 'لا توجد تقييمات بعد' : 'No reviews yet'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {isAr ? 'بانتظار أول تقييمات العملاء الحقيقية لهذا المتجر.' : 'Waiting for real customer reviews for this store.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 alsaeedi-stagger sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                  {storeReviews.slice(0, 6).map((rev) => {
                    const stars = Math.max(1, Math.min(5, Number(rev.rating) || 5));
                    return (
                      <div key={rev.id} className="alsaeedi-card alsaeedi-anim-lift alsaeedi-reveal-scale space-y-3 p-5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <h5 className="truncate text-xs font-bold text-slate-900">{rev.author || (isAr ? 'عميل' : 'Customer')}</h5>
                            {rev.date ? (
                              <span className="text-[10px] text-slate-400">{rev.date}</span>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 text-amber-400" aria-label={`${stars}/5`}>
                            {[...Array(5)].map((_, i) => (
                              <Star key={i} className={`h-3 w-3 ${i < stars ? 'fill-current' : 'text-slate-200'}`} />
                            ))}
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600">
                          {(isAr ? (rev.commentAr || rev.comment) : (rev.comment || rev.commentAr)) ||
                            (isAr ? 'لا يوجد تعليق' : 'No comment')}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </main>
        </>
      )}

      {/* VIEW 2: ADVANCE SEARCH & 400+ CATALOG VIEW */}
      {viewMode === 'catalog' && (
        <main id="catalog-view-top" className="alsaeedi-page-shell py-8 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <button
              onClick={() => handleResetFilter()}
              className="text-xs font-bold text-slate-800 flex items-center gap-1.5 hover:underline cursor-pointer"
            >
              {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              <span>{isAr ? 'العودة للرئيسية' : 'Back to Home'}</span>
            </button>

            <span className="text-xs text-slate-500 font-mono">
              {isAr ? `وجدنا${fullFilteredProducts.length}منتج متوافق` : `Found ${fullFilteredProducts.length} matching products`}
            </span>
          </div>

          {/* Live category tabs from dashboard Categories (store_id isolated, blank names filtered) */}
          <div className="flex items-center gap-2 overflow-x-auto overscroll-x-contain pb-1 scrollbar-none" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y pinch-zoom' }}>
            <button
              type="button"
              onClick={() => setActiveCategory(null)}
              className={`px-4 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0 border ${
                activeCategory === null
                  ? 'bg-[var(--alsaeedi-accent)] border-[var(--alsaeedi-accent)] text-white font-black'
                  : 'bg-white text-[var(--alsaeedi-text)] border-[var(--alsaeedi-border)] hover:border-[var(--alsaeedi-accent-border)]'
              }`}
            >
              <span>{isAr ? 'جميع المنتجات' : 'All Products'}</span>
              <span className="text-[10px] opacity-85">({storeCatalog.length})</span>
            </button>

            {(liveCategories.length > 0 ? liveCategories : BLECO_CATEGORIES.slice(0, 2))
              .filter((cat) => Boolean((isAr ? cat.nameAr || cat.name : cat.nameEn || cat.name)?.trim()))
              .map((cat) => {
                const label = (isAr ? cat.nameAr || cat.name : cat.nameEn || cat.name).trim();
                const count =
                  cat.id === 'cat-clothing'
                    ? seatCoversCount
                    : cat.id === 'cat-floors'
                      ? floorMatsCount
                      : storeCatalog.filter((p) => {
                          const blob = `${p.category || ''} ${p.categoryAr || ''} ${p.name || ''} ${p.nameAr || ''}`.toLowerCase();
                          const en = (cat.nameEn || '').toLowerCase();
                          const ar = (cat.nameAr || '').toLowerCase();
                          return (
                            String(p.category || '') === cat.id ||
                            (en && blob.includes(en)) ||
                            (ar && blob.includes(ar))
                          );
                        }).length;
                const active = activeCategory?.id === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-4 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0 border ${
                      active
                        ? 'bg-[var(--alsaeedi-accent)] border-[var(--alsaeedi-accent)] text-white font-black'
                        : 'bg-white text-[var(--alsaeedi-text)] border-[var(--alsaeedi-border)] hover:border-[var(--alsaeedi-accent-border)]'
                    }`}
                  >
                    {cat.id === 'cat-floors' ? (
                      <Sparkles className="w-3.5 h-3.5" />
                    ) : (
                      <Palette className="w-3.5 h-3.5" />
                    )}
                    <span>{label}</span>
                    <span className="text-[10px] opacity-85">({count})</span>
                  </button>
                );
              })}
          </div>

          {/* SAUDI TRUST & SPECIFICATIONS STRIP */}
          <div className="bg-[var(--alsaeedi-surface)] border border-[var(--alsaeedi-border)] text-[var(--alsaeedi-text)] p-3 sm:p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-2.5 text-[11px] font-bold">
            <div className="flex min-w-0 items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span className="truncate">{isAr ? 'مطابق لمقاس الوكالة السعودية 100%' : '100% Saudi Agency Fit Guaranteed'}</span>
            </div>
            <div className="hidden sm:flex items-center gap-1 text-amber-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isAr ? 'ضمان ذهبي سنتين ضد التقشير والبهتان' : '2-Year Full Color & Peel Warranty'}</span>
            </div>
            <div className="flex items-center gap-1 text-emerald-700">
              <Truck className="w-3.5 h-3.5" />
              <span>{isAr ? 'شحن سريع لجميع مدن المملكة' : 'Fast Delivery across all KSA cities'}</span>
            </div>
            <div className="hidden md:flex items-center gap-1 text-amber-700">
              <CreditCard className="w-3.5 h-3.5" />
              <span>{isAr ? 'تقسيط مريح 4 دفعات (تمارا · تابي)' : '4 Installments with Tamara & Tabby'}</span>
            </div>
          </div>

          {/* ========================================================
              ADVANCE AUTOMOTIVE FILTER SUITE (فلتر متقدم للماركات والموديلات والألوان)
              ======================================================== */}
          <div className="space-y-4">
            {/* 1. Quick Brand Pills with Logos (10 Companies) */}
            <div className="alsaeedi-card-panel p-3 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <Car className="w-4 h-4 text-slate-800" />
                  <span>{isAr ? 'اختر ماركة سيارتك (10 شركات كبرى):' : 'Select Car Brand (10 Major Companies):'}</span>
                </span>
                {formMake !== 'all' && (
                  <button
                    onClick={() => { setFormMake('all'); setFormModel('all'); }}
                    className="text-[11px] font-bold text-slate-800 hover:underline cursor-pointer"
                  >
                    {isAr ? 'عرض كل الماركات' : 'All Brands'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto overscroll-x-contain pb-2 scrollbar-none snap-x snap-proximity -mx-1 px-1" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y pinch-zoom', scrollBehavior: 'auto' }}>
                <button
                  onClick={() => { setFormMake('all'); setFormModel('all'); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 snap-start ${
                    formMake === 'all'
                      ? 'bg-slate-800 text-white shadow-md'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <span>{isAr ? 'جميع الشركات' : 'All Brands'}</span>
                  <span className="text-[10px] opacity-75">({storeCatalog.length})</span>
                </button>

                {CAR_BRANDS.slice(0, 10).map(b => {
                  const isSel = formMake.toLowerCase() === b.nameEn.toLowerCase();
                  const realCount = brandProductCounts[b.nameEn.toLowerCase()] || b.productCount;
                  return (
                    <button
                      key={b.id}
                      onClick={() => {
                        setFormMake(isSel ? 'all' : b.nameEn.toLowerCase());
                        setFormModel('all');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-2 border snap-start ${
                        isSel
                          ? 'bg-slate-50 border-slate-300 text-slate-800 ring-2 ring-slate-400/30 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <img
                        src={b.logo}
                        alt={b.nameEn}
                        width={16}
                        height={16}
                        decoding="async"
                        className="alsaeedi-brand-pill-logo w-4 h-4 object-contain"
                      />
                      <span>{isAr ? b.nameAr : b.nameEn}</span>
                      <span className="text-[10px] font-mono px-1 py-0.2 rounded-full bg-slate-100 text-slate-600">
                        {realCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Advance Filters Controls Grid */}
            <div className="p-4 alsaeedi-card-panel space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 text-xs">
                {/* Model dropdown */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">{isAr ? 'موديل السيارة:' : 'Vehicle Model:'}</label>
                  <select 
                    value={formModel} 
                    onChange={e => setFormModel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 font-bold cursor-pointer text-xs focus:ring-2 focus:ring-slate-400 focus:outline-none"
                  >
                    <option value="all">{isAr ? 'جميع الموديلات' : 'All Models'}</option>
                    {availableModels.map((m, idx) => (
                      <option key={idx} value={m.modelEn}>{isAr ? m.modelAr : m.modelEn}</option>
                    ))}
                  </select>
                </div>

                {/* Material Filter */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">{isAr ? 'نوع الخامة:' : 'Material:'}</label>
                  <select 
                    value={catalogMaterialFilter} 
                    onChange={e => setCatalogMaterialFilter(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 font-bold cursor-pointer text-xs focus:ring-2 focus:ring-slate-400 focus:outline-none"
                  >
                    <option value="all">{isAr ? 'جميع الخامات' : 'All Materials'}</option>
                    <option value="leather">{isAr ? 'جلد فاخر مطابق للوكالة' : 'Luxury OEM Leather'}</option>
                    <option value="fabric">{isAr ? 'قماش أصلي بارد' : 'Cooling Fabric'}</option>
                  </select>
                </div>

                {/* Year */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">{isAr ? 'سنة الصنع:' : 'Model Year:'}</label>
                  <select 
                    value={formYear} 
                    onChange={e => setFormYear(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 font-bold cursor-pointer text-xs focus:ring-2 focus:ring-slate-400 focus:outline-none"
                  >
                    <option value="all">{isAr ? 'جميع السنوات' : 'All Years'}</option>
                    {availableYears.map((yr: string) => (
                      <option key={yr} value={yr}>{yr}</option>
                    ))}
                  </select>
                </div>

                {/* Sort By */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">{isAr ? 'الترتيب حسب:' : 'Sort By:'}</label>
                  <select 
                    value={catalogSort} 
                    onChange={e => setCatalogSort(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 font-bold cursor-pointer text-xs focus:ring-2 focus:ring-slate-400 focus:outline-none"
                  >
                    <option value="featured">{isAr ? 'الأكثر طلباً ومبيعاً' : 'Most Popular & Best Sellers'}</option>
                    <option value="price-asc">{isAr ? 'السعر: من الأقل للأعلى' : 'Price: Low to High'}</option>
                    <option value="price-desc">{isAr ? 'السعر: من الأعلى للأقل' : 'Price: High to Low'}</option>
                  </select>
                </div>

                {/* Search query box */}
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-slate-700 font-bold mb-1">{isAr ? 'بحث سريع:' : 'Quick Search:'}</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder={isAr ? 'كامري، يوكن، جلد...' : 'Camry, Yukon...'}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pr-8 pl-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
                    />
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
                  </div>
                </div>
              </div>

              {/* 3. Interactive Color Swatches Row */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-slate-800" />
                    <span>{isAr ? 'فلترة حسب اللون:' : 'Filter by Color:'}</span>
                  </span>
                  
                  <button
                    onClick={() => setFormColor('all')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                      formColor === 'all'
                        ? 'bg-slate-800 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isAr ? 'كل الألوان' : 'All'}
                  </button>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {SEAT_COLORS.map(c => {
                      const isColActive = formColor === c.nameAr;
                      return (
                        <button
                          key={c.id}
                          onClick={() => setFormColor(isColActive ? 'all' : c.nameAr)}
                          className={`px-2 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer transition-all ${
                            isColActive
                              ? 'border-slate-300 bg-slate-50 ring-2 ring-slate-400/30 scale-105 shadow-xs'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                          title={isAr ? c.nameAr : c.nameEn}
                        >
                          <span className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs" style={{ backgroundColor: c.hex }} />
                          <span className="text-[10px] font-bold text-slate-700">{isAr ? c.nameAr : c.nameEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Reset button */}
                <button 
                  onClick={handleResetFilter}
                  className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors cursor-pointer text-xs flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مسح الفلاتر' : 'Reset All'}</span>
                </button>
              </div>

              {/* Active Filter Chips */}
              {(formMake !== 'all' || formModel !== 'all' || formYear !== 'all' || formColor !== 'all' || catalogMaterialFilter !== 'all' || searchQuery) && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-500">{isAr ? 'الفلاتر النشطة:' : 'Active Filters:'}</span>
                  {formMake !== 'all' && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px] font-bold flex items-center gap-1">
                      <span>{formMake.toUpperCase()}</span>
                      <X className="w-3 h-3 cursor-pointer" onClick={() => setFormMake('all')} />
                    </span>
                  )}
                  {formModel !== 'all' && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px] font-bold flex items-center gap-1">
                      <span>{formModel}</span>
                      <X className="w-3 h-3 cursor-pointer" onClick={() => setFormModel('all')} />
                    </span>
                  )}
                  {formColor !== 'all' && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px] font-bold flex items-center gap-1">
                      <span>{formColor}</span>
                      <X className="w-3 h-3 cursor-pointer" onClick={() => setFormColor('all')} />
                    </span>
                  )}
                  {catalogMaterialFilter !== 'all' && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px] font-bold flex items-center gap-1">
                      <span>{catalogMaterialFilter === 'leather' ? (isAr ? 'جلد فاخر' : 'Leather') : (isAr ? 'قماش أصلي' : 'Fabric')}</span>
                      <X className="w-3 h-3 cursor-pointer" onClick={() => setCatalogMaterialFilter('all')} />
                    </span>
                  )}
                  {formYear !== 'all' && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px] font-bold flex items-center gap-1">
                      <span>{formYear}</span>
                      <X className="w-3 h-3 cursor-pointer" onClick={() => setFormYear('all')} />
                    </span>
                  )}
                  {searchQuery && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px] font-bold flex items-center gap-1">
                      <span>"{searchQuery}"</span>
                      <X className="w-3 h-3 cursor-pointer" onClick={() => setSearchQuery('')} />
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Full Grid (2 columns on mobile, 4 columns on desktop) */}
          {productsLoading ? (
            <AlsaeediCatalogSkeleton count={8} />
          ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 md:gap-5">
            {fullFilteredProducts.slice(0, catalogPageLimit).map(prod => {
              const liveProd = currentProducts?.find(p => p.id === prod.id) || prod;
              const prodColors = getProductColors(liveProd).slice(0, 3);
              const userColor = cardSelectedColors[liveProd.id];
              const activeColor = userColor || prodColors[0];
              const cardImg = (liveProd.type === 'seat-cover') ? (userColor?.image || activeColor?.image || liveProd.image) : liveProd.image;
              const finalPrice = liveProd.discountedPrice || liveProd.price;
              const originalPrice =
                liveProd.originalPrice && liveProd.originalPrice > finalPrice
                  ? liveProd.originalPrice
                  : null;
              const monthlyTabby = Math.round(finalPrice / 4);

              return (
                <div key={liveProd.id} className="alsaeedi-product-card alsaeedi-reveal-scale group relative flex flex-col justify-between transition-all duration-300 rounded-xl sm:rounded-2xl md:rounded-3xl overflow-hidden">
                  <div 
                    className="relative aspect-square overflow-hidden bg-slate-50 cursor-pointer"
                    onClick={() => {
                      openBlecoProductPage(liveProd, 'product-buy', activeColor, cardImg);
                    }}
                  >
                    <img
                      src={cardImg}
                      alt={liveProd.name}
                      className="w-full h-full object-contain object-center img-zoom transition-all duration-500"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const el = e.currentTarget;
                        if (el.dataset.fallbackApplied === '1') {
                          el.dataset.broken = '1';
                          return;
                        }
                        el.dataset.fallbackApplied = '1';
                        el.src = '/images/categories/vip-luxury-seat-covers.jpg';
                      }}
                    />
                    
                    {/* Brand Pill */}
                    <span className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 bg-slate-900/80 text-white text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full border border-white/20 shadow-xs">
                      {liveProd.brand}
                    </span>

                    {/* Tag / Badge */}
                    {liveProd.type === 'floor-mat' ? (
                      <span className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 bg-emerald-600 text-white text-[8.5px] sm:text-[9.5px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full">
                        {isAr ? 'تفصيل وكالة' : '5D OEM'}
                      </span>
                    ) : (
                      <span className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 bg-amber-500 text-white text-[8px] sm:text-[9px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full shadow-xs">
                        {isAr ? 'ضمان سنتين' : '2Y Warranty'}
                      </span>
                    )}
                  </div>

                  <div className="p-2.5 sm:p-3.5 md:p-4 flex-1 flex flex-col justify-between space-y-2 text-xs">
                    <div>
                      <h4
                        onClick={() => {
                          openBlecoProductPage(liveProd, 'product-buy', activeColor, cardImg);
                        }}
                        className="font-bold text-slate-900 line-clamp-2 hover:text-slate-800 cursor-pointer text-xs sm:text-sm leading-snug"
                      >
                        {isAr ? (liveProd.nameAr || liveProd.name) : (liveProd.nameEn || liveProd.name)}
                      </h4>

                      {/* Agency Fit Tag */}
                      <p className="mt-1 text-[9.5px] sm:text-[10.5px] text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="truncate">{isAr ? 'مقاس وكالة 100% · عازل للحرارة' : '100% Agency Fit · Heat Insulated'}</span>
                      </p>

                      {/* Color dots row */}
                      {liveProd.type === 'seat-cover' && (
                        <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-[9.5px] text-slate-500 font-bold truncate max-w-[70px] sm:max-w-[100px]">
                            {isAr ? activeColor.nameAr : activeColor.nameEn}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {prodColors.map(c => (
                              <button
                                key={c.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCardSelectedColors(prev => ({ ...prev, [liveProd.id]: c }));
                                }}
                                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border border-black/15 shadow-2xs transition-all ${activeColor?.id === c.id ? 'ring-2 ring-[#d5a027] scale-110' : 'opacity-80 hover:opacity-100'}`}
                                style={{ backgroundColor: c.hex }}
                                title={isAr ? c.nameAr : c.nameEn}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Installments Mini Banner (Tamara / Tabby) */}
                    <div className="py-1 px-1.5 sm:px-2 rounded-lg bg-amber-50/80 border border-amber-200/60 flex items-center justify-between text-[8.5px] sm:text-[9.5px]">
                      <span className="text-amber-900 font-bold truncate">
                        {isAr ? `4 دفعات x${monthlyTabby}⃁` : `4x ${monthlyTabby} ⃁`}
                      </span>
                      <span className="text-slate-800 font-black shrink-0">{isAr ? 'تابي · تمارا' : 'Tabby'}</span>
                    </div>

                    {/* Price and CTA */}
                    <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="font-black text-sm sm:text-base text-slate-900">{finalPrice}</span>
                          <span className="text-[10px] font-bold text-[#b07e16] mr-0.5 ml-0.5">{'⃁'}</span>
                        </div>
                        {originalPrice != null && originalPrice > finalPrice && (
                          <span className="text-[10px] text-slate-400 line-through">
                            {originalPrice} {'⃁'}
                          </span>
                        )}
                      </div>

                      <button 
                        onClick={() => {
                          openBlecoProductPage(liveProd, 'product-buy', activeColor, cardImg);
                        }}
                        className="w-full py-1.5 sm:py-2 rounded-xl btn-bashayer-gold font-black text-[11px] sm:text-xs cursor-pointer flex items-center justify-center gap-1 shadow-xs transition-transform active:scale-95"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{liveProd.type === 'floor-mat' ? (isAr ? 'تخصيص المقاس' : 'Customize') : (isAr ? 'تخصيص والطلب' : 'Customize & Order')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}

          {/* SAUDI CONCIERGE EMPTY STATE (إذا لم يتم العثور على موديل محدد) */}
          {!productsLoading && fullFilteredProducts.length === 0 && (
            <div className="text-center py-12 px-4 alsaeedi-card rounded-3xl space-y-4 max-w-lg mx-auto my-6">
              <div className="w-16 h-16 rounded-full bg-slate-50 text-slate-800 flex items-center justify-center mx-auto">
                <Car className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-black text-slate-900 text-base sm:text-lg">
                  {isAr ? 'لم تجد موديل سيارتك بالتحديد؟' : 'Can\'t find your exact car model?'}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {isAr 
                    ? 'نوفر تفصيل خاص فوري لأي سيارة وموديل بالمملكة خلال 48 ساعة فقط بنفس خامات الوكالة وضمان سنتين.' 
                    : 'We custom-tailor seat covers & 5D mats for all vehicle models in Saudi Arabia within 48 hours with a 2-year warranty.'}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
                <button
                  onClick={() => handleResetFilter()}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  {isAr ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}
                </button>
                <button
                  onClick={() => openWhatsAppOrder(undefined, undefined, undefined, 'السلام عليكم، أود الاستفسار عن تفصيل خاص لسيارتي')}
                  className="w-full sm:w-auto px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <WhatsAppGlyph className="w-4 h-4" />
                  <span>{isAr ? 'طلب تفصيل خاص عبر الواتساب' : 'Custom Order via WhatsApp'}</span>
                </button>
              </div>
            </div>
          )}

          {catalogPageLimit < fullFilteredProducts.length && (
            <div className="pt-6 text-center">
              <button 
                onClick={() => setCatalogPageLimit(prev => prev + 24)}
                className="px-6 py-2.5 alsaeedi-anim-shimmer text-xs font-black cursor-pointer shadow rounded-full"
              >
                {isAr ? `عرض المزيد (${fullFilteredProducts.length - catalogPageLimit}متبقية)` : `Load More (${fullFilteredProducts.length - catalogPageLimit} left)`}
              </button>
            </div>
          )}
        </main>
      )}

      {/* ========================================================
          VIEW 3: DEDICATED MODERN WORKSHOP BOOKING & INQUIRIES PAGE
          (صفحة حجز الخدمات والاستفسارات الفاخرة لمتجر السعيدي)
          ======================================================== */}
      {viewMode === 'booking' && (
        <main id="booking-view-top" className="alsaeedi-page-shell py-6 sm:py-10 space-y-8 animate-fadeIn">
          {/* Breadcrumb & Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <button
              type="button"
              onClick={() => {
                setViewMode('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-xs font-bold text-slate-800 flex items-center gap-1.5 hover:text-[#915f3c] cursor-pointer"
            >
              {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              <span>{isAr ? 'العودة للرئيسية' : 'Back to Home'}</span>
            </button>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#faede4] text-[#915f3c] text-xs font-bold shadow-2xs">
              <Calendar className="w-3.5 h-3.5" />
              <span>{isAr ? 'حجز فوري ومباشر مع الورشة' : 'Direct VIP Workshop Booking'}</span>
            </div>
          </div>

          {/* Luxury Banner */}
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-6 sm:p-10 shadow-lg">
            <div className="relative z-10 max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#faede4] text-[11px] font-bold">
                <Sparkles className="w-3.5 h-3.5 text-[#faede4]" />
                <span>{isAr ? 'مركز السعيدي الفاخر — مكة المكرمة' : 'Al-Saeedi VIP Center — Makkah'}</span>
              </span>
              <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
                {isAr ? 'احجز موعد خدمة أو استفسر عن تفصيل سيارتك' : 'Book a Workshop Service or Request Custom Fitment'}
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                {isAr
                  ? 'خدمات التنجيد الملكي، تجديد الطبلون، عزل النوافذ وحماية PPF. اختر موعدك وسيتواصل معك الفني لتأكيد الحجز ومطابقة المقاس.'
                  : 'VIP leather upholstery, dashboard restoration, heat insulation & PPF. Select your preferred slot and our master technician will confirm your vehicle fitment.'}
              </p>
            </div>
          </div>

          {/* Live Interactive Booking Form Component */}
          <AlsaeediServicesBooking isAr={isAr} storeId={storeId} />

          {/* Quick VIP WhatsApp Support Box */}
          <div className="p-5 sm:p-6 rounded-3xl bg-[#faf7f4] border border-[#faede4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-emerald-600 text-white inline-flex items-center justify-center shrink-0 shadow-sm">
                <WhatsAppGlyph className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  {isAr ? 'هل تحتاج استشارة سريعة قبل الحجز؟' : 'Need quick consultation before booking?'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAr ? 'تواصل مباشرة مع المشرف الفني عبر واتساب' : 'Chat directly with our master technician on WhatsApp'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openWhatsAppOrder()}
              className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <WhatsAppGlyph className="w-4 h-4" />
              <span>{isAr ? 'محادثة فورية عبر واتساب' : 'Direct WhatsApp Chat'}</span>
            </button>
          </div>
        </main>
      )}

      {/* ========================================================
          MODAL 1: MODERN ULTRA-LUXURY FLOOR MAT CUSTOMIZER MODAL
          (متجر السعيدي - أرضيات الدايموند، الليزر، الفاخر، المثلثات)
          ======================================================== */}
      <FloorMatLuxuryModal
        isOpen={!!selectedFloorMatModal && !isProductPage}
        onClose={() => setSelectedFloorMatModal(null)}
        product={selectedFloorMatModal}
        isAr={isAr}
        onSelectProduct={(p) => setSelectedFloorMatModal(p)}
        onAddToCart={addFloorMatToCart}
        onDirectBuy={directBuyFloorMat}
      />

      {/* ========================================================
          MODAL 2: LUXURY AUTOMOTIVE BLOG READING MODAL
          ======================================================== */}
      {selectedBlogPost && (
        <AutomotiveBlogModal
          post={selectedBlogPost}
          isAr={isAr}
          onClose={() => setSelectedBlogPost(null)}
          onSelectProduct={(prod) => {
            setSelectedProduct(prod);
          }}
          onSelectBlogPost={(post) => setSelectedBlogPost(post)}
          openWhatsAppOrder={(customMsg) => openWhatsAppOrder(undefined, undefined, undefined, customMsg)}
        />
      )}

      {/* ========================================================
          SINGLE PRODUCT FULL-WIDTH PAGE & CONFIGURATOR MODAL
          ======================================================== */}
      {isProductPage && (
        <section className="w-full bg-[var(--alsaeedi-surface)] border-b border-[var(--alsaeedi-border)] py-4 sm:py-6" data-bleco-product-page={productPageId || ''}>
          <div className="alsaeedi-page-shell space-y-4">
            <button
              type="button"
              onClick={closeBlecoProductPage}
              className="alsaeedi-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-bold cursor-pointer alsaeedi-anim-fadeup"
            >
              {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              <span>{isAr ? 'العودة إلى المتجر' : 'Back to Store'}</span>
            </button>
            {selectedProduct ? (
              <SeatCoverLuxuryModal
                layout="page"
                isOpen
                onClose={closeBlecoProductPage}
                product={selectedProduct}
                isAr={isAr}
                defaultMake={formMake !== 'all' ? formMake : 'toyota'}
                defaultModel={formModel !== 'all' ? formModel : 'كامري'}
                defaultYear={formYear !== 'all' ? formYear : '2025'}
                onAddToCart={(prod, qty, col, mat, cov, pr, specs) => {
                  addToCart(prod, qty, col, mat, cov, pr, specs);
                  navigateBleco('cart');
                }}
                onDirectBuy={(prod, qty, col, mat, cov, pr, specs) => {
                  addToCart(prod, qty, col, mat, cov, pr, specs);
                  navigateBleco('checkout');
                }}
                onWhatsAppOrder={(prod, col, pr, customMsg) => {
                  openWhatsAppOrder(prod, col, pr, customMsg);
                }}
              />
            ) : null}
            {selectedFloorMatModal ? (
              <FloorMatLuxuryModal
                layout="page"
                isOpen
                onClose={closeBlecoProductPage}
                product={selectedFloorMatModal}
                isAr={isAr}
                onSelectProduct={(p) => openBlecoProductPage(p, productPageMode)}
                onAddToCart={addFloorMatToCart}
                onDirectBuy={directBuyFloorMat}
              />
            ) : null}
          </div>
        </section>
      )}

      <SeatCoverLuxuryModal
        isOpen={!!selectedProduct && !isProductPage}
        onClose={() => setSelectedProduct(null)}
        product={selectedProduct}
        isAr={isAr}
        defaultMake={formMake !== 'all' ? formMake : 'toyota'}
        defaultModel={formModel !== 'all' ? formModel : 'كامري'}
        defaultYear={formYear !== 'all' ? formYear : '2025'}
        onAddToCart={(prod, qty, col, mat, cov, pr, specs) => {
          addToCart(prod, qty, col, mat, cov, pr, specs);
          navigateBleco('cart');
        }}
        onDirectBuy={(prod, qty, col, mat, cov, pr, specs) => {
          addToCart(prod, qty, col, mat, cov, pr, specs);
          navigateBleco('checkout');
        }}
        onWhatsAppOrder={(prod, col, pr, customMsg) => {
          openWhatsAppOrder(prod, col, pr, customMsg);
        }}
      />

      {/* Full pages: cart / checkout / thank you / track / profile */}
      {viewMode === 'cart' && (
        <BlecoCartPage
          isAr={isAr}
          cart={cart}
          cartTotal={cartTotal}
          onUpdateQuantity={updateQuantity}
          onCheckout={() => navigateBleco('checkout')}
          onContinueShopping={() => navigateBleco('catalog')}
        />
      )}
      {viewMode === 'checkout' && (
        <BlecoCheckoutPage
          isAr={isAr}
          storeId={storeId}
          cart={cart}
          form={checkoutForm}
          onChange={setCheckoutForm}
          cartTotal={cartTotal}
          couponCode={couponCode}
          couponBusy={couponBusy}
          couponDiscount={couponDiscount}
          couponMessage={couponMessage}
          onCouponCodeChange={(v) => {
            setCouponCode(v);
            setCouponDiscount(0);
            setCouponMessage(null);
          }}
          onApplyCoupon={() => void applyCoupon()}
          shippingFee={shippingFee}
          shippingBusy={shippingBusy}
          shippingLabel={shippingLabel}
          payable={checkoutPayable}
          busy={checkoutBusy}
          error={checkoutError}
          cartEmpty={cart.length === 0}
          onBackToCart={() => navigateBleco('cart')}
          onSubmit={handleCheckoutSubmit}
          bankProofFileName={bankProofFile?.name || null}
          onBankProofFileChange={setBankProofFile}
        />
      )}
      {viewMode === 'thankyou' && (
        <BlecoThankYouPage
          isAr={isAr}
          storeId={storeId}
          order={orderCompleteData}
          onTrack={() => navigateBleco('track-order')}
          onHome={() => navigateBleco('home')}
          onProfile={() => navigateBleco('profile')}
        />
      )}
      {viewMode === 'track-order' && (
        <BlecoTrackOrderPage
          isAr={isAr}
          storeId={storeId}
          initialOrderRef={orderCompleteData?.orderNumber || ''}
          onBack={() => navigateBleco('home')}
        />
      )}
      {viewMode === 'profile' && (
        <CustomerAccountModal
          isOpen
          layout="page"
          onClose={() => navigateBleco('home')}
          isAr={isAr}
          onApplyGarageVehicle={(brand, model, year) => {
            setFormMake(brand);
            setFormModel(model);
            setFormYear(year);
            navigateBleco('catalog');
          }}
        />
      )}

      {/* ========================================================
          MODAL 7: SUPER ADVANCED VEHICLE MATCH POPUP ALERT
          ======================================================== */}
      <VehicleMatchAlertModal 
        isOpen={vehicleMatchModalOpen}
        onClose={() => setVehicleMatchModalOpen(false)}
        isAr={isAr}
        make={formMake}
        model={formModel}
        year={formYear}
        color={formColor}
        brandObj={CAR_BRANDS.find(b => b.nameEn.toLowerCase() === formMake.toLowerCase() || b.id === formMake)}
        colorObj={SEAT_COLORS.find(c => c.nameAr === formColor || c.nameEn.toLowerCase() === formColor.toLowerCase())}
        catalogProducts={storeCatalog}
        onSelectSeatCover={(prod, col) => {
          setSelectedProduct(prod);
          setDetailColor(col || null);
          setDetailQuantity(1);
        }}
        onSelectFloorMat={(prod) => {
          setSelectedFloorMatModal(prod);
        }}
        onViewInCatalog={() => {
          handleOpenCatalogFromFilter();
        }}
        onWhatsAppOrder={(prod, col, customMsg) => {
          openWhatsAppOrder(prod, col, undefined, customMsg);
        }}
        onSelectBrandQuickly={(brandSlug) => {
          setFormMake(brandSlug);
          setFormModel('all');
        }}
      />

      {/* ========================================================
          ADVANCE LUXURY FOOTER
          ======================================================== */}
      <AlsaeediLuxuryFooter
        isAr={isAr}
        storeDisplayName={storeDisplayName}
        categories={liveCategories}
        contact={{
          whatsapp:
            themeSettings?.identity?.whatsapp ||
            (activeStore as { phone?: string } | null)?.phone ||
            undefined,
          phone:
            themeSettings?.identity?.phone ||
            (activeStore as { phone?: string } | null)?.phone ||
            undefined,
          email:
            themeSettings?.identity?.email ||
            (activeStore as { email?: string } | null)?.email ||
            undefined,
          addressAr:
            themeSettings?.identity?.addressAr ||
            (activeStore as { city?: string } | null)?.city ||
            undefined,
          addressEn:
            themeSettings?.identity?.addressEn ||
            (activeStore as { city?: string } | null)?.city ||
            undefined,
        }}
        onNavigateHome={() => navigateBleco('home')}
        onNavigateCatalog={() => navigateBleco('catalog')}
        onSelectCategory={(cat) => {
          setActiveCategory(cat);
          navigateBleco('catalog');
        }}
        onOpenBlog={(post) => setSelectedBlogPost(post)}
        onOpenFaq={() => navigateToSection('services-booking')}
        onOpenReviews={() => navigateToSection('reviews-section')}
      />

      {/* Mobile Sticky Bottom Navigation Bar (100% Working Buttons) */}
      <nav className="alsaeedi-mobile-bottom-nav lg:hidden flex items-stretch gap-0.5 px-1.5 pt-1.5 safe-area-inset-bottom">
        <button
          type="button"
          onClick={() => {
            handleResetFilter();
            navigateBleco('home');
          }}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-[9.5px] font-bold cursor-pointer transition-colors ${
            viewMode === 'home' ? 'text-[var(--alsaeedi-accent)] font-black' : 'text-slate-500'
          }`}
        >
          <Car className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isAr ? 'الرئيسية' : 'Home'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveCategory(null);
            navigateBleco('catalog');
          }}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-[9.5px] font-bold cursor-pointer transition-colors ${
            viewMode === 'catalog' ? 'text-[var(--alsaeedi-accent)] font-black' : 'text-slate-500'
          }`}
        >
          <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isAr ? 'المنتجات' : 'Products'}</span>
        </button>

        <button
          type="button"
          onClick={() => navigateBleco('booking')}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-[9.5px] font-bold cursor-pointer transition-colors ${
            viewMode === 'booking' ? 'text-[var(--alsaeedi-accent)] font-black' : 'text-slate-500'
          }`}
        >
          <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isAr ? 'حجز موعد' : 'Book'}</span>
        </button>

        <button
          type="button"
          onClick={() => navigateBleco('cart')}
          className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-[9.5px] font-bold cursor-pointer transition-colors ${
            viewMode === 'cart' || viewMode === 'checkout'
              ? 'text-[var(--alsaeedi-accent)] font-black'
              : 'text-slate-500'
          }`}
        >
          <span className="relative inline-flex">
            <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -end-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-0.5 text-[8px] font-black text-white">
                {cartCount}
              </span>
            )}
          </span>
          <span>{isAr ? 'السلة' : 'Cart'}</span>
        </button>

        <button
          type="button"
          onClick={() => navigateBleco('profile')}
          className={`flex min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-[9.5px] font-bold cursor-pointer transition-colors ${
            viewMode === 'profile' ? 'text-[var(--alsaeedi-accent)] font-black' : 'text-slate-500'
          }`}
        >
          <User className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isAr ? 'حسابي' : 'Profile'}</span>
        </button>
      </nav>
    </div>
  );
};
