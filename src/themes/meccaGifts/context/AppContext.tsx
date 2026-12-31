import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import { Product, CartItem, Order, Language, OccasionReminder, SavedAddress, AddonOption } from '../types';
import { useTenant } from '../../../context/TenantContext';
import { submitPublicStorefrontOrder } from '../../../utils/submitStorefrontOrder';
import { CouponItem } from '../../../types';
import {
  CartInterceptConfig,
  calculateShippingRates,
  fetchCartInterceptSettingsApi,
  trackCartInterceptActionApi,
} from '../../../api/tenantApi';
import { useActiveSpecialOfferDiscount } from '../../../hooks/useActiveSpecialOfferDiscount';
import { trackStorefrontEvent } from '../../../utils/storefrontAnalytics';
import { readTrafficSource } from '../../../utils/trafficSource';
import { joinStorefrontPath, storefrontMountPath } from '../../../utils/storefrontLinks';
import { isSouqCommonTenant } from '../../souqCommon/isSouqCommonTenant';

interface UserInfo {
  name: string;
  email: string;
  phone?: string;
  city?: string;
  avatar: string;
  isLoggedIn: boolean;
}

interface AppContextType {
  products: Product[];
  language: Language;
  setLanguage: (lang: Language) => void;
  currentPage: string;
  setCurrentPage: (page: string) => void;
  selectedCategory: string | null;
  setSelectedCategory: (cat: string | null) => void;
  selectedProduct: Product | null;
  setSelectedProduct: (prod: Product | null) => void;
  cart: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  wishlist: string[];
  orders: Order[];
  lastOrder: Order | null;
  loyaltyPoints: number;
  savedAddresses: SavedAddress[];
  savedOccasions: OccasionReminder[];
  toastMessage: string | null;
  user: UserInfo;
  loginWithGoogle: (customEmail?: string, customName?: string, customAvatar?: string, phone?: string, city?: string) => void;
  logout: () => void;
  showInvoiceModal: boolean;
  setShowInvoiceModal: (show: boolean) => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  addToCart: (
    product: Product,
    quantity?: number,
    addons?: AddonOption[],
    cardMessage?: string,
    size?: string,
    variation?: {
      variationId?: string | null;
      selectedOptions?: Record<string, string>;
      unitPrice?: number;
    },
  ) => void;
  removeFromCart: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, newQuantity: number) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  navigateToProduct: (product: Product) => void;
  navigateToCategory: (categoryName: string) => void;
  placeOrder: (orderInfo: Partial<Order>) => Order;
  cancelOrderRequest: (orderId: string, reason?: string) => void;
  addOccasion: (item: Omit<OccasionReminder, 'id'>) => void;
  removeOccasion: (id: string) => void;
  addAddress: (addr: Omit<SavedAddress, 'id'>) => void;
  removeAddress: (id: string) => void;
  cartSubtotal: number;
  cartCount: number;
  /** Real fee from /shipping/calculate or store methods — never invent 35. */
  shippingFee: number;
  /** Checkout address city/district — drives zone-based shipping quote. */
  setCheckoutShippingCity: (cityLine: string) => void;
  freeShippingThreshold: number | null;
  freeShippingRemaining: number;
  appliedCoupon: CouponItem | null;
  appliedDiscount: number;
  applyCouponCode: (rawCode: string) => Promise<{ success: boolean; message: string; discount: number }>;
  removeAppliedCoupon: () => void;
  builderDevice?: 'desktop' | 'laptop' | 'tablet' | 'mobile';
  setBuilderDevice?: (device: 'desktop' | 'laptop' | 'tablet' | 'mobile') => void;
  // Cart Intercept Modal
  isCartInterceptOpen: boolean;
  setIsCartInterceptOpen: (open: boolean) => void;
  cartInterceptConfig: CartInterceptConfig;
  handleCartInterceptPrimary: () => void;
  handleCartInterceptSecondary: () => void;
  handleCartInterceptClose: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const {
    currentProducts,
    currentOrders,
    activeStore,
    currentCoupons,
    currentShippingMethods,
    addOrder: tenantAddOrder,
    syncOrderFromApi,
    updateOrderStatus,
    updateOrder,
    recordCouponUsage,
  } = useTenant();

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

  // Dynamic products from store tenant context with store-isolated fallbacks
  const products: Product[] = useMemo(() => {
    const isCoffee = activeStore?.id === 'store-coffee' || (activeStore?.category && activeStore.category.includes('قهوة'));

    // Prefer live TenantContext API catalog for this store_id — never override with stale localStorage when API has rows.
    let sourceProducts = currentProducts;
    if (!(sourceProducts && sourceProducts.length > 0)) {
      try {
        if (typeof window !== 'undefined' && activeStore?.id) {
          const rawMap = localStorage.getItem('unityteck_products_map');
          if (rawMap) {
            const map = JSON.parse(rawMap);
            if (Array.isArray(map[activeStore.id]) && map[activeStore.id].length > 0) {
              sourceProducts = map[activeStore.id];
            }
          }
        }
      } catch {}
    }

    if (sourceProducts && sourceProducts.length > 0) {
      return sourceProducts.map((p) => {
        const isArName = /[\u0600-\u06FF]/.test(p.nameAr || p.name || '');
        const nameAr = p.nameAr || (isArName ? p.name : '');
        const nameEn = p.nameEn || (!isArName ? p.name : p.nameAr || p.sku || p.name);
        const pAny = p as Record<string, unknown>;
        const gallery = p.galleryUrls?.length ? p.galleryUrls : p.image ? [p.image] : [];
        return {
          id: String(p.id),
          name: nameAr || nameEn || '',
          nameEn: nameEn || nameAr || '',
          price: Number(p.price || 0),
          originalPrice:
            p.originalPrice != null && Number(p.originalPrice) > Number(p.price || 0)
              ? Number(p.originalPrice)
              : undefined,
          rating: typeof p.rating === 'number' ? p.rating : undefined,
          reviewsCount: typeof p.reviewsCount === 'number' ? p.reviewsCount : undefined,
          image: p.image || '',
          additionalImages: gallery,
          category: p.category || '',
          categories: p.categories,
          categoryEn: (pAny.categoryEn as string) || p.category || '',
          categoryAr: p.categoryAr || '',
          categorySlug: p.category ? String(p.category).toLowerCase().replace(/\s+/g, '-') : '',
          occasions: p.tags || [],
          tags: p.tags || [],
          badge: p.badge,
          badgeEn: p.badgeEn,
          description: p.descriptionAr || p.description || '',
          descriptionEn: p.description || p.descriptionAr || '',
          subtitle: p.subtitle,
          subtitleAr: p.subtitleAr,
          productOptions: p.productOptions,
          customFields: p.customFields,
          conditionalRules: p.conditionalRules,
          variations: p.variations,
          seoTitle: p.seoTitle,
          seoDescription: p.seoDescription,
          seoKeywords: p.seoKeywords,
          discountStartAt: p.discountStartAt,
          discountEndAt: p.discountEndAt,
          flowerTypes: isCoffee ? [] : ((pAny.flowerTypes as string[]) || []),
          dimensions: pAny.dimensions,
          inStock: (p.stock ?? 0) > 0,
          featured: Boolean(p.isFeatured),
          stock: p.stock,
        };
      });
    }

    // Empty catalog = empty storefront (no cross-store / mock pack fallback).
    return [];
  }, [currentProducts, activeStore, syncTick]);

  const resolveValidPage = (raw: string | null | undefined): string | null => {
    if (!raw) return null;
    const clean = raw.toLowerCase().trim();
    if (clean === 'storefront') return 'home'; // SaaS dashboard tab param -> storefront home
    if (clean === 'shop' || clean === 'products') return 'catalog';
    if (clean === 'profile' || clean === 'account' || clean === 'orders') return 'crm';
    if (['home', 'catalog', 'product', 'cart', 'checkout', 'thankyou', 'crm'].includes(clean)) {
      return clean;
    }
    return null;
  };

  const [language, setLanguageState] = useState<Language>('ar');
  const [builderDevice, setBuilderDevice] = useState<'desktop' | 'laptop' | 'tablet' | 'mobile'>('desktop');
  const [currentPage, setCurrentPageState] = useState<string>(() => {
    try {
      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.search);
        const pageParam = searchParams.get('page');
        const resolvedPage = resolveValidPage(pageParam);
        if (resolvedPage) return resolvedPage;

        const tabParam = searchParams.get('tab');
        const resolvedTab = resolveValidPage(tabParam);
        if (resolvedTab && resolvedTab !== 'storefront') return resolvedTab;

        const path = window.location.pathname.replace(/\/$/, '') || '/';
        if (/(?:^|\/)(?:product|buy)\/[^/]+$/i.test(path) || path.endsWith('/product')) return 'product';
        if (/\/cart$/i.test(path)) return 'cart';
        if (/\/checkout$/i.test(path)) return 'checkout';
        if (/\/(crm|profile|account|orders)$/i.test(path)) return 'crm';
        if (/\/(catalog|shop|products)(\/|$)/i.test(path)) return 'catalog';
        if (/\/thankyou$/i.test(path)) return 'thankyou';
      }
    } catch {}
    return 'home';
  });

  const isSouqTenant = isSouqCommonTenant(activeStore, undefined);

  const isDedicatedStoreSubdomain = (): boolean => {
    if (typeof window === 'undefined') return false;
    const host = window.location.hostname.toLowerCase();
    if (!host || host === 'localhost' || host === '127.0.0.1') return false;
    // Dedicated tenant domain/subdomain (e.g. {slug}.mieraf-ksa.com or custom merchant domain)
    if (host !== 'mieraf-ksa.com' && host !== 'www.mieraf-ksa.com' && host !== 'giftshop-sa.com' && host !== 'www.giftshop-sa.com') {
      return true;
    }
    return false;
  };

  const flowersStorefrontBasePath = (): string => {
    if (typeof window === 'undefined') return isSouqTenant ? '/' : '/flowers';
    if (isDedicatedStoreSubdomain()) return '/';
    const path = window.location.pathname.replace(/\/$/, '') || '/';
    if (/^\/flowers(\/|$)/i.test(path) || /^\/hadaya(\/|$)/i.test(path)) {
      return path.startsWith('/hadaya') ? '/hadaya' : '/flowers';
    }
    try {
      const store =
        new URLSearchParams(window.location.search).get('store') ||
        activeStore?.slug ||
        activeStore?.id ||
        'flowers';
      return storefrontMountPath(store) || (isSouqTenant ? '/' : '/flowers');
    } catch {
      return isSouqTenant ? '/' : '/flowers';
    }
  };

  const setCurrentPage = (page: string) => {
    const valid = resolveValidPage(page) || 'home';
    setCurrentPageState(valid);
    try {
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        const base = flowersStorefrontBasePath();
        const pid =
          (selectedProduct?.id ||
            url.searchParams.get('product') ||
            url.searchParams.get('productId') ||
            '').trim();
        if (valid === 'home') {
          url.pathname = base;
          url.searchParams.delete('page');
          url.searchParams.delete('product');
          url.searchParams.delete('productId');
          url.searchParams.delete('fullscreen');
          if (base !== '/') {
            url.searchParams.delete('store');
          }
        } else if (valid === 'product' && pid) {
          url.pathname = joinStorefrontPath(base, 'product', pid);
          url.searchParams.delete('page');
          url.searchParams.delete('product');
          url.searchParams.delete('productId');
          url.searchParams.delete('fullscreen');
          if (base !== '/') url.searchParams.delete('store');
        } else if (valid === 'catalog') {
          url.pathname = joinStorefrontPath(base, 'products');
          url.searchParams.delete('page');
          url.searchParams.delete('product');
          url.searchParams.delete('fullscreen');
          if (base !== '/') url.searchParams.delete('store');
        } else if (valid === 'cart' || valid === 'checkout' || valid === 'thankyou') {
          url.pathname = joinStorefrontPath(base, valid);
          url.searchParams.delete('page');
          url.searchParams.delete('product');
          url.searchParams.delete('fullscreen');
          if (base !== '/') url.searchParams.delete('store');
        } else if (valid === 'crm') {
          url.pathname = joinStorefrontPath(base, 'profile');
          url.searchParams.delete('page');
          url.searchParams.delete('fullscreen');
          if (base !== '/') url.searchParams.delete('store');
        } else {
          url.pathname = base;
          url.searchParams.set('page', valid);
          url.searchParams.delete('fullscreen');
        }
        window.history.pushState(
          { unityteckSpa: 'storefront', page: valid },
          '',
          `${url.pathname}${url.search}${url.hash}`,
        );
      }
    } catch {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const flowersHomeHref = () => {
      try {
        const url = new URL(window.location.href);
        const base = flowersStorefrontBasePath();
        url.pathname = base;
        url.searchParams.delete('page');
        url.searchParams.delete('product');
        url.searchParams.delete('productId');
        const q = url.searchParams.toString();
        return `${url.pathname}${q ? `?${q}` : ''}`;
      } catch {
        return isSouqTenant ? '/' : '/flowers';
      }
    };

    const handlePopState = (e: PopStateEvent) => {
      try {
        const path = window.location.pathname.replace(/\/$/, '') || '/';
        // Left storefront → force flowers home (never dump to admin dashboard)
        if (
          path.includes('/admin') ||
          path.includes('/master') ||
          path.includes('/store/login') ||
          path.includes('/master/login')
        ) {
          window.history.pushState(
            { unityteckSpa: 'storefront', page: 'home' },
            '',
            flowersHomeHref(),
          );
          setCurrentPageState('home');
          return;
        }

        if (e.state && e.state.page) {
          const resolved = resolveValidPage(e.state.page) || 'home';
          setCurrentPageState(resolved);
          if (resolved === 'home') {
            window.history.pushState(
              { unityteckSpa: 'storefront', page: 'home' },
              '',
              flowersHomeHref(),
            );
          }
          return;
        }
        const searchParams = new URLSearchParams(window.location.search);
        const pageParam = searchParams.get('page');
        const resolvedPage = resolveValidPage(pageParam);
        if (resolvedPage) {
          setCurrentPageState(resolvedPage);
          if (resolvedPage === 'home') {
            window.history.pushState(
              { unityteckSpa: 'storefront', page: 'home' },
              '',
              flowersHomeHref(),
            );
          }
          return;
        }

        const tabParam = searchParams.get('tab');
        const resolvedTab = resolveValidPage(tabParam);
        if (resolvedTab && resolvedTab !== 'storefront') {
          setCurrentPageState(resolvedTab);
          return;
        }

        if (path === '/cart') setCurrentPageState('cart');
        else if (path === '/checkout') setCurrentPageState('checkout');
        else if (path === '/crm' || path === '/profile' || path === '/account' || path === '/orders') setCurrentPageState('crm');
        else if (path === '/catalog' || path === '/shop') setCurrentPageState('catalog');
        else if (path === '/product') setCurrentPageState('product');
        else if (path === '/thankyou') setCurrentPageState('thankyou');
        else {
          setCurrentPageState('home');
          window.history.pushState(
            { unityteckSpa: 'storefront', page: 'home' },
            '',
            flowersHomeHref(),
          );
        }
      } catch {}
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Automatic UTM & Referrer Traffic Attribution Engine
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const utmSource = params.get('utm_source');
        const utmMedium = params.get('utm_medium');
        const utmCampaign = params.get('utm_campaign');
        const utmTerm = params.get('utm_term');
        const utmContent = params.get('utm_content');
        const ref = document.referrer || '';

        // If URL contains explicit UTM parameters, store them immediately
        if (utmSource || utmCampaign) {
          const attribution = {
            source: utmSource ? utmSource.toLowerCase() : 'direct',
            medium: utmMedium || 'cpc',
            campaign: utmCampaign || 'general',
            term: utmTerm || '',
            content: utmContent || '',
            referrer: ref,
            landingPage: window.location.pathname + window.location.search,
            capturedAt: new Date().toISOString(),
          };
          sessionStorage.setItem('selia_traffic_attribution', JSON.stringify(attribution));
          localStorage.setItem('selia_traffic_attribution', JSON.stringify(attribution));
        } else if (ref && !sessionStorage.getItem('selia_traffic_attribution')) {
          // Detect organic platform from document.referrer
          let autoSource = 'Direct / Organic';
          let autoMedium = 'referral';
          if (ref.includes('google.')) { autoSource = 'Google Search'; autoMedium = 'organic'; }
          else if (ref.includes('tiktok.')) { autoSource = 'TikTok'; autoMedium = 'social'; }
          else if (ref.includes('instagram.')) { autoSource = 'Instagram'; autoMedium = 'bio_link'; }
          else if (ref.includes('snapchat.')) { autoSource = 'Snapchat'; autoMedium = 'social'; }
          else if (ref.includes('whatsapp.') || ref.includes('api.whatsapp.')) { autoSource = 'WhatsApp'; autoMedium = 'chat'; }
          else if (ref.includes('facebook.') || ref.includes('fb.')) { autoSource = 'Facebook'; autoMedium = 'social'; }
          else if (ref.includes('twitter.') || ref.includes('t.co') || ref.includes('x.com')) { autoSource = 'X (Twitter)'; autoMedium = 'social'; }

          const attribution = {
            source: autoSource,
            medium: autoMedium,
            campaign: 'organic_discovery',
            referrer: ref,
            landingPage: window.location.pathname,
            capturedAt: new Date().toISOString(),
          };
          sessionStorage.setItem('selia_traffic_attribution', JSON.stringify(attribution));
        }
      }
    } catch {}
  }, []);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(() => products[0] || null);

  useEffect(() => {
    if (selectedProduct) {
      const updated = products.find((p) => p.id === selectedProduct.id);
      if (updated && (updated.image !== selectedProduct.image || updated.price !== selectedProduct.price || updated.name !== selectedProduct.name)) {
        setSelectedProduct(updated);
      }
    }
  }, [products]);

  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`mecca_gifts_wishlist_${activeStore?.id || '__no_store__'}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const stored = localStorage.getItem('mecca_gifts_customer_orders');
      if (stored) {
        return JSON.parse(stored) as Order[];
      }
    } catch {}
    return [];
  });
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [loyaltyPoints, setLoyaltyPoints] = useState<number>(() => {
    try {
      const stored = localStorage.getItem('mecca_gifts_customer_loyalty');
      if (stored) return Number(stored);
    } catch {}
    return 0;
  });
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => {
    try {
      const saved = localStorage.getItem(`mecca_gifts_addresses_${activeStore?.id || '__no_store__'}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [savedOccasions, setSavedOccasions] = useState<OccasionReminder[]>(() => {
    try {
      const saved = localStorage.getItem(`mecca_gifts_occasions_${activeStore?.id || '__no_store__'}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(`mecca_gifts_wishlist_${activeStore?.id || '__no_store__'}`, JSON.stringify(wishlist));
    } catch {}
  }, [wishlist, activeStore?.id]);

  useEffect(() => {
    try {
      localStorage.setItem(`mecca_gifts_addresses_${activeStore?.id || '__no_store__'}`, JSON.stringify(savedAddresses));
    } catch {}
  }, [savedAddresses, activeStore?.id]);

  useEffect(() => {
    try {
      localStorage.setItem(`mecca_gifts_occasions_${activeStore?.id || '__no_store__'}`, JSON.stringify(savedOccasions));
    } catch {}
  }, [savedOccasions, activeStore?.id]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  // ── Cart Intercept (1st Click Modal on Flowers Store) ─────────────────
  const [isCartInterceptOpen, setIsCartInterceptOpen] = useState<boolean>(false);
  const pendingAddToCartRef = React.useRef<{
    product: Product;
    quantity?: number;
    addons?: AddonOption[];
    cardMessage?: string;
    size?: string;
    variation?: {
      variationId?: string | null;
      selectedOptions?: Record<string, string>;
      unitPrice?: number;
    };
  } | null>(null);

  const [visitorId] = useState<string>(() => {
    try {
      let vid = localStorage.getItem('mecca_gifts_visitor_id');
      if (!vid) {
        vid = `vis-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
        localStorage.setItem('mecca_gifts_visitor_id', vid);
      }
      return vid;
    } catch {
      return `vis-${Date.now()}`;
    }
  });

  const [cartInterceptConfig, setCartInterceptConfig] = useState<CartInterceptConfig>({
    enabled: true,
    active_modal: 'loyalty',
    loyalty_points: 25,
    discount_percent: 10,
    coupon_code: isSouqTenant ? 'WELCOME10' : 'HADAYA10',
    title_en: "Don't Lose Your Points!",
    title_ar: 'لا تفوّت نقاطك الذهبية!',
    subtitle_en: 'Log in and earn 25 points on this cart.',
    subtitle_ar: 'سجّل دخولك الآن واكسب 25 نقطة إضافية على هذه السلة.',
    gift_title_en: 'Your Gift is Ready!',
    gift_title_ar: 'هديتك بانتظارك!',
    gift_subtitle_en: 'Log in now and get 10% OFF automatically applied to your cart.',
    gift_subtitle_ar: 'سجّل دخولك الآن واحصل على خصم 10% يطبق تلقائياً على سلتك.',
    save_cart_title_en: 'Save Your Cart?',
    save_cart_title_ar: 'هل ترغب بحفظ سلتك؟',
    save_cart_subtitle_en: "As a guest, your cart might be lost. Log in and we'll save it for you across any device.",
    save_cart_subtitle_ar: 'كزائر، قد تفقد سلتك عند إغلاق المتصفح. سجّل دخولك وسنحفظها لك عبر جميع أجهزتك.',
  });

  useEffect(() => {
    let isMounted = true;
    const targetStoreId = activeStore?.id || '__no_store__';
    const loadConfig = async () => {
      if (targetStoreId === 'store-coffee' || targetStoreId.includes('coffee')) {
        return;
      }
      try {
        const cfg = await fetchCartInterceptSettingsApi(targetStoreId);
        if (cfg && isMounted) {
          setCartInterceptConfig(cfg);
        }
      } catch {
        try {
          const raw = localStorage.getItem(`unityteck_cart_intercept_${targetStoreId}`);
          if (raw && isMounted) setCartInterceptConfig(JSON.parse(raw));
        } catch {}
      }
    };
    loadConfig();

    const handleUpdate = () => loadConfig();
    window.addEventListener('unityteck-cart-intercept-updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener('unityteck-cart-intercept-updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, [activeStore?.id]);

  // User auth state with instant 1-click Google Sign-In & persistent storage
  const [user, setUser] = useState<UserInfo>(() => {
    try {
      const stored = localStorage.getItem('mecca_gifts_customer_user');
      if (stored) {
        return JSON.parse(stored) as UserInfo;
      }
    } catch {}
    return {
      name: 'ضيف كريم',
      email: '',
      avatar: '',
      isLoggedIn: false
    };
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem(`mecca_gifts_cart_${activeStore?.id || '__no_store__'}`);
        if (saved) return JSON.parse(saved);
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(`mecca_gifts_cart_${activeStore?.id || '__no_store__'}`, JSON.stringify(cart));
      }
    } catch {}
  }, [cart, activeStore?.id]);

  useEffect(() => {
    if (currentPage !== 'checkout' || !activeStore?.id) return;
    const cartValue = cart.reduce((acc, item) => {
      const addonsTotal = (item.addons || []).reduce((aSum, a) => aSum + (Number(a.price) || 0), 0);
      const unit = Number(item.unitPrice ?? item.product?.price) || 0;
      return acc + (unit + addonsTotal) * (item.quantity || 1);
    }, 0);
    trackStorefrontEvent(activeStore.id, 'begin_checkout', {
      path: typeof location !== 'undefined' ? location.pathname : '/checkout',
      meta: {
        cart_items: cart.length,
        items_count: cart.reduce((n, i) => n + (i.quantity || 1), 0),
        cart_value: cartValue,
        cart_total: cartValue,
      },
    });
  }, [currentPage, activeStore?.id, cart.length]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const setPageSafe = (page: string) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loginWithGoogle = (customEmail?: string, customName?: string, customAvatar?: string, phone?: string, city?: string) => {
    const finalEmail = (customEmail || '').trim().toLowerCase();
    if (!finalEmail || !finalEmail.includes('@')) return;
    const finalName = (customName || '').trim() || finalEmail.split('@')[0];
    const finalAvatar = (customAvatar && customAvatar.trim()) || `https://ui-avatars.com/api/?name=${encodeURIComponent(finalName)}&background=102a1c&color=e6ca98&size=128`;
    
    const newUser: UserInfo = {
      name: finalName,
      email: finalEmail,
      phone: phone?.trim() || '',
      city: city?.trim() || '',
      avatar: finalAvatar,
      isLoggedIn: true
    };

    setUser(newUser);
    try {
      localStorage.setItem('mecca_gifts_customer_user', JSON.stringify(newUser));
    } catch {}

    // Apply pending intercept reward upon successful login
    try {
      const pendingReward = localStorage.getItem('mecca_pending_intercept_reward');
      if (pendingReward === 'loyalty') {
        const pts = cartInterceptConfig.loyalty_points || 25;
        setLoyaltyPoints((prev) => {
          const updated = prev + pts;
          try { localStorage.setItem('mecca_gifts_customer_loyalty', String(updated)); } catch {}
          return updated;
        });
        showToast(language === 'ar' ? `مرحباً بك ${finalName}! تم إضافة ${pts} نقطة ولاء إلى رصيدك 🪙` : `Welcome ${finalName}! ${pts} loyalty points credited!`);
      } else if (pendingReward === 'gift') {
        const code = cartInterceptConfig.coupon_code || (isSouqTenant ? 'WELCOME10' : 'HADAYA10');
        applyCouponCode(code);
        showToast(language === 'ar' ? `مرحباً بك ${finalName}! تم تطبيق كود الخصم (${code}) على سلتك 🎁` : `Welcome ${finalName}! Coupon (${code}) applied!`);
      } else if (pendingReward === 'save_cart') {
        showToast(language === 'ar' ? `مرحباً بك ${finalName}! تم حفظ ومزامنة سلتك في حسابك عبر أي جهاز 🛒` : `Welcome ${finalName}! Cart saved across your devices!`);
      } else {
        const storeWelcome = activeStore?.name || (isSouqTenant ? 'المتجر' : 'متجر هدايا مكة');
        showToast(language === 'ar' ? `مرحباً بك ${finalName} في ${storeWelcome} ✓` : `Welcome back ${finalName} ✓`);
      }
      localStorage.removeItem('mecca_pending_intercept_reward');
    } catch {
      const storeWelcome = activeStore?.name || (isSouqTenant ? 'المتجر' : 'متجر هدايا مكة');
      showToast(language === 'ar' ? `مرحباً بك ${finalName} في ${storeWelcome} ✓` : `Welcome back ${finalName} ✓`);
    }

    setIsAuthModalOpen(false);
  };

  useEffect(() => {
    const onReady = (event: Event) => {
      const detail = (event as CustomEvent<{ storeId?: string; email?: string; name?: string; phone?: string; city?: string }>).detail;
      if (!detail?.email || detail.storeId !== activeStore?.id) return;
      loginWithGoogle(detail.email, detail.name, undefined, detail.phone, detail.city);
    };
    window.addEventListener('unityteck-sf-customer-ready', onReady);
    return () => window.removeEventListener('unityteck-sf-customer-ready', onReady);
  }, [activeStore?.id]);

  const logout = () => {
    const guestUser: UserInfo = {
      name: 'ضيف كريم',
      email: '',
      avatar: '',
      isLoggedIn: false
    };
    setUser(guestUser);
    try {
      localStorage.removeItem('mecca_gifts_customer_user');
    } catch {}
    showToast(language === 'ar' ? 'تم تسجيل الخروج بنجاح' : 'Signed out successfully');
  };

  const directAddToCart = (
    product: Product,
    quantity: number = 1,
    addons: AddonOption[] = [],
    cardMessage?: string,
    size?: string,
    variation?: {
      variationId?: string | null;
      selectedOptions?: Record<string, string>;
      unitPrice?: number;
    },
  ) => {
    const variationId = variation?.variationId || null;
    const existingIndex = cart.findIndex(
      (item) =>
        item.productId === product.id &&
        item.selectedSize === size &&
        (item.variationId || null) === variationId
    );

    if (existingIndex > -1) {
      const updated = [...cart];
      updated[existingIndex].quantity += quantity;
      setCart(updated);
    } else {
      const newItem: CartItem = {
        id: `cart-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        productId: product.id,
        product,
        quantity,
        addons,
        cardMessage,
        selectedSize: size || 'الحجم الكلاسيكي',
        variationId,
        selectedOptions: variation?.selectedOptions,
        unitPrice: variation?.unitPrice ?? product.price,
      };
      setCart((prev) => [newItem, ...prev]);
    }

    if (activeStore?.id) {
      trackStorefrontEvent(activeStore.id, 'add_to_cart', {
        path: typeof location !== 'undefined' ? location.pathname : '/cart',
        meta: {
          product_id: product.id,
          product_name: product.nameAr || product.name || undefined,
          quantity,
        },
      });
    }

    setIsCartOpen(true);
    showToast(language === 'ar' ? 'تمت إضافة الهدية إلى السلة بنجاح' : 'Added to bag successfully');
  };

  const addToCart = (
    product: Product,
    quantity: number = 1,
    addons: AddonOption[] = [],
    cardMessage?: string,
    size?: string,
    variation?: {
      variationId?: string | null;
      selectedOptions?: Record<string, string>;
      unitPrice?: number;
    },
  ) => {
    const storeId = activeStore?.id || '__no_store__';
    const isFlowersStore =
      storeId === 'store-1' ||
      activeStore?.category?.includes('ورد') ||
      activeStore?.category?.includes('هدايا') ||
      activeStore?.category?.includes('gift') ||
      activeStore?.category?.includes('flower') ||
      window.location.pathname.startsWith('/flowers') ||
      window.location.pathname.startsWith('/hadaya');

    // Check if Cart Intercept is configured & active exclusively for Flowers store
    if (isFlowersStore && cartInterceptConfig.enabled && cartInterceptConfig.active_modal !== 'disabled') {
      const dismissKey = `mecca_cart_intercept_dismissed_${storeId}`;
      const isAlreadyDismissed = Boolean(
        localStorage.getItem(dismissKey) || sessionStorage.getItem(dismissKey)
      );

      if (!isAlreadyDismissed) {
        // 1ST CLICK: Trigger Cart Intercept Modal!
        pendingAddToCartRef.current = { product, quantity, addons, cardMessage, size, variation };
        setIsCartInterceptOpen(true);

        // Record impression in real backend tracking API (MySQL)
        trackCartInterceptActionApi(storeId, {
          visitor_id: visitorId,
          customer_id: user.isLoggedIn ? user.email : null,
          customer_name: user.isLoggedIn ? user.name : null,
          customer_email: user.isLoggedIn ? user.email : null,
          modal_type: cartInterceptConfig.active_modal as any,
          action: 'impression',
          product_id: product.id,
          product_name: product.name,
          product_price: product.price,
          product_image: product.image,
        }).catch(() => {});

        return; // Modal opens, direct add deferred
      }
    }

    // 2ND TIME (or once interacted/dismissed): Add directly to cart without modal!
    directAddToCart(product, quantity, addons, cardMessage, size, variation);
  };

  const handleCartInterceptPrimary = () => {
    const storeId = activeStore?.id || '__no_store__';
    const dismissKey = `mecca_cart_intercept_dismissed_${storeId}`;
    try {
      localStorage.setItem(dismissKey, 'true');
      sessionStorage.setItem(dismissKey, 'true');
    } catch {}

    // Add pending item to cart
    if (pendingAddToCartRef.current) {
      const { product, quantity, addons, cardMessage, size, variation } = pendingAddToCartRef.current;
      directAddToCart(product, quantity, addons, cardMessage, size, variation);
      pendingAddToCartRef.current = null;
    }

    const actionMap: Record<string, 'collect_points' | 'get_code' | 'save_cart'> = {
      loyalty: 'collect_points',
      gift: 'get_code',
      save_cart: 'save_cart',
    };
    const actionName = actionMap[cartInterceptConfig.active_modal] || 'collect_points';

    // Track conversion in real Hostinger MySQL backend
    trackCartInterceptActionApi(storeId, {
      visitor_id: visitorId,
      customer_id: user.isLoggedIn ? user.email : null,
      customer_name: user.isLoggedIn ? user.name : null,
      customer_email: user.isLoggedIn ? user.email : null,
      modal_type: cartInterceptConfig.active_modal as any,
      action: actionName,
      cart_items: cart,
    }).catch(() => {});

    setIsCartInterceptOpen(false);

    if (!user.isLoggedIn) {
      // Store pending reward so when user signs in, reward is credited
      try {
        localStorage.setItem('mecca_pending_intercept_reward', cartInterceptConfig.active_modal);
      } catch {}
      setIsAuthModalOpen(true);
    } else {
      // User is already logged in - apply benefit immediately!
      if (cartInterceptConfig.active_modal === 'loyalty') {
        const pts = cartInterceptConfig.loyalty_points || 25;
        setLoyaltyPoints((prev) => {
          const updated = prev + pts;
          try { localStorage.setItem('mecca_gifts_customer_loyalty', String(updated)); } catch {}
          return updated;
        });
        showToast(language === 'ar' ? `تم جمع ${pts} نقطة ولاء وإضافتها إلى حسابك بنجاح! 🪙` : `${pts} loyalty points collected!`);
      } else if (cartInterceptConfig.active_modal === 'gift') {
        const code = cartInterceptConfig.coupon_code || 'HADAYA10';
        applyCouponCode(code);
        showToast(language === 'ar' ? `تم تطبيق كود الخصم (${code}) على سلتك بنجاح! 🎁` : `Coupon (${code}) applied to cart!`);
      } else if (cartInterceptConfig.active_modal === 'save_cart') {
        showToast(language === 'ar' ? 'تم حفظ سلة مشترياتك في حسابك بنجاح! 🛒' : 'Cart saved across your devices!');
      }
    }
  };

  const handleCartInterceptSecondary = () => {
    const storeId = activeStore?.id || '__no_store__';
    const dismissKey = `mecca_cart_intercept_dismissed_${storeId}`;
    try {
      localStorage.setItem(dismissKey, 'true');
      sessionStorage.setItem(dismissKey, 'true');
    } catch {}

    if (pendingAddToCartRef.current) {
      const { product, quantity, addons, cardMessage, size, variation } = pendingAddToCartRef.current;
      directAddToCart(product, quantity, addons, cardMessage, size, variation);
      pendingAddToCartRef.current = null;
    }

    const actionName = cartInterceptConfig.active_modal === 'gift' ? 'later' : 'continue_as_guest';
    trackCartInterceptActionApi(storeId, {
      visitor_id: visitorId,
      customer_id: user.isLoggedIn ? user.email : null,
      customer_name: user.isLoggedIn ? user.name : null,
      customer_email: user.isLoggedIn ? user.email : null,
      modal_type: cartInterceptConfig.active_modal as any,
      action: actionName as any,
    }).catch(() => {});

    setIsCartInterceptOpen(false);
  };

  const handleCartInterceptClose = () => {
    const storeId = activeStore?.id || '__no_store__';
    const dismissKey = `mecca_cart_intercept_dismissed_${storeId}`;
    try {
      localStorage.setItem(dismissKey, 'true');
      sessionStorage.setItem(dismissKey, 'true');
    } catch {}

    if (pendingAddToCartRef.current) {
      const { product, quantity, addons, cardMessage, size, variation } = pendingAddToCartRef.current;
      directAddToCart(product, quantity, addons, cardMessage, size, variation);
      pendingAddToCartRef.current = null;
    }

    trackCartInterceptActionApi(storeId, {
      visitor_id: visitorId,
      customer_id: user.isLoggedIn ? user.email : null,
      customer_name: user.isLoggedIn ? user.name : null,
      customer_email: user.isLoggedIn ? user.email : null,
      modal_type: cartInterceptConfig.active_modal as any,
      action: 'dismissed',
    }).catch(() => {});

    setIsCartInterceptOpen(false);
  };

  const removeFromCart = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== cartItemId));
    showToast(language === 'ar' ? 'تم حذف العنصر من السلة' : 'Item removed from bag');
  };

  const updateQuantity = (cartItemId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(cartItemId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.id === cartItemId ? { ...item, quantity: newQuantity } : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      if (exists) {
        showToast(language === 'ar' ? 'تمت الإزالة من المفضلة' : 'Removed from wishlist');
        return prev.filter((id) => id !== productId);
      } else {
        showToast(language === 'ar' ? 'تمت الإضافة إلى المفضلة' : 'Added to wishlist');
        return [...prev, productId];
      }
    });
  };

  const isWishlisted = (productId: string) => wishlist.includes(productId);

  const navigateToProduct = (product: Product) => {
    setSelectedProduct(product);
    setCurrentPageState('product');
    try {
      if (typeof window !== 'undefined' && product?.id) {
        const url = new URL(window.location.href);
        const base = flowersStorefrontBasePath();
        url.pathname = joinStorefrontPath(base, 'product', product.id);
        url.searchParams.delete('page');
        url.searchParams.delete('product');
        url.searchParams.delete('productId');
        url.searchParams.delete('fullscreen');
        if (base !== '/') url.searchParams.delete('store');
        window.history.pushState(
          { unityteckSpa: 'storefront', page: 'product', product: product.id },
          '',
          `${url.pathname}${url.search}${url.hash}`,
        );
      }
    } catch {}
    if (activeStore?.id && product?.id) {
      trackStorefrontEvent(activeStore.id, 'product_view', {
        path: typeof location !== 'undefined' ? location.pathname : '/product',
        meta: {
          product_id: product.id,
          product_name: product.nameAr || product.name || undefined,
        },
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToCategory = (categoryName: string) => {
    setSelectedCategory(categoryName);
    setCurrentPage('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cartSubtotal = cart.reduce((acc, item) => {
    const addonsTotal = item.addons.reduce((aSum, a) => aSum + a.price, 0);
    return acc + (item.product.price + addonsTotal) * item.quantity;
  }, 0);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const methodShipping = useMemo(() => {
    const active = (currentShippingMethods || []).filter((m) => m.isActive !== false);
    if (!active.length) {
      return { fee: 0, threshold: null as number | null, hasConfig: false };
    }
    const freeMethod = active.find((m) => m.type === 'free');
    const thresholds = active
      .map((m) => m.freeShippingThreshold)
      .filter((t): t is number => typeof t === 'number' && Number.isFinite(t) && t > 0);
    const threshold = thresholds.length ? Math.min(...thresholds) : freeMethod ? 0 : null;
    if (freeMethod && (threshold == null || threshold <= 0)) {
      return { fee: 0, threshold: 0, hasConfig: true };
    }
    const ranked = [...active].sort((a, b) => (Number(a.baseRate) || 0) - (Number(b.baseRate) || 0));
    const best = ranked.find((m) => m.type === 'flat_rate') || ranked[0];
    const fee =
      best?.type === 'free'
        ? 0
        : Number.isFinite(Number(best?.baseRate))
          ? Math.max(0, Number(best?.baseRate))
          : 0;
    return { fee, threshold, hasConfig: true };
  }, [currentShippingMethods]);

  const [estimatedShippingFee, setEstimatedShippingFee] = useState<number | null>(null);
  const [estimatedIsFree, setEstimatedIsFree] = useState(false);
  const [estimatedThreshold, setEstimatedThreshold] = useState<number | null>(null);
  const [checkoutShippingCity, setCheckoutShippingCity] = useState('');

  useEffect(() => {
    if (!activeStore?.id || cartSubtotal <= 0 || cart.length === 0) {
      setEstimatedShippingFee(null);
      setEstimatedIsFree(false);
      setEstimatedThreshold(null);
      return;
    }
    let cancelled = false;
    const productIds = cart
      .map((i) => String(i.productId || i.product?.id || '').trim())
      .filter(Boolean);
    const quoteCity = checkoutShippingCity.trim() || 'مكة المكرمة';
    void calculateShippingRates(activeStore.id, {
      city: quoteCity,
      order_total: cartSubtotal,
      product_ids: productIds.length ? productIds : undefined,
    })
      .then((res) => {
        if (cancelled) return;
        const methods = Array.isArray(res?.available_methods) ? res.available_methods : [];
        let fee = Number(res?.calculated_shipping_fee);
        let isFree = Boolean(res?.is_free_shipping);
        const zoneRate = Number(res?.matched_zone?.rate);
        const paidMethods = methods.filter((m) => String(m?.type || '') !== 'free');
        const methodPool = paidMethods.length > 0 ? paidMethods : methods;
        if (methodPool.length > 0) {
          const best = [...methodPool].sort(
            (a, b) => (Number(a?.fee) || 0) - (Number(b?.fee) || 0),
          )[0];
          const methodFee = Number(best?.fee);
          if (res?.matched_zone && Number.isFinite(zoneRate) && zoneRate > 0) {
            fee = Math.max(zoneRate, Number.isFinite(methodFee) ? methodFee : 0);
          } else if (Number.isFinite(methodFee)) {
            fee = methodFee;
          }
          isFree = Boolean(best?.is_free) || (Number.isFinite(fee) && fee <= 0);
          const methodThreshold = best?.free_shipping_threshold ?? best?.freeShippingThreshold;
          if (methodThreshold != null && Number(methodThreshold) > 0) {
            setEstimatedThreshold(Number(methodThreshold));
          } else {
            const zoneThreshold =
              res?.matched_zone?.free_above ?? res?.matched_zone?.freeAbove ?? null;
            setEstimatedThreshold(
              zoneThreshold != null && Number(zoneThreshold) > 0 ? Number(zoneThreshold) : null,
            );
          }
        } else {
          const zoneThreshold =
            res?.matched_zone?.free_above ?? res?.matched_zone?.freeAbove ?? null;
          setEstimatedThreshold(
            zoneThreshold != null && Number(zoneThreshold) > 0 ? Number(zoneThreshold) : null,
          );
        }
        const hasZone =
          Boolean(res?.matched_zone) || methods.length > 0 || res?.fulfillment_hint === 'own_delivery';
        if (!Number.isFinite(fee) || !hasZone) {
          setEstimatedShippingFee(null);
          setEstimatedIsFree(false);
          return;
        }
        setEstimatedShippingFee(Math.max(0, Math.round(fee * 100) / 100));
        setEstimatedIsFree(Boolean(isFree) || fee <= 0);
      })
      .catch(() => {
        if (cancelled) return;
        setEstimatedShippingFee(null);
        setEstimatedIsFree(false);
        setEstimatedThreshold(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeStore?.id, cartSubtotal, cart, checkoutShippingCity]);

  const freeShippingThreshold =
    estimatedThreshold != null
      ? estimatedThreshold
      : methodShipping.threshold != null
        ? methodShipping.threshold
        : null;

  const shippingFee = useMemo(() => {
    if (freeShippingThreshold != null && freeShippingThreshold > 0 && cartSubtotal >= freeShippingThreshold) {
      return 0;
    }
    if (freeShippingThreshold === 0) return 0;
    if (estimatedShippingFee != null) {
      return estimatedIsFree ? 0 : estimatedShippingFee;
    }
    if (!methodShipping.hasConfig) return 0;
    if (freeShippingThreshold != null && cartSubtotal >= freeShippingThreshold) return 0;
    return methodShipping.fee;
  }, [
    cartSubtotal,
    estimatedIsFree,
    estimatedShippingFee,
    freeShippingThreshold,
    methodShipping.fee,
    methodShipping.hasConfig,
  ]);

  /** 0 = unlocked free; >0 = SAR remaining; -1 = no free-shipping rule configured. */
  const freeShippingRemaining =
    freeShippingThreshold != null && freeShippingThreshold > 0
      ? Math.max(0, freeShippingThreshold - cartSubtotal)
      : freeShippingThreshold === 0
        ? 0
        : -1;

  const [appliedCoupon, setAppliedCoupon] = useState<CouponItem | null>(null);

  const specialOfferLines = useMemo(
    () =>
      cart.map((item) => {
        const addonsTotal = (item.addons || []).reduce((aSum, a) => aSum + a.price, 0);
        const unit = item.unitPrice ?? item.product.price;
        return {
          productId: item.productId || item.product.id,
          lineTotal: (unit + addonsTotal) * item.quantity,
        };
      }),
    [cart],
  );
  const { discount: specialOfferDiscount } = useActiveSpecialOfferDiscount(
    activeStore?.id,
    specialOfferLines,
  );

  const appliedDiscount = useMemo(() => {
    let couponPart = 0;
    if (appliedCoupon && appliedCoupon.status === 'active') {
      if (!(appliedCoupon.minOrderValue && cartSubtotal < appliedCoupon.minOrderValue)) {
        if (appliedCoupon.discountType === 'percentage') {
          couponPart = Math.round(cartSubtotal * (appliedCoupon.discountValue / 100));
        } else {
          couponPart = Math.min(cartSubtotal, appliedCoupon.discountValue);
        }
      }
    }
    return Math.min(cartSubtotal, couponPart + specialOfferDiscount);
  }, [appliedCoupon, cartSubtotal, specialOfferDiscount]);

  const applyCouponCode = async (
    rawCode: string,
  ): Promise<{ success: boolean; message: string; discount: number }> => {
    if (!rawCode || !rawCode.trim()) {
      return {
        success: false,
        message: language === 'ar' ? 'يرجى كتابة كود الخصم' : 'Please enter a coupon code',
        discount: 0,
      };
    }
    const cleanCode = rawCode.trim().toUpperCase().replace(/\s+/g, '');

    if (activeStore?.id) {
      try {
        const { validateStorefrontCoupon } = await import('../../../api/tenantApi');
        const apiRes = await validateStorefrontCoupon(activeStore.id, cleanCode, cartSubtotal);
        if (apiRes.valid && apiRes.coupon) {
          setAppliedCoupon(apiRes.coupon);
          const disc =
            apiRes.discount ||
            (apiRes.coupon.discountType === 'percentage'
              ? Math.round(cartSubtotal * (apiRes.coupon.discountValue / 100))
              : Math.min(cartSubtotal, apiRes.coupon.discountValue));
          return {
            success: true,
            message:
              language === 'ar'
                ? `تم تطبيق الكوبون "${apiRes.coupon.code}" وحصلت على خصم ${disc} ⃁`
                : `Coupon "${apiRes.coupon.code}" applied! You saved ${disc} ⃁`,
            discount: disc,
          };
        }
        if (apiRes.message && !/invalid/i.test(apiRes.message)) {
          return {
            success: false,
            message:
              language === 'ar'
                ? apiRes.message.includes('expired')
                  ? 'انتهت صلاحية هذا الكود'
                  : apiRes.message.includes('limit')
                    ? 'وصل الكوبون للحد الأقصى من الاستخدام'
                    : apiRes.message.includes('Minimum')
                      ? `الحد الأدنى لتطبيق هذا الكوبون غير مكتمل`
                      : 'هذا الكود غير نشط أو منتهي الصلاحية'
                : apiRes.message,
            discount: 0,
          };
        }
      } catch {
        /* fall through to tenant coupons */
      }
    }

    const found = (currentCoupons || []).find((c) => c.code.toUpperCase() === cleanCode);

    if (!found) {
      return {
        success: false,
        message: language === 'ar' ? `كود الخصم "${cleanCode}" غير صحيح أو غير متوفر` : `Coupon "${cleanCode}" is invalid`,
        discount: 0,
      };
    }

    if (found.status !== 'active') {
      return {
        success: false,
        message: language === 'ar' ? 'هذا الكود غير نشط أو منتهي الصلاحية' : 'This coupon is expired or inactive',
        discount: 0,
      };
    }

    if (found.validUntil) {
      const today = new Date().toISOString().split('T')[0];
      if (today > found.validUntil) {
        return {
          success: false,
          message: language === 'ar' ? 'انتهت صلاحية هذا الكود' : 'This coupon has expired',
          discount: 0,
        };
      }
    }

    if (found.maxUsage && (found.usageCount || 0) >= found.maxUsage) {
      return {
        success: false,
        message: language === 'ar' ? 'وصل الكوبون للحد الأقصى من الاستخدام' : 'Coupon reached maximum usage limit',
        discount: 0,
      };
    }

    if (found.minOrderValue && cartSubtotal < found.minOrderValue) {
      return {
        success: false,
        message:
          language === 'ar'
            ? `الحد الأدنى لتطبيق هذا الكوبون هو ${found.minOrderValue} ⃁ (سلتك الحالية: ${cartSubtotal} ⃁)`
            : `Minimum order for this coupon is ${found.minOrderValue} ⃁ (Current: ${cartSubtotal} ⃁)`,
        discount: 0,
      };
    }

    setAppliedCoupon(found);
    const disc =
      found.discountType === 'percentage'
        ? Math.round(cartSubtotal * (found.discountValue / 100))
        : Math.min(cartSubtotal, found.discountValue);

    return {
      success: true,
      message:
        language === 'ar'
          ? `تم تطبيق الكوبون "${found.code}" وحصلت على خصم ${disc} ⃁`
          : `Coupon "${found.code}" applied! You saved ${disc} ⃁`,
      discount: disc,
    };
  };

  const removeAppliedCoupon = () => {
    setAppliedCoupon(null);
  };

  const placeOrder = (orderInfo: Partial<Order>): Order => {
    const shipping =
      typeof orderInfo.shipping === 'number' && Number.isFinite(orderInfo.shipping)
        ? Math.max(0, orderInfo.shipping)
        : shippingFee;
    const discount = orderInfo.discount !== undefined ? orderInfo.discount : appliedDiscount;
    const finalTotal = Math.max(0, cartSubtotal + shipping - discount);

    const newOrder: Order = {
      orderId: `HDY-${Math.floor(10000 + Math.random() * 90000)}`,
      date: new Date().toISOString().split('T')[0],
      items: [...cart],
      subtotal: cartSubtotal,
      shipping,
      discount,
      total: finalTotal,
      status: 'confirmed',
      recipientName: orderInfo.recipientName || 'المستلم الكريم',
      recipientPhone: orderInfo.recipientPhone || '+966 50 000 0000',
      city: orderInfo.city || 'مكة المكرمة',
      address: orderInfo.address || 'حي العوالي، مكة المكرمة',
      deliveryDate: orderInfo.deliveryDate || 'اليوم',
      deliveryTimeSlot: orderInfo.deliveryTimeSlot || 'توصيل عاجل خلال ساعة',
      isAnonymousSender: !!orderInfo.isAnonymousSender,
      paymentMethod: orderInfo.paymentMethod || 'مدى (Mada)',
      cardMessage: orderInfo.cardMessage
    };

    const updatedOrders = [newOrder, ...orders];
    setOrders(updatedOrders);
    try {
      localStorage.setItem('mecca_gifts_customer_orders', JSON.stringify(updatedOrders));
      const newPoints = loyaltyPoints;
      setLoyaltyPoints(newPoints);
      localStorage.setItem('mecca_gifts_customer_loyalty', String(newPoints));
    } catch {}
    setLastOrder(newOrder);

    if (tenantAddOrder && activeStore?.id) {
      // Prefer live UTM capture (unityteck_traffic_attribution) — never stale selia_* keys
      const traffic = readTrafficSource();
      const orderSource = traffic.source || 'Direct';
      const attributionDetails = {
        source: traffic.source,
        details: traffic.details,
        medium: traffic.medium,
        campaign: traffic.campaign,
        utmTerm: traffic.utmTerm,
        utmContent: traffic.utmContent,
      };

      const lineItems = newOrder.items.map((i) => {
        const unit = i.unitPrice != null && Number.isFinite(Number(i.unitPrice))
          ? Number(i.unitPrice)
          : Number(i.product.price) || 0;
        const optBits = i.selectedOptions
          ? Object.entries(i.selectedOptions)
              .filter(([, v]) => v != null && String(v).trim() !== '')
              .map(([k, v]) => `${k}: ${v}`)
              .join(', ')
          : '';
        const lineName = optBits ? `${i.product.name} (${optBits})` : i.product.name;
        const pAny = i.product as {
          sku?: string;
          brand?: string;
          category?: string;
          image?: string;
        };
        return {
          id: i.productId,
          name: lineName,
          quantity: i.quantity,
          price: unit,
          variationId: i.variationId || null,
          selectedOptions: i.selectedOptions || null,
          sku: pAny.sku || '',
          brand: pAny.brand || null,
          category: pAny.category || null,
          image: pAny.image,
          total: unit * i.quantity,
        };
      });

      const storefrontPayload = {
        customerName: newOrder.recipientName,
        customerPhone: newOrder.recipientPhone,
        customerEmail: user?.email || undefined,
        total: newOrder.total,
        deliveryLocation: `${newOrder.city}, ${newOrder.address}`,
        status: 'pending',
        paymentMethod: newOrder.paymentMethod,
        paymentStatus: 'pending',
        source: orderSource,
        medium: traffic.medium || undefined,
        campaign: traffic.campaign || undefined,
        utmTerm: traffic.utmTerm || undefined,
        utmContent: traffic.utmContent || undefined,
        sourceDetails: traffic.details || orderSource,
        shippingFee: shipping,
        items: lineItems.map((i) => ({
          id: i.id,
          name: i.name,
          quantity: i.quantity,
          price: i.price,
          variationId: i.variationId,
          selectedOptions: i.selectedOptions || undefined,
          sku: i.sku || undefined,
          brand: i.brand || undefined,
          category: i.category || undefined,
          imageUrl: i.image || undefined,
        })),
      };

      void submitPublicStorefrontOrder(activeStore.id, storefrontPayload, {
        syncOrderFromApi,
        addOrder: tenantAddOrder,
        toAddOrderPayload: () =>
          ({
            customerName: newOrder.recipientName,
            customerPhone: newOrder.recipientPhone,
            customerEmail: user?.email || undefined,
            customerAvatar: 'VIP',
            itemsCount: newOrder.items.length,
            itemsSummary: lineItems.map((i) => i.name).join(', '),
            items: lineItems.map((i) => ({
              id: i.id,
              name: i.name,
              sku: i.sku,
              price: i.price,
              quantity: i.quantity,
              total: i.total,
              image: i.image,
              variationId: i.variationId || undefined,
              selectedOptions: i.selectedOptions || undefined,
            })),
            subtotal: newOrder.subtotal,
            discountAmount: newOrder.discount,
            shippingFee: newOrder.shipping,
            tax: Math.round(newOrder.total * 0.15),
            total: newOrder.total,
            source: orderSource,
            deliveryLocation: `${newOrder.city}, ${newOrder.address}`,
            status: 'pending',
            paymentMethod: newOrder.paymentMethod,
            paymentStatus: 'Pending',
            customerNotes: newOrder.cardMessage,
            attribution: attributionDetails,
          }) as any,
      }).catch((err) => console.error('Tenant order sync failed:', err));
    }

    clearCart();
    setShowInvoiceModal(true); // Open official alert popup invoice
    setCurrentPage('thankyou');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return newOrder;
  };

  const cancelOrderRequest = (orderId: string, reason?: string) => {
    const updated = orders.map((o) => {
      const isMatch = o.orderId === orderId || o.orderId === `#${orderId}` || `#${o.orderId}` === orderId;
      if (isMatch) {
        return {
          ...o,
          status: 'cancellation_requested' as const,
          cancelReason: reason || 'طلب إلغاء من العميل',
          cancelRequestedAt: new Date().toISOString(),
          refundStatus: 'pending' as const,
        };
      }
      return o;
    });

    setOrders(updated);
    try {
      localStorage.setItem('mecca_gifts_customer_orders', JSON.stringify(updated));
    } catch {}

    // Sync to dashboard orders so Admin sees it immediately
    if (activeStore?.id) {
      try {
        const cleanId = orderId.replace(/^#/, '');
        const found = currentOrders?.find(
          (co) => co.orderNumber.replace(/^#/, '') === cleanId || co.id === cleanId
        );
        if (found) {
          updateOrderStatus(found.id, 'cancellation_requested' as any, activeStore.id);
          updateOrder(
            found.id,
            {
              status: 'cancellation_requested' as any,
              refundStatus: 'pending',
              cancelReason: reason || 'طلب إلغاء من العميل واسترداد المبلغ',
              cancelRequestedAt: new Date().toISOString(),
            },
            activeStore.id
          );
        }
      } catch (err) {
        console.warn('Sync cancel request error:', err);
      }
    }

    showToast(
      language === 'ar'
        ? 'تم إرسال طلب إلغاء الطلب للإدارة للمراجعة والموافقة على استرداد المبلغ ⏳'
        : 'Order cancellation & refund request submitted to admin for approval ⏳'
    );
  };

  const addOccasion = (item: Omit<OccasionReminder, 'id'>) => {
    const newOccasion: OccasionReminder = {
      ...item,
      id: `occ-${Date.now()}`
    };
    setSavedOccasions((prev) => [...prev, newOccasion]);
    showToast(language === 'ar' ? 'تم حفظ المناسبة بنجاح' : 'Occasion saved successfully');
  };

  const removeOccasion = (id: string) => {
    setSavedOccasions((prev) => prev.filter((item) => item.id !== id));
    showToast(language === 'ar' ? 'تم حذف المناسبة' : 'Occasion deleted');
  };

  const addAddress = (addr: Omit<SavedAddress, 'id'>) => {
    const newAddress: SavedAddress = {
      ...addr,
      id: `addr-${Date.now()}`
    };
    setSavedAddresses((prev) => [...prev, newAddress]);
    showToast(language === 'ar' ? 'تم إضافة العنوان بنجاح' : 'Address added successfully');
  };

  const removeAddress = (id: string) => {
    setSavedAddresses((prev) => prev.filter((addr) => addr.id !== id));
    showToast(language === 'ar' ? 'تم حذف العنوان' : 'Address deleted');
  };

  return (
    <AppContext.Provider
      value={{
        products,
        language,
        setLanguage,
        currentPage,
        setCurrentPage: setPageSafe,
        selectedCategory,
        setSelectedCategory,
        selectedProduct,
        setSelectedProduct,
        cart,
        isCartOpen,
        setIsCartOpen,
        wishlist,
        orders,
        lastOrder,
        loyaltyPoints,
        savedAddresses,
        savedOccasions,
        toastMessage,
        user,
        loginWithGoogle,
        logout,
        showInvoiceModal,
        setShowInvoiceModal,
        isAuthModalOpen,
        setIsAuthModalOpen,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        toggleWishlist,
        isWishlisted,
        navigateToProduct,
        navigateToCategory,
        placeOrder,
        cancelOrderRequest,
        addOccasion,
        removeOccasion,
        addAddress,
        removeAddress,
        cartSubtotal,
        cartCount,
        shippingFee,
        setCheckoutShippingCity,
        freeShippingThreshold,
        freeShippingRemaining,
        appliedCoupon,
        appliedDiscount,
        applyCouponCode,
        removeAppliedCoupon,
        builderDevice,
        setBuilderDevice,
        isCartInterceptOpen,
        setIsCartInterceptOpen,
        cartInterceptConfig,
        handleCartInterceptPrimary,
        handleCartInterceptSecondary,
        handleCartInterceptClose,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

const DEFAULT_FALLBACK_APP_CONTEXT: AppContextType = {
  products: [],
  language: 'ar',
  setLanguage: () => {},
  currentPage: 'home',
  setCurrentPage: () => {},
  selectedCategory: null,
  setSelectedCategory: () => {},
  selectedProduct: null,
  setSelectedProduct: () => {},
  cart: [],
  isCartOpen: false,
  setIsCartOpen: () => {},
  wishlist: [],
  orders: [],
  lastOrder: null,
  loyaltyPoints: 0,
  savedAddresses: [],
  savedOccasions: [],
  toastMessage: null,
  user: {
    name: 'عميل مكة المكرمة',
    email: 'client@giftshop-sa.com',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    isLoggedIn: false,
  },
  loginWithGoogle: () => {},
  logout: () => {},
  showInvoiceModal: false,
  setShowInvoiceModal: () => {},
  isAuthModalOpen: false,
  setIsAuthModalOpen: () => {},
  addToCart: () => {},
  removeFromCart: () => {},
  updateQuantity: () => {},
  clearCart: () => {},
  toggleWishlist: () => {},
  isWishlisted: () => false,
  navigateToProduct: () => {},
  navigateToCategory: () => {},
  placeOrder: () => ({} as Order),
  cancelOrderRequest: () => {},
  addOccasion: () => {},
  removeOccasion: () => {},
  addAddress: () => {},
  removeAddress: () => {},
  cartSubtotal: 0,
  cartCount: 0,
  shippingFee: 0,
  setCheckoutShippingCity: () => {},
  freeShippingThreshold: null,
  freeShippingRemaining: -1,
  appliedCoupon: null,
  appliedDiscount: 0,
  applyCouponCode: async () => ({ success: false, message: '', discount: 0 }),
  removeAppliedCoupon: () => {},
  builderDevice: 'desktop',
  setBuilderDevice: () => {},
  isCartInterceptOpen: false,
  setIsCartInterceptOpen: () => {},
  cartInterceptConfig: {
    enabled: true,
    active_modal: 'loyalty',
    loyalty_points: 25,
    discount_percent: 10,
    coupon_code: 'HADAYA10',
    title_en: "Don't Lose Your Points!",
    title_ar: 'لا تفوّت نقاطك الذهبية!',
    subtitle_en: 'Log in and earn 25 points on this cart.',
    subtitle_ar: 'سجّل دخولك الآن واكسب 25 نقطة إضافية على هذه السلة.',
  },
  handleCartInterceptPrimary: () => {},
  handleCartInterceptSecondary: () => {},
  handleCartInterceptClose: () => {},
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    return DEFAULT_FALLBACK_APP_CONTEXT;
  }
  return context;
};

