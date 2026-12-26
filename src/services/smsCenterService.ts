/**
 * Souq Point – SMS Center API Client & Segment Calculator
 * Strictly store_id isolated, zero mock data, real provider status only.
 */

import { apiFetch } from '../api/client';

export type SmsCenterTab =
  | 'overview'
  | 'order-notifications'
  | 'customer-messages'
  | 'campaigns'
  | 'templates'
  | 'wallet'
  | 'reports'
  | 'settings';

export type SmsProviderKey = 'none' | 'taqnyat' | 'unifonic' | 'msegat' | 'twilio';

export interface SmsWalletSummary {
  balance_sms: number;
  total_purchased_sms: number;
  total_used_sms: number;
  currency: string;
  updated_at: string | null;
}

export interface SmsPackage {
  code: string;
  name_en: string;
  name_ar: string;
  sms_count: number;
  price_sar: number;
  unit_price_sar: number;
  popular: boolean;
  validity_days: number;
}

export interface SmsWalletTransaction {
  id: string;
  store_id: string;
  type: 'package_purchase' | 'sms_usage' | 'refund' | 'adjustment';
  package_code: string | null;
  package_name: string | null;
  sms_delta: number;
  amount_sar: number;
  balance_after: number;
  payment_status: 'completed' | 'pending_payment' | 'failed';
  payment_method: string | null;
  reference_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface SmsPublicSettings {
  store_id: string;
  enabled: boolean;
  provider: SmsProviderKey;
  provider_ready: boolean;
  provider_status_reason: string | null;
  provider_status_reason_ar: string | null;
  sender_id: string;
  sender_status: 'unverified' | 'pending' | 'approved' | 'rejected';
  default_language: 'ar' | 'en';
  merchant_alert_phone: string;
  provider_base_url: string;
  provider_username: string;
  has_api_key: boolean;
  api_key_masked: string;
  has_app_sid: boolean;
  app_sid_masked: string;
  has_webhook_secret: boolean;
  webhook_secret_masked: string;
  cost_per_sms_sar: number;
  low_balance_threshold: number;
  quiet_hours_enabled: boolean;
  quiet_hours_start: string;
  quiet_hours_end: string;
  require_marketing_consent: boolean;
  opt_out_footer_ar: string;
  opt_out_footer_en: string;
  updated_at: string | null;
}

export interface SmsUsagePoint {
  date: string;
  sent: number;
  delivered: number;
  failed: number;
  segments?: number;
  cost_sar?: number;
}

export interface SmsMessageRecord {
  id: string;
  store_id?: string;
  message_type: 'order' | 'customer' | 'marketing' | 'campaign' | 'test';
  event_key: string | null;
  audience_role?: 'customer' | 'merchant';
  campaign_id?: string | null;
  order_id?: string | null;
  order_number?: string | null;
  customer_id?: string | null;
  customer_name: string | null;
  recipient_phone: string;
  sender_id?: string | null;
  language?: string;
  encoding?: 'GSM-7' | 'UCS-2';
  segments: number;
  body: string;
  status: 'queued' | 'scheduled' | 'sent' | 'delivered' | 'failed' | 'blocked' | 'not_configured';
  provider: string;
  provider_message_id?: string | null;
  provider_http_status?: number | null;
  error_message: string | null;
  cost_sar: number;
  scheduled_at?: string | null;
  sent_at?: string | null;
  delivered_at?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface SmsOverviewResponse {
  days: number;
  wallet: SmsWalletSummary;
  kpis: {
    balance_sms: number;
    messages_sent: number;
    delivered: number;
    failed: number;
    scheduled: number;
    blocked: number;
    delivery_rate: number;
    failure_rate: number;
    total_cost_sar: number;
    total_segments: number;
  };
  usage_series: SmsUsagePoint[];
  recent_messages: SmsMessageRecord[];
  integrations: {
    provider_ready: boolean;
    provider: SmsProviderKey;
    order_notifications_active: boolean;
    active_order_rules_count: number;
    templates_count: number;
    campaigns_count: number;
    low_balance: boolean;
  };
  settings: SmsPublicSettings;
}

export interface SmsOrderRule {
  id: string;
  store_id: string;
  event_key: string;
  enabled: boolean;
  notify_customer: boolean;
  notify_merchant: boolean;
  language_mode: 'auto' | 'ar' | 'en';
  customer_body_ar: string;
  customer_body_en: string;
  merchant_body_ar: string;
  merchant_body_en: string;
  updated_at: string | null;
}

export interface SmsTemplate {
  id: string;
  store_id: string;
  name: string;
  name_ar: string;
  category: 'order' | 'shipping' | 'payment' | 'marketing' | 'customer' | 'coupon';
  language: 'ar' | 'en' | 'both';
  body_ar: string;
  body_en: string;
  variables: string[];
  is_system: boolean;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

export interface SmsCustomerRecipient {
  id: string;
  name: string;
  phone: string;
  phone_e164: string | null;
  valid_phone: boolean;
  email: string;
  orders_count: number;
  total_spent: number;
  segment: string;
  marketing_consent: boolean;
  sms_opt_out: boolean;
  preferred_language: string;
  created_at: string;
}

export interface SmsCouponRef {
  id: string;
  code: string;
  type: string;
  value: number;
  active: boolean;
}

export interface SmsProductRef {
  id: string;
  name: string;
  name_ar: string;
  slug: string;
  price: number;
  stock: number | null;
}

export interface SmsRecipientsSummary {
  counts: {
    total_customers: number;
    valid_phone_customers: number;
    vip_customers: number;
    repeat_buyers: number;
    marketing_consented: number;
    opted_out: number;
  };
  customers: SmsCustomerRecipient[];
  coupons: SmsCouponRef[];
  products: SmsProductRef[];
  cost_per_sms_sar: number;
}

export interface SmsCampaign {
  id: string;
  store_id: string;
  name: string;
  description: string | null;
  campaign_type: 'promotion' | 'coupon' | 'product_launch' | 'abandoned_cart' | 'vip_offer' | 'back_in_stock';
  status: 'draft' | 'scheduled' | 'sending' | 'completed' | 'partial' | 'failed' | 'cancelled';
  language: 'ar' | 'en';
  message_body: string;
  template_id: string | null;
  coupon_id: string | null;
  coupon_code: string | null;
  product_id: string | null;
  audience_type: 'all_customers' | 'vip' | 'repeat_buyers' | 'marketing_consented';
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  total_targeted: number;
  total_eligible: number;
  total_skipped_consent: number;
  total_skipped_optout: number;
  total_sent: number;
  total_delivered: number;
  total_failed: number;
  estimated_sms_units: number;
  actual_cost_sar: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SmsOptOutItem {
  id: string;
  store_id: string;
  phone: string;
  customer_id: string | null;
  customer_name: string | null;
  source: string;
  reason: string | null;
  created_at: string;
}

export interface SmsReportsResponse {
  days: number;
  by_type: Array<{
    message_type: string;
    total: number;
    sent: number;
    delivered: number;
    failed: number;
    blocked: number;
    segments: number;
    cost_sar: number;
  }>;
  by_status: Array<{ status: string; count: number; cost_sar: number }>;
  daily: SmsUsagePoint[];
  failure_reasons: Array<{ reason: string; count: number }>;
  campaigns: Array<{
    id: string;
    name: string;
    status: string;
    total_targeted: number;
    total_eligible: number;
    total_sent: number;
    total_delivered: number;
    total_failed: number;
    actual_cost_sar: number;
    created_at: string;
  }>;
}

export interface SmsSegmentMetrics {
  encoding: 'GSM-7' | 'UCS-2';
  characters: number;
  segments: number;
  perSegment: number;
  limitForCurrent: number;
  hasArabic: boolean;
}

const GSM_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM_EXT = '^{}\\[~]|€';

export function measureSmsSegments(text: string): SmsSegmentMetrics {
  if (!text) {
    return {
      encoding: 'GSM-7',
      characters: 0,
      segments: 0,
      perSegment: 160,
      limitForCurrent: 160,
      hasArabic: false,
    };
  }
  const hasArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
  let isGsm = true;
  let units = 0;
  for (const ch of text) {
    if (GSM_BASIC.includes(ch)) {
      units += 1;
    } else if (GSM_EXT.includes(ch)) {
      units += 2;
    } else {
      isGsm = false;
      break;
    }
  }
  if (isGsm) {
    const segments = units <= 160 ? 1 : Math.ceil(units / 153);
    const perSegment = segments <= 1 ? 160 : 153;
    return {
      encoding: 'GSM-7',
      characters: units,
      segments,
      perSegment,
      limitForCurrent: segments <= 1 ? 160 : segments * 153,
      hasArabic: false,
    };
  }
  const len = Array.from(text).length;
  const segments = len <= 70 ? 1 : Math.ceil(len / 67);
  const perSegment = segments <= 1 ? 70 : 67;
  return {
    encoding: 'UCS-2',
    characters: len,
    segments,
    perSegment,
    limitForCurrent: segments <= 1 ? 70 : segments * 67,
    hasArabic,
  };
}

// ============================================================================
// API Functions (strictly store_id isolated via apiFetch { storeId })
// ============================================================================

export async function fetchSmsOverview(storeId: string, days: 7 | 14 | 30 | 90 = 30): Promise<SmsOverviewResponse> {
  const res = await apiFetch<{ ok: boolean; data: SmsOverviewResponse }>(
    `/sms-center/overview?days=${days}`,
    { storeId },
  );
  return res.data;
}

export async function fetchSmsOrderRules(storeId: string): Promise<SmsOrderRule[]> {
  const res = await apiFetch<{ ok: boolean; data: SmsOrderRule[] }>('/sms-center/order-rules', { storeId });
  return res.data || [];
}

export async function saveSmsOrderRules(storeId: string, rules: Partial<SmsOrderRule>[]): Promise<void> {
  await apiFetch('/sms-center/order-rules', {
    method: 'PUT',
    storeId,
    body: JSON.stringify({ rules }),
  });
}

export async function fetchSmsRecipientsSummary(storeId: string): Promise<SmsRecipientsSummary> {
  const res = await apiFetch<{ ok: boolean; data: SmsRecipientsSummary }>(
    '/sms-center/recipients/summary',
    { storeId },
  );
  return res.data;
}

export async function fetchSmsMessages(
  storeId: string,
  opts: { type?: string; status?: string; search?: string; scheduledOnly?: boolean; limit?: number } = {},
): Promise<SmsMessageRecord[]> {
  const params = new URLSearchParams();
  if (opts.type && opts.type !== 'all') params.set('type', opts.type);
  if (opts.status && opts.status !== 'all') params.set('status', opts.status);
  if (opts.search) params.set('search', opts.search);
  if (opts.scheduledOnly) params.set('scheduled_only', '1');
  if (opts.limit) params.set('limit', String(opts.limit));
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await apiFetch<{ ok: boolean; data: SmsMessageRecord[] }>(`/sms-center/messages${qs}`, { storeId });
  return res.data || [];
}

export interface SendSmsPayload {
  body: string;
  language: 'ar' | 'en';
  message_type: 'customer' | 'marketing' | 'order';
  audience_type:
    | 'all_customers'
    | 'vip'
    | 'repeat_buyers'
    | 'marketing_consented'
    | 'selected_customers'
    | 'single'
    | 'custom_numbers';
  customer_ids?: string[];
  phone?: string;
  customer_name?: string;
  customer_id?: string;
  csv_numbers?: string;
  coupon_code?: string;
  product_name?: string;
  product_link?: string;
  order_number?: string;
  template_id?: string;
  scheduled_at?: string | null;
}

export interface SendSmsResponse {
  ok: boolean;
  summary: {
    total: number;
    sent: number;
    scheduled: number;
    failed: number;
    blocked: number;
    not_configured: number;
  };
  messages: SmsMessageRecord[];
  wallet: SmsWalletSummary;
}

export async function sendSmsMessages(storeId: string, payload: SendSmsPayload): Promise<SendSmsResponse> {
  return apiFetch<SendSmsResponse>('/sms-center/messages/send', {
    method: 'POST',
    storeId,
    body: JSON.stringify(payload),
  });
}

export async function cancelScheduledSms(storeId: string, messageId: string): Promise<void> {
  await apiFetch(`/sms-center/messages/${encodeURIComponent(messageId)}/cancel`, {
    method: 'POST',
    storeId,
  });
}

export async function fetchSmsCampaigns(storeId: string): Promise<SmsCampaign[]> {
  const res = await apiFetch<{ ok: boolean; data: SmsCampaign[] }>('/sms-center/campaigns', { storeId });
  return res.data || [];
}

export async function createSmsCampaign(
  storeId: string,
  payload: {
    name: string;
    description?: string;
    campaign_type: SmsCampaign['campaign_type'];
    language: 'ar' | 'en';
    message_body: string;
    template_id?: string | null;
    coupon_id?: string | null;
    coupon_code?: string | null;
    product_id?: string | null;
    audience_type: SmsCampaign['audience_type'];
    scheduled_at?: string | null;
  },
): Promise<SmsCampaign> {
  const res = await apiFetch<{ ok: boolean; data: SmsCampaign }>('/sms-center/campaigns', {
    method: 'POST',
    storeId,
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function launchSmsCampaign(
  storeId: string,
  campaignId: string,
): Promise<{ data: SmsCampaign; wallet: SmsWalletSummary }> {
  return apiFetch(`/sms-center/campaigns/${encodeURIComponent(campaignId)}/launch`, {
    method: 'POST',
    storeId,
  });
}

export async function deleteSmsCampaign(storeId: string, campaignId: string): Promise<void> {
  await apiFetch(`/sms-center/campaigns/${encodeURIComponent(campaignId)}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchSmsTemplates(storeId: string): Promise<SmsTemplate[]> {
  const res = await apiFetch<{ ok: boolean; data: SmsTemplate[] }>('/sms-center/templates', { storeId });
  return res.data || [];
}

export async function createSmsTemplate(
  storeId: string,
  payload: {
    name: string;
    name_ar?: string;
    category: SmsTemplate['category'];
    language: 'ar' | 'en' | 'both';
    body_ar: string;
    body_en: string;
  },
): Promise<SmsTemplate> {
  const res = await apiFetch<{ ok: boolean; data: SmsTemplate }>('/sms-center/templates', {
    method: 'POST',
    storeId,
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateSmsTemplate(
  storeId: string,
  templateId: string,
  payload: Partial<SmsTemplate>,
): Promise<void> {
  await apiFetch(`/sms-center/templates/${encodeURIComponent(templateId)}`, {
    method: 'PUT',
    storeId,
    body: JSON.stringify(payload),
  });
}

export async function deleteSmsTemplate(storeId: string, templateId: string): Promise<void> {
  await apiFetch(`/sms-center/templates/${encodeURIComponent(templateId)}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchSmsWallet(storeId: string): Promise<{
  wallet: SmsWalletSummary;
  packages: SmsPackage[];
  transactions: SmsWalletTransaction[];
  low_balance_threshold: number;
}> {
  const res = await apiFetch<{
    ok: boolean;
    data: {
      wallet: SmsWalletSummary;
      packages: SmsPackage[];
      transactions: SmsWalletTransaction[];
      low_balance_threshold: number;
    };
  }>('/sms-center/wallet', { storeId });
  return res.data;
}

export async function purchaseSmsPackage(
  storeId: string,
  payload: {
    package_code: string;
    payment_method: string;
    payment_reference?: string;
    confirm_balance_credit?: boolean;
  },
): Promise<{
  ok: boolean;
  transaction_id: string;
  payment_status: string;
  wallet: SmsWalletSummary;
  message: string;
  message_ar: string;
}> {
  return apiFetch('/sms-center/wallet/purchase', {
    method: 'POST',
    storeId,
    body: JSON.stringify(payload),
  });
}

export async function fetchSmsReports(storeId: string, days: 7 | 14 | 30 | 90 = 30): Promise<SmsReportsResponse> {
  const res = await apiFetch<{ ok: boolean; data: SmsReportsResponse }>(
    `/sms-center/reports?days=${days}`,
    { storeId },
  );
  return res.data;
}

export async function fetchSmsSettings(storeId: string): Promise<SmsPublicSettings> {
  const res = await apiFetch<{ ok: boolean; data: SmsPublicSettings }>('/sms-center/settings', { storeId });
  return res.data;
}

export async function updateSmsSettings(
  storeId: string,
  payload: Record<string, unknown>,
): Promise<SmsPublicSettings> {
  const res = await apiFetch<{ ok: boolean; data: SmsPublicSettings }>('/sms-center/settings', {
    method: 'PUT',
    storeId,
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function testSmsProviderConnection(storeId: string): Promise<{
  ok: boolean;
  provider: string;
  connected: boolean;
  balance: string | null;
  currency: string | null;
  account_status: string | null;
  senders: Array<{ name: string; status: string }>;
  error: string | null;
}> {
  return apiFetch('/sms-center/settings/test-connection', {
    method: 'POST',
    storeId,
  });
}

export async function sendTestSms(
  storeId: string,
  payload: { phone: string; language: 'ar' | 'en'; body?: string },
): Promise<{ ok: boolean; data: SmsMessageRecord; wallet: SmsWalletSummary }> {
  return apiFetch('/sms-center/settings/send-test', {
    method: 'POST',
    storeId,
    body: JSON.stringify(payload),
  });
}

export async function fetchSmsOptOuts(storeId: string): Promise<SmsOptOutItem[]> {
  const res = await apiFetch<{ ok: boolean; data: SmsOptOutItem[] }>('/sms-center/opt-outs', { storeId });
  return res.data || [];
}

export async function addSmsOptOut(
  storeId: string,
  payload: { phone: string; customer_name?: string; reason?: string },
): Promise<void> {
  await apiFetch('/sms-center/opt-outs', {
    method: 'POST',
    storeId,
    body: JSON.stringify(payload),
  });
}

export async function removeSmsOptOut(storeId: string, id: string): Promise<void> {
  await apiFetch(`/sms-center/opt-outs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function updateSmsCustomerConsent(
  storeId: string,
  payload: {
    phone: string;
    customer_id?: string;
    customer_name?: string;
    marketing_consent: boolean;
    sms_opt_out?: boolean;
    preferred_language?: 'ar' | 'en';
  },
): Promise<void> {
  await apiFetch('/sms-center/customers/consent', {
    method: 'PUT',
    storeId,
    body: JSON.stringify(payload),
  });
}
