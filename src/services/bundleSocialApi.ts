import { apiFetch } from '../api/client';

export const BUNDLE_PLATFORMS = [
  'TIKTOK', 'YOUTUBE', 'INSTAGRAM', 'FACEBOOK', 'TWITTER', 'THREADS', 'LINKEDIN',
  'PINTEREST', 'REDDIT', 'MASTODON', 'DISCORD', 'SLACK', 'BLUESKY', 'GOOGLE_BUSINESS', 'SNAPCHAT',
] as const;

export type BundlePlatform = (typeof BUNDLE_PLATFORMS)[number];

export type BundleStatus = {
  store_id: string;
  has_key: boolean;
  org_plan: string;
  org_status: string;
  org_name?: string | null;
  provider_plan?: string | null;
  subscription_status?: string | null;
  plan_state?: string;
  trial_active?: boolean;
  trial_starts_at?: string | null;
  trial_ends_at?: string | null;
  trial_remaining_days?: number | null;
  trial_enabled?: boolean;
  free_enabled?: boolean;
  free_team_limit: number;
  free_teams_used: number;
  paid_price_usd: number;
  merchant_price_sar?: number | null;
  provider_cost_usd?: number | null;
  billing_interval?: string | null;
  period_starts_at?: string | null;
  period_ends_at?: string | null;
  entitlements?: {
    plan?: string;
    posts?: number | null;
    comments?: number | null;
    dms?: boolean;
    analytics?: boolean;
    automations?: boolean;
  } | null;
  store_paid: boolean;
  twitter_unlocked: boolean;
  slot_available: boolean;
  needs_payment: boolean;
  access_status?: string;
  messaging_paid_plan?: boolean;
  team_id?: string | null;
  team_status?: string;
  payment?: {
    id: string;
    status: string;
    transaction_ref?: string;
    amount_usd?: number;
  } | null;
  ads_available: boolean;
  analytics_paid_plan: boolean;
};

export type BundleAccount = {
  type: BundlePlatform | string;
  is_connected: boolean;
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  social_account_id?: string | null;
  connected_at?: string | null;
  last_sync_at?: string | null;
  token_expires_at?: string | null;
  comments_supported: boolean;
  messaging_supported: boolean;
  twitter_paid: boolean;
};

export type MasterBundleSecret = { has_key: boolean; masked: string; length: number };

export type MasterBundleLog = {
  id: string;
  action: string;
  ok: boolean | number;
  http_status?: number | null;
  latency_ms?: number | null;
  error?: string | null;
  created_at?: string | null;
};

export type MasterBundleState = {
  provider?: string;
  endpoint?: string;
  environment?: string;
  enabled?: boolean;
  plan: string;
  provider_plan?: string | null;
  subscription_status?: string | null;
  trial_starts_at?: string | null;
  trial_ends_at?: string | null;
  trial_active?: boolean;
  trial_remaining_days?: number | null;
  plan_state?: string;
  provider_plan_confirmed?: string | null;
  free_enabled?: boolean;
  trial_enabled?: boolean;
  trial_duration_days?: number;
  merchant_price_sar?: number | null;
  provider_cost_usd?: number | null;
  provider_cost_override_usd?: number | null;
  official_catalog?: Record<string, { price_usd: number | null; posts: number | null; comments: number | null; teams: number | null; dms: boolean; analytics: boolean; trial_days: number }>;
  entitlements?: { plan?: string; posts?: number | null; comments?: number | null; dms?: boolean; analytics?: boolean } | null;
  billing_interval?: string | null;
  period_starts_at?: string | null;
  period_ends_at?: string | null;
  cancel_at_period_end?: boolean;
  free_team_limit: number;
  free_teams_used: number;
  paid_price_usd: number;
  connection_status: string;
  organization_id?: string | null;
  organization_name?: string | null;
  webhook_url?: string | null;
  webhook_secret?: MasterBundleSecret;
  last_error?: string | null;
  last_tested_at?: string | null;
  last_success_at?: string | null;
  last_fail_at?: string | null;
  last_http_status?: number | null;
  last_latency_ms?: number | null;
  key: MasterBundleSecret;
  teams: Array<{
    store_id: string;
    team_id?: string | null;
    slot_type: string;
    status: string;
    access_status?: string;
    suspend_reason?: string | null;
    commercial_manual?: string | null;
  }>;
  payments: Array<{
    id: string;
    store_id: string;
    amount_usd: number;
    transaction_ref: string;
    sender_name?: string | null;
    status: string;
    created_at?: string;
  }>;
};

function q(storeId: string, path: string): string {
  return `${path}${path.includes('?') ? '&' : '?'}store_id=${encodeURIComponent(storeId)}`;
}

export async function fetchBundleStatus(storeId: string): Promise<BundleStatus> {
  const res = await apiFetch<{ data: BundleStatus }>(q(storeId, '/social/bundle/status'), { storeId, portal: 'store' });
  return res.data;
}

export async function ensureBundleTeam(storeId: string): Promise<BundleStatus> {
  const res = await apiFetch<{ data: BundleStatus }>(q(storeId, '/social/bundle/ensure-team'), {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { store_id: storeId },
  });
  return res.data;
}

export async function submitBundlePayment(storeId: string, body: { transaction_ref: string; sender_name?: string; notes?: string }) {
  return apiFetch(q(storeId, '/social/bundle/pay'), { method: 'POST', storeId, portal: 'store', body: { ...body, store_id: storeId } });
}

export async function fetchBundleAccounts(storeId: string): Promise<{ data: BundleAccount[]; twitter_unlocked: boolean }> {
  return apiFetch(q(storeId, '/social/bundle/accounts'), { storeId, portal: 'store' });
}

export async function connectBundleAccount(storeId: string, type: string, redirectUrl: string, serverUrl?: string) {
  return apiFetch<{ data?: { url?: string } }>(q(storeId, '/social/bundle/connect'), {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { type, redirectUrl, serverUrl, store_id: storeId },
  });
}

export async function disconnectBundleAccount(storeId: string, type: string) {
  return apiFetch(q(storeId, '/social/bundle/disconnect'), {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { type, store_id: storeId },
  });
}

export async function fetchBundlePosts(storeId: string, status?: string) {
  const extra = status ? `&status=${encodeURIComponent(status)}` : '';
  return apiFetch<{ data: { items?: unknown[]; total?: number } }>(q(storeId, `/social/bundle/posts${extra ? `?${extra.slice(1)}` : ''}`), {
    storeId,
    portal: 'store',
  });
}

export async function createBundlePost(storeId: string, body: Record<string, unknown>) {
  return apiFetch(q(storeId, '/social/bundle/posts'), { method: 'POST', storeId, portal: 'store', body: { ...body, store_id: storeId } });
}

export async function fetchBundleComments(storeId: string, postId?: string) {
  const extra = postId ? `&postId=${encodeURIComponent(postId)}` : '';
  return apiFetch<{ data: { items?: unknown[] } }>(q(storeId, `/social/bundle/comments${extra ? `?${extra.slice(1)}` : ''}`), {
    storeId,
    portal: 'store',
  });
}

export async function importBundleComments(storeId: string, postId: string, socialAccountType: string) {
  return apiFetch(q(storeId, '/social/bundle/comments/import'), {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { postId, socialAccountType, store_id: storeId },
  });
}

export async function createBundleComment(storeId: string, body: Record<string, unknown>) {
  return apiFetch(q(storeId, '/social/bundle/comments'), { method: 'POST', storeId, portal: 'store', body: { ...body, store_id: storeId } });
}

export async function fetchBundleAnalytics(storeId: string, platformType: string) {
  return apiFetch<{ data: unknown }>(q(storeId, `/social/bundle/analytics?platformType=${encodeURIComponent(platformType)}`), {
    storeId,
    portal: 'store',
  });
}

export async function fetchBundleConversations(storeId: string) {
  return apiFetch<{ data: { items?: Array<Record<string, unknown>> } }>(q(storeId, '/social/bundle/conversations'), {
    storeId,
    portal: 'store',
  });
}

export async function fetchBundleMessages(storeId: string, conversationId: string) {
  return apiFetch<{ data: { items?: Array<Record<string, unknown>> } }>(
    q(storeId, `/social/bundle/conversations/${encodeURIComponent(conversationId)}/messages`),
    { storeId, portal: 'store' },
  );
}

export async function sendBundleMessage(storeId: string, conversationId: string, text: string) {
  return apiFetch(q(storeId, `/social/bundle/conversations/${encodeURIComponent(conversationId)}/messages`), {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { text, store_id: storeId },
  });
}

export async function fetchBundleAutomations(storeId: string) {
  return apiFetch<{ data: { items?: unknown[] } }>(q(storeId, '/social/bundle/automations'), { storeId, portal: 'store' });
}

export async function createBundleAutomation(storeId: string, body: Record<string, unknown>) {
  return apiFetch(q(storeId, '/social/bundle/automations'), { method: 'POST', storeId, portal: 'store', body: { ...body, store_id: storeId } });
}

export async function enableBundleMessaging(storeId: string, type: string) {
  return apiFetch(q(storeId, '/social/bundle/messaging/enable'), { method: 'POST', storeId, portal: 'store', body: { type, store_id: storeId } });
}

export async function fetchBundleAds(storeId: string) {
  return apiFetch<{ available: boolean; items: unknown[]; message: string }>(q(storeId, '/social/bundle/ads'), {
    storeId,
    portal: 'store',
  });
}

export async function fetchMasterBundle(): Promise<MasterBundleState> {
  const res = await apiFetch<{ data: MasterBundleState }>('/master/bundle-social', { portal: 'master' });
  return res.data;
}

export async function saveMasterBundleKey(api_key: string) {
  return apiFetch('/master/bundle-social/key', { method: 'POST', portal: 'master', body: { api_key } });
}

export async function saveMasterBundlePlan(plan: string) {
  return apiFetch('/master/bundle-social/plan', { method: 'POST', portal: 'master', body: { plan } });
}

export async function testMasterBundle() {
  return apiFetch<{ ok: boolean; message?: string; error?: string; http_status?: number; latency_ms?: number }>(
    '/master/bundle-social/test',
    { method: 'POST', portal: 'master' },
  );
}

export async function saveMasterBundleSettings(body: {
  environment: string;
  webhook_url: string;
  webhook_secret?: string;
}) {
  return apiFetch('/master/bundle-social/settings', { method: 'POST', portal: 'master', body });
}

export async function setMasterBundleEnabled(enabled: boolean) {
  return apiFetch('/master/bundle-social/enabled', { method: 'POST', portal: 'master', body: { enabled } });
}

export async function disconnectMasterBundle() {
  return apiFetch('/master/bundle-social/disconnect', { method: 'POST', portal: 'master' });
}

export async function fetchMasterBundleLogs(): Promise<MasterBundleLog[]> {
  const res = await apiFetch<{ data: MasterBundleLog[] }>('/master/bundle-social/logs', { portal: 'master' });
  return Array.isArray(res.data) ? res.data : [];
}

export async function reviewMasterBundlePayment(id: string, action: 'approve' | 'reject') {
  return apiFetch(`/master/bundle-social/payments/${encodeURIComponent(id)}/${action}`, { method: 'POST', portal: 'master' });
}

export async function saveMasterBundleBilling(body: {
  free_enabled: boolean;
  trial_enabled: boolean;
  trial_duration_days: number;
  free_team_limit: number;
  paid_price_usd: number;
  merchant_price_sar: number | null;
  provider_cost_usd: number | null;
}) {
  return apiFetch('/master/bundle-social/billing', { method: 'POST', portal: 'master', body });
}

export async function setMasterBundleStoreAccess(storeId: string, action: 'suspend' | 'reactivate' | 'activate') {
  return apiFetch(`/master/bundle-social/stores/${encodeURIComponent(storeId)}/${action}`, { method: 'POST', portal: 'master' });
}
