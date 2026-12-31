import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { readSfToken } from '../../../auth/sfCustomerSession';
import { signOutStorefrontCustomer } from '../../../auth/storefrontOtp';
import { Product, CartItem, ProductColor, StorageOption, WarrantyOption, BundleOption, CustomCornerOrderSpecs } from '../types';
import type { CartFulfillmentChoice } from '../cartFulfillment';
import { PRODUCTS } from '../data/products';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useTenant } from '../../../context/TenantContext';
import type { CouponItem } from '../../../types';
import { fromApiPricing } from '../../../utils/productPricing';
import { effectiveProductPricing } from '../../../utils/productSaleSchedule';
import { customFieldIsFillable, normalizeCustomFieldType } from '../../../utils/customFieldTypes';
import {
  isLearnMoreSectionField,
  isLearnMoreSpecField,
  isPurchaseCustomField,
  specsFromLearnMoreFields,
} from '../../../utils/coffeeLearnMoreFields';
import { seedExistingCommerce } from '../../../utils/existingProductCommerce';
import { buildGeneratedVariants } from '../../../utils/productVariants';
import { trackStorefrontEvent } from '../../../utils/storefrontAnalytics';
import { useActiveSpecialOfferDiscount } from '../../../hooks/useActiveSpecialOfferDiscount';
import { fetchProduct } from '../../../api/tenantApi';

import { FlyingCartOverlay, FlyingCartItem } from '../components/FlyingCartOverlay';
import { readStoreIdentity, type StoreIdentitySettings } from '../../settings/storeIdentity';
import {
  isAdminChromePath,
  isSpaState,
  isStorefrontPath,
  dedupeProductQueryFromPath,
  spaPushOrReplace,
  storefrontHomeHref,
  trapSpaHomeIfEscaped,
} from '../../../utils/spaNavigationGuard';
import {
  joinStorefrontPath,
  storefrontMountPath,
} from '../../../utils/storefrontLinks';

/** Minimal theme product from API row (deep-link / group child). */
import { cleanImageUrl } from '../../../utils/imageFallback';

function mapGalleryUrls(dp: any, primary: string): string[] {
  const raw = [
    ...(primary ? [primary] : []),
    ...((dp.galleryUrls || dp.gallery_urls || []) as string[]).filter(
      (u: string) => u && u !== primary,
    ),
  ];
  const cleaned = raw.map((u) => cleanImageUrl(u)).filter(Boolean);
  return Array.from(new Set(cleaned));
}

function mapApiProductToTheme(dp: any): Product {
  const rawPrimary =
    dp.image ||
    dp.imageUrl ||
    (dp.galleryUrls && dp.galleryUrls[0]) ||
    (dp.gallery_urls && dp.gallery_urls[0]) ||
    '';
  const primaryImg = rawPrimary ? cleanImageUrl(rawPrimary) : '';
  const listPrice = mergeListPricing(dp);
  const kids = Array.isArray(dp.groupChildren)
    ? dp.groupChildren
    : Array.isArray(dp.group_children)
      ? dp.group_children
      : [];
  return {
    id: String(dp.id || ''),
    sku: dp.sku,
    brand: dp.brand,
    name: dp.name || '',
    nameAr: dp.nameAr || dp.name_ar || dp.name || '',
    tagline: dp.subtitle || '',
    taglineAr: dp.subtitleAr || '',
    category: (dp.category as any) || '',
    categoryAr: dp.categoryAr || dp.category_ar,
    stock: typeof dp.stock === 'number' ? dp.stock : undefined,
    basePrice: listPrice.basePrice || Number(dp.price) || 0,
    originalPrice: listPrice.originalPrice,
    saleActive: listPrice.saleActive,
    price: listPrice.price,
    discountedPrice: listPrice.discountedPrice,
    reviewCount: dp.reviewsCount || dp.reviews_count || 0,
    rating: dp.rating || 0,
    colors: [],
    storageOptions: [],
    specs: Array.isArray(dp.specs) ? dp.specs : [],
    images: mapGalleryUrls(dp, primaryImg),
    overview: dp.description || '',
    overviewAr: dp.descriptionAr || dp.description_ar || '',
    productOptions: Array.isArray(dp.productOptions) ? dp.productOptions : [],
    variations: Array.isArray(dp.variations) ? dp.variations : [],
    conditionalRules: Array.isArray(dp.conditionalRules) ? dp.conditionalRules : [],
    customFields: Array.isArray(dp.customFields)
      ? dp.customFields
      : Array.isArray(dp.custom_fields)
        ? dp.custom_fields
        : [],
    productType: dp.productType || dp.product_type,
    isGrouped: Boolean(
      dp.isGrouped ||
        dp.is_grouped ||
        String(dp.productType || dp.product_type || '').toLowerCase() === 'grouped',
    ),
    purchasable:
      dp.purchasable === false ||
      dp.isGrouped === true ||
      dp.is_grouped === true ||
      String(dp.productType || dp.product_type || '').toLowerCase() === 'grouped'
        ? false
        : true,
    groupChildren: kids.length
      ? kids.map((child: any) => mapApiProductToTheme(child))
      : undefined,
    shippingMode: (() => {
      const m = String(dp.shippingMode || dp.shipping_mode || '').toLowerCase();
      if (m === 'own_delivery' || m === 'shipping_company' || m === 'store_default') return m;
      return null;
    })(),
    allowOwnDelivery:
      dp.allowOwnDelivery === undefined && dp.allow_own_delivery === undefined
        ? true
        : Boolean(dp.allowOwnDelivery ?? dp.allow_own_delivery),
    allowShippingCompany:
      dp.allowShippingCompany === undefined && dp.allow_shipping_company === undefined
        ? true
        : Boolean(dp.allowShippingCompany ?? dp.allow_shipping_company),
    shippingPaymentOptions: Array.isArray(dp.shippingPaymentOptions)
      ? dp.shippingPaymentOptions
      : Array.isArray(dp.shipping_payment_options)
        ? dp.shipping_payment_options
        : null,
  } as Product;
}

function optionRows(opt: any): any[] {
  if (!opt || !Array.isArray(opt.values)) return [];
  return opt.values.filter((v: any) => (typeof v === 'string' ? v : v?.selected !== false && v?.label));
}

function learnMoreBits(dp: any, image: string) {
  const rawFields = Array.isArray(dp.customFields)
    ? dp.customFields
    : Array.isArray(dp.custom_fields)
      ? dp.custom_fields
      : [];
  const fields = rawFields.filter((f: any) => !f?.hidden);
  const parts = fields
    .filter((f: any) => isLearnMoreSectionField(f))
    .map((f: any, i: number) => {
      const titleEn = String(f.name || 'Details');
      const titleAr = String(f.nameAr || f.name || 'التفاصيل');
      return {
        id: String(f.id || `cf-${i}`),
        tagEn: titleEn,
        tagAr: titleAr,
        titleEn,
        titleAr,
        descriptionEn: String(f.contentEn || f.description || f.value || ''),
        descriptionAr: String(f.contentAr || f.description || f.value || ''),
        image: String(f.imageUrl || image),
      };
    });
  const specs = specsFromLearnMoreFields(fields);
  const video = String(dp.videoUrl || fields.find((f: any) => f.videoUrl)?.videoUrl || '');
  const opts = (Array.isArray(dp.productOptions) ? dp.productOptions : []).filter((o: any) => o?.visible !== false);
  const colorOpt = opts.find((o: any) => String(o.type || '').toLowerCase() === 'color');
  const editionOpt = opts.find((o: any) => o !== colorOpt && String(o.type || '').toLowerCase() !== 'image');
  const saleOf = (v: any): number | null => {
    if (!v || typeof v !== 'object') return null;
    if (v.salePrice != null && v.salePrice !== '') return Number(v.salePrice);
    if (v.price != null && v.price !== '') return Number(v.price);
    return null;
  };
  const colorRows = colorOpt ? optionRows(colorOpt) : [];
  const editionRows = editionOpt ? optionRows(editionOpt) : [];
  const colors = colorOpt
    ? colorRows.map((v: any) => {
        const label = typeof v === 'string' ? v : v.label;
        const sale = saleOf(v);
        const labelAr = typeof v === 'object' && v.labelAr ? String(v.labelAr) : label;
        return {
          name: label,
          nameAr: labelAr,
          hex: (typeof v === 'object' && v.colorHex) || '#1c1917',
          image: (typeof v === 'object' && v.imageUrl) || image,
          priceDelta: sale != null ? sale : 0,
        };
      })
    : null;
  const storage = editionOpt
    ? editionRows.map((v: any) => {
        const label = typeof v === 'string' ? v : v.label;
        const sale = saleOf(v);
        const labelAr = typeof v === 'object' && v.labelAr ? String(v.labelAr) : label;
        return {
          capacity: label,
          capacityAr: labelAr,
          ram: '',
          ramAr: '',
          priceDelta: sale != null ? sale : 0,
        };
      })
    : null;
  const purchaseFields = fields.filter(
    (f: any) =>
      isPurchaseCustomField(f) &&
      customFieldIsFillable(f?.type) &&
      normalizeCustomFieldType(f?.type) !== 'Content' &&
      !isLearnMoreSpecField(f),
  );
  return { purchaseFields, parts, specs, video, colors, storage };
}

function mergeListPricing(dp: any) {
  const discounted = Number(dp.discountedPrice ?? dp.discounted_price ?? 0) || 0;
  const listed = Number(dp.price) || 0;
  // Mapped dashboard rows keep compare-at in price and the sale in discountedPrice.
  const apiSell = discounted > 0 && discounted < listed ? discounted : listed;
  const compare =
    dp.originalPrice ??
    dp.original_price ??
    (discounted > 0 && discounted < listed ? listed : null);
  const shaped = fromApiPricing(apiSell, compare);
  const eff = effectiveProductPricing({
    price: shaped.price,
    discountedPrice: shaped.discountedPrice,
    originalPrice: shaped.originalPrice,
    discountStartAt: dp.discountStartAt ?? dp.discount_start_at ?? null,
    discountEndAt: dp.discountEndAt ?? dp.discount_end_at ?? null,
  });
  return {
    basePrice: eff.price,
    originalPrice: eff.compareAt ?? undefined,
    saleActive: eff.saleActive,
    price: shaped.price,
    discountedPrice: eff.saleActive ? shaped.discountedPrice : 0,
  };
}

/** SEO / short paths: `/product/{id}`, `/buy/{id}` (also under `/coffee` or `/public_html`). */
function productIdFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  const path = String(window.location.pathname || '').replace(/\/$/, '') || '/';
  const m = path.match(/(?:^|\/)(?:product|buy)\/([^/]+)$/i);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]).trim() || null;
  } catch {
    return String(m[1] || '').trim() || null;
  }
}

function productIdFromQuery(): string | null {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  const id = (q.get('product') || q.get('productId') || q.get('pid') || '').trim();
  return id || productIdFromPath();
}

function pathLooksLikeBuy(): boolean {
  if (typeof window === 'undefined') return false;
  const path = String(window.location.pathname || '').replace(/\/$/, '') || '/';
  return /(?:^|\/)buy\/[^/]+$/i.test(path);
}

function pathLooksLikeProductDetail(): boolean {
  if (typeof window === 'undefined') return false;
  const path = String(window.location.pathname || '').replace(/\/$/, '') || '/';
  return /(?:^|\/)product\/[^/]+$/i.test(path);
}

/** Storefront root (`/` custom domain, `/coffee` on shared central host). */
function coffeeStorefrontBasePath(): string {
  if (typeof window === 'undefined') return '/';
  const path = String(window.location.pathname || '').replace(/\/$/, '') || '/';
  if (/^\/coffee(\/|$)/i.test(path)) return '/coffee';
  if (/^\/public_html(\/|$)/i.test(path)) return '/public_html';
  try {
    const store =
      new URLSearchParams(window.location.search).get('store') ||
      new URLSearchParams(window.location.search).get('storeId') ||
      '';
    const mount = storefrontMountPath(store);
    if (mount) return mount;
  } catch {
    /* ignore */
  }
  return '/';
}

/** Strip share-noise query keys when path already encodes store + product. */
function stripStorefrontShareNoise(url: URL, basePath: string): void {
  url.searchParams.delete('page');
  url.searchParams.delete('product');
  url.searchParams.delete('productId');
  url.searchParams.delete('pid');
  url.searchParams.delete('fullscreen');
  if (basePath !== '/') {
    url.searchParams.delete('store');
    url.searchParams.delete('storeId');
    url.searchParams.delete('demo');
  }
}

function routeFromPreviewQuery(): RouteType {
  if (typeof window === 'undefined') return 'home';
  const path = String(window.location.pathname || '').replace(/\/$/, '') || '/';
  if (pathLooksLikeBuy()) return 'product-buy';
  if (pathLooksLikeProductDetail()) return 'product-detail';
  if (/\/products(\/|$)/i.test(path) || /\/catalog(\/|$)/i.test(path) || /\/shop(\/|$)/i.test(path)) {
    return 'products';
  }
  if (/\/cart$/i.test(path)) return 'cart';
  if (/\/checkout$/i.test(path)) return 'checkout';
  if (/\/(profile|account|crm|orders)$/i.test(path)) return 'profile';
  if (/\/thankyou$/i.test(path)) return 'thankyou';

  const params = new URLSearchParams(window.location.search);
  const p = (params.get('page') || '').toLowerCase().trim();
  const hasProduct = !!productIdFromQuery();
  // Path `/product/{id}` already handled; query-only legacy deep links
  if (!p && hasProduct) return 'product-detail';
  if (!p) return 'home';
  if (p === 'catalog' || p === 'products' || p === 'shop') return 'products';
  if (p === 'product-buy' || p === 'buy' || p === 'buynow') return 'product-buy';
  if (p === 'product' || p === 'product-detail' || p === 'learn-more' || p === 'detail') return 'product-detail';
  if (p === 'custom-order' || p === 'customorder' || p === 'builder') return 'custom-order';
  if (p === 'profile' || p === 'login' || p === 'account' || p === 'crm') return 'profile';
  const known: RouteType[] = [
    'home', 'products', 'product-detail', 'product-buy', 'custom-order', 'cart', 'checkout',
    'profile', 'reviews', 'thankyou', 'privacy', 'return', 'terms', 'shipping', 'warranty',
    'locator', 'track-order', 'about', 'contact', 'faq', 'page',
  ];
  return known.includes(p as RouteType) ? (p as RouteType) : 'page';
}

export type RouteType =
  | 'home'
  | 'products'
  | 'product-detail'
  | 'product-buy'
  | 'custom-order'
  | 'cart'
  | 'checkout'
  | 'profile'
  | 'reviews'
  | 'thankyou'
  | 'privacy'
  | 'return'
  | 'terms'
  | 'shipping'
  | 'warranty'
  | 'locator'
  | 'track-order'
  | 'about'
  | 'contact'
  | 'faq'
  | 'page';

export interface OrderItemRecord {
  id: string;
  orderNumber: string;
  date: string;
  items: CartItem[];
  total: number;
  /** Real store shipping fee charged on this order (0 = free for this order only). */
  shippingFee?: number;
  paymentMethod: string;
  shippingMethodLabel?: string;
  customerEmail?: string;
  customerNotes?: string;
  shippingAddress: {
    name: string;
    phone: string;
    city: string;
    district: string;
    street: string;
  };
  status: string;
}

export interface UserState {
  isLoggedIn: boolean;
  name: string;
  email: string;
  phone?: string;
  city?: string;
  points: number;
  orders: OrderItemRecord[];
}

interface CartContextType {
  cart: CartItem[];
  cartCount: number;
  cartBump: boolean;
  triggerFlyToCart: (
    startRect: DOMRect | { left: number; top: number; width: number; height: number },
    image: string
  ) => void;
  cartTotal: number;
  cartVat: number;
  isMiniCartOpen: boolean;
  setIsMiniCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  currentRoute: RouteType;
  previousRoute: RouteType;
  goBack: () => void;
  selectedProductId: string;
  selectedProduct: Product | null;
  productSelectionReady: boolean;
  products: Product[];
  storeIdentity?: StoreIdentitySettings;
  selectedPageSlug?: string;
  language: 'EN' | 'AR';
  setLanguage: (lang: 'EN' | 'AR') => void;
  toggleLanguage: () => void;
  user: UserState;
  loginUser: (name: string, email: string, phone?: string, city?: string, points?: number) => void;
  updateSignedInContact: (name: string, phone: string, city: string, order?: OrderItemRecord) => void;
  logoutUser: () => void;
  lastOrder: OrderItemRecord | null;
  setLastOrder: (order: OrderItemRecord | null) => void;
  addToCart: (
    product: Product,
    color?: ProductColor,
    storage?: StorageOption,
    warranty?: WarrantyOption,
    bundles?: BundleOption[],
    openMiniCart?: boolean,
    extra?: {
      unitPrice?: number;
      image?: string;
      optionSummary?: string;
      purchaseNotes?: string[];
    }
  ) => void;
  addCustomCornerToCart: (
    specs: CustomCornerOrderSpecs,
    totalPrice: number,
    openMiniCart?: boolean
  ) => void;
  removeFromCart: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  clearCart: () => void;
  navigateTo: (route: string, productId?: string, pageSlug?: string) => void;
  showToast: (msg: string) => void;
  toastMessage: string | null;
  appliedCoupon: CouponItem | null;
  couponDiscount: number;
  applyCoupon: (code: string, orderTotal?: number) => Promise<{ success: boolean; message: string }>;
  removeCoupon: () => void;
  /** Cart-level Pickup / Shipping / COD — null until customer selects. */
  fulfillmentChoice: CartFulfillmentChoice | null;
  setFulfillmentChoice: (choice: CartFulfillmentChoice | null) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const coffeeCartKey = (storeId: string) => `unityteck_coffee_cart_${storeId}`;
const coffeeCustomerKey = (storeId: string) => `unityteck_coffee_customer_${storeId}`;
const coffeeFulfillmentKey = (storeId: string) => `unityteck_coffee_fulfillment_${storeId}`;
const coffeeCouponKey = (storeId: string) => `unityteck_coffee_coupon_${storeId}`;

function readFulfillmentChoice(storeId: string): CartFulfillmentChoice | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(coffeeFulfillmentKey(storeId));
    if (
      raw === 'pickup' ||
      raw === 'shipping' ||
      raw === 'local_delivery' ||
      raw === 'cod'
    ) {
      return raw;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function cartShippingFlagsFromProduct(product: Product): Pick<
  CartItem,
  'shippingMode' | 'allowPickup' | 'allowOwnDelivery' | 'allowShippingCompany' | 'shippingPaymentOptions'
> {
  const allowOwn = product.allowOwnDelivery !== false;
  const allowShip = product.allowShippingCompany !== false;
  const mode = product.shippingMode ?? null;
  return {
    shippingMode: mode,
    allowOwnDelivery: allowOwn,
    allowShippingCompany: allowShip,
    allowPickup: mode === 'shipping_company' ? false : allowOwn !== false,
    shippingPaymentOptions: product.shippingPaymentOptions ?? null,
  };
}

function readScopedJson<T>(storeId: string, scopedKey: string, legacyKey: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const scoped = localStorage.getItem(scopedKey);
    if (scoped) return JSON.parse(scoped) as T;
    const legacy = localStorage.getItem(legacyKey);
    if (legacy) {
      localStorage.setItem(scopedKey, legacy);
      localStorage.removeItem(legacyKey);
      return JSON.parse(legacy) as T;
    }
  } catch {}
  return fallback;
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const storeIdRef = useRef<string | undefined>(undefined);
  const skipCartPersistRef = useRef(true);
  const skipUserPersistRef = useRef(true);
  // Start empty until activeStore.id is known — never share one global coffee cart across tenants.
  const [cart, setCart] = useState<CartItem[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<CouponItem | null>(null);
  const skipCouponPersistRef = useRef(true);
  const [fulfillmentChoice, setFulfillmentChoiceState] = useState<CartFulfillmentChoice | null>(null);

  const setFulfillmentChoice = useCallback((choice: CartFulfillmentChoice | null) => {
    setFulfillmentChoiceState(choice);
    const storeId = storeIdRef.current;
    if (!storeId || typeof window === 'undefined') return;
    try {
      if (choice) localStorage.setItem(coffeeFulfillmentKey(storeId), choice);
      else localStorage.removeItem(coffeeFulfillmentKey(storeId));
    } catch {
      /* ignore */
    }
  }, []);

  const [isMiniCartOpen, setIsMiniCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [currentRoute, setCurrentRoute] = useState<RouteType>(routeFromPreviewQuery);
  const [previousRoute, setPreviousRoute] = useState<RouteType>('home');
  const [routeHistory, setRouteHistory] = useState<RouteType[]>(['home']);
  const [selectedProductId, setSelectedProductId] = useState<string>(() => productIdFromQuery() || '');
  const [selectedPageSlug, setSelectedPageSlug] = useState<string>('privacy-policy');

  let prefs: ReturnType<typeof usePrefs> | null = null;
  try {
    prefs = usePrefs();
  } catch {
    prefs = null;
  }

  const [localLanguage, setLocalLanguage] = useState<'EN' | 'AR'>(() => {
    try {
      // Prefer admin chrome prefs when present — never invent a second source of truth on boot.
      const prefsRaw = localStorage.getItem('unityteck_prefs');
      if (prefsRaw) {
        const parsed = JSON.parse(prefsRaw) as { locale?: string };
        if (parsed?.locale === 'en') return 'EN';
        if (parsed?.locale === 'ar') return 'AR';
      }
      const saved = localStorage.getItem('unityteck_coffee_lang');
      if (saved === 'EN' || saved === 'en') return 'EN';
      if (saved === 'AR' || saved === 'ar') return 'AR';
    } catch {
      /* ignore */
    }
    return 'AR';
  });

  /**
   * Storefront language is LOCAL.
   * Never call prefs.setLocale from here — that was flipping admin chrome / causing
   * “auto refresh + language switch” when coffee Header or preview posts LANG.
   * Admin → storefront: one-way sync via prefs.locale effect below.
   */
  const language: 'EN' | 'AR' = localLanguage;

  const setLanguage = useCallback((lang: 'EN' | 'AR') => {
    try {
      localStorage.setItem('unityteck_coffee_lang', lang);
    } catch {
      /* ignore */
    }
    setLocalLanguage(lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    const next = language === 'EN' ? 'AR' : 'EN';
    setLanguage(next);
  }, [language, setLanguage]);

  // One-way: admin preview lang may seed storefront once. Never keep overwriting
  // Header AR/EN toggles (that broke Profile translation).
  const seededLangFromPrefs = useRef(false);
  useEffect(() => {
    if (!prefs?.locale || seededLangFromPrefs.current) return;
    let hasLocal = false;
    try {
      hasLocal = Boolean(localStorage.getItem('unityteck_coffee_lang'));
    } catch {
      /* ignore */
    }
    if (hasLocal) {
      seededLangFromPrefs.current = true;
      return;
    }
    const fromPrefs: 'EN' | 'AR' = prefs.locale === 'ar' ? 'AR' : 'EN';
    seededLangFromPrefs.current = true;
    setLocalLanguage(fromPrefs);
    try {
      localStorage.setItem('unityteck_coffee_lang', fromPrefs);
    } catch {
      /* ignore */
    }
  }, [prefs?.locale]);

  // Instant lang from Theme Customizer parent (no iframe reload) — storefront only
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const lang = e.data?.lang;
      if (e.data?.type !== 'UNITYTECK_PREVIEW_LANG') return;
      if (lang !== 'EN' && lang !== 'AR') return;
      setLanguage(lang);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [setLanguage]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [flyingItems, setFlyingItems] = useState<FlyingCartItem[]>([]);
  const [cartBump, setCartBump] = useState<boolean>(false);

  const triggerFlyToCart = (
    startRect: DOMRect | { left: number; top: number; width: number; height: number },
    image: string
  ) => {
    const id = `fly_${Date.now()}_${Math.random()}`;
    const startX = startRect.left + startRect.width / 2;
    const startY = startRect.top + startRect.height / 2;

    const cartBtn = document.getElementById('header-cart-btn');
    const cartRect = cartBtn?.getBoundingClientRect();
    const endX = cartRect ? cartRect.left + cartRect.width / 2 : window.innerWidth - 48;
    const endY = cartRect ? cartRect.top + cartRect.height / 2 : 32;

    setFlyingItems((prev) => [...prev, { id, startX, startY, endX, endY, image }]);

    setTimeout(() => {
      setCartBump(true);
      setTimeout(() => setCartBump(false), 650);
      setFlyingItems((prev) => prev.filter((f) => f.id !== id));
    }, 820);
  };

  const [lastOrder, setLastOrderState] = useState<OrderItemRecord | null>(null);

  const setLastOrder = useCallback((order: OrderItemRecord | null) => {
    setLastOrderState(order);
    const sid = storeIdRef.current;
    if (!sid) return;
    try {
      const key = `unityteck_coffee_last_order_${sid}`;
      if (!order) {
        sessionStorage.removeItem(key);
      } else {
        sessionStorage.setItem(key, JSON.stringify(order));
      }
    } catch {
      /* ignore */
    }
  }, []);

  const emptyUser: UserState = {
    isLoggedIn: false,
    name: '',
    email: '',
    phone: '',
    points: 0,
    orders: [],
  };
  const [user, setUser] = useState<UserState>(emptyUser);

  useEffect(() => {
    if (skipCartPersistRef.current) {
      skipCartPersistRef.current = false;
      return;
    }
    const storeId = storeIdRef.current;
    if (!storeId || typeof window === 'undefined') return;
    try {
      localStorage.setItem(coffeeCartKey(storeId), JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    if (skipCouponPersistRef.current) {
      skipCouponPersistRef.current = false;
      return;
    }
    const storeId = storeIdRef.current;
    if (!storeId || typeof window === 'undefined') return;
    try {
      if (appliedCoupon?.code) localStorage.setItem(coffeeCouponKey(storeId), JSON.stringify(appliedCoupon));
      else localStorage.removeItem(coffeeCouponKey(storeId));
    } catch {}
  }, [appliedCoupon]);

  useEffect(() => {
    if (skipUserPersistRef.current) {
      skipUserPersistRef.current = false;
      return;
    }
    const storeId = storeIdRef.current;
    if (!storeId || typeof window === 'undefined') return;
    try {
      localStorage.setItem(coffeeCustomerKey(storeId), JSON.stringify(user));
    } catch {}
  }, [user]);

  // Scroll to top on load. Keep ?page= so the customizer preview opens the selected page.
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });

    // Clean hash so browser doesn't anchor-scroll (preserve search params)
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dir = language === 'AR' ? 'rtl' : 'ltr';
    document.documentElement.lang = language === 'AR' ? 'ar' : 'en';
  }, [language]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const inAdminChromeUrl = useCallback(() => {
    if (typeof window === 'undefined') return true;
    const url = new URL(window.location.href);
    return (
      isAdminChromePath(url.pathname) ||
      url.searchParams.get('builder') === '1' ||
      url.searchParams.get('customizer') === '1' ||
      url.searchParams.get('customize') === '1'
    );
  }, []);

  const navigateTo = useCallback((route: string, productId?: string, pageSlug?: string) => {
    if (productId) {
      setSelectedProductId((prev) => (prev !== productId ? productId : prev));
    }
    if (pageSlug) {
      setSelectedPageSlug(pageSlug);
    } else if (
      route === 'privacy' ||
      route === 'return' ||
      route === 'terms' ||
      route === 'shipping' ||
      route === 'warranty' ||
      route === 'locator' ||
      route === 'track-order' ||
      route === 'about' ||
      route === 'contact' ||
      route === 'faq'
    ) {
      setSelectedPageSlug(
        route === 'privacy'
          ? 'privacy-policy'
          : route === 'return'
          ? 'return-policy'
          : route === 'terms'
          ? 'terms-and-conditions'
          : route === 'shipping'
          ? 'shipping-policy'
          : route === 'warranty'
          ? 'warranty-policy'
          : route === 'locator'
          ? 'store-locator'
          : route === 'track-order'
          ? 'order-tracking'
          : route === 'about'
          ? 'about-us'
          : route === 'contact'
          ? 'contact-us'
          : 'faq'
      );
    }
    const targetRoute = route as RouteType;
    try {
      if (typeof window !== 'undefined' && !inAdminChromeUrl()) {
        const url = new URL(window.location.href);
        const basePath = coffeeStorefrontBasePath();
        const pid = productId || productIdFromQuery();
        if (targetRoute === 'home') {
          url.pathname = basePath;
          stripStorefrontShareNoise(url, basePath);
        } else if (targetRoute === 'product-buy' && pid) {
          // Short share link: /coffee/buy/{id} — no ?store=&fullscreen=&page=buy
          url.pathname = joinStorefrontPath(basePath, 'buy', pid);
          stripStorefrontShareNoise(url, basePath);
        } else if (targetRoute === 'product-detail' && pid) {
          url.pathname = joinStorefrontPath(basePath, 'product', pid);
          stripStorefrontShareNoise(url, basePath);
        } else if (targetRoute === 'products') {
          url.pathname = joinStorefrontPath(basePath, 'products');
          stripStorefrontShareNoise(url, basePath);
        } else if (targetRoute === 'cart') {
          url.pathname = joinStorefrontPath(basePath, 'cart');
          stripStorefrontShareNoise(url, basePath);
        } else if (targetRoute === 'checkout') {
          url.pathname = joinStorefrontPath(basePath, 'checkout');
          stripStorefrontShareNoise(url, basePath);
        } else if (targetRoute === 'profile') {
          url.pathname = joinStorefrontPath(basePath, 'profile');
          stripStorefrontShareNoise(url, basePath);
        } else if (targetRoute === 'thankyou') {
          url.pathname = joinStorefrontPath(basePath, 'thankyou');
          stripStorefrontShareNoise(url, basePath);
        } else {
          // Policy / CMS pages still use ?page= under store mount
          url.pathname = basePath;
          url.searchParams.set('page', targetRoute);
          url.searchParams.delete('product');
          url.searchParams.delete('productId');
          url.searchParams.delete('pid');
          url.searchParams.delete('fullscreen');
          if (basePath !== '/') {
            url.searchParams.delete('store');
            url.searchParams.delete('storeId');
            url.searchParams.delete('demo');
          }
          if (/\/(product|buy)\//i.test(url.pathname) || /\/products(\/|$)/i.test(url.pathname)) {
            url.pathname = basePath;
          }
        }
        dedupeProductQueryFromPath(url);
        const href = `${url.pathname}${url.search}${url.hash}`;
        // pushState so browser Back returns to previous storefront page / home — not admin
        spaPushOrReplace('storefront', href, { page: targetRoute, product: productId || null });
      }
    } catch {}
    setCurrentRoute((prev) => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (prev === targetRoute) return prev;
      setPreviousRoute(prev);
      setRouteHistory((h) => {
        if (h.length > 0 && h[h.length - 1] === targetRoute) return h;
        return [...h, targetRoute];
      });
      return targetRoute;
    });
  }, [inAdminChromeUrl]);

  const goBack = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && !inAdminChromeUrl()) {
        // Prefer real browser history when we pushed SPA entries
        if (isSpaState(window.history.state, 'storefront') || window.history.length > 1) {
          window.history.back();
          return;
        }
      }
    } catch {}
    navigateTo('home');
  }, [inAdminChromeUrl, navigateTo]);

  // Browser Back: sync route from URL; never exit storefront to admin/dashboard
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (inAdminChromeUrl()) return;

    try {
      const route = routeFromPreviewQuery();
      spaPushOrReplace(
        'storefront',
        `${window.location.pathname}${window.location.search}${window.location.hash}`,
        { page: route },
        true,
      );
    } catch {}

    const coffeeHomeHref = () => storefrontHomeHref(coffeeStorefrontBasePath());

    const onPop = () => {
      try {
        if (inAdminChromeUrl()) return;

        const path = window.location.pathname;
        const inside = isStorefrontPath(path) && !isAdminChromePath(path);

        // Left storefront (e.g. back into /admin) → force coffee home
        if (trapSpaHomeIfEscaped('storefront', inside, coffeeHomeHref(), { page: 'home' })) {
          setCurrentRoute('home');
          setPreviousRoute('home');
          setRouteHistory(['home']);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }

        const route = routeFromPreviewQuery();
        const pid = productIdFromQuery();
        if (pid) setSelectedProductId(pid);
        setCurrentRoute(route);
        setRouteHistory((h) => {
          if (h.length > 0 && h[h.length - 1] === route) return h;
          return [...h, route];
        });

        // On home: re-push so another Back does not exit to dashboard
        if (route === 'home') {
          window.history.pushState(
            { unityteckSpa: 'storefront', page: 'home' },
            '',
            coffeeHomeHref(),
          );
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {}
    };

    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [inAdminChromeUrl]);

  // Canonical short product/buy URL — rewrite long ?store=&fullscreen=&page=buy links
  useEffect(() => {
    if (typeof window === 'undefined' || inAdminChromeUrl()) return;
    try {
      const url = new URL(window.location.href);
      const basePath = coffeeStorefrontBasePath();
      const route = routeFromPreviewQuery();
      const pid = productIdFromQuery();
      if ((route === 'product-buy' || route === 'product-detail') && pid) {
        url.pathname = joinStorefrontPath(
          basePath,
          route === 'product-buy' ? 'buy' : 'product',
          pid,
        );
        stripStorefrontShareNoise(url, basePath);
      } else {
        dedupeProductQueryFromPath(url);
      }
      const href = `${url.pathname}${url.search}${url.hash}`;
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (href !== current) {
        spaPushOrReplace('storefront', href, (window.history.state as Record<string, unknown>) || {}, true);
      }
    } catch {
      /* ignore */
    }
  }, [inAdminChromeUrl]);

  const addToCart = (
    product: Product,
    color?: ProductColor,
    storage?: StorageOption,
    warranty?: WarrantyOption,
    bundles?: BundleOption[],
    openMiniCart: boolean = true,
    extra?: {
      unitPrice?: number;
      image?: string;
      optionSummary?: string;
      purchaseNotes?: string[];
      variationId?: string | null;
      selectedOptions?: Record<string, string> | null;
    }
  ) => {
    // Grouped parent is display-only — never purchasable.
    if (
      product?.isGrouped === true ||
      product?.purchasable === false ||
      String(product?.productType || '').toLowerCase() === 'grouped'
    ) {
      showToast(
        language === 'AR'
          ? 'اختر منتجاً فرعياً من المجموعة ثم أضفه إلى السلة'
          : 'Select a child product from the group, then add it to cart',
      );
      return;
    }
    const selectedColor = color || product.colors?.[0] || {
      name: '',
      hex: '#1c1917',
      image: extra?.image || product.images?.[0] || '',
    };
    const selectedStorage = storage || product.storageOptions?.[0] || {
      capacity: '',
      ram: '',
      priceDelta: 0,
    };
    const extraPrice = (selectedColor?.priceDelta || 0) +
      (selectedStorage?.priceDelta || 0) +
      (warranty ? warranty.price : 0) +
      (bundles ? bundles.reduce((s, b) => s + b.price, 0) : 0);
    const unitPrice = extra?.unitPrice != null ? extra.unitPrice : product.basePrice + extraPrice;
    const variationId = extra?.variationId || null;
    const selectedOptions = extra?.selectedOptions || null;

    setCart((prev) => {
      const notesKey = (extra?.purchaseNotes || []).join('|');
      const bundlesKey = (bundles || []).map((b) => b.id).sort().join(',');
      const optsKey = JSON.stringify(selectedOptions || {});
      const existingIdx = prev.findIndex((item) => {
        const itemNotes = (item.purchaseNotes || []).join('|');
        const itemBundles = (item.selectedBundles || []).map((b) => b.id).sort().join(',');
        const itemOpts = JSON.stringify(item.selectedOptions || {});
        return (
          item.productId === product.id &&
          (item.variationId || null) === variationId &&
          (item.optionSummary || '') === (extra?.optionSummary || '') &&
          item.selectedColor?.name === selectedColor.name &&
          item.selectedStorage?.capacity === selectedStorage.capacity &&
          (item.selectedWarranty?.name || '') === (warranty?.name || '') &&
          itemNotes === notesKey &&
          itemBundles === bundlesKey &&
          itemOpts === optsKey
        );
      });
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + 1,
          unitPrice,
          image: extra?.image || next[existingIdx].image,
          purchaseNotes: extra?.purchaseNotes || next[existingIdx].purchaseNotes,
          selectedOptions: selectedOptions || next[existingIdx].selectedOptions,
          selectedBundles: bundles || next[existingIdx].selectedBundles,
        };
        return next;
      }
      const shipFlags = cartShippingFlagsFromProduct(product);
      const newItem: CartItem = {
        id: `cart_${Date.now()}_${Math.random()}`,
        productId: product.id,
        productName: product.name,
        productNameAr: product.nameAr || product.name,
        unitPrice,
        quantity: 1,
        image: extra?.image || selectedColor?.image || product.images?.[0] || '',
        selectedColor,
        selectedStorage,
        selectedWarranty: warranty,
        selectedBundles: bundles,
        optionSummary: extra?.optionSummary,
        purchaseNotes: extra?.purchaseNotes,
        variationId,
        selectedOptions,
        ...shipFlags,
      };
      return [newItem, ...prev];
    });
    if (openMiniCart) {
      setIsMiniCartOpen(true);
    }
    const toastMsg = language === 'AR'
      ? `تمت إضافة "${product.nameAr || product.name}" إلى السلة ✦`
      : `Added "${product.name}" to Shopping Bag ✦`;
    showToast(toastMsg);

    const pid = String(product.id || '');
    if (pid && !pid.startsWith('hb-custom-') && !pid.startsWith('custom_')) {
      trackStorefrontEvent(storeIdRef.current, 'add_to_cart', {
        path: typeof location !== 'undefined' ? location.pathname : '/cart',
        meta: {
          product_id: pid,
          product_name: product.name || product.nameAr || undefined,
        },
      });
    }
  };

  const addCustomCornerToCart = (
    specs: CustomCornerOrderSpecs,
    totalPrice: number,
    openMiniCart: boolean = true
  ) => {
    const defaultColorImage = specs.structureColor.image || '/images/hero_coffee_corner_cabinet_1791217199146.jpg';
    const cornerNameEn = 'HiBrew Bespoke Tailor-Made Coffee Corner';
    const cornerNameAr = 'ركن قهوة فاخر تفصيل حسب الطلب (هايبرو)';

    const newItem: CartItem = {
      id: `custom_corner_${Date.now()}_${Math.random()}`,
      productId: 'hb-custom-corner',
      productName: language === 'AR' ? cornerNameAr : cornerNameEn,
      unitPrice: totalPrice,
      quantity: 1,
      image: defaultColorImage,
      selectedColor: {
        name: specs.structureColor.name,
        nameAr: specs.structureColor.nameAr,
        hex: specs.structureColor.hex,
        image: defaultColorImage
      },
      selectedStorage: {
        capacity: `${specs.dimensions.width}×${specs.dimensions.depth}×${specs.dimensions.height} cm`,
        ram: specs.woodTypeNameAr || specs.woodTypeName,
        priceDelta: 0
      },
      customCornerSpecs: specs
    };

    setCart(prev => [newItem, ...prev]);
    if (openMiniCart) {
      setIsMiniCartOpen(true);
    }
    const toastMsg = language === 'AR'
      ? 'تمت إضافة ركن القهوة المخصص إلى سلة المشتريات ✦'
      : 'Added Tailor-Made Coffee Corner to Shopping Bag ✦';
    showToast(toastMsg);
  };

  const removeFromCart = (cartItemId: string) => {
    setCart(prev => prev.filter(item => item.id !== cartItemId));
  };

  const updateQuantity = (cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(cartItemId);
      return;
    }
    setCart(prev =>
      prev.map(item => (item.id === cartItemId ? { ...item, quantity } : item))
    );
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
    setFulfillmentChoice(null);
  };

  const loginUser = (name: string, email: string, phone?: string, city?: string, points?: number) => {
    const label = name.trim() || email;
    setUser(prev => ({
      ...prev,
      isLoggedIn: true,
      name: name.trim(),
      email,
      phone: phone || prev.phone || '',
      city: city || prev.city || '',
      points: typeof points === 'number' ? points : prev.points || 0
    }));
    showToast(language === 'AR' ? `مرحباً${label}` : `Welcome, ${label}`);
  };

  const updateSignedInContact = (name: string, phone: string, city: string, order?: OrderItemRecord) => {
    setUser(prev => {
      if (!prev.isLoggedIn) return prev;
      const orders = order
        ? [order, ...(prev.orders || [])].filter((row, index, list) => list.findIndex((item) => item.orderNumber === row.orderNumber) === index)
        : prev.orders;
      return {
        ...prev,
        name: name.trim() || prev.name,
        phone: phone.trim() || prev.phone || '',
        city: city.trim() || prev.city || '',
        orders,
      };
    });
  };

  const logoutUser = () => {
    if (storeIdRef.current) signOutStorefrontCustomer(storeIdRef.current);
    setUser({
      isLoggedIn: false,
      name: '',
      email: '',
      phone: '',
      points: 0,
      orders: []
    });
  };

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const cartVat = Math.round(cartTotal * 0.15 / 1.15); // 15% inclusive VAT

  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    const handleSync = () => setSyncTick((t) => t + 1);
    window.addEventListener('unityteck-product-updated', handleSync);
    window.addEventListener('unityteck-categories-updated', handleSync);
    window.addEventListener('unityteck-brands-updated', handleSync);
    window.addEventListener('unityteck-theme-settings', handleSync);
    window.addEventListener('unityteck-theme-identity', handleSync);
    window.addEventListener('unityteck-store-updated', handleSync);
    window.addEventListener('unityteck-pages-changed', handleSync);
    window.addEventListener('unityteck-data', handleSync);
    window.addEventListener('storage', handleSync);
    const handleMsg = (e: MessageEvent) => {
      if (e.data?.type === 'UNITYTECK_PREVIEW_SYNC' || e.data?.type === 'UNITYTECK_THEME_SYNC') {
        setSyncTick((t) => t + 1);
      }
    };
    window.addEventListener('message', handleMsg);
    return () => {
      window.removeEventListener('unityteck-product-updated', handleSync);
      window.removeEventListener('unityteck-categories-updated', handleSync);
      window.removeEventListener('unityteck-brands-updated', handleSync);
      window.removeEventListener('unityteck-theme-settings', handleSync);
      window.removeEventListener('unityteck-theme-identity', handleSync);
      window.removeEventListener('unityteck-store-updated', handleSync);
      window.removeEventListener('unityteck-pages-changed', handleSync);
      window.removeEventListener('unityteck-data', handleSync);
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('message', handleMsg);
    };
  }, []);

  let tenant: ReturnType<typeof useTenant> | null = null;
  try {
    tenant = useTenant();
  } catch {
    tenant = null;
  }
  storeIdRef.current = tenant?.activeStore?.id || undefined;

  // Reload cart/customer/last invoice whenever the active store changes (per-store isolation).
  useEffect(() => {
    const storeId = tenant?.activeStore?.id;
    storeIdRef.current = storeId;
    skipCartPersistRef.current = true;
    skipUserPersistRef.current = true;
    if (!storeId) {
      setCart([]);
      setAppliedCoupon(null);
      setFulfillmentChoiceState(null);
      setUser(emptyUser);
      setLastOrderState(null);
      return;
    }
    setCart(readScopedJson<CartItem[]>(storeId, coffeeCartKey(storeId), 'unityteck_coffee_cart', []));
    skipCouponPersistRef.current = true;
    setAppliedCoupon(readScopedJson<CouponItem | null>(storeId, coffeeCouponKey(storeId), 'unityteck_coffee_coupon', null));
    queueMicrotask(() => {
      skipCouponPersistRef.current = false;
    });
    setFulfillmentChoiceState(readFulfillmentChoice(storeId));
    setUser(
      readSfToken(storeId)
        ? readScopedJson<UserState>(storeId, coffeeCustomerKey(storeId), 'unityteck_coffee_customer', emptyUser)
        : emptyUser,
    );
    try {
      const raw = sessionStorage.getItem(`unityteck_coffee_last_order_${storeId}`);
      if (!raw) {
        setLastOrderState(null);
      } else {
        const parsed = JSON.parse(raw) as OrderItemRecord;
        setLastOrderState(parsed?.orderNumber ? { ...parsed, items: Array.isArray(parsed.items) ? parsed.items : [] } : null);
      }
    } catch {
      setLastOrderState(null);
    }
  }, [tenant?.activeStore?.id]);

  useEffect(() => {
    const onReady = (event: Event) => {
      const detail = (event as CustomEvent<{ storeId?: string; name?: string; email?: string; phone?: string; city?: string }>).detail;
      if (!detail?.email) return;
      const storeId = tenant?.activeStore?.id;
      if (!storeId) return;
      if (detail.storeId && detail.storeId !== storeId) return;
      loginUser(detail.name || '', detail.email, detail.phone, detail.city);
    };
    window.addEventListener('unityteck-sf-customer-ready', onReady);
    return () => window.removeEventListener('unityteck-sf-customer-ready', onReady);
  }, [tenant?.activeStore?.id, language]);

  // ── Unified Coupon Engine (real store coupons from TenantContext) ──
  const specialOfferLines = useMemo(
    () =>
      cart.map((item) => ({
        productId: String(item.productId || ''),
        lineTotal: item.unitPrice * item.quantity,
      })),
    [cart],
  );
  const { discount: specialOfferDiscount } = useActiveSpecialOfferDiscount(
    tenant?.activeStore?.id,
    specialOfferLines,
  );

  const couponDiscount = useMemo(() => {
    let couponPart = 0;
    if (appliedCoupon && appliedCoupon.status === 'active') {
      if (!(appliedCoupon.minOrderValue && cartTotal < appliedCoupon.minOrderValue)) {
        if (appliedCoupon.discountType === 'percentage') {
          couponPart = Math.round(cartTotal * (appliedCoupon.discountValue / 100));
        } else {
          couponPart = Math.min(cartTotal, appliedCoupon.discountValue);
        }
      }
    }
    return Math.min(cartTotal, couponPart + specialOfferDiscount);
  }, [appliedCoupon, cartTotal, specialOfferDiscount]);

  const applyCoupon = async (rawCode: string, orderTotal?: number): Promise<{ success: boolean; message: string }> => {
    const isAr = language === 'AR';
    const code = (rawCode || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) return { success: false, message: isAr ? 'يرجى إدخال كود الخصم' : 'Please enter a coupon code' };
    const quoteTotal = Number(orderTotal) > 0 ? Number(orderTotal) : cartTotal;

    const storeId = tenant?.activeStore?.id || '';
    if (storeId) {
      try {
        const { validateStorefrontCoupon } = await import('../../../api/tenantApi');
        const apiRes = await validateStorefrontCoupon(storeId, code, quoteTotal);
        if (apiRes.valid && apiRes.coupon) {
          setAppliedCoupon(apiRes.coupon);
          return {
            success: true,
            message: isAr ? `تم تطبيق الكود ${apiRes.coupon.code}` : `Coupon ${apiRes.coupon.code} applied`,
          };
        }
        if (apiRes.message && !apiRes.valid) {
          // Fall through to local list only when API had no match (404); otherwise show API reason.
          const softMiss = /invalid/i.test(apiRes.message);
          if (!softMiss) {
            return {
              success: false,
              message: isAr
                ? apiRes.message.includes('Minimum')
                  ? `الحد الأدنى للطلب غير مكتمل`
                  : apiRes.message.includes('expired')
                    ? 'انتهت صلاحية الكود'
                    : apiRes.message.includes('limit')
                      ? 'تم بلوغ الحد الأقصى لاستخدام الكود'
                      : apiRes.message.includes('inactive')
                        ? 'الكود غير نشط أو منتهي'
                        : 'كود الخصم غير صحيح'
                : apiRes.message,
            };
          }
        }
      } catch {
        /* offline / API down → try merchant coupons already loaded in tenant */
      }
    }

    const list: CouponItem[] = (tenant?.currentCoupons as CouponItem[]) || [];
    const found = list.find((c) => c.code.toUpperCase() === code);
    if (!found) return { success: false, message: isAr ? 'كود الخصم غير صحيح' : 'Invalid coupon code' };
    if (found.status !== 'active') return { success: false, message: isAr ? 'الكود غير نشط أو منتهي' : 'Coupon is inactive or expired' };
    if (found.validUntil && !found.noExpiry && new Date().toISOString().split('T')[0] > found.validUntil) {
      return { success: false, message: isAr ? 'انتهت صلاحية الكود' : 'Coupon has expired' };
    }
    if (found.maxUsage && (found.usageCount || 0) >= found.maxUsage) {
      return { success: false, message: isAr ? 'تم بلوغ الحد الأقصى لاستخدام الكود' : 'Coupon usage limit reached' };
    }
    if (found.minOrderValue && quoteTotal < found.minOrderValue) {
      return {
        success: false,
        message: isAr ? `الحد الأدنى للطلب ${found.minOrderValue} ⃁` : `Minimum order is SAR ${found.minOrderValue}`,
      };
    }
    setAppliedCoupon(found);
    return { success: true, message: isAr ? `تم تطبيق الكود ${found.code}` : `Coupon ${found.code} applied` };
  };

  const removeCoupon = () => setAppliedCoupon(null);

  // Merge database/API products reactively with theme catalog
  const mergedProducts = useMemo(() => {
    const activeStoreId = tenant?.activeStore?.id || '';
    if (!activeStoreId) return [];
    let dbProducts: any[] = [];
    if (tenant?.allProducts && tenant.allProducts[activeStoreId] && tenant.allProducts[activeStoreId].length > 0) {
      dbProducts = tenant.allProducts[activeStoreId];
    } else if (tenant?.currentProducts && tenant.activeStore?.id === activeStoreId && tenant.currentProducts.length > 0) {
      dbProducts = tenant.currentProducts;
    } else {
      try {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('unityteck_products_map') : null;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed[activeStoreId]) && parsed[activeStoreId].length > 0) {
            dbProducts = parsed[activeStoreId];
          }
        }
      } catch {}
    }

    if (!dbProducts.length) {
      return [];
    }

    // Dynamic resolution based strictly on current database/TenantContext products
    const resolvedList: Product[] = [];

    const coffeeCatalog = activeStoreId === 'store-coffee';
    const liveCommerce = (dp: any) => {
      const hasSaved = Array.isArray(dp.productOptions) && dp.productOptions.length > 0;
      const seeded = seedExistingCommerce(dp, activeStoreId);
      // Always merge Color/اللون twins so storefront never shows both rows.
      const options = hasSaved
        ? seeded.options.length
          ? seeded.options
          : dp.productOptions
        : seeded.options;
      const variations = seeded.variations?.length ? seeded.variations : dp.variations;
      const hasRows = Array.isArray(variations) && variations.length > 0;
      if (hasRows || !options?.length) {
        return { options, variations };
      }
      const regular = Number(dp.price) || 0;
      const sale = Number(dp.discountedPrice) || 0;
      const selling = sale > 0 && sale < regular ? sale : regular;
      return {
        options,
        variations: buildGeneratedVariants({
          options,
          previous: [],
          storeId: activeStoreId,
          productId: String(dp.id || ''),
          baseSku: String(dp.sku || 'SKU'),
          basePrice: selling,
          baseCompareAt: regular > selling ? regular : null,
          sharedStock: Number(dp.stock) || 0,
        }),
      };
    };
    dbProducts.forEach((dp: any) => {
      if (dp?.storeId && dp.storeId !== activeStoreId) return;
      // Storefront: hide archived; drafts stay hidden unless already published.
      const st = String(dp.status || '').toLowerCase();
      if (st === 'archived') return;
      if (st === 'draft' && dp.isActive === false) return;
      if (st === 'draft' && !dp.isActive && !dp.scheduledPublishAt) return;
      // Exact-id chrome only — never follow pack by name/SKU (full store isolation).
      const packChrome =
        coffeeCatalog
          ? PRODUCTS.find(
              (p) =>
                p.id === dp.id ||
                String(p.id || '').toLowerCase() === String(dp.id || '').toLowerCase(),
            )
          : undefined;

      const rawPrimary =
        dp.image ||
        (dp.galleryUrls && dp.galleryUrls[0]) ||
        packChrome?.colors?.[0]?.image ||
        packChrome?.images?.[0] ||
        '';
      const primaryImg = rawPrimary ? cleanImageUrl(rawPrimary) : '';

      const listPriceNew = mergeListPricing(dp);
      const compareNew = listPriceNew.originalPrice;
      const commerceNew = liveCommerce(dp);
      // Derive colors/editions from THIS product’s options/variations only (not pack followers).
      const storyNew = learnMoreBits(
        { ...dp, productOptions: commerceNew.options?.length ? commerceNew.options : dp.productOptions },
        primaryImg,
      );
      resolvedList.push({
        id: dp.id,
        sku: dp.sku,
        brand: dp.brand,
        name: dp.name,
        nameAr: dp.nameAr || dp.name,
        tagline: dp.subtitle || '',
        taglineAr: dp.subtitleAr || '',
        category: (dp.category as any) || '',
        categoryAr: dp.categoryAr,
        categories: Array.isArray(dp.categories) ? dp.categories : undefined,
        stock: typeof dp.stock === 'number' ? dp.stock : undefined,
        seoTitle: dp.seoTitle,
        seoDescription: dp.seoDescription,
        discountStartAt: dp.discountStartAt,
        discountEndAt: dp.discountEndAt,
        basePrice: listPriceNew.basePrice || (dp.basePrice ?? 0),
        originalPrice: compareNew,
        saleActive: listPriceNew.saleActive,
        price: listPriceNew.price,
        discountedPrice: listPriceNew.discountedPrice,
        badge: dp.badge || dp.tags?.[0] || undefined,
        badgeAr: dp.badge || dp.tags?.[0] || undefined,
        reviewCount: dp.reviewsCount || 0,
        rating: dp.rating || 0,
        colors: storyNew.colors?.length ? storyNew.colors : [],
        storageOptions: storyNew.storage?.length ? storyNew.storage : [],
        specs: storyNew.specs?.length
          ? storyNew.specs
          : Array.isArray(dp.specs)
            ? dp.specs
            : packChrome?.specs || [],
        images: mapGalleryUrls(dp, primaryImg),
        overview: dp.description || '',
        overviewAr: dp.descriptionAr || '',
        partsShowcase: storyNew.parts.length
          ? storyNew.parts
          : packChrome?.partsShowcase,
        heroBanner: packChrome?.heroBanner
          ? {
              ...packChrome.heroBanner,
              headlineEn: dp.name || packChrome.heroBanner.headlineEn,
              headlineAr: dp.nameAr || packChrome.heroBanner.headlineAr,
              sloganEn: dp.subtitle || packChrome.heroBanner.sloganEn,
              sloganAr: dp.subtitleAr || packChrome.heroBanner.sloganAr,
              heroImage: primaryImg || packChrome.heroBanner.heroImage,
            }
          : undefined,
        specComparisonImage: dp.specComparisonImage || packChrome?.specComparisonImage,
        specComparisonImageAr: dp.specComparisonImageAr || packChrome?.specComparisonImageAr,
        // Keep full custom_fields (learn-more-* + catalog-spec-* + purchase) so
        // storefront CTAs can gate Learn More; buy page filters purchase-only itself.
        customFields: Array.isArray(dp.customFields)
          ? dp.customFields
          : Array.isArray(dp.custom_fields)
            ? dp.custom_fields
            : storyNew.purchaseFields || [],
        productOptions: commerceNew.options?.length ? commerceNew.options : [],
        variations: commerceNew.variations?.length ? commerceNew.variations : [],
        conditionalRules: Array.isArray(dp.conditionalRules) ? dp.conditionalRules : [],
        videoUrl: storyNew.video || dp.videoUrl || undefined,
        productType: dp.productType,
        isGrouped: Boolean(dp.isGrouped || String(dp.productType || '').toLowerCase() === 'grouped'),
        purchasable:
          dp.purchasable === false ||
          dp.isGrouped === true ||
          String(dp.productType || '').toLowerCase() === 'grouped'
            ? false
            : true,
        groupChildren: Array.isArray(dp.groupChildren)
          ? dp.groupChildren.map((child: any) => {
              const rawChildPrimary =
                child.image ||
                child.imageUrl ||
                (child.galleryUrls && child.galleryUrls[0]) ||
                '';
              const childPrimary = rawChildPrimary ? cleanImageUrl(rawChildPrimary) : '';
              const childPricing = mergeListPricing(child);
              return {
                id: child.id,
                sku: child.sku,
                brand: child.brand,
                name: child.name,
                nameAr: child.nameAr || child.name,
                tagline: child.subtitle || '',
                taglineAr: child.subtitleAr || '',
                category: (child.category as any) || '',
                categoryAr: child.categoryAr,
                stock: typeof child.stock === 'number' ? child.stock : undefined,
                seoTitle: child.seoTitle,
                seoDescription: child.seoDescription,
                discountStartAt: child.discountStartAt,
                discountEndAt: child.discountEndAt,
                basePrice: childPricing.basePrice || (child.price ?? 0),
                originalPrice: childPricing.originalPrice,
                saleActive: childPricing.saleActive,
                price: childPricing.price,
                discountedPrice: childPricing.discountedPrice,
                reviewCount: child.reviewsCount || 0,
                rating: child.rating || 0,
                colors: [],
                storageOptions: [],
                specs: Array.isArray(child.specs) ? child.specs : [],
                images: mapGalleryUrls(child, childPrimary),
                overview: child.description || '',
                overviewAr: child.descriptionAr || '',
                productOptions: Array.isArray(child.productOptions) ? child.productOptions : [],
                variations: Array.isArray(child.variations) ? child.variations : [],
                conditionalRules: Array.isArray(child.conditionalRules) ? child.conditionalRules : [],
                customFields: Array.isArray(child.customFields)
                  ? child.customFields
                  : Array.isArray(child.custom_fields)
                    ? child.custom_fields
                    : [],
                selectorImageUrl: child.selectorImageUrl || null,
                purchasable: true,
                isGrouped: false,
              } as Product;
            })
          : undefined,
      });
    });

    // Hide group children from shop listing; they remain on parent.groupChildren for PDP switching.
    const childIds = new Set<string>();
    resolvedList.forEach((p) => {
      (p.groupChildren || []).forEach((c) => {
        if (c?.id) childIds.add(String(c.id));
      });
    });
    if (childIds.size === 0) return resolvedList;
    return resolvedList.filter((p) => !childIds.has(String(p.id)));
  }, [tenant?.currentProducts, tenant?.allProducts, tenant?.cacheEpoch, tenant?.activeStore?.id, syncTick]);

  // Deep-link fetch when URL product is a hidden group child (not in shop listing).
  const [deepLinkProduct, setDeepLinkProduct] = useState<Product | null>(null);
  useEffect(() => {
    const id = String(selectedProductId || '').trim();
    const storeId = tenant?.activeStore?.id || '';
    if (!id || !storeId) {
      setDeepLinkProduct(null);
      return;
    }
    const inList =
      mergedProducts.some((p) => String(p.id) === id) ||
      mergedProducts.some((p) => (p.groupChildren || []).some((c) => String(c.id) === id));
    if (inList) {
      setDeepLinkProduct(null);
      return;
    }
    let cancelled = false;
    // Coffee buy deep-link: paint known pack SKU instantly, then upgrade from live API.
    if (storeId === 'store-coffee') {
      const pack = PRODUCTS.find(
        (p) =>
          String(p.id) === id ||
          String(p.id || '').toLowerCase() === id.toLowerCase(),
      );
      if (pack) {
        setDeepLinkProduct(pack as Product);
      }
    }
    void fetchProduct(storeId, id)
      .then((full) => {
        if (cancelled || !full?.id) return;
        setDeepLinkProduct(mapApiProductToTheme(full));
      })
      .catch(() => {
        /* keep pack shell if any; otherwise clear only when nothing painted */
        if (!cancelled) {
          setDeepLinkProduct((prev) => (prev && String(prev.id) === id ? prev : null));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProductId, mergedProducts, tenant?.activeStore?.id]);

  // Group children are hidden from listing but still deep-linkable: resolve to parent shell
  // when membership is known; otherwise use deep-link fetch (standalone child PDP).
  const productSelectionReady = useMemo(() => {
    const id = String(selectedProductId || '').trim();
    if (!id) return true;
    if (mergedProducts.some((p) => String(p.id) === id)) return true;
    if (
      mergedProducts.some((p) =>
        (p.groupChildren || []).some((c) => String(c.id) === id),
      )
    ) {
      return true;
    }
    if (deepLinkProduct) {
      if (String(deepLinkProduct.id) === id) return true;
      if ((deepLinkProduct.groupChildren || []).some((c) => String(c.id) === id)) {
        return true;
      }
    }
    return false;
  }, [mergedProducts, selectedProductId, deepLinkProduct]);

  const selectedProduct = useMemo(() => {
    const id = String(selectedProductId || '').trim();
    if (!id) return null;
    const direct = mergedProducts.find((p) => String(p.id) === id);
    if (direct) return direct;
    for (const parent of mergedProducts) {
      const hit = (parent.groupChildren || []).find((c) => String(c.id) === id);
      if (hit) return parent;
    }
    if (deepLinkProduct) {
      if (String(deepLinkProduct.id) === id) return deepLinkProduct;
      if ((deepLinkProduct.groupChildren || []).some((c) => String(c.id) === id)) {
        return deepLinkProduct;
      }
    }
    return null;
  }, [mergedProducts, selectedProductId, deepLinkProduct]);

  const storeIdentity = useMemo(() => {
      if (!tenant?.activeStore?.id) return readStoreIdentity('', { name: '' });
      return readStoreIdentity(tenant.activeStore.id, tenant.activeStore);
  }, [
    tenant?.activeStore?.id,
    tenant?.activeStore?.name,
    tenant?.activeStore?.logo,
    tenant?.activeStore?.phone,
    (tenant?.activeStore as { whatsapp?: string } | undefined)?.whatsapp,
    syncTick,
  ]);

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount,
        cartBump,
        triggerFlyToCart,
        cartTotal,
        cartVat,
        isMiniCartOpen,
        setIsMiniCartOpen,
        isSearchOpen,
        setIsSearchOpen,
        currentRoute,
        previousRoute,
        goBack,
        selectedProductId,
        selectedProduct,
        productSelectionReady,
        products: mergedProducts,
        storeIdentity,
        selectedPageSlug,
        language,
        setLanguage,
        toggleLanguage,
        user,
        loginUser,
        updateSignedInContact,
        logoutUser,
        lastOrder,
        setLastOrder,
        addToCart,
        addCustomCornerToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        navigateTo,
        showToast,
        toastMessage,
        appliedCoupon,
        couponDiscount,
        applyCoupon,
        removeCoupon,
        fulfillmentChoice,
        setFulfillmentChoice,
      }}
    >
      {children}
      <FlyingCartOverlay items={flyingItems} />
    </CartContext.Provider>
  );
};

/** Safe stub for admin page-builder / Vite HMR dual-module cases (never crash chrome). */
const CART_STUB: CartContextType = {
  cart: [],
  cartCount: 0,
  cartBump: false,
  triggerFlyToCart: () => undefined,
  cartTotal: 0,
  cartVat: 0,
  isMiniCartOpen: false,
  setIsMiniCartOpen: () => undefined,
  isSearchOpen: false,
  setIsSearchOpen: () => undefined,
  currentRoute: 'home',
  previousRoute: 'home',
  goBack: () => undefined,
  selectedProductId: PRODUCTS[0]?.id || '',
  selectedProduct: PRODUCTS[0] as Product,
  productSelectionReady: true,
  products: PRODUCTS,
  storeIdentity: undefined,
  selectedPageSlug: 'privacy-policy',
  language: 'AR',
  setLanguage: () => undefined,
  toggleLanguage: () => undefined,
  user: { isLoggedIn: false, name: '', email: '', points: 0, orders: [] },
  loginUser: () => undefined,
  updateSignedInContact: () => undefined,
  logoutUser: () => undefined,
  lastOrder: null,
  setLastOrder: () => undefined,
  addToCart: () => undefined,
  addCustomCornerToCart: () => undefined,
  removeFromCart: () => undefined,
  updateQuantity: () => undefined,
  clearCart: () => undefined,
  navigateTo: () => undefined,
  showToast: () => undefined,
  toastMessage: null,
  appliedCoupon: null,
  couponDiscount: 0,
  applyCoupon: async () => ({ success: false, message: '' }),
  removeCoupon: () => undefined,
  fulfillmentChoice: null,
  setFulfillmentChoice: () => undefined,
};

export const useCart = () => {
  const context = useContext(CartContext);
  // Missing provider: builder canvas / HMR context split — return stub instead of white-screen.
  if (!context) return CART_STUB;
  return context;
};
