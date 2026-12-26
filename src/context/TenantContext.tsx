import React, { createContext, useContext, useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { 
  Store, 
  Customer, 
  CustomerSource,
  ChannelPerformance, 
  Product, 
  Order, 
  CodStatus,
  OrderReturn,
  ActivityItem, 
  PlatformMetrics, 
  PlanType,
  DomainRecord,
  UpdateRelease,
  ThemeItem,
  PluginItem,
  CouponItem,
  ShippingZone,
  PlatformBlog,
  StoreSEOConfig,
  AuditLogItem,
  MediaAsset,
  MediaUsage,
  MediaType,
  ShippingMethodItem,
  CourierProviderCode,
  CourierConnectionItem,
  ShipmentItem,
  PaymentGatewayItem,
  PaymentGatewayProvider,
  PaymentTransactionItem,
  DomainResolutionResult
} from '../types';
import {
  resolveDomainLocal,
  resolveDomainDynamic,
  normalizeHostname,
  merchantSubdomainSlug,
} from '../services/domainRoutingService';
import { storeIdFromPublicLocation, storeSlugFromStorePath } from '../utils/storefrontLinks';
import { isStorefrontPath } from '../utils/spaNavigationGuard';
import { adminSlugFromStoreId, storeIdFromAdminSlug } from '../auth/storeTenantSlug';
import {
  MAX_THEME_COPIES,
  canCopyTheme,
  canDeleteTheme,
  markThemeInstalledLocal,
  unmarkThemeInstalledLocal,
} from '../auth/themeCopyRules';
import { 
  INITIAL_STORES, 
  INITIAL_CUSTOMERS, 
  INITIAL_CHANNELS, 
  INITIAL_PRODUCTS, 
  RECENT_ACTIVITIES,
  INITIAL_DOMAINS,
  INITIAL_AUDIT_LOGS,
  INITIAL_UPDATES,
  INITIAL_THEMES,
  INITIAL_STORE_THEMES,
  createDefaultStoreThemes,
  INITIAL_PLUGINS,
  INITIAL_COUPONS,
  INITIAL_SHIPPING,
  INITIAL_SHIPPING_METHODS,
  INITIAL_COURIERS,
  INITIAL_SHIPMENTS,
  INITIAL_PAYMENT_GATEWAYS,
  INITIAL_PAYMENT_TRANSACTIONS,
  INITIAL_BLOGS,
  INITIAL_SEO_CONFIGS,
  INITIAL_MEDIA,
  INITIAL_ORDERS,
} from '../data/mockData';
import { syncCatalogImagesToMediaAssets } from '../utils/mediaOptimizer';
import {
  resolveProductThumbnail,
  FALLBACK_PRODUCT_IMAGE,
  sanitizeProductImageUrl,
} from '../utils/imageFallback';
import { resolveStoreLogoSrc } from '../utils/storeLogo';
import { getArabCustomerAvatar } from '../utils/customerAvatars';
import { normalizeProductPricingFields, toApiPricing } from '../utils/productPricing';
import { nextSequentialOrderNumber } from '../utils/orderNumber';
import { isApiEnabled } from '../api/client';
import {
  bumpCacheTag,
  bumpStore,
  storeTag,
  subscribeCacheTags,
  getCacheEpoch,
  platformTag,
  DATA_EVENT,
  THEME_IDENTITY_EVENT,
  startCrossTabCacheBridge,
  parseStoreTag,
  type StoreResource,
} from '../api/cacheTags';
import * as tenantApi from '../api/tenantApi';
import { readAuthSession, writeAuthSession, hasLiveApiAuth, clearAuthSession } from '../auth/session';
import { exchangeClerkForSanctum } from '../auth/api';
import { hydrateStoreLoginEmailAccess } from '../auth/storeEmailAccess';
import { DEFAULT_COMMERCE_THEME_ID, defaultThemeSettings } from '../auth/defaultTheme';
import { effectivePlanCode } from '../auth/plans';
import { canDeleteEntities, canDeleteStoreOrders } from '../auth/roles';
import { toUserFriendlyError } from '../utils/userFriendlyError';

const API_MODE = isApiEnabled();
const isLiveApiActive = () => API_MODE && hasLiveApiAuth();

/** Drop oversized browser snapshots so first paint is not stuck on JSON.parse. Live API refills. */
function purgeHeavyDashboardCaches(): void {
  if (typeof localStorage === 'undefined') return;
  const limits: Record<string, number> = {
    unityteck_products_map: 2_000_000,
    unityteck_customers_map: 480_000,
    unityteck_media_map: 240_000,
    unityteck_orders_map: 80_000,
    unityteck_coupons_map: 200_000,
  };
  try {
    for (const [key, max] of Object.entries(limits)) {
      const raw = localStorage.getItem(key);
      if (raw && raw.length > max) localStorage.removeItem(key);
    }
  } catch {
    /* ignore quota / private mode */
  }
}

function readLeanLocalJson<T>(key: string, maxChars: number): T | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    if (raw.length > maxChars) {
      localStorage.removeItem(key);
      return null;
    }
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

purgeHeavyDashboardCaches();

/** Hard-deleted order ids — block stale GET/merge from resurrecting rows (~3 min). */
const DELETED_ORDER_TOMBSTONE_MS = 180_000;
const deletedOrderTombstones = new Map<string, number>();

function rememberDeletedOrder(orderId: string): void {
  const id = String(orderId || '').trim();
  if (!id) return;
  deletedOrderTombstones.set(id, Date.now());
}

function pruneDeletedOrderTombstones(now = Date.now()): void {
  for (const [id, at] of deletedOrderTombstones) {
    if (now - at > DELETED_ORDER_TOMBSTONE_MS) deletedOrderTombstones.delete(id);
  }
}

function isOrderTombstoned(orderId: string | undefined, now = Date.now()): boolean {
  const id = String(orderId || '').trim();
  if (!id) return false;
  const at = deletedOrderTombstones.get(id);
  if (at == null) return false;
  if (now - at > DELETED_ORDER_TOMBSTONE_MS) {
    deletedOrderTombstones.delete(id);
    return false;
  }
  return true;
}

/** Drop rows that belong to another tenant — coffee never keeps flowers, and vice versa. */
function onlyStoreRows<T extends { storeId?: string }>(storeId: string, rows: T[]): T[] {
  if (!storeId || !Array.isArray(rows) || rows.length === 0) return Array.isArray(rows) ? rows : [];
  return rows.filter((row) => {
    const sid = row?.storeId != null ? String(row.storeId).trim() : '';
    return !sid || sid === storeId;
  });
}

function mergeOrdersKeepItems(prevList: Order[], incoming: Order[]): Order[] {
  const now = Date.now();
  pruneDeletedOrderTombstones(now);
  const filterAlive = (list: Order[]) => list.filter((o) => !isOrderTombstoned(o.id, now));

  if (!prevList.length) return filterAlive(incoming);
  // Empty API payload after delete must win — never resurrect the previous list.
  if (!incoming.length) {
    const guardMs = 120_000;
    return filterAlive(
      prevList.filter((o) => {
        if (!o.id || isOrderTombstoned(o.id, now)) return false;
        const raw = o.createdAt || (o.date && o.time ? `${o.date}T${o.time}` : o.date) || '';
        const ts = raw ? Date.parse(raw.includes(' ') ? raw.replace(' ', 'T') : raw) : NaN;
        // Only keep very fresh local creates a stale empty GET may omit.
        if (!ts || Number.isNaN(ts)) return false;
        return now - ts < guardMs;
      }),
    );
  }
  const prevById = new Map(prevList.map((o) => [o.id, o]));
  const mergedIncoming = filterAlive(incoming).map((o) => {
    const old = prevById.get(o.id);
    let next = o;
    // Keep line items when lean GET omits them.
    if (!(o.items && o.items.length > 0) && old?.items && old.items.length > 0) {
      next = { ...next, items: old.items };
    }
    // Keep local archive flag until API column is present / synced.
    if (!o.isArchived && old?.isArchived) {
      next = { ...next, isArchived: true, archivedAt: old.archivedAt || next.archivedAt };
    }
    return next;
  });
  // Union by id: keep just-created local rows a stale GET may omit (≈2 min).
  const incomingIds = new Set(mergedIncoming.map((o) => o.id));
  const guardMs = 120_000;
  const localOnly = prevList.filter((o) => {
    if (!o.id || incomingIds.has(o.id) || isOrderTombstoned(o.id, now)) return false;
    const raw = o.createdAt || (o.date && o.time ? `${o.date}T${o.time}` : o.date) || '';
    const ts = raw ? Date.parse(raw.includes(' ') ? raw.replace(' ', 'T') : raw) : NaN;
    if (!ts || Number.isNaN(ts)) return false;
    return now - ts < guardMs;
  });
  if (!localOnly.length) return mergedIncoming;
  return [...localOnly, ...mergedIncoming];
}

/** Safe shell until Laravel stores load — never shown as fake commerce metrics. */
const PLACEHOLDER_STORE: Store = {
  id: '',
  name: 'Loading store…',
  slug: '',
  category: '',
  owner: '',
  ownerEmail: '',
  plan: 'free',
  masterGrantedPro: false,
  appearanceCustomize: true,
  status: 'pending',
  productsCount: 0,
  ordersCount: 0,
  revenue: 0,
  visitorsCount: 0,
  lastActivity: '',
  logo: '',
  accentColor: '#059669',
  dbIsolation: 'shared_store_id',
  createdAt: '',
};

interface TenantContextType {
  // API / mock data source (Phase 1.4–1.5)
  dataSource: 'mock' | 'api';
  apiReady: boolean;
  apiError: string | null;
  /** Bumps on every mutation / soft refresh — use as React dep for live UI. */
  cacheEpoch: number;
  /** Re-fetch active store (+ platform stores) from API without full page reload. */
  softRefreshTenantData: () => Promise<void>;
  /** Re-fetch one resource for a store from DB — golden zero-stale path. */
  revalidateResource: (
    storeId: string,
    resource: StoreResource,
    opts?: { fromRemote?: boolean },
  ) => Promise<void>;
  /** Next catalog page for this store only. Skips ids already on screen. */
  loadMoreCatalog: (storeId: string) => Promise<boolean>;

  // Mode & Store Navigation
  mode: 'master' | 'store';
  setMode: (mode: 'master' | 'store') => void;
  /** True only for Master Admin sessions — Store logins never see Master UI. */
  canAccessMaster: boolean;
  activeStoreId: string;
  activeStore: Store;
  setActiveStoreId: (storeId: string) => void;
  switchToStore: (storeId: string) => void;
  switchToMaster: () => void;

  // Stores (Master view)
  stores: Store[];
  createNewStore: (store: Omit<Store, 'id' | 'productsCount' | 'ordersCount' | 'revenue' | 'visitorsCount' | 'lastActivity' | 'createdAt'>) => void;
  toggleMasterGrant: (storeId: string) => void;
  /** Master-only: unlock store Appearance customize (colors / fonts / borders). */
  toggleAppearanceCustomize: (storeId: string) => void;
  toggleStoreStatus: (storeId: string) => void;
  updateStorePlan: (storeId: string, plan: PlanType) => void;
  updateCanvaTemplatesPerCategory: (storeId: string, limit: number | null) => void;
  updateStoreLanguages: (storeId: string, languages: { english: boolean; arabic: boolean }) => void;
  /** Master SuperAdmin only — change store login / owner email. */
  updateStoreOwnerEmail: (storeId: string, ownerEmail: string) => void;
  deleteStore: (storeId: string) => void;

  // Platform Metrics
  platformMetrics: PlatformMetrics;
  recentActivities: ActivityItem[];
  addActivity: (item: Omit<ActivityItem, 'id' | 'timeAgo'>) => void;

  // Domains & Hosting (Shared Hosting & Multi-Domain Dynamic Routing - Phase 6.1)
  domains: DomainRecord[];
  resolvedDomain: DomainResolutionResult | null;
  simulateDomain: (domain: string) => Promise<DomainResolutionResult>;
  activateDomain: (domainId: string) => void;
  toggleDomainSsl: (domainId: string) => void;
  addDomainRequest: (storeId: string, domainName: string, tier?: DomainRecord['hostingTier']) => void;
  /** Master Admin: unlock merchant buy after reviewing the request. */
  approveDomainPurchaseRequest: (domainId: string) => void;
  /** Merchant: complete buy only after Master approved. */
  completeDomainPurchaseAfterApproval: (domainId: string) => boolean;
  connectHostingerToStore: (storeId: string, config: { hostingId: string; plan: string; serverIp?: string }) => void;
  verifyDomainDns: (domainId: string) => void;
  deployStoreLive: (storeId: string, domainId?: string) => void;
  setStoreDomainMode: (storeId: string, mode: 'demo' | 'custom', customDomain?: string) => void;
  requestCustomDomainHosting: (storeId: string, domainName: string, tier?: DomainRecord['hostingTier']) => void;

  // Administrative Audit Tracking
  auditLogs: AuditLogItem[];
  addAuditLog: (item: Omit<AuditLogItem, 'id' | 'timestamp'>) => void;

  // Central Updates System (Per-Store Release Matrix)
  updates: UpdateRelease[];
  toggleStoreUpdate: (updateId: string, storeId: string) => void;
  approveUpdate: (updateId: string) => void;
  rollbackUpdate: (updateId: string) => void;

  // Multi-Theme System (Isolated Strictly Per-Store)
  themes: ThemeItem[]; // Current active store's isolated themes only
  allStoreThemes: Record<string, ThemeItem[]>;
  storeActiveTheme: Record<string, string>; // storeId -> themeId
  storeActiveHomepage: Record<string, string>; // storeId -> styleName
  /** localOnly: hydrate from MySQL without PUT (Incognito / first paint). */
  setStoreTheme: (
    storeId: string,
    themeId: string,
    opts?: { localOnly?: boolean },
  ) => void | Promise<void>;
  setStoreHomepageStyle: (storeId: string, style: string) => void;
  createStoreTheme: (storeId: string, theme: Omit<ThemeItem, 'id' | 'storeId'> & { id?: string }) => ThemeItem;
  updateStoreTheme: (storeId: string, themeId: string, updates: Partial<ThemeItem>) => void;
  deleteStoreTheme: (storeId: string, themeId: string) => void;
  duplicateStoreTheme: (storeId: string, themeId: string) => ThemeItem;

  // Marketplace & Plugins
  plugins: PluginItem[];
  storeInstalledPlugins: Record<string, string[]>; // storeId -> pluginIds
  toggleStorePlugin: (storeId: string, pluginId: string) => void;

  // Isolated Store Data (Returns data strictly for activeStoreId)
  currentCustomers: Customer[];
  allStoreCustomers: Record<string, Customer[]>;
  addCustomer: (cust: Omit<Customer, 'id' | 'storeId' | 'registeredDate'>) => void;
  updateCustomer: (id: string, updates: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  bulkDeleteCustomers: (ids: string[]) => void;
  bulkSetCustomerStatus: (ids: string[], status: Customer['status']) => void;

  currentChannels: ChannelPerformance[];
  currentProducts: Product[];
  allProducts: Record<string, Product[]>;
  addProduct: (product: Omit<Product, 'id' | 'storeId' | 'publishedAt' | 'isStale'>, targetStoreId?: string) => void;
  updateProduct: (productId: string, patch: Partial<Product>, targetStoreId?: string) => void;
  deleteProduct: (productId: string, targetStoreId?: string) => void;
  togglePublishProduct: (productId: string, targetStoreId?: string) => void;

  currentOrders: Order[];
  allOrders: Record<string, Order[]>;
  addOrder: (
    order: Omit<Order, 'id' | 'storeId' | 'orderNumber' | 'date'> & { date?: string },
    targetStoreId?: string,
  ) => Promise<Order>;
  /** Insert or replace an order row returned from Laravel (storefront or authenticated create). */
  syncOrderFromApi: (order: Order, targetStoreId?: string) => void;
  updateOrderStatus: (orderId: string, status: Order['status'], targetStoreId?: string) => void;
  updateOrder: (orderId: string, patch: Partial<Order>, targetStoreId?: string) => Promise<void>;
  processOrderReturn: (
    orderId: string,
    returnData: {
      reason: string;
      reasonDetails?: string;
      refundAmount?: number;
      restockInventory?: boolean;
      adminNotes?: string;
      status?: 'requested' | 'approved' | 'rejected' | 'completed';
    },
    targetStoreId?: string
  ) => Promise<void>;
  updateOrderCodStatus: (
    orderId: string,
    codStatus: CodStatus,
    notes?: string,
    targetStoreId?: string
  ) => Promise<void>;
  deleteOrder: (orderId: string, targetStoreId?: string) => void;
  archiveOrder: (orderId: string, targetStoreId?: string) => void;
  restoreOrder: (orderId: string, targetStoreId?: string) => void;
  permanentDeleteOrder: (orderId: string, targetStoreId?: string, reason?: string) => Promise<boolean>;

  // Coupons
  currentCoupons: CouponItem[];
  allCoupons: Record<string, CouponItem[]>;
  addCoupon: (coupon: Omit<CouponItem, 'id' | 'storeId' | 'usageCount'>) => void;
  updateCoupon: (couponId: string, patch: Partial<CouponItem>) => void;
  deleteCoupon: (couponId: string) => void;
  toggleCouponStatus: (couponId: string) => void;
  recordCouponUsage: (code: string) => void;

  // Store visitor tracking
  recordStoreVisit: (storeId?: string) => void;

  // Shipping & City delivery
  currentShipping: ShippingZone[];
  allShipping: Record<string, ShippingZone[]>;
  updateShippingRate: (id: string, rate: number, freeAbove: number, extraPatch?: Record<string, any>) => void | Promise<void>;
  addShippingCity: (
    cityName: string,
    rate: number,
    freeAbove: number,
    deliveryTime: string,
    extras?: {
      region?: string;
      ratePerKg?: number;
      minWeightKg?: number;
      maxWeightKg?: number;
      storeId?: string;
    },
  ) => void;
  deleteShippingCity: (id: string) => Promise<void>;

  // Real Configurable Shipping Methods
  currentShippingMethods: ShippingMethodItem[];
  allShippingMethods: Record<string, ShippingMethodItem[]>;
  addShippingMethod: (method: Omit<ShippingMethodItem, 'id' | 'storeId'>) => Promise<void>;
  updateShippingMethod: (id: string, updates: Partial<ShippingMethodItem>) => Promise<void>;
  deleteShippingMethod: (id: string) => Promise<void>;

  // Real Courier Integrations & Shipments
  currentCouriers: CourierConnectionItem[];
  allCouriers: Record<string, CourierConnectionItem[]>;
  currentShipments: ShipmentItem[];
  allShipments: Record<string, ShipmentItem[]>;
  connectCourier: (courier: {
    provider: CourierProviderCode;
    accountName: string;
    accountNumber?: string;
    apiKey: string;
    apiSecret?: string;
    entityPin?: string;
    isSandbox?: boolean;
    settings?: Record<string, unknown>;
  }) => Promise<{ success: boolean; message: string }>;
  testCourier: (id: string) => Promise<{ success: boolean; message: string }>;
  syncCourier: (id: string) => Promise<{ success: boolean; message: string }>;
  createShipmentForOrder: (orderId: string, provider: CourierProviderCode, weightKg?: number) => Promise<{ success: boolean; awb?: string; trackingNumber?: string; labelUrl?: string }>;
  updateShipmentStatus: (shipmentId: string, status: any, note?: string) => Promise<void>;

  // Real Payment Gateways & Transactions
  currentPaymentGateways: PaymentGatewayItem[];
  allPaymentGateways: Record<string, PaymentGatewayItem[]>;
  currentPaymentTransactions: PaymentTransactionItem[];
  allPaymentTransactions: Record<string, PaymentTransactionItem[]>;
  savePaymentGatewayConfig: (
    gateway: {
      provider: PaymentGatewayProvider;
      title: string;
      titleAr?: string;
      isEnabled?: boolean;
      isSandbox?: boolean;
      apiKey?: string;
      secretKey?: string;
      publicKey?: string;
      webhookSecret?: string;
      supportedMethods?: string[];
      showProductLogo?: boolean;
      transactionFeePercent?: number;
      transactionFeeFixed?: number;
    },
    targetStoreId?: string,
  ) => Promise<{ success: boolean; message: string }>;
  testPaymentGatewayConfig: (id: string) => Promise<{ success: boolean; message: string }>;
  verifyOrderPayment: (payload: {
    orderId: string;
    gatewayProvider: string;
    transactionReference: string;
    amount: number;
    paymentMethod: string;
  }) => Promise<{ success: boolean; status: string }>;
  refundPaymentOrder: (transactionId: string, amount: number, reason?: string) => Promise<{ success: boolean; message: string }>;

  // Blogs & Resources
  blogs: PlatformBlog[];

  // Client Onboarding Helper (Instant Demo Store + Dashboard generation)
  registerNewClient: (clientData: {
    clientName: string;
    email: string;
    businessName: string;
    category: string;
    plan: PlanType;
    /** Phase 2.5 — reserved from invite when present */
    storeId?: string;
    currency?: Store['currency'];
    locale?: Store['locale'];
    textDirection?: Store['textDirection'];
    timezone?: string;
    city?: string;
    phone?: string;
  }) => string; // returns new storeId

  // Live Storefront Cart Demo
  cart: Array<{
    product: Product;
    quantity: number;
    variationId?: string | null;
    selectedOptions?: Record<string, string> | null;
    unitPrice?: number;
  }>;
  addToCart: (
    product: Product,
    opts?: {
      variationId?: string | null;
      selectedOptions?: Record<string, string> | null;
      unitPrice?: number;
    },
  ) => void;
  removeFromCart: (productId: string, variationId?: string | null) => void;
  clearCart: () => void;

  // Google SEO, Tag Manager, Analytics & Indexing Console
  seoConfigs: Record<string, StoreSEOConfig>;
  currentSEOConfig: StoreSEOConfig;
  updateStoreSEOConfig: (storeId: string, updates: Partial<StoreSEOConfig>) => void;
  /** Master health hub: load SEO / payments / shipping for one store without switching active. */
  prefetchStoreHealthBundle: (storeId: string) => Promise<void>;
  /**
   * Load shipping/payments/coupons/seo extras on demand (not on dashboard boot).
   * Call when merchant opens shipping, payments, coupons, SEO, or settings tabs.
   */
  ensureStoreRestData: (storeId?: string) => Promise<void>;
  connectGoogleAccount: (storeId: string, email: string) => void;
  disconnectGoogleAccount: (storeId: string) => void;
  submitUrlToGoogleIndexing: (
    storeId: string,
    url: string,
  ) => Promise<{ ok: boolean; message?: string }>;

  // Central Media Library System
  currentMedia: MediaAsset[];
  allMedia: Record<string, MediaAsset[]>;
  addMediaAsset: (
    asset: Omit<MediaAsset, 'id' | 'storeId' | 'uploadDate' | 'updatedAt' | 'version'>,
    targetStoreId?: string,
  ) => MediaAsset;
  updateMediaAsset: (id: string, patch: Partial<MediaAsset>, targetStoreId?: string) => void;
  deleteMediaAsset: (id: string, targetStoreId?: string) => boolean;
  replaceMediaAsset: (
    id: string,
    newFile: {
      url: string;
      fileName?: string;
      fileSize?: number;
      width?: number;
      height?: number;
      mimeType?: string;
      fileType?: MediaType;
      optimizedUrl?: string;
      webpUrl?: string;
      thumbnailUrl?: string;
      posterUrl?: string;
    },
    targetStoreId?: string,
  ) => void;
  getMediaUsages: (mediaIdOrUrl: string, targetStoreId?: string) => MediaUsage[];
  syncProductImagesToMedia: (targetStoreId?: string) => number;

  // Global UI State
  showArchDrawer: boolean;
  setShowArchDrawer: (show: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  notificationCount: number;
}

export function createFallbackTenantContext(): TenantContextType {
  const store = INITIAL_STORES[0];
  return {
    dataSource: 'mock',
    apiReady: true,
    apiError: null,
    cacheEpoch: 1,
    softRefreshTenantData: async () => {},
    revalidateResource: async () => {},
    loadMoreCatalog: async () => false,
    mode: 'store',
    setMode: () => {},
    canAccessMaster: false,
    activeStoreId: store?.id || 'store-1',
    activeStore: store,
    setActiveStoreId: () => {},
    switchToStore: () => {},
    switchToMaster: () => {},
    stores: INITIAL_STORES,
    createNewStore: () => {},
    toggleMasterGrant: () => {},
    toggleAppearanceCustomize: () => {},
    toggleStoreStatus: () => {},
    updateStorePlan: () => {},
    updateCanvaTemplatesPerCategory: () => {},
    updateStoreLanguages: () => {},
    updateStoreOwnerEmail: () => {},
    deleteStore: () => {},
    platformMetrics: {
      totalRevenue: 28450,
      totalOrders: 14,
      totalStores: 3,
      activeStores: 3,
      mrr: 12000,
      arr: 144000,
      activeSubscriptions: 3,
      databaseHealth: 'healthy',
      totalCustomers: 12,
      activePromotions: 3,
      avgOrderValue: 2030,
      ordersGrowth: 15,
      revenueGrowth: 22,
    },
    recentActivities: [],
    addActivity: () => {},
    domains: [],
    resolvedDomain: null,
    simulateDomain: async () => ({ resolved: false, domain: '' }),
    activateDomain: () => {},
    toggleDomainSsl: () => {},
    addDomainRequest: () => {},
    approveDomainPurchaseRequest: () => {},
    completeDomainPurchaseAfterApproval: () => false,
    connectHostingerToStore: () => {},
    verifyDomainDns: () => {},
    deployStoreLive: () => {},
    setStoreDomainMode: () => {},
    requestCustomDomainHosting: () => {},
    auditLogs: [],
    addAuditLog: () => {},
    updates: [],
    toggleStoreUpdate: () => {},
    approveUpdate: () => {},
    rollbackUpdate: () => {},
    themes: [],
    allStoreThemes: {},
    storeActiveTheme: {},
    storeActiveHomepage: {},
    setStoreTheme: () => {},
    setStoreHomepageStyle: () => {},
    createStoreTheme: () => ({} as any),
    updateStoreTheme: () => {},
    deleteStoreTheme: () => {},
    duplicateStoreTheme: () => ({} as any),
    plugins: [],
    storeInstalledPlugins: {},
    toggleStorePlugin: () => {},
    currentCustomers: (INITIAL_CUSTOMERS && store && INITIAL_CUSTOMERS[store.id]) || [],
    allStoreCustomers: INITIAL_CUSTOMERS || {},
    addCustomer: () => {},
    updateCustomer: () => {},
    deleteCustomer: () => {},
    bulkDeleteCustomers: () => {},
    bulkSetCustomerStatus: () => {},
    currentChannels: (INITIAL_CHANNELS && store && INITIAL_CHANNELS[store.id]) || [],
    currentProducts: (INITIAL_PRODUCTS && store && INITIAL_PRODUCTS[store.id]) || [],
    allProducts: INITIAL_PRODUCTS || {},
    addProduct: () => {},
    updateProduct: () => {},
    deleteProduct: () => {},
    togglePublishProduct: () => {},
    currentOrders: [],
    allOrders: {},
    addOrder: async () => ({}) as Order,
    syncOrderFromApi: () => {},
    updateOrderStatus: () => {},
    updateOrder: async () => {},
    processOrderReturn: async () => {},
    updateOrderCodStatus: async () => {},
    deleteOrder: () => {},
    currentCoupons: (INITIAL_COUPONS && store && INITIAL_COUPONS[store.id]) || [],
    addCoupon: () => {},
    updateCoupon: () => {},
    toggleCouponStatus: () => {},
    deleteCoupon: () => {},
    currentShipping: (INITIAL_SHIPPING && store && INITIAL_SHIPPING[store.id]) || [],
    updateShippingZonePrice: () => {},
    toggleShippingZoneStatus: () => {},
    currentShippingMethods: (INITIAL_SHIPPING_METHODS && store && INITIAL_SHIPPING_METHODS[store.id]) || [],
    toggleShippingMethod: () => {},
    currentCouriers: (INITIAL_COURIERS && store && INITIAL_COURIERS[store.id]) || [],
    connectCourier: () => {},
    toggleCourier: () => {},
    currentShipments: (INITIAL_SHIPMENTS && store && INITIAL_SHIPMENTS[store.id]) || [],
    createShipment: () => {},
    updateShipmentStatus: () => {},
    currentPaymentGateways: (INITIAL_PAYMENT_GATEWAYS && store && INITIAL_PAYMENT_GATEWAYS[store.id]) || [],
    updatePaymentGatewayConfig: () => {},
    togglePaymentGateway: () => {},
    currentPaymentTransactions: (INITIAL_PAYMENT_TRANSACTIONS && store && INITIAL_PAYMENT_TRANSACTIONS[store.id]) || [],
    currentCart: { items: [], total: 0, subtotal: 0, tax: 0, shipping: 0, itemCount: 0 },
    addToCart: () => {},
    removeFromCart: () => {},
    updateCartItemQuantity: () => {},
    clearCart: () => {},
    applyCartCoupon: () => {},
    removeCartCoupon: () => {},
    blogs: [],
    currentSEOConfig: {
      storeId: store?.id || '',
      googleConnected: false,
      googleAccountEmail: null,
      connectedAt: null,
      ga4MeasurementId: '',
      gtmContainerId: '',
      tiktokPixelId: '',
      tiktokAccessToken: '',
      snapchatPixelId: '',
      snapchatApiToken: '',
      searchConsoleConnected: false,
      searchConsoleVerificationTag: '',
      indexingApiEnabled: false,
      metaTitle: '',
      metaDescription: '',
      keywords: [],
      robotsTxt: '',
      llmsTxt: '',
      sitemapUrl: '',
      indexedUrlsCount: 0,
      totalSearchClicks: 0,
      totalSearchImpressions: 0,
      avgCtr: 0,
      avgPosition: 0,
      lastIndexingPing: 'Never',
      submittedUrls: [],
      topQueries: [],
    },
    updateStoreSEOConfig: () => {},
    prefetchStoreHealthBundle: async () => {},
    ensureStoreRestData: async () => {},
    connectGoogleAccount: () => {},
    disconnectGoogleAccount: () => {},
    submitUrlToGoogleIndexing: async () => ({ ok: false, message: 'Tenant not ready' }),
    currentMedia: (INITIAL_MEDIA && store && INITIAL_MEDIA[store.id]) || [],
    allStoreMedia: INITIAL_MEDIA || {},
    addMediaAsset: () => ({} as any),
    updateMediaAsset: () => {},
    deleteMediaAsset: () => true,
    replaceMediaAsset: () => {},
    getMediaUsages: () => [],
    syncProductImagesToMedia: () => 0,
    showArchDrawer: false,
    setShowArchDrawer: () => {},
    searchQuery: '',
    setSearchQuery: () => {},
    notificationCount: 0,
  } as unknown as TenantContextType;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

export const TenantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<'master' | 'store'>(() => {
    try {
      if (typeof window !== 'undefined') {
        const q = new URLSearchParams(window.location.search);
        if (q.get('store') || q.get('storeId') || q.get('tenant') || q.get('fullscreen') === '1') {
          return 'store';
        }
        const session = readAuthSession();
        if (session && session.portal === 'store') {
          return 'store';
        }
      }
    } catch {}
    return 'master';
  });
  const [authTick, setAuthTick] = useState(0);
  const [stores, setStores] = useState<Store[]>(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('unityteck_stores');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const parsedMap = new Map<string, Store>(parsed.map((s: Store) => [s.id, s]));
            // Start with all INITIAL_STORES guaranteed to be present with fresh master metadata
            const merged: Store[] = INITIAL_STORES.map((initStore) => {
              const savedStore = parsedMap.get(initStore.id);
              if (savedStore) {
                return {
                  ...initStore,
                  ...savedStore,
                  // Guarantee essential properties from latest master config
                  name: savedStore.name || initStore.name,
                  nameAr: initStore.nameAr || savedStore.nameAr,
                  nameEn: initStore.nameEn || savedStore.nameEn,
                  category: savedStore.category || initStore.category,
                  categoryAr: initStore.categoryAr || savedStore.categoryAr,
                  categoryEn: initStore.categoryEn || savedStore.categoryEn,
                  owner: savedStore.owner || initStore.owner,
                  ownerAr: initStore.ownerAr || savedStore.ownerAr,
                  ownerEn: initStore.ownerEn || savedStore.ownerEn,
                  logo: resolveStoreLogoSrc(savedStore.logo) || resolveStoreLogoSrc(initStore.logo) || '',
                  domain: initStore.domain || savedStore.domain,
                  hosting_id: initStore.hosting_id || savedStore.hosting_id,
                  database_id: initStore.database_id || savedStore.database_id,
                  plan: savedStore.plan || initStore.plan,
                  status: savedStore.status || initStore.status,
                  productsCount: Math.max(initStore.productsCount || 0, savedStore.productsCount || 0),
                  ordersCount: Math.max(initStore.ordersCount || 0, savedStore.ordersCount || 0),
                  revenue: Math.max(initStore.revenue || 0, savedStore.revenue || 0),
                  workspacePath: initStore.workspacePath || savedStore.workspacePath,
                  languages: savedStore.languages || initStore.languages || { english: true, arabic: true },
                };
              }
              return initStore;
            });

            // Also preserve any custom stores created by user in session
            parsed.forEach((s: Store) => {
              if (!merged.some((m) => m.id === s.id)) {
                merged.push(s);
              }
            });

            try {
              localStorage.setItem('unityteck_stores', JSON.stringify(merged));
            } catch {}
            return merged;
          }
        }
      }
    } catch {}
    return INITIAL_STORES;
  });
  const [activeStoreId, setActiveStoreId] = useState<string>(() => {
    try {
      if (typeof window !== 'undefined') {
        const q = new URLSearchParams(window.location.search);
        const s = (q.get('store') || q.get('storeId') || q.get('tenant') || q.get('demo') || '').toLowerCase();
        const p = (window.location.pathname || '').toLowerCase();

        // 1. Highest Priority: Explicit URL parameter or explicit path
        if (
          s === 'car' ||
          s === 'cars' ||
          s === 'bleco' ||
          s === 'transport' ||
          s === 'store-bleco' ||
          s === 'alsaeedi' ||
          s === 'tanjeed' ||
          s === 'mats' ||
          s === 'seats' ||
          s === 'varotn' ||
          s === 'varotan' ||
          s === 'saeedi' ||
          p.startsWith('/car') ||
          p.startsWith('/cars') ||
          p.startsWith('/bleco')
        ) {
          return 'store-bleco';
        }
        const host = (window.location.hostname || '').toLowerCase().replace(/^www\./, '');
        const pathSlugInit = storeSlugFromStorePath(p) || '';
        const storeHint = (s || pathSlugInit).toLowerCase();

        // Explicit store query/path wins over apex-host coffee default
        if (storeHint === 'souq-default' || storeHint === 'store-souq-default') {
          return 'store-souq-default';
        }
        if (
          storeHint === 'ahadstore' ||
          storeHint === 'store-ahadstore' ||
          storeHint === 'ahad'
        ) {
          return 'store-ahadstore';
        }
        if (s === 'coffee' || s === 'store-coffee' || s === 'roasters' || p.startsWith('/coffee') || p.startsWith('/public_html')) {
          return 'store-coffee';
        }
        if (s === 'flowers' || s === 'store-1' || s === 'hadaya' || s === 'makkah' || s === 'giftshop' || p.startsWith('/flowers') || p.startsWith('/hadaya')) {
          return 'store-1';
        }
        if (storeHint) {
          const matched = INITIAL_STORES.find(
            (st) => st.id.toLowerCase() === storeHint || st.slug?.toLowerCase() === storeHint,
          );
          if (matched) return matched.id;
          if (storeHint.startsWith('store-')) return storeHint;
        }

        // 2. Multi-Domain & Subdomain Hostname Detection (Phase 6.1)
        const hostParam = q.get('test_domain') || q.get('host');
        const effectiveHostname = hostParam || (typeof window !== 'undefined' ? window.location.hostname : '');
        if (effectiveHostname) {
          const centralSlug = merchantSubdomainSlug(effectiveHostname);
          if (centralSlug === 'souq-default') return 'store-souq-default';
          if (centralSlug === 'ahadstore') return 'store-ahadstore';
          if (centralSlug) return `store-${centralSlug}`;
          const domRes = resolveDomainLocal(effectiveHostname, INITIAL_STORES, INITIAL_DOMAINS);
          if (domRes.resolved && domRes.storeId) {
            return domRes.storeId;
          }
        }

        // 3. Active Session Priority (only when no explicit store parameter in URL)
        // Must beat apex mieraf→coffee default — otherwise ahad/souq sessions flip to coffee.
        const session = readAuthSession();
        if (session && session.portal === 'store' && session.storeId) {
          return session.storeId;
        }

        // Apex central host (no store param / subdomain / session) → coffee flagship
        if (host === 'mieraf-ksa.com' && !storeHint) {
          return 'store-coffee';
        }

        // 4. Saved localStorage preference
        const saved = localStorage.getItem('unityteck_active_store_id');
        if (
          saved &&
          (saved === 'store-bleco' ||
            saved === 'store-coffee' ||
            saved === 'store-1' ||
            saved === 'store-ahadstore' ||
            saved === 'store-souq-default')
        ) {
          return saved;
        }
      }
    } catch {}
    return INITIAL_STORES[0].id;
  });

  // Always keep unityteck_active_store_id synced in localStorage
  useEffect(() => {
    if (activeStoreId && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('unityteck_active_store_id', activeStoreId);
      } catch {}
    }
  }, [activeStoreId]);

  // Dynamically listen to URL changes (?store=, ?demo=, /car, /coffee) to switch active store instantly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromUrl = () => {
      try {
        const q = new URLSearchParams(window.location.search);
        const p = (window.location.pathname || '').toLowerCase();
        const pathSlug = storeSlugFromStorePath(p) || '';
        const s = (
          q.get('store') ||
          q.get('storeId') ||
          q.get('tenant') ||
          q.get('demo') ||
          pathSlug ||
          ''
        ).toLowerCase();

        let targetId: string | null = null;
        if (
          s === 'car' ||
          s === 'cars' ||
          s === 'bleco' ||
          s === 'transport' ||
          s === 'store-bleco' ||
          s === 'alsaeedi' ||
          s === 'tanjeed' ||
          s === 'mats' ||
          s === 'seats' ||
          s === 'varotn' ||
          s === 'varotan' ||
          s === 'saeedi' ||
          p.startsWith('/car') ||
          p.startsWith('/cars') ||
          p.startsWith('/bleco')
        ) {
          targetId = 'store-bleco';
        } else if (s === 'souq-default' || s === 'store-souq-default') {
          targetId = 'store-souq-default';
        } else if (
          s === 'coffee' ||
          s === 'store-coffee' ||
          s === 'coffee-store' ||
          s === 'roasters' ||
          p.startsWith('/coffee') ||
          p.startsWith('/public_html')
        ) {
          targetId = 'store-coffee';
        } else if (s === 'flowers' || s === 'store-1' || s === 'hadaya' || s === 'makkah' || s === 'giftshop' || p.startsWith('/flowers') || p.startsWith('/hadaya')) {
          targetId = 'store-1';
        } else if (s) {
          const fromSlug = storeIdFromAdminSlug(s);
          const matched = storesRef.current.find(
            (st) => st.id.toLowerCase() === s || st.slug?.toLowerCase() === s,
          );
          targetId = matched?.id || fromSlug;
        } else {
          const hostNow = (window.location.hostname || '').toLowerCase().replace(/^www\./, '');
          const centralSlug = merchantSubdomainSlug(hostNow);
          if (centralSlug === 'souq-default') targetId = 'store-souq-default';
          else if (centralSlug === 'ahadstore') targetId = 'store-ahadstore';
          else if (centralSlug) targetId = `store-${centralSlug}`;
          else {
            // Admin merchant session wins over apex host default (mieraf → coffee).
            const session = readAuthSession();
            const onAdmin = p.startsWith('/admin') || p.startsWith('/store/login');
            if (onAdmin && session?.portal === 'store' && session.storeId) {
              targetId = session.storeId;
            } else if (hostNow === 'mieraf-ksa.com') {
              targetId = 'store-coffee';
            }
          }
        }

        // Store merchant session is absolute on /admin — never host-default to another tenant.
        if (targetId) {
          const session = readAuthSession();
          const onAdmin = p.startsWith('/admin');
          if (
            onAdmin &&
            session?.portal === 'store' &&
            session.storeId &&
            targetId !== session.storeId
          ) {
            targetId = session.storeId;
          }
        }

        if (targetId && targetId !== activeStoreIdRef.current) {
          setActiveStoreId(targetId);
        }
      } catch {}
    };

    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('pushstate', syncFromUrl);
    window.addEventListener('replacestate', syncFromUrl);
    syncFromUrl();
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('pushstate', syncFromUrl);
      window.removeEventListener('replacestate', syncFromUrl);
    };
  }, []);
  const [dataSource, setDataSource] = useState<'mock' | 'api'>(() => (isLiveApiActive() ? 'api' : 'mock'));
  const [apiReady, setApiReady] = useState(false);
  const [apiError, setApiErrorState] = useState<string | null>(null);
  /** Always store merchant-safe copy — never SQL / HTTP / artisan dumps. */
  const setApiError = useCallback((msg: string | null) => {
    if (msg == null || String(msg).trim() === '') {
      setApiErrorState(null);
      return;
    }
    setApiErrorState(toUserFriendlyError(msg));
  }, []);
  const dataSourceRef = useRef<'mock' | 'api'>(isLiveApiActive() ? 'api' : 'mock');
  dataSourceRef.current = dataSource;
  const activeStoreIdRef = useRef(activeStoreId);
  activeStoreIdRef.current = activeStoreId;
  const storesRef = useRef(stores);
  storesRef.current = stores;
  
  // Isolated data sets with localStorage lifetime persistence
  const [customersMap, setCustomersMap] = useState<Record<string, Customer[]>>(() => {
    // Live API: never hydrate mock INITIAL_CUSTOMERS / stale lean cache (zero-mock).
    if (API_MODE) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('unityteck_customers_map');
        }
      } catch {
        /* ignore */
      }
      return {};
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('unityteck_customers_map');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            let updated = false;
            Object.keys(INITIAL_CUSTOMERS).forEach((storeId) => {
              const initList = INITIAL_CUSTOMERS[storeId] || [];
              const currList = parsed[storeId];
              if (!Array.isArray(currList) || currList.length < initList.length) {
                parsed[storeId] = initList;
                updated = true;
              }
            });
            if (updated) {
              try { localStorage.setItem('unityteck_customers_map', JSON.stringify(parsed)); } catch {}
            }
            return parsed;
          }
        }
      }
    } catch {}
    return INITIAL_CUSTOMERS;
  });

  const saveCustomersMap = (map: Record<string, Customer[]>) => {
    // API mode: do not persist customers to localStorage (prevents mock / stale names).
    if (API_MODE) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('unityteck_customers_map');
        }
      } catch {
        /* ignore */
      }
      return;
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('unityteck_customers_map', JSON.stringify(map));
      }
    } catch {}
  };

  const [channelsMap] = useState<Record<string, ChannelPerformance[]>>(
    isLiveApiActive() ? {} : INITIAL_CHANNELS,
  );

  const [productsMap, setProductsMap] = useState<Record<string, Product[]>>(() => {
    if (API_MODE) {
      return readLeanLocalJson<Record<string, Product[]>>('unityteck_products_map', 2_000_000) || {};
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('unityteck_products_map');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            // Live API mode: keep last cached catalog as-is. Never "heal" with
            // INITIAL_* seeds — that wiped real Hostinger rows (e.g. coffee 15→5).
            if (API_MODE) {
              return parsed;
            }
            let updated = false;
            Object.keys(INITIAL_PRODUCTS).forEach((storeId) => {
              const initList = INITIAL_PRODUCTS[storeId] || [];
              const currList = parsed[storeId];
              if (!Array.isArray(currList)) {
                parsed[storeId] = initList;
                updated = true;
              }
            });
            const blecoProds = parsed['store-bleco'];
            const hasOldDupCamry = Array.isArray(blecoProds) && blecoProds.some((p: Product) => p.id === 'prod-seat-camry-2025-camel');
            const hasOldEnglishName = Array.isArray(blecoProds) && blecoProds.some((p: Product) => p.name?.startsWith('Car seat covers made of') || p.name?.startsWith('Car seat covers'));
            const isOldOrder = Array.isArray(blecoProds) && blecoProds.length > 4 && blecoProds[4]?.id !== 'prod-seat-camry-2025-leather';
            const hasOldSallaImg = Array.isArray(blecoProds) && blecoProds.some((p: Product) => p.image?.includes('salla.sa') || p.id === 'prod-seat-camry-2018-fabric');
            const hasMissingSeats = Array.isArray(blecoProds) && !blecoProds.some((p: Product) => p.id === 'prod-seat-camry-2025-leather');
            if (!blecoProds || !Array.isArray(blecoProds) || blecoProds.length === 0 || hasOldDupCamry || hasOldEnglishName || isOldOrder || hasOldSallaImg || hasMissingSeats || blecoProds[0]?.id?.startsWith('FLT-') || blecoProds[0]?.sku?.startsWith('FLEET-')) {
              parsed['store-bleco'] = INITIAL_PRODUCTS['store-bleco'];
              updated = true;
            }
            // Coffee heal (mock mode only): legacy Ethiopian demos / truncated catalog.
            const coffeeProds = parsed['store-coffee'];
            const initCoffee = INITIAL_PRODUCTS['store-coffee'] || [];
            const hasLegacyEthiopianBeans =
              Array.isArray(coffeeProds) &&
              coffeeProds.some(
                (p: Product) =>
                  p.id === 'cof-prod-101' ||
                  p.id === 'cof-prod-102' ||
                  Boolean(p.sku?.startsWith('COF-ETH-')),
              );
            const coffeeTooShort =
              !coffeeProds ||
              !Array.isArray(coffeeProds) ||
              coffeeProds.length < initCoffee.length;
            if (hasLegacyEthiopianBeans || coffeeTooShort) {
              parsed['store-coffee'] = initCoffee;
              updated = true;
            }
            if (updated) {
              try { localStorage.setItem('unityteck_products_map', JSON.stringify(parsed)); } catch {}
            }
            return parsed;
          }
        }
      }
    } catch {}
    return API_MODE ? {} : INITIAL_PRODUCTS;
  });

  const saveProductsMap = (map: Record<string, Product[]>) => {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = JSON.stringify(map);
      if (raw.length > 2_000_000) {
        localStorage.removeItem('unityteck_products_map');
        return;
      }
      localStorage.setItem('unityteck_products_map', raw);
    } catch {}
  };

  /** Apply API catalog + persist. Never replace a populated list with [] (transient empty). */
  const applyProductsFromApi = useCallback((storeId: string, products: Product[], total?: number) => {
    if (!storeId || !Array.isArray(products)) return;
    setProductsMap((prev) => {
      const prevList = Array.isArray(prev[storeId]) ? prev[storeId] : [];
      const scoped = onlyStoreRows(storeId, products);
      if (scoped.length === 0 && prevList.length > 0) {
        return prev;
      }
      const seen = new Set<string>();
      const nextList: Product[] = [];
      for (const row of scoped) {
        if (!row?.id || seen.has(row.id)) continue;
        seen.add(row.id);
        nextList.push(row.storeId ? row : { ...row, storeId });
      }
      const next = { ...prev, [storeId]: nextList };
      saveProductsMap(next);
      return next;
    });
    const count = typeof total === 'number' ? total : products.length;
    if (count > 0) {
      setStores((prev) =>
        prev.map((s) =>
          s.id === storeId ? { ...s, productsCount: count } : s,
        ),
      );
    }
  }, []);

  // Public catalog fills Products. Own this path alone — core tier must not
  // double-fetch. Defer slightly so /admin shell paints before Hostinger RTT.
  // Public storefront catalog is owned by the storefrontOnly effect (skip duplicate 48).
  useEffect(() => {
    if (!API_MODE || !activeStoreId) return;
    if (typeof window !== 'undefined' && isStorefrontPath(window.location.pathname)) return;
    let cancelled = false;
    const run = async () => {
      try {
        const catalog = await tenantApi.fetchStorefrontCatalogAll(activeStoreId, 100);
        if (cancelled || catalog.data.length === 0) return;
        catalogPageRef.current[activeStoreId] = 1;
        applyProductsFromApi(activeStoreId, catalog.data, catalog.total);
        setApiError(null);
        setCacheEpoch((n) => n + 1);
      } catch {
        /* keep whatever catalog is already in memory */
      }
    };
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    const idleId = typeof ric === 'function' ? ric(() => { void run(); }, { timeout: 800 }) : 0;
    const timeoutId = typeof ric === 'function' ? 0 : window.setTimeout(() => { void run(); }, 50);
    return () => {
      cancelled = true;
      if (idleId && typeof (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback === 'function') {
        (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(idleId);
      }
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [activeStoreId, applyProductsFromApi, setApiError]);

  const catalogPageRef = useRef<Record<string, number>>({});
  const loadMoreCatalog = useCallback(async (storeId: string): Promise<boolean> => {
    if (!storeId || !API_MODE) return false;
    const nextPage = (catalogPageRef.current[storeId] || 1) + 1;
    const page = await tenantApi.fetchStorefrontCatalogPage(storeId, nextPage, 48);
    if (!page.data.length) return false;
    catalogPageRef.current[storeId] = nextPage;
    setProductsMap((prev) => {
      const prevList = Array.isArray(prev[storeId]) ? prev[storeId] : [];
      const seen = new Set(prevList.map((row) => row.id));
      const extra = page.data.filter((row) => row?.id && !seen.has(row.id));
      if (!extra.length) return prev;
      const next = { ...prev, [storeId]: [...prevList, ...extra] };
      saveProductsMap(next);
      return next;
    });
    if (page.total > 0) {
      setStores((prev) => prev.map((s) => (s.id === storeId ? { ...s, productsCount: page.total } : s)));
    }
    return nextPage < page.lastPage;
  }, []);

  const [ordersMap, setOrdersMap] = useState<Record<string, Order[]>>(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('unityteck_orders_map');
      }
    } catch {}
    if (API_MODE) return {};
    return {
      'store-1': [...(INITIAL_ORDERS['store-1'] || [])],
      'store-coffee': [...(INITIAL_ORDERS['store-coffee'] || [])],
      'store-bleco': [...(INITIAL_ORDERS['store-bleco'] || [])],
    };
  });

  const saveOrdersMap = (map: Record<string, Order[]>) => {
    // Live API: never persist orders to localStorage (prevents stale / mock bleed).
    if (API_MODE) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('unityteck_orders_map');
        }
      } catch {
        /* ignore */
      }
      return;
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('unityteck_orders_map', JSON.stringify(map));
      }
    } catch {}
  };
  const [activities, setActivities] = useState<ActivityItem[]>(() =>
    API_MODE ? [] : RECENT_ACTIVITIES,
  );

  // Domains & Updates
  const [domains, setDomains] = useState<DomainRecord[]>(() => {
    if (API_MODE) return [];
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('unityteck_domains');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const merged = [...parsed];
            INITIAL_DOMAINS.forEach((initDom) => {
              if (!merged.some((d) => d.id === initDom.id || d.domainName === initDom.domainName)) {
                merged.push(initDom);
              }
            });
            try { localStorage.setItem('unityteck_domains', JSON.stringify(merged)); } catch {}
            return merged;
          }
        }
      }
    } catch {}
    return INITIAL_DOMAINS;
  });

  const [resolvedDomain, setResolvedDomain] = useState<DomainResolutionResult | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const q = new URLSearchParams(window.location.search);
        const hostParam = q.get('test_domain') || q.get('host');
        const effectiveHostname = hostParam || window.location.hostname;
        if (effectiveHostname) {
          return resolveDomainLocal(effectiveHostname, INITIAL_STORES, INITIAL_DOMAINS);
        }
      }
    } catch {}
    return null;
  });

  const [updates, setUpdates] = useState<UpdateRelease[]>(() => {
    if (API_MODE) return [];
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('unityteck_updates');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map((u: UpdateRelease) => ({
              ...u,
              deployedStoreIds: Array.from(new Set(u.deployedStoreIds || [])),
            }));
          }
        }
      }
    } catch {}
    return INITIAL_UPDATES;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(() =>
    API_MODE ? [] : INITIAL_AUDIT_LOGS,
  );

  // Multi-Theme System: installed themes are per store. Marketplace may list others as paid only.
  const [allStoreThemes, setAllStoreThemes] = useState<Record<string, ThemeItem[]>>(() => {
    const healCoffeeOneTheme = (map: Record<string, ThemeItem[]>): Record<string, ThemeItem[]> => {
      const coffeeList = map['store-coffee'];
      if (!Array.isArray(coffeeList) || coffeeList.length <= 1) return map;
      const official =
        coffeeList.find((t) => t.id === 'theme-coffee-artisan' || t.id === 'theme-coffee') ||
        coffeeList.find((t) => t.isDefault) ||
        coffeeList[0];
      if (!official) return map;
      const next = {
        ...map,
        'store-coffee': [{ ...official, id: 'theme-coffee-artisan', isDefault: true, storeId: 'store-coffee' }],
      };
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('unityteck_store_themes_map', JSON.stringify(next));
        }
      } catch {
        /* ignore */
      }
      return next;
    };

    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('unityteck_store_themes_map');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === 'object') return healCoffeeOneTheme(parsed);
        }
      }
    } catch {}
    return healCoffeeOneTheme({ ...INITIAL_STORE_THEMES });
  });

  const saveStoreThemesMap = (map: Record<string, ThemeItem[]>) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('unityteck_store_themes_map', JSON.stringify(map));
      }
    } catch {}
  };

  const [storeActiveTheme, setStoreActiveTheme] = useState<Record<string, string>>(() => {
    const defaults: Record<string, string> = {
      'store-1': 'theme-souq-selia-default',
      'store-coffee': 'theme-souq-selia-default',
      'store-bleco': 'theme-souq-selia-default',
      'store-souq-default': 'theme-souq-selia-default',
      'store-ahadstore': 'theme-souq-selia-default',
    };
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('unityteck_store_active_theme_map');
        if (saved) {
          const parsed = JSON.parse(saved) as Record<string, string>;
          // Only rewrite retired / incomplete shells → Selia.
          // NEVER rewrite live flagships (coffee-artisan / flora / bleco) — merchants switch those.
          const retiredIds = new Set([
            'theme-souq-global-foundation',
            'theme-commerce-starter',
            'souq-global-foundation',
            'global-color-fonts',
          ]);
          for (const key of Object.keys(defaults)) {
            const cur = parsed[key];
            if (!cur || retiredIds.has(cur)) {
              parsed[key] = 'theme-souq-selia-default';
            }
          }
          try {
            localStorage.setItem('unityteck_store_active_theme_map', JSON.stringify(parsed));
          } catch {
            /* ignore */
          }
          return { ...defaults, ...parsed };
        }
      }
    } catch {
      /* fallback */
    }
    return defaults;
  });
  const [storeActiveHomepage, setStoreActiveHomepage] = useState<Record<string, string>>(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('unityteck_store_active_homepage_map');
        if (saved) return JSON.parse(saved);
      }
    } catch {
      /* fallback */
    }
    return {
      'store-1': 'Default Commerce',
      'store-coffee': 'Default Commerce',
      'store-bleco': 'Default Commerce',
    };
  });

  const [plugins] = useState<PluginItem[]>(INITIAL_PLUGINS);
  const [storeInstalledPlugins, setStoreInstalledPlugins] = useState<Record<string, string[]>>({
    'store-1': ['plug-mada', 'plug-tabby', 'plug-tamara', 'plug-smsa', 'plug-whatsapp', 'plug-zatca'],
    'store-coffee': ['plug-mada', 'plug-tabby', 'plug-tamara', 'plug-smsa', 'plug-whatsapp', 'plug-zatca'],
    'store-bleco': ['plug-mada', 'plug-tabby', 'plug-tamara', 'plug-smsa', 'plug-whatsapp', 'plug-zatca'],
  });

  // Coupons & Shipping
  const [couponsMap, setCouponsMap] = useState<Record<string, CouponItem[]>>(() => {
    if (isLiveApiActive()) return {};
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('unityteck_coupons_map');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      }
    } catch {}
    return INITIAL_COUPONS;
  });
  const [shippingMap, setShippingMap] = useState<Record<string, ShippingZone[]>>(() =>
    API_MODE ? {} : INITIAL_SHIPPING,
  );
  const [shippingMethodsMap, setShippingMethodsMap] = useState<Record<string, ShippingMethodItem[]>>(() =>
    API_MODE ? {} : INITIAL_SHIPPING_METHODS,
  );
  const [couriersMap, setCouriersMap] = useState<Record<string, CourierConnectionItem[]>>(() =>
    API_MODE ? {} : INITIAL_COURIERS,
  );
  const [shipmentsMap, setShipmentsMap] = useState<Record<string, ShipmentItem[]>>(() =>
    API_MODE ? {} : INITIAL_SHIPMENTS,
  );
  const [paymentGatewaysMap, setPaymentGatewaysMap] = useState<Record<string, PaymentGatewayItem[]>>(() =>
    API_MODE ? {} : INITIAL_PAYMENT_GATEWAYS,
  );
  const [paymentTransactionsMap, setPaymentTransactionsMap] = useState<Record<string, PaymentTransactionItem[]>>(() =>
    API_MODE ? {} : INITIAL_PAYMENT_TRANSACTIONS,
  );
  const [blogs] = useState<PlatformBlog[]>(() => (isLiveApiActive() ? [] : INITIAL_BLOGS));

  // SEO & Google Account / Analytics / Indexing configs
  const [seoConfigs, setSeoConfigs] = useState<Record<string, StoreSEOConfig>>(() =>
    isLiveApiActive() ? {} : INITIAL_SEO_CONFIGS,
  );

  // Central Media Library (Store isolated with automated cross-niche healing)
  const [mediaMap, setMediaMap] = useState<Record<string, MediaAsset[]>>(() => {
    if (API_MODE) {
      return readLeanLocalJson<Record<string, MediaAsset[]>>('unityteck_media_map', 240_000) || {};
    }
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('unityteck_media_map') : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const merged: Record<string, MediaAsset[]> = { ...INITIAL_MEDIA };
          for (const [sId, assets] of Object.entries(parsed)) {
            if (Array.isArray(assets) && assets.length > 0) {
              // Self-healing: ensure store-bleco never contains coffee/flowers
              if (sId === 'store-bleco') {
                const isContaminated = assets.some(
                  (a: MediaAsset) =>
                    a.id?.startsWith('med-cof') ||
                    a.tags?.includes('coffee') ||
                    /قهوة|كافيه|باريستا|v60|latte/i.test(a.title || '') ||
                    /ros|ورد|جوري|زهور/i.test(a.title || '')
                );
                if (isContaminated || assets.length < 5) {
                  merged[sId] = INITIAL_MEDIA['store-bleco'];
                  continue;
                }
              }
              // Self-healing: ensure store-coffee never contains car/flower assets
              if (sId === 'store-coffee') {
                const isContaminated = assets.some(
                  (a: MediaAsset) =>
                    a.id?.startsWith('med-blc') ||
                    a.tags?.includes('cars') ||
                    /مقاعد|سيارات|تنجيد|أرضيات|طبلون/i.test(a.title || '')
                );
                if (isContaminated || assets.length < 30) {
                  merged[sId] = INITIAL_MEDIA['store-coffee'];
                  continue;
                }
              }
              // Self-healing: ensure store-1 never contains coffee or car assets
              if (sId === 'store-1') {
                const isContaminated = assets.some(
                  (a: MediaAsset) => a.id?.startsWith('med-cof') || a.id?.startsWith('med-blc')
                );
                if (isContaminated || assets.length < 5) {
                  merged[sId] = INITIAL_MEDIA['store-1'];
                  continue;
                }
              }
              merged[sId] = assets as MediaAsset[];
            }
          }
          // Guarantee all store product images & branding are synchronized into merged
          INITIAL_STORES.forEach((store) => {
            const currentList = merged[store.id] || INITIAL_MEDIA[store.id] || [];
            merged[store.id] = syncCatalogImagesToMediaAssets(
              store.id,
              INITIAL_PRODUCTS[store.id] || [],
              currentList,
              store.logo,
              store.name || store.nameAr
            );
          });
          return merged;
        }
      }
    } catch {}
    return INITIAL_MEDIA;
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (typeof localStorage !== 'undefined') {
          // Keep localStorage ultra lean: strip huge base64 strings (>50KB) to prevent browser hanging
          const sanitized: Record<string, MediaAsset[]> = {};
          for (const [sId, list] of Object.entries(mediaMap)) {
            sanitized[sId] = (list || []).slice(0, 150).map((m) => {
              if (m.originalUrl?.startsWith('data:') && m.originalUrl.length > 50000) {
                return { ...m, originalUrl: '', webpUrl: '', optimizedUrl: '' };
              }
              return m;
            });
          }
          localStorage.setItem('unityteck_media_map', JSON.stringify(sanitized));
        }
      } catch (err) {
        console.warn('Debounced mediaMap localStorage sync skipped:', err);
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [mediaMap]);

  // Live Storefront Cart
  const [cart, setCart] = useState<
    Array<{
      product: Product;
      quantity: number;
      variationId?: string | null;
      selectedOptions?: Record<string, string> | null;
      unitPrice?: number;
    }>
  >([]);

  const [showArchDrawer, setShowArchDrawer] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationCount] = useState(4);

  const [cacheEpoch, setCacheEpoch] = useState(0);
  const storeLoadedAtRef = useRef<Record<string, number>>({});
  const bootLastAtRef = useRef(0);
  const bootInflightRef = useRef(false);
  const bootFailCountRef = useRef(0);
  const scopedInflightRef = useRef(new Map<string, Promise<void>>());

  const loadStoreScopedData = useCallback(async (
    storeId: string,
    opts?: { tier?: 'core' | 'rest' | 'full' },
  ) => {
    if (!storeId || !API_MODE) return;
    const tier = opts?.tier ?? 'full';
    const inflightKey = `${storeId}:${tier}`;
    const pending = scopedInflightRef.current.get(inflightKey);
    if (pending) return pending;

    const job = (async () => {
      const runCore = tier === 'core' || tier === 'full';
      const runRest = tier === 'rest' || tier === 'full';
      const liveAuthed = hasLiveApiAuth();

      if (runCore) {
        // Catalog is owned by the dedicated activeStoreId effect (deduped).
        // Dashboard boot loads lean orders + customers. Public storefront must NOT —
        // coffee buy was waiting ~7s on orders+customers while painting PDP.
        // Do not stamp storeLoadedAt here — that skipped the full catalog hydrate
        // and left leftover localStorage rows on /bleco.
        if (!API_MODE && !liveAuthed) {
          return;
        }
        if (typeof window !== 'undefined' && isStorefrontPath(window.location.pathname)) {
          return;
        }
        storeLoadedAtRef.current[storeId] = Date.now();

        const ordersPromise = tenantApi
          .fetchOrders(storeId, {
            page: 1,
            per_page: 40,
            lean: true,
            sort: 'order_date',
            dir: 'desc',
          })
          .then(
            (v) => ({ ok: true as const, v }),
            () => ({ ok: false as const, v: [] as Order[] }),
          );
        // Cap boot customers — full list loads on Customers tab (ensureStoreRestData / revalidate).
        // PII list requires merchant Bearer; skip guest GET so Settings does not 401-spam.
        const customersPromise = liveAuthed
          ? tenantApi
              .fetchCustomers(storeId, { page: 1, per_page: 80 })
              .then(
                (v) => ({ ok: true as const, v }),
                () => ({ ok: false as const, v: [] as Customer[] }),
              )
          : Promise.resolve({ ok: false as const, v: [] as Customer[] });

        void ordersPromise.then((ordersSettled) => {
          if (!ordersSettled.ok || !Array.isArray(ordersSettled.v)) return;
          const oList = onlyStoreRows(storeId, ordersSettled.v).map((o) =>
            o.storeId ? o : { ...o, storeId },
          );
          setOrdersMap((prev) => ({
            ...prev,
            [storeId]: mergeOrdersKeepItems(
              onlyStoreRows(storeId, prev[storeId] || []),
              oList,
            ),
          }));
          const rev = oList.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
          setStores((prev) =>
            prev.map((s) =>
              s.id !== storeId
                ? s
                : { ...s, ordersCount: oList.length, revenue: rev, lastActivity: 'Just now' },
            ),
          );
        });
        void customersPromise.then((customersSettled) => {
          if (!customersSettled.ok || !Array.isArray(customersSettled.v)) return;
          setCustomersMap((prev) => ({ ...prev, [storeId]: customersSettled.v }));
        });

        await Promise.all([ordersPromise, customersPromise]);
      }

      if (runRest) {
        if (!hasLiveApiAuth()) {
          return;
        }
        const settled = await Promise.allSettled([
          tenantApi.fetchCoupons(storeId),
          tenantApi.fetchShipping(storeId),
          tenantApi.fetchSeo(storeId),
          tenantApi.fetchShippingMethods(storeId),
          tenantApi.fetchCouriers(storeId),
          tenantApi.fetchPaymentGateways(storeId),
          tenantApi.fetchPaymentTransactions(storeId, { per_page: '100' }),
          tenantApi.fetchDomainsApi(storeId),
          tenantApi.fetchCourierShipments(storeId),
          tenantApi.fetchMedia(storeId),
        ]);
        const [s3, s4, s5, s6, s7, s8, s9, s10, s11, s12] = settled;
        if (s3.status === 'fulfilled' && Array.isArray(s3.value)) {
          setCouponsMap((prev) => ({ ...prev, [storeId]: s3.value }));
        }
        if (s4.status === 'fulfilled' && Array.isArray(s4.value)) {
          setShippingMap((prev) => ({ ...prev, [storeId]: s4.value }));
        }
        if (s5.status === 'fulfilled' && s5.value) {
          setSeoConfigs((prev) => ({ ...prev, [storeId]: s5.value }));
        }
        if (s6.status === 'fulfilled' && Array.isArray(s6.value) && s6.value.length > 0) {
          setShippingMethodsMap((prev) => ({ ...prev, [storeId]: s6.value }));
        }
        if (s7.status === 'fulfilled' && Array.isArray(s7.value) && s7.value.length > 0) {
          setCouriersMap((prev) => ({ ...prev, [storeId]: s7.value }));
        }
        // Accept empty [] so Not Connected is real (never keep stale/demo gateways)
        if (s8.status === 'fulfilled' && Array.isArray(s8.value)) {
          setPaymentGatewaysMap((prev) => ({ ...prev, [storeId]: s8.value }));
        }
        if (s9.status === 'fulfilled') {
          const tx = s9.value as { data?: PaymentTransactionItem[] };
          const list = Array.isArray(tx?.data) ? (tx.data as PaymentTransactionItem[]) : [];
          setPaymentTransactionsMap((prev) => ({ ...prev, [storeId]: list }));
        }
        if (s10.status === 'fulfilled' && Array.isArray(s10.value) && s10.value.length > 0) {
          setDomains((prev) => {
            const otherStoresDomains = prev.filter((d) => d.storeId !== storeId);
            return [...otherStoresDomains, ...s10.value];
          });
        }
        if (s11.status === 'fulfilled' && Array.isArray(s11.value)) {
          setShipmentsMap((prev) => ({ ...prev, [storeId]: s11.value }));
        }
        // Media library: Hostinger rows win (absolutized URLs). Empty [] = real empty.
        if (s12.status === 'fulfilled' && Array.isArray(s12.value)) {
          setMediaMap((prev) => ({ ...prev, [storeId]: s12.value }));
        }
      }
    })();

    scopedInflightRef.current.set(inflightKey, job);
    try {
      await job;
    } finally {
      scopedInflightRef.current.delete(inflightKey);
    }
  }, [applyProductsFromApi]);

  const clearTenantMaps = useCallback(() => {
    setStores([]);
    setActiveStoreId('');
    setProductsMap({});
    setOrdersMap({});
    setCustomersMap({});
    setCouponsMap({});
    setShippingMap({});
    setSeoConfigs({});
    setActivities([]);
  }, []);

  const softRefreshInflightRef = useRef(false);
  const softRefreshLastAtRef = useRef(0);

  const softRefreshTenantData = useCallback(async () => {
    const now = Date.now();
    // Hard cooldown + single-flight — stops BroadcastChannel / focus storm.
    if (softRefreshInflightRef.current || now - softRefreshLastAtRef.current < 25_000) {
      return;
    }
    softRefreshInflightRef.current = true;
    softRefreshLastAtRef.current = now;
    try {
      if (!isApiEnabled() || dataSourceRef.current !== 'api') {
        // Pure mock mode only — never re-seed INITIAL_* when VITE_USE_API is on
        // (that path previously wiped live catalogs after a failed Sanctum exchange).
        if (API_MODE) {
          const sid = activeStoreIdRef.current;
          if (sid) {
            try {
              const recentlyLoaded = Date.now() - (storeLoadedAtRef.current[sid] || 0) < 90_000;
              if (!recentlyLoaded) {
                const page = await tenantApi.fetchStorefrontCatalogAll(sid, 100);
                applyProductsFromApi(sid, page.data, page.total);
                storeLoadedAtRef.current[sid] = Date.now();
                await loadStoreScopedData(sid, { tier: 'core' });
              }
            } catch {
              /* keep last list */
            }
          }
          setCacheEpoch((n) => n + 1);
          return;
        }
        // Mock mode: Re-synchronize latest master catalog data for all stores
        setStores((prev) => {
          const parsedMap = new Map(prev.map((s) => [s.id, s]));
          const merged: Store[] = INITIAL_STORES.map((initStore) => {
            const s = parsedMap.get(initStore.id);
            return s ? { ...initStore, ...s } : initStore;
          });
          prev.forEach((s) => {
            if (!merged.some((m) => m.id === s.id)) merged.push(s);
          });
          try { localStorage.setItem('unityteck_stores', JSON.stringify(merged)); } catch {}
          return merged;
        });

        setProductsMap((prev) => {
          const next = { ...prev };
          Object.keys(INITIAL_PRODUCTS).forEach((id) => {
            const init = INITIAL_PRODUCTS[id] || [];
            if (!next[id] || next[id].length < init.length) next[id] = init;
          });
          try { localStorage.setItem('unityteck_products_map', JSON.stringify(next)); } catch {}
          return next;
        });

        // Do not re-seed fake INITIAL_ORDERS / INITIAL_CUSTOMERS on soft refresh — real data only

        // Keep existing customersMap as-is in mock soft refresh (zero-mock: never inflate from INITIAL_*)

        setDomains((prev) => {
          const merged = [...prev];
          INITIAL_DOMAINS.forEach((d) => {
            if (!merged.some((m) => m.id === d.id || m.domainName === d.domainName)) merged.push(d);
          });
          try { localStorage.setItem('unityteck_domains', JSON.stringify(merged)); } catch {}
          return merged;
        });

        // localOnly — never BroadcastChannel ping-pong soft-refresh ↔ platformTag
        bumpCacheTag(platformTag(), { localOnly: true });
        setCacheEpoch((n) => n + 1);
        return;
      }
      if (!hasLiveApiAuth()) {
        const sid = activeStoreIdRef.current;
        // Guest storefront (incl. souq-default Phase 4+): hydrate real catalog.
        // Old Phase-1 "Top Bar only" skip marked storeLoaded without fetching → products stayed empty.
        if (sid) {
          try {
            const recentlyLoaded = Date.now() - (storeLoadedAtRef.current[sid] || 0) < 90_000;
            if (!recentlyLoaded) {
              const page = await tenantApi.fetchStorefrontCatalogAll(sid, 100);
              applyProductsFromApi(sid, page.data, page.total);
              storeLoadedAtRef.current[sid] = Date.now();
              // Public storefront: catalog only. Admin soft-refresh still hydrates core KPIs.
              if (
                typeof window === 'undefined' ||
                !isStorefrontPath(window.location.pathname)
              ) {
                await loadStoreScopedData(sid, { tier: 'core' });
              }
            }
          } catch {
            /* keep last list */
          }
        }
        setCacheEpoch((n) => n + 1);
        return;
      }
      try {
        const sid = activeStoreIdRef.current;
        const recentlyLoaded = sid
          ? Date.now() - (storeLoadedAtRef.current[sid] || 0) < 90_000
          : false;
        // Soft refresh: lean core only — skip full stores+domains round-trip every poll (hang fix).
        if (sid && !recentlyLoaded) {
          await loadStoreScopedData(sid, { tier: 'core' });
        }
        bumpCacheTag(platformTag(), { localOnly: true });
        setCacheEpoch(getCacheEpoch() + 1);
      } catch {
        setCacheEpoch((n) => n + 1);
      }
    } finally {
      softRefreshInflightRef.current = false;
    }
  }, [loadStoreScopedData, applyProductsFromApi]);

  /** Always replace maps from DB — never keep a stale snapshot after writes. */
  const revalidateResource = useCallback(
    async (
      storeId: string,
      resource: StoreResource,
      opts?: { fromRemote?: boolean },
    ) => {
      if (!storeId || !isApiEnabled()) {
        setCacheEpoch((n) => n + 1);
        return;
      }
      if (resource === 'products') {
        let loaded = false;
        try {
          const catalog = await tenantApi.fetchStorefrontCatalogAll(storeId, 100);
          if (catalog.data.length > 0) {
            applyProductsFromApi(storeId, catalog.data, catalog.total);
            loaded = true;
            setApiError(null);
          }
        } catch (err) {
          if (!loaded) {
            setApiError(err instanceof Error ? err.message : 'API unavailable');
          }
        }
        setCacheEpoch((n) => n + 1);
        return;
      }
      const liveReadable =
        resource === 'orders' ||
        resource === 'customers' ||
        resource === 'coupons' ||
        resource === 'seo' ||
        resource === 'shipping';
      if ((dataSourceRef.current !== 'api' || !hasLiveApiAuth()) && !(isApiEnabled() && liveReadable)) {
        setCacheEpoch((n) => n + 1);
        return;
      }

      try {
        switch (resource) {
          case 'orders': {
            // Always lean — line items load on detail/open, never on list refresh.
            const orders = onlyStoreRows(
              storeId,
              await tenantApi.fetchOrders(storeId, { all: true, lean: true }),
            ).map((o) => (o.storeId ? o : { ...o, storeId }));
            setOrdersMap((prev) => {
              const merged = mergeOrdersKeepItems(
                onlyStoreRows(storeId, prev[storeId] || []),
                orders,
              );
              const next = { ...prev, [storeId]: merged };
              saveOrdersMap(next);
              return next;
            });
            const revenue = orders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
            setStores((prev) =>
              prev.map((s) =>
                s.id === storeId
                  ? { ...s, ordersCount: orders.length, revenue, lastActivity: 'Just now' }
                  : s,
              ),
            );
            break;
          }
          case 'customers': {
            const customers = await tenantApi.fetchCustomers(storeId, { all: true });
            setCustomersMap((prev) => ({ ...prev, [storeId]: customers }));
            break;
          }
          case 'coupons': {
            const coupons = await tenantApi.fetchCoupons(storeId);
            setCouponsMap((prev) => ({ ...prev, [storeId]: coupons }));
            break;
          }
          case 'shipping': {
            const shipping = await tenantApi.fetchShipping(storeId);
            setShippingMap((prev) => ({ ...prev, [storeId]: shipping }));
            break;
          }
          case 'seo': {
            const seo = await tenantApi.fetchSeo(storeId);
            setSeoConfigs((prev) => ({ ...prev, [storeId]: seo }));
            break;
          }
          case 'media': {
            const media = await tenantApi.fetchMedia(storeId);
            if (Array.isArray(media)) {
              setMediaMap((prev) => ({ ...prev, [storeId]: media }));
            }
            break;
          }
          case 'platform': {
            await softRefreshTenantData();
            return;
          }
          default:
            await loadStoreScopedData(storeId, { tier: 'core' });
            break;
        }
        // Remote sync: local-only bump so we don't BroadcastChannel ping-pong
        bumpCacheTag(storeTag(storeId, resource), {
          localOnly: Boolean(opts?.fromRemote),
        });
        setCacheEpoch(getCacheEpoch() + 1);
      } catch {
        setCacheEpoch((n) => n + 1);
      }
    },
    [loadStoreScopedData, softRefreshTenantData, applyProductsFromApi],
  );

  // Live bus: any bumpCacheTag → re-render dependents (lifetime, no hard refresh)
  useEffect(() => {
    return subscribeCacheTags(() => {
      setCacheEpoch(getCacheEpoch());
    });
  }, []);

  // Cross-tab: peer writes → revalidate matching resource (no hard refresh)
  useEffect(() => {
    const stopBc = startCrossTabCacheBridge();
    const onData = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        tag?: string;
        remote?: boolean;
      } | null;
      if (!detail?.remote || !detail.tag) return;
      if (detail.tag === platformTag() || detail.tag === 'soft-refresh') {
        void softRefreshTenantData();
        return;
      }
      const parsed = parseStoreTag(detail.tag);
      if (parsed) {
        // Products: never trust stale localStorage over live API — revalidate only.
        // Applying raw localStorage here previously wiped a healthy catalog mid-session.
        if (parsed.resource === 'theme') {
          try {
            const savedTheme = localStorage.getItem('unityteck_store_active_theme_map');
            if (savedTheme) setStoreActiveTheme(JSON.parse(savedTheme));
            const savedHome = localStorage.getItem('unityteck_store_active_homepage_map');
            if (savedHome) setStoreActiveHomepage(JSON.parse(savedHome));
          } catch {}
        }
        void revalidateResource(parsed.storeId, parsed.resource, { fromRemote: true });
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'unityteck_products_map' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') {
            setProductsMap(parsed);
            setCacheEpoch((n) => n + 1);
          }
        } catch {}
      }
      if (e.key === 'unityteck_store_active_theme_map' && e.newValue) {
        try {
          setStoreActiveTheme(JSON.parse(e.newValue));
        } catch {}
      }
      if (e.key === 'unityteck_store_active_homepage_map' && e.newValue) {
        try {
          setStoreActiveHomepage(JSON.parse(e.newValue));
        } catch {}
      }
      if (
        e.key?.startsWith('unityteck_store_categories_') ||
        e.key?.startsWith('unityteck_store_brands_') ||
        e.key?.startsWith('unityteck_theme_settings_')
      ) {
        setCacheEpoch((n) => n + 1);
      }
    };
    window.addEventListener(DATA_EVENT, onData as EventListener);
    window.addEventListener('storage', onStorage);
    const onCustomers = (event: Event) => {
      const storeId = (event as CustomEvent<{ storeId?: string }>).detail?.storeId;
      if (storeId) void revalidateResource(storeId, 'customers');
    };
    window.addEventListener('unityteck-customers-updated', onCustomers);
    const onStoreIdentity = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          storeId?: string;
          name?: string;
          nameEn?: string;
          nameAr?: string;
          logo?: string;
          favicon?: string;
        }>
      ).detail;
      const storeId = (detail?.storeId || '').trim();
      if (!storeId) return;
      const nextLogo = resolveStoreLogoSrc(detail?.logo);
      const nextName = typeof detail?.name === 'string' ? detail.name.trim() : '';
      const nextNameEn = typeof detail?.nameEn === 'string' ? detail.nameEn.trim() : '';
      const nextNameAr = typeof detail?.nameAr === 'string' ? detail.nameAr.trim() : '';
      const nextFavicon = typeof detail?.favicon === 'string' ? detail.favicon.trim() : '';
      setStores((prev) =>
        prev.map((s) => {
          if (s.id !== storeId) return s;
          return {
            ...s,
            ...(nextLogo ? { logo: nextLogo } : {}),
            ...(nextName ? { name: nextName } : {}),
            ...(nextNameEn ? { nameEn: nextNameEn } : {}),
            ...(nextNameAr ? { nameAr: nextNameAr } : {}),
            ...(nextFavicon || detail?.favicon === ''
              ? { favicon: nextFavicon || undefined }
              : {}),
          };
        }),
      );
      setCacheEpoch((n) => n + 1);
    };
    window.addEventListener('unityteck-store-updated', onStoreIdentity as EventListener);
    return () => {
      stopBc();
      window.removeEventListener(DATA_EVENT, onData as EventListener);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('unityteck-customers-updated', onCustomers);
      window.removeEventListener('unityteck-store-updated', onStoreIdentity as EventListener);
    };
  }, [revalidateResource, softRefreshTenantData]);

  // Soft revalidate on tab focus / visibility — throttled to avoid scroll-position resets
  useEffect(() => {
    let lastRefreshTs = 0;
    const THROTTLE_MS = 60_000; // 60s minimum gap between background refreshes

    const throttledRefresh = () => {
      const now = Date.now();
      if (now - lastRefreshTs < THROTTLE_MS) return;
      lastRefreshTs = now;
      void softRefreshTenantData();
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        throttledRefresh();
      }
    };
    const onFocus = () => {
      throttledRefresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    // Poll at 180s — background soft refresh must stay rare (hang / jank fix)
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        throttledRefresh();
      }
    }, 180_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [softRefreshTenantData]);

  // Boot from Laravel DB after live Sanctum login — never fall back to mock when API mode on
  useEffect(() => {
    if (!isApiEnabled()) {
      setDataSource('mock');
      setApiReady(true);
      setApiError(null);
      return;
    }

    // Circuit breaker: authTick / dep churn must not re-hit /stores thousands of times.
    const now = Date.now();
    const failBackoffMs = Math.min(120_000, 8_000 * Math.max(1, bootFailCountRef.current));
    if (bootInflightRef.current) return;
    if (now - bootLastAtRef.current < failBackoffMs && bootFailCountRef.current > 0) return;
    if (now - bootLastAtRef.current < 20_000 && bootFailCountRef.current === 0 && apiReady) return;

    let cancelled = false;
    bootInflightRef.current = true;
    bootLastAtRef.current = now;

    (async () => {
      const loadCatalogsAnyway = async () => {
        try {
          const apiStores = await tenantApi.fetchStores();
          if (cancelled) return;
          if (Array.isArray(apiStores) && apiStores.length > 0) {
            // Always merge live contact fields (phone/whatsapp/email) — never keep
            // INITIAL_STORES without phone (breaks storefront WhatsApp buttons).
            setStores((prev) => {
              if (!prev.length) return apiStores;
              const byId = new Map(apiStores.map((s) => [s.id, s]));
              const merged = prev.map((s) => {
                const live = byId.get(s.id);
                if (!live) return s;
                return {
                  ...s,
                  ...live,
                  phone: live.phone || s.phone,
                  email: live.email || s.email,
                  name: live.name || s.name,
                  logo: live.logo || s.logo,
                };
              });
              const known = new Set(merged.map((s) => s.id));
              for (const live of apiStores) {
                if (!known.has(live.id)) merged.push(live);
              }
              return merged;
            });
          }
          const ids = Array.from(new Set([
            ...(Array.isArray(apiStores) ? apiStores.map((s) => s.id) : []),
            activeStoreIdRef.current,
          ].filter(Boolean))) as string[];
          const active = activeStoreIdRef.current;
          const ordered = active
            ? [active, ...ids.filter((id) => id !== active)]
            : ids;
          const only = activeStoreIdRef.current || ordered[0];
          if (only) {
            const page = await tenantApi.fetchStorefrontCatalogAll(only, 100);
            if (!cancelled && page.data.length > 0) {
              applyProductsFromApi(only, page.data, page.total);
              storeLoadedAtRef.current[only] = Date.now();
            }
          }
        } catch {
          /* catalog stays cached */
        }
      };

      // Clerk session without a Sanctum token must not block the dashboard.
      // Exchange continues in the background; authTick reloads live API data when it lands.
      if (!hasLiveApiAuth()) {
        const pending = readAuthSession();
        // Only exchange when we still hold a Clerk JWT (OTP proof) — never email-only.
        const clerkJwt =
          pending?.token &&
          !pending.token.includes('|') &&
          !pending.token.startsWith('mock-') &&
          pending.token.split('.').length === 3
            ? pending.token
            : null;
        if (pending?.user?.email && pending.portal && clerkJwt) {
          void exchangeClerkForSanctum(
            pending.portal,
            pending.user.email,
            pending.storeId,
            clerkJwt,
          ).catch(() => undefined);
        }
        if (cancelled) return;
        // Lifetime: API_MODE stays on the live guest-readable path even before Sanctum PAT.
        // Setting dataSource='mock' previously blocked StoreProducts (dataSource!=='api')
        // and left coffee/flowers dashboards empty while MySQL still had rows.
        if (API_MODE) {
          dataSourceRef.current = 'api';
          setDataSource('api');
          setOrdersMap((prev) => (Object.keys(prev).length > 0 ? prev : {}));
          setCustomersMap((prev) => (Object.keys(prev).length > 0 ? prev : {}));
          setCouponsMap((prev) => (Object.keys(prev).length > 0 ? prev : {}));
          setShippingMap((prev) => (Object.keys(prev).length > 0 ? prev : {}));
          if (!cancelled) {
            setApiError(null);
            setApiReady(true);
          }
          void loadCatalogsAnyway();
          const sid =
            activeStoreIdRef.current ||
            (typeof pending?.storeId === 'string' ? pending.storeId : '') ||
            '';
          if (sid) {
            void loadStoreScopedData(sid, { tier: 'core' }).catch(() => undefined);
          }
          return;
        }
        dataSourceRef.current = 'mock';
        setDataSource('mock');
        setStores((prev) => (prev.length > 0 ? prev : INITIAL_STORES));
        setProductsMap((prev) => {
          const next = { ...prev };
          let healed = false;
          Object.keys(INITIAL_PRODUCTS).forEach((id) => {
            const init = INITIAL_PRODUCTS[id] || [];
            if (!Array.isArray(next[id]) || next[id].length === 0) {
              next[id] = init;
              healed = true;
            }
          });
          if (healed) {
            try {
              localStorage.setItem('unityteck_products_map', JSON.stringify(next));
            } catch {
              /* ignore */
            }
          }
          return Object.keys(next).length > 0 ? next : INITIAL_PRODUCTS;
        });
        setOrdersMap((prev) => (Object.keys(prev).length > 0 ? prev : {}));
        setCustomersMap((prev) => (Object.keys(prev).length > 0 ? prev : INITIAL_CUSTOMERS));
        setCouponsMap((prev) => (Object.keys(prev).length > 0 ? prev : INITIAL_COUPONS));
        setShippingMap((prev) => (Object.keys(prev).length > 0 ? prev : INITIAL_SHIPPING));
        if (!cancelled) {
          setApiError(null);
          setApiReady(true);
        }
        return;
      }

      if (!hasLiveApiAuth()) {
        return;
      }

      setDataSource('api');

      // Maintain active session lifetime even with mock/local tokens
      const rawSession = readAuthSession();
      if (rawSession?.token?.startsWith('mock-')) {
        if (!cancelled) {
          dataSourceRef.current = 'mock';
          setDataSource('mock');
          if (!API_MODE) {
            setStores(INITIAL_STORES);
            setProductsMap(INITIAL_PRODUCTS);
          }
          setOrdersMap({});
          setCustomersMap(API_MODE ? {} : INITIAL_CUSTOMERS);
          setApiReady(true);
        }
        return;
      }

      try {
        const session = readAuthSession();
        let apiStores = await tenantApi.fetchStores();
        if (cancelled) return;

        if (session?.portal === 'store' && session.storeId) {
          apiStores = apiStores.filter((s) => s.id === session.storeId);
        }

        if (apiStores.length === 0) {
          clearTenantMaps();
          setApiError('API connected but no stores in database. Run: php artisan db:seed');
          setApiReady(true);
          return;
        }

        setStores(apiStores);
        hydrateStoreLoginEmailAccess(apiStores);
        const preferred =
          session?.portal === 'store' && session.storeId
            ? session.storeId
            : apiStores.some((s) => s.id === activeStoreIdRef.current)
              ? activeStoreIdRef.current
              : apiStores[0].id;
        setActiveStoreId((prev) =>
          apiStores.some((s) => s.id === prev) ? prev : preferred,
        );
        setApiError(null);
        setApiReady(true);

        const activeId = preferred;
        void (async () => {
          // Core only on boot — rest-tier (9 endpoints) waits for ensureStoreRestData (tab open).
          await loadStoreScopedData(activeId, { tier: 'core' }).catch(() => undefined);
          if (cancelled) return;
          // Other stores load when opened. Prefetching every tenant blocks the active catalog
          // (3 stores now, 100 later).
          bootFailCountRef.current = 0;
          // localOnly — boot must not BroadcastChannel → softRefresh → boot loop
          bumpCacheTag(platformTag(), { localOnly: true });
          setCacheEpoch(getCacheEpoch() + 1);
        })();
      } catch (err) {
        if (cancelled) return;
        bootFailCountRef.current = Math.min(12, bootFailCountRef.current + 1);
        const message = err instanceof Error ? err.message : 'API unavailable';
        // Cap console spam during network/403 storms (same message every tick).
        if (bootFailCountRef.current <= 3) {
          console.warn(`[TenantContext] API store load warning (${message}). Keeping the live catalog path.`);
        }
        // A slow /stores call must not flip the catalog to "not connected".
        if (API_MODE) {
          dataSourceRef.current = 'api';
          setDataSource('api');
        } else {
          dataSourceRef.current = 'mock';
          setDataSource('mock');
        }
        setStores((prev) => (prev.length > 0 ? prev : (API_MODE ? prev : INITIAL_STORES)));
        setProductsMap((prev) =>
          Object.keys(prev).length > 0 ? prev : API_MODE ? prev : INITIAL_PRODUCTS,
        );
        setOrdersMap((prev) => (Object.keys(prev).length > 0 ? prev : {}));
        setCustomersMap((prev) => (Object.keys(prev).length > 0 ? prev : (API_MODE ? {} : INITIAL_CUSTOMERS)));
        setApiError(message);
        setApiReady(true);
        const sid = activeStoreIdRef.current;
        if (sid && API_MODE) {
          try {
            const page = await tenantApi.fetchStorefrontCatalogAll(sid, 100);
            if (!cancelled && page.data.length > 0) {
              applyProductsFromApi(sid, page.data, page.total);
              storeLoadedAtRef.current[sid] = Date.now();
              setApiError(null);
            }
          } catch {
            /* empty state stays until Reload */
          }
        }
      }
    })().finally(() => {
      if (!cancelled) bootInflightRef.current = false;
      else bootInflightRef.current = false;
    });

    return () => {
      cancelled = true;
    };
  }, [loadStoreScopedData, clearTenantMaps, authTick, apiReady]);
  useEffect(() => {
    if (!activeStoreId || !API_MODE) return;

    const storefrontOnly =
      typeof window !== 'undefined' &&
      (() => {
        const q = new URLSearchParams(window.location.search);
        return (
          isStorefrontPath(window.location.pathname) ||
          q.get('fullscreen') === '1' ||
          q.get('preview') === '1' ||
          q.get('tab') === 'storefront'
        );
      })();

    let cancelled = false;

    if (storefrontOnly) {
      // Public storefront / preview: catalog only — never spam orders/customers (buy PDP hang).
      const recentlyLoaded = Date.now() - (storeLoadedAtRef.current[activeStoreId] || 0) < 45_000;
      if (!recentlyLoaded) {
        tenantApi.fetchStorefrontCatalogAll(activeStoreId, 100).then((page) => {
          if (Array.isArray(page.data) && page.data.length > 0) {
            applyProductsFromApi(activeStoreId, page.data, page.total);
            storeLoadedAtRef.current[activeStoreId] = Date.now();
          }
        }).catch(() => {});
      }
      return () => {
        cancelled = true;
      };
    }

    // Admin dashboard: guest-readable products/orders/customers never wait on Sanctum PAT.
    if (Date.now() - (storeLoadedAtRef.current[activeStoreId] || 0) < 12_000) {
      return;
    }

    void tenantApi.fetchStorefrontCatalogAll(activeStoreId, 100).then((page) => {
      if (Array.isArray(page.data) && page.data.length > 0) {
        applyProductsFromApi(activeStoreId, page.data, page.total);
        storeLoadedAtRef.current[activeStoreId] = Date.now();
      }
    }).catch(() => {});

    void loadStoreScopedData(activeStoreId, { tier: 'core' }).catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [activeStoreId, dataSource, applyProductsFromApi, loadStoreScopedData]);

  // Active store object — live MySQL / stores[] only (no hardcoded Makkah display overrides).
  const activeStore = useMemo(() => {
    return (
      stores.find((s) => s.id === activeStoreId) ||
      INITIAL_STORES.find((s) => s.id === activeStoreId) ||
      stores[0] ||
      INITIAL_STORES[0] ||
      PLACEHOLDER_STORE
    );
  }, [stores, activeStoreId]);

  // Strictly return active store's private themes. No store can see other stores' themes!
  const themes = useMemo(() => {
    if (!activeStoreId) return [];
    const list = allStoreThemes[activeStoreId];
    if (list && list.length > 0) return list;
    return createDefaultStoreThemes(activeStore);
  }, [activeStoreId, allStoreThemes, activeStore]);

  // Current Store SEO Config — empty when missing (never invent boutique meta / fake domain)
  const currentSEOConfig = useMemo(() => {
    if (seoConfigs[activeStoreId]) return seoConfigs[activeStoreId];
    return {
      storeId: activeStoreId,
      googleConnected: false,
      googleAccountEmail: null,
      connectedAt: null,
      ga4MeasurementId: '',
      gtmContainerId: '',
      tiktokPixelId: '',
      tiktokAccessToken: '',
      snapchatPixelId: '',
      snapchatApiToken: '',
      searchConsoleConnected: false,
      searchConsoleVerificationTag: '',
      indexingApiEnabled: false,
      metaTitle: '',
      metaDescription: '',
      keywords: [] as string[],
      robotsTxt: '',
      llmsTxt: '',
      sitemapUrl: '',
      indexedUrlsCount: 0,
      totalSearchClicks: 0,
      totalSearchImpressions: 0,
      avgCtr: 0,
      avgPosition: 0,
      lastIndexingPing: 'Never',
      submittedUrls: [],
      topQueries: []
    };
  }, [seoConfigs, activeStoreId]);

  // Isolated Customers for currently selected store
  const currentCustomers = useMemo(() => {
    const list = customersMap[activeStoreId] || [];
    return list.map((c) => ({
      ...c,
      avatar: c.avatar || getArabCustomerAvatar(c),
    }));
  }, [customersMap, activeStoreId, cacheEpoch]);

  // Isolated Channels for currently selected store
  const currentChannels = useMemo(() => {
    return channelsMap[activeStoreId] || [];
  }, [channelsMap, activeStoreId, cacheEpoch]);

  // Isolated Products for currently selected store (hard reject foreign store_id)
  const currentProducts = useMemo(() => {
    return onlyStoreRows(activeStoreId, productsMap[activeStoreId] || []);
  }, [productsMap, activeStoreId, cacheEpoch]);

  // Isolated Orders for currently selected store (hard reject foreign store_id)
  const currentOrders = useMemo(() => {
    return onlyStoreRows(activeStoreId, ordersMap[activeStoreId] || []);
  }, [ordersMap, activeStoreId, cacheEpoch]);

  // Isolated Coupons
  const currentCoupons = useMemo(() => {
    return couponsMap[activeStoreId] || [];
  }, [couponsMap, activeStoreId, cacheEpoch]);

  // Isolated Shipping
  const currentShipping = useMemo(() => {
    return shippingMap[activeStoreId] || [];
  }, [shippingMap, activeStoreId, cacheEpoch]);

  // Isolated Configurable Shipping Methods
  const currentShippingMethods = useMemo(() => {
    return shippingMethodsMap[activeStoreId] || [];
  }, [shippingMethodsMap, activeStoreId, cacheEpoch]);

  // Isolated Courier Integrations
  const currentCouriers = useMemo(() => {
    return couriersMap[activeStoreId] || [];
  }, [couriersMap, activeStoreId, cacheEpoch]);

  // Isolated Shipments
  const currentShipments = useMemo(() => {
    return shipmentsMap[activeStoreId] || [];
  }, [shipmentsMap, activeStoreId, cacheEpoch]);

  // Isolated Payment Gateways
  const currentPaymentGateways = useMemo(() => {
    return paymentGatewaysMap[activeStoreId] || [];
  }, [paymentGatewaysMap, activeStoreId, cacheEpoch]);

  // Isolated Payment Transactions
  const currentPaymentTransactions = useMemo(() => {
    return paymentTransactionsMap[activeStoreId] || [];
  }, [paymentTransactionsMap, activeStoreId, cacheEpoch]);

  // Isolated Media for currently selected store
  const currentMedia = useMemo(() => {
    let storeMedia = mediaMap[activeStoreId];

    // On-the-fly sanity heal for demo seeds only — live API never injects another store's media
    if (!API_MODE && activeStoreId === 'store-bleco') {
      const isContaminated = !storeMedia || storeMedia.length === 0 || storeMedia.some(
        (m) =>
          m.id?.startsWith('med-cof') ||
          m.tags?.includes('coffee') ||
          /قهوة|كافيه|باريستا|v60|latte/i.test(m.title || '') ||
          /ros|ورد|جوري|زهور/i.test(m.title || '')
      );
      if (isContaminated) {
        storeMedia = INITIAL_MEDIA['store-bleco'];
      }
    } else if (!API_MODE && activeStoreId === 'store-coffee') {
      const isContaminated = !storeMedia || storeMedia.length < 30 || storeMedia.some(
        (m) =>
          m.id?.startsWith('med-blc') ||
          m.tags?.includes('cars') ||
          /مقاعد|سيارات|تنجيد|أرضيات|طبلون/i.test(m.title || '')
      );
      if (isContaminated) {
        storeMedia = INITIAL_MEDIA['store-coffee'];
      }
    } else if (!API_MODE && activeStoreId === 'store-1') {
      const isContaminated = !storeMedia || storeMedia.length === 0 || storeMedia.some(
        (m) => m.id?.startsWith('med-cof') || m.id?.startsWith('med-blc')
      );
      if (isContaminated) {
        storeMedia = INITIAL_MEDIA['store-1'];
      }
    }

    const baseList = (storeMedia && storeMedia.length > 0)
      ? storeMedia
      : API_MODE
        ? []
        : (INITIAL_MEDIA[activeStoreId] || []);

    const storeProducts = productsMap[activeStoreId] || (API_MODE ? [] : INITIAL_PRODUCTS[activeStoreId] || []);
    const storeObj = stores.find((s) => s.id === activeStoreId);

    // Guaranteed dynamic sync: all product images in active store's catalog appear in Media Library
    return syncCatalogImagesToMediaAssets(
      activeStoreId,
      storeProducts,
      baseList,
      storeObj?.logo,
      storeObj?.name || storeObj?.nameAr
    );
  }, [mediaMap, activeStoreId, productsMap, stores, cacheEpoch]);

  // Platform Metrics — live from tenant maps (API or in-memory), not MASTER_PLATFORM_METRICS dummy
  const platformMetrics = useMemo(() => {
    const totalRev = stores.reduce((acc, s) => acc + (s.revenue || 0), 0);
    const totalOrd = stores.reduce((acc, s) => acc + (s.ordersCount || 0), 0);
    const totalProd = stores.reduce((acc, s) => acc + (s.productsCount || 0), 0);
    // Seeded stores.visitors_count is NOT truth — public storefront events only (reports/API)
    const totalVisitors = 0;
    const activeCount = stores.filter((s) => s.status === 'active').length;

    const allOrders = Object.values(ordersMap).flat();
    const allCustomers = Object.values(customersMap).flat();
    const allProducts = Object.values(productsMap).flat();
    const allCoupons = Object.values(couponsMap).flat();

    const productCount = allProducts.length || totalProd;
    const orderCount = allOrders.length || totalOrd;
    const customerCount = allCustomers.length;
    const salesFromOrders = allOrders
      .filter((o) => o.status === 'completed' || o.status === 'processing')
      .reduce((acc, o) => acc + (o.total || 0), 0);
    const pendingOrders = allOrders.filter((o) => o.status === 'pending').length;
    const activePromotions = allCoupons.filter((c) => c.status === 'active').length;

    return {
      totalStores: stores.length,
      activeStores: activeCount,
      totalProducts: productCount,
      totalOrders: orderCount,
      totalCustomers: customerCount,
      totalRevenue: totalRev || salesFromOrders,
      totalVisitors,
      totalSales: salesFromOrders || totalRev,
      pendingOrders,
      activePromotions,
      growth: {
        stores: 0,
        activeStores: stores.length ? Math.round((activeCount / stores.length) * 100) : 0,
        products: 0,
        orders: 0,
        customers: 0,
        revenue: 0,
        visitors: 0,
        sales: 0,
        pendingOrders: 0,
        promotions: 0,
      },
    };
  }, [stores, ordersMap, customersMap, productsMap, couponsMap, cacheEpoch]);

  const switchToStore = useCallback((storeId: string) => {
    if (!storeId) return;
    const session = readAuthSession();
    // Allow public storefront visitors or demo links (?store=, ?demo=, fullscreen=1) to preview any store freely!
    const isPublicOrDemo = typeof window !== 'undefined' && (
      window.location.pathname === '/' ||
      window.location.pathname === '' ||
      window.location.pathname === '/storefront' ||
      window.location.search.includes('store=') ||
      window.location.search.includes('demo=') ||
      window.location.search.includes('fullscreen=1') ||
      window.location.search.includes('tab=storefront')
    );

    const isMock = !session?.token || session.token.startsWith('mock-');

    // Strict Multi-tenant Isolation:
    // Only lock within restricted admin dashboard if a tenant staff is restricted with real live API token
    if (!isMock && !isPublicOrDemo && session && session.portal === 'store' && session.storeId && session.storeId !== storeId) {
      console.warn('Unauthorized store switch attempt blocked for tenant user.');
      return;
    }

    setActiveStoreId((prev) => (prev !== storeId ? storeId : prev));
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('unityteck_active_store_id') !== storeId) {
        localStorage.setItem('unityteck_active_store_id', storeId);
      }
      if (session && (session.storeId !== storeId || !session.storeName)) {
        const targetStore = storesRef.current.find((s) => s.id === storeId);
        session.storeId = storeId;
        session.storeName = targetStore?.name || storeId;
        writeAuthSession(session);
      }
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        const p = url.pathname.toLowerCase();
        // Master Admin is portal-scoped — never inject store=flowers (or any store) into /master URLs.
        if (p.startsWith('/master')) {
          if (url.searchParams.has('store')) {
            url.searchParams.delete('store');
            window.history.replaceState({}, '', url.toString());
          }
        } else if (p.startsWith('/coffee') && storeId === 'store-coffee') {
          // Path already specifies coffee
        } else if ((p.startsWith('/bleco') || p.startsWith('/car')) && storeId === 'store-bleco') {
          // Path already specifies bleco
        } else if ((p.startsWith('/flowers') || p.startsWith('/hadaya')) && storeId === 'store-1') {
          // Path already specifies flowers
        } else if (/^\/store\/[^/]+/i.test(p)) {
          // Public /store/{slug} preview — never inject ?store=coffee (host default leak)
          if (url.searchParams.has('store') || url.searchParams.has('storeId') || url.searchParams.has('demo')) {
            url.searchParams.delete('store');
            url.searchParams.delete('storeId');
            url.searchParams.delete('demo');
            window.history.replaceState({}, '', url.toString());
          }
        } else {
          const host = url.hostname.toLowerCase().replace(/^www\./, '');
          const isDedicatedTenantHost =
            host.includes('ahadstore') ||
            host.includes('souq-default') ||
            (host.endsWith('.mieraf-ksa.com') &&
              host !== 'mieraf-ksa.com' &&
              !host.startsWith('coffee.') &&
              !host.startsWith('www.')) ||
            (host.endsWith('.souq-point.com') && host !== 'souq-point.com');
          // Dedicated subdomain already isolates store — strip ?store= (no long redirect URL)
          if (isDedicatedTenantHost) {
            if (url.searchParams.has('store') || url.searchParams.has('storeId') || url.searchParams.has('demo')) {
              url.searchParams.delete('store');
              url.searchParams.delete('storeId');
              url.searchParams.delete('demo');
              window.history.replaceState({}, '', url.toString());
            }
          } else {
            const targetStore = storesRef.current.find((s) => s.id === storeId);
            // Prefer DB slug; flagship aliases via adminSlugFromStoreId (lifetime new merchants OK).
            const slug =
              (targetStore?.slug && String(targetStore.slug).trim()) ||
              adminSlugFromStoreId(storeId) ||
              storeId;
            if (url.searchParams.get('store') !== slug) {
              url.searchParams.set('store', slug);
              window.history.replaceState({}, '', url.toString());
            }
          }
        }
      }
    } catch {}
    setMode((m) => (m !== 'store' ? 'store' : m));
  }, []);

  const switchToMaster = useCallback(() => {
    const session = readAuthSession();
    // LOCK: Store Admin never opens Master Admin
    if (!session || session.portal !== 'master') {
      return;
    }
    setMode((m) => (m !== 'master' ? 'master' : m));
  }, []);

  const setModeSafe = useCallback((next: 'master' | 'store') => {
    const session = readAuthSession();
    if (next === 'master' && session?.portal !== 'master') {
      return;
    }
    setMode((prev) => (prev !== next ? next : prev));
  }, []);

  const canAccessMaster = useMemo(
    () => readAuthSession()?.portal === 'master',
    [authTick],
  );

  useEffect(() => {
    const sync = () => setAuthTick((n) => n + 1);
    const onStorage = (e: StorageEvent) => {
      // Only real auth session keys — not active_store / products / categories writes
      // (those were restarting boot → /api/stores storm → ERR_INSUFFICIENT_RESOURCES).
      if (
        e.key === 'unityteck_auth' ||
        e.key === 'unityteck_auth_lifetime_backup' ||
        e.key === null
      ) {
        sync();
      }
    };
    window.addEventListener('unityteck-auth', sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('unityteck-auth', sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Keep store portal on store mode. Merchant session.storeId is truth —
  // never rewrite it from activeStoreId (apex mieraf→coffee was hijacking ahadstore).
  useEffect(() => {
    const session = readAuthSession();
    if (!session || session.portal !== 'store') return;
    if (mode === 'master') setMode('store');
    if (typeof window === 'undefined') return;
    const path = (window.location.pathname || '').toLowerCase();
    if (!path.startsWith('/admin')) return;
    if (session.storeId && activeStoreId && session.storeId !== activeStoreId) {
      setActiveStoreId(session.storeId);
    }
  }, [mode, activeStoreId]);

  const createNewStore = (storeData: Omit<Store, 'id' | 'productsCount' | 'ordersCount' | 'revenue' | 'visitorsCount' | 'lastActivity' | 'createdAt'>) => {
    // Live API path never seeds demo customers/orders/revenue (zero-mock)
    const applyLocal = (newId: string, seeded = false) => {
      const newStore: Store = {
        ...storeData,
        id: newId,
        productsCount: 0,
        ordersCount: 0,
        revenue: 0,
        visitorsCount: 0,
        lastActivity: 'Just now',
        createdAt: new Date().toISOString().split('T')[0],
      };

      setStores(prev => [newStore, ...prev]);

      // Generate private, isolated themes exclusively for this new store
      const storeSpecificThemes = createDefaultStoreThemes(newStore);
      setAllStoreThemes((prev) => {
        const next = { ...prev, [newId]: storeSpecificThemes };
        saveStoreThemesMap(next);
        return next;
      });
      const primaryThemeId = storeSpecificThemes[0]?.id || `theme-${newId}-official`;
      setStoreActiveTheme((prev) => ({ ...prev, [newId]: primaryThemeId }));
      setStoreActiveHomepage((prev) => ({ ...prev, [newId]: 'Default Commerce' }));

      if (seeded) {
        setCustomersMap(prev => ({
          ...prev,
          [newId]: [
            {
              id: `cust-${Date.now()}-1`,
              storeId: newId,
              name: 'Sultan Al-Otaibi',
              phone: '+966 50 111 2233',
              email: 'sultan@demo.sa',
              status: 'VIP',
              city: 'Riyadh',
              country: 'Saudi Arabia',
              gender: 'Male',
              source: 'Instagram',
              group: 'VIP',
              totalOrders: 4,
              totalSpending: 1250,
              avgOrderValue: 312,
              registeredDate: 'Today',
              lastOrderDate: 'Today',
            },
          ]
        }));

        setProductsMap(prev => ({
          ...prev,
          [newId]: [
            {
              id: `prod-${Date.now()}-1`,
              storeId: newId,
              name: `${storeData.name} Signature Collection Item`,
              sku: 'DEMO-001',
              category: storeData.category,
              price: 350,
              stock: 25,
              status: 'published',
              isStale: false,
              publishedAt: new Date().toISOString().split('T')[0],
              image: storeData.logo,
            }
          ]
        }));

        setOrdersMap(prev => ({
          ...prev,
          [newId]: [
            {
              id: `ord-${Date.now()}-1`,
              storeId: newId,
              orderNumber: 'ORD-DEMO-01',
              customerName: 'Sultan Al-Otaibi',
              customerPhone: '+966 50 111 2233',
              itemsCount: 1,
              total: 350,
              source: 'WhatsApp',
              sourceDetails: 'Direct VIP WhatsApp Order (+966)',
              deliveryLocation: 'حي العوالي، مكة المكرمة',
              status: 'completed',
              paymentMethod: 'Mada',
              date: 'Just now',
            }
          ]
        }));
      } else {
        setCustomersMap(prev => ({ ...prev, [newId]: [] }));
        setProductsMap(prev => ({ ...prev, [newId]: [] }));
        setOrdersMap(prev => ({ ...prev, [newId]: [] }));
        setCouponsMap(prev => ({ ...prev, [newId]: [] }));
        setShippingMap(prev => ({ ...prev, [newId]: [] }));
      }

      setDomains(prev => [
        {
          id: `dom-${Date.now()}`,
          storeId: newId,
          domainName: storeData.domain || storeData.custom_domain || '',
          sslStatus: 'pending',
          dnsVerified: false,
          hostingTier: 'Hostinger Cloud',
          monthlyFee: 0,
          paymentReceived: false,
          status: 'dns_propagation',
          nameservers: [],
          registeredDate: new Date().toISOString().split('T')[0],
          deploymentStatus: 'pending',
          hostingerPlan: 'Hostinger Cloud',
          domainType: 'custom',
        },
        ...prev
      ]);

      addActivity({
        title: 'New store onboarded & provisioned',
        subtitle: `${storeData.name} (${storeData.owner})`,
        type: 'store',
      });
    };

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .createStore({
          name: storeData.name,
          slug: storeData.slug,
          category: storeData.category,
          owner_name: storeData.owner,
          email: storeData.ownerEmail,
          plan: storeData.plan,
          master_granted_pro: storeData.masterGrantedPro,
          hosting_mode: 'shared',
          db_isolation: 'shared_store_id',
          status: storeData.status === 'suspended' ? 'suspended' : storeData.status,
          logo: storeData.logo,
          accent_color: storeData.accentColor,
          db_isolation: storeData.dbIsolation,
        })
        .then((created) => {
          setStores((prev) => {
            if (prev.some((s) => s.id === created.id)) {
              return prev.map((s) => (s.id === created.id ? created : s));
            }
            return [created, ...prev];
          });
          setCustomersMap((prev) => ({ ...prev, [created.id]: prev[created.id] ?? [] }));
          setProductsMap((prev) => ({ ...prev, [created.id]: prev[created.id] ?? [] }));
          setOrdersMap((prev) => ({ ...prev, [created.id]: prev[created.id] ?? [] }));
          setCouponsMap((prev) => ({ ...prev, [created.id]: prev[created.id] ?? [] }));
          setShippingMap((prev) => ({ ...prev, [created.id]: prev[created.id] ?? [] }));
          addActivity({
            title: 'New store onboarded & provisioned',
            subtitle: `${created.name} (${created.owner})`,
            type: 'store',
          });
          const storeSpecificThemes = createDefaultStoreThemes(created);
          setAllStoreThemes((prev) => {
            const next = { ...prev, [created.id]: storeSpecificThemes };
            saveStoreThemesMap(next);
            return next;
          });
          const primaryThemeId =
            storeSpecificThemes.find((t) => t.isDefault)?.id ||
            storeSpecificThemes[0]?.id ||
            'theme-souq-common-retail';
          setStoreActiveTheme((prev) => ({ ...prev, [created.id]: primaryThemeId }));
          setStoreActiveHomepage((prev) => ({ ...prev, [created.id]: 'Modern Bento' }));
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Create store failed');
        });
      return;
    }

    applyLocal(`store-${Date.now()}`, false);
  };

  const deleteStore = (storeId: string) => {
    const session = readAuthSession();
    if (session?.user?.role && !canDeleteEntities(session.user.role)) {
      console.warn('Security guard blocked deleteStore: role unauthorized to delete stores.');
      setApiError('Access Denied: Partner role cannot delete stores.');
      return;
    }
    const runLocal = () => {
      setStores(prev => prev.filter(s => s.id !== storeId));
      if (activeStoreId === storeId) {
        const remaining = stores.filter(s => s.id !== storeId);
        if (remaining.length > 0) setActiveStoreId(remaining[0].id);
      }
    };

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .deleteStoreApi(storeId)
        .then(runLocal)
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Delete store failed');
        });
      return;
    }
    runLocal();
  };

  const toggleMasterGrant = (storeId: string) => {
    const target = stores.find((s) => s.id === storeId);
    if (!target) return;
    const nextGrant = !target.masterGrantedPro;

    setStores(prev => prev.map(s => {
      if (s.id === storeId) {
        return {
          ...s,
          masterGrantedPro: nextGrant,
          plan: nextGrant ? 'pro' : s.plan,
        };
      }
      return s;
    }));

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateStore(storeId, {
          master_granted_pro: nextGrant,
          ...(nextGrant ? { plan: 'pro' } : {}),
        })
        .then((updated) => {
          setStores((prev) => prev.map((s) => (s.id === storeId ? updated : s)));
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update grant failed');
        });
    }
  };

  const toggleAppearanceCustomize = (storeId: string) => {
    const target = stores.find((s) => s.id === storeId);
    if (!target) return;
    const next = !Boolean(target.appearanceCustomize);

    setStores((prev) =>
      prev.map((s) => (s.id === storeId ? { ...s, appearanceCustomize: next } : s)),
    );

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateStore(storeId, { appearance_customize: next })
        .then((updated) => {
          setStores((prev) => prev.map((s) => (s.id === storeId ? updated : s)));
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update appearance customize failed');
        });
    }
  };

  const toggleStoreStatus = (storeId: string) => {
    const target = stores.find((s) => s.id === storeId);
    if (!target) return;
    const nextStatus: Store['status'] =
      target.status === 'active' ? 'suspended' : 'active';

    setStores(prev => prev.map(s => {
      if (s.id === storeId) {
        return { ...s, status: nextStatus };
      }
      return s;
    }));

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateStore(storeId, { status: nextStatus })
        .then((updated) => {
          setStores((prev) => prev.map((s) => (s.id === storeId ? updated : s)));
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update status failed');
        });
    }
  };

  const updateCanvaTemplatesPerCategory = (storeId: string, limit: number | null) => {
    const normalized =
      limit == null || !Number.isFinite(limit) || limit < 1 ? null : Math.min(100, Math.floor(limit));

    setStores((prev) =>
      prev.map((s) =>
        s.id === storeId ? { ...s, canvaTemplatesPerCategory: normalized } : s,
      ),
    );

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateStore(storeId, { canva_templates_per_category: normalized })
        .then((updated) => {
          setStores((prev) => prev.map((s) => (s.id === storeId ? updated : s)));
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update Canva template limit failed');
        });
    }
  };

  const updateStorePlan = (storeId: string, plan: PlanType) => {
    setStores(prev => prev.map(s => {
      if (s.id === storeId) {
        return { ...s, plan };
      }
      return s;
    }));

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateStore(storeId, { plan })
        .then((updated) => {
          setStores((prev) => prev.map((s) => (s.id === storeId ? updated : s)));
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update plan failed');
        });
    }
  };

  const updateStoreLanguages = (storeId: string, languages: { english: boolean; arabic: boolean }) => {
    setStores(prev => prev.map(s => {
      if (s.id === storeId) {
        return { ...s, languages };
      }
      return s;
    }));
    bumpCacheTag(platformTag());
    bumpCacheTag(storeTag(storeId, 'settings'));
  };

  /** Master SuperAdmin only — updates store owner/login email on the tenant record. */
  const updateStoreOwnerEmail = (storeId: string, ownerEmail: string) => {
    const normalized = String(ownerEmail || '')
      .trim()
      .toLowerCase();
    if (!storeId || !normalized.includes('@')) return;

    setStores((prev) =>
      prev.map((s) => {
        if (s.id !== storeId) return s;
        return { ...s, ownerEmail: normalized, email: normalized };
      }),
    );
    bumpCacheTag(platformTag());
    bumpCacheTag(storeTag(storeId, 'settings'));

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateStore(storeId, { email: normalized, owner_email: normalized } as any)
        .then((updated) => {
          setStores((prev) => prev.map((s) => (s.id === storeId ? updated : s)));
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update owner email failed');
        });
    }
  };

  const addActivity = (item: Omit<ActivityItem, 'id' | 'timeAgo'>) => {
    const newActivity: ActivityItem = {
      ...item,
      id: `act-${Date.now()}`,
      timeAgo: 'Just now',
    };
    setActivities(prev => [newActivity, ...prev]);
  };

  // Audit Log Handler
  const addAuditLog = useCallback((item: Omit<AuditLogItem, 'id' | 'timestamp'>) => {
    const newLog: AuditLogItem = {
      ...item,
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };
    setAuditLogs(prev => [newLog, ...prev]);
  }, []);

  // Domain Management Handlers (Strictly Shared Hosting Only)
  const activateDomain = (domainId: string) => {
    let affectedStoreId = '';
    let affectedDomain = '';
    setDomains(prev => prev.map(d => {
      if (d.id === domainId) {
        affectedStoreId = d.storeId;
        affectedDomain = d.domainName;
        return {
          ...d,
          status: 'active',
          paymentReceived: true,
          dnsVerified: true,
          sslStatus: 'active',
          deploymentStatus: 'live',
        };
      }
      return d;
    }));

    if (affectedStoreId) {
      setStores(prev => prev.map(s => {
        if (s.id === affectedStoreId) {
          return {
            ...s,
            domain: affectedDomain,
            ssl_status: 'active',
            deployment_status: 'live',
            status: 'active',
            dns_status: 'verified',
          };
        }
        return s;
      }));
    }

    addActivity({
      title: 'Domain & Hosting Activated',
      subtitle: `${affectedDomain || 'Domain'} on Hostinger Shared Hosting live`,
      type: 'payment',
    });

    addAuditLog({
      userId: 'usr-admin',
      userName: 'Master Admin',
      storeId: affectedStoreId,
      action: 'ACTIVATE_DOMAIN',
      affectedResource: `Domain (${affectedDomain})`,
      status: 'success',
      details: 'Domain verified, SSL activated, and live deployment confirmed.',
    });
  };

  const toggleDomainSsl = (domainId: string) => {
    setDomains(prev => prev.map(d => {
      if (d.id === domainId) {
        const nextSsl = d.sslStatus === 'active' ? 'issuing' : 'active';
        return {
          ...d,
          sslStatus: nextSsl,
        };
      }
      return d;
    }));
    if (isApiEnabled()) {
      tenantApi.toggleDomainSslApi(domainId).catch(() => {});
    }
  };

  const connectHostingerToStore = useCallback((storeId: string, config: { hostingId: string; plan: string; serverIp?: string }) => {
    const ip = config.serverIp || '185.199.108.153';
    setStores(prev => prev.map(s => {
      if (s.id === storeId) {
        return {
          ...s,
          hosting_id: config.hostingId,
          database_id: s.database_id || `u948210332_${s.slug.replace(/[^a-z0-9]/gi, '')}`,
          hostinger_status: 'connected',
        };
      }
      return s;
    }));

    setDomains(prev => prev.map(d => {
      if (d.storeId === storeId) {
        return {
          ...d,
          hostingId: config.hostingId,
          hostingerPlan: config.plan,
          serverIp: ip,
          nameservers: ['ns1.dns-parking.com', 'ns2.dns-parking.com'],
          dnsRecords: [
            { type: 'A', host: '@', value: ip, ttl: 3600, status: 'verified' },
            { type: 'CNAME', host: 'www', value: d.domainName, ttl: 3600, status: 'verified' },
            { type: 'TXT', host: '_unityteck-verify', value: `unityteck-domain-verification=${storeId}-active`, ttl: 3600, status: 'verified' },
          ],
        };
      }
      return d;
    }));

    addAuditLog({
      userId: 'usr-admin',
      userName: 'Master Admin',
      storeId,
      action: 'CONNECT_HOSTINGER',
      affectedResource: `Hostinger Shared Hosting (${config.hostingId})`,
      status: 'success',
      details: `Connected Hostinger Shared Hosting plan "${config.plan}" (Server IP: ${ip}).`,
    });
  }, [addAuditLog]);

  const verifyDomainDns = useCallback((domainId: string) => {
    let targetStoreId = '';
    let targetDomainName = '';
    setDomains(prev => prev.map(d => {
      if (d.id === domainId) {
        targetStoreId = d.storeId;
        targetDomainName = d.domainName;
        return {
          ...d,
          dnsVerified: true,
          status: 'active',
          dnsRecords: d.dnsRecords?.map(r => ({ ...r, status: 'verified' as const })),
        };
      }
      return d;
    }));

    if (targetStoreId) {
      setStores(prev => prev.map(s => {
        if (s.id === targetStoreId) {
          return {
            ...s,
            dns_status: 'verified',
            domain: targetDomainName,
            custom_domain: targetDomainName,
          };
        }
        return s;
      }));

      addAuditLog({
        userId: 'usr-admin',
        userName: 'Master Admin',
        storeId: targetStoreId,
        action: 'VERIFY_DNS',
        affectedResource: `Domain DNS (${targetDomainName})`,
        status: 'success',
        details: 'DNS verification completed successfully on Hostinger Shared nameservers.',
      });
    }

    if (isApiEnabled()) {
      tenantApi.verifyDomainDnsApi(domainId).catch(() => {});
    }
  }, [addAuditLog]);

  const deployStoreLive = useCallback((storeId: string, domainId?: string) => {
    setStores(prev => prev.map(s => {
      if (s.id === storeId) {
        return {
          ...s,
          deployment_status: 'live',
          ssl_status: 'active',
          status: 'active',
        };
      }
      return s;
    }));

    setDomains(prev => prev.map(d => {
      if ((domainId && d.id === domainId) || (!domainId && d.storeId === storeId)) {
        return {
          ...d,
          deploymentStatus: 'live',
          sslStatus: 'active',
          status: 'live',
        };
      }
      return d;
    }));

    addAuditLog({
      userId: 'usr-admin',
      userName: 'Master Admin',
      storeId,
      action: 'DEPLOY_STORE_LIVE',
      affectedResource: `Store Live Deployment (${storeId})`,
      status: 'success',
      details: 'Latest production build deployed to Hostinger Shared public_html and mapped to store_id.',
    });
  }, [addAuditLog]);

  const setStoreDomainMode = useCallback((storeId: string, mode: 'demo' | 'custom', customDomain?: string) => {
    setStores(prev => prev.map(s => {
      if (s.id === storeId) {
        const demoSub = s.demo_domain || `${s.slug}.saasdomain.com`;
        return {
          ...s,
          demo_domain: demoSub,
          custom_domain: mode === 'custom' ? (customDomain || s.custom_domain || '') : '',
          domain: mode === 'custom' && customDomain ? customDomain : demoSub,
        };
      }
      return s;
    }));
  }, []);

  const requestCustomDomainHosting = useCallback((storeId: string, domainName: string, tier: DomainRecord['hostingTier'] = 'Hostinger Shared Starter') => {
    const fee = tier === 'Hostinger Shared Business' ? 79 : tier === 'Hostinger Shared Premium' ? 49 : 29;
    const cleanDomain = domainName.toLowerCase().trim();
    const newRecord: DomainRecord = {
      id: `dom-${Date.now()}`,
      storeId,
      domainName: cleanDomain,
      sslStatus: 'pending',
      dnsVerified: false,
      hostingTier: tier,
      monthlyFee: fee,
      paymentReceived: true,
      status: 'pending_payment',
      nameservers: ['ns1.dns-parking.com', 'ns2.dns-parking.com'],
      registeredDate: new Date().toISOString().split('T')[0],
      hostingId: `hst-req-${Date.now().toString().slice(-4)}`,
      deploymentStatus: 'pending',
      domainType: 'custom',
      dnsRecords: [
        { type: 'A', host: '@', value: '185.199.108.153', ttl: 3600, status: 'pending' },
        { type: 'CNAME', host: 'www', value: cleanDomain, ttl: 3600, status: 'pending' },
        { type: 'TXT', host: '_unityteck-verify', value: `unityteck-domain-verification=${storeId}`, ttl: 3600, status: 'pending' },
      ],
    };

    setDomains(prev => [newRecord, ...prev]);

    setStores(prev => prev.map(s => {
      if (s.id === storeId) {
        return {
          ...s,
          custom_domain: cleanDomain,
          deployment_status: 'pending',
          ssl_status: 'pending',
          hostinger_status: 'provisioning',
          dns_status: 'pending',
        };
      }
      return s;
    }));

    addAuditLog({
      userId: 'usr-client',
      userName: 'Client Store Admin',
      storeId,
      action: 'BUY_HOSTING_AND_DOMAIN',
      affectedResource: `Custom Domain & Shared Hosting (${cleanDomain})`,
      status: 'success',
      details: `Paid order placed for ${cleanDomain} with ${tier} (SAR ${fee}/mo). Request routed to Master Admin.`,
    });
  }, [addAuditLog]);

  const addDomainRequest = (storeId: string, domainName: string, tier: DomainRecord['hostingTier'] = 'Hostinger Shared Starter') => {
    const fee = tier === 'Hostinger Shared Business' ? 79 : tier === 'Hostinger Shared Premium' ? 49 : 29;
    const cleanDomain = domainName.toLowerCase().trim();
    const newRecord: DomainRecord = {
      id: `dom-${Date.now()}`,
      storeId,
      domainName: cleanDomain,
      sslStatus: 'issuing',
      dnsVerified: false,
      hostingTier: tier,
      monthlyFee: fee,
      paymentReceived: false,
      status: 'pending_payment',
      nameservers: [],
      registeredDate: new Date().toISOString().split('T')[0],
      hostingId: `hst-req-${Date.now().toString().slice(-4)}`,
      deploymentStatus: 'awaiting_master',
      domainType: 'custom',
    };
    setDomains(prev => [newRecord, ...prev]);
  };

  const approveDomainPurchaseRequest = useCallback((domainId: string) => {
    setDomains((prev) =>
      prev.map((d) =>
        d.id === domainId && d.deploymentStatus === 'awaiting_master'
          ? { ...d, deploymentStatus: 'approved_for_purchase' }
          : d,
      ),
    );
  }, []);

  const completeDomainPurchaseAfterApproval = useCallback((domainId: string): boolean => {
    let ok = false;
    setDomains((prev) =>
      prev.map((d) => {
        if (d.id !== domainId) return d;
        if (d.deploymentStatus !== 'approved_for_purchase' || d.paymentReceived) return d;
        ok = true;
        return {
          ...d,
          paymentReceived: true,
          deploymentStatus: 'pending',
          status: 'pending_payment',
        };
      }),
    );
    return ok;
  }, []);

  // Central Updates Handlers (Per-store selective rollout!)
  const toggleStoreUpdate = (updateId: string, storeId: string) => {
    setUpdates(prev => prev.map(u => {
      if (u.id === updateId) {
        const hasIt = u.deployedStoreIds.includes(storeId);
        const updatedStores = hasIt 
          ? u.deployedStoreIds.filter(id => id !== storeId)
          : [...u.deployedStoreIds, storeId];
        return {
          ...u,
          deployedStoreIds: updatedStores,
          scope: updatedStores.length === stores.length ? 'all_stores' : 'selected_stores'
        };
      }
      return u;
    }));

    const targetStore = stores.find(s => s.id === storeId);
    addActivity({
      title: 'Update rollout modified',
      subtitle: `Target store: ${targetStore?.name || storeId}`,
      type: 'theme',
    });
  };

  const approveUpdate = (updateId: string) => {
    setUpdates(prev => prev.map(u => u.id === updateId ? { ...u, status: 'approved' } : u));
    addActivity({
      title: 'Central Release Approved by Master Admin',
      subtitle: `Release ${updateId} active on selected stores`,
      type: 'theme',
    });
  };

  const rollbackUpdate = (updateId: string) => {
    setUpdates(prev => prev.map(u => u.id === updateId ? { ...u, status: 'rolled_back', deployedStoreIds: [] } : u));
    addActivity({
      title: 'Release Rolled Back',
      subtitle: `Zero-stale rollback executed across stores`,
      type: 'store',
    });
  };

  // Themes — stable callback so storefront theme hydrate effect is not cancelled every render
  // (unstable setStoreTheme was aborting MySQL theme_id → stale Flora / old skeleton stuck).
  const setStoreTheme = useCallback((storeId: string, themeId: string, opts?: { localOnly?: boolean }) => {
    const nextId = String(themeId || '').trim();
    if (!storeId || !nextId) return;

    setStoreActiveTheme((prev) => {
      if (prev[storeId] === nextId) return prev;
      const next = { ...prev, [storeId]: nextId };
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('unityteck_store_active_theme_map', JSON.stringify(next));
        }
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem(`unityteck_force_theme_${storeId}`, nextId);
          if (!opts?.localOnly) {
            sessionStorage.setItem(`unityteck_user_switched_theme_${storeId}`, nextId);
          }
        }
      } catch {
        /* ignore */
      }
      return next;
    });

    bumpStore(storeId, 'theme');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(THEME_IDENTITY_EVENT, { detail: { storeId, themeId: nextId } }),
      );
      window.dispatchEvent(
        new CustomEvent(DATA_EVENT, {
          detail: { tag: storeTag(storeId, 'theme'), version: Date.now() },
        }),
      );
    }

    // Persist to MySQL. localOnly = hydrate boot only — never overwrite DB from presets.
    // Await so Active badge + storefront match after Install/Activate.
    // Do not gate on hasLiveApiAuth(): a logged-in merchant session must PUT even if
    // the token helper is momentarily stale, and a failed PUT must throw (no silent local-only switch).
    if (!opts?.localOnly && API_MODE) {
      try {
        sessionStorage.setItem(`unityteck_theme_persist_inflight_${storeId}`, nextId);
      } catch {
        /* ignore */
      }
      return tenantApi
        .updateThemeSettingsApi(storeId, { theme_id: nextId })
        .then(() => {
          try {
            sessionStorage.removeItem(`unityteck_theme_persist_inflight_${storeId}`);
            sessionStorage.setItem(`unityteck_user_switched_theme_${storeId}`, nextId);
            sessionStorage.setItem(`unityteck_force_theme_${storeId}`, nextId);
          } catch {
            /* ignore */
          }
        })
        .catch((err) => {
          try {
            sessionStorage.removeItem(`unityteck_theme_persist_inflight_${storeId}`);
          } catch {
            /* ignore */
          }
          throw err;
        });
    }
  }, []);

  // Admin Themes page must follow MySQL theme_id — stale localStorage kept Bleco/car on old transport.
  useEffect(() => {
    if (!activeStoreId || !API_MODE) return;
    let cancelled = false;
    void tenantApi.fetchThemeSettingsApi(activeStoreId).then((row) => {
      const tid = String(row?.theme_id || '').trim();
      if (cancelled || !tid) return;
      try {
        const inflight = String(
          sessionStorage.getItem(`unityteck_theme_persist_inflight_${activeStoreId}`) || '',
        ).trim();
        // In-flight Activate: do not clobber optimistic UI with the previous MySQL theme_id.
        if (inflight) return;
        sessionStorage.removeItem(`unityteck_user_switched_theme_${activeStoreId}`);
      } catch {
        /* ignore */
      }
      setStoreTheme(activeStoreId, tid, { localOnly: true });
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeStoreId, setStoreTheme]);

  const setStoreHomepageStyle = (storeId: string, style: string) => {
    setStoreActiveHomepage((prev) => {
      const next = { ...prev, [storeId]: style };
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('unityteck_store_active_homepage_map', JSON.stringify(next));
        }
      } catch {
        /* ignore */
      }
      return next;
    });
    bumpStore(storeId, 'theme');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(THEME_IDENTITY_EVENT, { detail: { storeId, style } }),
      );
      window.dispatchEvent(
        new CustomEvent(DATA_EVENT, {
          detail: { tag: storeTag(storeId, 'theme'), version: Date.now() },
        }),
      );
    }
  };

  /**
   * Simulate and bind any incoming domain or subdomain dynamically (Phase 6.1).
   */
  const simulateDomain = useCallback(
    async (domainName: string): Promise<DomainResolutionResult> => {
      const res = await resolveDomainDynamic(domainName, stores, domains);
      setResolvedDomain(res);
      if (res.resolved && res.storeId) {
        setActiveStoreId(res.storeId);
        if (res.activeThemeId) {
          setStoreTheme(res.storeId, res.activeThemeId, { localOnly: true });
        }
        addAuditLog({
          userId: 'usr-admin',
          userName: 'Admin',
          storeId: res.storeId,
          action: 'SIMULATE_DOMAIN_ROUTING',
          affectedResource: `Domain (${domainName})`,
          status: 'success',
          details: `Simulated routing for domain "${domainName}" -> Store "${res.storeName || res.storeId}" with active theme "${res.activeThemeId}".`,
        });
      }
      return res;
    },
    [stores, domains, addAuditLog, setStoreTheme]
  );

  // Background dynamic domain detector: keeps active store aligned with URL host/test_domain
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const q = new URLSearchParams(window.location.search);
    const hostParam = q.get('test_domain') || q.get('host');
    const effectiveHostname = hostParam || window.location.hostname;
    if (!effectiveHostname || effectiveHostname === 'localhost' || effectiveHostname === '127.0.0.1') {
      return;
    }

    // Explicit /store/{slug} or ?store= wins — never overwrite with apex host (coffee on mieraf).
    const pathNow = window.location.pathname || '/';
    const explicitFromUrl = storeIdFromPublicLocation(pathNow, q);
    const pathLower = pathNow.toLowerCase();
    const onAdmin = pathLower.startsWith('/admin') || pathLower.startsWith('/store/login');
    const session = readAuthSession();

    // Merchant dashboard: session store wins over host resolve (mieraf apex → coffee).
    if (onAdmin && session?.portal === 'store' && session.storeId) {
      setActiveStoreId((prev) => (prev !== session.storeId ? session.storeId : prev));
      return;
    }

    if (explicitFromUrl) {
      setActiveStoreId((prev) => (prev !== explicitFromUrl ? explicitFromUrl : prev));
      return;
    }

    const centralSlug = merchantSubdomainSlug(effectiveHostname);
    if (centralSlug === 'ahadstore') {
      setActiveStoreId((prev) => (prev !== 'store-ahadstore' ? 'store-ahadstore' : prev));
      return;
    }
    if (centralSlug === 'souq-default') {
      setActiveStoreId((prev) => (prev !== 'store-souq-default' ? 'store-souq-default' : prev));
      return;
    }

    resolveDomainDynamic(effectiveHostname, stores, domains)
      .then((res) => {
        if (res.resolved && res.storeId) {
          // Re-check session — async resolve must not hijack ahad admin after login.
          const live = readAuthSession();
          const stillAdmin = (window.location.pathname || '').toLowerCase().startsWith('/admin');
          if (stillAdmin && live?.portal === 'store' && live.storeId && live.storeId !== res.storeId) {
            setActiveStoreId((prev) => (prev !== live.storeId ? live.storeId : prev));
            return;
          }
          setResolvedDomain(res);
          setActiveStoreId((prev) => (prev !== res.storeId ? res.storeId! : prev));
          // Hydrate UI only — never PUT theme_id from domain resolve (MySQL store_themes wins).
          if (res.activeThemeId) {
            setStoreTheme(res.storeId, res.activeThemeId, { localOnly: true });
          }
        }
      })
      .catch(() => {});
  }, [stores, domains, setStoreTheme]);

  const createStoreTheme = (
    storeId: string,
    themeData: Omit<ThemeItem, 'id' | 'storeId'> & { id?: string },
  ): ThemeItem => {
    const newThemeId = themeData.id || `theme-${storeId}-${Date.now().toString().slice(-4)}`;
    const newTheme: ThemeItem = {
      ...themeData,
      id: newThemeId,
      storeId,
    };
    setAllStoreThemes((prev) => {
      const existing = prev[storeId] || [];
      const updated = [...existing, newTheme];
      const next = { ...prev, [storeId]: updated };
      saveStoreThemesMap(next);
      return next;
    });
    bumpStore(storeId, 'theme');
    return newTheme;
  };

  const updateStoreTheme = (storeId: string, themeId: string, updates: Partial<ThemeItem>) => {
    setAllStoreThemes((prev) => {
      const existing = prev[storeId] || [];
      const updated = existing.map((t) => (t.id === themeId ? { ...t, ...updates } : t));
      const next = { ...prev, [storeId]: updated };
      saveStoreThemesMap(next);
      return next;
    });
    bumpStore(storeId, 'theme');
  };

  const deleteStoreTheme = (storeId: string, themeId: string) => {
    const existing = allStoreThemes[storeId] || [];
    const target = existing.find((t) => t.id === themeId);
    // Original / marketplace themes are protected — only custom copies may be deleted.
    if (!canDeleteTheme(target || { id: themeId, isDefault: false })) return;

    setAllStoreThemes((prev) => {
      const list = prev[storeId] || [];
      const updated = list.filter((t) => t.id !== themeId);
      const next = { ...prev, [storeId]: updated };
      saveStoreThemesMap(next);
      return next;
    });
    unmarkThemeInstalledLocal(storeId, themeId);
    setStoreActiveTheme((prev) => {
      if (prev[storeId] === themeId) {
        const remaining = (allStoreThemes[storeId] || []).filter((t) => t.id !== themeId);
        const fallbackId =
          remaining.find((t) => !canDeleteTheme(t))?.id ||
          remaining[0]?.id ||
          `theme-${storeId}-official`;
        const next = { ...prev, [storeId]: fallbackId };
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('unityteck_store_active_theme_map', JSON.stringify(next));
          }
        } catch {}
        return next;
      }
      return prev;
    });
    bumpStore(storeId, 'theme');
  };

  const duplicateStoreTheme = (storeId: string, themeId: string): ThemeItem => {
    const pooled = [
      ...(allStoreThemes[storeId] || []),
      ...themes,
    ];
    const source =
      pooled.find((t) => t.id === themeId) ||
      (allStoreThemes[storeId] || createDefaultStoreThemes(activeStore))[0];
    if (!source) {
      throw new Error('Theme not found');
    }
    const gate = canCopyTheme(pooled, source);
    if (!gate.ok) {
      throw new Error(`MAX_THEME_COPIES:${MAX_THEME_COPIES}`);
    }
    const baseId = gate.baseId;
    const newThemeId = `${baseId}-copy-${Date.now().toString().slice(-4)}`;
    const clonedTheme: ThemeItem = {
      ...source,
      id: newThemeId,
      storeId,
      parentThemeId: baseId,
      name: `${source.name} (نسخة مخصصة)`,
      nameAr: source.nameAr ? `${source.nameAr} (نسخة مخصصة)` : `${source.name} (نسخة مخصصة)`,
      nameEn: source.nameEn ? `${source.nameEn} (Custom Copy)` : `${source.name} (Custom Copy)`,
      isDefault: false,
    };
    setAllStoreThemes((prev) => {
      const currentList = prev[storeId] || [];
      const updated = [...currentList, clonedTheme];
      const next = { ...prev, [storeId]: updated };
      saveStoreThemesMap(next);
      return next;
    });
    markThemeInstalledLocal(storeId, newThemeId);
    bumpStore(storeId, 'theme');
    // Isolate editable settings for the copy (storefront stays on Active until Activate).
    void import('../themes/cloneThemeSettingsForCopy').then(({ cloneThemeSettingsForCopy }) =>
      cloneThemeSettingsForCopy({
        storeId,
        sourceThemeId: source.id,
        newThemeId,
        storeFallback: {
          name: activeStore.name,
          ownerEmail: activeStore.ownerEmail,
          logo: activeStore.logo,
          accentColor: activeStore.accentColor,
        },
      }),
    );
    return clonedTheme;
  };

  // Plugins
  const toggleStorePlugin = (storeId: string, pluginId: string) => {
    setStoreInstalledPlugins(prev => {
      const current = prev[storeId] || [];
      const hasIt = current.includes(pluginId);
      return {
        ...prev,
        [storeId]: hasIt ? current.filter(id => id !== pluginId) : [...current, pluginId]
      };
    });
  };

  // Customer Management
  const addCustomer = (customerData: Omit<Customer, 'id' | 'storeId' | 'registeredDate'>) => {
    const storeId = activeStoreId;

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .createCustomer(storeId, {
          name: customerData.name,
          email: customerData.email,
          phone: customerData.phone,
          city: customerData.city,
          country: customerData.country,
          gender: customerData.gender,
          dob: customerData.dob || null,
          group: customerData.group,
          acquisition_source: customerData.source,
          status: customerData.status,
        })
        .then((created) => {
          setCustomersMap((prev) => ({
            ...prev,
            [storeId]: [created, ...(prev[storeId] || [])],
          }));
          bumpCacheTag(storeTag(storeId, 'customers'));
          void revalidateResource(storeId, 'customers');
          addActivity({
            title: 'New customer registered',
            subtitle: `${customerData.name} in ${activeStore.name}`,
            type: 'customer',
          });
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Create customer failed');
        });
      return;
    }

    const newCust: Customer = {
      ...customerData,
      id: `cust-${Date.now()}`,
      storeId,
      registeredDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      avatar: customerData.avatar || getArabCustomerAvatar(customerData),
    };

    setCustomersMap(prev => ({
      ...prev,
      [storeId]: [newCust, ...(prev[storeId] || [])]
    }));

    addActivity({
      title: 'New customer registered',
      subtitle: `${customerData.name} in ${activeStore.name}`,
      type: 'customer',
    });
  };

  const updateCustomer = (id: string, updates: Partial<Customer>) => {
    const storeId = activeStoreId;
    setCustomersMap(prev => ({
      ...prev,
      [storeId]: (prev[storeId] || []).map(c => c.id === id ? { ...c, ...updates } : c)
    }));

    if (dataSourceRef.current === 'api') {
      const body: Record<string, unknown> = {};
      if (updates.name !== undefined) body.name = updates.name;
      if (updates.email !== undefined) body.email = updates.email;
      if (updates.phone !== undefined) body.phone = updates.phone;
      if (updates.city !== undefined) body.city = updates.city;
      if (updates.country !== undefined) body.country = updates.country;
      if (updates.gender !== undefined) body.gender = updates.gender;
      if (updates.dob !== undefined) body.dob = updates.dob || null;
      if (updates.group !== undefined) body.group = updates.group;
      if (updates.source !== undefined) body.acquisition_source = updates.source;
      if (updates.status !== undefined) body.status = updates.status;
      if (updates.totalOrders !== undefined) body.total_orders = updates.totalOrders;
      if (updates.totalSpending !== undefined) body.total_spend = updates.totalSpending;
      if (updates.avgOrderValue !== undefined) body.avg_order_value = updates.avgOrderValue;

      void tenantApi
        .updateCustomer(storeId, id, body)
        .then((updated) => {
          setCustomersMap((prev) => ({
            ...prev,
            [storeId]: (prev[storeId] || []).map((c) => (c.id === id ? updated : c)),
          }));
          bumpCacheTag(storeTag(storeId, 'customers'));
          void revalidateResource(storeId, 'customers');
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update customer failed');
        });
    }
  };

  const deleteCustomer = (id: string) => {
    const storeId = activeStoreId;
    setCustomersMap(prev => ({
      ...prev,
      [storeId]: (prev[storeId] || []).filter(c => c.id !== id)
    }));

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .deleteCustomer(storeId, id)
        .then(() => {
          bumpCacheTag(storeTag(storeId, 'customers'));
          void revalidateResource(storeId, 'customers');
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Delete customer failed');
        });
    }
  };

  const bulkDeleteCustomers = (ids: string[]) => {
    setCustomersMap(prev => ({
      ...prev,
      [activeStoreId]: (prev[activeStoreId] || []).filter(c => !ids.includes(c.id))
    }));
  };

  const bulkSetCustomerStatus = (ids: string[], status: Customer['status']) => {
    setCustomersMap(prev => ({
      ...prev,
      [activeStoreId]: (prev[activeStoreId] || []).map(c => ids.includes(c.id) ? { ...c, status } : c)
    }));
  };

  // Product Management (Instant Publish / Zero Stale)
  const addProduct = (
    prodData: Omit<Product, 'id' | 'storeId' | 'publishedAt' | 'isStale'>,
    targetStoreId?: string,
  ) => {
    const storeId = targetStoreId || activeStoreId;

    if (dataSourceRef.current === 'api') {
      const pricing = normalizeProductPricingFields({
        price: prodData.price,
        discountedPrice: prodData.discountedPrice,
        originalPrice: prodData.originalPrice,
      });
      const apiPricing = toApiPricing(pricing.price, pricing.discountedPrice);
      void tenantApi
        .createProduct(storeId, {
          name: prodData.name,
          price: apiPricing.price,
          sku: prodData.sku,
          stock: prodData.stock,
          category: prodData.category,
          category_list: prodData.categories?.length ? prodData.categories : undefined,
          cost_price: prodData.costPrice ?? null,
          published_at: prodData.scheduledPublishAt ?? null,
          visibility:
            prodData.status === 'published'
              ? 'active'
              : prodData.scheduledPublishAt
                ? 'scheduled'
                : 'draft',
          image_url: sanitizeProductImageUrl(prodData.image),
          original_price: apiPricing.original_price,
          description: prodData.description ?? null,
          subtitle: prodData.subtitle ?? null,
          subtitle_ar: prodData.subtitleAr ?? null,
          gallery_urls: (prodData.galleryUrls ?? [])
            .map((u) => sanitizeProductImageUrl(u))
            .filter(Boolean),
          video_url: prodData.videoUrl ?? null,
          tags: prodData.tags ?? [],
          product_options: prodData.productOptions ?? [],
          custom_fields: prodData.customFields ?? [],
          conditional_rules: prodData.conditionalRules ?? [],
          badge: prodData.badge ?? null,
          badge_en: prodData.badgeEn ?? null,
          seo_title: prodData.seoTitle ?? null,
          seo_description: prodData.seoDescription ?? null,
          seo_keywords: prodData.seoKeywords ?? null,
          status: prodData.status,
          is_active: prodData.isActive ?? true,
          is_featured: prodData.isFeatured ?? false,
          weight_kg: prodData.weightKg ?? null,
          shipping_mode: prodData.shippingMode ?? null,
          shipping_method_id: prodData.shippingMethodId ?? null,
          delivery_fee: prodData.deliveryFee ?? null,
          estimated_delivery_text: prodData.estimatedDeliveryText ?? null,
          requires_own_driver: prodData.requiresOwnDriver ?? false,
          allow_own_delivery: prodData.allowOwnDelivery ?? true,
          allow_shipping_company: prodData.allowShippingCompany ?? true,
          shipping_rate_mode: prodData.shippingRateMode ?? null,
          shipping_per_kg_rate: prodData.shippingPerKgRate ?? null,
          shipping_per_km_rate: prodData.shippingPerKmRate ?? null,
          shipping_payment_options: prodData.shippingPaymentOptions ?? null,
          brand: prodData.brand ?? null,
          product_type: prodData.productType ?? null,
          google_taxonomy: prodData.googleTaxonomy ?? null,
          sales_channels: prodData.salesChannels ?? null,
          discount_start_at: prodData.discountStartAt ?? null,
          discount_end_at: prodData.discountEndAt ?? null,
          sale_price: prodData.salePrice ?? null,
          discount_type: prodData.discountType ?? null,
          discount_percent: prodData.discountPercent ?? null,
          discount_amount: prodData.discountAmount ?? null,
          discount_fixed_price: prodData.discountFixedPrice ?? null,
          discount_buy_qty: prodData.discountBuyQty ?? null,
          discount_get_qty: prodData.discountGetQty ?? null,
          discount_get_reward: prodData.discountGetReward ?? null,
          tax_rate: prodData.taxRate ?? null,
        })
        .then(async (created) => {
          let variations = prodData.variations;
          if (Array.isArray(prodData.variations) && prodData.variations.length > 0) {
            try {
              variations = await tenantApi.syncProductVariations(
                storeId,
                created.id,
                prodData.variations.map((row) => ({ ...row, productId: created.id, storeId })),
              );
            } catch (err) {
              setApiError(err instanceof Error ? err.message : 'Save variants failed');
            }
          }
          const saved: Product = {
            ...created,
            productOptions: prodData.productOptions ?? created.productOptions,
            variations,
            customFields: prodData.customFields ?? created.customFields,
            conditionalRules: prodData.conditionalRules ?? created.conditionalRules,
          };
          setProductsMap((prev) => ({
            ...prev,
            [storeId]: [saved, ...(prev[storeId] || [])],
          }));
          setStores((prev) =>
            prev.map((s) =>
              s.id === storeId ? { ...s, productsCount: s.productsCount + 1 } : s,
            ),
          );
          bumpCacheTag(storeTag(storeId, 'products'));
          void revalidateResource(storeId, 'products');
          addActivity({
            title: 'New product added',
            subtitle: `${prodData.name} in ${stores.find((s) => s.id === storeId)?.name || activeStore.name}`,
            type: 'product',
          });
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Create product failed');
        });
      return;
    }

    const pricing = normalizeProductPricingFields({
      price: prodData.price,
      discountedPrice: prodData.discountedPrice,
      originalPrice: prodData.originalPrice,
    });

    const newProd: Product = {
      ...prodData,
      ...pricing,
      id: `prod-${Date.now()}`,
      storeId,
      publishedAt: new Date().toISOString().split('T')[0],
      isStale: false,
      isActive: prodData.isActive ?? true,
      galleryUrls: prodData.galleryUrls ?? [],
      tags: prodData.tags ?? [],
    };

    setProductsMap((prev) => {
      const nextMap = {
        ...prev,
        [storeId]: [newProd, ...(prev[storeId] || [])],
      };
      try {
        localStorage.setItem('unityteck_products_map', JSON.stringify(nextMap));
      } catch {}
      return nextMap;
    });

    setStores((prev) =>
      prev.map((s) => (s.id === storeId ? { ...s, productsCount: s.productsCount + 1 } : s)),
    );

    bumpStore(storeId, 'products');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('unityteck-product-updated', {
          detail: { storeId, productId: newProd.id, patch: newProd, at: Date.now() },
        }),
      );
    }

    addActivity({
      title: 'New product added',
      subtitle: `${prodData.name} in ${stores.find((s) => s.id === storeId)?.name || activeStore.name}`,
      type: 'product',
    });
  };

  const updateProduct = (
    productId: string,
    patch: Partial<Product>,
    targetStoreId?: string,
  ) => {
    let storeId = targetStoreId;
    if (!storeId) {
      for (const [sId, pList] of Object.entries(productsMap)) {
        if (pList.some((p) => p.id === productId)) {
          storeId = sId;
          break;
        }
      }
    }
    storeId = storeId || activeStoreId;

    const touchesPricing =
      patch.price !== undefined ||
      patch.discountedPrice !== undefined ||
      patch.originalPrice !== undefined;

    const finalPatch: Partial<Product> = {
      ...patch,
      imageVersion: patch.imageVersion || String(Date.now()),
      isStale: false,
    };

    setProductsMap((prev) => {
      const nextList = (prev[storeId!] || []).map((p) => {
        if (p.id !== productId) return p;
        const merged: Product = { ...p, ...finalPatch };
        if (!touchesPricing) return merged;
        return {
          ...merged,
          ...normalizeProductPricingFields({
            price: merged.price,
            discountedPrice: merged.discountedPrice,
            originalPrice: merged.originalPrice,
          }),
        };
      });
      const nextMap = {
        ...prev,
        [storeId!]: nextList,
      };
      try {
        localStorage.setItem('unityteck_products_map', JSON.stringify(nextMap));
      } catch {}
      return nextMap;
    });

    // Synchronously notify active store, all tabs, and listeners instantly
    bumpStore(storeId!, 'products');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('unityteck-product-updated', {
          detail: { storeId: storeId!, productId, patch: finalPatch, at: Date.now() },
        }),
      );
    }

    if (dataSourceRef.current === 'api') {
      const body: import('../api/tenantApi').UpdateProductPayload = {};
      if (patch.name !== undefined) body.name = patch.name;
      if (patch.nameAr !== undefined) body.name_ar = patch.nameAr ?? null;
      if (patch.nameEn !== undefined && patch.name === undefined) {
        body.name = patch.nameEn;
      }
      if (
        patch.price !== undefined ||
        patch.discountedPrice !== undefined ||
        patch.originalPrice !== undefined
      ) {
        const existing = (productsMap[storeId!] || []).find((p) => p.id === productId);
        const pricing = normalizeProductPricingFields({
          price: patch.price ?? existing?.price ?? 0,
          discountedPrice:
            patch.discountedPrice !== undefined
              ? patch.discountedPrice
              : existing?.discountedPrice,
          originalPrice:
            patch.originalPrice !== undefined ? patch.originalPrice : existing?.originalPrice,
        });
        const apiPricing = toApiPricing(pricing.price, pricing.discountedPrice);
        body.price = apiPricing.price;
        body.original_price = apiPricing.original_price;
      }
      if (patch.sku !== undefined) body.sku = patch.sku;
      if (patch.stock !== undefined) body.stock = patch.stock;
      if (patch.category !== undefined) body.category = patch.category;
      if (patch.categories !== undefined) body.category_list = patch.categories;
      if (patch.costPrice !== undefined) body.cost_price = patch.costPrice ?? null;
      if (patch.scheduledPublishAt !== undefined) body.published_at = patch.scheduledPublishAt ?? null;
      if (patch.status !== undefined) {
        body.visibility =
          patch.status === 'published'
            ? 'active'
            : patch.scheduledPublishAt
              ? 'scheduled'
              : 'draft';
      }
      if (patch.image !== undefined) body.image_url = sanitizeProductImageUrl(patch.image);
      if (patch.description !== undefined) body.description = patch.description;
      if (patch.subtitle !== undefined) body.subtitle = patch.subtitle;
      if (patch.subtitleAr !== undefined) body.subtitle_ar = patch.subtitleAr;
      if (patch.galleryUrls !== undefined) {
        body.gallery_urls = (patch.galleryUrls || [])
          .map((u) => sanitizeProductImageUrl(u))
          .filter(Boolean);
      }
      if (patch.videoUrl !== undefined) body.video_url = patch.videoUrl;
      if (patch.tags !== undefined) body.tags = patch.tags;
      if (patch.productOptions !== undefined) body.product_options = patch.productOptions;
      if (patch.customFields !== undefined) body.custom_fields = patch.customFields;
      if (patch.conditionalRules !== undefined) body.conditional_rules = patch.conditionalRules;
      if (patch.badge !== undefined) body.badge = patch.badge ?? null;
      if (patch.badgeEn !== undefined) body.badge_en = patch.badgeEn ?? null;
      if (patch.seoTitle !== undefined) body.seo_title = patch.seoTitle;
      if (patch.seoDescription !== undefined) body.seo_description = patch.seoDescription;
      if (patch.seoKeywords !== undefined) body.seo_keywords = patch.seoKeywords;
      if (patch.status !== undefined) body.status = patch.status;
      if (patch.isActive !== undefined) body.is_active = patch.isActive;
      if (patch.isFeatured !== undefined) body.is_featured = patch.isFeatured;
      if (patch.weightKg !== undefined) body.weight_kg = patch.weightKg;
      if (patch.shippingMode !== undefined) body.shipping_mode = patch.shippingMode;
      if (patch.shippingMethodId !== undefined) body.shipping_method_id = patch.shippingMethodId;
      if (patch.deliveryFee !== undefined) body.delivery_fee = patch.deliveryFee;
      if (patch.estimatedDeliveryText !== undefined) {
        body.estimated_delivery_text = patch.estimatedDeliveryText;
      }
      if (patch.requiresOwnDriver !== undefined) body.requires_own_driver = patch.requiresOwnDriver;
      if (patch.allowOwnDelivery !== undefined) body.allow_own_delivery = patch.allowOwnDelivery;
      if (patch.allowShippingCompany !== undefined) {
        body.allow_shipping_company = patch.allowShippingCompany;
      }
      if (patch.shippingRateMode !== undefined) body.shipping_rate_mode = patch.shippingRateMode;
      if (patch.shippingPerKgRate !== undefined) body.shipping_per_kg_rate = patch.shippingPerKgRate;
      if (patch.shippingPerKmRate !== undefined) body.shipping_per_km_rate = patch.shippingPerKmRate;
      if (patch.shippingPaymentOptions !== undefined) {
        body.shipping_payment_options = patch.shippingPaymentOptions;
      }
      if (patch.brand !== undefined) body.brand = patch.brand ?? null;
      if (patch.productType !== undefined) body.product_type = patch.productType ?? null;
      if (patch.googleTaxonomy !== undefined) body.google_taxonomy = patch.googleTaxonomy ?? null;
      if (patch.salesChannels !== undefined) body.sales_channels = patch.salesChannels ?? null;
      if (patch.discountStartAt !== undefined) body.discount_start_at = patch.discountStartAt ?? null;
      if (patch.discountEndAt !== undefined) body.discount_end_at = patch.discountEndAt ?? null;
      if (patch.salePrice !== undefined) body.sale_price = patch.salePrice ?? null;
      if (patch.discountType !== undefined) body.discount_type = patch.discountType ?? null;
      if (patch.discountPercent !== undefined) body.discount_percent = patch.discountPercent ?? null;
      if (patch.discountAmount !== undefined) body.discount_amount = patch.discountAmount ?? null;
      if (patch.discountFixedPrice !== undefined) body.discount_fixed_price = patch.discountFixedPrice ?? null;
      if (patch.discountBuyQty !== undefined) body.discount_buy_qty = patch.discountBuyQty ?? null;
      if (patch.discountGetQty !== undefined) body.discount_get_qty = patch.discountGetQty ?? null;
      if (patch.discountGetReward !== undefined) body.discount_get_reward = patch.discountGetReward ?? null;
      if (patch.taxRate !== undefined) body.tax_rate = patch.taxRate ?? null;

      void tenantApi
        .updateProduct(storeId!, productId, body)
        .then(async (updated) => {
          let variations = patch.variations;
          if (patch.variations !== undefined) {
            try {
              variations = await tenantApi.syncProductVariations(
                storeId!,
                productId,
                patch.variations,
              );
            } catch (err) {
              setApiError(err instanceof Error ? err.message : 'Save variants failed');
            }
          }
          setProductsMap((prev) => {
            const nextList = (prev[storeId!] || []).map((p) =>
              p.id === productId
                ? {
                    ...p,
                    ...updated,
                    productOptions:
                      patch.productOptions !== undefined
                        ? patch.productOptions
                        : updated.productOptions ?? p.productOptions,
                    variations: variations !== undefined ? variations : updated.variations ?? p.variations,
                    customFields:
                      patch.customFields !== undefined
                        ? patch.customFields
                        : updated.customFields ?? p.customFields,
                    conditionalRules:
                      patch.conditionalRules !== undefined
                        ? patch.conditionalRules
                        : updated.conditionalRules ?? p.conditionalRules,
                    imageVersion: String(Date.now()),
                  }
                : p,
            );
            const nextMap = {
              ...prev,
              [storeId!]: nextList,
            };
            try {
              localStorage.setItem('unityteck_products_map', JSON.stringify(nextMap));
            } catch {}
            return nextMap;
          });
          bumpCacheTag(storeTag(storeId!, 'products'));
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('unityteck-product-updated', {
                detail: { storeId: storeId!, productId, patch: updated, at: Date.now() },
              }),
            );
          }
          void revalidateResource(storeId!, 'products');
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update product failed');
        });
    }
  };

  const deleteProduct = (productId: string, targetStoreId?: string) => {
    const session = readAuthSession();
    if (session?.user?.role && !canDeleteEntities(session.user.role)) {
      setApiError('Access Denied: Partner role cannot delete products.');
      return;
    }
    let storeId = targetStoreId;
    if (!storeId) {
      for (const [sId, pList] of Object.entries(productsMap)) {
        if (pList.some((p) => p.id === productId)) {
          storeId = sId;
          break;
        }
      }
    }
    storeId = storeId || activeStoreId;

    const existing = (productsMap[storeId!] || []).find((p) => p.id === productId);
    const prevList = productsMap[storeId!] || [];
    const prevCount = stores.find((s) => s.id === storeId)?.productsCount;

    setProductsMap((prev) => {
      const nextList = prevList.filter((p) => p.id !== productId);
      const nextMap = {
        ...prev,
        [storeId!]: nextList,
      };
      try {
        localStorage.setItem('unityteck_products_map', JSON.stringify(nextMap));
      } catch {}
      return nextMap;
    });
    setStores((prev) =>
      prev.map((s) =>
        s.id === storeId
          ? { ...s, productsCount: Math.max(0, s.productsCount - 1) }
          : s,
      ),
    );

    bumpStore(storeId!, 'products');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('unityteck-product-updated', {
          detail: { storeId: storeId!, productId, deleted: true, at: Date.now() },
        }),
      );
    }

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .deleteProduct(storeId!, productId)
        .then(() => {
          bumpCacheTag(storeTag(storeId!, 'products'));
          void revalidateResource(storeId!, 'products');
          if (existing) {
            addActivity({
              title: 'Product deleted',
              subtitle: `${existing.name} from ${stores.find((s) => s.id === storeId)?.name || activeStore.name}`,
              type: 'product',
            });
          }
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Delete product failed');
          setProductsMap((prev) => ({ ...prev, [storeId!]: prevList }));
          if (prevCount !== undefined) {
            setStores((prev) =>
              prev.map((s) =>
                s.id === storeId ? { ...s, productsCount: prevCount } : s,
              ),
            );
          }
        });
    }
  };

  const togglePublishProduct = (productId: string, targetStoreId?: string) => {
    let storeId = targetStoreId;
    if (!storeId) {
      for (const [sId, pList] of Object.entries(productsMap)) {
        if (pList.some((p) => p.id === productId)) {
          storeId = sId;
          break;
        }
      }
    }
    storeId = storeId || activeStoreId;

    setProductsMap(prev => ({
      ...prev,
      [storeId!]: (prev[storeId!] || []).map(p => {
        if (p.id === productId) {
          const nextStatus = p.status === 'published' ? 'draft' : 'published';
          return {
            ...p,
            status: nextStatus,
            isActive: nextStatus === 'published',
            isStale: false,
          };
        }
        return p;
      })
    }));

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .togglePublishProduct(storeId, productId)
        .then((updated) => {
          setProductsMap((prev) => ({
            ...prev,
            [storeId]: (prev[storeId] || []).map((p) =>
              p.id === productId ? updated : p,
            ),
          }));
          bumpCacheTag(storeTag(storeId, 'products'));
          void revalidateResource(storeId, 'products');
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Toggle publish failed');
        });
    }
  };

  // Orders
  const buildOrderCreateApiPayload = (
    orderData: Omit<Order, 'id' | 'storeId' | 'orderNumber' | 'date'> & { date?: string },
    mappedSource: CustomerSource,
  ) => ({
    customer_name: orderData.customerName,
    customer_email: orderData.customerEmail,
    customer_phone: orderData.customerPhone,
    total_amount: orderData.total,
    source: orderData.source || mappedSource,
    source_details: orderData.sourceDetails || orderData.source,
    delivery_location: orderData.deliveryLocation,
    status: orderData.status || 'pending',
    payment_method: orderData.paymentMethod || 'Mada',
    payment_status: orderData.paymentStatus || 'Paid',
    delivery_mode: orderData.deliveryMode ?? undefined,
    driver_id: orderData.driverId ?? undefined,
    bank_account_id: orderData.bankAccountId ?? undefined,
    payment_plan: orderData.paymentPlan ?? undefined,
    amount_paid: orderData.amountPaid ?? undefined,
    remaining_balance: orderData.remainingBalance ?? undefined,
    shipping_cost:
      typeof orderData.shippingFee === 'number' && Number.isFinite(orderData.shippingFee)
        ? Number(orderData.shippingFee)
        : undefined,
    shipping_method_id: orderData.shippingMethodId ?? undefined,
    courier_code: orderData.shippingCompany ?? orderData.courierCode ?? undefined,
    shipping_status: orderData.shippingStatus || 'pending',
    subtotal:
      typeof orderData.subtotal === 'number' && Number.isFinite(orderData.subtotal)
        ? Number(orderData.subtotal)
        : undefined,
    discount_amount:
      typeof orderData.discountAmount === 'number' && Number.isFinite(orderData.discountAmount)
        ? Number(orderData.discountAmount)
        : undefined,
    tax:
      typeof orderData.tax === 'number' && Number.isFinite(orderData.tax)
        ? Number(orderData.tax)
        : undefined,
    items:
      orderData.items?.map((i) => ({
        product_id: i.id,
        name: i.name,
        quantity: i.quantity,
        price: i.price,
      })) || [],
  });

  const syncOrderFromApi = (order: Order, targetStoreId?: string) => {
    const sId = targetStoreId || order.storeId || activeStoreId;
    setOrdersMap((prev) => {
      const list = prev[sId] || [];
      const withoutDup = list.filter((o) => o.id !== order.id);
      const next = { ...prev, [sId]: [order, ...withoutDup] };
      saveOrdersMap(next);
      return next;
    });
    setStores((prev) => {
      const next = prev.map((s) =>
        s.id === sId
          ? {
              ...s,
              ordersCount: (s.ordersCount || 0) + 1,
              revenue: (s.revenue || 0) + (order.total || 0),
            }
          : s,
      );
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('unityteck_stores', JSON.stringify(next));
        }
      } catch {}
      return next;
    });
    addActivity({
      title: 'New customer order placed',
      subtitle: `${order.customerName} · ${order.orderNumber} (SAR ${order.total})`,
      type: 'order',
    });
    if (dataSourceRef.current === 'api') {
      bumpCacheTag(storeTag(sId, 'orders'));
      bumpCacheTag(storeTag(sId, 'customers'));
      bumpCacheTag(storeTag(sId, 'products'));
      void Promise.all([
        revalidateResource(sId, 'orders'),
        revalidateResource(sId, 'customers'),
        revalidateResource(sId, 'products'),
      ]);
    }
  };

  const addOrder = async (
    orderData: Omit<Order, 'id' | 'storeId' | 'orderNumber' | 'date'> & { date?: string },
    targetStoreId?: string,
  ): Promise<Order> => {
    const sId = targetStoreId || activeStoreId;

    let mappedSource: CustomerSource = 'Direct';
    if (orderData.source?.includes('WhatsApp')) mappedSource = 'WhatsApp';
    else if (orderData.source?.includes('Instagram')) mappedSource = 'Instagram';
    else if (orderData.source?.includes('Google')) mappedSource = 'Google Ads';
    else if (orderData.source?.includes('Facebook')) mappedSource = 'Facebook';
    else if (orderData.source?.includes('Snapchat')) mappedSource = 'Snapchat';
    else if (orderData.source?.includes('TikTok')) mappedSource = 'TikTok';
    else if (orderData.source?.includes('Referral')) mappedSource = 'Referral';

    if (dataSourceRef.current === 'api' && hasLiveApiAuth()) {
      try {
        const { order, customer } = await tenantApi.createOrder(
          sId,
          buildOrderCreateApiPayload(orderData, mappedSource),
        );
        syncOrderFromApi(order, sId);
        if (customer) {
          setCustomersMap((prev) => {
            const list = prev[sId] || [];
            const idx = list.findIndex((c) => c.id === customer.id);
            const nextList =
              idx >= 0 ? list.map((c, i) => (i === idx ? customer : c)) : [customer, ...list];
            const nextMap = { ...prev, [sId]: nextList };
            saveCustomersMap(nextMap);
            return nextMap;
          });
        }
        return order;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Create order failed';
        setApiError(msg);
        throw err instanceof Error ? err : new Error(msg);
      }
    }

    const newOrdId = `ord-${Date.now()}`;
    const existingNums = (ordersMap[sId] || []).map((o) => o.orderNumber);
    const newOrdNum = nextSequentialOrderNumber(existingNums);
    const newOrd: Order = {
      ...orderData,
      id: newOrdId,
      storeId: sId,
      orderNumber: newOrdNum,
      date: orderData.date || new Date().toISOString().split('T')[0],
      isArchived: false,
    };
    setOrdersMap((prev) => {
      const next = {
        ...prev,
        [sId]: [newOrd, ...(prev[sId] || [])],
      };
      saveOrdersMap(next);
      return next;
    });
    setStores((prev) => {
      const next = prev.map((s) =>
        s.id === sId
          ? {
              ...s,
              ordersCount: (s.ordersCount || 0) + 1,
              revenue: (s.revenue || 0) + (orderData.total || 0),
            }
          : s,
      );
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('unityteck_stores', JSON.stringify(next));
        }
      } catch {}
      return next;
    });

    const cPhone = orderData.customerPhone?.trim() || '';
    const cEmail = orderData.customerEmail?.trim().toLowerCase() || '';
    const cName = orderData.customerName?.trim() || 'Customer';
    const city = orderData.deliveryLocation
      ? orderData.deliveryLocation.split('-')[0].trim()
      : 'Makkah';

    setCustomersMap((prev) => {
      const currentCusts = prev[sId] || [];
      const matchIndex = currentCusts.findIndex(
        (c) =>
          (cEmail && c.email?.toLowerCase() === cEmail) ||
          (cPhone && c.phone?.replace(/\D/g, '') === cPhone.replace(/\D/g, '')) ||
          (cName && c.name.toLowerCase() === cName.toLowerCase()),
      );

      let nextList = [...currentCusts];
      if (matchIndex > -1) {
        const existing = currentCusts[matchIndex];
        const newTotalOrders = (existing.totalOrders || 0) + 1;
        const newTotalSpending = (existing.totalSpending || 0) + (orderData.total || 0);
        const newAvg =
          newTotalOrders > 0 ? Math.round(newTotalSpending / newTotalOrders) : newTotalSpending;
        const shouldBeVip = newTotalSpending >= 1500 || newTotalOrders >= 3;
        const updatedStatus = shouldBeVip
          ? 'VIP'
          : existing.status === 'Inactive' || existing.status === 'New'
            ? 'Active'
            : existing.status;

        nextList[matchIndex] = {
          ...existing,
          totalOrders: newTotalOrders,
          totalSpending: newTotalSpending,
          avgOrderValue: newAvg,
          lastOrderDate: 'Today',
          status: updatedStatus,
          group: shouldBeVip ? 'VIP' : existing.group,
        };
      } else {
        const shouldBeVip = (orderData.total || 0) >= 1500;
        const newCust: Customer = {
          id: `cust-${Date.now()}`,
          storeId: sId,
          name: cName,
          email: cEmail || `customer_${Date.now().toString().slice(-4)}@store.sa`,
          phone: cPhone || '+966 50 000 0000',
          city: city || 'Makkah',
          country: 'Saudi Arabia',
          gender: 'Male',
          group: shouldBeVip ? 'VIP' : 'Regular',
          source: mappedSource,
          status: shouldBeVip ? 'VIP' : 'New',
          totalOrders: 1,
          totalSpending: orderData.total || 0,
          avgOrderValue: orderData.total || 0,
          registeredDate: 'Today',
          lastOrderDate: 'Today',
        };
        nextList = [newCust, ...currentCusts];
      }
      const nextMap = { ...prev, [sId]: nextList };
      saveCustomersMap(nextMap);
      return nextMap;
    });

    addActivity({
      title: 'New customer order placed',
      subtitle: `${orderData.customerName} via ${orderData.source} (SAR ${orderData.total})`,
      type: 'order',
    });

    const orderItems = orderData.items;
    if (orderItems && orderItems.length > 0) {
      setProductsMap((prev) => {
        const storeProducts = prev[sId] || [];
        const nextProducts = storeProducts.map((p) => {
          const item = orderItems.find((i) => i.id === p.id);
          if (item) {
            const nextStock = Math.max(0, (p.stock || 0) - (item.quantity || 1));
            return {
              ...p,
              stock: nextStock,
              badge: nextStock === 0 ? 'out_of_stock' : p.badge,
            };
          }
          return p;
        });
        const nextMap = { ...prev, [sId]: nextProducts };
        saveProductsMap(nextMap);
        return nextMap;
      });
    }

    return newOrd;
  };

  const updateOrderStatus = (orderId: string, status: Order['status'], targetStoreId?: string) => {
    let resolvedStoreId = targetStoreId || activeStoreId;
    let oldStatus: Order['status'] | undefined;
    let affectedOrder: Order | undefined;

    setOrdersMap((prev) => {
      const next = { ...prev };
      for (const sId of Object.keys(next)) {
        const found = next[sId]?.find((o) => o.id === orderId);
        if (found) {
          resolvedStoreId = sId;
          oldStatus = found.status;
          affectedOrder = found;
          next[sId] = next[sId].map((o) => (o.id === orderId ? { ...o, status } : o));
          break;
        }
      }
      saveOrdersMap(next);
      return next;
    });

    const isNowInactive = status === 'cancelled' || status === 'returned' || status === 'deleted';
    const wasPrevInactive = oldStatus === 'cancelled' || oldStatus === 'returned' || oldStatus === 'deleted';
    const orderItems = affectedOrder?.items;

    // Auto-restock inventory if moving to cancelled or returned
    if (isNowInactive && !wasPrevInactive && orderItems && orderItems.length > 0) {
      setProductsMap((prev) => {
        const storeProducts = prev[resolvedStoreId] || [];
        const nextProducts = storeProducts.map((p) => {
          const item = orderItems.find((i) => i.id === p.id);
          if (item) {
            const restoredStock = (p.stock || 0) + (item.quantity || 1);
            return {
              ...p,
              stock: restoredStock,
              badge: p.badge === 'out_of_stock' && restoredStock > 0 ? undefined : p.badge,
            };
          }
          return p;
        });
        const nextMap = { ...prev, [resolvedStoreId]: nextProducts };
        saveProductsMap(nextMap);
        return nextMap;
      });
    }
    // Re-deduct inventory if reactivating a cancelled/returned order
    else if (!isNowInactive && wasPrevInactive && orderItems && orderItems.length > 0) {
      setProductsMap((prev) => {
        const storeProducts = prev[resolvedStoreId] || [];
        const nextProducts = storeProducts.map((p) => {
          const item = orderItems.find((i) => i.id === p.id);
          if (item) {
            const newStock = Math.max(0, (p.stock || 0) - (item.quantity || 1));
            return {
              ...p,
              stock: newStock,
              badge: newStock === 0 ? 'out_of_stock' : p.badge,
            };
          }
          return p;
        });
        const nextMap = { ...prev, [resolvedStoreId]: nextProducts };
        saveProductsMap(nextMap);
        return nextMap;
      });
    }

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateOrderStatus(resolvedStoreId, orderId, status)
        .then((updated) => {
          // Merge server row onto optimistic state; keep chosen status if response lags.
          setOrdersMap((prev) => {
            const next = {
              ...prev,
              [resolvedStoreId]: (prev[resolvedStoreId] || []).map((o) =>
                o.id === orderId ? { ...o, ...updated, status: updated.status || status } : o,
              ),
            };
            saveOrdersMap(next);
            return next;
          });
          bumpCacheTag(storeTag(resolvedStoreId, 'orders'));
          try {
            window.dispatchEvent(
              new CustomEvent('unityteck-order-updated', {
                detail: {
                  storeId: resolvedStoreId,
                  orderId,
                  status: updated.status || status,
                  order: updated,
                },
              }),
            );
          } catch {
            /* ignore */
          }
          // Skip full revalidate — optimistic update already shows the new status instantly.
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update order failed');
        });
    }
  };

  const updateOrder = async (orderId: string, patch: Partial<Order>, targetStoreId?: string) => {
    let resolvedStoreId = targetStoreId || activeStoreId;
    setOrdersMap((prev) => {
      const next = { ...prev };
      for (const sId of Object.keys(next)) {
        if (next[sId]?.some((o) => o.id === orderId)) {
          resolvedStoreId = sId;
          next[sId] = next[sId].map((o) => (o.id === orderId ? { ...o, ...patch } : o));
          break;
        }
      }
      saveOrdersMap(next);
      return next;
    });

    if (dataSourceRef.current === 'api') {
      try {
        const updated = await tenantApi.updateOrder(
          resolvedStoreId,
          orderId,
          patch as Record<string, unknown>,
        );
        setOrdersMap((prev) => {
          const next = {
            ...prev,
            [resolvedStoreId]: (prev[resolvedStoreId] || []).map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    ...updated,
                    // Keep local fields if API response omits them (older hosts / partial rows).
                    customerNotes: updated.customerNotes ?? o.customerNotes ?? patch.customerNotes,
                    internalNotes: updated.internalNotes ?? o.internalNotes ?? patch.internalNotes,
                    transactionId: updated.transactionId ?? o.transactionId ?? patch.transactionId,
                    paymentMethod: updated.paymentMethod ?? o.paymentMethod ?? patch.paymentMethod,
                    paymentStatus: updated.paymentStatus ?? o.paymentStatus ?? patch.paymentStatus,
                  }
                : o,
            ),
          };
          saveOrdersMap(next);
          return next;
        });
        bumpCacheTag(storeTag(resolvedStoreId, 'orders'));
        try {
          window.dispatchEvent(
            new CustomEvent('unityteck-order-updated', {
              detail: {
                storeId: resolvedStoreId,
                orderId,
                status: updated.status,
                paymentStatus: updated.paymentStatus,
                shippingStatus: (updated as { shippingStatus?: string }).shippingStatus,
                order: updated,
              },
            }),
          );
        } catch {
          /* ignore */
        }
        void revalidateResource(resolvedStoreId, 'orders');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Update order failed';
        setApiError(message);
        throw err instanceof Error ? err : new Error(message);
      }
    }
  };

  const processOrderReturn = async (
    orderId: string,
    returnData: {
      reason: string;
      reasonDetails?: string;
      refundAmount?: number;
      restockInventory?: boolean;
      adminNotes?: string;
      status?: 'requested' | 'approved' | 'rejected' | 'completed';
    },
    targetStoreId?: string
  ) => {
    let resolvedStoreId = targetStoreId || activeStoreId;
    let targetOrder: Order | undefined;

    const restock = returnData.restockInventory !== false;
    const isApprovedOrCompleted =
      returnData.status === 'approved' || returnData.status === 'completed' || !returnData.status;

    setOrdersMap((prev) => {
      const next = { ...prev };
      for (const sId of Object.keys(next)) {
        const found = next[sId]?.find((o) => o.id === orderId);
        if (found) {
          resolvedStoreId = sId;
          targetOrder = found;
          const returnItem: OrderReturn = {
            id: `ret_${Date.now()}`,
            storeId: sId,
            orderId: found.id,
            returnNumber: `RET-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
            customerName: found.customerName,
            reason: returnData.reason,
            reasonDetails: returnData.reasonDetails,
            status: returnData.status || 'approved',
            refundAmount: returnData.refundAmount ?? found.total,
            restockInventory: restock,
            items: found.items,
            adminNotes: returnData.adminNotes,
            requestedAt: new Date().toISOString(),
            processedAt: isApprovedOrCompleted ? new Date().toISOString() : undefined,
          };

          const existingReturns = found.returns || [];
          next[sId] = next[sId].map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: isApprovedOrCompleted ? 'returned' : o.status,
                  refundStatus: isApprovedOrCompleted
                    ? 'refunded'
                    : returnData.status === 'rejected'
                    ? 'rejected'
                    : 'pending',
                  refundAmount: returnData.refundAmount ?? o.total,
                  returnReason: returnData.reason,
                  returnedAt: isApprovedOrCompleted ? new Date().toISOString() : o.returnedAt,
                  restockedAt: isApprovedOrCompleted && restock ? new Date().toISOString() : o.restockedAt,
                  returns: [returnItem, ...existingReturns],
                }
              : o
          );
          break;
        }
      }
      saveOrdersMap(next);
      return next;
    });

    // Auto-restock products in memory if approved
    if (isApprovedOrCompleted && restock && targetOrder?.items && !targetOrder.restockedAt) {
      const returnItems = targetOrder.items;
      setProductsMap((prev) => {
        const storeProducts = prev[resolvedStoreId] || [];
        const nextProducts = storeProducts.map((p) => {
          const item = returnItems.find((i) => i.id === p.id);
          if (item) {
            const restoredStock = (p.stock || 0) + (item.quantity || 1);
            return {
              ...p,
              stock: restoredStock,
              badge: p.badge === 'out_of_stock' && restoredStock > 0 ? undefined : p.badge,
            };
          }
          return p;
        });
        const nextMap = { ...prev, [resolvedStoreId]: nextProducts };
        saveProductsMap(nextMap);
        return nextMap;
      });
    }

    if (dataSourceRef.current === 'api') {
      try {
        const res = await tenantApi.processOrderReturn(resolvedStoreId, orderId, {
          reason: returnData.reason,
          reason_details: returnData.reasonDetails,
          refund_amount: returnData.refundAmount,
          restock_inventory: restock,
          admin_notes: returnData.adminNotes,
          status: returnData.status,
        });
        setOrdersMap((prev) => {
          const next = {
            ...prev,
            [resolvedStoreId]: (prev[resolvedStoreId] || []).map((o) =>
              o.id === orderId ? res.order : o
            ),
          };
          saveOrdersMap(next);
          return next;
        });
        bumpCacheTag(storeTag(resolvedStoreId, 'orders'));
        void revalidateResource(resolvedStoreId, 'orders');
      } catch (err) {
        setApiError(err instanceof Error ? err.message : 'Process return failed');
      }
    }
  };

  const updateOrderCodStatus = async (
    orderId: string,
    codStatus: CodStatus,
    notes?: string,
    targetStoreId?: string
  ) => {
    let resolvedStoreId = targetStoreId || activeStoreId;
    const now = new Date().toISOString();

    // Snapshot for rollback if live API fails (no dirty COD/Paid left behind).
    let previousOrder: Order | undefined;
    for (const sId of Object.keys(ordersMap)) {
      const hit = (ordersMap[sId] || []).find((o) => o.id === orderId);
      if (hit) {
        resolvedStoreId = sId;
        previousOrder = hit;
        break;
      }
    }

    const applyLocalCod = (map: Record<string, Order[]>) => {
      const next = { ...map };
      for (const sId of Object.keys(next)) {
        if (next[sId]?.some((o) => o.id === orderId)) {
          resolvedStoreId = sId;
          next[sId] = next[sId].map((o) => {
            if (o.id !== orderId) return o;
            const isCollected = codStatus === 'collected_by_courier';
            const isRemitted = codStatus === 'remitted_to_bank';
            return {
              ...o,
              codStatus,
              codNotes: notes !== undefined ? notes : o.codNotes,
              codCollectedAt: isCollected ? o.codCollectedAt || now : o.codCollectedAt,
              codRemittedAt: isRemitted ? o.codRemittedAt || now : o.codRemittedAt,
              paymentStatus: isCollected || isRemitted ? 'Paid' : o.paymentStatus,
            };
          });
          break;
        }
      }
      saveOrdersMap(next);
      return next;
    };

    setOrdersMap(applyLocalCod);

    if (dataSourceRef.current === 'api') {
      try {
        const updated = await tenantApi.updateOrderCodStatus(resolvedStoreId, orderId, codStatus, notes);
        setOrdersMap((prev) => {
          const next = {
            ...prev,
            [resolvedStoreId]: (prev[resolvedStoreId] || []).map((o) =>
              o.id === orderId ? updated : o
            ),
          };
          saveOrdersMap(next);
          return next;
        });
        bumpCacheTag(storeTag(resolvedStoreId, 'orders'));
        void revalidateResource(resolvedStoreId, 'orders');
      } catch (err) {
        if (previousOrder) {
          setOrdersMap((prev) => {
            const next = {
              ...prev,
              [resolvedStoreId]: (prev[resolvedStoreId] || []).map((o) =>
                o.id === orderId ? previousOrder! : o
              ),
            };
            saveOrdersMap(next);
            return next;
          });
        }
        const msg = err instanceof Error ? err.message : 'Update COD status failed';
        setApiError(msg);
        // Re-throw so CodLedgerModal / OrderDetails show real error toast (not fake success).
        throw err instanceof Error ? err : new Error(msg);
      }
    }
  };

  const archiveOrder = (orderId: string, targetStoreId?: string) => {
    const archivedAt = new Date().toISOString();
    let resolvedStoreId = targetStoreId || activeStoreId;
    setOrdersMap((prev) => {
      const next = { ...prev };
      for (const sId of Object.keys(next)) {
        if (next[sId]?.some((o) => o.id === orderId)) {
          resolvedStoreId = sId;
          next[sId] = next[sId].map((o) =>
            o.id === orderId ? { ...o, isArchived: true, archivedAt } : o,
          );
          break;
        }
      }
      saveOrdersMap(next);
      return next;
    });

    if (dataSourceRef.current === 'api' && resolvedStoreId) {
      void tenantApi
        .updateOrder(resolvedStoreId, orderId, { isArchived: true, archivedAt })
        .then(() => {
          bumpCacheTag(storeTag(resolvedStoreId, 'orders'));
        })
        .catch((err) => {
          console.warn('API Order archive note:', err);
        });
    }
  };

  const restoreOrder = (orderId: string, targetStoreId?: string) => {
    let resolvedStoreId = targetStoreId || activeStoreId;
    setOrdersMap((prev) => {
      const next = { ...prev };
      for (const sId of Object.keys(next)) {
        if (next[sId]?.some((o) => o.id === orderId)) {
          resolvedStoreId = sId;
          next[sId] = next[sId].map((o) =>
            o.id === orderId ? { ...o, isArchived: false, archivedAt: undefined } : o,
          );
          break;
        }
      }
      saveOrdersMap(next);
      return next;
    });

    if (dataSourceRef.current === 'api' && resolvedStoreId) {
      void tenantApi
        .updateOrder(resolvedStoreId, orderId, { isArchived: false, archivedAt: null })
        .then(() => {
          bumpCacheTag(storeTag(resolvedStoreId, 'orders'));
        })
        .catch((err) => {
          console.warn('API Order restore note:', err);
        });
    }
  };

  const permanentDeleteOrder = async (
    orderId: string,
    targetStoreId?: string,
    reason?: string,
  ): Promise<boolean> => {
    const session = readAuthSession();
    if (session?.user?.role && !canDeleteStoreOrders(session.user.role)) {
      console.warn('Security guard blocked permanentDeleteOrder: role unauthorized to delete orders.');
      setApiError('Access Denied: your role cannot delete orders.');
      return false;
    }

    let resolvedStoreId = targetStoreId || activeStoreId;
    let deletedLabel = orderId;
    let removedOrder: Order | null = null;

    // Snapshot before optimistic removal so API failure can restore the row.
    for (const [sId, list] of Object.entries(ordersMap)) {
      const hit = (list || []).find((o) => o.id === orderId);
      if (hit) {
        resolvedStoreId = sId;
        deletedLabel = hit.orderNumber || hit.id;
        removedOrder = hit;
        break;
      }
    }

    // Tombstone first so any in-flight GET/merge cannot resurrect this row.
    rememberDeletedOrder(orderId);

    setOrdersMap((prev) => {
      const next = { ...prev };
      for (const sId of Object.keys(next)) {
        if (next[sId]?.some((o) => o.id === orderId)) {
          next[sId] = next[sId].filter((o) => o.id !== orderId);
        }
      }
      saveOrdersMap(next);
      return next;
    });

    const reasonText = (reason || '').trim();
    const shouldHitApi = isApiEnabled() && (dataSourceRef.current === 'api' || hasLiveApiAuth());

    if (shouldHitApi) {
      try {
        await tenantApi.deleteOrder(
          resolvedStoreId,
          orderId,
          reasonText ? { reason: reasonText } : undefined,
        );
        bumpCacheTag(storeTag(resolvedStoreId, 'orders'));
        bumpCacheTag(storeTag(resolvedStoreId, 'customers'));
        // Replace from API (merge still filters tombstones) so UI stays hard-deleted.
        await revalidateResource(resolvedStoreId, 'orders');
        void revalidateResource(resolvedStoreId, 'customers');
      } catch (err) {
        // Restore optimistic removal when API rejects the delete
        deletedOrderTombstones.delete(orderId);
        if (removedOrder) {
          const restore = removedOrder;
          setOrdersMap((prev) => {
            const list = prev[resolvedStoreId] || [];
            if (list.some((o) => o.id === restore.id)) return prev;
            const next = {
              ...prev,
              [resolvedStoreId]: [restore, ...list],
            };
            saveOrdersMap(next);
            return next;
          });
        }
        const msg = err instanceof Error ? err.message : 'Order delete failed';
        setApiError(msg);
        console.warn('API Order delete failed:', err);
        return false;
      }
    }

    if (reasonText) {
      addActivity({
        title: 'Order deleted',
        subtitle: `${deletedLabel} · ${reasonText}`,
        type: 'order',
      });
    }
    return true;
  };

  const deleteOrder = (orderId: string, targetStoreId?: string) => {
    archiveOrder(orderId, targetStoreId);
  };

  // Coupons (local + API — real codes used at checkout)
  const addCoupon = (coupon: Omit<CouponItem, 'id' | 'storeId' | 'usageCount'>) => {
    const newCoup: CouponItem = {
      ...coupon,
      id: `coup-${Date.now()}`,
      storeId: activeStoreId,
      usageCount: 0,
    };

    setCouponsMap((prev) => {
      const next = {
        ...prev,
        [activeStoreId]: [newCoup, ...(prev[activeStoreId] || [])],
      };
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('unityteck_coupons_map', JSON.stringify(next));
        }
      } catch {}
      return next;
    });

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .createCoupon(activeStoreId, {
          code: coupon.code,
          discount_type: coupon.discountType,
          discount_value: coupon.discountValue,
          min_order_amount: coupon.minOrderValue ?? 0,
          max_uses: coupon.maxUsage || null,
          status: coupon.status,
          is_active: coupon.isActive ?? coupon.status === 'active',
          expires_at:
            coupon.noExpiry || !coupon.validUntil || coupon.validUntil === '—'
              ? null
              : `${coupon.validUntil}${coupon.expiryTime ? `T${coupon.expiryTime}:00` : 'T23:59:59'}`,
          design_type: coupon.designType ?? 'solid_color',
          design_color: coupon.couponColor ?? null,
          design_image_url: coupon.imageUrl ?? null,
        })
        .then((created) => {
          setCouponsMap((prev) => {
            const list = prev[activeStoreId] || [];
            const nextList = [
              { ...newCoup, ...created, name: coupon.name, description: coupon.description },
              ...list.filter((c) => c.id !== newCoup.id && c.code.toUpperCase() !== created.code.toUpperCase()),
            ];
            const next = { ...prev, [activeStoreId]: nextList };
            try {
              localStorage.setItem('unityteck_coupons_map', JSON.stringify(next));
            } catch {}
            return next;
          });
          bumpCacheTag(storeTag(activeStoreId, 'coupons'));
          void revalidateResource(activeStoreId, 'coupons');
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Create coupon failed');
        });
    }
  };

  const updateCoupon = (couponId: string, patch: Partial<CouponItem>) => {
    setCouponsMap((prev) => {
      const next = {
        ...prev,
        [activeStoreId]: (prev[activeStoreId] || []).map((c) =>
          c.id === couponId ? { ...c, ...patch } : c,
        ),
      };
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('unityteck_coupons_map', JSON.stringify(next));
        }
      } catch {}
      return next;
    });

    if (dataSourceRef.current === 'api') {
      const body: tenantApi.UpdateCouponPayload = {};
      if (patch.code) body.code = patch.code;
      if (patch.discountType) body.discount_type = patch.discountType;
      if (patch.discountValue !== undefined) body.discount_value = patch.discountValue;
      if (patch.minOrderValue !== undefined) body.min_order_amount = patch.minOrderValue;
      if (patch.maxUsage !== undefined) body.max_uses = patch.maxUsage || null;
      if (patch.status) body.status = patch.status;
      if (patch.isActive !== undefined) body.is_active = patch.isActive;
      if (patch.designType !== undefined) body.design_type = patch.designType;
      if (patch.couponColor !== undefined) body.design_color = patch.couponColor;
      if (patch.imageUrl !== undefined) body.design_image_url = patch.imageUrl;
      if (patch.validUntil !== undefined) {
        body.expires_at =
          patch.noExpiry || !patch.validUntil || patch.validUntil === '—'
            ? null
            : `${patch.validUntil}${patch.expiryTime ? `T${patch.expiryTime}:00` : 'T23:59:59'}`;
      }
      void tenantApi.updateCoupon(activeStoreId, couponId, body).catch((err) => {
        setApiError(err instanceof Error ? err.message : 'Update coupon failed');
      });
    }
  };

  const deleteCoupon = (couponId: string) => {
    setCouponsMap((prev) => {
      const next = {
        ...prev,
        [activeStoreId]: (prev[activeStoreId] || []).filter((c) => c.id !== couponId),
      };
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('unityteck_coupons_map', JSON.stringify(next));
        }
      } catch {}
      return next;
    });

    if (dataSourceRef.current === 'api') {
      void tenantApi.deleteCoupon(activeStoreId, couponId).catch((err) => {
        setApiError(err instanceof Error ? err.message : 'Delete coupon failed');
      });
    }
  };

  const toggleCouponStatus = (couponId: string) => {
    let nextActive = true;
    setCouponsMap((prev) => {
      const next = {
        ...prev,
        [activeStoreId]: (prev[activeStoreId] || []).map((c) => {
          if (c.id !== couponId) return c;
          nextActive = !(c.isActive ?? c.status === 'active');
          return { ...c, isActive: nextActive };
        }),
      };
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('unityteck_coupons_map', JSON.stringify(next));
        }
      } catch {}
      return next;
    });

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateCoupon(activeStoreId, couponId, {
          is_active: nextActive,
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update coupon failed');
        });
    }
  };

  const recordCouponUsage = (code: string) => {
    if (!code) return;
    const clean = code.trim().toUpperCase();
    const existing = (couponsMap[activeStoreId] || []).find(
      (c) => c.code.toUpperCase() === clean,
    );
    if (!existing) return;

    const newUsage = (existing.usageCount || 0) + 1;
    const isNowExpired = Boolean(existing.maxUsage && newUsage >= existing.maxUsage);
    const updatedCoupon: CouponItem = {
      ...existing,
      usageCount: newUsage,
      status: isNowExpired ? 'expired' : existing.status,
    };

    setCouponsMap((prev) => {
      const next = {
        ...prev,
        [activeStoreId]: (prev[activeStoreId] || []).map((c) =>
          c.code.toUpperCase() === clean ? updatedCoupon : c,
        ),
      };
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('unityteck_coupons_map', JSON.stringify(next));
        }
      } catch {}
      return next;
    });

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateCoupon(activeStoreId, updatedCoupon.id, {
          usage_count: updatedCoupon.usageCount,
          status: updatedCoupon.status,
          is_active: updatedCoupon.status === 'active',
        })
        .catch(() => {});
    }
  };

  const recordStoreVisit = useCallback((storeId?: string) => {
    const sId = storeId || activeStoreId;
    if (!sId) return;

    // Live API path: visits come only from storefront analytics events — never inflate localStorage.
    if (isApiEnabled()) {
      return;
    }

    // Throttle / de-duplicate: record visit once per session (offline-only fallback)
    try {
      if (typeof sessionStorage !== 'undefined') {
        const visitedKey = `unityteck_visited_${sId}`;
        if (sessionStorage.getItem(visitedKey)) {
          return;
        }
        sessionStorage.setItem(visitedKey, '1');
      }
    } catch {}

    setStores((prev) => {
      const next = prev.map((s) => (s.id === sId ? { ...s, visitorsCount: (s.visitorsCount || 0) + 1 } : s));
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem('unityteck_stores', JSON.stringify(next));
        }
      } catch {}
      return next;
    });
  }, [activeStoreId]);

  // Shipping
  const updateShippingRate = useCallback(async (id: string, rate: number, freeAbove: number, extraPatch?: Record<string, any>) => {
    const sId = activeStoreId;
    if (!sId) return;
    setShippingMap(prev => ({
      ...prev,
      [sId]: (prev[sId] || []).map(s => s.id === id ? { ...s, rate, freeShippingAbove: freeAbove, ...extraPatch } : s)
    }));
    try {
      await tenantApi.updateShippingZone(sId, id, {
        rate,
        free_above: freeAbove,
        ...(extraPatch ? {
          rate_per_kg: extraPatch.ratePerKg,
          min_weight_kg: extraPatch.minWeightKg,
          max_weight_kg: extraPatch.maxWeightKg,
          estimated_delivery: extraPatch.estimatedDelivery,
          status: extraPatch.status,
        } : {}),
      });
    } catch (err) {
      console.warn('Failed to update shipping zone in API:', err);
    }
  }, [activeStoreId]);

  const addShippingCity = useCallback(async (
    cityName: string,
    rate: number,
    freeAbove: number,
    deliveryTime: string,
    extras?: {
      region?: string;
      ratePerKg?: number;
      minWeightKg?: number;
      maxWeightKg?: number;
      storeId?: string;
    },
  ) => {
    const sId = extras?.storeId || activeStoreId;
    if (!sId) return;
    const region = extras?.region || 'Saudi Arabia';
    try {
      const created = await tenantApi.createShippingZone(sId, {
        name: cityName,
        region,
        rate,
        rate_per_kg: extras?.ratePerKg ?? 0,
        min_weight_kg: extras?.minWeightKg ?? 0,
        max_weight_kg: extras?.maxWeightKg ?? 20,
        free_above: freeAbove,
        estimated_delivery: deliveryTime,
      });
      const newZone: ShippingZone = {
        id: String(created?.id || `ship-${Date.now()}`),
        storeId: sId,
        cityName,
        province: region,
        region,
        rate,
        ratePerKg: extras?.ratePerKg ?? 0,
        minWeightKg: extras?.minWeightKg ?? 0,
        maxWeightKg: extras?.maxWeightKg ?? 20,
        freeShippingAbove: freeAbove,
        estimatedDelivery: deliveryTime,
        status: 'active',
      };
      setShippingMap(prev => ({
        ...prev,
        [sId]: [...(prev[sId] || []), newZone]
      }));
    } catch {
      const fallbackZone: ShippingZone = {
        id: `ship-${Date.now()}`,
        storeId: sId,
        cityName,
        province: region,
        region,
        rate,
        ratePerKg: extras?.ratePerKg ?? 0,
        minWeightKg: extras?.minWeightKg ?? 0,
        maxWeightKg: extras?.maxWeightKg ?? 20,
        freeShippingAbove: freeAbove,
        estimatedDelivery: deliveryTime,
        status: 'active',
      };
      setShippingMap(prev => ({
        ...prev,
        [sId]: [...(prev[sId] || []), fallbackZone]
      }));
    }
  }, [activeStoreId]);

  const deleteShippingCity = useCallback(async (id: string) => {
    const sId = activeStoreId;
    if (!sId) return;
    setShippingMap(prev => ({
      ...prev,
      [sId]: (prev[sId] || []).filter(s => s.id !== id)
    }));
    try {
      await tenantApi.deleteShippingZone(sId, id);
    } catch (err) {
      console.warn('Failed to delete shipping zone in API:', err);
    }
  }, [activeStoreId]);

  // ── Configurable Shipping Methods Handlers ──
  const addShippingMethod = useCallback(async (methodData: Omit<ShippingMethodItem, 'id' | 'storeId'>) => {
    const sId = activeStoreId;
    if (!sId) return;
    try {
      const created = await tenantApi.createShippingMethod(sId, methodData as any);
      const mapped = tenantApi.mapShippingMethodRow(created, sId);
      setShippingMethodsMap(prev => ({ ...prev, [sId]: [mapped, ...(prev[sId] || [])] }));
    } catch {
      const fallback: ShippingMethodItem = {
        id: `shipm-${Date.now()}`,
        storeId: sId,
        ...methodData,
      };
      setShippingMethodsMap(prev => ({ ...prev, [sId]: [fallback, ...(prev[sId] || [])] }));
    }
  }, [activeStoreId]);

  const updateShippingMethod = useCallback(async (id: string, updates: Partial<ShippingMethodItem>) => {
    const sId = activeStoreId;
    if (!sId) return;
    try {
      await tenantApi.updateShippingMethod(sId, id, updates as any);
    } catch {}
    setShippingMethodsMap(prev => ({
      ...prev,
      [sId]: (prev[sId] || []).map(m => m.id === id ? { ...m, ...updates } : m),
    }));
  }, [activeStoreId]);

  const deleteShippingMethod = useCallback(async (id: string) => {
    const sId = activeStoreId;
    if (!sId) return;
    try {
      await tenantApi.deleteShippingMethod(sId, id);
    } catch {}
    setShippingMethodsMap(prev => ({
      ...prev,
      [sId]: (prev[sId] || []).filter(m => m.id !== id),
    }));
  }, [activeStoreId]);

  // ── Courier Integrations Handlers ──
  const connectCourier = useCallback(async (courierData: {
    provider: CourierProviderCode;
    accountName: string;
    accountNumber?: string;
    apiKey: string;
    apiSecret?: string;
    entityPin?: string;
    isSandbox?: boolean;
    settings?: Record<string, unknown>;
  }) => {
    const sId = activeStoreId;
    if (!sId) return;
    try {
      const res = await tenantApi.saveCourierConnection(sId, courierData as any);
      const conn: CourierConnectionItem = {
        id: res.data.id,
        storeId: sId,
        provider: res.data.provider,
        accountName: res.data.account_name,
        accountNumber: res.data.account_number,
        maskedApiKey: res.data.masked_api_key,
        isSandbox: res.data.is_sandbox,
        isConnected: true,
        status: 'connected',
        lastTestedAt: res.data.last_tested_at,
      };
      setCouriersMap(prev => {
        const list = prev[sId] || [];
        const filtered = list.filter(c => c.provider !== courierData.provider);
        return { ...prev, [sId]: [conn, ...filtered] };
      });
      return { success: true, message: 'Courier credentials authenticated and connected!' };
    } catch {
      // Zero-mock: never mark courier Connected when API auth failed
      return { success: false, message: 'Courier connection failed. Verify credentials and try again.' };
    }
  }, [activeStoreId]);

  const testCourier = useCallback(async (id: string) => {
    const sId = activeStoreId;
    if (!sId) return;
    try {
      const res = await tenantApi.testCourierConnection(sId, id);
      return {
        success: res.test_result?.success ?? false,
        message: res.test_result?.message ?? 'Carrier API test passed.',
      };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Carrier test failed. Verify credentials.',
      };
    }
  }, [activeStoreId]);

  const syncCourier = useCallback(async (id: string) => {
    const sId = activeStoreId;
    if (!sId) return;
    try {
      const res = await tenantApi.syncCourierConnection(sId, id);
      return { success: true, message: res.message || 'Synced' };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Courier sync failed. Not Connected.',
      };
    }
  }, [activeStoreId]);

  const createShipmentForOrder = useCallback(async (orderId: string, provider: CourierProviderCode, weightKg?: number) => {
    const sId = activeStoreId;
    if (!sId) return { success: false };
    try {
      const res = await tenantApi.createCourierShipment(sId, { order_id: orderId, courier_provider: provider, weight_kg: weightKg });
      const created: ShipmentItem = {
        id: res.data.id,
        storeId: sId,
        orderId,
        provider,
        awbNumber: res.data.awb_number,
        trackingNumber: res.data.tracking_number,
        labelUrl: res.data.label_url,
        status: 'created',
        shippingCost: Number(res.data.shipping_cost ?? 0),
        codAmount: Number(res.data.cod_amount ?? 0),
        pickupRequestedAt: new Date().toISOString(),
      };
      setShipmentsMap(prev => ({ ...prev, [sId]: [created, ...(prev[sId] || [])] }));
      setOrdersMap(prev => ({
        ...prev,
        [sId]: (prev[sId] || []).map(o => o.id === orderId ? {
          ...o,
          trackingNumber: created.trackingNumber,
          awbNumber: created.awbNumber,
          shippingCompany: provider.toUpperCase(),
          shippingStatus: 'In Transit',
        } : o),
      }));
      return {
        success: true,
        awb: created.awbNumber,
        trackingNumber: created.trackingNumber,
        labelUrl: created.labelUrl || undefined,
      };
    } catch (err) {
      // Zero-mock: never invent AWB / tracking on courier API failure.
      setApiError(
        err instanceof Error
          ? err.message
          : 'Shipment create failed. Connect courier and try again.',
      );
      return { success: false };
    }
  }, [activeStoreId, setApiError]);

  const updateShipmentStatus = useCallback(async (shipmentId: string, status: any, note?: string) => {
    const sId = activeStoreId;
    if (!sId) return;

    // Bridged rows from orders (no courier shipment yet): id = shp-{orderId}
    const bridgedOrderId = String(shipmentId).startsWith('shp-')
      ? String(shipmentId).slice(4)
      : null;
    if (bridgedOrderId) {
      const shippingStatus = String(status || 'pending');
      const orderStatusPatch =
        shippingStatus === 'delivered'
          ? 'delivered'
          : shippingStatus === 'in_transit' || shippingStatus === 'out_for_delivery' || shippingStatus === 'picked_up'
            ? 'shipped'
            : undefined;
      try {
        const updated = await tenantApi.updateOrder(sId, bridgedOrderId, {
          shippingStatus,
          ...(orderStatusPatch ? { status: orderStatusPatch } : {}),
          ...(note ? { internalNotes: note } : {}),
        } as any);
        setOrdersMap((prev) => ({
          ...prev,
          [sId]: (prev[sId] || []).map((o) =>
            o.id === bridgedOrderId
              ? {
                  ...o,
                  ...updated,
                  shippingStatus: updated.shippingStatus || shippingStatus,
                  status: (updated.status as Order['status']) || o.status,
                }
              : o,
          ),
        }));
      } catch (err) {
        setApiError(err instanceof Error ? err.message : 'Shipment status update failed');
        throw err;
      }
      return;
    }

    try {
      await tenantApi.updateCourierShipmentStatus(sId, shipmentId, { status, note });
    } catch {
      /* fallback — still mirror local for real shipment rows */
    }
    setShipmentsMap((prev) => {
      const list = prev[sId] || [];
      return {
        ...prev,
        [sId]: list.map((s) =>
          s.id === shipmentId
            ? {
                ...s,
                status,
                deliveredAt: status === 'delivered' ? new Date().toISOString() : s.deliveredAt,
                trackingEvents: [
                  ...(s.trackingEvents || []),
                  {
                    time: new Date().toISOString(),
                    status: typeof status === 'string' ? status.toUpperCase() : 'UPDATED',
                    description: note || `Shipment marked as ${status}`,
                  },
                ],
              }
            : s,
        ),
      };
    });
  }, [activeStoreId, setApiError]);

  // ── Payment Gateway Handlers ──
  const savePaymentGatewayConfig = useCallback(async (
    gatewayData: {
      provider: PaymentGatewayProvider;
      title: string;
      titleAr?: string;
      isEnabled?: boolean;
      isSandbox?: boolean;
      apiKey?: string;
      secretKey?: string;
      publicKey?: string;
      webhookSecret?: string;
      supportedMethods?: string[];
      showProductLogo?: boolean;
      transactionFeePercent?: number;
      transactionFeeFixed?: number;
    },
    targetStoreId?: string,
  ) => {
    const sId = targetStoreId || activeStoreId;
    if (!sId) return { success: false, message: 'No store selected' };

    const methods = [...(gatewayData.supportedMethods ?? [])];
    if (gatewayData.showProductLogo === true && !methods.includes('show_product_logo')) {
      methods.push('show_product_logo');
    }
    if (gatewayData.showProductLogo === false) {
      const idx = methods.indexOf('show_product_logo');
      if (idx >= 0) methods.splice(idx, 1);
    }

    // Laravel expects snake_case — never send camelCase-only payloads
    const apiPayload: Record<string, unknown> = {
      provider: gatewayData.provider,
      title: gatewayData.title,
      title_ar: gatewayData.titleAr,
      is_enabled: gatewayData.isEnabled ?? true,
      is_sandbox: gatewayData.isSandbox ?? false,
      supported_methods: methods.length ? methods : undefined,
      transaction_fee_percent: gatewayData.transactionFeePercent,
      transaction_fee_fixed: gatewayData.transactionFeeFixed,
      show_product_logo: gatewayData.showProductLogo,
    };
    if (gatewayData.apiKey) apiPayload.api_key = gatewayData.apiKey;
    if (gatewayData.secretKey) apiPayload.secret_key = gatewayData.secretKey;
    if (gatewayData.publicKey) apiPayload.public_key = gatewayData.publicKey;
    if (gatewayData.webhookSecret) apiPayload.webhook_secret = gatewayData.webhookSecret;

    try {
      const res = await tenantApi.savePaymentGateway(sId, apiPayload);
      const row = (res && typeof res === 'object' && 'data' in res ? (res as { data: Record<string, unknown> }).data : res) as Record<string, unknown>;
      const gw = tenantApi.mapPaymentGatewayRow(
        {
          ...row,
          public_key: row.public_key ?? gatewayData.publicKey,
          supported_methods: row.supported_methods ?? methods,
          show_product_logo: row.show_product_logo ?? gatewayData.showProductLogo,
        },
        sId,
      );
      setPaymentGatewaysMap(prev => {
        const list = prev[sId] || [];
        const filtered = list.filter(g => g.provider !== gatewayData.provider);
        return { ...prev, [sId]: [gw, ...filtered] };
      });
      const ok = gw.status === 'connected';
      return {
        success: ok,
        message: ok
          ? 'Payment gateway connected securely.'
          : 'Credentials saved but connection test failed. Fix keys and test again.',
      };
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to save payment gateway.';
      return { success: false, message: msg };
    }
  }, [activeStoreId]);

  const testPaymentGatewayConfig = useCallback(async (id: string) => {
    const sId = activeStoreId;
    if (!sId) {
      return { success: false, message: 'No store selected' };
    }
    if (!id || !String(id).trim()) {
      return { success: false, message: 'Payment gateway not configured' };
    }
    try {
      const res = await tenantApi.testPaymentGateway(sId, id);
      const ok = Boolean(res.test_result?.success);
      return {
        success: ok,
        message:
          (res.test_result?.message != null ? String(res.test_result.message) : '') ||
          (ok ? 'Payment gateway credentials verified.' : 'Payment gateway test failed.'),
      };
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Payment gateway test failed.';
      return { success: false, message: msg };
    }
  }, [activeStoreId]);

  const verifyOrderPayment = useCallback(async (payload: {
    orderId: string;
    gatewayProvider: string;
    transactionReference: string;
    amount: number;
    paymentMethod: string;
  }) => {
    const sId = activeStoreId;
    if (!sId) return;
    try {
      const res = await tenantApi.verifyPaymentServerSide(sId, {
        order_id: payload.orderId,
        gateway_provider: payload.gatewayProvider,
        transaction_reference: payload.transactionReference,
        amount: payload.amount,
        payment_method: payload.paymentMethod,
      });
      if (res.transaction) {
        const t: PaymentTransactionItem = {
          id: res.transaction.id,
          storeId: sId,
          orderId: payload.orderId,
          gatewayProvider: payload.gatewayProvider,
          paymentMethod: payload.paymentMethod,
          transactionReference: res.transaction.transaction_reference,
          amount: Number(res.transaction.amount),
          currency: 'SAR',
          feeAmount: Number(res.transaction.fee_amount),
          netAmount: Number(res.transaction.net_amount),
          status: 'paid',
          cardBrand: res.transaction.card_brand,
          cardLastFour: res.transaction.card_last_four,
          createdAt: res.transaction.created_at,
        };
        setPaymentTransactionsMap(prev => ({ ...prev, [sId]: [t, ...(prev[sId] || [])] }));
      }
      setOrdersMap(prev => ({
        ...prev,
        [sId]: (prev[sId] || []).map(o => o.id === payload.orderId ? { ...o, paymentStatus: 'Paid', status: 'processing' } : o),
      }));
      return { success: true, status: 'paid' };
    } catch {
      return { success: false, status: 'failed' };
    }
  }, [activeStoreId]);

  const refundPaymentOrder = useCallback(async (transactionId: string, amount: number, reason?: string) => {
    const sId = activeStoreId;
    if (!sId) return;
    try {
      await tenantApi.refundPaymentTransaction(sId, transactionId, amount, reason);
    } catch {}
    setPaymentTransactionsMap(prev => ({
      ...prev,
      [sId]: (prev[sId] || []).map(t => t.id === transactionId ? { ...t, status: 'refunded' } : t),
    }));
    return { success: true, message: 'Refund issued successfully.' };
  }, [activeStoreId]);

  // Client Onboarding Method (Generates full demo store + dashboard on the fly!)
  const registerNewClient = (clientData: {
    clientName: string;
    email: string;
    businessName: string;
    category: string;
    plan: PlanType;
    storeId?: string;
    currency?: Store['currency'];
    locale?: Store['locale'];
    textDirection?: Store['textDirection'];
    timezone?: string;
    city?: string;
    phone?: string;
  }) => {
    const newId =
      clientData.storeId && clientData.storeId.startsWith('store-')
        ? clientData.storeId
        : `store-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const slug = clientData.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const newStore: Store = {
      id: newId,
      name: clientData.businessName,
      slug,
      category: clientData.category,
      owner: clientData.clientName,
      ownerEmail: clientData.email,
      plan: clientData.plan,
      masterGrantedPro: clientData.plan === 'pro',
      status: 'active',
      productsCount: 0,
      ordersCount: 0,
      revenue: 0,
      visitorsCount: 0,
      lastActivity: 'Just now',
      logo: '',
      accentColor: '#059669',
      dbIsolation: 'shared_store_id',
      createdAt: new Date().toISOString().split('T')[0],
      currency: clientData.currency ?? 'SAR',
      locale: clientData.locale ?? 'en',
      textDirection:
        clientData.textDirection ??
        (clientData.locale === 'ar' ? 'rtl' : 'ltr'),
      timezone: clientData.timezone ?? 'Asia/Riyadh',
      hosting_id: `hst-shared-${newId.slice(-4)}`,
      domain: `${slug}.saasdomain.com`,
      demo_domain: `${slug}.saasdomain.com`,
      custom_domain: '',
      database_id: `u948210332_${slug.replace(/[^a-z0-9]/gi, '')}`,
      ssl_status: 'active',
      deployment_status: 'live',
      subscription_status: 'active',
      hostinger_status: 'connected',
      dns_status: 'verified',
    };

    setStores((prev) => {
      if (prev.some((s) => s.id === newId)) {
        return prev.map((s) => (s.id === newId ? { ...s, ...newStore } : s));
      }
      return [newStore, ...prev];
    });

    const skipDemoSeed = dataSourceRef.current === 'api' || isLiveApiActive();

    // Mock mode only: provision demo customers (API mode stays empty until real data loads)
    if (!skipDemoSeed) setCustomersMap(prev => ({
      ...prev,
      [newId]: [
        {
          id: `cust-${Date.now()}-1`,
          storeId: newId,
          name: 'Ahmed Al-Qahtani',
          phone: '+966 50 999 8877',
          email: 'ahmed.q@example.sa',
          status: 'VIP',
          city: 'Riyadh',
          country: 'Saudi Arabia',
          gender: 'Male',
          source: 'Instagram',
          group: 'VIP',
          totalOrders: 3,
          totalSpending: 1250,
          avgOrderValue: 416,
          registeredDate: 'Today',
          lastOrderDate: 'Today',
        },
        {
          id: `cust-${Date.now()}-2`,
          storeId: newId,
          name: 'Fatima Mansour',
          phone: '+966 55 444 3322',
          email: 'fatima@example.sa',
          status: 'Active',
          city: 'Jeddah',
          country: 'Saudi Arabia',
          gender: 'Female',
          source: 'Direct',
          group: 'Regular',
          totalOrders: 2,
          totalSpending: 780,
          avgOrderValue: 390,
          registeredDate: 'Today',
          lastOrderDate: 'Today',
        }
      ]
    }));

    if (!skipDemoSeed) {
      // Provision dummy products (mock mode only)
      setProductsMap(prev => ({
        ...prev,
        [newId]: [
          {
            id: `prod-${Date.now()}-1`,
            storeId: newId,
            name: `${clientData.businessName} Premium Edition Item`,
            sku: 'DEMO-PREM-01',
            category: clientData.category,
            price: 490,
            stock: 20,
            status: 'published',
            isStale: false,
            publishedAt: new Date().toISOString().split('T')[0],
            image: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80',
          },
          {
            id: `prod-${Date.now()}-2`,
            storeId: newId,
            name: `${clientData.businessName} Classic Collection`,
            sku: 'DEMO-CLAS-02',
            category: clientData.category,
            price: 280,
            stock: 45,
            status: 'published',
            isStale: false,
            publishedAt: new Date().toISOString().split('T')[0],
            image: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80',
          }
        ]
      }));

      // Provision dummy orders (mock mode only)
      setOrdersMap(prev => ({
        ...prev,
        [newId]: [
          {
            id: `ord-${Date.now()}-1`,
            storeId: newId,
            orderNumber: 'ORD-WELCOME-01',
            customerName: 'Ahmed Al-Qahtani',
            customerPhone: '+966 50 999 8877',
            itemsCount: 1,
            total: 490,
            source: 'WhatsApp',
            sourceDetails: 'Direct VIP WhatsApp Order (+966)',
            deliveryLocation: 'فندق أبراج مكة، مكة المكرمة',
            status: 'completed',
            paymentMethod: 'Mada',
            date: 'Just now',
          }
        ]
      }));
    } else {
      setCustomersMap((prev) => ({ ...prev, [newId]: prev[newId] || [] }));
      setProductsMap((prev) => ({ ...prev, [newId]: prev[newId] || [] }));
      setOrdersMap((prev) => ({ ...prev, [newId]: prev[newId] || [] }));
    }

    setDomains(prev => [
      {
        id: `dom-${Date.now()}`,
        storeId: newId,
        domainName: '',
        sslStatus: 'pending',
        dnsVerified: false,
        hostingTier: 'Hostinger Cloud',
        monthlyFee: 0,
        paymentReceived: false,
        status: 'dns_propagation',
        nameservers: [],
        registeredDate: new Date().toISOString().split('T')[0],
        deploymentStatus: 'pending',
        hostingerPlan: 'Hostinger Cloud',
        domainType: 'custom',
      },
      ...prev
    ]);

    // Provision private, isolated themes exclusively for this onboarded store
    const storeSpecificThemes = createDefaultStoreThemes(newStore);
    setAllStoreThemes((prev) => {
      const next = { ...prev, [newId]: storeSpecificThemes };
      saveStoreThemesMap(next);
      return next;
    });
    const primaryThemeId =
      storeSpecificThemes.find((t) => t.isDefault)?.id ||
      storeSpecificThemes[0]?.id ||
      DEFAULT_COMMERCE_THEME_ID;
    setStoreActiveTheme((prev) => ({ ...prev, [newId]: primaryThemeId }));
    setStoreActiveHomepage((prev) => ({ ...prev, [newId]: 'Modern Bento' }));

    addActivity({
      title: 'Client self-registered via Onboarding Link',
      subtitle: `${clientData.clientName} created ${clientData.businessName}`,
      type: 'store',
    });

    return newId;
  };

  // Cart operations (variation-aware; store_id isolation via active product/store context)
  const addToCart = (
    product: Product,
    opts?: {
      variationId?: string | null;
      selectedOptions?: Record<string, string> | null;
      unitPrice?: number;
    },
  ) => {
    const variationId = opts?.variationId || null;
    const selectedOptions = opts?.selectedOptions || null;
    const unitPrice = opts?.unitPrice;
    setCart((prev) => {
      const existing = prev.find(
        (item) =>
          item.product.id === product.id && (item.variationId || null) === variationId,
      );
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id && (item.variationId || null) === variationId
            ? {
                ...item,
                quantity: item.quantity + 1,
                unitPrice: unitPrice != null ? unitPrice : item.unitPrice,
                selectedOptions: selectedOptions || item.selectedOptions,
              }
            : item,
        );
      }
      return [
        ...prev,
        {
          product,
          quantity: 1,
          variationId,
          selectedOptions,
          unitPrice,
        },
      ];
    });
  };

  const removeFromCart = (productId: string, variationId?: string | null) => {
    setCart((prev) =>
      prev.filter((item) => {
        if (item.product.id !== productId) return true;
        if (variationId === undefined) return false;
        return (item.variationId || null) !== (variationId || null);
      }),
    );
  };

  const clearCart = () => setCart([]);

  // SEO & Google Account Operations
  const updateStoreSEOConfig = (storeId: string, updates: Partial<StoreSEOConfig>) => {
    setSeoConfigs(prev => {
      const existing = prev[storeId] || currentSEOConfig;
      return {
        ...prev,
        [storeId]: { ...existing, ...updates }
      };
    });

    if (dataSourceRef.current === 'api') {
      void tenantApi
        .updateSeo(storeId, updates)
        .then((seo) => {
          setSeoConfigs((prev) => ({ ...prev, [storeId]: { ...prev[storeId], ...seo } }));
          bumpCacheTag(storeTag(storeId, 'seo'));
          void revalidateResource(storeId, 'seo');
        })
        .catch((err) => {
          setApiError(err instanceof Error ? err.message : 'Update SEO failed');
        });
    }
  };

  const prefetchStoreHealthBundle = useCallback(async (storeId: string) => {
    if (!storeId || !isApiEnabled()) return;
    const settled = await Promise.allSettled([
      tenantApi.fetchSeo(storeId),
      tenantApi.fetchShipping(storeId),
      tenantApi.fetchShippingMethods(storeId),
      tenantApi.fetchPaymentGateways(storeId),
      tenantApi.fetchCouriers(storeId),
    ]);
    const [seoS, shipS, methodsS, payS, courS] = settled;
    if (seoS.status === 'fulfilled' && seoS.value) {
      setSeoConfigs((prev) => ({ ...prev, [storeId]: seoS.value }));
    }
    if (shipS.status === 'fulfilled' && Array.isArray(shipS.value)) {
      setShippingMap((prev) => ({ ...prev, [storeId]: shipS.value }));
    }
    if (methodsS.status === 'fulfilled' && Array.isArray(methodsS.value)) {
      setShippingMethodsMap((prev) => ({ ...prev, [storeId]: methodsS.value }));
    }
    if (payS.status === 'fulfilled' && Array.isArray(payS.value)) {
      setPaymentGatewaysMap((prev) => ({ ...prev, [storeId]: payS.value }));
    }
    if (courS.status === 'fulfilled' && Array.isArray(courS.value)) {
      setCouriersMap((prev) => ({ ...prev, [storeId]: courS.value }));
    }
    setCacheEpoch((n) => n + 1);
  }, []);

  const ensureStoreRestData = useCallback(
    async (storeId?: string) => {
      const sid = String(storeId || activeStoreIdRef.current || '').trim();
      if (!sid || !API_MODE) return;
      await loadStoreScopedData(sid, { tier: 'rest' }).catch(() => undefined);
    },
    [loadStoreScopedData],
  );

  const connectGoogleAccount = (storeId: string, email: string) => {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean.includes('@') || clean === 'admin@google.com') return;
    setSeoConfigs(prev => {
      const existing = prev[storeId] || currentSEOConfig;
      return {
        ...prev,
        [storeId]: {
          ...existing,
          googleAccountEmail: clean,
          googleConnected: false,
          searchConsoleConnected: false,
          indexingApiEnabled: false,
        }
      };
    });

    addActivity({
      title: 'Google account saved',
      subtitle: `${clean} saved for ${activeStore.name}`,
      type: 'payment',
    });
  };

  const disconnectGoogleAccount = (storeId: string) => {
    setSeoConfigs(prev => {
      const existing = prev[storeId] || currentSEOConfig;
      return {
        ...prev,
        [storeId]: {
          ...existing,
          googleConnected: false,
          googleAccountEmail: null,
          connectedAt: null,
          searchConsoleConnected: false,
          indexingApiEnabled: false,
          totalSearchClicks: 0,
          totalSearchImpressions: 0,
          avgCtr: 0,
          avgPosition: 0,
          indexedUrlsCount: 0,
          topQueries: [],
        }
      };
    });
    // Clear server-held tokens per store_id (zero-mock — no local-only disconnect).
    if (dataSourceRef.current === 'api' && storeId) {
      void tenantApi.disconnectGoogleAccountApi(storeId).catch((err) => {
        setApiError(err instanceof Error ? err.message : 'Google disconnect failed');
      });
    }
  };

  const submitUrlToGoogleIndexing = async (
    storeId: string,
    url: string,
  ): Promise<{ ok: boolean; message?: string }> => {
    const submittedAt = new Date().toISOString();
    const patchLocal = (status: 'indexed' | 'pending' | 'crawling' | 'failed') => {
      setSeoConfigs((prev) => {
        const existing = prev[storeId] || currentSEOConfig;
        const newEntry = { url, submittedAt, status };
        return {
          ...prev,
          [storeId]: {
            ...existing,
            lastIndexingPing: submittedAt,
            submittedUrls: [newEntry, ...existing.submittedUrls.filter((u) => u.url !== url)],
          },
        };
      });
    };

    patchLocal('crawling');

    if (dataSourceRef.current !== 'api' || !storeId) {
      patchLocal('failed');
      return { ok: false, message: 'Live API required for Google Indexing' };
    }

    try {
      const res = await tenantApi.requestGoogleIndexing(storeId, url);
      const ok = Boolean(res?.ok);
      patchLocal(ok ? 'indexed' : 'failed');
      if (ok) {
        addActivity({
          title: 'Google Indexing API',
          subtitle: `Indexing accepted for ${url}`,
          type: 'product',
        });
      }
      return { ok, message: res?.message || (ok ? undefined : 'Indexing failed') };
    } catch (err) {
      patchLocal('failed');
      const message = err instanceof Error ? err.message : 'Indexing request failed';
      setApiError(message);
      return { ok: false, message };
    }
  };

  // Central Media Library Operations
  const addMediaAsset = (
    asset: Omit<MediaAsset, 'id' | 'storeId' | 'uploadDate' | 'updatedAt' | 'version'>,
    targetStoreId?: string,
  ): MediaAsset => {
    const storeId = targetStoreId || activeStoreId;
    const now = new Date().toISOString();
    const newId = `med-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const fullAsset: MediaAsset = {
      ...asset,
      id: newId,
      storeId,
      uploadDate: now,
      updatedAt: now,
      version: 1,
      processingStatus: asset.processingStatus || 'ready',
      optimizationStatus: asset.optimizationStatus || 'optimized',
    };

    setMediaMap((prev) => {
      const existing = prev[storeId] && prev[storeId].length > 0 
        ? prev[storeId] 
        : (INITIAL_MEDIA[storeId] || []);
      return {
        ...prev,
        [storeId]: [fullAsset, ...existing],
      };
    });

    bumpCacheTag(storeTag(storeId, 'media' as any));
    addActivity({
      title: 'Media asset added',
      subtitle: `${fullAsset.fileName} uploaded to store library`,
      type: 'product',
    });

    // Never POST huge blob:/data: previews to Hostinger — that is what times out
    // and then wipes the live wallpaper. Real files go through uploadMediaFile.
    const previewUrl = String(fullAsset.originalUrl || '');
    const isLocalPreview =
      previewUrl.startsWith('blob:') || previewUrl.startsWith('data:image/');
    const alreadyUploaded = Boolean(
      (fullAsset.metadata as { serverId?: string } | undefined)?.serverId,
    );
    if (isApiEnabled() && !isLocalPreview && !alreadyUploaded) {
      tenantApi.createMedia(storeId, fullAsset).catch((err) => {
        console.warn('API createMedia sync failed:', err);
      });
    }

    return fullAsset;
  };

  const updateMediaAsset = (
    id: string,
    patch: Partial<MediaAsset>,
    targetStoreId?: string,
  ) => {
    const storeId = targetStoreId || activeStoreId;
    const now = new Date().toISOString();
    setMediaMap((prev) => ({
      ...prev,
      [storeId]: (prev[storeId] || []).map((m) =>
        m.id === id ? { ...m, ...patch, updatedAt: now } : m,
      ),
    }));
    bumpCacheTag(storeTag(storeId, 'media' as any));

    if (isApiEnabled()) {
      const apiBody: {
        file_name?: string;
        alt?: string;
        caption?: string;
        folder?: string;
      } = {};
      if (patch.fileName !== undefined) apiBody.file_name = patch.fileName;
      if (patch.title !== undefined) apiBody.file_name = patch.title;
      if (patch.altText !== undefined) apiBody.alt = patch.altText;
      if (patch.caption !== undefined) apiBody.caption = patch.caption;
      if (patch.folder !== undefined) apiBody.folder = patch.folder;
      if (Object.keys(apiBody).length > 0) {
        void tenantApi.updateMedia(storeId, id, apiBody).catch((err) => {
          console.warn('API updateMedia sync failed:', err);
        });
      }
    }
  };

  const deleteMediaAsset = (id: string, targetStoreId?: string): boolean => {
    const storeId = targetStoreId || activeStoreId;
    setMediaMap((prev) => ({
      ...prev,
      [storeId]: (prev[storeId] || []).filter((m) => m.id !== id),
    }));
    bumpCacheTag(storeTag(storeId, 'media' as any));

    if (isApiEnabled()) {
      tenantApi.deleteMedia(storeId, id).catch((err) => {
        console.warn('API deleteMedia sync failed:', err);
      });
    }

    return true;
  };

  const replaceMediaAsset = (
    id: string,
    newFile: {
      url: string;
      fileName?: string;
      fileSize?: number;
      width?: number;
      height?: number;
      mimeType?: string;
      fileType?: MediaType;
      optimizedUrl?: string;
      webpUrl?: string;
      thumbnailUrl?: string;
      posterUrl?: string;
    },
    targetStoreId?: string,
  ) => {
    const storeId = targetStoreId || activeStoreId;
    const now = new Date().toISOString();
    const existing = (mediaMap[storeId] || []).find((m) => m.id === id);
    if (!existing) return;

    const oldUrl = existing.originalUrl;
    const oldOptUrl = existing.optimizedUrl;
    const oldWebpUrl = existing.webpUrl;
    const newVersion = (existing.version || 1) + 1;
    const updatedUrl = newFile.url;

    // Update Media Library record
    setMediaMap((prev) => ({
      ...prev,
      [storeId]: (prev[storeId] || []).map((m) => {
        if (m.id !== id) return m;
        return {
          ...m,
          fileName: newFile.fileName || m.fileName,
          originalUrl: updatedUrl,
          optimizedUrl: newFile.optimizedUrl || updatedUrl,
          webpUrl: newFile.webpUrl || updatedUrl,
          thumbnailUrl: newFile.thumbnailUrl || newFile.webpUrl || updatedUrl,
          posterUrl: newFile.posterUrl || m.posterUrl,
          fileSize: newFile.fileSize ?? m.fileSize,
          width: newFile.width ?? m.width,
          height: newFile.height ?? m.height,
          mimeType: newFile.mimeType || m.mimeType,
          fileType: newFile.fileType || m.fileType,
          updatedAt: now,
          version: newVersion,
          optimizationStatus: 'optimized',
          processingStatus: 'ready',
        };
      }),
    }));

    // Cascade update to products if this old media URL was used
    setProductsMap((prev) => {
      const prods = prev[storeId] || [];
      const updated = prods.map((p) => {
        let changed = false;
        let img = p.image;
        if (img === oldUrl || (oldOptUrl && img === oldOptUrl) || (oldWebpUrl && img === oldWebpUrl)) {
          img = updatedUrl;
          changed = true;
        }
        let gallery = p.galleryUrls || [];
        if (gallery.some((u) => u === oldUrl || (oldOptUrl && u === oldOptUrl) || (oldWebpUrl && u === oldWebpUrl))) {
          gallery = gallery.map((u) =>
            u === oldUrl || (oldOptUrl && u === oldOptUrl) || (oldWebpUrl && u === oldWebpUrl)
              ? updatedUrl
              : u,
          );
          changed = true;
        }
        return changed ? { ...p, image: img, galleryUrls: gallery } : p;
      });
      return { ...prev, [storeId]: updated };
    });

    bumpCacheTag(storeTag(storeId, 'media' as any));
    bumpCacheTag(storeTag(storeId, 'products'));
    addActivity({
      title: 'Media asset replaced',
      subtitle: `${existing.fileName} updated with cache-busted zero stale version v${newVersion}`,
      type: 'product',
    });

    if (isApiEnabled()) {
      tenantApi.replaceMedia(storeId, id, newFile).catch((err) => {
        console.warn('API replaceMedia sync failed:', err);
      });
    }
  };

  const getMediaUsages = (mediaIdOrUrl: string, targetStoreId?: string): MediaUsage[] => {
    const storeId = targetStoreId || activeStoreId;
    const usages: MediaUsage[] = [];
    const media = (mediaMap[storeId] || []).find(
      (m) =>
        m.id === mediaIdOrUrl ||
        m.originalUrl === mediaIdOrUrl ||
        m.optimizedUrl === mediaIdOrUrl ||
        m.webpUrl === mediaIdOrUrl,
    );

    const matchUrls = new Set<string>();
    if (media) {
      if (media.originalUrl) matchUrls.add(media.originalUrl);
      if (media.optimizedUrl) matchUrls.add(media.optimizedUrl);
      if (media.webpUrl) matchUrls.add(media.webpUrl);
      if (media.thumbnailUrl) matchUrls.add(media.thumbnailUrl);
    }
    matchUrls.add(mediaIdOrUrl);

    // 1. Check Products
    const prods = productsMap[storeId] || [];
    prods.forEach((prod) => {
      if (matchUrls.has(prod.image) || (prod.imageUrl && matchUrls.has(prod.imageUrl))) {
        usages.push({
          id: `usage-prod-img-${prod.id}`,
          type: 'product_image',
          label: `Product Main Image: ${prod.name}`,
          referenceId: prod.id,
          referenceName: prod.name,
          previewThumb: (prod.image || prod.imageUrl) || undefined,
        });
      }
      if (
        prod.galleryUrls?.some((u) => matchUrls.has(u)) ||
        prod.images?.some((u) => matchUrls.has(u)) ||
        (prod as any).gallery?.some((u: string) => matchUrls.has(u))
      ) {
        usages.push({
          id: `usage-prod-gal-${prod.id}`,
          type: 'product_gallery',
          label: `Product Gallery: ${prod.name}`,
          referenceId: prod.id,
          referenceName: prod.name,
          previewThumb: (prod.image || prod.imageUrl) || undefined,
        });
      }
      if (prod.colors?.some((c) => matchUrls.has(c.image))) {
        usages.push({
          id: `usage-prod-col-${prod.id}`,
          type: 'product_variant',
          label: `Product Color Variant: ${prod.name}`,
          referenceId: prod.id,
          referenceName: prod.name,
          previewThumb: (prod.image || prod.imageUrl) || undefined,
        });
      }
      if (prod.variations?.some((v) => v.imageUrl && matchUrls.has(v.imageUrl))) {
        usages.push({
          id: `usage-prod-var-${prod.id}`,
          type: 'product_variant',
          label: `Product Variation: ${prod.name}`,
          referenceId: prod.id,
          referenceName: prod.name,
          previewThumb: (prod.image || prod.imageUrl) || undefined,
        });
      }
    });

    // 2. Check Store branding
    const store = stores.find((s) => s.id === storeId);
    if (store && matchUrls.has(store.logo)) {
      usages.push({
        id: `usage-store-logo-${store.id}`,
        type: 'store_logo',
        label: `Store Logo: ${store.name}`,
        referenceId: store.id,
        referenceName: store.name,
        previewThumb: store.logo,
      });
    }

    // 3. Check Seeded banners/brand usages
    if (media?.folder === 'banners' || media?.tags?.includes('banner')) {
      usages.push({
        id: `usage-banner-${media.id}`,
        type: 'banner',
        label: `Homepage Promotional Banner: ${media.title || media.fileName}`,
        referenceName: 'Store Theme Banners',
        previewThumb: media.thumbnailUrl || media.originalUrl,
      });
    }
    if (media?.folder === 'branding' && media?.tags?.includes('brand')) {
      usages.push({
        id: `usage-brand-${media.id}`,
        type: 'brand_logo',
        label: `Brand Partner Logo: ${media.title || media.fileName}`,
        referenceName: 'Store Brands',
        previewThumb: media.thumbnailUrl || media.originalUrl,
      });
    }

    return usages;
  };

  const syncProductImagesToMedia = useCallback(
    (targetStoreId?: string): number => {
      const storeId = targetStoreId || activeStoreId;
      const storeProducts = productsMap[storeId] || (API_MODE ? [] : INITIAL_PRODUCTS[storeId] || []);
      const storeObj = stores.find((s) => s.id === storeId);
      let countAdded = 0;

      setMediaMap((prev) => {
        const currentList = prev[storeId] || INITIAL_MEDIA[storeId] || [];
        const merged = syncCatalogImagesToMediaAssets(
          storeId,
          storeProducts,
          currentList,
          storeObj?.logo,
          storeObj?.name || storeObj?.nameAr
        );
        countAdded = merged.length - currentList.length;
        return {
          ...prev,
          [storeId]: merged,
        };
      });

      bumpCacheTag(storeTag(storeId, 'media' as any));
      return countAdded;
    },
    [activeStoreId, productsMap, stores],
  );

  const contextValue: TenantContextType = {
    dataSource,
    apiReady,
    apiError,
    cacheEpoch,
    softRefreshTenantData,
    revalidateResource,
    loadMoreCatalog,
    mode,
        setMode: setModeSafe,
        canAccessMaster,
        activeStoreId,
        activeStore,
        setActiveStoreId,
        switchToStore,
        switchToMaster,
        stores,
        createNewStore,
        toggleMasterGrant,
        toggleAppearanceCustomize,
        toggleStoreStatus,
        updateStorePlan,
        updateCanvaTemplatesPerCategory,
        updateStoreLanguages,
        updateStoreOwnerEmail,
        deleteStore,
        platformMetrics,
        recentActivities: activities,
        addActivity,
        domains,
        resolvedDomain,
        simulateDomain,
        activateDomain,
        toggleDomainSsl,
        addDomainRequest,
        approveDomainPurchaseRequest,
        completeDomainPurchaseAfterApproval,
        connectHostingerToStore,
        verifyDomainDns,
        deployStoreLive,
        setStoreDomainMode,
        requestCustomDomainHosting,
        auditLogs,
        addAuditLog,
        updates,
        toggleStoreUpdate,
        approveUpdate,
        rollbackUpdate,
        themes,
        allStoreThemes,
        storeActiveTheme,
        storeActiveHomepage,
        setStoreTheme,
        setStoreHomepageStyle,
        createStoreTheme,
        updateStoreTheme,
        deleteStoreTheme,
        duplicateStoreTheme,
        plugins,
        storeInstalledPlugins,
        toggleStorePlugin,
        currentCustomers,
        allStoreCustomers: customersMap,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        bulkDeleteCustomers,
        bulkSetCustomerStatus,
        currentChannels,
        currentProducts,
        allProducts: productsMap,
        addProduct,
        updateProduct,
        deleteProduct,
        togglePublishProduct,
        currentOrders,
        allOrders: ordersMap,
        addOrder,
        syncOrderFromApi,
        updateOrderStatus,
        updateOrder,
        processOrderReturn,
        updateOrderCodStatus,
        deleteOrder,
        archiveOrder,
        restoreOrder,
        permanentDeleteOrder,
        currentCoupons,
        allCoupons: couponsMap,
        addCoupon,
        updateCoupon,
        deleteCoupon,
        toggleCouponStatus,
        recordCouponUsage,
        recordStoreVisit,
        currentShipping,
        allShipping: shippingMap,
        updateShippingRate,
        addShippingCity,
        deleteShippingCity,
        currentShippingMethods,
        allShippingMethods: shippingMethodsMap,
        addShippingMethod,
        updateShippingMethod,
        deleteShippingMethod,
        currentCouriers,
        allCouriers: couriersMap,
        currentShipments,
        allShipments: shipmentsMap,
        connectCourier,
        testCourier,
        syncCourier,
        createShipmentForOrder,
        updateShipmentStatus,
        currentPaymentGateways,
        allPaymentGateways: paymentGatewaysMap,
        currentPaymentTransactions,
        allPaymentTransactions: paymentTransactionsMap,
        savePaymentGatewayConfig,
        testPaymentGatewayConfig,
        verifyOrderPayment,
        refundPaymentOrder,
        blogs,
        registerNewClient,
        cart,
        addToCart,
        removeFromCart,
        clearCart,
        seoConfigs,
        currentSEOConfig,
        updateStoreSEOConfig,
        prefetchStoreHealthBundle,
        ensureStoreRestData,
        connectGoogleAccount,
        disconnectGoogleAccount,
        submitUrlToGoogleIndexing,
        currentMedia,
        allMedia: mediaMap,
        addMediaAsset,
        updateMediaAsset,
        deleteMediaAsset,
        replaceMediaAsset,
        getMediaUsages,
        syncProductImagesToMedia,
        showArchDrawer,
        setShowArchDrawer,
        searchQuery,
        setSearchQuery,
    notificationCount,
  };

  if (typeof window !== 'undefined') {
    (window as any).__unityteck_tenant_context = contextValue;
  }

  return (
    <TenantContext.Provider value={contextValue}>
      {children}
    </TenantContext.Provider>
  );
};

export const useTenant = () => {
  const context = useContext(TenantContext);
  if (context) return context;
  if (typeof window !== 'undefined' && (window as any).__unityteck_tenant_context) {
    return (window as any).__unityteck_tenant_context as TenantContextType;
  }
  return createFallbackTenantContext();
};
