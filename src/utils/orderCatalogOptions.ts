/**
 * Single source of truth for Orders filters / dropdowns.
 * Arabic labels match merchant-approved Souq Orders chrome exactly.
 */

export type LabeledOption = { value: string; labelEn: string; labelAr: string };

/** حالة الطلب — Order Status (filter + change lists; All = filter-only) */
export const ORDER_STATUS_CATALOG: LabeledOption[] = [
  { value: 'draft', labelEn: 'Draft', labelAr: 'مسودة' },
  { value: 'deleted', labelEn: 'Deleted', labelAr: 'محذوف' },
  { value: 'pending', labelEn: 'Pending Payment', labelAr: 'بانتظار الدفع' },
  { value: 'partially_paid', labelEn: 'Partially Paid', labelAr: 'مدفوع جزئياً' },
  { value: 'pending_review', labelEn: 'Pending Review', labelAr: 'بانتظار المراجعة' },
  { value: 'approved', labelEn: 'Approved', labelAr: 'تم الاعتماد' },
  // Distinct from KPI bucket "In Progress" (قيد التنفيذ) — no language mix / no duplicate AR label
  { value: 'processing', labelEn: 'Processing', labelAr: 'قيد المعالجة' },
  { value: 'completed', labelEn: 'Completed', labelAr: 'تم التنفيذ' },
  { value: 'out_for_delivery', labelEn: 'Out for Delivery', labelAr: 'جاري التوصيل' },
  { value: 'delivered', labelEn: 'Delivered', labelAr: 'تم التوصيل' },
  { value: 'shipped', labelEn: 'Shipped', labelAr: 'تم الشحن' },
  { value: 'cancelled', labelEn: 'Cancelled', labelAr: 'ملغي' },
  { value: 'returned', labelEn: 'Returned', labelAr: 'مسترجع' },
  { value: 'return_in_progress', labelEn: 'Return in Progress', labelAr: 'قيد الإسترجاع' },
  { value: 'rfq', labelEn: 'Request for Quotation (RFQ)', labelAr: 'طلب عرض سعر' },
];

/** Filter chip for الكل / All — not a persisted order status */
export const ORDER_STATUS_FILTER_ALL: LabeledOption = {
  value: 'all',
  labelEn: 'All',
  labelAr: 'الكل',
};

/** مصدر / قناة الطلب — Order Source / Channel (complete BAQI list; include X + Telegram) */
export const ORDER_SOURCE_CATALOG: LabeledOption[] = [
  { value: 'Direct', labelEn: 'Direct / Store', labelAr: 'مباشر / متجر' },
  { value: 'Website', labelEn: 'Website', labelAr: 'الموقع الإلكتروني' },
  { value: 'TikTok', labelEn: 'TikTok', labelAr: 'تيك توك' },
  { value: 'Snapchat', labelEn: 'Snapchat', labelAr: 'سناب شات' },
  { value: 'Instagram', labelEn: 'Instagram', labelAr: 'إنستغرام' },
  { value: 'WhatsApp', labelEn: 'WhatsApp', labelAr: 'واتساب' },
  { value: 'Facebook', labelEn: 'Facebook', labelAr: 'فيسبوك' },
  { value: 'X', labelEn: 'X (Twitter)', labelAr: 'إكس (تويتر)' },
  { value: 'Telegram', labelEn: 'Telegram', labelAr: 'تيليجرام' },
  { value: 'Google Ads', labelEn: 'Google Ads', labelAr: 'إعلانات جوجل' },
  { value: 'YouTube', labelEn: 'YouTube', labelAr: 'يوتيوب' },
  { value: 'Organic Search', labelEn: 'Organic Search', labelAr: 'بحث مجاني' },
  { value: 'Referral', labelEn: 'Referral', labelAr: 'إحالة' },
  { value: 'AI Assistant', labelEn: 'AI Assistant', labelAr: 'مساعد الذكاء الاصطناعي' },
  { value: 'Other', labelEn: 'Other', labelAr: 'أخرى' },
];

/** حالة الدفع — Payment Status (filter + edit; All = filter-only) */
export const PAYMENT_STATUS_CATALOG: LabeledOption[] = [
  { value: 'Paid', labelEn: 'Paid', labelAr: 'مدفوع' },
  { value: 'Pending Payment', labelEn: 'Pending Payment', labelAr: 'بانتظار الدفع' },
  { value: 'Payment Failed', labelEn: 'Payment Failed', labelAr: 'فشلت عملية الدفع' },
  { value: 'Refunded', labelEn: 'Refunded', labelAr: 'مسترد' },
  { value: 'Partially Paid', labelEn: 'Partially Paid', labelAr: 'مدفوع جزئياً' },
  { value: 'Partially Refunded', labelEn: 'Partially Refunded', labelAr: 'مسترجع جزئياً' },
  { value: 'Unpaid', labelEn: 'Unpaid', labelAr: 'غير مدفوع' },
];

export const PAYMENT_STATUS_FILTER_ALL: LabeledOption = {
  value: 'all',
  labelEn: 'All Payment Statuses',
  labelAr: 'جميع حالات الدفع',
};

/** شركة الشحن — Shipping Company */
export const SHIPPING_COMPANY_CATALOG: LabeledOption[] = [
  { value: 'Free Shipping', labelEn: 'Free Shipping', labelAr: 'شحن مجاني' },
  { value: 'J&T Express', labelEn: 'J&T Express', labelAr: 'جي اند تي اكسبريس' },
  { value: 'DHL Express', labelEn: 'DHL Express', labelAr: 'DHL Express' },
  { value: 'Aymakan', labelEn: 'Aymakan', labelAr: 'أي مكان' },
  { value: 'SMSA', labelEn: 'SMSA', labelAr: 'سمسا' },
  { value: 'Aramex', labelEn: 'Aramex', labelAr: 'أرامكس' },
  { value: 'Redbox', labelEn: 'Redbox', labelAr: 'ريدبوكس' },
];

/**
 * حالة / طريقة الدفع — Payment Method (UNIQUE labels only).
 * Aliases (atm→mada, bank_transfer→bank, card→credit_card) live in PAYMENT_METHOD_ALIASES
 * so filters still match legacy stored values without duplicate dropdown rows.
 */
export const PAYMENT_METHOD_CATALOG: LabeledOption[] = [
  { value: 'visa', labelEn: 'Visa', labelAr: 'فيزا' },
  { value: 'visa_mc', labelEn: 'Visa/MC', labelAr: 'فيزا / ماستركارد' },
  { value: 'credit_card', labelEn: 'Credit Card', labelAr: 'بطاقة ائتمانية' },
  { value: 'apple', labelEn: 'Apple Pay', labelAr: 'أبل باي' },
  { value: 'paypal', labelEn: 'PayPal', labelAr: 'باي بال' },
  { value: 'mada', labelEn: 'Mada', labelAr: 'مدى' },
  { value: 'customer_wallet', labelEn: 'Customer Wallet', labelAr: 'محفظة العميل' },
  { value: 'samsung', labelEn: 'Samsung Pay', labelAr: 'سامسونج باي' },
  { value: 'tamara', labelEn: 'Tamara', labelAr: 'تمارا' },
  { value: 'tabby', labelEn: 'Tabby', labelAr: 'تابي' },
  { value: 'mispay', labelEn: 'MIS Pay', labelAr: 'ام اي اس باي' },
  { value: 'madfoat', labelEn: 'Madfoat', labelAr: 'مدفوع' },
  { value: 'stc', labelEn: 'stc pay', labelAr: 'أس تي سي باي' },
  { value: 'googlepay', labelEn: 'Google Pay', labelAr: 'جوجل باي' },
  { value: 'bank', labelEn: 'Bank Transfer', labelAr: 'تحويل بنكي' },
  { value: 'cod', labelEn: 'Cash on Delivery', labelAr: 'الدفع عند الاستلام' },
];

/** Legacy / synonym keys → canonical catalog `value` */
export const PAYMENT_METHOD_ALIASES: Record<string, string> = {
  atm: 'mada',
  bank_transfer: 'bank',
  card: 'credit_card',
  cash: 'cod',
  'cash on delivery': 'cod',
  'bank transfer': 'bank',
  'apple pay': 'apple',
  'google pay': 'googlepay',
  'samsung pay': 'samsung',
  'customer wallet': 'customer_wallet',
  'mis pay': 'mispay',
  'stc pay': 'stc',
  'credit card': 'credit_card',
  'visa/mc': 'visa_mc',
  مدى: 'mada',
  'تحويل بنكي': 'bank',
  'الدفع عند الاستلام': 'cod',
};

const PAYMENT_METHOD_MATCH_KEYS: Record<string, string[]> = {
  apple: ['apple pay', 'apple', 'أبل'],
  googlepay: ['google pay', 'googlepay', 'جوجل'],
  samsung: ['samsung pay', 'samsung', 'سامسونج'],
  customer_wallet: ['customer wallet', 'wallet', 'محفظة'],
  mispay: ['mis pay', 'mispay', 'ام اي اس'],
  madfoat: ['madfoat', 'madfooat', 'مدفوع'],
  stc: ['stc pay', 'stc', 'أس تي سي', 'اس تي سي'],
  bank: ['bank transfer', 'bank', 'تحويل', 'bank_transfer'],
  visa: ['visa', 'فيزا'],
  visa_mc: ['visa/mc', 'visa', 'mastercard', 'master', 'ماستركارد'],
  credit_card: ['credit card', 'card', 'بطاقة'],
  mada: ['mada', 'مدى', 'atm'],
  paypal: ['paypal', 'باي بال'],
  tamara: ['tamara', 'تمارا'],
  tabby: ['tabby', 'تابي'],
  cod: ['cod', 'cash', 'استلام', 'cash on delivery'],
};

export function catalogLabel(opt: LabeledOption, isAr: boolean): string {
  return isAr ? opt.labelAr : opt.labelEn;
}

/** Normalize any raw payment string to a catalog `value` when possible. */
export function canonicalizePaymentMethodValue(raw: string | null | undefined): string {
  const text = String(raw || '').trim();
  if (!text) return '';
  const key = text.toLowerCase();
  if (PAYMENT_METHOD_ALIASES[key]) return PAYMENT_METHOD_ALIASES[key];
  if (PAYMENT_METHOD_ALIASES[text]) return PAYMENT_METHOD_ALIASES[text];
  const byValue = PAYMENT_METHOD_CATALOG.find((o) => o.value.toLowerCase() === key);
  if (byValue) return byValue.value;
  const byLabel = PAYMENT_METHOD_CATALOG.find(
    (o) => o.labelEn.toLowerCase() === key || o.labelAr === text,
  );
  if (byLabel) return byLabel.value;
  for (const [canon, keys] of Object.entries(PAYMENT_METHOD_MATCH_KEYS)) {
    if (keys.some((k) => key.includes(k.toLowerCase()) || text.includes(k))) return canon;
  }
  return key;
}

/** Persist value for order edit forms (matches Order.paymentMethod style). */
export function paymentMethodPersistValue(opt: LabeledOption): string {
  if (opt.value === 'cod') return 'COD';
  return opt.labelEn;
}

/** PortalSelect / native <option> list — same across dashboard filters. */
export function paymentMethodFilterOptions(
  isAr: boolean,
  allLabel?: string,
): Array<{ value: string; label: string }> {
  const all = { value: 'all', label: allLabel ?? (isAr ? 'الكل' : 'All') };
  return [
    all,
    ...PAYMENT_METHOD_CATALOG.map((opt) => ({
      value: opt.value,
      label: catalogLabel(opt, isAr),
    })),
  ];
}

export function orderMatchesPaymentMethodFilter(
  orderMethod: string | null | undefined,
  filter: string | null | undefined,
): boolean {
  if (!filter || filter === 'all') return true;
  const pm = String(orderMethod || '').toLowerCase();
  if (!pm) return false;
  const target = canonicalizePaymentMethodValue(filter);
  if (pm === target || pm.includes(target) || target.includes(pm)) return true;
  const keys = PAYMENT_METHOD_MATCH_KEYS[target] || [target];
  if (keys.some((k) => pm.includes(k.toLowerCase()))) return true;
  const opt = PAYMENT_METHOD_CATALOG.find((o) => o.value === target);
  if (opt) {
    const en = opt.labelEn.toLowerCase();
    if (pm === en || pm.includes(en) || opt.labelAr === String(orderMethod || '').trim()) return true;
  }
  return canonicalizePaymentMethodValue(orderMethod) === target;
}

export function findCatalogLabel(
  list: LabeledOption[],
  value: string | null | undefined,
  isAr: boolean,
): string {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (list === PAYMENT_METHOD_CATALOG) {
    const canon = canonicalizePaymentMethodValue(raw);
    const byCanon = list.find((o) => o.value === canon);
    if (byCanon) return catalogLabel(byCanon, isAr);
  }
  const hit =
    list.find((o) => o.value.toLowerCase() === raw.toLowerCase()) ||
    list.find(
      (o) =>
        o.labelEn.toLowerCase() === raw.toLowerCase() ||
        o.labelAr === raw ||
        raw.toLowerCase().includes(o.value.toLowerCase()),
    );
  return hit ? catalogLabel(hit, isAr) : raw;
}
