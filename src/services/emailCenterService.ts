/**
 * Souq Point – Email Center API Client & Helpers
 * Strictly store_id isolated, zero mock data, real provider delivery & webhook metrics only.
 */

import { apiFetch } from '../api/client';

export type EmailCenterTab =
  | 'overview'
  | 'order-emails'
  | 'customer-emails'
  | 'campaigns'
  | 'templates'
  | 'automations'
  | 'reports'
  | 'settings';

export type EmailProviderKey =
  | 'none'
  | 'resend'
  | 'sendgrid'
  | 'postmark'
  | 'mailgun'
  | 'brevo'
  | 'smtp';

export interface EmailUsageSnapshot {
  sent_today: number;
  sent_this_month: number;
  month_cost_sar: number;
}

export interface EmailPublicSettings {
  store_id: string;
  enabled: boolean;
  provider: EmailProviderKey;
  provider_ready: boolean;
  provider_status_reason: string | null;
  provider_status_reason_ar: string | null;
  from_name: string;
  from_email: string;
  reply_to_email: string;
  merchant_alert_email: string;
  default_language: 'ar' | 'en';
  sending_domain: string;
  dkim_selector: string;
  spf_status: 'verified' | 'missing' | 'pending';
  dkim_status: 'verified' | 'missing' | 'pending';
  dmarc_status: 'verified' | 'missing' | 'pending';
  dns_checked_at: string | null;
  provider_base_url: string;
  provider_region: 'us' | 'eu';
  has_api_key: boolean;
  api_key_masked: string;
  smtp_host: string;
  smtp_port: number;
  smtp_username: string;
  has_smtp_password: boolean;
  smtp_password_masked: string;
  smtp_encryption: 'tls' | 'ssl' | 'none';
  has_webhook_secret: boolean;
  webhook_secret_masked: string;
  brand_logo_url: string;
  brand_color: string;
  footer_ar: string;
  footer_en: string;
  daily_limit: number;
  monthly_limit: number;
  cost_per_1k_sar: number;
  dedupe_window_minutes: number;
  require_marketing_consent: boolean;
  auto_include_unsubscribe: boolean;
  auto_suppress_bounces: boolean;
  usage: EmailUsageSnapshot;
  updated_at: string | null;
}

export interface EmailPerformancePoint {
  date: string;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  failed: number;
}

export interface EmailMessageRecord {
  id: string;
  store_id?: string;
  email_type: 'order' | 'customer' | 'marketing' | 'campaign' | 'automation' | 'test';
  event_key: string | null;
  audience_role?: 'customer' | 'merchant';
  campaign_id?: string | null;
  automation_id?: string | null;
  order_id?: string | null;
  order_number?: string | null;
  customer_id?: string | null;
  customer_name: string | null;
  recipient_email: string;
  from_email?: string | null;
  language?: string;
  subject: string;
  body_preview?: string;
  status:
    | 'queued'
    | 'scheduled'
    | 'sent'
    | 'delivered'
    | 'opened'
    | 'clicked'
    | 'bounced'
    | 'failed'
    | 'blocked'
    | 'not_configured';
  provider: string;
  provider_message_id?: string | null;
  error_message: string | null;
  cost_sar?: number;
  opened_count?: number;
  clicked_count?: number;
  scheduled_at?: string | null;
  sent_at?: string | null;
  delivered_at?: string | null;
  opened_at?: string | null;
  clicked_at?: string | null;
  bounced_at?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface EmailCampaign {
  id: string;
  store_id: string;
  name: string;
  campaign_type: 'promotional' | 'new_collection' | 'discount' | 'back_in_stock' | 'announcement';
  template_id: string | null;
  audience_type: 'all' | 'segment' | 'consented';
  audience_segment: string | null;
  language: 'ar' | 'en';
  subject: string;
  body_html: string;
  body_text: string;
  cta_label: string;
  cta_url: string;
  coupon_code: string | null;
  product_id: string | null;
  product_name: string | null;
  status: 'draft' | 'scheduled' | 'sending' | 'completed' | 'paused' | 'failed' | 'not_configured';
  scheduled_at: string | null;
  sent_at: string | null;
  total_recipients: number;
  total_sent: number;
  total_delivered: number;
  total_opened: number;
  total_clicked: number;
  total_bounced: number;
  total_failed: number;
  total_unsubscribed: number;
  conversions_count: number;
  attributed_revenue_sar: number;
  estimated_cost_sar: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EmailOverviewResponse {
  days: number;
  kpis: {
    emails_sent: number;
    sent_delta_pct: number;
    delivered: number;
    delivery_rate: number;
    opened: number;
    open_rate: number;
    clicked: number;
    click_rate: number;
    bounced: number;
    bounce_rate: number;
    failed: number;
    failure_rate: number;
    scheduled: number;
    blocked: number;
    unopened: number;
    total_cost_sar: number;
  };
  engagement: {
    total: number;
    opened: number;
    opened_pct: number;
    clicked: number;
    clicked_pct: number;
    bounced: number;
    bounced_pct: number;
    unopened: number;
    unopened_pct: number;
  };
  performance_series: EmailPerformancePoint[];
  recent_campaigns: EmailCampaign[];
  recent_messages: EmailMessageRecord[];
  integrations: {
    provider_ready: boolean;
    provider: EmailProviderKey;
    active_order_rules: number;
    active_automations: number;
    templates_count: number;
    campaigns_count: number;
  };
  settings: EmailPublicSettings;
}

export interface EmailOrderRule {
  id: string;
  store_id: string;
  event_key: string;
  enabled: boolean;
  notify_customer: boolean;
  notify_merchant: boolean;
  language_mode: 'auto' | 'ar' | 'en';
  customer_subject_ar: string;
  customer_subject_en: string;
  customer_body_ar: string;
  customer_body_en: string;
  merchant_subject_ar: string;
  merchant_subject_en: string;
  merchant_body_ar: string;
  merchant_body_en: string;
  cta_label_ar: string;
  cta_label_en: string;
  updated_at: string | null;
}

export interface EmailOrderRulesResponse {
  rules: EmailOrderRule[];
  stats: {
    sent: number;
    delivered: number;
    delivery_rate: number;
    failed: number;
    failure_rate: number;
  };
}

export interface EmailCustomerRecipient {
  id: string;
  name: string;
  email: string;
  valid_email: boolean;
  phone: string;
  orders_count: number;
  total_spent: number;
  segment: string;
  marketing_consent: boolean;
  unsubscribed: boolean;
  suppression_reason: string | null;
  preferred_language: 'ar' | 'en';
  created_at: string;
}

export interface EmailCatalogCoupon {
  id: string;
  code: string;
  type: string;
  value: number;
  active: boolean;
}

export interface EmailCatalogProduct {
  id: string;
  name: string;
  name_ar: string;
  slug: string;
  price: number;
  stock: number | null;
}

export interface EmailRecipientsSummary {
  counts: {
    total_customers: number;
    valid_email_customers: number;
    vip_customers: number;
    repeat_buyers: number;
    new_customers: number;
    marketing_consented: number;
    unsubscribed: number;
    customer_emails_sent: number;
    recipients_reached: number;
  };
  customers: EmailCustomerRecipient[];
  coupons: EmailCatalogCoupon[];
  products: EmailCatalogProduct[];
}

export interface EmailCampaignsResponse {
  campaigns: EmailCampaign[];
  kpis: {
    total_campaigns: number;
    emails_sent: number;
    open_rate: number;
    click_rate: number;
  };
}

export interface EmailTemplate {
  id: string;
  store_id: string;
  name: string;
  category: 'order' | 'marketing' | 'automation' | 'customer';
  language: 'ar' | 'en';
  subject_ar: string;
  subject_en: string;
  body_ar: string;
  body_en: string;
  cta_label_ar: string;
  cta_label_en: string;
  cta_url: string;
  show_store_branding: boolean;
  is_system: boolean;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

export interface EmailAutomation {
  id: string;
  store_id: string;
  workflow_key: string;
  name_en: string;
  name_ar: string;
  description_en: string;
  description_ar: string;
  trigger_event: string;
  delay_minutes: number;
  cooldown_hours: number;
  enabled: boolean;
  email_category: 'transactional' | 'marketing';
  template_id: string | null;
  subject_ar: string;
  subject_en: string;
  body_ar: string;
  body_en: string;
  total_triggered: number;
  total_sent: number;
  total_delivered: number;
  total_opened: number;
  last_triggered_at: string | null;
  updated_at: string | null;
}

export interface EmailAutomationsResponse {
  automations: EmailAutomation[];
  stats: {
    active_count: number;
    total_count: number;
    total_sent: number;
    total_delivered: number;
    open_rate: number;
  };
}

export interface EmailSuppressionItem {
  id: string;
  store_id: string;
  email: string;
  customer_id: string | null;
  customer_name: string | null;
  reason_type: 'unsubscribed' | 'hard_bounce' | 'spam_complaint' | 'manual';
  source: string;
  notes: string | null;
  created_at: string;
}

export interface EmailActivityLog {
  id: string;
  store_id: string;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

export interface EmailReportsResponse {
  days: number;
  totals: {
    sent: number;
    delivered: number;
    delivery_rate: number;
    opened: number;
    open_rate: number;
    clicked: number;
    click_rate: number;
    bounced: number;
    bounce_rate: number;
    failed: number;
    blocked: number;
    unsubscribed: number;
    conversions: number;
    attributed_revenue_sar: number;
    total_cost_sar: number;
  };
  by_type: Array<{
    email_type: string;
    sent_cnt: number;
    del_cnt: number;
    open_cnt: number;
    click_cnt: number;
    fail_cnt: number;
    cost_sum: number;
  }>;
  campaigns: EmailCampaign[];
  activity_logs: EmailActivityLog[];
}

export interface EmailDnsVerificationResult {
  domain: string;
  spf: { status: 'verified' | 'missing'; host: string; expected: string; found: string | null };
  dkim: { status: 'verified' | 'missing'; host: string; expected: string; found: string | null };
  dmarc: { status: 'verified' | 'missing'; host: string; expected: string; found: string | null };
  overall_verified: boolean;
  checked_at: string;
}

export const EMAIL_DYNAMIC_VARIABLES = [
  { token: '{{Customer Name}}', en: 'Customer Name', ar: 'اسم العميل' },
  { token: '{{Store Name}}', en: 'Store Name', ar: 'اسم المتجر' },
  { token: '{{Order Number}}', en: 'Order Number', ar: 'رقم الطلب' },
  { token: '{{Order Total}}', en: 'Order Total', ar: 'إجمالي الطلب' },
  { token: '{{Order Date}}', en: 'Order Date', ar: 'تاريخ الطلب' },
  { token: '{{Courier Name}}', en: 'Courier Name', ar: 'شركة الشحن' },
  { token: '{{Tracking Number}}', en: 'Tracking Number', ar: 'رقم التتبع' },
  { token: '{{Tracking Link}}', en: 'Tracking Link', ar: 'رابط التتبع' },
  { token: '{{Coupon Code}}', en: 'Coupon Code', ar: 'كود الخصم' },
  { token: '{{Product Name}}', en: 'Product Name', ar: 'اسم المنتج' },
  { token: '{{Store Link}}', en: 'Store Link', ar: 'رابط المتجر' },
] as const;

export function renderEmailPreviewText(
  text: string,
  sample: {
    customerName?: string;
    storeName?: string;
    orderNumber?: string;
    orderTotal?: string;
    orderDate?: string;
    courierName?: string;
    trackingNumber?: string;
    trackingUrl?: string;
    couponCode?: string;
    productName?: string;
    storeLink?: string;
  },
): string {
  const map: Record<string, string> = {
    '{{Customer Name}}': sample.customerName || 'Sara Ahmed',
    '{{customer_name}}': sample.customerName || 'Sara Ahmed',
    '{{Store Name}}': sample.storeName || 'Souq Point',
    '{{store_name}}': sample.storeName || 'Souq Point',
    '{{Order Number}}': sample.orderNumber || 'SP-10456',
    '{{order_number}}': sample.orderNumber || 'SP-10456',
    '{{Order Total}}': sample.orderTotal || '345.00',
    '{{order_total}}': sample.orderTotal || '345.00',
    '{{Order Date}}': sample.orderDate || 'Dec 20, 2026',
    '{{order_date}}': sample.orderDate || 'Dec 20, 2026',
    '{{Courier Name}}': sample.courierName || 'SMSA Express',
    '{{courier_name}}': sample.courierName || 'SMSA Express',
    '{{Tracking Number}}': sample.trackingNumber || 'TRK-882491',
    '{{tracking_number}}': sample.trackingNumber || 'TRK-882491',
    '{{Tracking Link}}': sample.trackingUrl || 'https://track.example.com/TRK-882491',
    '{{tracking_url}}': sample.trackingUrl || 'https://track.example.com/TRK-882491',
    '{{Coupon Code}}': sample.couponCode || 'SAVE15',
    '{{coupon_code}}': sample.couponCode || 'SAVE15',
    '{{Product Name}}': sample.productName || 'Signature Collection',
    '{{product_name}}': sample.productName || 'Signature Collection',
    '{{Store Link}}': sample.storeLink || 'https://mieraf-ksa.com',
    '{{store_link}}': sample.storeLink || 'https://mieraf-ksa.com',
  };
  let out = text;
  for (const [k, v] of Object.entries(map)) {
    out = out.split(k).join(v);
  }
  return out;
}

export function parseCsvEmails(rawCsv: string): Array<{ email: string; name: string }> {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const out: Array<{ email: string; name: string }> = [];
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

  for (const line of lines) {
    const parts = line.split(/[,;\t]/).map((p) => p.replace(/^"|"$/g, '').trim());
    let email = '';
    let name = '';
    for (const p of parts) {
      const m = p.match(emailRegex);
      if (m && !email) {
        email = m[0].toLowerCase();
      } else if (!name && p && !p.toLowerCase().includes('email')) {
        name = p;
      }
    }
    if (email && !seen.has(email)) {
      seen.add(email);
      out.push({ email, name });
    }
  }
  return out;
}

function withStoreQuery(path: string, storeId: string, extra?: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  qs.set('store_id', storeId);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== '') {
        qs.set(k, String(v));
      }
    }
  }
  return `${path}?${qs.toString()}`;
}

export async function fetchEmailOverview(storeId: string, days: 7 | 14 | 30 | 90 = 30): Promise<EmailOverviewResponse> {
  const res = await apiFetch<{ ok: boolean; data: EmailOverviewResponse }>(
    withStoreQuery('/email-center/overview', storeId, { days }),
    { storeId },
  );
  return res.data;
}

export async function fetchEmailOrderRules(storeId: string): Promise<EmailOrderRulesResponse> {
  const res = await apiFetch<{ ok: boolean; data: EmailOrderRulesResponse }>(
    withStoreQuery('/email-center/order-rules', storeId),
    { storeId },
  );
  return res.data;
}

export async function saveEmailOrderRules(storeId: string, rules: EmailOrderRule[]): Promise<void> {
  await apiFetch('/email-center/order-rules', {
    method: 'PUT',
    storeId,
    body: { store_id: storeId, rules },
  });
}

export async function fetchEmailRecipientsSummary(storeId: string): Promise<EmailRecipientsSummary> {
  const res = await apiFetch<{ ok: boolean; data: EmailRecipientsSummary }>(
    withStoreQuery('/email-center/recipients/summary', storeId),
    { storeId },
  );
  return res.data;
}

export async function fetchEmailMessages(
  storeId: string,
  params?: { limit?: number; status?: string; type?: string; q?: string },
): Promise<EmailMessageRecord[]> {
  const res = await apiFetch<{ ok: boolean; data: EmailMessageRecord[] }>(
    withStoreQuery('/email-center/messages', storeId, params),
    { storeId },
  );
  return res.data ?? [];
}

export async function sendCustomerEmails(
  storeId: string,
  payload: {
    subject: string;
    body: string;
    language: 'ar' | 'en';
    email_type: 'customer' | 'marketing';
    recipient_mode: 'all' | 'segment' | 'custom';
    segment?: string;
    customer_ids?: string[];
    custom_emails?: Array<{ email: string; name?: string }>;
    cta_label?: string;
    cta_url?: string;
    coupon_code?: string;
    product_name?: string;
    scheduled_at?: string | null;
  },
): Promise<{
  ok: boolean;
  summary: { total: number; sent: number; scheduled: number; blocked: number; failed: number; not_configured: number };
}> {
  return apiFetch('/email-center/messages/send', {
    method: 'POST',
    storeId,
    body: { store_id: storeId, ...payload },
  });
}

export async function fetchEmailCampaigns(storeId: string): Promise<EmailCampaignsResponse> {
  const res = await apiFetch<{ ok: boolean; data: EmailCampaignsResponse }>(
    withStoreQuery('/email-center/campaigns', storeId),
    { storeId },
  );
  return res.data;
}

export async function createEmailCampaign(
  storeId: string,
  payload: {
    name: string;
    campaign_type: string;
    template_id?: string | null;
    audience_type: 'all' | 'segment' | 'consented';
    audience_segment?: string;
    language: 'ar' | 'en';
    subject: string;
    body_text: string;
    cta_label?: string;
    cta_url?: string;
    coupon_code?: string;
    product_id?: string;
    product_name?: string;
    scheduled_at?: string | null;
    send_now?: boolean;
  },
): Promise<{ ok: boolean; data: EmailCampaign; dispatch?: Record<string, number> | null }> {
  return apiFetch('/email-center/campaigns', {
    method: 'POST',
    storeId,
    body: { store_id: storeId, ...payload },
  });
}

export async function sendEmailCampaignNow(
  storeId: string,
  campaignId: string,
): Promise<{ ok: boolean; summary: Record<string, number> }> {
  return apiFetch(`/email-center/campaigns/${encodeURIComponent(campaignId)}/send`, {
    method: 'POST',
    storeId,
    body: { store_id: storeId },
  });
}

export async function deleteEmailCampaign(storeId: string, campaignId: string): Promise<void> {
  await apiFetch(withStoreQuery(`/email-center/campaigns/${encodeURIComponent(campaignId)}`, storeId), {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchEmailTemplates(storeId: string): Promise<EmailTemplate[]> {
  const res = await apiFetch<{ ok: boolean; data: EmailTemplate[] }>(
    withStoreQuery('/email-center/templates', storeId),
    { storeId },
  );
  return res.data ?? [];
}

export async function createEmailTemplate(
  storeId: string,
  payload: Partial<EmailTemplate>,
): Promise<{ ok: boolean; id: string }> {
  return apiFetch('/email-center/templates', {
    method: 'POST',
    storeId,
    body: { store_id: storeId, ...payload },
  });
}

export async function updateEmailTemplate(
  storeId: string,
  templateId: string,
  payload: Partial<EmailTemplate>,
): Promise<void> {
  await apiFetch(`/email-center/templates/${encodeURIComponent(templateId)}`, {
    method: 'PUT',
    storeId,
    body: { store_id: storeId, ...payload },
  });
}

export async function deleteEmailTemplate(storeId: string, templateId: string): Promise<void> {
  await apiFetch(withStoreQuery(`/email-center/templates/${encodeURIComponent(templateId)}`, storeId), {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchEmailAutomations(storeId: string): Promise<EmailAutomationsResponse> {
  const res = await apiFetch<{ ok: boolean; data: EmailAutomationsResponse }>(
    withStoreQuery('/email-center/automations', storeId),
    { storeId },
  );
  return res.data;
}

export async function updateEmailAutomation(
  storeId: string,
  automationId: string,
  payload: Partial<EmailAutomation>,
): Promise<void> {
  await apiFetch(`/email-center/automations/${encodeURIComponent(automationId)}`, {
    method: 'PUT',
    storeId,
    body: { store_id: storeId, ...payload },
  });
}

export async function runEmailAutomationTest(
  storeId: string,
  automationId: string,
  payload: { recipient_email: string; customer_name?: string; language?: 'ar' | 'en' },
): Promise<{ ok: boolean; data: EmailMessageRecord }> {
  return apiFetch(`/email-center/automations/${encodeURIComponent(automationId)}/run`, {
    method: 'POST',
    storeId,
    body: { store_id: storeId, ...payload },
  });
}

export async function fetchEmailReports(storeId: string, days: 7 | 14 | 30 | 90 = 30): Promise<EmailReportsResponse> {
  const res = await apiFetch<{ ok: boolean; data: EmailReportsResponse }>(
    withStoreQuery('/email-center/reports', storeId, { days }),
    { storeId },
  );
  return res.data;
}

export async function fetchEmailSettings(storeId: string): Promise<EmailPublicSettings> {
  const res = await apiFetch<{ ok: boolean; data: EmailPublicSettings }>(
    withStoreQuery('/email-center/settings', storeId),
    { storeId },
  );
  return res.data;
}

export async function saveEmailSettings(
  storeId: string,
  payload: Record<string, unknown>,
): Promise<EmailPublicSettings> {
  const res = await apiFetch<{ ok: boolean; data: EmailPublicSettings }>('/email-center/settings', {
    method: 'PUT',
    storeId,
    body: { store_id: storeId, ...payload },
  });
  return res.data;
}

export async function verifyEmailDomainDns(
  storeId: string,
  payload: { sending_domain: string; dkim_selector: string; provider: EmailProviderKey },
): Promise<EmailDnsVerificationResult> {
  const res = await apiFetch<{ ok: boolean; data: EmailDnsVerificationResult }>('/email-center/settings/verify-dns', {
    method: 'POST',
    storeId,
    body: { store_id: storeId, ...payload },
  });
  return res.data;
}

export async function testEmailProviderConnection(
  storeId: string,
): Promise<{ ok: boolean; message: string; message_ar: string }> {
  return apiFetch('/email-center/settings/test-connection', {
    method: 'POST',
    storeId,
    body: { store_id: storeId },
  });
}

export async function sendEmailCenterTest(
  storeId: string,
  payload: { email: string; language: 'ar' | 'en'; subject?: string; body?: string },
): Promise<{ ok: boolean; data: EmailMessageRecord }> {
  return apiFetch('/email-center/settings/send-test', {
    method: 'POST',
    storeId,
    body: { store_id: storeId, ...payload },
  });
}

export async function fetchEmailSuppressions(storeId: string): Promise<EmailSuppressionItem[]> {
  const res = await apiFetch<{ ok: boolean; data: EmailSuppressionItem[] }>(
    withStoreQuery('/email-center/suppressions', storeId),
    { storeId },
  );
  return res.data ?? [];
}

export async function addEmailSuppression(
  storeId: string,
  payload: { email: string; reason_type: string; notes?: string },
): Promise<void> {
  await apiFetch('/email-center/suppressions', {
    method: 'POST',
    storeId,
    body: { store_id: storeId, ...payload },
  });
}

export async function removeEmailSuppression(storeId: string, id: string): Promise<void> {
  await apiFetch(withStoreQuery(`/email-center/suppressions/${encodeURIComponent(id)}`, storeId), {
    method: 'DELETE',
    storeId,
  });
}

export async function updateCustomerEmailConsent(
  storeId: string,
  payload: {
    email: string;
    customer_id?: string;
    customer_name?: string;
    marketing_consent: boolean;
    unsubscribed: boolean;
    preferred_language?: 'ar' | 'en';
  },
): Promise<void> {
  await apiFetch('/email-center/customers/consent', {
    method: 'PUT',
    storeId,
    body: { store_id: storeId, ...payload },
  });
}
