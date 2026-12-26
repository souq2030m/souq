import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FlaskConical,
  Globe,
  Layers,
  LayoutDashboard,
  MessageCircle,
  MonitorSmartphone,
  PenSquare,
  RefreshCw,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { useTenant } from '../../../../context/TenantContext';
import { usePrefs } from '../../../../i18n/PrefsContext';
import { useToast } from '../../../common/ToastProvider';
import { fetchCustomers, fetchOrders, fetchProducts } from '../../../../api/tenantApi';
import type { Customer, Order, Product } from '../../../../types';
import { WaCenterDialog } from './WaCenterDialog';
import {
  WHATSAPP_LAUNCH_MODE_EVENT,
  getStoredWhatsAppLaunchMode,
  isOfficialWaMeUrl,
  normalizeAndValidateWhatsAppPhone,
  openOfficialWhatsAppUrl,
  setStoredWhatsAppLaunchMode,
  type WhatsAppLaunchMode,
} from '../../../../utils/whatsappLink';
import {
  addWaCenterSuppression,
  createWaCenterCustomer,
  createWaCenterFollowUp,
  createWaCenterTemplate,
  deleteWaCenterFollowUp,
  deleteWaCenterTemplate,
  fetchWaCenterBootstrap,
  fetchWaCenterCustomers,
  fetchWaCenterFollowUps,
  fetchWaCenterLogs,
  fetchWaCenterOrders,
  fetchWaCenterOverview,
  fetchWaCenterSettings,
  fetchWaCenterSuppression,
  fetchWaCenterTemplates,
  prepareOfficialWhatsAppLinkApi,
  removeWaCenterSuppression,
  updateWaCenterCustomerMeta,
  updateWaCenterFollowUp,
  updateWaCenterSettings,
  updateWaCenterTemplate,
  type WaCenterActivityLog,
  type WaCenterAlert,
  type WaCenterCustomer,
  type WaCenterFollowUp,
  type WaCenterOrder,
  type WaCenterOverviewResponse,
  type WaCenterPreparePayload,
  type WaCenterSettings,
  type WaCenterSuppressionItem,
  type WaCenterTab,
  type WaCenterTemplate,
} from '../../../../services/whatsappCenterService';
import { WaCenterOverviewTab } from './WaCenterOverviewTab';
import { WaCenterCreateMessageTab, type CreateMessageSeed } from './WaCenterCreateMessageTab';
import { WaCenterTemplatesTab } from './WaCenterTemplatesTab';
import { WaCenterOrdersTab } from './WaCenterOrdersTab';
import { WaCenterCustomersTab } from './WaCenterCustomersTab';
import { WaCenterFollowUpsTab } from './WaCenterFollowUpsTab';
import { WaCenterProductSharingTab } from './WaCenterProductSharingTab';
import { WaCenterReportsSettingsTab } from './WaCenterReportsSettingsTab';
import { WaCenterQrModal } from './WaCenterQrModal';
import { WhatsAppSuspensionNotice } from '../WhatsAppSuspensionNotice';
import { WhatsAppUsageMeterBanner } from '../WhatsAppUsageMeterBanner';
import { WhatsAppQuickOrderTestCard } from '../WhatsAppQuickOrderTestCard';
import {
  fetchWhatsAppProtectionStatus,
  trackWhatsAppUsageApi,
} from '../../../../services/whatsappManagerService';
import type { WhatsAppStoreProtectionStatus } from '../../../../types/whatsapp';
import '../../../../styles/whatsapp-center.css';

interface Props {
  initialTab?: WaCenterTab;
  onBack?: () => void;
}

function mapStoreOrderToWaCenter(order: Order, defaultCc: string): WaCenterOrder {
  const rawPhone = String(order.customerPhone || '').trim();
  const pCheck = normalizeAndValidateWhatsAppPhone(rawPhone, defaultCc);
  return {
    id: String(order.id || ''),
    order_number: String(order.orderNumber || order.id || ''),
    customer_id: null,
    customer_name: String(order.customerName || ''),
    customer_email: String(order.customerEmail || ''),
    customer_phone: rawPhone,
    phone_normalized: pCheck.valid ? pCheck.digits : '',
    phone_formatted: pCheck.valid ? pCheck.formatted : rawPhone,
    phone_valid: pCheck.valid,
    total_amount: Number(order.total || 0),
    currency: String((order as any).currency || 'SAR'),
    status: String(order.status || 'pending').toLowerCase(),
    payment_status: String((order as any).paymentStatus || (order as any).payment_status || '').toLowerCase(),
    shipping_status: String((order as any).shippingStatus || (order as any).shipping_status || ''),
    tracking_number: String((order as any).trackingNumber || (order as any).tracking_number || ''),
    items_summary: String(order.itemsSummary || ''),
    created_at: String((order as any).date || (order as any).createdAt || (order as any).created_at || ''),
    is_suppressed: false,
    recent_opens_in_window: 0,
  };
}

function mapStoreCustomerToWaCenter(customer: Customer, defaultCc: string): WaCenterCustomer {
  const rawPhone = String(customer.phone || '').trim();
  const pCheck = normalizeAndValidateWhatsAppPhone(rawPhone, defaultCc);
  const totalOrders = Number(customer.totalOrders || 0);
  const tags: string[] = [];
  if (customer.group) tags.push(String(customer.group));
  else if (totalOrders >= 5) tags.push('VIP');
  else if (totalOrders >= 2) tags.push('Repeat');
  else tags.push('New');
  return {
    id: String(customer.id || ''),
    name: String(customer.name || ''),
    email: String(customer.email || ''),
    phone: rawPhone,
    phone_normalized: pCheck.valid ? pCheck.digits : '',
    phone_formatted: pCheck.valid ? pCheck.formatted : rawPhone,
    phone_valid: pCheck.valid,
    total_orders: totalOrders,
    total_spent: Number(customer.totalSpending || 0),
    last_order_date: String(customer.lastOrderDate || ''),
    status: String(customer.status || 'active').toLowerCase(),
    marketing_consent: false,
    is_suppressed: false,
    suppression_id: null,
    suppression_reason: null,
    tags,
    notes: '',
    whatsapp_opens_count: 0,
    last_whatsapp_open_at: null,
    created_at: String(customer.registeredDate || ''),
  };
}

function buildFallbackOverview(
  ordersList: WaCenterOrder[],
  customersList: WaCenterCustomer[],
  templatesList: WaCenterTemplate[],
  followUpsList: WaCenterFollowUp[],
  suppressionList: WaCenterSuppressionItem[],
  days: 7 | 14 | 30,
  storeId: string,
  settingsVal: WaCenterSettings | null,
): WaCenterOverviewResponse {
  const ordersNeedingFollowUp = ordersList.filter(
    (o) =>
      ['pending', 'new', 'awaiting_payment', 'processing', 'in_preparation', 'confirmed', 'shipped'].includes(
        o.status,
      ) ||
      o.payment_status === 'pending' ||
      o.payment_status === 'unpaid',
  );
  const pendingFollowUps = followUpsList.filter((f) => f.status !== 'completed');
  const activitySeries: Array<{ date: string; label: string; opens: number }> = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400_000);
    const iso = d.toISOString().slice(0, 10);
    activitySeries.push({
      date: iso,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      opens: 0,
    });
  }
  return {
    kpis: {
      orders_to_contact: ordersNeedingFollowUp.length,
      customers_to_follow_up: pendingFollowUps.length,
      saved_templates: templatesList.length,
      whatsapp_opens: 0,
      suppressed_contacts: suppressionList.length,
    },
    activity_series: activitySeries,
    usage_by_type: { orders: 0, follow_ups: 0, products: 0, payment: 0, marketing: 0, others: 0 },
    orders_needing_followup: ordersNeedingFollowUp.slice(0, 6),
    customers_to_followup: customersList.filter((c) => !c.is_suppressed).slice(0, 6),
    upcoming_reminders: pendingFollowUps.slice(0, 8),
    alerts: [],
    settings:
      settingsVal || {
        store_id: storeId,
        store_whatsapp_phone: '',
        default_country_code: '966',
        repeat_warning_hours: 24,
        hourly_alert_threshold: 20,
        require_marketing_consent: true,
        opt_out_footer_ar: 'للإلغاء من رسائل العروض، يرجى الرد بكلمة: إيقاف.',
        opt_out_footer_en: 'Reply STOP to opt out of promotional messages.',
        integration_mode: 'official_wa_me_link',
        updated_at: null,
      },
  };
}

export const WhatsAppCenterShell: React.FC<Props> = ({ initialTab = 'overview', onBack }) => {
  const { activeStore, currentOrders, currentCustomers, currentProducts } = useTenant();
  const { locale } = usePrefs();
  const { toast: showToast } = useToast();
  const isAr = locale === 'ar';
  const [products, setProducts] = useState<Product[]>([]);
  const tabsScrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollStart, setCanScrollStart] = useState(false);
  const [canScrollEnd, setCanScrollEnd] = useState(false);

  const storeId = activeStore?.id || '';
  const storeName = (isAr ? activeStore?.nameAr || activeStore?.name : activeStore?.name || activeStore?.nameAr) || 'Souq Point';
  const storeLink = useMemo(() => {
    const domain = (activeStore as any)?.domain || (activeStore as any)?.customDomain || '';
    if (domain && /^https?:\/\//i.test(domain)) return domain.replace(/\/+$/, '');
    if (domain) return `https://${domain.replace(/\/+$/, '')}`;
    const slug = activeStore?.slug || storeId || 'store';
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}/?store=${encodeURIComponent(slug)}`;
    }
    return `https://mieraf-ksa.com/?store=${encodeURIComponent(slug)}`;
  }, [activeStore, storeId]);

  const [activeTab, setActiveTab] = useState<WaCenterTab>(initialTab);
  const [days, setDays] = useState<7 | 14 | 30>(7);
  const [loading, setLoading] = useState(false);

  const [overview, setOverview] = useState<WaCenterOverviewResponse | null>(null);
  const [templates, setTemplates] = useState<WaCenterTemplate[]>([]);
  const [orders, setOrders] = useState<WaCenterOrder[]>([]);
  const [customers, setCustomers] = useState<WaCenterCustomer[]>([]);
  const [customerMetrics, setCustomerMetrics] = useState({
    total_customers: 0,
    active_customers: 0,
    new_customers: 0,
    customers_to_follow_up: 0,
    suppressed_customers: 0,
  });
  const [followUps, setFollowUps] = useState<WaCenterFollowUp[]>([]);
  const [followUpMetrics, setFollowUpMetrics] = useState({
    todays_reminders: 0,
    needs_followup: 0,
    in_progress: 0,
    completed: 0,
  });
  const [suppression, setSuppression] = useState<WaCenterSuppressionItem[]>([]);
  const [logs, setLogs] = useState<WaCenterActivityLog[]>([]);
  const [logFilter, setLogFilter] = useState('all');
  const [settings, setSettings] = useState<WaCenterSettings | null>(null);
  const [alerts, setAlerts] = useState<WaCenterAlert[]>([]);

  const [createSeed, setCreateSeed] = useState<CreateMessageSeed | null>(null);

  // QR Modal state
  const [qrOpen, setQrOpen] = useState(false);
  const [qrUrl, setQrUrl] = useState('');

  // Repeat-contact confirmation modal state (Rule 4)
  const [pendingRepeatPayload, setPendingRepeatPayload] = useState<WaCenterPreparePayload | null>(null);
  const [pendingRepeatWarnings, setPendingRepeatWarnings] = useState<WaCenterAlert[]>([]);
  const [confirmingRepeat, setConfirmingRepeat] = useState(false);
  const [protection, setProtection] = useState<WhatsAppStoreProtectionStatus | null>(null);
  const [showShellQuickTest, setShowShellQuickTest] = useState(false);
  const [launchMode, setLaunchMode] = useState<WhatsAppLaunchMode>(() =>
    getStoredWhatsAppLaunchMode(storeId),
  );

  useEffect(() => {
    setLaunchMode(getStoredWhatsAppLaunchMode(storeId));
  }, [storeId]);

  useEffect(() => {
    const onModeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: WhatsAppLaunchMode; storeId?: string }>).detail;
      if (detail?.mode && (!detail.storeId || detail.storeId === (storeId || 'default'))) {
        setLaunchMode(detail.mode);
      }
    };
    window.addEventListener(WHATSAPP_LAUNCH_MODE_EVENT, onModeChange);
    return () => window.removeEventListener(WHATSAPP_LAUNCH_MODE_EVENT, onModeChange);
  }, [storeId]);

  const handleChangeLaunchMode = useCallback(
    (nextMode: WhatsAppLaunchMode) => {
      setLaunchMode(nextMode);
      setStoredWhatsAppLaunchMode(nextMode, storeId);
      showToast(
        nextMode === 'desktop_app'
          ? isAr
            ? 'تم التبديل إلى تطبيق واتساب (بدون إعادة تحميل واتساب ويب).'
            : 'Switched to WhatsApp App mode (opens directly in Desktop/Mobile app with zero reload).'
          : isAr
            ? 'تم التبديل إلى رابط ويب (wa.me) في علامة تبويب واحدة.'
            : 'Switched to Web Link (wa.me) mode using a single reusable browser tab.',
        'success',
      );
    },
    [storeId, showToast, isAr],
  );

  const loadProtection = useCallback(async () => {
    if (!storeId) return;
    try {
      const status = await fetchWhatsAppProtectionStatus(storeId);
      setProtection(status);
    } catch {
      /* non-fatal */
    }
  }, [storeId]);

  const errText = useCallback(
    (err: unknown, fallbackEn: string, fallbackAr: string): string => {
      const anyErr = err as any;
      const body = anyErr?.body || anyErr?.data || {};
      if (isAr && typeof body?.message_ar === 'string' && body.message_ar) return body.message_ar;
      if (typeof body?.message === 'string' && body.message) return body.message;
      if (typeof anyErr?.message === 'string' && anyErr.message) return anyErr.message;
      return isAr ? fallbackAr : fallbackEn;
    },
    [isAr],
  );

  const tenantOrdersRef = useRef<Order[]>(currentOrders);
  const tenantCustomersRef = useRef<Customer[]>(currentCustomers);
  const tenantProductsRef = useRef<Product[]>(currentProducts);
  useEffect(() => {
    tenantOrdersRef.current = currentOrders;
    tenantCustomersRef.current = currentCustomers;
    tenantProductsRef.current = currentProducts;
  }, [currentOrders, currentCustomers, currentProducts]);

  const loadAll = useCallback(async (silent = false) => {
    if (!storeId) return;
    if (!silent) {
      setLoading(true);
    }
    try {
      let ov: WaCenterOverviewResponse | null = null;
      let tpls: WaCenterTemplate[] = [];
      let ords: WaCenterOrder[] = [];
      let custList: WaCenterCustomer[] = [];
      let custMetrics = {
        total_customers: 0,
        active_customers: 0,
        new_customers: 0,
        customers_to_follow_up: 0,
        suppressed_customers: 0,
      };
      let fuList: WaCenterFollowUp[] = [];
      let fuMetrics = {
        todays_reminders: 0,
        needs_followup: 0,
        in_progress: 0,
        completed: 0,
      };
      let supp: WaCenterSuppressionItem[] = [];
      let logsList: WaCenterActivityLog[] = [];
      let setVal: WaCenterSettings | null = null;
      let alertsList: WaCenterAlert[] = [];
      let centerLoaded = false;

      // Fast path: single-request /whatsapp-center/bootstrap (1 DB connection, ~1s)
      try {
        const boot = await fetchWaCenterBootstrap(storeId, days, logFilter);
        if (boot) {
          ov = boot.overview || null;
          tpls = Array.isArray(boot.templates) ? boot.templates : [];
          ords = Array.isArray(boot.orders) ? boot.orders : [];
          custList = Array.isArray(boot.customers) ? boot.customers : [];
          if (boot.customer_metrics) custMetrics = boot.customer_metrics;
          fuList = Array.isArray(boot.followups) ? boot.followups : [];
          if (boot.followup_metrics) fuMetrics = boot.followup_metrics;
          supp = Array.isArray(boot.suppression) ? boot.suppression : [];
          logsList = Array.isArray(boot.logs) ? boot.logs : [];
          setVal = boot.settings || ov?.settings || null;
          alertsList = boot.alerts || ov?.alerts || [];
          centerLoaded = true;
        }
      } catch {
        // Fallback to individual endpoints with per-call isolation so one error never empties all tabs
        const safe = async <T,>(fn: () => Promise<T>, fallback: T): Promise<T> => {
          try {
            return await fn();
          } catch {
            return fallback;
          }
        };
        if (import.meta.env.DEV) {
          ov = await safe(() => fetchWaCenterOverview(storeId, days), null);
          tpls = await safe(() => fetchWaCenterTemplates(storeId), []);
          ords = await safe(() => fetchWaCenterOrders(storeId), []);
          const custRes = await safe(() => fetchWaCenterCustomers(storeId), null);
          if (custRes) {
            custList = custRes.data || [];
            custMetrics = custRes.metrics || custMetrics;
          }
          const fuRes = await safe(() => fetchWaCenterFollowUps(storeId), null);
          if (fuRes) {
            fuList = fuRes.data || [];
            fuMetrics = fuRes.metrics || fuMetrics;
          }
          supp = await safe(() => fetchWaCenterSuppression(storeId), []);
          const logsRes = await safe(() => fetchWaCenterLogs(storeId, logFilter), null);
          if (logsRes) logsList = logsRes.data || [];
          const setRes = await safe(() => fetchWaCenterSettings(storeId), null);
          if (setRes) {
            setVal = setRes.data || null;
            alertsList = ov?.alerts || setRes.alerts || [];
          }
          centerLoaded = Boolean(ov || tpls.length || ords.length || custList.length || setVal);
        } else {
          const [ovR, tplsR, ordsR, custR, fuR, suppR, logsR, setR] = await Promise.all([
            safe(() => fetchWaCenterOverview(storeId, days), null),
            safe(() => fetchWaCenterTemplates(storeId), []),
            safe(() => fetchWaCenterOrders(storeId), []),
            safe(() => fetchWaCenterCustomers(storeId), null),
            safe(() => fetchWaCenterFollowUps(storeId), null),
            safe(() => fetchWaCenterSuppression(storeId), []),
            safe(() => fetchWaCenterLogs(storeId, logFilter), null),
            safe(() => fetchWaCenterSettings(storeId), null),
          ]);
          ov = ovR;
          tpls = tplsR;
          ords = ordsR;
          if (custR) {
            custList = custR.data || [];
            custMetrics = custR.metrics || custMetrics;
          }
          if (fuR) {
            fuList = fuR.data || [];
            fuMetrics = fuR.metrics || fuMetrics;
          }
          supp = suppR;
          if (logsR) logsList = logsR.data || [];
          if (setR) {
            setVal = setR.data || null;
            alertsList = ov?.alerts || setR.alerts || [];
          }
          centerLoaded = Boolean(ov || tpls.length || ords.length || custList.length || setVal);
        }
      }

      const defaultCc = setVal?.default_country_code || '966';

      // Hydrate real store DB orders if WhatsApp Center endpoint returned empty or failed (strictly scoped to storeId)
      if (ords.length === 0) {
        let storeOrders = tenantOrdersRef.current.filter(
          (o) => !o.storeId || o.storeId === storeId,
        );
        if (storeOrders.length === 0) {
          storeOrders = await fetchOrders(storeId).catch(() => [] as Order[]);
        }
        if (storeOrders.length > 0) {
          const suppSet = new Set(supp.map((s) => s.phone_normalized));
          ords = storeOrders.map((o) => {
            const mapped = mapStoreOrderToWaCenter(o, defaultCc);
            mapped.is_suppressed = Boolean(mapped.phone_normalized && suppSet.has(mapped.phone_normalized));
            return mapped;
          });
        }
      }

      // Hydrate real store DB customers if WhatsApp Center endpoint returned empty or failed (strictly scoped to storeId)
      if (custList.length === 0) {
        let storeCustomers = tenantCustomersRef.current.filter(
          (c) => !c.storeId || c.storeId === storeId,
        );
        if (storeCustomers.length === 0) {
          storeCustomers = await fetchCustomers(storeId, { all: true }).catch(() => [] as Customer[]);
        }
        if (storeCustomers.length > 0) {
          const suppSet = new Set(supp.map((s) => s.phone_normalized));
          custList = storeCustomers.map((c) => {
            const mapped = mapStoreCustomerToWaCenter(c, defaultCc);
            mapped.is_suppressed = Boolean(mapped.phone_normalized && suppSet.has(mapped.phone_normalized));
            return mapped;
          });
          const thirtyDaysAgo = Date.now() - 30 * 86400_000;
          custMetrics = {
            total_customers: custList.length,
            active_customers: custList.filter((c) => c.status !== 'inactive' && !c.is_suppressed).length,
            new_customers: custList.filter((c) => {
              const ts = c.created_at ? Date.parse(c.created_at) : NaN;
              return !Number.isNaN(ts) && ts >= thirtyDaysAgo;
            }).length,
            customers_to_follow_up: fuList.filter((f) => f.status !== 'completed').length,
            suppressed_customers: custList.filter((c) => c.is_suppressed).length,
          };
        }
      }

      // Hydrate real store products
      let prods = tenantProductsRef.current.filter((p) => !p.storeId || p.storeId === storeId);
      if (prods.length === 0) {
        prods = await fetchProducts(storeId).catch(() => [] as Product[]);
      }

      if (!ov) {
        ov = buildFallbackOverview(ords, custList, tpls, fuList, supp, days, storeId, setVal);
      } else if (ov.orders_needing_followup.length === 0 && ords.length > 0) {
        ov = {
          ...ov,
          kpis: {
            ...ov.kpis,
            orders_to_contact: Math.max(ov.kpis.orders_to_contact, ords.length),
          },
          orders_needing_followup: ords.slice(0, 6),
          customers_to_followup:
            ov.customers_to_followup.length > 0
              ? ov.customers_to_followup
              : custList.filter((c) => !c.is_suppressed).slice(0, 6),
        };
      }

      setOverview(ov);
      setTemplates(tpls);
      setOrders(ords);
      setCustomers(custList);
      setCustomerMetrics(custMetrics);
      setFollowUps(fuList);
      setFollowUpMetrics(fuMetrics);
      setSuppression(supp);
      setLogs(logsList);
      if (setVal) setSettings(setVal);
      setAlerts(alertsList);
      setProducts(Array.isArray(prods) ? prods : []);

      if (!centerLoaded && ords.length === 0 && custList.length === 0) {
        showToast(
          isAr ? 'تعذر تحميل بيانات مركز واتساب.' : 'Could not load WhatsApp Center data.',
          'error',
        );
      }
    } catch (err) {
      showToast(errText(err, 'Could not load WhatsApp Center data.', 'تعذر تحميل بيانات مركز واتساب.'), 'error');
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [storeId, days, logFilter, showToast, errText, isAr]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await loadAll();
      if (!cancelled) {
        await loadProtection();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAll, loadProtection]);

  const syncTabsScrollState = useCallback(() => {
    const el = tabsScrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 2) {
      setCanScrollStart(false);
      setCanScrollEnd(false);
      return;
    }
    const pos = Math.abs(el.scrollLeft);
    setCanScrollStart(pos > 4);
    setCanScrollEnd(pos < maxScroll - 4);
  }, []);

  useEffect(() => {
    syncTabsScrollState();
    const onResize = () => syncTabsScrollState();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [syncTabsScrollState, isAr]);

  useEffect(() => {
    const el = tabsScrollRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLElement>('[data-active="true"]');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
    }
    const t = window.setTimeout(syncTabsScrollState, 220);
    return () => window.clearTimeout(t);
  }, [activeTab, syncTabsScrollState]);

  const scrollTabsBy = useCallback(
    (direction: 'start' | 'end') => {
      const el = tabsScrollRef.current;
      if (!el) return;
      const step = Math.max(220, Math.round(el.clientWidth * 0.65));
      const signed = direction === 'end' ? step : -step;
      el.scrollBy({ left: isAr ? -signed : signed, behavior: 'smooth' });
    },
    [isAr],
  );

  const openOfficialUrl = useCallback(
    (url: string) => {
      if (!isOfficialWaMeUrl(url)) {
        showToast(
          isAr ? 'تم رفض الرابط: يُسمح فقط بروابط https://wa.me/ الرسمية.' : 'Blocked: Only official https://wa.me/ links are allowed.',
          'error',
        );
        return false;
      }
      const result = openOfficialWhatsAppUrl(url, launchMode);
      return result.ok;
    },
    [isAr, showToast, launchMode],
  );

  const runPrepareAndOpen = useCallback(
    async (payload: WaCenterPreparePayload) => {
      if (!storeId) return;
      if (protection?.is_suspended) {
        showToast(
          isAr
            ? 'خدمة واتساب معلّقة مؤقتاً لهذا المتجر. يرجى التواصل مع الدعم الفني.'
            : 'WhatsApp Service Temporarily Suspended for this store. Please contact Souq Point Support.',
          'error',
        );
        return;
      }
      try {
        // Enforce Souq Point Usage Protection & Service Control before generating any wa.me link
        const trackRes = await trackWhatsAppUsageApi(storeId, {
          event_type: payload.event_type === 'qr_generated' ? 'message_prepare' : 'link_open',
          recipient_phone: payload.phone || undefined,
          source_screen: 'whatsapp_center_shell',
          channel_mode: 'wa_me_direct',
          metadata: { message_type: payload.message_type || 'custom', launch_mode: launchMode },
        });
        if (trackRes?.data?.usage && trackRes?.data?.thresholds) {
          setProtection(trackRes.data);
        }
        if (trackRes?.warning) {
          showToast(trackRes.warning, 'warning');
        }

        const res = await prepareOfficialWhatsAppLinkApi(storeId, payload);
        if (res.requires_confirmation) {
          setPendingRepeatPayload(payload);
          setPendingRepeatWarnings(res.warnings || []);
          return;
        }
        if (res.official_url) {
          if (payload.event_type === 'qr_generated') {
            setQrUrl(res.official_url);
            setQrOpen(true);
          } else {
            openOfficialUrl(res.official_url);
            showToast(
              launchMode === 'desktop_app'
                ? isAr
                  ? 'تم الفتح في تطبيق واتساب (بدون إعادة تحميل) — راجع الرسالة واضغط إرسال يدوياً.'
                  : 'Opened in WhatsApp App (no reload) — please review and press Send manually.'
                : isAr
                  ? 'تم فتح رابط واتساب الرسمي — يرجى مراجعة الرسالة والضغط على إرسال يدويًا.'
                  : 'Official WhatsApp link opened — please review and press Send manually.',
              'success',
            );
          }
          await loadAll(true);
        }
      } catch (err) {
        await loadProtection();
        showToast(errText(err, 'WhatsApp link blocked by safety rules.', 'تم منع فتح الرابط حسب قواعد الحماية.'), 'error');
        await loadAll(true);
      }
    },
    [storeId, protection?.is_suspended, openOfficialUrl, showToast, isAr, errText, loadAll, loadProtection, launchMode],
  );

  const handleConfirmRepeatOpen = async () => {
    if (!pendingRepeatPayload || confirmingRepeat) return;
    setConfirmingRepeat(true);
    try {
      await runPrepareAndOpen({ ...pendingRepeatPayload, acknowledge_repeat: true });
      setPendingRepeatPayload(null);
      setPendingRepeatWarnings([]);
    } finally {
      setConfirmingRepeat(false);
    }
  };

  const navItems: Array<{
    id: WaCenterTab;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
  }> = [
    { id: 'overview', icon: LayoutDashboard, label: isAr ? 'نظرة عامة' : 'Overview' },
    { id: 'templates', icon: Layers, label: isAr ? 'قوالب الرسائل' : 'Message Templates' },
    { id: 'create', icon: PenSquare, label: isAr ? 'إنشاء رسالة' : 'Create Message' },
    { id: 'orders', icon: ShoppingCart, label: isAr ? 'رسائل الطلبات' : 'Order Messaging' },
    { id: 'customers', icon: Users, label: isAr ? 'العملاء' : 'Customers' },
    { id: 'followups', icon: CalendarClock, label: isAr ? 'المتابعات والتذكيرات' : 'Follow-ups & Reminders' },
    { id: 'products', icon: Share2, label: isAr ? 'مشاركة المنتجات' : 'Product Sharing' },
    { id: 'reports', icon: Settings, label: isAr ? 'التقارير والإعدادات' : 'Reports & Settings' },
  ];

  const jumpToOrderCompose = (ord: WaCenterOrder) => {
    setCreateSeed({
      mode: 'order',
      orderId: ord.id,
      phone: ord.customer_phone,
      customerName: ord.customer_name,
      messageType: ord.payment_status === 'pending' ? 'payment' : 'orders',
      content: isAr
        ? `مرحبًا {{customer_name}}، بخصوص طلبك رقم {{order_number}} بقيمة {{order_total}} من ${storeName}.`
        : `Hello {{customer_name}}, regarding your order {{order_number}} totaling {{order_total}} from ${storeName}.`,
    });
    setActiveTab('create');
  };

  const jumpToCustomerCompose = (cust: WaCenterCustomer) => {
    setCreateSeed({
      mode: 'customer',
      customerId: cust.id,
      phone: cust.phone,
      customerName: cust.name,
      messageType: 'follow_ups',
      content: isAr
        ? `مرحبًا {{customer_name}}، نأمل أن تكون بخير. نتواصل معك من ${storeName}.`
        : `Hello {{customer_name}}, we are reaching out from ${storeName}.`,
    });
    setActiveTab('create');
  };

  const jumpToFollowUpCompose = (fu: WaCenterFollowUp) => {
    setCreateSeed({
      mode: fu.customer_id ? 'customer' : 'manual',
      customerId: fu.customer_id,
      phone: fu.phone_formatted || `+${fu.phone_normalized}`,
      customerName: fu.customer_name,
      messageType: fu.followup_type === 'pending_payment' ? 'payment' : 'follow_ups',
      content: isAr
        ? `مرحبًا {{customer_name}}، متابعة بخصوص: ${fu.details}`
        : `Hello {{customer_name}}, following up regarding: ${fu.details}`,
    });
    setActiveTab('create');
  };

  return (
    <div className="wac-shell space-y-5" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Top Header Bar matching Design 01–05 */}
      <div className="wac-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="p-2.5 rounded-xl border cursor-pointer shrink-0 hover:border-teal-500/45"
              style={{ borderColor: 'var(--border)' }}
              title={isAr ? 'العودة لقنوات التواصل' : 'Back to channels'}
            >
              <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          ) : null}

          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
            <MessageCircle className="w-6 h-6" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                {isAr ? 'مركز واتساب' : 'WhatsApp Center'}
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isAr ? 'مجاني (عبر رابط واتساب)' : 'Free (via WhatsApp Link)'}</span>
              </span>
            </div>
            <p className="text-xs opacity-70 mt-0.5">
              {isAr
                ? 'تجهيز رسائل العملاء والطلبات والمنتجات عبر روابط واتساب الرسمية مع إرسال يدوي آمن.'
                : 'Prepare customer, order, and product messages via official WhatsApp links with safe manual sending.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Desktop/Mobile App vs Browser Link Toggle (prevents WhatsApp Web reloads) */}
          <div
            className="inline-flex items-center p-0.5 rounded-xl border"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
            role="group"
            aria-label={isAr ? 'طريقة فتح واتساب' : 'WhatsApp open mode'}
          >
            <button
              type="button"
              onClick={() => handleChangeLaunchMode('desktop_app')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                launchMode === 'desktop_app'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
              title={
                isAr
                  ? 'يفتح تطبيق واتساب المثبّت مباشرة بدون إعادة تحميل واتساب ويب'
                  : 'Opens installed WhatsApp Desktop/Mobile App directly with zero WhatsApp Web reload'
              }
            >
              <MonitorSmartphone className="w-3.5 h-3.5" />
              <span>{isAr ? 'التطبيق (بدون تحميل)' : 'App (No Reload)'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleChangeLaunchMode('web_link')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                launchMode === 'web_link'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
              title={
                isAr
                  ? 'يفتح رابط wa.me الرسمي في علامة تبويب واحدة بالمتصفح'
                  : 'Opens official wa.me link in a single reusable browser tab'
              }
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isAr ? 'ويب (wa.me)' : 'Web (wa.me)'}</span>
            </button>
          </div>

          {!protection?.is_suspended && activeTab !== 'orders' ? (
            <button
              type="button"
              onClick={() => setShowShellQuickTest((v) => !v)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                showShellQuickTest
                  ? 'border-teal-500 bg-teal-500/12 text-teal-700 dark:text-teal-300'
                  : 'hover:border-teal-500/45'
              }`}
              style={showShellQuickTest ? undefined : { borderColor: 'var(--border)' }}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>{isAr ? 'اختبار سريع' : 'Quick Test'}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:border-teal-500/45"
            style={{ borderColor: 'var(--border)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Usage Protection Status / Automatic Suspension Notice */}
      {protection?.is_suspended ? (
        <WhatsAppSuspensionNotice
          protection={protection}
          storeName={storeName}
          onRefreshStatus={() => void loadProtection()}
          onSupportSubmitted={(ticket) =>
            setProtection((prev) => (prev ? { ...prev, latest_support_request: ticket } : prev))
          }
        />
      ) : protection ? (
        <WhatsAppUsageMeterBanner protection={protection} />
      ) : null}

      {/* Unusual Usage / Compliance Alert Banners (Rule 4) */}
      {alerts.length > 0 ? (
        <div className="space-y-2">
          {alerts.map((al, idx) => (
            <div
              key={`${al.code}-${idx}`}
              className={`rounded-xl border p-3 text-xs font-bold flex items-start gap-2.5 ${
                al.severity === 'danger'
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{isAr ? al.message_ar : al.message_en}</span>
            </div>
          ))}
        </div>
      ) : null}

      {/* Sub-navigation Tabs with visible scrollbar + left/right scroll buttons */}
      <div className="wac-card overflow-hidden">
        <div className="wac-tabs-bar-wrap">
          <button
            type="button"
            onClick={() => scrollTabsBy('start')}
            disabled={!canScrollStart}
            className="wac-tabs-arrow"
            aria-label={isAr ? 'التمرير للبداية' : 'Scroll tabs left'}
            title={isAr ? 'التمرير للبداية' : 'Scroll left'}
          >
            <ChevronLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
          </button>

          <div
            ref={tabsScrollRef}
            className="wac-scroll-tabs"
            role="tablist"
            onScroll={syncTabsScrollState}
            onWheel={(e) => {
              const el = tabsScrollRef.current;
              if (!el || el.scrollWidth <= el.clientWidth) return;
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                el.scrollLeft += e.deltaY;
              }
            }}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === item.id}
                  data-active={activeTab === item.id ? 'true' : 'false'}
                  onClick={() => setActiveTab(item.id)}
                  className="wac-tab-btn"
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollTabsBy('end')}
            disabled={!canScrollEnd}
            className="wac-tabs-arrow"
            aria-label={isAr ? 'التمرير للنهاية' : 'Scroll tabs right'}
            title={isAr ? 'التمرير للنهاية' : 'Scroll right'}
          >
            <ChevronRight className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Collapsible Quick Real Order Test Message (Official wa.me link with Usage Protection) */}
      {!protection?.is_suspended && activeTab !== 'orders' && showShellQuickTest ? (
        <WhatsAppQuickOrderTestCard
          onProtectionUpdated={(st) => setProtection(st)}
          onBlockedOrSuspended={() => void loadProtection()}
        />
      ) : null}

      {/* Active View */}
      {activeTab === 'overview' ? (
        <WaCenterOverviewTab
          isAr={isAr}
          loading={loading}
          days={days}
          onChangeDays={setDays}
          overview={overview}
          onNavigateTab={setActiveTab}
          onQuickMessageOrder={jumpToOrderCompose}
          onQuickMessageCustomer={jumpToCustomerCompose}
          onOpenReminder={jumpToFollowUpCompose}
        />
      ) : null}

      {activeTab === 'templates' ? (
        <WaCenterTemplatesTab
          isAr={isAr}
          storeName={storeName}
          templates={templates}
          onCreate={async (payload) => {
            await createWaCenterTemplate(storeId, payload);
            showToast(isAr ? 'تم إنشاء القالب بنجاح.' : 'Template created.', 'success');
            await loadAll();
          }}
          onUpdate={async (id, payload) => {
            await updateWaCenterTemplate(storeId, id, payload);
            showToast(isAr ? 'تم تحديث القالب بنجاح.' : 'Template updated.', 'success');
            await loadAll();
          }}
          onDelete={async (id) => {
            await deleteWaCenterTemplate(storeId, id);
            showToast(isAr ? 'تم حذف القالب.' : 'Template deleted.', 'success');
            await loadAll();
          }}
          onUseTemplate={(tpl) => {
            setCreateSeed({
              content: tpl.content,
              templateId: tpl.id,
              messageType: tpl.is_marketing ? 'marketing' : (tpl.category as any) || 'orders',
            });
            setActiveTab('create');
          }}
        />
      ) : null}

      {activeTab === 'create' ? (
        <WaCenterCreateMessageTab
          isAr={isAr}
          storeName={storeName}
          storeLink={storeLink}
          settings={settings}
          customers={customers}
          orders={orders}
          templates={templates}
          seed={createSeed}
          onConsumeSeed={() => setCreateSeed(null)}
          onOpenWhatsApp={async (p) => {
            if (p.saveTemplate) {
              await createWaCenterTemplate(storeId, {
                title: p.saveTemplate.title,
                category: p.saveTemplate.category,
                language: isAr ? 'ar' : 'en',
                content: p.message,
                is_marketing: p.isMarketing,
              });
            }
            if (p.createReminder) {
              await createWaCenterFollowUp(storeId, {
                customer_id: p.customerId,
                customer_name: p.customerName || p.phone,
                phone: p.phone,
                order_id: p.orderId,
                order_number: p.orderNumber,
                followup_type: p.messageType === 'payment' ? 'pending_payment' : 'custom',
                details: p.createReminder.details,
                due_at: p.createReminder.dueAt || null,
                notes: p.createReminder.notes,
              });
            }
            await runPrepareAndOpen({
              phone: p.phone,
              message: p.message,
              event_type: 'link_opened',
              message_type: p.messageType,
              is_marketing: p.isMarketing,
              customer_name: p.customerName,
              customer_id: p.customerId,
              order_id: p.orderId,
              order_number: p.orderNumber,
              template_id: p.templateId,
              marketing_consent_confirmed: p.marketingConsentConfirmed,
            });
          }}
          onGenerateQr={async (p) => {
            await runPrepareAndOpen({
              phone: p.phone,
              message: p.message,
              event_type: 'qr_generated',
              message_type: p.messageType,
              is_marketing: p.isMarketing,
              customer_name: p.customerName,
              marketing_consent_confirmed: p.marketingConsentConfirmed,
            });
          }}
          onSaveTemplateOnly={async (p) => {
            await createWaCenterTemplate(storeId, {
              title: p.title,
              category: p.category,
              language: isAr ? 'ar' : 'en',
              content: p.content,
              is_marketing: p.isMarketing,
            });
            showToast(isAr ? 'تم حفظ القالب في المتجر.' : 'Saved as store template.', 'success');
            await loadAll();
          }}
        />
      ) : null}

      {activeTab === 'orders' ? (
        <WaCenterOrdersTab
          isAr={isAr}
          storeName={storeName}
          orders={orders}
          templates={templates}
          isSuspended={Boolean(protection?.is_suspended)}
          onPrepareOrderMessage={jumpToOrderCompose}
          onSendOrderWhatsApp={runPrepareAndOpen}
          quickTestSlot={
            !protection?.is_suspended ? (
              <WhatsAppQuickOrderTestCard
                onProtectionUpdated={(st) => setProtection(st)}
                onBlockedOrSuspended={() => void loadProtection()}
              />
            ) : null
          }
        />
      ) : null}

      {activeTab === 'customers' ? (
        <WaCenterCustomersTab
          isAr={isAr}
          defaultCountryCode={settings?.default_country_code || '966'}
          customers={customers}
          metrics={customerMetrics}
          onAddCustomer={async (p) => {
            await createWaCenterCustomer(storeId, p);
            showToast(isAr ? 'تمت إضافة العميل للمتجر.' : 'Customer added to store.', 'success');
            await loadAll();
          }}
          onUpdateCustomerMeta={async (p) => {
            await updateWaCenterCustomerMeta(storeId, p);
            showToast(isAr ? 'تم تحديث بيانات العميل.' : 'Customer preferences updated.', 'success');
            await loadAll();
          }}
          onAddSuppression={async (p) => {
            await addWaCenterSuppression(storeId, p);
            showToast(isAr ? 'تمت إضافة الرقم إلى قائمة عدم التواصل.' : 'Added to Do Not Contact list.', 'success');
            await loadAll();
          }}
          onRemoveSuppression={async (id) => {
            try {
              await removeWaCenterSuppression(storeId, id);
              showToast(isAr ? 'تمت الإزالة من قائمة عدم التواصل.' : 'Removed from Do Not Contact list.', 'success');
              await loadAll();
            } catch (err) {
              showToast(errText(err, 'Permission denied.', 'ليست لديك صلاحية الحذف.'), 'error');
            }
          }}
          onMessageCustomer={jumpToCustomerCompose}
          onAddToFollowUp={async (c) => {
            await createWaCenterFollowUp(storeId, {
              customer_id: c.id,
              customer_name: c.name,
              phone: c.phone_normalized,
              followup_type: 'custom',
              details: isAr ? `متابعة العميل ${c.name}` : `Follow up with ${c.name}`,
            });
            showToast(isAr ? 'تمت إضافة تذكير متابعة.' : 'Added to customer follow-ups.', 'success');
            await loadAll();
          }}
        />
      ) : null}

      {activeTab === 'followups' ? (
        <WaCenterFollowUpsTab
          isAr={isAr}
          defaultCountryCode={settings?.default_country_code || '966'}
          followUps={followUps}
          metrics={followUpMetrics}
          customers={customers}
          onCreateFollowUp={async (p) => {
            await createWaCenterFollowUp(storeId, p);
            showToast(isAr ? 'تم إنشاء تذكير المتابعة.' : 'Follow-up reminder created.', 'success');
            await loadAll();
          }}
          onUpdateFollowUp={async (id, p) => {
            await updateWaCenterFollowUp(storeId, id, p);
            showToast(isAr ? 'تم تحديث المتابعة.' : 'Follow-up updated.', 'success');
            await loadAll();
          }}
          onDeleteFollowUp={async (id) => {
            await deleteWaCenterFollowUp(storeId, id);
            showToast(isAr ? 'تم حذف المتابعة.' : 'Follow-up deleted.', 'success');
            await loadAll();
          }}
          onOpenMessageForFollowUp={jumpToFollowUpCompose}
        />
      ) : null}

      {activeTab === 'products' ? (
        <WaCenterProductSharingTab
          isAr={isAr}
          storeName={storeName}
          storeLink={storeLink}
          products={products || []}
          customers={customers}
          onOpenShareWhatsApp={async (p) => {
            await runPrepareAndOpen({
              phone: p.phone,
              allow_recipientless: p.allowRecipientless,
              message: p.message,
              event_type: 'link_opened',
              message_type: 'products',
              is_marketing: p.isMarketing,
              customer_name: p.customerName,
              customer_id: p.customerId,
              marketing_consent_confirmed: p.marketingConsentConfirmed,
            });
          }}
          onGenerateShareQr={async (p) => {
            await runPrepareAndOpen({
              phone: p.phone,
              allow_recipientless: p.allowRecipientless,
              message: p.message,
              event_type: 'qr_generated',
              message_type: 'products',
              is_marketing: p.isMarketing,
              marketing_consent_confirmed: p.marketingConsentConfirmed,
            });
          }}
        />
      ) : null}

      {activeTab === 'reports' ? (
        <WaCenterReportsSettingsTab
          isAr={isAr}
          logs={logs}
          suppression={suppression}
          settings={settings}
          launchMode={launchMode}
          onChangeLaunchMode={handleChangeLaunchMode}
          logFilter={logFilter}
          onChangeLogFilter={setLogFilter}
          onAddSuppression={async (p) => {
            await addWaCenterSuppression(storeId, p);
            showToast(isAr ? 'تمت الإضافة إلى قائمة عدم التواصل.' : 'Added to Do Not Contact list.', 'success');
            await loadAll();
          }}
          onRemoveSuppression={async (id) => {
            try {
              await removeWaCenterSuppression(storeId, id);
              showToast(isAr ? 'تمت الإزالة من قائمة عدم التواصل.' : 'Removed from Do Not Contact list.', 'success');
              await loadAll();
            } catch (err) {
              showToast(errText(err, 'Permission denied.', 'ليست لديك صلاحية الحذف.'), 'error');
            }
          }}
          onSaveSettings={async (p) => {
            try {
              await updateWaCenterSettings(storeId, p);
              showToast(isAr ? 'تم حفظ إعدادات المتجر بنجاح.' : 'Store WhatsApp settings saved.', 'success');
              await loadAll();
            } catch (err) {
              showToast(errText(err, 'Could not update settings.', 'تعذر حفظ الإعدادات.'), 'error');
            }
          }}
        />
      ) : null}

      {/* QR Code Modal */}
      <WaCenterQrModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        url={qrUrl}
        isAr={isAr}
        onOpenExternal={() => {
          if (qrUrl) openOfficialUrl(qrUrl);
        }}
      />

      {/* Repeat Contact Confirmation Modal (Rule 4) */}
      <WaCenterDialog
        isOpen={Boolean(pendingRepeatPayload)}
        onClose={() => {
          setPendingRepeatPayload(null);
          setPendingRepeatWarnings([]);
        }}
        title={isAr ? 'تنبيه تكرار التواصل عبر واتساب' : 'Repeated WhatsApp Contact Warning'}
        isAr={isAr}
        size="sm"
      >
        <div className="space-y-4" dir={isAr ? 'rtl' : 'ltr'}>
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs space-y-2 text-amber-800 dark:text-amber-300">
            <div className="flex items-center gap-2 font-extrabold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'يرجى المراجعة قبل المتابعة' : 'Please review before continuing'}</span>
            </div>
            {pendingRepeatWarnings.map((w, i) => (
              <p key={i} className="leading-relaxed">
                {isAr ? w.message_ar : w.message_en}
              </p>
            ))}
          </div>
          <p className="text-xs opacity-75">
            {isAr
              ? 'لتفادي إزعاج العميل وحماية حساب المتجر، يُنصح بتجنب تكرار الرسائل غير الضروري.'
              : 'To protect customer experience and your merchant account, avoid unnecessary repeated messaging.'}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingRepeatPayload(null);
                setPendingRepeatWarnings([]);
              }}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={confirmingRepeat}
              onClick={handleConfirmRepeatOpen}
              className="wac-cta-wa px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isAr ? 'المتابعة وفتح واتساب' : 'Proceed & Open WhatsApp'}</span>
            </button>
          </div>
        </div>
      </WaCenterDialog>
    </div>
  );
};
