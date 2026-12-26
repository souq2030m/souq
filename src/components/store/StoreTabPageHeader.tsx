import React, { useMemo } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Files,
  Package,
  Boxes,
  ShoppingCart,
  CreditCard,
  Users,
  Truck,
  Megaphone,
  Share2,
  FileText,
  Paintbrush,
  Bot,
  Sparkles,
  Palette,
  Smartphone,
  Settings,
  ShieldCheck,
  Image as ImageIcon,
  Tags,
  Award,
  Percent,
  ShoppingBag,
  Globe,
  MessageCircle,
  Mail,
  BarChart3,
  BookOpen,
  Wrench,
  Bell,
} from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { labelForNav, STORE_NAV_KEYS } from '../../i18n/nav';

type TabMeta = {
  icon: LucideIcon;
  titleEn?: string;
  titleAr?: string;
  subtitleEn: string;
  subtitleAr: string;
  /** Prefer STORE_NAV_KEYS when set */
  navId?: string;
};

const TAB_META: Record<string, TabMeta> = {
  dashboard: {
    icon: LayoutDashboard,
    navId: 'dashboard',
    subtitleEn: 'Monitor your store performance and take action.',
    subtitleAr: 'راقب أداء متجرك واتخذ الإجراءات المناسبة.',
  },
  pages: {
    icon: Files,
    navId: 'pages',
    subtitleEn: 'Manage store policies, legal pages, and public content.',
    subtitleAr: 'إدارة سياسات المتجر والصفحات القانونية والمحتوى العام.',
  },
  kyc: {
    icon: ShieldCheck,
    titleEn: 'Store verification',
    titleAr: 'توثيق المتجر',
    subtitleEn: 'Upload original KSA documents for Souq review and approval.',
    subtitleAr: 'ارفع المستندات الأصلية السعودية لمراجعة منصة سوق والاعتماد.',
  },
  products: {
    icon: Package,
    navId: 'products',
    subtitleEn: 'Manage catalog, pricing, media, and product publishing.',
    subtitleAr: 'إدارة الكتالوج والأسعار والوسائط ونشر المنتجات.',
  },
  'ai-product-import': {
    icon: Sparkles,
    navId: 'ai-product-import',
    subtitleEn: 'Import or update products from Excel with Gemini checks and error correction.',
    subtitleAr: 'استيراد أو تحديث المنتجات من إكسل مع فحص جيميناي وتصحيح الأخطاء.',
  },
  inventory: {
    icon: Boxes,
    navId: 'inventory',
    subtitleEn: 'Track stock levels, warehouses, and inventory movements.',
    subtitleAr: 'متابعة المخزون والمستودعات وحركات الجرد.',
  },
  media: {
    icon: ImageIcon,
    navId: 'media',
    subtitleEn: 'Upload and organize store images and files.',
    subtitleAr: 'رفع وتنظيم صور وملفات المتجر.',
  },
  categories: {
    icon: Tags,
    navId: 'categories',
    subtitleEn: 'Organize products into store categories.',
    subtitleAr: 'تنظيم المنتجات ضمن تصنيفات المتجر.',
  },
  brands: {
    icon: Award,
    navId: 'brands',
    subtitleEn: 'Manage product brands for your catalog.',
    subtitleAr: 'إدارة العلامات التجارية للكتالوج.',
  },
  orders: {
    icon: ShoppingCart,
    navId: 'orders',
    subtitleEn: 'Review, fulfill, and track customer orders.',
    subtitleAr: 'مراجعة وتنفيذ وتتبع طلبات العملاء.',
  },
  invoices: {
    icon: FileText,
    navId: 'invoices',
    subtitleEn: 'Invoices and store documents for this store only.',
    subtitleAr: 'الفواتير ومستندات المتجر لهذا المتجر فقط.',
  },
  appointments: {
    icon: Bell,
    titleEn: 'Appointments',
    titleAr: 'المواعيد',
    subtitleEn: 'Manage booking and appointment schedules.',
    subtitleAr: 'إدارة المواعيد والحجوزات.',
  },
  customers: {
    icon: Users,
    navId: 'customers',
    subtitleEn: 'Customer profiles, contacts, and order history.',
    subtitleAr: 'ملفات العملاء وبيانات التواصل وسجل الطلبات.',
  },
  payments: {
    icon: CreditCard,
    navId: 'payments',
    subtitleEn: 'Payment methods, gateways, settlement, and offers.',
    subtitleAr: 'طرق الدفع وبوابات الدفع والتحصيل والعروض.',
  },
  shipping: {
    icon: Truck,
    navId: 'shipping',
    subtitleEn: 'Zones, rates, couriers, and delivery methods.',
    subtitleAr: 'المناطق والأسعار وشركات الشحن وطرق التوصيل.',
  },
  marketing: {
    icon: Megaphone,
    navId: 'marketing',
    subtitleEn: 'Coupons, campaigns, loyalty, and growth tools.',
    subtitleAr: 'الكوبونات والحملات والولاء وأدوات النمو.',
  },
  coupons: {
    icon: Percent,
    navId: 'coupons',
    subtitleEn: 'Create and manage discount coupons.',
    subtitleAr: 'إنشاء وإدارة كوبونات الخصم.',
  },
  'abandoned-carts': {
    icon: ShoppingBag,
    titleEn: 'Abandoned Carts',
    titleAr: 'السلات المتروكة',
    subtitleEn: 'Recover carts that customers left without checkout.',
    subtitleAr: 'استرجاع السلات التي تركها العملاء دون إتمام الشراء.',
  },
  promotions: {
    icon: Megaphone,
    navId: 'promotions',
    subtitleEn: 'Special offers and promotional rules.',
    subtitleAr: 'العروض الخاصة وقواعد الترويج.',
  },
  campaigns: {
    icon: Megaphone,
    titleEn: 'Campaigns',
    titleAr: 'الحملات',
    subtitleEn: 'Plan and track marketing campaigns.',
    subtitleAr: 'تخطيط ومتابعة الحملات التسويقية.',
  },
  loyalty: {
    icon: Award,
    titleEn: 'Loyalty',
    titleAr: 'الولاء',
    subtitleEn: 'Points and loyalty program settings.',
    subtitleAr: 'إعدادات النقاط وبرنامج الولاء.',
  },
  whatsapp: {
    icon: MessageCircle,
    navId: 'whatsapp',
    subtitleEn: 'Messaging channels and customer conversations.',
    subtitleAr: 'قنوات التواصل ومحادثات العملاء.',
  },
  email: {
    icon: Mail,
    navId: 'email',
    subtitleEn: 'Connect store email with OTP, AI draft, merchant send.',
    subtitleAr: 'ربط بريد المتجر برمز التحقق، مسودة ذكاء، وإرسال من التاجر.',
  },
  'email-center': {
    icon: Mail,
    navId: 'email-center',
    titleEn: 'Email Center',
    titleAr: 'مركز البريد الإلكتروني',
    subtitleEn: 'Manage transactional order emails, customer communication, campaigns, and automations.',
    subtitleAr: 'إدارة رسائل الطلبات والتواصل مع العملاء والحملات التسويقية والأتمتة.',
  },
  'live-chat': {
    icon: MessageCircle,
    navId: 'live-chat',
    subtitleEn: 'Live chat inbox for store support.',
    subtitleAr: 'صندوق الدردشة المباشرة لدعم المتجر.',
  },
  social: {
    icon: Share2,
    navId: 'social',
    subtitleEn: 'Connect and publish to social platforms.',
    subtitleAr: 'ربط المنصات الاجتماعية والنشر عليها.',
  },
  seo: {
    icon: Globe,
    navId: 'seo',
    subtitleEn: 'Search visibility, sitemap, and SEO settings.',
    subtitleAr: 'الظهور في البحث وخريطة الموقع وإعدادات السيو.',
  },
  reports: {
    icon: FileText,
    navId: 'reports',
    subtitleEn: 'Store reports and performance summaries.',
    subtitleAr: 'تقارير المتجر وملخصات الأداء.',
  },
  analytics: {
    icon: BarChart3,
    navId: 'analytics',
    subtitleEn: 'Traffic, conversions, and store analytics.',
    subtitleAr: 'الزيارات والتحويلات وتحليلات المتجر.',
  },
  canva: {
    icon: Paintbrush,
    navId: 'canva',
    subtitleEn: 'Design creatives for products and campaigns.',
    subtitleAr: 'تصميم الإبداعات للمنتجات والحملات.',
  },
  'design-image-gen': {
    icon: Paintbrush,
    titleEn: 'Image Generator',
    titleAr: 'مولّد الصور',
    subtitleEn: 'Generate store images with AI.',
    subtitleAr: 'إنشاء صور المتجر بالذكاء الاصطناعي.',
  },
  'design-video-gen': {
    icon: Paintbrush,
    titleEn: 'Video Generator',
    titleAr: 'مولّد الفيديو',
    subtitleEn: 'Generate store videos with AI.',
    subtitleAr: 'إنشاء فيديوهات المتجر بالذكاء الاصطناعي.',
  },
  'growth-advisor': {
    icon: Bot,
    navId: 'growth-advisor',
    subtitleEn: 'AI growth tips based on real store data.',
    subtitleAr: 'نصائح نمو بالذكاء الاصطناعي من بيانات المتجر الحقيقية.',
  },
  'ai-media': {
    icon: Sparkles,
    navId: 'ai-media',
    subtitleEn: 'AI tools for media, content, and automation.',
    subtitleAr: 'أدوات الذكاء الاصطناعي للوسائط والمحتوى والأتمتة.',
  },
  themes: {
    icon: Palette,
    navId: 'themes',
    subtitleEn: 'Customize theme look, layouts, and storefront sections.',
    subtitleAr: 'تخصيص مظهر الثيم والتخطيطات وأقسام الواجهة.',
  },
  blog: {
    icon: BookOpen,
    navId: 'blog',
    subtitleEn: 'Publish and manage store blog articles.',
    subtitleAr: 'نشر وإدارة مقالات مدونة المتجر.',
  },
  'commerce-tools': {
    icon: Wrench,
    navId: 'commerce-tools',
    subtitleEn: 'Commerce helpers for articles and merchandising.',
    subtitleAr: 'أدوات التجارة للمقالات والترويج.',
  },
  appstore: {
    icon: ShoppingBag,
    navId: 'appstore',
    subtitleEn: 'Apps, add-ons, and prices for this store.',
    subtitleAr: 'التطبيقات والإضافات وأسعارها لهذا المتجر.',
  },
  'theme-store': {
    icon: ShoppingBag,
    titleEn: 'Themes Market',
    titleAr: 'سوق الثيمات',
    subtitleEn: 'Buy and preview themes for this store.',
    subtitleAr: 'شراء ومعاينة الثيمات لهذا المتجر.',
  },
  'mobile-app': {
    icon: Smartphone,
    navId: 'mobile-app',
    subtitleEn: 'Mobile app settings and status.',
    subtitleAr: 'إعدادات تطبيق الجوال وحالته.',
  },
  hosting: {
    icon: Globe,
    navId: 'hosting',
    subtitleEn: 'Domain, hosting, and DNS for this store.',
    subtitleAr: 'النطاق والاستضافة وDNS لهذا المتجر.',
  },
  marketplace: {
    icon: ShoppingBag,
    titleEn: 'Plans',
    titleAr: 'الباقات',
    subtitleEn: 'Store subscription plans. Add-on prices live in the App Store.',
    subtitleAr: 'باقات اشتراك المتجر. أسعار الإضافات في متجر التطبيقات.',
  },
  settings: {
    icon: Settings,
    navId: 'settings',
    subtitleEn: 'Store identity, localization, and admin preferences.',
    subtitleAr: 'هوية المتجر والتعريب وتفضيلات لوحة التحكم.',
  },
  employees: {
    icon: Users,
    navId: 'employees',
    subtitleEn: 'Manage your store team, roles, and access permissions.',
    subtitleAr: 'إدارة فريق المتجر والأدوار وصلاحيات الوصول.',
  },
  'roles-permissions': {
    icon: ShieldCheck,
    navId: 'roles-permissions',
    subtitleEn: 'Create roles and manage access permissions for your store team.',
    subtitleAr: 'إنشاء الأدوار وإدارة صلاحيات الوصول لفريق متجرك.',
  },
  notifications: {
    icon: Bell,
    navId: 'notifications',
    subtitleEn: 'Alerts, thresholds, and notification preferences.',
    subtitleAr: 'التنبيهات والعتبات وتفضيلات الإشعارات.',
  },
};

function resolveMeta(tabId: string): TabMeta {
  if (TAB_META[tabId]) return TAB_META[tabId];
  if (tabId.startsWith('canva')) return TAB_META.canva;
  if (tabId.startsWith('ai-')) return TAB_META['ai-media'];
  return {
    icon: LayoutDashboard,
    titleEn: tabId,
    titleAr: tabId,
    subtitleEn: 'Store admin page.',
    subtitleAr: 'صفحة إدارة المتجر.',
  };
}

export type StoreTabPageHeaderProps = {
  tabId: string;
  className?: string;
  actions?: React.ReactNode;
};

/**
 * Home-style page chrome: brand icon tile + title + subtitle.
 * Mount once in App for every store tab (dashboard keeps its own overview header).
 */
export const StoreTabPageHeader: React.FC<StoreTabPageHeaderProps> = ({
  tabId,
  className = '',
  actions,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const meta = useMemo(() => resolveMeta(tabId), [tabId]);
  const Icon = meta.icon;
  const headerActions = actions || null;

  const title = (() => {
    if (meta.navId && STORE_NAV_KEYS[meta.navId]) {
      return labelForNav(locale, STORE_NAV_KEYS, meta.navId);
    }
    return isAr ? meta.titleAr || meta.titleEn || tabId : meta.titleEn || meta.titleAr || tabId;
  })();

  const subtitle = isAr ? meta.subtitleAr : meta.subtitleEn;

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`.trim()}
      data-store-tab-page-header="1"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="u-icon-brand w-10 h-10 rounded-2xl flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden />
        </div>
        <div className="min-w-0">
          <h1
            className="text-xl sm:text-2xl font-black tracking-tight truncate"
            style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}
          >
            {title}
          </h1>
          <p className="text-xs font-semibold line-clamp-2" style={{ color: 'var(--muted)' }}>
            {subtitle}
          </p>
        </div>
      </div>
      {headerActions ? (
        <div className="flex items-center gap-2 flex-wrap shrink-0 w-full sm:w-auto sm:justify-end">
          {headerActions}
        </div>
      ) : null}
    </div>
  );
};

export default StoreTabPageHeader;
