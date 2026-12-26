/**
 * WhatsApp Manager API Service
 * 100% Real API integration with multi-tenant store_id isolation.
 * Strictly NO dummy/mock data.
 */

import { apiFetch } from '../api/client';
import type {
  WhatsAppOverviewData,
  WhatsAppMessageItem,
  WhatsAppPaginationInfo,
  WhatsAppFilterParams,
  WhatsAppTemplateItem,
  SendWhatsAppPayload,
  MasterStoreWhatsAppQuota,
  WhatsAppStoreProtectionStatus,
  WhatsAppSupportRequestItem,
  MasterWhatsAppProtectionOverview,
  WhatsAppPolicyUpdatePayload,
  WhatsAppProtectionAuditItem,
} from '../types/whatsapp';

export async function fetchWhatsAppOverview(storeId: string): Promise<WhatsAppOverviewData> {
  const res = await apiFetch<{ success: boolean; data: WhatsAppOverviewData & { kpis?: Record<string, number>; breakdown?: Record<string, number> } }>(
    '/whatsapp/overview',
    { storeId },
  );
  const data = (res.data || {}) as WhatsAppOverviewData & {
    kpis?: Record<string, number>;
    breakdown?: Record<string, number>;
  };
  if (!data.metrics && data.kpis) {
    data.metrics = {
      total_messages: Number(data.kpis.total_messages || 0),
      total_trend: '',
      delivered: Number(data.kpis.delivered || 0),
      delivered_rate: Number(data.kpis.delivered_rate || 0),
      delivered_trend: '',
      read: Number(data.kpis.read || 0),
      read_rate: Number(data.kpis.read_rate || 0),
      read_trend: '',
      failed: Number(data.kpis.failed || 0),
      failed_rate: Number(data.kpis.failed_rate || 0),
      failed_trend: '',
    };
  }
  if (!data.categories && data.breakdown) {
    const order = Number(data.breakdown.order || 0);
    const marketing = Number(data.breakdown.marketing || 0);
    const custom = Number(data.breakdown.custom || 0);
    data.categories = {
      all: order + marketing + custom,
      order,
      marketing,
      custom,
    };
  }
  return data;
}

export async function fetchWhatsAppMessages(
  storeId: string,
  filters: WhatsAppFilterParams = {},
): Promise<{ data: WhatsAppMessageItem[]; pagination: WhatsAppPaginationInfo }> {
  const queryParams = new URLSearchParams();

  if (filters.category && filters.category !== 'all') queryParams.set('category', filters.category);
  if (filters.status && filters.status !== 'all') queryParams.set('status', filters.status);
  if (filters.search && filters.search.trim()) queryParams.set('search', filters.search.trim());
  if (filters.date_from) queryParams.set('date_from', filters.date_from);
  if (filters.date_to) queryParams.set('date_to', filters.date_to);
  if (filters.message_type && filters.message_type !== 'all') queryParams.set('message_type', filters.message_type);
  if (filters.template && filters.template !== 'all') queryParams.set('template', filters.template);
  if (filters.agent && filters.agent !== 'all') queryParams.set('agent', filters.agent);
  if (filters.page) queryParams.set('page', String(filters.page));
  if (filters.per_page) queryParams.set('per_page', String(filters.per_page));

  const queryString = queryParams.toString();
  const endpoint = queryString ? `/whatsapp/messages?${queryString}` : '/whatsapp/messages';

  const res = await apiFetch<{
    success: boolean;
    data: WhatsAppMessageItem[];
    pagination: WhatsAppPaginationInfo;
  }>(endpoint, {
    storeId,
  });

  return {
    data: res.data || [],
    pagination: res.pagination || {
      current_page: 1,
      last_page: 1,
      per_page: 12,
      total: 0,
    },
  };
}

export async function sendWhatsAppMessageApi(
  storeId: string,
  payload: SendWhatsAppPayload,
): Promise<{
  success: boolean;
  message: string;
  data: WhatsAppMessageItem;
  direct_url?: string;
  is_direct_free?: boolean;
  daily_remaining?: number;
}> {
  return apiFetch<{
    success: boolean;
    message: string;
    data: WhatsAppMessageItem;
    direct_url?: string;
    is_direct_free?: boolean;
    daily_remaining?: number;
  }>('/whatsapp/messages', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function fetchWhatsAppTemplates(storeId: string): Promise<WhatsAppTemplateItem[]> {
  const res = await apiFetch<{ success: boolean; data: WhatsAppTemplateItem[] }>('/whatsapp/templates', {
    storeId,
  });
  return (res.data || []).map((row) => {
    const name = String(row.name || row.title || '').trim();
    const content = String(row.content || row.body || '');
    return {
      id: String(row.id || ''),
      name,
      name_ar: String(row.name_ar || name),
      category: String(row.category || 'custom'),
      status: row.status || 'approved',
      description: String(row.description || ''),
      content,
      language: row.language,
    };
  });
}

export async function fetchWhatsAppLogs(
  storeId: string,
): Promise<{ recent_logs: WhatsAppMessageItem[]; error_logs: WhatsAppMessageItem[] }> {
  const res = await apiFetch<{
    success: boolean;
    data: { recent_logs: WhatsAppMessageItem[]; error_logs: WhatsAppMessageItem[] };
  }>('/whatsapp/logs', {
    storeId,
  });
  return res.data;
}

export async function fetchWhatsAppSettings(storeId: string): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any }>('/whatsapp/settings', {
    storeId,
  });
  return res.data;
}

export async function updateWhatsAppSettingsApi(storeId: string, payload: any): Promise<any> {
  return apiFetch<{ success: boolean; message: string; data: any }>('/whatsapp/settings', {
    method: 'PUT',
    storeId,
    body: payload,
  });
}

export async function testWhatsAppConnectionApi(storeId: string): Promise<any> {
  return apiFetch<{ success: boolean; message: string; status: string }>('/whatsapp/test-connection', {
    method: 'POST',
    storeId,
  });
}

export async function fetchWhatsAppContacts(
  storeId: string,
  params: { search?: string; page?: number; per_page?: number } = {},
): Promise<{ data: any[]; metrics: any; pagination: any }> {
  const q = new URLSearchParams();
  if (params.search) q.set('search', params.search);
  if (params.page) q.set('page', String(params.page));
  if (params.per_page) q.set('per_page', String(params.per_page));

  const endpoint = q.toString() ? `/whatsapp/contacts?${q.toString()}` : '/whatsapp/contacts';
  const res = await apiFetch<{ success: boolean; data: any[]; metrics: any; pagination: any }>(endpoint, {
    storeId,
  });
  return res;
}

export async function fetchWhatsAppSegments(storeId: string): Promise<any[]> {
  const res = await apiFetch<{ success: boolean; data: any[] }>('/whatsapp/segments', {
    storeId,
  });
  return res.data || [];
}

export async function fetchWhatsAppAutomations(storeId: string): Promise<any[]> {
  const res = await apiFetch<{ success: boolean; data: any[] }>('/whatsapp/automations', {
    storeId,
  });
  return res.data || [];
}

export async function updateWhatsAppAutomationsApi(storeId: string, automations: any[]): Promise<any> {
  return apiFetch<{ success: boolean; message: string; data: any[] }>('/whatsapp/automations', {
    method: 'PUT',
    storeId,
    body: { automations },
  });
}

export async function fetchWhatsAppCampaigns(storeId: string): Promise<any[]> {
  const res = await apiFetch<{ success: boolean; data: any[] }>('/whatsapp/campaigns', {
    storeId,
  });
  return res.data || [];
}

export async function createWhatsAppCampaignApi(storeId: string, payload: any): Promise<any> {
  return apiFetch<{ success: boolean; message: string; data: any }>('/whatsapp/campaigns', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function deleteWhatsAppCampaignApi(storeId: string, id: string): Promise<any> {
  return apiFetch<{ success: boolean; message: string }>(`/whatsapp/campaigns/${id}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function createWhatsAppTemplateApi(storeId: string, payload: any): Promise<any> {
  return apiFetch<{ success: boolean; message: string; data: any }>('/whatsapp/templates', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function fetchMasterWhatsAppQuotas(): Promise<MasterStoreWhatsAppQuota[]> {
  const res = await apiFetch<{ success: boolean; data: MasterStoreWhatsAppQuota[] }>('/master/whatsapp/quotas');
  return res.data || [];
}

export async function updateMasterWhatsAppQuotaApi(
  storeId: string,
  payload: { daily_limit: number; monthly_limit: number },
): Promise<{ success: boolean; message: string; data: any }> {
  return apiFetch<{ success: boolean; message: string; data: any }>(`/master/whatsapp/quotas/${storeId}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function fetchWhatsAppAutoReply(storeId: string): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any }>('/whatsapp/auto-reply', {
    storeId,
  });
  return res.data;
}

export async function updateWhatsAppAutoReplyApi(storeId: string, payload: any): Promise<any> {
  return apiFetch<{ success: boolean; message: string; data: any }>('/whatsapp/auto-reply', {
    method: 'PUT',
    storeId,
    body: payload,
  });
}

export async function testWhatsAppAutoReplyApi(
  storeId: string,
  payload: { phone_number: string; test_message: string; customer_name?: string },
): Promise<{ success: boolean; message: string; data: any }> {
  return apiFetch<{ success: boolean; message: string; data: any }>('/whatsapp/auto-reply/test', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

// =============================================================================
// WhatsApp Usage Protection & Service Control API Service
// =============================================================================

function isCompleteProtectionStatus(value: unknown): value is WhatsAppStoreProtectionStatus {
  if (!value || typeof value !== 'object') return false;
  const row = value as WhatsAppStoreProtectionStatus;
  return Boolean(row.usage && row.thresholds);
}

export async function fetchWhatsAppProtectionStatus(
  storeId: string,
): Promise<WhatsAppStoreProtectionStatus> {
  const res = await apiFetch<{ success: boolean; data: WhatsAppStoreProtectionStatus }>(
    '/whatsapp/protection/status',
    { storeId },
  );
  if (!isCompleteProtectionStatus(res.data)) {
    throw new Error('WhatsApp protection status is incomplete.');
  }
  return res.data;
}

export async function trackWhatsAppUsageApi(
  storeId: string,
  payload: {
    event_type: 'link_open' | 'message_prepare';
    recipient_phone?: string;
    source_screen?: string;
    channel_mode?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<{
  success: boolean;
  warning?: string | null;
  event_id?: string | null;
  data: WhatsAppStoreProtectionStatus;
}> {
  return apiFetch('/whatsapp/protection/track', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function prepareProtectedWhatsAppLinkApi(
  storeId: string,
  payload: {
    phone_number: string;
    message_content?: string;
    source_screen?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<{
  success: boolean;
  direct_url: string;
  phone_number: string;
  manual_send_required: boolean;
  warning?: string | null;
  event_id?: string | null;
  data: WhatsAppStoreProtectionStatus;
}> {
  return apiFetch('/whatsapp/protection/prepare-link', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function submitWhatsAppSupportRequestApi(
  storeId: string,
  payload: { merchant_note?: string },
): Promise<{
  success: boolean;
  message: string;
  data: WhatsAppSupportRequestItem;
}> {
  return apiFetch('/whatsapp/protection/support-request', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function fetchMasterWhatsAppProtectionOverview(params?: {
  status?: 'all' | 'active' | 'suspended';
  search?: string;
}): Promise<MasterWhatsAppProtectionOverview> {
  const q = new URLSearchParams();
  if (params?.status && params.status !== 'all') q.set('status', params.status);
  if (params?.search && params.search.trim()) q.set('search', params.search.trim());
  const suffix = q.toString() ? `?${q.toString()}` : '';
  const res = await apiFetch<{ success: boolean; data: MasterWhatsAppProtectionOverview }>(
    `/master/whatsapp/protection/overview${suffix}`,
    { portal: 'master' },
  );
  return res.data;
}

export async function updateMasterWhatsAppGlobalPolicyApi(
  payload: WhatsAppPolicyUpdatePayload,
): Promise<{ success: boolean; message: string; data: any }> {
  return apiFetch('/master/whatsapp/protection/global-policy', {
    method: 'PUT',
    portal: 'master',
    body: payload,
  });
}

export async function updateMasterWhatsAppStoreLimitsApi(
  storeId: string,
  payload: WhatsAppPolicyUpdatePayload | { reset_to_default: true; reason?: string },
): Promise<{ success: boolean; message: string; data: any }> {
  return apiFetch(`/master/whatsapp/protection/stores/${storeId}/limits`, {
    method: 'PUT',
    portal: 'master',
    body: payload,
  });
}

export async function manualSuspendStoreWhatsAppApi(
  storeId: string,
  reason: string,
): Promise<{ success: boolean; message: string; data: WhatsAppStoreProtectionStatus }> {
  return apiFetch(`/master/whatsapp/protection/stores/${storeId}/suspend`, {
    method: 'POST',
    portal: 'master',
    body: { reason },
  });
}

export async function reactivateStoreWhatsAppApi(
  storeId: string,
  payload: { note?: string; resolve_support_requests?: boolean },
): Promise<{ success: boolean; message: string; data: WhatsAppStoreProtectionStatus }> {
  return apiFetch(`/master/whatsapp/protection/stores/${storeId}/reactivate`, {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function updateMasterWhatsAppSupportRequestApi(
  requestId: string,
  payload: { status: 'open' | 'in_review' | 'resolved' | 'rejected'; admin_resolution_note?: string },
): Promise<{ success: boolean; message: string; data: WhatsAppSupportRequestItem }> {
  return apiFetch(`/master/whatsapp/protection/support-requests/${requestId}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterWhatsAppProtectionAuditLogs(
  storeId?: string,
  limit = 100,
): Promise<WhatsAppProtectionAuditItem[]> {
  const q = new URLSearchParams();
  if (storeId) q.set('store_id', storeId);
  q.set('limit', String(limit));
  const res = await apiFetch<{ success: boolean; data: WhatsAppProtectionAuditItem[] }>(
    `/master/whatsapp/protection/audit-logs?${q.toString()}`,
    { portal: 'master' },
  );
  return res.data || [];
}


