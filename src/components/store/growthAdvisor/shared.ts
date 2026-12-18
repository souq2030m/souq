import type {
  GrowthActionTier,
  GrowthAllowedAction,
  GrowthRecommendation,
  GrowthSeverity,
  GrowthStage,
} from '../../../services/storeGrowthAdvisorApi';
import {
  GROWTH_TITLE_AR_BY_ACTION,
  growthLooksLatinOnly,
  isGrowthGenericTitleAr,
  resolveGrowthBenefitAr,
  resolveGrowthBodyAr,
  resolveGrowthTitleAr,
  translateGrowthStepToAr,
} from './growthLocaleCopy';

export type GrowthAdvisorView =
  | 'home'
  | 'opportunities'
  | 'opportunity_detail'
  | 'solutions_chat'
  | 'action_center'
  | 'action_detail'
  | 'execution'
  | 'reports'
  | 'settings'
  | 'activity_log';

export type OppFilter = 'all' | 'critical' | 'attention' | 'opportunity' | 'merchant_services';

export type ChatMsg = { role: 'user' | 'assistant'; content: string };

export function severityOf(rec: GrowthRecommendation): GrowthSeverity {
  return rec.severity || 'opportunity';
}

export function stageOf(rec: GrowthRecommendation): GrowthStage {
  if (rec.stage === 'during_order' || rec.stage === 'post_order' || rec.stage === 'pre_order') {
    return rec.stage;
  }
  const key = rec.action_key || '';
  if (
    [
      'process_stale_orders',
      'recover_unpaid_checkouts',
      'fix_order_total_mismatch',
      'complete_missing_order_info',
      'review_possible_duplicate_orders',
      'review_stale_pending_payments',
      'review_declined_payments',
      'fix_payment_amount_mismatch',
      'review_cancellation_spike',
      'review_abandoned_carts',
    ].includes(key)
  ) {
    return 'during_order';
  }
  if (
    [
      'feature_top_seller',
      'raise_basket_value',
      'improve_repeat_purchase',
      'process_preparing_overdue',
      'add_missing_shipment_tracking',
      'follow_overdue_deliveries',
      'fix_status_shipping_mismatch',
      'process_pending_returns',
      'process_pending_refunds',
      'review_low_ratings',
      'review_failed_deliveries',
      'review_high_return_products',
      'review_open_support_tickets',
      'review_orders_drop',
      'review_negative_recorded_profit',
    ].includes(key)
  ) {
    return 'post_order';
  }
  return 'pre_order';
}

export function hasMerchantServices(rec: GrowthRecommendation): boolean {
  return (rec.allowed_actions || []).some((a) => a.tier === 'merchant_services');
}

export function stageLabel(stage: GrowthStage, isAr: boolean): string {
  if (stage === 'during_order') return isAr ? 'أثناء الطلب' : 'During order';
  if (stage === 'post_order') return isAr ? 'بعد الطلب' : 'After order';
  return isAr ? 'قبل الطلب' : 'Before order';
}

export function categoryLabel(cat: string, isAr: boolean): string {
  const map: Record<string, { ar: string; en: string }> = {
    checkout_optimization: { ar: 'إتمام الشراء', en: 'Checkout' },
    sales_analytics: { ar: 'الطلبات والمخزون', en: 'Orders & stock' },
    product_recommendations: { ar: 'المنتجات', en: 'Products' },
    homepage_optimization: { ar: 'الصفحة الرئيسية', en: 'Homepage' },
    seo_optimization: { ar: 'الظهور في البحث', en: 'Search visibility' },
    whatsapp_automation: { ar: 'واتساب', en: 'WhatsApp' },
    marketing_campaigns: { ar: 'التسويق والسوشال', en: 'Marketing & social' },
    social_automation: { ar: 'التسويق والسوشال', en: 'Marketing & social' },
    upselling: { ar: 'نمو المبيعات', en: 'Sales growth' },
    cross_selling: { ar: 'قيمة السلة', en: 'Basket value' },
    customer_retention: { ar: 'إعادة الشراء', en: 'Retention' },
    abandoned_cart: { ar: 'السلال المتروكة', en: 'Abandoned cart' },
    abandoned_carts: { ar: 'السلال المتروكة', en: 'Abandoned carts' },
    loyalty_programs: { ar: 'برنامج الولاء', en: 'Loyalty' },
    ai_chatbot: { ar: 'مساعد المحادثة', en: 'Chat assistant' },
    ai_calling: { ar: 'المكالمات الذكية', en: 'Smart calling' },
  };
  const row = map[cat];
  if (row) return isAr ? row.ar : row.en;
  if (isAr && growthLooksLatinOnly(cat)) return 'تحسين المتجر';
  return isAr ? 'تحسين المتجر' : 'Store improvement';
}

export function tierLabel(tier: GrowthActionTier | string, isAr: boolean): string {
  const map: Record<string, { ar: string; en: string }> = {
    platform: { ar: 'المنصة', en: 'Platform' },
    diy: { ar: 'بنفسك', en: 'DIY' },
    ai: { ar: 'مساعدة ذكية', en: 'AI help' },
    upgrade: { ar: 'ترقية الباقة', en: 'Upgrade' },
    merchant_services: { ar: 'خدمات التاجر', en: 'Merchant Services' },
  };
  const row = map[tier] || map.platform;
  return isAr ? row.ar : row.en;
}

export function severityLabel(sev: GrowthSeverity, isAr: boolean): string {
  if (sev === 'critical') return isAr ? 'حرج' : 'Critical';
  if (sev === 'attention') return isAr ? 'تحسين' : 'High';
  return isAr ? 'متوسط' : 'Medium';
}

export function titleOf(r: GrowthRecommendation, isAr: boolean): string {
  if (isAr) {
    const t = (r.title_ar || '').trim();
    const en = (r.title_en || r.feature_name || '').trim();
    // Reject generic «إشارة المتجر» so action_key / EN maps restore UNIQUE titles
    if (t && !growthLooksLatinOnly(t) && !isGrowthGenericTitleAr(t)) return t;
    return resolveGrowthTitleAr(r.action_key || '', t, en, r.category || '');
  }
  return (r.title_en || '').trim() || r.feature_name || 'Store signal';
}

export function bodyOf(r: GrowthRecommendation, isAr: boolean): string {
  if (isAr) {
    return resolveGrowthBodyAr(
      r.action_key || '',
      r.body_ar || '',
      r.body_en || r.problem_identified || ''
    );
  }
  return (r.body_en || '').trim() || r.problem_identified || 'Settings missing or a store opportunity.';
}

export function benefitOf(r: GrowthRecommendation, isAr: boolean): string {
  const en = (r.expected_benefit_en || r.expected_benefit || '').trim();
  if (!isAr) return en || '—';
  const ar = (r.expected_benefit_ar || '').trim();
  if (ar && !growthLooksLatinOnly(ar)) return ar;
  return resolveGrowthBenefitAr(r.action_key || '', en || ar) || '—';
}

export function stepsOf(r: GrowthRecommendation, isAr: boolean): string[] {
  if (isAr) {
    const arSteps = (r.implementation_steps_ar || []).filter(Boolean);
    if (arSteps.length) {
      return arSteps.map((s) => (growthLooksLatinOnly(s) ? translateGrowthStepToAr(s) : s));
    }
    const enSteps = (r.implementation_steps || []).filter(Boolean);
    return enSteps.map((s) => translateGrowthStepToAr(s));
  }
  return (r.implementation_steps || []).filter(Boolean);
}

export function reasonOf(r: GrowthRecommendation, isAr: boolean): string {
  if (isAr) {
    const body = resolveGrowthBodyAr(
      r.action_key || '',
      r.body_ar || '',
      r.body_en || r.problem_identified || ''
    );
    if (body && body !== 'إعداد ناقص أو فرصة لهذا المتجر.') return body;
    return 'مبني على سجلات هذا المتجر فقط.';
  }
  return (r.reason || r.problem_identified || '').trim() || 'Based on this store_id records only.';
}

/** Accepted plan / chat lines: never show raw English chrome in AR locale. */
export function localizeGrowthPlanLines(text: string, isAr: boolean): string[] {
  const raw = (text || '').trim();
  if (!raw) return [];
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!isAr) return lines;
  return lines.map((line) => {
    const m = /^(\d+[).\]]\s*)(.*)$/.exec(line);
    if (m) {
      const rest = m[2].trim();
      if (!growthLooksLatinOnly(rest)) return line;
      return `${m[1]}${translateGrowthStepToAr(rest)}`;
    }
    if (!growthLooksLatinOnly(line)) return line;
    return translateGrowthStepToAr(line);
  });
}

export function recommendationStatusLabel(status: string, isAr: boolean): string {
  const map: Record<string, { ar: string; en: string }> = {
    pending: { ar: 'بانتظار', en: 'Pending' },
    approved: { ar: 'معتمد', en: 'Approved' },
    executing: { ar: 'قيد التنفيذ', en: 'Executing' },
    completed: { ar: 'مكتمل', en: 'Completed' },
    skipped: { ar: 'مؤجّل', en: 'Skipped' },
    failed: { ar: 'فشل', en: 'Failed' },
  };
  const row = map[status];
  if (row) return isAr ? row.ar : row.en;
  return isAr ? 'غير معروف' : status || 'Unknown';
}

export function executionResultLabel(result: string, isAr: boolean): string {
  const map: Record<string, { ar: string; en: string }> = {
    pending: { ar: 'بانتظار', en: 'Pending' },
    success: { ar: 'ناجح', en: 'Success' },
    failed: { ar: 'فشل', en: 'Failed' },
    rolled_back: { ar: 'تم التراجع', en: 'Rolled back' },
  };
  const row = map[result];
  if (row) return isAr ? row.ar : row.en;
  return isAr ? 'غير معروف' : result || 'Unknown';
}

export function verificationTypeLabel(type: string | undefined | null, isAr: boolean): string {
  const t = (type || 'instant').toLowerCase();
  if (t === 'instant') return isAr ? 'فوري' : 'Instant';
  if (t === 'monitoring') return isAr ? 'متابعة' : 'Monitoring';
  if (t === 'waiting_external' || t === 'external_wait') return isAr ? 'انتظار خارجي' : 'External wait';
  return isAr ? 'فوري' : 'Instant';
}

export function actionTitleFromKey(
  actionKey: string,
  isAr: boolean,
  rec?: GrowthRecommendation | null
): string {
  if (rec) return titleOf(rec, isAr);
  const key = actionKey.trim();
  if (isAr) {
    return (
      resolveGrowthTitleAr(key) ||
      GROWTH_TITLE_AR_BY_ACTION[key] ||
      (key ? `فرصة: ${key.replace(/_/g, ' ')}` : 'إجراء المتجر')
    );
  }
  return key.replace(/_/g, ' ') || 'Action';
}

export function allowedActionLabel(a: GrowthAllowedAction, isAr: boolean): string {
  if (isAr) {
    const ar = (a.label_ar || '').trim();
    if (ar && !growthLooksLatinOnly(ar)) return ar;
    return 'خيار من المنصة';
  }
  return (a.label_en || a.label_ar || a.id || '').trim() || 'Option';
}

/** AI / DIY options need an explicit Yes before accept (merchant_approval). Platform open_* can still ask Yes. */
export function needsMerchantApprovalBeforeAccept(a: GrowthAllowedAction): boolean {
  const tier = a.tier || 'platform';
  if (tier === 'ai' || tier === 'diy') return true;
  if (tier === 'merchant_services') return true;
  return true; // platform open paths also save plan only after Yes
}

export function isMerchantApprovalYes(message: string, isAr: boolean): boolean {
  const t = message.trim().toLowerCase();
  if (!t) return false;
  if (/^(yes|y|ok|okay|approve|approved|agree)$/i.test(t)) return true;
  if (/^(نعم|موافق|موافقة|أوافق|اوافق|تمام|حسنًا|حسنا)$/u.test(message.trim())) return true;
  if (isAr && /^(نعم|موافق)/u.test(message.trim())) return true;
  return false;
}

export function buildGrowthOptionPlan(
  rec: GrowthRecommendation,
  option: GrowthAllowedAction,
  isAr: boolean
): string {
  const optionId = option.id || '';
  const support = (rec.supporting_store_data || {}) as Record<string, unknown>;
  const stale = Number(support.stale_pending_orders || 0) || 0;
  const key = rec.action_key || '';

  if (key === 'process_stale_orders') {
    if (optionId === 'ai_prioritize_plan') {
      return isAr
        ? `خطة الأولوية المقترحة (بدون تنفيذ تلقائي):\n1) افتح الطلبات المعلّقة/قيد المعالجة الأقدم أولاً${stale > 0 ? ` (حوالي ${stale} طلب معلّق).` : '.'}\n2) راجع حالة الدفع لكل طلب قبل تغيير الحالة.\n3) عالج الأقدم: حدّث إلى قيد التجهيز أو تم الشحن أو مكتمل — أو ألغِ مع سبب واضح.\n4) إن كان واتساب مفعّلاً، أبلغ العميل بالتحديث.\n5) بعد المعالجة شغّل التحقق من المنصة.\n\nهل توافق على هذه الخطة؟ اكتب «نعم» للموافقة — لن يُنفَّذ شيء بدون موافقتك.`
        : `Proposed priority plan (no auto-execute):\n1) Open oldest pending/processing orders first${stale > 0 ? ` (~${stale} stale).` : '.'}\n2) Check payment status before changing order status.\n3) Handle oldest: set preparing, shipped, or completed — or cancel with a clear reason.\n4) If WhatsApp is configured, notify the customer.\n5) Run platform verify after processing.\n\nDo you approve? Reply Yes — nothing runs without your approval.`;
    }
    if (optionId === 'ai_status_plan') {
      return isAr
        ? `مسارات الحالة المتاحة في المنصة (اختر مساراً):\n• قيد التجهيز (preparing) — الطلب مدفوع ويُجهَّز\n• تم الشحن (shipped) / خرج للتسليم — بعد تسليم للشحن\n• مكتمل (completed/delivered) — عند وصول الطلب\n• إلغاء (cancelled) — مع سبب واضح للعميل\n\nخطوات التنفيذ بعد موافقتك:\n1) افتح صفحة الطلبات وفلتر المعلّق/قيد المعالجة.\n2) لكل طلب قديم: اختر المسار المناسب يدوياً (لا تغيير جماعي تلقائي).\n3) احفظ ثم شغّل التحقق من مستشار النمو.\n\nأي مسار تريد اعتماده أولاً؟ أو اكتب «نعم» لاعتماد خطة المراجعة اليدوية أعلاه — بدون موافقة لا تنفيذ.`
        : `Available status paths on the platform (pick a path):\n• preparing — paid order being prepared\n• shipped / out_for_delivery — after handover to courier\n• completed / delivered — when fulfilled\n• cancelled — with a clear customer reason\n\nSteps after your approval:\n1) Open Orders and filter pending/processing.\n2) For each stale order: pick the right status manually (no silent bulk auto-change).\n3) Save, then run Growth Advisor verify.\n\nWhich path first? Or reply Yes to adopt this guided review plan — nothing executes without approval.`;
    }
    if (optionId === 'open_orders') {
      return isAr
        ? `سأفتح لك مسار صفحة الطلبات للمراجعة اليدوية.\n1) راجع الأقدم أولاً.\n2) حدّث الحالة يدوياً.\n3) ارجع للتحقق من المنصة.\n\nاكتب «نعم» لحفظ هذه الخطة — التنفيذ اليدوي من صفحة الطلبات فقط.`
        : `I will guide you to the Orders page for manual review.\n1) Review oldest first.\n2) Update status manually.\n3) Return for platform verify.\n\nReply Yes to save this plan — execution stays manual on Orders.`;
    }
  }

  const steps = stepsOf(rec, isAr);
  if (option.tier === 'ai' || optionId === 'ai_review_plan' || optionId === 'ai_steps') {
    const lines = [isAr ? 'الخطة المقترحة (بدون تنفيذ تلقائي):' : 'Proposed plan (no auto-execute):'];
    if (steps.length) {
      steps.forEach((s, i) => lines.push(`${i + 1}) ${s}`));
    } else {
      lines.push(isAr ? '1) افتح شاشة المنصة المرتبطة.' : '1) Open the linked admin screen.');
      lines.push(isAr ? '2) صحّح الصفوف من بيانات هذا المتجر فقط.' : '2) Fix rows from this store_id only.');
      lines.push(isAr ? '3) شغّل التحقق من المنصة.' : '3) Run platform verify.');
    }
    lines.push('');
    lines.push(
      isAr
        ? 'هل توافق؟ اكتب «نعم» للموافقة — لن يُنفَّذ شيء بدون موافقتك.'
        : 'Do you approve? Reply Yes — nothing runs without your approval.'
    );
    return lines.join('\n');
  }

  if (option.tier === 'merchant_services') {
    return isAr
      ? 'خدمات التاجر: يمكن لفريق الخدمات مساعدتك بعد اعتمادك.\nاكتب «نعم» لحفظ طلب المساعدة — بدون موافقة لا يُسجَّل تنفيذ.'
      : 'Merchant Services can help after you approve.\nReply Yes to save the help request — nothing is marked done without approval.';
  }

  if ((option.id || '').startsWith('open_')) {
    return isAr
      ? 'مسار المنصة: افتح الشاشة المرتبطة، طبّق الإعداد يدوياً، ثم شغّل التحقق.\nاكتب «نعم» لحفظ الخطة.'
      : 'Platform path: open the linked screen, apply settings manually, then verify.\nReply Yes to save the plan.';
  }

  return isAr
    ? `تم اختيار «${allowedActionLabel(option, true)}». اكتب «نعم» للموافقة — بدون موافقة لا تنفيذ تلقائي.`
    : `Selected “${allowedActionLabel(option, false)}”. Reply Yes to approve — no auto-execute without approval.`;
}

export function activityLogStatusLabel(status: string, isAr: boolean, isExecutionRow: boolean): string {
  if (isExecutionRow) return executionResultLabel(status, isAr);
  return recommendationStatusLabel(status, isAr);
}

/** Prefer Arabic chrome; hide raw English API messages in AR locale when no Arabic script present. */
export function growthToastMessage(
  isAr: boolean,
  serverMessage: string | undefined | null,
  fallbackAr: string,
  fallbackEn: string
): string {
  const msg = (serverMessage || '').trim();
  if (!msg) return isAr ? fallbackAr : fallbackEn;
  if (isAr && /[a-zA-Z]/.test(msg) && !/[\u0600-\u06FF]/.test(msg)) return fallbackAr;
  return msg;
}

export function executionDetailText(isAr: boolean, error?: string | null, result?: string): string {
  const err = (error || '').trim();
  if (err) {
    const hasArabic = /[\u0600-\u06FF]/.test(err);
    if (isAr && !hasArabic && /[a-z]/i.test(err)) {
      return 'تعذر إكمال التنفيذ — راجع الإعداد في لوحة التحكم.';
    }
    return err;
  }
  if (result) return executionResultLabel(result, isAr);
  return '—';
}

export function tabFromUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url, window.location.origin);
    return u.searchParams.get('tab');
  } catch {
    const m = /[?&]tab=([^&]+)/.exec(url);
    return m?.[1] ? decodeURIComponent(m[1]) : null;
  }
}

export function formatSar(n: number, isAr: boolean): string {
  const v = Number.isFinite(n) ? n : 0;
  const formatted = v.toLocaleString(isAr ? 'ar-SA' : 'en-SA', {
    maximumFractionDigits: v % 1 === 0 ? 0 : 2,
  });
  return isAr ? `${formatted} ر.س` : `SAR ${formatted}`;
}

export function healthGradeLabel(score: number, isAr: boolean): string {
  if (score >= 80) return isAr ? 'ممتاز' : 'Good';
  if (score >= 55) return isAr ? 'متوسط' : 'Fair';
  return isAr ? 'يحتاج تحسين' : 'Needs work';
}

export const cardClass =
  'rounded-2xl border border-[color:var(--border)] bg-[color:var(--surface)] shadow-sm';
export const pillActive =
  'bg-[color:var(--portal-cta)] text-white border-[color:var(--portal-cta)]';
export const pillIdle =
  'border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--muted)] hover:border-[color:var(--accent)]';
