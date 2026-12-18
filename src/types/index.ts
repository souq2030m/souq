export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'manager'
  | 'support'
  | 'sales'
  | 'marketing'
  | 'seo'
  | 'content'
  | 'developer'
  | 'viewer'
  /** @deprecated Phase-1 aliases — normalize via auth/roles */
  | 'master_admin'
  | 'store_manager'
  | 'store_staff';

export type PlanType = 'free' | 'paid' | 'starter' | 'pro' | 'premium' | 'custom';

export interface StoreLanguagesConfig {
  english: boolean;
  arabic: boolean;
}

export interface Store {
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  slug: string;
  category: string;
  categoryAr?: string;
  categoryEn?: string;
  owner: string;
  ownerAr?: string;
  ownerEn?: string;
  ownerEmail: string;
  /** Master SuperAdmin: when false, store login OTP/Clerk is blocked (MySQL). Default true. */
  loginEmailActive?: boolean;
  plan: PlanType;
  masterGrantedPro: boolean;
  /**
   * Master-only: when false, store Appearance stays Holst defaults
   * (colors, fonts, round borders, chrome). Master must enable to allow changes.
   */
  appearanceCustomize?: boolean;
  /** Master override: Free unlocks N templates per Canva category (null = plan default 5). Pro ignores. */
  canvaTemplatesPerCategory?: number | null;
  /** Operational lifecycle — not the same as login_email_active or subscription_status. */
  status: 'active' | 'pending' | 'suspended' | 'maintenance';
  productsCount: number;
  ordersCount: number;
  revenue: number;
  visitorsCount: number;
  lastActivity: string;
  logo: string;
  favicon?: string;
  accentColor: string;
  dbIsolation: 'shared_store_id' | 'dedicated_mysql';
  createdAt: string;
  /** Language Availability Configuration (Controlled by Super Admin) */
  languages?: StoreLanguagesConfig;
  /** Phase 2.5 — store defaults from onboarding */
  currency?: 'SAR';
  locale?: 'en' | 'ar';
  textDirection?: 'ltr' | 'rtl';
  timezone?: string;
  /** Shared Hosting & Domain Flow (Strict Shared Hosting Only) */
  hosting_id?: string;
  domain?: string;
  database_id?: string;
  ssl_status?: 'active' | 'issuing' | 'expired' | 'pending';
  deployment_status?: 'live' | 'deploying' | 'pending' | 'failed';
  subscription_status?: 'active' | 'trial' | 'grace' | 'cancelled' | 'pending';
  demo_domain?: string;
  custom_domain?: string;
  hostinger_status?: 'not_connected' | 'connected' | 'provisioning' | 'active';
  dns_status?: 'unverified' | 'pending' | 'verified';
  contactPhone?: string;
  phone?: string;
  email?: string;
  city?: string;
  country?: string;
  taxNumber?: string;
  crNumber?: string;
  /** Linked local workspace directory path */
  workspacePath?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  slug?: string;
  image?: string;
  imageUrl?: string;
  itemCount?: number;
  productCount?: number;
  description?: string;
  icon?: string;
}

export type CustomerStatus = 'VIP' | 'Active' | 'New' | 'Inactive' | 'Cancelled';

export type CustomerSource =
  | 'Instagram'
  | 'Google Ads'
  | 'WhatsApp'
  | 'Facebook'
  | 'Snapchat'
  | 'Direct'
  | 'TikTok'
  | 'Referral'
  | 'Google'
  | 'Website'
  | 'X'
  | 'Telegram'
  | 'YouTube'
  | 'Organic Search'
  | 'Other';

export interface Customer {
  id: string;
  storeId: string;
  name: string;
  nameAr?: string;
  phone: string;
  email: string;
  avatar?: string;
  status: CustomerStatus;
  city: string;
  cityAr?: string;
  country: string;
  gender: 'Male' | 'Female' | 'Other';
  source: CustomerSource;
  /** Built-in (VIP/Regular/Wholesale) or merchant-defined custom group name */
  group: string;
  totalOrders: number;
  totalSpending: number;
  avgOrderValue: number;
  registeredDate: string;
  lastOrderDate: string;
  firstName?: string;
  lastName?: string;
  state?: string;
  stateAr?: string;
  dob?: string;
  language?: string;
  tags?: string[];
  marketingEmails?: boolean;
  whatsappMessages?: boolean;
  smsNotifications?: boolean;
  loyaltyPoints?: number;
  cashbackBalance?: number;
  availableCoupons?: number;
  expiringSoonCount?: number;
  aiInsights?: string[];
  lastLogin?: string;
  wishlistItems?: { id: string; name?: string; nameAr?: string }[];
  rewards?: { id: string; title?: string; titleAr?: string; points?: number }[];
  walletBalance?: number;
}

export type CustomerWalletTransaction = {
  id: string | number;
  storeId: string;
  customerId: string;
  type: 'add' | 'deduct';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reason?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  notifyChannel?: string | null;
  resetLoyalty: boolean;
  createdAt: string;
};

export interface ChannelPerformance {
  id: string;
  storeId: string;
  channelName: string;
  channelType: 'Paid Search' | 'Organic' | 'Social Media' | 'Direct' | 'Referral' | 'AI Traffic';
  icon: string;
  visits: number;
  addToCart: number;
  completedOrders: number;
  conversionRate: number; // percentage e.g. 4.4
  revenue: number; // SAR
  roas: number | null; // e.g. 4.5 or null for organic
  trendSparkline: number[];
  trendChange: number; // percentage e.g. +12 or -4
}

export interface Product {
  id: string;
  storeId: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  sku: string;
  category: string;
  categoryAr?: string;
  categoryEn?: string;
  price: number;
  originalPrice?: number | null;
  discountedPrice?: number | null;
  costPrice?: number | null;
  taxRate?: number;
  /** Shipping weight in kilograms (premium kg-wise delivery) */
  weightKg?: number | null;
  /** Per-product shipping override: store_default | own_delivery | shipping_company */
  shippingMode?: 'store_default' | 'own_delivery' | 'shipping_company' | null;
  shippingMethodId?: string | null;
  deliveryFee?: number | null;
  estimatedDeliveryText?: string | null;
  requiresOwnDriver?: boolean;
  allowOwnDelivery?: boolean;
  allowShippingCompany?: boolean;
  shippingRateMode?: 'fixed' | 'per_kg' | 'per_km' | 'zone' | null;
  shippingPerKgRate?: number | null;
  shippingPerKmRate?: number | null;
  shippingPaymentOptions?: Array<'cod' | 'online' | 'bank_transfer'> | null;
  stock: number;
  status: 'published' | 'draft' | 'archived';
  isActive?: boolean;
  isStale: boolean;
  publishedAt: string;
  /** Future publish time when status is draft (scheduled visibility). */
  scheduledPublishAt?: string | null;
  image: string;
  imageVersion?: string | null;
  galleryUrls?: string[];
  images?: string[];
  additionalImages?: string[];
  videoUrl?: string | null;
  tags?: string[];
  description?: string | null;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  subtitle?: string | null;
  subtitleAr?: string | null;
  /** Google Product Category taxonomy path / ID */
  googleTaxonomy?: string | null;
  /** Multi-category assignment (primary remains `category`) */
  categories?: string[];
  /** Sales channels from central productChannels registry */
  salesChannels?: string[];
  /** Discount schedule (ISO date strings) */
  discountStartAt?: string | null;
  discountEndAt?: string | null;
  /** Merchant sale price before the selected discount type is applied. */
  salePrice?: number | null;
  discountType?: 'percentage' | 'fixed_amount' | 'fixed_price' | 'quantity_offer' | null;
  discountPercent?: number | null;
  discountAmount?: number | null;
  discountFixedPrice?: number | null;
  discountBuyQty?: number | null;
  discountGetQty?: number | null;
  discountGetReward?: 'free' | 'amount' | 'percent' | null;
  /** Promotional badge custom text + icon key when badge === 'promo' */
  badgeText?: string | null;
  badgeIcon?: string | null;
  /** Homepage / collection featuring (independent of badge ribbon) */
  isFeatured?: boolean;
  productType?: string;
  /** HiBrew grouped parent → independent child products (coffee-only). */
  isGrouped?: boolean;
  /** False for grouped parents (not sold). Defaults true when omitted. */
  purchasable?: boolean;
  /** Children attached to a grouped parent (from API `group_children`). */
  groupChildren?: Product[];
  /** Optional switcher thumb when this row is a group member. */
  selectorImageUrl?: string | null;
  weight?: string | number | null;
  type?: string;
  rating?: number;
  reviewsCount?: number;
  brand?: string;
  countryOfOrigin?: string;
  requiresShipping?: boolean;
  trackInventory?: boolean;
  salesCount?: number;
  customUrl?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string | null;
  /** Dynamic color options with authentic seat photos (default: 3 colors per product) */
  colors?: ProductColorOption[];
  imageUrl?: string | null;
  badge?: string;
  badgeEn?: string;
  variations?: ProductVariation[];
  /** Specifications & Model Comparison Infographic Image (Per-Product) */
  specComparisonImage?: string;
  specComparisonImageAr?: string;
  lowStockAlert?: number;
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock' | string;
  shippingClass?: string;
  dimensions?: { length?: number; width?: number; height?: number } | string;
  customFields?: ProductCustomField[];
  productOptions?: ProductOptionDefinition[];
  conditionalRules?: ProductConditionalRuleDefinition[] | any;
  conditionalRule?: ProductConditionalRuleDefinition | null | any;
  storageOptions?: any[];
  specs?: any[];
}

export type ProductCustomFieldType =
  | 'Short Text'
  | 'Long Text'
  | 'Number'
  | 'Single Choice'
  | 'Single Choice Image'
  | 'Single Choice Color'
  | 'Multiple Choice'
  | 'Multiple Choice Image'
  | 'Multiple Choice Color'
  | 'Image Upload'
  | 'Date'
  | 'Time'
  | 'Date and Time'
  | 'Location'
  | 'File Upload'
  | 'Color Selector'
  | 'Size Selector'
  | 'Divider'
  | string;

export interface ProductCustomFieldCondition {
  fieldId: string;
  operator: string;
  value?: string;
}

/** Choice option for purchase custom fields (Honor-style offer rows). */
export interface ProductCustomFieldOptionItem {
  label: string;
  labelAr?: string;
  imageUrl?: string;
  price?: number;
  compareAtPrice?: number;
}

export interface ProductCustomField {
  id: string;
  name: string;
  nameAr?: string;
  /** Optional merchant instructions shown to the customer */
  description?: string;
  /** Arabic merchant instructions (buy page / AR chrome) */
  descriptionAr?: string;
  /** Learn-more block: this product's own image */
  imageUrl?: string;
  /** Learn-more block: this product's own video */
  videoUrl?: string;
  contentEn?: string;
  contentAr?: string;
  /** Hidden blocks stay saved and stay off the storefront */
  hidden?: boolean;
  type?: ProductCustomFieldType;
  required?: boolean;
  /** Legacy single-rule string (kept for backward compatibility) */
  conditionalRule?: string;
  /** Structured visibility rules */
  conditions?: ProductCustomFieldCondition[];
  conditionJoin?: 'AND' | 'OR';
  extraPrice?: number;
  /** Plain labels or rich items with image / price for storefront cards */
  options?: Array<string | ProductCustomFieldOptionItem>;
  value?: string;
}

export interface ProductOptionValueItem {
  id: string;
  label: string;
  labelAr?: string;
  colorHex?: string;
  imageUrl?: string;
  videoUrl?: string;
  selected?: boolean;
  /** Extra MRP added to the product price. Empty means no extra. */
  price?: number | null;
  /** Extra selling price. Empty means the MRP extra is the selling extra. */
  salePrice?: number | null;
  stock?: number | null;
  sku?: string;
  weight?: number | null;
  weightUnit?: 'kg' | 'g' | string | null;
}

export interface ProductOptionDefinition {
  id: string;
  name: string;
  nameAr?: string;
  type?: 'color' | 'select' | 'text' | 'image' | string;
  /** Storefront visibility. Hidden options stay in the variant matrix. */
  visible?: boolean;
  values: string[] | ProductOptionValueItem[];
}

export interface ProductConditionalRuleDefinition {
  id: string;
  optionName: string;
  operator: string;
  value: string;
  action: 'show' | 'hide';
  targetFieldNames: string[];
}

export interface ProductColorOption {
  id: string;
  nameAr: string;
  nameEn: string;
  hex: string;
  image: string;
  borderClass?: string;
}

/** Per-product variant: size/color/weight/material/custom + price/SKU/stock/image */
export interface ProductVariation {
  id: string;
  storeId: string;
  productId: string;
  sku: string;
  barcode?: string | null;
  options: Record<string, string>;
  /** Selling price paid by the customer for this variant */
  price: number | null;
  /** MRP / compare-at price. Discount is the gap when this is higher than price. */
  compareAtPrice?: number | null;
  stock: number;
  weight?: number | null;
  weightUnit?: 'kg' | 'g' | 'lb' | string | null;
  lowStockAlert?: number | null;
  unlimitedStock?: boolean;
  imageUrl: string | null;
  isActive: boolean;
}

/** Store-scoped category / subcategory */
export interface StoreCategory {
  id: string;
  storeId: string;
  parentId: string | null;
  name: string;
  nameAr: string | null;
  slug: string;
  imageUrl: string | null;
  sortOrder: number;
  /** Arabic SEO title (legacy DB `meta_title` when bilingual columns are absent). */
  metaTitle: string | null;
  metaDescription: string | null;
  /** Optional English SEO title for locale-isolated UI without a DB migration. */
  metaTitleEn?: string | null;
  metaDescriptionEn?: string | null;
  isActive: boolean;
}

/** Same catalog as product custom fields (+ legacy category keys still readable). */
export type CategoryFieldType =
  | 'Short Text'
  | 'Long Text'
  | 'Number'
  | 'Single Choice'
  | 'Single Choice Image'
  | 'Single Choice Color'
  | 'Multiple Choice'
  | 'Multiple Choice Image'
  | 'Multiple Choice Color'
  | 'Image Upload'
  | 'File Upload'
  | 'Date'
  | 'Time'
  | 'Date and Time'
  | 'Location'
  | 'Color Selector'
  | 'Size Selector'
  | 'Divider'
  | 'Content'
  /** Legacy category field keys (normalized on read/save). */
  | 'text'
  | 'number'
  | 'select'
  | 'boolean'
  | 'url';

export interface CategoryFieldDefinition {
  id: string;
  storeId: string;
  categoryId: string | null;
  nameEn: string;
  nameAr: string | null;
  fieldType: CategoryFieldType;
  /** Rich choice rows (same shape as product custom fields) or legacy string labels. */
  options: Array<string | ProductCustomFieldOptionItem> | null;
  description?: string | null;
  required?: boolean;
  extraPrice?: number;
  contentEn?: string | null;
  contentAr?: string | null;
  conditions?: ProductCustomFieldCondition[] | null;
  conditionJoin?: 'AND' | 'OR' | null;
  conditionalRule?: string | null;
  sort: number;
  active: boolean;
}

export type OrderStatus =
  | 'draft'
  | 'deleted'
  | 'pending'
  | 'partially_paid'
  | 'pending_review'
  | 'approved'
  | 'processing'
  | 'preparing'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'completed'
  | 'cancellation_requested'
  | 'cancelled'
  | 'returned'
  | 'return_in_progress'
  | 'rfq'
  | 'refunded';

export type OrderSource =
  | 'Instagram'
  | 'Google Ads'
  | 'Direct'
  | 'Website'
  | 'TikTok'
  | 'Snapchat'
  | 'Organic Search'
  | 'AI Assistant'
  | 'Referral'
  | 'WhatsApp'
  | 'Facebook'
  | 'X'
  | 'Telegram'
  | 'YouTube'
  | 'Other'
  | string;

export type PaymentMethod =
  | 'mada'
  | 'Apple Pay'
  | 'Credit Card'
  | 'stc pay'
  | 'Visa'
  | 'Cash on Delivery'
  | 'Mada'
  | 'Visa/MC'
  | 'COD'
  | 'Tabby'
  | 'Tamara'
  | 'PayPal'
  | 'Google Pay'
  | 'Samsung Pay'
  | 'Customer Wallet'
  | 'MIS Pay'
  | 'Madfoat'
  | 'Bank Transfer'
  | 'Emkan'
  | 'bank_transfer'
  | string;

export type DeliveryMode = 'own_delivery' | 'shipping_company';
export type PaymentPlan = 'full' | 'partial' | 'installment';

export interface OrderItemDetail {
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  sku: string;
  price: number;
  quantity: number;
  total: number;
  image?: string;
  productId?: string;
  variationId?: string | null;
  /** Customer-chosen options / custom fields at checkout (store-isolated snapshot). */
  selectedOptions?: Record<string, string | number | boolean | string[]> | null;
  brand?: string | null;
  category?: string | null;
}

export type CodStatus = 'not_cod' | 'pending_collection' | 'collected_by_courier' | 'remitted_to_bank' | 'failed_collection';

export type ReturnReason =
  | 'defective'
  | 'wrong_item'
  | 'customer_mind_change'
  | 'not_as_described'
  | 'size_mismatch'
  | 'late_delivery'
  | 'other';

export interface OrderReturn {
  id: string;
  storeId: string;
  orderId: string;
  returnNumber: string;
  customerName: string;
  reason: ReturnReason | string;
  reasonDetails?: string;
  status: 'requested' | 'approved' | 'rejected' | 'completed';
  refundAmount: number;
  restockInventory: boolean;
  items?: OrderItemDetail[];
  adminNotes?: string;
  requestedAt: string;
  processedAt?: string;
}

export interface OrderTimelineItem {
  id?: string;
  date: string;
  time: string;
  title: string;
  description: string;
  status: OrderStatus;
}

export interface Order {
  id: string;
  storeId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAvatar?: string;
  customerSince?: string;
  customerType?: 'Returning Customer' | 'New Customer' | 'VIP';
  itemsCount: number;
  itemsSummary?: string;
  items?: OrderItemDetail[];
  subtotal?: number;
  discountCode?: string;
  discountAmount?: number;
  shippingFee?: number;
  tax?: number;
  total: number;
  /**
   * Estimated merchandise cost for this order (Σ qty × product.cost_price).
   * Set by API on lean lists; used for Sales vs Estimated Profit (never invent margin %).
   */
  cost?: number | null;
  source: OrderSource;
  sourceDetails?: string;
  deliveryLocation: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus?:
    | 'Paid'
    | 'Pending'
    | 'Pending Payment'
    | 'Failed'
    | 'Payment Failed'
    | 'Refunded'
    | 'Partially Paid'
    | 'Partially Refunded'
    | 'Unpaid';
  transactionId?: string;
  paymentDate?: string;
  date: string;
  time?: string;
  createdAt?: string;
  shippingCompany?: string;
  shippingCompanyLogo?: string;
  trackingNumber?: string;
  shippingStatus?: 'Delivered' | 'Shipped' | 'In Transit' | 'Out for Delivery' | 'Pending';
  shippingAddress?: string;
  customerNotes?: string;
  internalNotes?: string;
  timeline?: OrderTimelineItem[];
  medium?: string;
  campaign?: string;
  utmTerm?: string;
  utmContent?: string;
  cancelReason?: string;
  cancelRequestedAt?: string;
  refundStatus?: 'none' | 'pending' | 'approved' | 'refunded' | 'rejected';
  refundAmount?: number;
  codStatus?: CodStatus;
  codCollectedAt?: string;
  codRemittedAt?: string;
  codNotes?: string;
  returnReason?: ReturnReason | string;
  returnNotes?: string;
  returnedAt?: string;
  restockedAt?: string;
  returns?: OrderReturn[];
  shippingLabelNumber?: string;
  shippingTrackingUrl?: string;
  assignedEmployee?: string;
  assignedEmployeeAvatar?: string;
  customStatusId?: string;
  isArchived?: boolean;
  archivedAt?: string;
  /** own_delivery | shipping_company — from API when set */
  deliveryMode?: DeliveryMode | string | null;
  driverId?: string | null;
  bankAccountId?: string | null;
  paymentPlan?: PaymentPlan | string | null;
  amountPaid?: number | null;
  remainingBalance?: number | null;
}

export interface ActivityItem {
  id: string;
  storeId?: string;
  title: string;
  subtitle: string;
  timeAgo: string;
  type: 'store' | 'order' | 'product' | 'customer' | 'payment' | 'promotion' | 'theme' | 'blog';
}

export interface PlatformMetrics {
  totalStores: number;
  activeStores: number;
  totalProducts: number;
  totalOrders: number;
  totalCustomers: number;
  totalRevenue: number;
  totalVisitors: number;
  totalSales: number;
  pendingOrders: number;
  activePromotions: number;
  growth: {
    stores: number;
    activeStores: number;
    products: number;
    orders: number;
    customers: number;
    revenue: number;
    visitors: number;
    sales: number;
    pendingOrders: number;
    promotions: number;
  };
}

export interface DnsRecord {
  type: 'A' | 'CNAME' | 'TXT';
  host: string;
  value: string;
  ttl?: number;
  status: 'verified' | 'pending';
}

export interface DomainRecord {
  id: string;
  storeId: string;
  domainName: string;
  sslStatus: 'active' | 'issuing' | 'expired' | 'pending';
  dnsVerified: boolean;
  hostingTier: 'Hostinger Cloud' | 'Hostinger Shared Starter' | 'Hostinger Shared Premium' | 'Hostinger Shared Business' | 'Starter Shared' | 'Premium Shared' | 'Business Shared' | 'Pro Cloud' | 'Enterprise Dedicated';
  monthlyFee: number;
  paymentReceived: boolean;
  status: 'active' | 'pending_payment' | 'dns_propagation' | 'suspended' | 'live';
  nameservers: string[];
  registeredDate: string;
  hostingId?: string;
  databaseId?: string;
  /** awaiting_master → Master must approve → approved_for_purchase → merchant may buy → then deploy live */
  deploymentStatus?: 'live' | 'deploying' | 'pending' | 'failed' | 'awaiting_master' | 'approved_for_purchase';
  hostingerPlan?: string;
  serverIp?: string;
  domainType?: 'demo' | 'custom';
  dnsRecords?: DnsRecord[];
}

export interface DomainResolutionResult {
  resolved: boolean;
  storeId?: string;
  storeSlug?: string;
  storeName?: string;
  domain: string;
  domainType?: 'custom' | 'subdomain' | 'primary' | 'demo';
  activeThemeId?: string;
  sslStatus?: 'active' | 'issuing' | 'expired' | 'pending';
  store?: Partial<Store>;
  message?: string;
}

export interface AuditLogItem {
  id: string;
  userId?: string;
  userName?: string;
  adminId?: string;
  adminName?: string;
  storeId?: string;
  action: string;
  timestamp: string;
  affectedResource?: string;
  resource?: string;
  ipAddress?: string;
  status: 'success' | 'warning' | 'failed';
  details?: string;
}

export interface UpdateRelease {
  id: string;
  version: string;
  title: string;
  type: 'core' | 'theme' | 'plugin' | 'security';
  description: string;
  releasedAt: string;
  status: 'approved' | 'staged' | 'rolled_back';
  scope: 'all_stores' | 'selected_stores';
  deployedStoreIds: string[]; // e.g. ['store-1'] vs ['store-2']
  requiresMasterApproval: boolean;
  criticalSeverity?: boolean;
}

export interface ThemeItem {
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  category: 'General' | 'Ramadan' | 'Eid' | 'Seasonal' | 'Luxury' | 'Minimal' | 'Luxury Floral' | 'Modern Tech' | 'Royal Boutique' | 'Saudi Heritage' | string;
  categoryAr?: string;
  categoryEn?: string;
  tagline: string;
  taglineAr?: string;
  taglineEn?: string;
  previewColor: string;
  /** Optional Unsplash / UI mockup thumbnail preview image */
  thumbnail?: string;
  badge?: string;
  badgeAr?: string;
  badgeEn?: string;
  homepageStyles: string[];
  /** basic = Free/Paid default pack; full = Pro premium catalog */
  tier: 'basic' | 'full';
  activeStoresCount: number;
  isDefault?: boolean;
  /** Original marketplace theme id when this row is a custom copy */
  parentThemeId?: string;
  rating: number;
  /** Isolated to specific store ID */
  storeId?: string;
}

export interface PluginItem {
  id: string;
  name: string;
  nameAr?: string;
  nameEn?: string;
  category: 'Payments' | 'Shipping' | 'Marketing' | 'Customer Support' | 'Compliance';
  categoryAr?: string;
  categoryEn?: string;
  description: string;
  descriptionAr?: string;
  descriptionEn?: string;
  icon: string;
  monthlyFee: number; // 0 for free
  isProOnly: boolean;
  rating: number;
  installedCount: number;
  provider: string;
  providerAr?: string;
  providerEn?: string;
  status: 'installed' | 'available' | 'coming_soon';
}

export interface CouponItem {
  id: string;
  storeId: string;
  code: string;
  name?: string;
  description?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderValue: number;
  usageCount: number;
  maxUsage: number;
  usageLimitPerCustomer?: number;
  status: 'active' | 'expired' | 'scheduled';
  isActive?: boolean;
  designType?: 'solid_color' | 'image_based' | 'image_only';
  startDate?: string;
  validUntil: string;
  expiryTime?: string;
  noExpiry?: boolean;
  couponColor?: string;
  backgroundStyle?: 'solid' | 'gradient' | 'image' | 'transparent';
  imageUrl?: string;
  applicableTo?: 'all' | 'categories' | 'products';
  selectedCategoryIds?: string[];
  selectedProductIds?: string[];
  allowWithOtherDiscounts?: boolean;
  showOnStore?: boolean;
  showInSpecialOffers?: boolean;
  highlightAsFeatured?: boolean;
  sendNotification?: boolean;
}

export interface ShippingZone {
  id: string;
  storeId: string;
  cityName: string;
  /** Region / province (region-wise delivery) */
  province: string;
  region?: string;
  rate: number;
  /** Extra SAR per kg above base (kg-wise delivery) */
  ratePerKg?: number;
  /** Allowed parcel weight range (kg) */
  minWeightKg?: number;
  maxWeightKg?: number;
  freeShippingAbove: number;
  estimatedDelivery: string;
  status: 'active' | 'inactive';
}

export type ShippingRate = ShippingZone;

export interface PlatformBlog {
  id: string;
  title: string;
  category: string;
  readTime: string;
  views: number;
  publishedAt: string;
  author: string;
  summary: string;
}

export interface StoreSEOConfig {
  storeId: string;
  googleConnected: boolean;
  googleAccountEmail: string | null;
  connectedAt: string | null;
  ga4MeasurementId: string; // e.g. G-XXXXXXXX
  gtmContainerId: string; // e.g. GTM-XXXXXXX
  googleAdsConversionId?: string; // e.g. AW-XXXXXXXX
  tiktokPixelId?: string; // e.g. CXXXXXXXXXXXX
  tiktokAccessToken?: string; // TikTok Conversions API (CAPI) token
  snapchatPixelId?: string; // e.g. xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
  snapchatApiToken?: string; // Snapchat Conversions API token
  searchConsoleConnected: boolean;
  searchConsoleVerificationTag: string; // e.g. google-site-verification=...
  indexingApiEnabled: boolean;
  metaTitle: string;
  metaTitleEn?: string | null;
  metaTitleAr?: string | null;
  metaDescription: string;
  metaDescriptionEn?: string | null;
  metaDescriptionAr?: string | null;
  keywords: string[];
  keywordsEn?: string | null;
  keywordsAr?: string | null;
  /** Per-store robots.txt body served at /robots.txt */
  robotsTxt?: string;
  /** Per-store llms.txt (Markdown) served at /llms.txt */
  llmsTxt?: string;
  sitemapUrl: string;
  indexedUrlsCount: number;
  totalSearchClicks: number;
  totalSearchImpressions: number;
  avgCtr: number;
  avgPosition: number;
  lastIndexingPing: string;
  submittedUrls: { url: string; submittedAt: string; status: 'indexed' | 'pending' | 'crawling' | 'failed' }[];
  topQueries: { query: string; clicks: number; impressions: number; position: number }[];
}

export type ShippingMethodType =
  | 'free'
  | 'flat_rate'
  | 'zone_based'
  | 'weight_based'
  | 'value_based'
  | 'same_day'
  | 'scheduled'
  | 'local_pickup'
  | 'cod';

export type ShippingFulfillmentMode = 'own_delivery' | 'courier';
export type ShippingRateMode = 'fixed' | 'per_kg' | 'per_km' | 'zone';
export type ShippingPaymentOption = 'cod' | 'online' | 'bank_transfer';
export type ShippingEtaType = 'same_day' | 'hours' | 'days';

export interface ShippingMethodItem {
  id: string;
  storeId: string;
  name: string;
  nameAr?: string;
  type: ShippingMethodType;
  fulfillmentMode?: ShippingFulfillmentMode;
  baseRate: number;
  perKgRate?: number;
  perKmRate?: number;
  minOrderAmount?: number;
  freeShippingThreshold?: number | null;
  estimatedDelivery: string;
  etaType?: ShippingEtaType;
  etaValue?: number | null;
  trackingEnabled?: boolean;
  isCodAllowed: boolean;
  allowOnline?: boolean;
  allowBankTransfer?: boolean;
  paymentOptions?: ShippingPaymentOption[];
  codFee?: number;
  courierCode?: string | null;
  logoUrl?: string | null;
  vehicleType?: 'bike' | 'car' | 'van' | null;
  isActive: boolean;
  sortOrder?: number;
  description?: string;
}

export type CourierProviderCode = 'spl' | 'aramex' | 'smsa' | 'dhl' | 'fedex' | 'ups';

export interface CourierConnectionItem {
  id: string;
  storeId: string;
  provider: CourierProviderCode;
  accountName: string;
  accountNumber?: string;
  maskedApiKey: string;
  isSandbox: boolean;
  isConnected: boolean;
  status: 'connected' | 'disconnected' | 'error';
  settings?: Record<string, unknown>;
  lastTestedAt?: string;
  lastSyncAt?: string;
}

export interface ShipmentItem {
  id: string;
  storeId: string;
  orderId: string;
  courierId?: string;
  provider: string;
  awbNumber: string;
  trackingNumber: string;
  labelUrl?: string;
  status: 'pending' | 'created' | 'picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'failed' | 'cancelled' | 'returned';
  shippingCost: number;
  codAmount: number;
  pickupRequestedAt?: string;
  deliveredAt?: string;
  destinationAddress?: { location?: string; city?: string };
  trackingEvents?: { time: string; status: string; description: string; location?: string }[];
}

export type PaymentGatewayProvider = 'moyasar' | 'tap' | 'hyperpay' | 'stripe' | 'paypal' | 'tabby' | 'tamara' | 'cod' | 'bank_transfer';

export interface StorefrontPaymentMethod {
  id: string;
  provider: PaymentGatewayProvider;
  name_ar: string;
  name_en: string;
  badge_ar?: string;
  badge_en?: string;
  is_enabled: boolean;
  is_instant?: boolean;
  type: 'card' | 'digital_wallet' | 'bnpl' | 'cod' | 'bank_wire' | 'bank_transfer';
  icon: 'mada' | 'apple_pay' | 'card' | 'tabby' | 'tamara' | 'cod' | 'bank_wire' | 'bank_transfer';
  installments_count?: number;
  /** Tamara / BNPL: show logo widget on product page when true */
  show_product_logo?: boolean;
}

export interface StorefrontPaymentSession {
  success: boolean;
  store_id: string;
  order_id?: string | null;
  payment_method: string;
  provider: string;
  transaction_reference: string;
  amount: number;
  currency: string;
  message?: string;
  publishable_key?: string | null;
  installments?: {
    count: number;
    per_month: number;
    schedule: { due: string; amount: number; label?: string; label_ar?: string; label_en?: string }[];
  } | null;
  checkout_ready: boolean;
  timestamp: string;
}

export interface PaymentVerifyResponse {
  verified: boolean;
  status: 'paid' | 'failed' | 'pending';
  transaction_id?: string;
  reference?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  message: string;
}

export interface PaymentGatewayItem {
  id: string;
  storeId: string;
  provider: PaymentGatewayProvider;
  title: string;
  titleAr?: string;
  isEnabled: boolean;
  isSandbox: boolean;
  publicKey?: string;
  maskedSecretKey?: string;
  supportedMethods: string[];
  /** Tamara: show installment logo on storefront product pages */
  showProductLogo?: boolean;
  transactionFeePercent: number;
  transactionFeeFixed: number;
  status: 'connected' | 'disconnected' | 'error';
  webhookUrl?: string;
  lastTestedAt?: string;
}

export interface PaymentTransactionItem {
  id: string;
  storeId: string;
  orderId?: string;
  orderNumber?: string;
  gatewayProvider: string;
  paymentMethod: string;
  transactionReference: string;
  gatewayTransactionId?: string;
  amount: number;
  currency: string;
  feeAmount: number;
  netAmount: number;
  status: 'pending' | 'authorized' | 'paid' | 'failed' | 'cancelled' | 'refunded' | 'partially_refunded';
  cardBrand?: string;
  cardLastFour?: string;
  payerName?: string;
  payerEmail?: string;
  payerPhone?: string;
  trackingNumber?: string;
  createdAt: string;
}

export interface PaymentAnalyticsReport {
  kpis: {
    total_transactions: number;
    successful_payments: number;
    failed_payments: number;
    pending_payments: number;
    refunds: number;
    total_volume: number;
    total_fees: number;
    net_volume: number;
    conversion_rate: string;
    digital_payment_percent: string;
  };
  methods_breakdown: { name: string; orders: number; sales: number; fee: number; share: string }[];
  gateways_breakdown: { name: string; orders: number; sales: number; fee: number; share: string }[];
}

export interface ShippingAnalyticsReport {
  kpis: {
    total_shipments: number;
    delivered: number;
    in_transit: number;
    pending: number;
    failed: number;
    cancelled: number;
    returned: number;
    cod_shipments: number;
    total_shipping_cost: number;
    on_time_delivery_rate: string;
    avg_delivery_time: string;
  };
  carrier_performance: { name: string; orders: number; cost: number; avgDays: string; onTime: string }[];
  zones_performance: { zone: string; orders: number; shipping_cost: number }[];
}

export interface NotificationChannelConfig {
  enabled: boolean;
  provider: string;
  sender_phone?: string;
  sender_id?: string;
  auto_notify_customer: boolean;
  auto_notify_merchant: boolean;
  connected?: boolean;
  ready?: boolean;
  verified?: boolean;
  verified_address?: string;
  verified_at?: string;
  allow_platform_mail?: boolean;
  from_address?: string;
  from_name?: string;
  smtp?: {
    host?: string;
    port?: number;
    encryption?: string;
    username?: string;
    password?: string;
    from_address?: string;
    from_name?: string;
    password_set?: boolean;
  };
}

export interface NotificationTemplateItem {
  event: string;
  name_en: string;
  name_ar: string;
  sms_template_ar: string;
  sms_template_en: string;
  whatsapp_template_ar: string;
  whatsapp_template_en: string;
  email_subject_ar?: string;
  email_subject_en?: string;
  email_body_ar?: string;
  email_body_en?: string;
}

export interface StoreNotificationSettings {
  store_id: string;
  channels: {
    whatsapp: NotificationChannelConfig;
    sms: NotificationChannelConfig;
    email?: NotificationChannelConfig;
  };
  templates: Record<string, NotificationTemplateItem>;
  merchant_alert_phones: string[];
  merchant_alert_emails?: string[];
  locale?: string;
}

export * from './media';

