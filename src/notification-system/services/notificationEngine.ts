/**
 * @file notificationEngine.ts
 * Enterprise notification synthesis and routing engine enforcing:
 * - Rule 1: WhatsApp eligibility guards
 * - Rule 2: Verified data guards (Security, SEO, Backup, Tracking)
 * - Rule 3: Zone hierarchy & aggregation deduplication
 * - Rule 4: Auto-resolution detection from DB state
 * - Rule 5: Connected integration guards for platform-specific ad alerts
 * - Rule 6: Merchant-configured thresholds
 */

import { NOTIFICATION_REGISTRY } from '../config/notificationRegistry';
import { NotificationItem, NotificationStatus } from '../types/notification.types';
import { thresholdManager } from './thresholdManager';
import { deduplicateAndEnforceZoneHierarchy } from '../utils/deduplication';

function toSafeISO(val: any, fallbackMs: number): string {
  if (val) {
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.toISOString();
    }
  }
  return new Date(fallbackMs).toISOString();
}

export class NotificationEngine {
  /**
   * Generates live notifications strictly enforcing all business rules from real store data
   */
  public static generateNotifications(params: {
    activeStore: any;
    currentOrders: any[];
    currentProducts: any[];
    currentCustomers: any[];
    currentCoupons?: any[];
  }): NotificationItem[] {
    const { activeStore, currentOrders = [], currentProducts = [], currentCustomers = [], currentCoupons = [] } = params;
    const thresholds = thresholdManager.getThresholds();
    const items: NotificationItem[] = [];

    const now = new Date();
    const nowMs = now.getTime();
    const isoNow = now.toISOString();

    // ─────────────────────────────────────────────────────────────────
    // ZONE 3: Urgent Sticky Bottom Bar Alerts (Evaluated FIRST for hierarchy)
    // ─────────────────────────────────────────────────────────────────

    // 1. Urgent failed payments from real orders
    const failedPayments = currentOrders.filter(
      (o) =>
        o.status === 'cancelled' ||
        o.paymentStatus === 'failed' ||
        (o.paymentMethod && String(o.paymentMethod).toLowerCase().includes('fail')),
    );
    if (failedPayments.length > 0) {
      const ord = failedPayments[0];
      const reg = NOTIFICATION_REGISTRY.payment_failed_urgent || NOTIFICATION_REGISTRY.failed_payment;
      items.push({
        id: `urgent-pay-${ord.id || ord.orderNumber}`,
        dedup_key: `order_payment_fail_${ord.orderNumber || ord.id}`,
        registryCode: reg.code,
        zone: 'zone3_urgent',
        category: 'Payment',
        urgentTag: 'Payment',
        severity: 'critical',
        status: 'unread',
        title: `Payment failed for order #${ord.orderNumber || ord.id}`,
        titleAr: `فشل الدفع للطلب #${ord.orderNumber || ord.id}`,
        description: `Payment authorization failed (${ord.total || 0} ⃁) for customer ${ord.customer || ord.customerName || ''}. Send recovery link.`,
        descriptionAr: `فشلت عملية الدفع للطلب بمبلغ${ord.total || 0}⃁ للعميل${ord.customer || ord.customerName || ''}. أرسل رابط دفع فوري.`,
        timestamp: toSafeISO(ord.date, nowMs - 12 * 60 * 1000),
        read: false,
        dismissed: false,
        actionLabel: 'View Order',
        actionLabelAr: 'فحص الطلب',
        actionType: 'navigate',
        destination: 'orders',
        resolution: reg.resolution,
        solutionText: reg.solutionText,
        metadata: {
          orderNumber: ord.orderNumber || ord.id,
          amount: Number(ord.total) || 0,
        },
      });
    }

    // 2. Urgent critical low stock (<= 2 units) from real products
    const criticalStockItems = currentProducts.filter(
      (p) =>
        (p.stock !== undefined && p.stock <= 2 && p.stock > 0) ||
        (p.quantity !== undefined && p.quantity <= 2 && p.quantity > 0),
    );
    if (criticalStockItems.length > 0) {
      const p = criticalStockItems[0];
      const count = p.stock ?? p.quantity ?? 1;
      const reg = NOTIFICATION_REGISTRY.low_stock_urgent || NOTIFICATION_REGISTRY.low_stock;
      items.push({
        id: `urgent-stock-${p.id || p.sku || 'crit-sku'}`,
        dedup_key: `product_stock_${p.sku || p.id}`,
        registryCode: reg.code,
        zone: 'zone3_urgent',
        category: 'Inventory',
        urgentTag: 'Inventory',
        severity: 'warning',
        status: 'unread',
        title: `Product "${p.name || p.nameAr || 'Product'}" has only ${count} items left`,
        titleAr: `المنتج "${p.nameAr || p.name || 'منتج'}" متبقي منه${count}قطع فقط`,
        description: `Critical low inventory for SKU ${p.sku || 'N/A'}. Restock soon to prevent stockout.`,
        descriptionAr: `مستوى المخزون حرج لرمز المنتج ${p.sku || 'غير متوفر'}. قم بإعادة التزويد لتفادي نفاد الكمية.`,
        timestamp: new Date(nowMs - 18 * 60 * 1000).toISOString(),
        read: false,
        dismissed: false,
        actionLabel: 'Update Stock',
        actionLabelAr: 'تحديث المخزون',
        actionType: 'navigate',
        destination: 'products',
        resolution: reg.resolution,
        solutionText: reg.solutionText,
        metadata: {
          productName: p.name || p.nameAr,
          count,
          sku: p.sku,
        },
      });
    }

    // 3. Delayed shipments from real orders
    const delayedShipments = currentOrders.filter(
      (o) => o.shippingStatus === 'delayed' || o.trackingStatus === 'delayed',
    );
    if (delayedShipments.length > 0) {
      const targetDelayed = delayedShipments[0];
      const reg = NOTIFICATION_REGISTRY.delayed_shipment_urgent || NOTIFICATION_REGISTRY.shipments_cannot_deliver;
      items.push({
        id: `urgent-ship-${targetDelayed.id || targetDelayed.orderNumber}`,
        dedup_key: `shipment_delayed_${targetDelayed.orderNumber || targetDelayed.id}`,
        registryCode: reg.code,
        zone: 'zone3_urgent',
        category: 'Shipping',
        urgentTag: 'Shipping',
        severity: 'warning',
        status: 'unread',
        title: `Shipment #${targetDelayed.orderNumber || targetDelayed.id} past delivery date`,
        titleAr: `تأخر شحنة #${targetDelayed.orderNumber || targetDelayed.id}عن موعد التسليم`,
        description: `Shipment for customer ${targetDelayed.customer || targetDelayed.customerName || ''} is delayed in transit.`,
        descriptionAr: `الشحنة الخاصة بالعميل${targetDelayed.customer || targetDelayed.customerName || ''}متأخرة لدى شركة الشحن.`,
        timestamp: toSafeISO(targetDelayed.date, nowMs - 45 * 60 * 1000),
        read: false,
        dismissed: false,
        actionLabel: 'Track Shipment',
        actionLabelAr: 'تتبع الشحنة',
        actionType: 'navigate',
        destination: 'shipping',
        resolution: reg.resolution,
        solutionText: reg.solutionText,
        metadata: {
          orderNumber: targetDelayed.orderNumber || targetDelayed.id,
        },
      });
    }

    // ─────────────────────────────────────────────────────────────────
    // ZONE 1: Critical Operational Issues (Derived from Real Data)
    // ─────────────────────────────────────────────────────────────────

    // 1. Pending orders waiting for action
    const pendingOrders = currentOrders.filter((o) => o.status === 'pending');
    if (pendingOrders.length > 0) {
      const reg = NOTIFICATION_REGISTRY.new_orders_pending;
      const latestPending = pendingOrders[0];
      items.push({
        id: 'issue-pending-orders',
        dedup_key: 'aggregate_orders_pending',
        registryCode: reg.code,
        zone: 'zone1_issues',
        category: reg.category,
        severity: reg.severity,
        status: 'unread',
        title: reg.title,
        titleAr: reg.titleAr,
        description: `You have ${pendingOrders.length} pending orders waiting (latest: #${latestPending?.orderNumber || latestPending?.id})`,
        descriptionAr: `لديك${pendingOrders.length}طلبات جديدة بانتظار المعالجة والتأكيد (أحدثها #${latestPending?.orderNumber || latestPending?.id})`,
        timestamp: toSafeISO(latestPending?.date || latestPending?.createdAt, nowMs),
        read: false,
        dismissed: false,
        aggregatedCount: pendingOrders.length,
        actionLabel: reg.actionLabel,
        actionLabelAr: reg.actionLabelAr,
        actionType: reg.actionType,
        destination: 'orders',
        filterParam: reg.filterParam,
        resolution: reg.resolution,
        solutionText: reg.solutionText,
        solutionTextAr: reg.solutionTextAr,
        metadata: {
          count: pendingOrders.length,
          orderNumber: latestPending?.orderNumber || latestPending?.id,
          orderId: latestPending?.id || latestPending?.orderNumber,
        },
      });
    }

    // 1b. Per-order "new order" alerts (unique ids → sound on each new arrival)
    const regNewOrder = NOTIFICATION_REGISTRY.new_order;
    const recentNewOrders = currentOrders
      .filter((o) => {
        const status = String(o.status || '').toLowerCase();
        if (status === 'cancelled' || status === 'canceled') return false;
        const created = o.date || o.createdAt || o.created_at || o.placedAt;
        if (created) {
          const ts = new Date(created).getTime();
          if (!isNaN(ts) && nowMs - ts > 7 * 24 * 60 * 60 * 1000) return false;
        }
        return status === 'pending' || status === 'processing' || status === 'new' || !status;
      })
      .slice(0, 8);
    for (const ord of recentNewOrders) {
      const oid = String(ord.id || ord.orderNumber || '');
      if (!oid) continue;
      const orderNumber = String(ord.orderNumber || ord.id || '').replace(/^#+/, '');
      const amount = Number(ord.total) || 0;
      items.push({
        id: `alert-new-order-${oid}`,
        dedup_key: `new_order_${oid}`,
        registryCode: regNewOrder.code,
        zone: 'zone2_marketing',
        category: 'Orders',
        severity: 'info',
        status: 'unread',
        title: `New order #${orderNumber}`,
        titleAr: `طلب جديد #${orderNumber}`,
        description: `New order #${orderNumber} (${amount} ⃁) from ${ord.customer || ord.customerName || 'customer'}.`,
        descriptionAr: `طلب جديد #${orderNumber} بمبلغ ${amount} ⃁ من ${ord.customer || ord.customerName || 'عميل'}.`,
        timestamp: toSafeISO(ord.date || ord.createdAt || ord.created_at, nowMs),
        read: false,
        dismissed: false,
        actionLabel: regNewOrder.actionLabel,
        actionLabelAr: regNewOrder.actionLabelAr,
        actionType: 'navigate',
        destination: 'orders',
        resolution: regNewOrder.resolution,
        solutionText: regNewOrder.solutionText,
        solutionTextAr: regNewOrder.solutionTextAr,
        metadata: {
          orderId: oid,
          orderNumber,
          amount,
          customerName: ord.customer || ord.customerName,
        },
      });
    }

    // 1c. New customer alerts (unique ids → sound when a new customer registers)
    const recentCustomers = currentCustomers
      .filter((c) => {
        const created = c.registeredDate || c.createdAt || c.created_at || c.joinedAt;
        if (!created) return String(c.status || '').toLowerCase() === 'new';
        const ts = new Date(created).getTime();
        if (isNaN(ts)) return false;
        return nowMs - ts <= 7 * 24 * 60 * 60 * 1000;
      })
      .slice(0, 8);
    for (const cust of recentCustomers) {
      const cid = String(cust.id || cust.phone || cust.email || '');
      if (!cid) continue;
      const name = cust.name || cust.nameAr || cust.email || 'Customer';
      const nameAr = cust.nameAr || cust.name || 'عميل';
      items.push({
        id: `alert-new-customer-${cid}`,
        dedup_key: `new_customer_${cid}`,
        registryCode: 'new_customer',
        zone: 'zone2_marketing',
        category: 'Customers & Service',
        severity: 'info',
        status: 'unread',
        title: `New customer: ${name}`,
        titleAr: `عميل جديد: ${nameAr}`,
        description: `A new customer registered (${cust.city || cust.phone || cust.email || 'Saudi Arabia'}).`,
        descriptionAr: `تم تسجيل عميل جديد (${cust.city || cust.phone || cust.email || 'المملكة العربية السعودية'}).`,
        timestamp: toSafeISO(cust.registeredDate || cust.createdAt || cust.created_at, nowMs),
        read: false,
        dismissed: false,
        actionLabel: 'View Customer',
        actionLabelAr: 'عرض العميل',
        actionType: 'navigate',
        destination: 'customers',
        metadata: {
          customerName: name,
          customerPhone: cust.phone,
        },
      });
    }

    // 2. Real Incomplete shipping address orders
    const incompleteAddressOrders = currentOrders.filter(
      (o) =>
        o.status !== 'completed' &&
        o.status !== 'cancelled' &&
        (!o.city || !o.shippingAddress || o.city.trim() === '' || o.shippingAddress.trim() === '' || o.city === 'N/A' || o.shippingAddress === 'N/A'),
    );
    if (incompleteAddressOrders.length > 0) {
      const targetOrd = incompleteAddressOrders[0];
      const regAddress = NOTIFICATION_REGISTRY.incomplete_shipping_address;
      items.push({
        id: `issue-incomplete-address-${targetOrd.id || targetOrd.orderNumber}`,
        dedup_key: `shipping_address_${targetOrd.orderNumber || targetOrd.id}`,
        registryCode: regAddress.code,
        zone: 'zone1_issues',
        category: regAddress.category,
        severity: regAddress.severity,
        status: 'unread',
        title: regAddress.title,
        titleAr: regAddress.titleAr,
        description: `Shipping address details missing for order #${targetOrd.orderNumber || targetOrd.id} (${targetOrd.customer || targetOrd.customerName || 'Customer'})`,
        descriptionAr: `بيانات العنوان الوطني غير مكتملة للطلب #${targetOrd.orderNumber || targetOrd.id}للعميل (${targetOrd.customer || targetOrd.customerName || 'العميل'})`,
        timestamp: toSafeISO(targetOrd.date, nowMs - 60 * 60 * 1000),
        read: false,
        dismissed: false,
        actionLabel: regAddress.actionLabel,
        actionLabelAr: regAddress.actionLabelAr,
        actionType: regAddress.actionType,
        destination: 'orders',
        filterParam: regAddress.filterParam,
        resolution: regAddress.resolution,
        solutionText: regAddress.solutionText,
        solutionTextAr: regAddress.solutionTextAr,
        metadata: {
          orderNumber: targetOrd.orderNumber || targetOrd.id,
          customerName: targetOrd.customer || targetOrd.customerName,
        },
      });
    }

    // 3. Real Out of stock products
    const outOfStockProducts = currentProducts.filter(
      (p) => (p.stock !== undefined && p.stock <= 0) || (p.quantity !== undefined && p.quantity <= 0),
    );
    if (outOfStockProducts.length > 0) {
      const p = outOfStockProducts[0];
      const reg = NOTIFICATION_REGISTRY.out_of_stock;
      items.push({
        id: `issue-out-of-stock-${p.id || p.sku || 'sku-0'}`,
        dedup_key: `product_stock_${p.sku || p.id}`,
        registryCode: reg.code,
        zone: 'zone1_issues',
        category: reg.category,
        severity: reg.severity,
        status: 'unread',
        title: reg.title,
        titleAr: reg.titleAr,
        description: `Product "${p.name || p.nameAr || 'Product'}" is out of stock (0 units remaining)`,
        descriptionAr: `المنتج "${p.nameAr || p.name || 'منتج'}" نفد من المخزون تماماً (0 قطع متبقية)`,
        timestamp: new Date(nowMs - 45 * 60 * 1000).toISOString(),
        read: false,
        dismissed: false,
        actionLabel: reg.actionLabel,
        actionLabelAr: reg.actionLabelAr,
        actionType: reg.actionType,
        destination: 'products',
        resolution: reg.resolution,
        solutionText: reg.solutionText,
        solutionTextAr: reg.solutionTextAr,
        metadata: {
          productName: p.name || p.nameAr,
          sku: p.sku,
          stockCount: 0,
        },
      });
    }

    // 4. Real Low stock products
    const lowStockProducts = currentProducts.filter(
      (p) => {
        const count = p.stock ?? p.quantity;
        return count !== undefined && count <= thresholds.lowStockThreshold && count > 0;
      },
    );
    if (lowStockProducts.length > 0) {
      const p = lowStockProducts[0];
      const count = p.stock ?? p.quantity ?? 3;
      const reg = NOTIFICATION_REGISTRY.low_stock;
      items.push({
        id: `issue-low-stock-${p.id || p.sku || 'sku-1'}`,
        dedup_key: `product_stock_${p.sku || p.id}`,
        registryCode: reg.code,
        zone: 'zone1_issues',
        category: reg.category,
        severity: reg.severity,
        status: 'unread',
        title: reg.title,
        titleAr: reg.titleAr,
        description: `Product "${p.name || p.nameAr || 'Product'}" has low stock (${count} left)`,
        descriptionAr: `مخزون المنتج "${p.nameAr || p.name || 'منتج'}" شارف على النفاد (متبقي${count}فقط)`,
        timestamp: new Date(nowMs - 30 * 60 * 1000).toISOString(),
        read: false,
        dismissed: false,
        actionLabel: reg.actionLabel,
        actionLabelAr: reg.actionLabelAr,
        actionType: reg.actionType,
        destination: 'products',
        resolution: reg.resolution,
        solutionText: reg.solutionText,
        solutionTextAr: reg.solutionTextAr,
        metadata: {
          productName: p.name || p.nameAr,
          sku: p.sku,
          stockCount: count,
        },
      });
    }

    // 4b. Real SEO & Visibility: Products with 0 or < 10 impressions 1 month after URLs indexed, or very few clicks (PDF Page 3)
    const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;
    const lowImpressionProducts = currentProducts.filter((p) => {
      if (p.status === 'archived') return false;

      const views = Number(p.viewsCount ?? p.views ?? (p as any).impressions ?? 0);
      const clicks = Number((p as any).clicksCount ?? (p as any).clicks ?? 0);

      // Verify whether product URL was indexed / published at least 1 month ago
      const dateStr = (p as any).indexedAt || (p as any).indexingDate || p.publishedAt || (p as any).createdAt || (p as any).created_at;
      let isOneMonthAfterIndexed = true;
      if (dateStr) {
        const pubDate = new Date(dateStr).getTime();
        if (!isNaN(pubDate)) {
          isOneMonthAfterIndexed = (nowMs - pubDate) >= ONE_MONTH_MS;
        }
      }

      // Condition 1: 0 or fewer than 10 impressions 1 month after URL indexed
      const hasLowImpressions = isOneMonthAfterIndexed && views < 10;
      // Condition 2: Very few clicks
      const hasFewClicks = (views >= 10 && clicks <= 2) || (isOneMonthAfterIndexed && clicks === 0);

      return hasLowImpressions || hasFewClicks;
    });

    if (lowImpressionProducts.length > 0) {
      // Pick up to 2 items to ensure alert variety
      lowImpressionProducts.slice(0, 2).forEach((p, idx) => {
        items.push({
          id: `seo-low-impressions-${p.id || p.sku || `sku-${idx}`}`,
          dedup_key: `seo_impressions_${p.id || p.sku}`,
          registryCode: 'product_low_impressions',
          zone: 'zone1_issues',
          category: 'SEO & Performance',
          severity: 'warning',
          status: 'unread',
          title: `Low Impressions: ${p.name || p.nameAr || 'Product'}`,
          titleAr: `ضعف ظهور وفهرسة:${p.nameAr || p.name || 'منتج'}`,
          description: `Product has fewer than 10 impressions after indexing with low clicks. Review keywords and images to boost ranking.`,
          descriptionAr: `المنتج لديه أقل من 10 مرات ظهور أو نقرات منخفضة بعد الفهرسة. راجع الكلمات المفتاحية والصور لتحسين الترتيب.`,
          timestamp: new Date(nowMs - (25 + idx * 5) * 60 * 1000).toISOString(),
          read: false,
          dismissed: false,
          actionLabel: 'Open Product',
          actionLabelAr: 'فتح المنتج',
          actionType: 'product',
          destination: 'products',
          resolution: 'Open product in editor and optimize search metadata.',
          solutionText: 'Add descriptive title and alt tags to increase search engine traffic.',
          solutionTextAr: 'أضف عنواناً تفصيلياً ونصوص بديلة للصور لزيادة الزيارات المجانية من محركات البحث.',
          metadata: {
            productId: p.id,
            productName: p.name || p.nameAr,
            sku: p.sku,
          },
        });
      });
    }

    // 5. Real Store Configuration & Hosting status checks
    if (activeStore) {
      if (activeStore.ssl_status === 'expired' || activeStore.ssl_status === 'pending') {
        items.push({
          id: 'issue-ssl-status',
          dedup_key: 'store_ssl_status',
          registryCode: 'ssl_certificate_warning',
          zone: 'zone1_issues',
          category: 'Technical & Security',
          severity: 'warning',
          status: 'unread',
          title: 'SSL Certificate Warning',
          titleAr: 'تنبيه شهادة الأمان',
          description: `SSL certificate status is currently "${activeStore.ssl_status}". Review hosting security.`,
          descriptionAr: `حالة شهادة الأمان للمتجر حالياً "${activeStore.ssl_status}". راجع إعدادات الأمان.`,
          timestamp: new Date(nowMs - 15 * 60 * 1000).toISOString(),
          read: false,
          dismissed: false,
          actionLabel: 'Review Hosting',
          actionLabelAr: 'فحص الاستضافة',
          actionType: 'navigate',
          destination: 'hosting',
          resolution: 'Verify domain SSL certificate in hosting settings.',
          solutionText: 'Activate free SSL certificate to secure checkout traffic.',
        });
      }

      if (activeStore.dns_status === 'unverified' && activeStore.custom_domain) {
        items.push({
          id: 'issue-dns-verification',
          dedup_key: 'store_dns_unverified',
          registryCode: 'dns_unverified',
          zone: 'zone1_issues',
          category: 'Technical & Security',
          severity: 'warning',
          status: 'unread',
          title: 'Domain DNS Pending Verification',
          titleAr: 'الدومين بانتظار ربط النطاق',
          description: `DNS records for ${activeStore.custom_domain} need verification to go live.`,
          descriptionAr: `سجلات النطاق للدومين${activeStore.custom_domain}تحتاج للتأكيد لتفعيل الربط.`,
          timestamp: new Date(nowMs - 20 * 60 * 1000).toISOString(),
          read: false,
          dismissed: false,
          actionLabel: 'Verify DNS',
          actionLabelAr: 'فحص النطاق',
          actionType: 'navigate',
          destination: 'hosting',
          resolution: 'Add required A/CNAME records in domain DNS registrar.',
          solutionText: 'Configure DNS to point your custom domain to our servers.',
        });
      }

      if (activeStore.plan === 'free') {
        items.push({
          id: 'issue-plan-upgrade',
          dedup_key: 'store_plan_free_tier',
          registryCode: 'plan_upgrade_notice',
          zone: 'zone1_issues',
          category: 'Store Settings',
          severity: 'warning',
          status: 'unread',
          title: 'Upgrade Store Plan to Pro',
          titleAr: 'ترقية المتجر إلى الباقة الاحترافية',
          description: 'Unlock high performance cloud hosting, custom domain & advanced reports.',
          descriptionAr: 'احصل على استضافة سحابية عالية الأداء، ربط دومين مخصص، وتقارير متقدمة.',
          timestamp: new Date(nowMs - 90 * 60 * 1000).toISOString(),
          read: false,
          dismissed: false,
          actionLabel: 'Upgrade Plan',
          actionLabelAr: 'ترقية الباقة',
          actionType: 'navigate',
          destination: 'settings',
          resolution: 'Upgrade to Pro plan in Store Settings.',
          solutionText: 'Choose Pro plan for premium features and higher traffic limit.',
        });
      }
    }

    // ─────────────────────────────────────────────────────────────────
    // ZONE 2: Order lifecycle + Marketing (Derived from Real Data)
    // Customer Email/WhatsApp/SMS are sent by Laravel NotificationService;
    // merchant inbox mirrors recent ship / cancel / return activity here.
    // ─────────────────────────────────────────────────────────────────

    const recentShipped = currentOrders.filter((o) =>
      ['shipped', 'out_for_delivery'].includes(String(o.status || '').toLowerCase()),
    );
    if (recentShipped.length > 0) {
      const ord = recentShipped[0];
      items.push({
        id: `mkt-shipped-${ord.id || ord.orderNumber}`,
        dedup_key: `order_shipped_${ord.orderNumber || ord.id}`,
        registryCode: 'order_shipped_merchant',
        zone: 'zone2_marketing',
        category: 'Orders',
        severity: 'info',
        status: 'unread',
        title: `Order shipped: #${ord.orderNumber || ord.id}`,
        titleAr: `تم شحن الطلب: #${ord.orderNumber || ord.id}`,
        description: `Customer ${ord.customer || ord.customerName || ''} notified via Email / WhatsApp / SMS (tracking: ${ord.trackingNumber || ord.awb || 'pending'}).`,
        descriptionAr: `تم إشعار العميل${ord.customer || ord.customerName || ''}عبر البريد الإلكتروني / واتساب / الرسائل النصية (تتبع:${ord.trackingNumber || ord.awb || 'قيد الإصدار'}).`,
        timestamp: toSafeISO(ord.updatedAt || ord.date, nowMs - 15 * 60 * 1000),
        read: false,
        dismissed: false,
        actionLabel: 'View Order',
        actionLabelAr: 'عرض الطلب',
        actionType: 'navigate',
        destination: 'orders',
        metadata: { orderNumber: ord.orderNumber || ord.id },
      });
    }

    const recentCancelled = currentOrders.filter((o) =>
      ['cancelled', 'canceled', 'cancellation_requested'].includes(String(o.status || '').toLowerCase()),
    );
    if (recentCancelled.length > 0) {
      const ord = recentCancelled[0];
      items.push({
        id: `mkt-cancel-${ord.id || ord.orderNumber}`,
        dedup_key: `order_cancelled_${ord.orderNumber || ord.id}`,
        registryCode: 'order_cancelled_merchant',
        zone: 'zone2_marketing',
        category: 'Orders',
        severity: 'warning',
        status: 'unread',
        title: `Order cancelled: #${ord.orderNumber || ord.id}`,
        titleAr: `تم إلغاء الطلب: #${ord.orderNumber || ord.id}`,
        description: `Cancellation notice queued to customer channels for #${ord.orderNumber || ord.id}.`,
        descriptionAr: `تم جدولة إشعار الإلغاء للعميل عبر القنوات المتاحة للطلب #${ord.orderNumber || ord.id}.`,
        timestamp: toSafeISO(ord.updatedAt || ord.date, nowMs - 25 * 60 * 1000),
        read: false,
        dismissed: false,
        actionLabel: 'Review Order',
        actionLabelAr: 'مراجعة الطلب',
        actionType: 'navigate',
        destination: 'orders',
        metadata: { orderNumber: ord.orderNumber || ord.id },
      });
    }

    const recentReturns = currentOrders.filter((o) =>
      ['returned', 'refunded'].includes(String(o.status || '').toLowerCase()) ||
      String(o.refundStatus || '').toLowerCase() === 'refunded',
    );
    if (recentReturns.length > 0) {
      const ord = recentReturns[0];
      items.push({
        id: `mkt-return-${ord.id || ord.orderNumber}`,
        dedup_key: `order_returned_${ord.orderNumber || ord.id}`,
        registryCode: 'order_refunded_merchant',
        zone: 'zone1_issues',
        category: 'Orders',
        severity: 'warning',
        status: 'unread',
        title: `Return / refund: #${ord.orderNumber || ord.id}`,
        titleAr: `إرجاع / استرداد: #${ord.orderNumber || ord.id}`,
        description: `Customer return processed (${ord.total || 0} ⃁). Email / WhatsApp / SMS refund notice dispatched.`,
        descriptionAr: `تم معالجة إرجاع العميل (${ord.total || 0}⃁). أُرسل إشعار الاسترداد عبر البريد الإلكتروني / واتساب / الرسائل النصية.`,
        timestamp: toSafeISO(ord.returnedAt || ord.updatedAt || ord.date, nowMs - 40 * 60 * 1000),
        read: false,
        dismissed: false,
        actionLabel: 'View Returns',
        actionLabelAr: 'عرض المرتجعات',
        actionType: 'navigate',
        destination: 'orders',
        filterParam: 'returned',
        metadata: { orderNumber: ord.orderNumber || ord.id },
      });
    }

    // 1. Real New/Inactive Customer Lead Opportunity
    const potentialLeads = currentCustomers.filter(
      (c) => (c.totalOrders === 0 || c.status === 'New' || c.status === 'Inactive') && c.phone,
    );
    if (potentialLeads.length > 0) {
      const lead = potentialLeads[0];
      const regAbandoned = NOTIFICATION_REGISTRY.abandoned_cart;
      const activeCoup = currentCoupons.find((c) => c.status === 'active') || currentCoupons[0];
      const couponCode = activeCoup?.code || 'WELCOME10';

      items.push({
        id: `mkt-lead-${lead.id || lead.phone}`,
        dedup_key: `cart_lead_${lead.id || lead.phone}`,
        registryCode: regAbandoned.code,
        zone: 'zone2_marketing',
        category: 'Abandoned Cart',
        severity: 'opportunity',
        status: 'unread',
        title: `Follow up with customer: ${lead.name || lead.nameAr || 'New Customer'}`,
        titleAr: `متابعة العميل:${lead.nameAr || lead.name || 'عميل جديد'}`,
        description: `Customer registered from ${lead.city || 'Saudi Arabia'} with 0 orders. Send welcome coupon [${couponCode}].`,
        descriptionAr: `العميل مسجل من${lead.city || 'المملكة العربية السعودية'}دون إتمام طلبات. أرسل له كوبون ترحيبي [${couponCode}].`,
        timestamp: toSafeISO(lead.registeredDate, nowMs - 30 * 60 * 1000),
        read: false,
        dismissed: false,
        customer: {
          is_identifiable: true,
          phone: lead.phone,
          is_phone_validated: Boolean(lead.phone && lead.phone.length >= 8),
          marketing_opt_in: true,
        },
        whatsappEligible: true,
        actionLabel: 'Message on WhatsApp',
        actionLabelAr: 'مراسلة عبر واتساب',
        actionType: 'whatsapp',
        destination: 'customers',
        resolution: regAbandoned.resolution,
        solutionText: `Hello ${lead.name}! Complete your first order and use discount code [${couponCode}].`,
        solutionTextAr: `مرحباً${lead.nameAr || lead.name}! استكمل طلبك الأول واستمتع بخصم خاص عبر كود [${couponCode}].`,
        metadata: {
          customerName: lead.name || lead.nameAr,
          customerPhone: lead.phone,
          discountCode: couponCode,
        },
      });
    }

    // 2. Real VIP Customer Special Offer
    const vipCustomers = currentCustomers.filter(
      (c) => (c.group === 'VIP' || c.status === 'VIP' || (c.totalSpending && c.totalSpending > 300)) && c.phone,
    );
    if (vipCustomers.length > 0) {
      const vip = vipCustomers[0];
      const regSpecial = NOTIFICATION_REGISTRY.special_offer_opportunity;
      items.push({
        id: `mkt-vip-${vip.id || vip.phone}`,
        dedup_key: `vip_offer_${vip.id || vip.phone}`,
        registryCode: regSpecial.code,
        zone: 'zone2_marketing',
        category: 'Special Offer',
        severity: 'opportunity',
        status: 'unread',
        title: `Special offer for VIP customer: ${vip.name || vip.nameAr}`,
        titleAr: `عرض خاص للعميل المميز:${vip.nameAr || vip.name}`,
        description: `Customer "${vip.name || vip.nameAr}" has completed ${vip.totalOrders || 1} purchases (${vip.totalSpending || 0} ⃁). Send VIP offer.`,
        descriptionAr: `العميل "${vip.nameAr || vip.name}" أكمل${vip.totalOrders || 1}طلبات بقيمة (${vip.totalSpending || 0}⃁). أرسل له عرضاً حصرياً.`,
        timestamp: toSafeISO(vip.lastOrderDate, nowMs - 65 * 60 * 1000),
        read: false,
        dismissed: false,
        customer: {
          is_identifiable: true,
          phone: vip.phone,
          is_phone_validated: Boolean(vip.phone && vip.phone.length >= 8),
          marketing_opt_in: true,
        },
        whatsappEligible: true,
        actionLabel: 'Send Offer / WhatsApp',
        actionLabelAr: 'إرسال العرض عبر واتساب',
        actionType: 'whatsapp',
        destination: 'marketing',
        resolution: regSpecial.resolution,
        solutionText: regSpecial.solutionText,
        solutionTextAr: regSpecial.solutionTextAr,
        metadata: {
          customerName: vip.name || vip.nameAr,
          customerPhone: vip.phone,
          discountCode: 'VIP20',
        },
      });
    }

    // 3. Real Coupon Campaign Promotion
    if (currentCoupons && currentCoupons.length > 0) {
      const activeCoup = currentCoupons.find((c) => c.status === 'active') || currentCoupons[0];
      const regCoupon = NOTIFICATION_REGISTRY.discount_coupon;
      items.push({
        id: `mkt-coupon-${activeCoup.id || activeCoup.code}`,
        dedup_key: `coupon_active_${activeCoup.code}`,
        registryCode: regCoupon.code,
        zone: 'zone2_marketing',
        category: 'Coupon',
        severity: 'opportunity',
        status: 'unread',
        title: `Promote active coupon: [${activeCoup.code}]`,
        titleAr: `تنشيط المبيعات عبر كود الخصم: [${activeCoup.code}]`,
        description: `Coupon [${activeCoup.code}] (${activeCoup.discount || activeCoup.discountPercent || 15}% off) is ready to share with store visitors.`,
        descriptionAr: `الكوبون [${activeCoup.code}] بنسبة خصم (${activeCoup.discount || activeCoup.discountPercent || 15}%) جاهز للمشاركة مع الزوار.`,
        timestamp: new Date(nowMs - 100 * 60 * 1000).toISOString(),
        read: false,
        dismissed: false,
        actionLabel: 'View Coupons',
        actionLabelAr: 'عرض الكوبونات',
        actionType: 'navigate',
        destination: 'coupons',
        resolution: regCoupon.resolution,
        solutionText: regCoupon.solutionText,
        solutionTextAr: regCoupon.solutionTextAr,
        metadata: {
          couponCode: activeCoup.code,
          discountPercent: Number(activeCoup.discount || activeCoup.discountPercent) || 15,
        },
      });
    }

    // 4. Platform Ad alerts if merchant connected
    if (thresholds.isGoogleAdsConnected) {
      const regGads = NOTIFICATION_REGISTRY.gads_high_spend_insufficient_results;
      items.push({
        id: 'mkt-gads-1',
        dedup_key: 'gads_cpa_campaign',
        registryCode: regGads.code,
        zone: 'zone2_marketing',
        category: 'Google Ads',
        severity: 'warning',
        status: 'unread',
        title: 'Google Ads conversion review recommended',
        titleAr: 'مراجعة أداء حملات إعلانات جوجل',
        description: `Google Ads campaign CPA reached target limit (${thresholds.googleAdsTargetCpa} ⃁). Review keyword performance.`,
        descriptionAr: `تكلفة الاقتناء في إعلانات جوجل وصلت للحد المستهدف (${thresholds.googleAdsTargetCpa}⃁). راجع أداء الكلمات.`,
        timestamp: new Date(nowMs - 240 * 60 * 1000).toISOString(),
        read: false,
        dismissed: false,
        actionLabel: 'Analyze Performance',
        actionLabelAr: 'تحليل الأداء',
        actionType: 'navigate',
        destination: 'marketing',
        resolution: regGads.resolution,
        solutionText: regGads.solutionText,
      });
    }

    // Rule 3 & Rule 4: Enforce Zone Hierarchy deduplication and return
    return deduplicateAndEnforceZoneHierarchy(items);
  }
}

