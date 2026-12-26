/**
 * Souq Point – Compliant WhatsApp Center API Client
 * Strictly store_id isolated, zero mock data, official wa.me link flow only.
 */

import { apiFetch } from '../api/client';

export type WaCenterTab =
  | 'overview'
  | 'templates'
  | 'create'
  | 'orders'
  | 'customers'
  | 'followups'
  | 'products'
  | 'reports';

export interface WaCenterAlert {
  code: string;
  severity: 'warning' | 'danger' | 'info';
  count?: number;
  threshold?: number;
  window_hours?: number;
  phone?: string;
  message_en: string;
  message_ar: string;
}

export interface WaCenterSettings {
  store_id: string;
  store_whatsapp_phone: string;
  default_country_code: string;
  repeat_warning_hours: number;
  hourly_alert_threshold: number;
  require_marketing_consent: boolean;
  opt_out_footer_ar: string;
  opt_out_footer_en: string;
  integration_mode: 'official_wa_me_link';
  updated_at: string | null;
}

export interface WaCenterOrder {
  id: string;
  order_number: string;
  customer_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  phone_normalized: string;
  phone_formatted: string;
  phone_valid: boolean;
  total_amount: number;
  currency: string;
  status: string;
  payment_status: string;
  shipping_status: string;
  tracking_number: string;
  items_summary: string;
  created_at: string;
  is_suppressed?: boolean;
  recent_opens_in_window?: number;
}

export interface WaCenterCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  phone_normalized: string;
  phone_formatted: string;
  phone_valid: boolean;
  total_orders: number;
  total_spent: number;
  last_order_date: string;
  status: string;
  marketing_consent: boolean;
  is_suppressed: boolean;
  suppression_id: string | null;
  suppression_reason: string | null;
  tags: string[];
  notes: string;
  whatsapp_opens_count: number;
  last_whatsapp_open_at: string | null;
  created_at: string;
}

export interface WaCenterFollowUp {
  id: string;
  store_id: string;
  customer_id: string | null;
  customer_name: string;
  phone_normalized: string;
  phone_formatted?: string;
  order_id: string | null;
  order_number: string | null;
  followup_type: string;
  details: string;
  amount: number | null;
  due_at: string | null;
  status: 'pending' | 'in_progress' | 'completed';
  notes: string | null;
  is_suppressed?: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface WaCenterTemplate {
  id: string;
  store_id: string;
  title: string;
  category: string;
  language: 'ar' | 'en';
  content: string;
  is_marketing: boolean;
  usage_count: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface WaCenterSuppressionItem {
  id: string;
  store_id: string;
  phone_normalized: string;
  phone_formatted?: string;
  customer_id: string | null;
  customer_name: string;
  reason: string;
  source: string;
  added_by: string | null;
  created_at: string;
}

export interface WaCenterActivityLog {
  id: string;
  store_id: string;
  event_type:
    | 'link_opened'
    | 'message_prepared'
    | 'qr_generated'
    | 'blocked_dnc'
    | 'blocked_no_consent'
    | 'repeat_warning';
  message_type: string;
  customer_id: string | null;
  customer_name: string;
  phone_normalized: string;
  order_id: string | null;
  order_number: string | null;
  template_id: string | null;
  message_preview: string;
  actor_id: string | null;
  actor_name: string | null;
  warning_triggered: string | null;
  created_at: string;
}

export interface WaCenterOverviewResponse {
  kpis: {
    orders_to_contact: number;
    customers_to_follow_up: number;
    saved_templates: number;
    whatsapp_opens: number;
    suppressed_contacts: number;
  };
  activity_series: Array<{ date: string; label: string; opens: number }>;
  usage_by_type: Record<string, number>;
  orders_needing_followup: WaCenterOrder[];
  customers_to_followup: WaCenterCustomer[];
  upcoming_reminders: WaCenterFollowUp[];
  alerts: WaCenterAlert[];
  settings: WaCenterSettings;
}

export interface WaCenterPreparePayload {
  phone?: string;
  allow_recipientless?: boolean;
  message: string;
  event_type?: 'link_opened' | 'message_prepared' | 'qr_generated';
  message_type?: 'orders' | 'follow_ups' | 'products' | 'payment' | 'marketing' | 'others';
  is_marketing?: boolean;
  customer_name?: string;
  customer_id?: string | null;
  order_id?: string | null;
  order_number?: string | null;
  template_id?: string | null;
  acknowledge_repeat?: boolean;
  marketing_consent_confirmed?: boolean;
}

export interface WaCenterPrepareResult {
  ok: boolean;
  requires_confirmation: boolean;
  log_id?: string;
  event_type?: string;
  phone_normalized?: string;
  phone_formatted?: string;
  official_url: string | null;
  manual_send_required: boolean;
  delivery_claim: 'none';
  warnings: WaCenterAlert[];
  disclaimer_en?: string;
  disclaimer_ar?: string;
}

export interface WaCenterBootstrapResponse {
  overview: WaCenterOverviewResponse;
  templates: WaCenterTemplate[];
  orders: WaCenterOrder[];
  customers: WaCenterCustomer[];
  customer_metrics: {
    total_customers: number;
    active_customers: number;
    new_customers: number;
    customers_to_follow_up: number;
    suppressed_customers: number;
  };
  followups: WaCenterFollowUp[];
  followup_metrics: {
    todays_reminders: number;
    needs_followup: number;
    in_progress: number;
    completed: number;
  };
  suppression: WaCenterSuppressionItem[];
  logs: WaCenterActivityLog[];
  settings: WaCenterSettings;
  alerts: WaCenterAlert[];
}

export async function fetchWaCenterBootstrap(
  storeId: string,
  days: 7 | 14 | 30 = 7,
  eventType = 'all',
): Promise<WaCenterBootstrapResponse> {
  const qs = new URLSearchParams({ days: String(days) });
  if (eventType && eventType !== 'all') {
    qs.set('event_type', eventType);
  }
  const res = await apiFetch<{ ok: boolean; data: WaCenterBootstrapResponse }>(
    `/whatsapp-center/bootstrap?${qs.toString()}`,
    { storeId },
  );
  return res.data;
}

export async function fetchWaCenterOverview(
  storeId: string,
  days: 7 | 14 | 30 = 7,
): Promise<WaCenterOverviewResponse> {
  const res = await apiFetch<{ ok: boolean; data: WaCenterOverviewResponse }>(
    `/whatsapp-center/overview?days=${days}`,
    { storeId },
  );
  return res.data;
}

export async function fetchWaCenterTemplates(storeId: string): Promise<WaCenterTemplate[]> {
  const res = await apiFetch<{ ok: boolean; data: WaCenterTemplate[] }>('/whatsapp-center/templates', {
    storeId,
  });
  return res.data || [];
}

export async function createWaCenterTemplate(
  storeId: string,
  payload: { title: string; category: string; language: 'ar' | 'en'; content: string; is_marketing?: boolean },
): Promise<WaCenterTemplate> {
  const res = await apiFetch<{ ok: boolean; data: WaCenterTemplate }>('/whatsapp-center/templates', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function updateWaCenterTemplate(
  storeId: string,
  id: string,
  payload: { title: string; category: string; language: 'ar' | 'en'; content: string; is_marketing?: boolean },
): Promise<void> {
  await apiFetch(`/whatsapp-center/templates/${encodeURIComponent(id)}`, {
    method: 'PUT',
    storeId,
    body: payload,
  });
}

export async function deleteWaCenterTemplate(storeId: string, id: string): Promise<void> {
  await apiFetch(`/whatsapp-center/templates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchWaCenterOrders(storeId: string): Promise<WaCenterOrder[]> {
  const res = await apiFetch<{ ok: boolean; data: WaCenterOrder[] }>('/whatsapp-center/orders', {
    storeId,
  });
  return res.data || [];
}

export async function fetchWaCenterCustomers(storeId: string): Promise<{
  data: WaCenterCustomer[];
  metrics: {
    total_customers: number;
    active_customers: number;
    new_customers: number;
    customers_to_follow_up: number;
    suppressed_customers: number;
  };
}> {
  const res = await apiFetch<{
    ok: boolean;
    data: WaCenterCustomer[];
    metrics: {
      total_customers: number;
      active_customers: number;
      new_customers: number;
      customers_to_follow_up: number;
      suppressed_customers: number;
    };
  }>('/whatsapp-center/customers', { storeId });
  return {
    data: res.data || [],
    metrics: res.metrics || {
      total_customers: 0,
      active_customers: 0,
      new_customers: 0,
      customers_to_follow_up: 0,
      suppressed_customers: 0,
    },
  };
}

export async function createWaCenterCustomer(
  storeId: string,
  payload: { name: string; phone: string; email?: string; marketing_consent: boolean; tags?: string[]; notes?: string },
): Promise<void> {
  await apiFetch('/whatsapp-center/customers', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function updateWaCenterCustomerMeta(
  storeId: string,
  payload: { phone: string; customer_id?: string; marketing_consent?: boolean; tags?: string[]; notes?: string },
): Promise<void> {
  await apiFetch('/whatsapp-center/customers/meta', {
    method: 'PUT',
    storeId,
    body: payload,
  });
}

export async function fetchWaCenterFollowUps(storeId: string): Promise<{
  data: WaCenterFollowUp[];
  metrics: {
    todays_reminders: number;
    needs_followup: number;
    in_progress: number;
    completed: number;
  };
}> {
  const res = await apiFetch<{
    ok: boolean;
    data: WaCenterFollowUp[];
    metrics: {
      todays_reminders: number;
      needs_followup: number;
      in_progress: number;
      completed: number;
    };
  }>('/whatsapp-center/followups', { storeId });
  return {
    data: res.data || [],
    metrics: res.metrics || {
      todays_reminders: 0,
      needs_followup: 0,
      in_progress: 0,
      completed: 0,
    },
  };
}

export async function createWaCenterFollowUp(
  storeId: string,
  payload: {
    customer_id?: string | null;
    customer_name: string;
    phone: string;
    order_id?: string | null;
    order_number?: string | null;
    followup_type: string;
    details?: string;
    amount?: number | null;
    due_at?: string | null;
    notes?: string;
  },
): Promise<void> {
  await apiFetch('/whatsapp-center/followups', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function updateWaCenterFollowUp(
  storeId: string,
  id: string,
  payload: { status?: 'pending' | 'in_progress' | 'completed'; due_at?: string | null; notes?: string; details?: string },
): Promise<void> {
  await apiFetch(`/whatsapp-center/followups/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    storeId,
    body: payload,
  });
}

export async function deleteWaCenterFollowUp(storeId: string, id: string): Promise<void> {
  await apiFetch(`/whatsapp-center/followups/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchWaCenterSuppression(storeId: string): Promise<WaCenterSuppressionItem[]> {
  const res = await apiFetch<{ ok: boolean; data: WaCenterSuppressionItem[] }>('/whatsapp-center/suppression', {
    storeId,
  });
  return res.data || [];
}

export async function addWaCenterSuppression(
  storeId: string,
  payload: { phone: string; customer_name?: string; customer_id?: string | null; reason?: string; source?: string },
): Promise<void> {
  await apiFetch('/whatsapp-center/suppression', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function removeWaCenterSuppression(storeId: string, id: string): Promise<void> {
  await apiFetch(`/whatsapp-center/suppression/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchWaCenterLogs(
  storeId: string,
  eventType = 'all',
): Promise<{ data: WaCenterActivityLog[]; alerts: WaCenterAlert[] }> {
  const qs = eventType && eventType !== 'all' ? `?event_type=${encodeURIComponent(eventType)}` : '';
  const res = await apiFetch<{ ok: boolean; data: WaCenterActivityLog[]; alerts: WaCenterAlert[] }>(
    `/whatsapp-center/logs${qs}`,
    { storeId },
  );
  return { data: res.data || [], alerts: res.alerts || [] };
}

export async function fetchWaCenterSettings(
  storeId: string,
): Promise<{ data: WaCenterSettings; alerts: WaCenterAlert[] }> {
  const res = await apiFetch<{ ok: boolean; data: WaCenterSettings; alerts: WaCenterAlert[] }>(
    '/whatsapp-center/settings',
    { storeId },
  );
  return { data: res.data, alerts: res.alerts || [] };
}

export async function updateWaCenterSettings(
  storeId: string,
  payload: Partial<WaCenterSettings>,
): Promise<WaCenterSettings> {
  const res = await apiFetch<{ ok: boolean; data: WaCenterSettings }>('/whatsapp-center/settings', {
    method: 'PUT',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function prepareOfficialWhatsAppLinkApi(
  storeId: string,
  payload: WaCenterPreparePayload,
): Promise<WaCenterPrepareResult> {
  return apiFetch<WaCenterPrepareResult>('/whatsapp-center/prepare', {
    method: 'POST',
    storeId,
    body: payload,
  });
}
