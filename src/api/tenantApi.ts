import { apiFetch, invalidateApiGetCache, liveApiBaseForStore } from './client';
import { readAuthSession } from '../auth/session';
import {
  mapCoupon,
  mapCustomer,
  mapOrder,
  orderPatchToApi,
  mapProduct,
  mapSeo,
  mapShipping,
  mapStore,
  mapDomain,
  seoPatchToApi,
  type ApiCouponRow,
  type ApiCustomerRow,
  type ApiOrderRow,
  type ApiProductRow,
  type ApiSeoRow,
  type ApiShippingRow,
  type ApiStoreRow,
  type ApiDomainRow,
} from './mappers';
import type { MediaFolderRecord } from '../types/media';
import { absolutizeMediaUrl } from '../utils/mediaUrl';
import type {
  CouponItem,
  Customer,
  Order,
  Product,
  ProductVariation,
  StoreCategory,
  ShippingZone,
  Store,
  StoreSEOConfig,
  MediaAsset,
  MediaUsage,
  CategoryFieldDefinition,
  DomainRecord,
  DomainResolutionResult,
  StorefrontPaymentMethod,
  StorefrontPaymentSession,
  PaymentVerifyResponse,
} from '../types';
import type {
  BlogApiResponse,
  BlogArticleItem,
  BlogPostSettings,
  BlogSeoSettings,
  ArticleCommerceToolsConfig,
} from '../types/blog';
import type { CashbackCampaign } from '../services/cashbackService';
import { mapApiCashbackRow } from '../services/cashbackService';
import type { SpecialOffer } from '../services/specialOfferService';
import { mapApiSpecialOfferRow } from '../services/specialOfferService';

type ListResponse<T> = { data: T[] };
type ItemResponse<T> = { data: T };

export async function fetchHealth(): Promise<Record<string, unknown>> {
  return apiFetch<Record<string, unknown>>('/health');
}

export type AuthMeResponse = {
  portal: 'master' | 'store';
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    role_label?: string;
    role_level?: number;
  };
  store_id: string | null;
  store_name: string | null;
  abilities: string[];
};

export async function fetchAuthMe(): Promise<AuthMeResponse> {
  return apiFetch<AuthMeResponse>('/auth/me');
}

export async function fetchStores(): Promise<Store[]> {
  const session = readAuthSession();
  const portal = session?.portal === 'store' ? 'store' : 'master';
  const storeId =
    portal === 'store' && session?.storeId ? String(session.storeId) : undefined;

  // Public list (store.id). Never send Sanctum — wrong-tenant membership → 403 storm.
  const res = await apiFetch<ListResponse<ApiStoreRow>>('/stores', {
    portal: portal === 'master' ? 'master' : undefined,
    storeId,
    skipAuth: true,
  });
  let rows = (res.data ?? []).map(mapStore);
  if (storeId) {
    rows = rows.filter((s) => s.id === storeId);
  }
  return rows;
}

/** SOUQ PLUS Phase 1 — plan catalogue (auth). */
export async function fetchPlansCatalog(): Promise<{
  data: Array<Record<string, unknown>>;
  platform?: Record<string, unknown>;
}> {
  return apiFetch('/plans', { portal: 'master' });
}

/** SOUQ PLUS Phase 1 — Master subscriptions overview. */
export async function fetchMasterSubscriptions(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; near_expiry?: number; last_refresh?: string; source?: string };
}> {
  return apiFetch('/subscriptions', { portal: 'master' });
}

export async function patchStoreSubscription(
  storeId: string,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  return apiFetch(`/stores/${encodeURIComponent(storeId)}/subscription`, {
    method: 'PATCH',
    portal: 'master',
    storeId,
    body: payload,
  });
}

/** SOUQ PLUS Phase 1 — Master onboarding invites (server). */
export async function fetchOnboardingInvites(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; last_refresh?: string; source?: string };
}> {
  return apiFetch('/master/onboarding/invites', { portal: 'master' });
}

export async function createOnboardingInviteApi(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/onboarding/invites', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export type InvitePublicCheck =
  | { ok: true; invite: Record<string, unknown> }
  | { ok: false; reason: string };

export async function checkOnboardingInviteTokenApi(
  token: string,
): Promise<InvitePublicCheck> {
  try {
    return await apiFetch<InvitePublicCheck>(
      `/onboarding/invites/${encodeURIComponent(token)}`,
      { skipAuth: true },
    );
  } catch (e: unknown) {
    const status =
      e && typeof e === 'object' && 'status' in e ? Number((e as { status: number }).status) : 0;
    const payload =
      e && typeof e === 'object' && 'payload' in e ? (e as { payload: unknown }).payload : null;
    const reasonFromBody =
      payload && typeof payload === 'object' && payload !== null && 'reason' in payload
        ? String((payload as { reason: string }).reason)
        : '';
    if (reasonFromBody === 'expired' || status === 410) {
      return { ok: false, reason: 'expired' };
    }
    if (reasonFromBody === 'used') {
      return { ok: false, reason: 'used' };
    }
    return { ok: false, reason: 'invalid' };
  }
}

export type InviteRedeemResult = InvitePublicCheck & {
  store?: Record<string, unknown> | null;
  default_theme_id?: string;
  provisioned?: boolean;
  provision?: Record<string, unknown> | null;
};

export async function requestOnboardingEmailOtpApi(
  token: string,
  email: string,
): Promise<{ ok?: boolean; delivery?: string; message?: string }> {
  return apiFetch(`/onboarding/invites/${encodeURIComponent(token)}/email-otp`, {
    method: 'POST',
    skipAuth: true,
    body: { email },
  });
}

export async function verifyOnboardingEmailOtpApi(
  token: string,
  email: string,
  code: string,
): Promise<{ ok?: boolean; verified?: boolean; message?: string }> {
  return apiFetch(`/onboarding/invites/${encodeURIComponent(token)}/email-otp/verify`, {
    method: 'POST',
    skipAuth: true,
    body: { email, code },
  });
}

export async function redeemOnboardingInviteApi(
  token: string,
  storeId: string,
  provision?: {
    name?: string;
    slug?: string;
    owner_name?: string;
    email?: string;
    category?: string;
    phone?: string;
    city?: string;
    seed_starter_catalog?: boolean;
    accept_terms?: boolean;
    accept_privacy?: boolean;
  },
): Promise<InviteRedeemResult> {
  return apiFetch<InviteRedeemResult>(
    `/onboarding/invites/${encodeURIComponent(token)}/redeem`,
    {
      method: 'POST',
      skipAuth: true,
      body: {
        store_id: storeId,
        accept_terms: Boolean(provision?.accept_terms),
        accept_privacy: Boolean(provision?.accept_privacy),
        ...(provision || {}),
      },
    },
  );
}

export type PlatformSettingsPayload = Record<string, unknown>;

export async function fetchLoginBranding(): Promise<{ loginSideImageUrl: string }> {
  const res = await apiFetch<{ data?: { loginSideImageUrl?: string } }>('/platform/login-branding', {
    skipAuth: true,
  });
  return { loginSideImageUrl: String(res.data?.loginSideImageUrl || '').trim() };
}

export async function fetchPlatformSettings(): Promise<{
  data: PlatformSettingsPayload;
  meta?: { updated_at?: string; source?: string };
}> {
  return apiFetch('/platform/settings', { portal: 'master' });
}

export async function updatePlatformSettings(
  patch: PlatformSettingsPayload,
): Promise<{ data: PlatformSettingsPayload; meta?: { updated_at?: string } }> {
  return apiFetch('/platform/settings', {
    method: 'PATCH',
    portal: 'master',
    body: patch,
  });
}

/** Master Platform Blog (Google Blogger-style). */
export type PlatformBlogVisibility = 'live' | 'unlisted' | 'private';
export type PlatformBlogStatus = 'draft' | 'published';

export interface PlatformBlogPost {
  id: string;
  slug: string;
  title_en: string;
  title_ar: string;
  excerpt_en: string;
  excerpt_ar: string;
  content_en: string;
  content_ar: string;
  labels: string[];
  category: string;
  cover_image: string;
  author_name: string;
  status: PlatformBlogStatus;
  visibility: PlatformBlogVisibility;
  access_token?: string;
  seo?: {
    title_en?: string;
    title_ar?: string;
    description_en?: string;
    description_ar?: string;
    focus_keyword?: string;
  };
  views: number;
  published_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export async function fetchMasterPlatformBlogPosts(params?: {
  q?: string;
  status?: string;
  visibility?: string;
}): Promise<{
  success?: boolean;
  data: PlatformBlogPost[];
  metrics?: Record<string, number>;
}> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.status) qs.set('status', params.status);
  if (params?.visibility) qs.set('visibility', params.visibility);
  const q = qs.toString();
  return apiFetch(`/master/blog/posts${q ? `?${q}` : ''}`, { portal: 'master' });
}

export async function createMasterPlatformBlogPost(
  payload: Record<string, unknown>,
): Promise<{ success?: boolean; data: PlatformBlogPost }> {
  return apiFetch('/master/blog/posts', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function updateMasterPlatformBlogPost(
  id: string,
  payload: Record<string, unknown>,
): Promise<{ success?: boolean; data: PlatformBlogPost }> {
  return apiFetch(`/master/blog/posts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    portal: 'master',
    body: payload,
  });
}

export async function deleteMasterPlatformBlogPost(
  id: string,
): Promise<{ success?: boolean; message?: string }> {
  return apiFetch(`/master/blog/posts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    portal: 'master',
  });
}

export async function bulkMasterPlatformBlogPosts(
  action: string,
  ids: string[],
): Promise<{ success?: boolean; count?: number }> {
  return apiFetch('/master/blog/posts/bulk', {
    method: 'POST',
    portal: 'master',
    body: { action, ids },
  });
}

/** Public platform blog (live / unlisted+token) — no auth. */
export async function fetchPublicPlatformBlogPosts(): Promise<{
  success?: boolean;
  data: PlatformBlogPost[];
}> {
  return apiFetch('/platform/blog/posts', { skipAuth: true });
}

export async function fetchPublicPlatformBlogPost(
  slug: string,
  token?: string,
): Promise<{ success?: boolean; data: PlatformBlogPost }> {
  const qs = token ? `?token=${encodeURIComponent(token)}` : '';
  return apiFetch(`/platform/blog/posts/${encodeURIComponent(slug)}${qs}`, {
    skipAuth: true,
  });
}

/** SOUQ PLUS Phase 1 — Support tickets (Master). */
export async function fetchMasterSupportTickets(params?: {
  status?: string;
}): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; open?: number; source?: string };
}> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  const q = qs.toString();
  return apiFetch(`/master/support/tickets${q ? `?${q}` : ''}`, { portal: 'master' });
}

export async function createMasterSupportTicket(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/support/tickets', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function patchMasterSupportTicket(
  id: string,
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch(`/master/support/tickets/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

export async function replyMasterSupportTicket(
  id: string,
  body: string,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch(`/master/support/tickets/${encodeURIComponent(id)}/replies`, {
    method: 'POST',
    portal: 'master',
    body: { body },
  });
}

/** Store Help Chatbot — AI + Master human handoff (per store_id). */
export type HelpChatMessage = {
  id: string;
  session_id: string;
  store_id: string;
  role: 'user' | 'assistant' | 'human' | 'system' | string;
  body: string;
  attachment_url?: string | null;
  attachment_type?: string | null;
  meta?: Record<string, unknown> | null;
  created_at?: string;
};

export type HelpChatSession = {
  id: string;
  store_id: string;
  requester_name?: string | null;
  requester_email?: string | null;
  locale?: string;
  intent?: string | null;
  status?: string;
  satisfaction?: string | null;
  subject?: string | null;
  ticket_id?: string | null;
  assignee?: string | null;
  last_message_at?: string | null;
  escalated_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type HelpChatSettings = {
  id?: string;
  store_id?: string | null;
  enabled?: number | boolean;
  bot_name_en?: string;
  bot_name_ar?: string;
  welcome_en?: string;
  welcome_ar?: string;
  system_prompt_en?: string;
  system_prompt_ar?: string;
  voice_enabled?: number | boolean;
  image_enabled?: number | boolean;
  human_handoff_enabled?: number | boolean;
  primary_color?: string | null;
};

/** Master Platform WhatsApp Support — empty when disabled / not set. */
export type HelpSupportWhatsApp = {
  enabled?: boolean;
  digits?: string;
};

export type HelpChatEntitlement = {
  plan_code?: string;
  ai_enabled?: boolean;
  human_enabled?: boolean;
  limit?: number;
  used?: number;
  remaining?: number | null;
  period_key?: string;
  unlimited?: boolean;
};

export type HelpKbArticle = {
  id: string;
  store_id?: string | null;
  category?: string;
  title_en?: string;
  title_ar?: string;
  body_en?: string;
  body_ar?: string;
  suggested?: number | boolean;
  status?: string;
  sort_order?: number;
};

export type HelpChatIntent = 'ask_ai' | 'fix_problem' | 'contact_human';

export async function fetchHelpChatSettings(storeId: string): Promise<{
  data: HelpChatSettings;
  entitlement?: HelpChatEntitlement;
  support_whatsapp?: HelpSupportWhatsApp;
}> {
  return apiFetch('/help-chat/settings', { storeId, portal: 'store' });
}

export async function openHelpChatSession(
  storeId: string,
  payload: {
    locale?: string;
    session_id?: string;
    requester_name?: string;
    requester_email?: string;
    intent?: HelpChatIntent;
  },
): Promise<{
  data: {
    session: HelpChatSession;
    messages: HelpChatMessage[];
    settings?: HelpChatSettings;
    entitlement?: HelpChatEntitlement;
    support_whatsapp?: HelpSupportWhatsApp;
    faq?: HelpKbArticle[];
  };
}> {
  return apiFetch('/help-chat/session', {
    method: 'POST',
    storeId,
    portal: 'store',
    body: payload,
    timeoutMs: 60_000,
  });
}

export async function fetchHelpChatFaq(
  storeId: string,
  params?: { suggested?: boolean; limit?: number },
): Promise<{ data: HelpKbArticle[]; entitlement?: HelpChatEntitlement }> {
  const qs = new URLSearchParams();
  if (params?.suggested) qs.set('suggested', '1');
  if (params?.limit) qs.set('limit', String(params.limit));
  const q = qs.toString();
  return apiFetch(`/help-chat/faq${q ? `?${q}` : ''}`, { storeId, portal: 'store' });
}

export async function fetchHelpChatSession(
  storeId: string,
  sessionId: string,
): Promise<{ data: { session: HelpChatSession; messages: HelpChatMessage[] } }> {
  return apiFetch(`/help-chat/session/${encodeURIComponent(sessionId)}`, {
    storeId,
    portal: 'store',
  });
}

export async function sendHelpChatMessage(
  storeId: string,
  sessionId: string,
  payload: { body?: string; attachment_url?: string; attachment_type?: string },
): Promise<{
  data: {
    user_message: HelpChatMessage;
    assistant_message?: HelpChatMessage | null;
    session: HelpChatSession;
    mode?: string;
    entitlement?: HelpChatEntitlement;
    ai?: { ok?: boolean; code?: string; message?: string };
  };
}> {
  return apiFetch(`/help-chat/session/${encodeURIComponent(sessionId)}/messages`, {
    method: 'POST',
    storeId,
    portal: 'store',
    body: payload,
    timeoutMs: 90_000,
  });
}

export async function feedbackHelpChatSession(
  storeId: string,
  sessionId: string,
  payload: { satisfaction: 'satisfied' | 'unsatisfied'; reason?: string },
): Promise<{ data: { session: HelpChatSession } }> {
  return apiFetch(`/help-chat/session/${encodeURIComponent(sessionId)}/feedback`, {
    method: 'POST',
    storeId,
    portal: 'store',
    body: payload,
  });
}

/** Storefront customer → merchant Live Chat inbox (per store_id). */
export async function fetchStoreCustomerChatInbox(
  storeId: string,
  params?: { status?: string; q?: string; page?: number; per_page?: number },
): Promise<{
  data: HelpChatSession[];
  meta?: {
    total?: number;
    waiting?: number;
    page?: number;
    per_page?: number;
    page_count?: number;
    source?: string;
  };
}> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.q) qs.set('q', params.q);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  const q = qs.toString();
  return apiFetch(`/help-chat/customer-inbox${q ? `?${q}` : ''}`, { storeId, portal: 'store' });
}

export async function fetchStoreCustomerChatSession(
  storeId: string,
  sessionId: string,
): Promise<{ data: { session: HelpChatSession; messages: HelpChatMessage[] } }> {
  return apiFetch(`/help-chat/customer-inbox/${encodeURIComponent(sessionId)}`, {
    storeId,
    portal: 'store',
  });
}

export async function replyStoreCustomerChat(
  storeId: string,
  sessionId: string,
  payload: { body: string; attachment_url?: string; attachment_type?: string },
): Promise<{ data: { message: HelpChatMessage; session: HelpChatSession } }> {
  return apiFetch(`/help-chat/customer-inbox/${encodeURIComponent(sessionId)}/reply`, {
    method: 'POST',
    storeId,
    portal: 'store',
    body: payload,
  });
}

export async function patchStoreCustomerChatSession(
  storeId: string,
  sessionId: string,
  payload: { status?: string },
): Promise<{ data: HelpChatSession }> {
  return apiFetch(`/help-chat/customer-inbox/${encodeURIComponent(sessionId)}`, {
    method: 'PATCH',
    storeId,
    portal: 'store',
    body: payload,
  });
}

export async function fetchMasterHelpChatSessions(params?: {
  status?: string;
  store_id?: string;
  q?: string;
  page?: number;
  per_page?: number;
}): Promise<{
  data: HelpChatSession[];
  meta?: {
    total?: number;
    waiting?: number;
    page?: number;
    per_page?: number;
    page_count?: number;
    source?: string;
  };
}> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.store_id) qs.set('store_id', params.store_id);
  if (params?.q) qs.set('q', params.q);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  const q = qs.toString();
  return apiFetch(`/master/help-chat/sessions${q ? `?${q}` : ''}`, { portal: 'master' });
}

export async function fetchMasterHelpChatSession(sessionId: string): Promise<{
  data: { session: HelpChatSession; messages: HelpChatMessage[] };
}> {
  return apiFetch(`/master/help-chat/sessions/${encodeURIComponent(sessionId)}`, {
    portal: 'master',
  });
}

export async function replyMasterHelpChat(
  sessionId: string,
  payload: { body: string; attachment_url?: string; attachment_type?: string },
): Promise<{ data: { message: HelpChatMessage; session: HelpChatSession } }> {
  return apiFetch(`/master/help-chat/sessions/${encodeURIComponent(sessionId)}/reply`, {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function masterHelpChatAiReply(
  sessionId: string,
  payload?: { hint?: string; send?: boolean },
): Promise<{
  data: {
    draft?: string;
    message?: HelpChatMessage;
    session?: HelpChatSession;
    model?: string;
  };
}> {
  return apiFetch(`/master/help-chat/sessions/${encodeURIComponent(sessionId)}/ai-reply`, {
    method: 'POST',
    portal: 'master',
    body: payload || {},
    timeoutMs: 90_000,
  });
}

export async function fetchMasterHelpChatAnalytics(): Promise<{
  data: Record<string, number | string>;
}> {
  return apiFetch('/master/help-chat/analytics', { portal: 'master' });
}

export async function fetchMasterHelpChatAgents(): Promise<{
  data: Array<{ id?: string; name?: string; email?: string; role?: string }>;
}> {
  return apiFetch('/master/help-chat/agents', { portal: 'master' });
}

export async function fetchMasterHelpKb(storeId?: string): Promise<{ data: HelpKbArticle[] }> {
  const qs = storeId ? `?store_id=${encodeURIComponent(storeId)}` : '';
  return apiFetch(`/master/help-chat/kb${qs}`, { portal: 'master' });
}

export async function createMasterHelpKb(
  payload: Partial<HelpKbArticle>,
): Promise<{ data: HelpKbArticle }> {
  return apiFetch('/master/help-chat/kb', { method: 'POST', portal: 'master', body: payload });
}

export async function patchMasterHelpKb(
  id: string,
  payload: Partial<HelpKbArticle>,
): Promise<{ data: HelpKbArticle }> {
  return apiFetch(`/master/help-chat/kb/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

export async function patchMasterHelpChatSession(
  sessionId: string,
  payload: { status?: string; assignee?: string | null },
): Promise<{ data: HelpChatSession }> {
  return apiFetch(`/master/help-chat/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterHelpChatSettings(storeId?: string): Promise<{ data: HelpChatSettings }> {
  const qs = storeId ? `?store_id=${encodeURIComponent(storeId)}` : '';
  return apiFetch(`/master/help-chat/settings${qs}`, { portal: 'master' });
}

export async function saveMasterHelpChatSettings(
  payload: HelpChatSettings & { store_id?: string | null },
): Promise<{ data: HelpChatSettings }> {
  return apiFetch('/master/help-chat/settings', {
    method: 'PUT',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterNotifications(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; new?: number; source?: string };
}> {
  return apiFetch('/master/notifications', { portal: 'master' });
}

export type MasterPlatformOverview = {
  totals: {
    products: number;
    customers: number;
    orders: number;
    pending_orders: number;
    active_coupons: number;
    revenue: number;
    sales: number;
    visitors: number;
  };
  series: {
    orders: { label: string; value: number }[];
    revenue: { label: string; value: number }[];
    customers: { label: string; value: number }[];
    products?: { label: string; value: number }[];
  };
  visits_by_weekday?: { dayEn: string; dayAr: string; percentage: number }[];
  visits_growth?: number | null;
};

/** Master home KPIs — one aggregate query (scales to 100+ stores). */
export async function fetchMasterPlatformOverview(range: string): Promise<{
  data: MasterPlatformOverview;
  meta?: { range?: string; source?: string; last_refresh?: string };
}> {
  const qs = new URLSearchParams({ range: range || 'month' });
  return apiFetch(`/master/platform-overview?${qs.toString()}`, { portal: 'master' });
}

export async function markMasterNotifications(payload: {
  ids?: string[];
  status?: string;
  all?: boolean;
}): Promise<{ ok?: boolean }> {
  return apiFetch('/master/notifications/mark', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

/** SOUQ PLUS Phase 2 — Master admin users + role matrix. */
export async function fetchMasterAdmins(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { mfa?: string; source?: string };
}> {
  return apiFetch('/master/security/admins', { portal: 'master' });
}

export async function createMasterAdmin(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/security/admins', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function patchMasterAdmin(
  id: string,
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch(`/master/security/admins/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterRoleMatrix(): Promise<{
  data: Record<string, Record<string, boolean>>;
  meta?: { roles?: string[]; permissions?: string[]; mfa?: string };
}> {
  return apiFetch('/master/security/roles', { portal: 'master' });
}

export async function putMasterRolePermissions(
  role: string,
  permissions: Record<string, boolean>,
): Promise<{ ok?: boolean }> {
  return apiFetch(`/master/security/roles/${encodeURIComponent(role)}/permissions`, {
    method: 'PUT',
    portal: 'master',
    body: { permissions },
  });
}

/** KSA merchant KYC — store scoped. */
export type StoreKycPayload = Record<string, unknown>;

export async function fetchStoreKyc(
  storeId: string,
): Promise<{ data: Record<string, unknown> | null; meta?: Record<string, unknown> }> {
  // Live route may 404 until API hotfiles deploy — treat as empty draft (no throw).
  const res = await apiFetch<{ data: Record<string, unknown> | null; meta?: Record<string, unknown> } | null>(
    '/store/kyc',
    { storeId, portal: 'store', allowNotFound: true },
  );
  if (!res) {
    return { data: null, meta: { status: 'not_started', source: 'allow_not_found' } };
  }
  return res;
}

export async function saveStoreKyc(
  storeId: string,
  payload: StoreKycPayload,
): Promise<{ ok?: boolean; data?: Record<string, unknown> }> {
  return apiFetch('/store/kyc', {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { ...payload, action: 'save' },
  });
}

export async function submitStoreKyc(
  storeId: string,
  payload: StoreKycPayload,
): Promise<{ ok?: boolean; data?: Record<string, unknown> }> {
  return apiFetch('/store/kyc', {
    method: 'POST',
    storeId,
    portal: 'store',
    body: { ...payload, action: 'submit' },
  });
}

export async function fetchMasterKycQueue(params?: {
  status?: string;
  store_id?: string;
}): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; pending?: number; source?: string };
}> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.store_id) qs.set('store_id', params.store_id);
  const q = qs.toString();
  return apiFetch(`/master/kyc${q ? `?${q}` : ''}`, { portal: 'master' });
}

export async function fetchMasterKycDetail(
  idOrStore: string,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch(`/master/kyc/${encodeURIComponent(idOrStore)}`, { portal: 'master' });
}

export async function patchMasterKyc(
  idOrStore: string,
  payload: { status: string; reason?: string },
): Promise<{ ok?: boolean; data?: Record<string, unknown> }> {
  return apiFetch(`/master/kyc/${encodeURIComponent(idOrStore)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

/** SOUQ PLUS Phase 3 — Doc verification queue. */
export async function fetchMasterVerificationQueue(params?: {
  status?: string;
}): Promise<{ data: Array<Record<string, unknown>>; meta?: { total?: number; source?: string } }> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  const q = qs.toString();
  return apiFetch(`/master/accounts/verification${q ? `?${q}` : ''}`, { portal: 'master' });
}

export async function createMasterVerification(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/accounts/verification', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function patchMasterVerification(
  id: string,
  payload: Record<string, unknown>,
): Promise<{ ok?: boolean }> {
  return apiFetch(`/master/accounts/verification/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

/** SOUQ PLUS Phase 4 — CS CMS collections. */
export type MasterCsCollection =
  | 'complaints'
  | 'surveys'
  | 'announcements'
  | 'incidents'
  | 'help';

export async function fetchMasterCsCollection(
  collection: MasterCsCollection,
): Promise<{ data: Array<Record<string, unknown>>; meta?: { total?: number; source?: string } }> {
  return apiFetch(`/master/support/${collection}`, { portal: 'master' });
}

export async function createMasterCsItem(
  collection: MasterCsCollection,
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch(`/master/support/${collection}`, {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function patchMasterCsItem(
  collection: Exclude<MasterCsCollection, 'help'>,
  id: string,
  payload: Record<string, unknown>,
): Promise<{ ok?: boolean }> {
  return apiFetch(`/master/support/${collection}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

/** SOUQ PLUS Phase 5 — Policies / jobs / errors / payments gate. */
export async function fetchMasterPolicies(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { source?: string };
}> {
  return apiFetch('/master/settings/policies', { portal: 'master' });
}

export async function patchMasterPolicy(
  payload: Record<string, unknown>,
): Promise<{ ok?: boolean }> {
  return apiFetch('/master/settings/policies', {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterOpsJobs(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { source?: string; note?: string };
}> {
  return apiFetch('/master/ops/jobs', { portal: 'master' });
}

/** Master Updates — persisted platform_updates (MySQL). */
export async function fetchMasterUpdates(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; source?: string };
}> {
  return apiFetch('/master/updates', { portal: 'master' });
}

export async function patchMasterUpdate(
  id: string,
  payload: Record<string, unknown>,
): Promise<{ ok?: boolean; data?: Record<string, unknown> }> {
  return apiFetch(`/master/updates/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterOpsErrors(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; source?: string };
}> {
  return apiFetch('/master/ops/errors', { portal: 'master' });
}

export async function fetchMasterPaymentsLedger(): Promise<{
  data: unknown[];
  meta?: { available?: boolean; reason?: string };
}> {
  return apiFetch('/master/payments/ledger', { portal: 'master' });
}

/** SOUQ PLUS Phase 6 — Attachment metadata. */
export async function fetchMasterAttachments(params?: {
  entity_type?: string;
  entity_id?: string;
}): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { malware_scan?: string; max_bytes?: number; allowed_ext?: string[] };
}> {
  const qs = new URLSearchParams();
  if (params?.entity_type) qs.set('entity_type', params.entity_type);
  if (params?.entity_id) qs.set('entity_id', params.entity_id);
  const q = qs.toString();
  return apiFetch(`/master/attachments${q ? `?${q}` : ''}`, { portal: 'master' });
}

export async function createMasterAttachment(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/attachments', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

/** SOUQ PLUS Phase 7 — Messaging. */
export async function fetchMasterMessagingChannels(): Promise<{
  data: Array<Record<string, unknown>>;
}> {
  return apiFetch('/master/messaging/channels', { portal: 'master' });
}

export async function fetchMasterMessageTemplates(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { variables?: string[] };
}> {
  return apiFetch('/master/messaging/templates', { portal: 'master' });
}

export async function patchMasterMessageTemplate(
  id: string,
  payload: Record<string, unknown>,
): Promise<{ ok?: boolean }> {
  return apiFetch(`/master/messaging/templates/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterMessageDeliveries(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { note?: string };
}> {
  return apiFetch('/master/messaging/deliveries', { portal: 'master' });
}

/** SOUQ PLUS Phase 8 — Governance. */
export async function fetchStoreStatusHistory(storeId?: string): Promise<{
  data: Array<Record<string, unknown>>;
}> {
  const qs = storeId ? `?store_id=${encodeURIComponent(storeId)}` : '';
  return apiFetch(`/master/stores/status-history${qs}`, { portal: 'master' });
}

export async function createStoreStatusHistory(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/stores/status-history', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterMaintenanceEvents(): Promise<{
  data: Array<Record<string, unknown>>;
}> {
  return apiFetch('/master/ops/maintenance', { portal: 'master' });
}

export async function createMasterMaintenanceEvent(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/ops/maintenance', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function fetchPrivacyDataRequests(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number };
}> {
  return apiFetch('/master/privacy/requests', { portal: 'master' });
}

export async function createPrivacyDataRequest(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/privacy/requests', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function patchPrivacyDataRequest(
  id: string,
  payload: Record<string, unknown>,
): Promise<{ ok?: boolean }> {
  return apiFetch(`/master/privacy/requests/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

/** SOUQ PLUS Phase 9 — MFA status + acceptance checklist. */
export async function fetchMasterMfaStatus(): Promise<{
  data: { available?: boolean; enrolled?: boolean; status?: string };
  meta?: { note?: string };
}> {
  return apiFetch('/master/security/mfa-status', { portal: 'master' });
}

export async function fetchMasterAcceptanceChecklist(): Promise<{
  data: Array<{ id: string; label: string; status: string }>;
  meta?: { signed_off?: boolean; note?: string };
}> {
  return apiFetch('/master/acceptance/checklist', { portal: 'master' });
}

export async function fetchMasterServices(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; source?: string };
}> {
  return apiFetch('/master/services', { portal: 'master' });
}

export async function createMasterService(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/services', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function patchMasterService(
  id: string,
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch(`/master/services/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterPointTransactions(): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; source?: string; note?: string };
}> {
  return apiFetch('/master/points/transactions', { portal: 'master' });
}

export async function adjustMasterPoints(
  payload: Record<string, unknown>,
): Promise<{ data: Record<string, unknown> }> {
  return apiFetch('/master/points/adjust', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterSessions(): Promise<{
  data: Array<Record<string, unknown>>;
}> {
  return apiFetch('/master/security/sessions', { portal: 'master' });
}

export async function revokeMasterSessions(payload: {
  session_id?: string;
  all?: boolean;
}): Promise<{ ok?: boolean }> {
  return apiFetch('/master/security/sessions/revoke', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function fetchMasterLoginAttempts(): Promise<{
  data: Array<Record<string, unknown>>;
}> {
  return apiFetch('/master/security/login-attempts', { portal: 'master' });
}

/** SOUQ PLUS Phase 1 — Master audit log. */
export async function fetchAuditLogs(params?: {
  page?: number;
  per_page?: number;
  action?: string;
  store_id?: string;
}): Promise<{
  data: Array<Record<string, unknown>>;
  meta?: { total?: number; page?: number; per_page?: number; last_refresh?: string; source?: string };
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  if (params?.action) qs.set('action', params.action);
  if (params?.store_id) qs.set('store_id', params.store_id);
  const q = qs.toString();
  return apiFetch(`/audit-logs${q ? `?${q}` : ''}`, { portal: 'master' });
}

export async function createStore(
  payload: Record<string, unknown>,
): Promise<Store> {
  const res = await apiFetch<ItemResponse<ApiStoreRow>>('/stores', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
  return mapStore(res.data);
}

export async function updateStore(
  id: string,
  patch: Record<string, unknown>,
): Promise<Store> {
  const res = await apiFetch<ItemResponse<ApiStoreRow>>(`/stores/${id}`, {
    method: 'PATCH',
    portal: 'master',
    body: patch,
  });
  return mapStore(res.data);
}

export async function deleteStoreApi(id: string): Promise<void> {
  await apiFetch(`/stores/${id}`, {
    method: 'DELETE',
    portal: 'master',
  });
}

export type ProductListQuery = {
  q?: string;
  status?: string;
  category?: string;
  is_active?: boolean;
  sort?: string;
  dir?: 'asc' | 'desc';
  page?: number;
  per_page?: number;
  all?: boolean;
  stock?: '0' | 'out' | 'low';
};

export type ProductListResult = {
  data: Product[];
  meta: {
    total: number;
    page: number;
    per_page: number;
    last_page: number;
    sort: string;
    dir: string;
    counts?: {
      total: number;
      active: number;
      out_of_stock: number;
      draft: number;
    };
  };
};

export async function fetchProducts(
  storeId: string,
  query: ProductListQuery = { all: true },
): Promise<Product[]> {
  try {
    const res = await fetchProductsPage(storeId, query);
    return res.data;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Stale Sanctum token must not blank the catalog. Public catalog is the lifetime read path.
    if (!/401|unauth|session expired|sign in again/i.test(msg)) throw err;
    return fetchStorefrontCatalog(storeId);
  }
}

export async function fetchProductsPage(
  storeId: string,
  query: ProductListQuery = {},
): Promise<ProductListResult> {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.status) params.set('status', query.status);
  if (query.category) params.set('category', query.category);
  if (query.is_active !== undefined) params.set('is_active', String(query.is_active));
  if (query.sort) params.set('sort', query.sort);
  if (query.dir) params.set('dir', query.dir);
  if (query.page) params.set('page', String(query.page));
  if (query.per_page) params.set('per_page', String(query.per_page));
  if (query.stock) params.set('stock', query.stock);
  if (query.all) params.set('all', '1');

  const qs = params.toString();
  const res = await apiFetch<
    ListResponse<ApiProductRow> & { meta?: ProductListResult['meta'] }
  >(`/products${qs ? `?${qs}` : ''}`, { storeId });

  const data = (res.data ?? []).map(mapProduct);
  return {
    data,
    meta: res.meta ?? {
      total: data.length,
      page: 1,
      per_page: data.length || 25,
      last_page: 1,
      sort: query.sort ?? 'updated_at',
      dir: query.dir ?? 'desc',
    },
  };
}

export type CreateProductPayload = {
  name: string;
  name_ar?: string | null;
  price: number;
  sku: string;
  stock?: number;
  category?: string;
  category_ar?: string | null;
  category_list?: string[] | null;
  categories?: string[] | null;
  cost_price?: number | null;
  published_at?: string | null;
  visibility?: 'active' | 'draft' | 'scheduled';
  image_url?: string;
  original_price?: number | null;
  description?: string | null;
  subtitle?: string | null;
  subtitle_ar?: string | null;
  gallery_urls?: string[];
  video_url?: string | null;
  tags?: string[];
  product_options?: Product['productOptions'];
  custom_fields?: Product['customFields'];
  conditional_rules?: Product['conditionalRules'];
  badge?: string | null;
  badge_en?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_keywords?: string | null;
  status?: Product['status'];
  is_active?: boolean;
  is_featured?: boolean;
  weight_kg?: number | null;
  brand?: string | null;
  product_type?: string | null;
  google_taxonomy?: string | null;
  sales_channels?: string[] | null;
  discount_start_at?: string | null;
  discount_end_at?: string | null;
  sale_price?: number | null;
  discount_type?: 'percentage' | 'fixed_amount' | 'fixed_price' | 'quantity_offer' | null;
  discount_percent?: number | null;
  discount_amount?: number | null;
  discount_fixed_price?: number | null;
  discount_buy_qty?: number | null;
  discount_get_qty?: number | null;
  discount_get_reward?: 'free' | 'amount' | 'percent' | null;
  tax_rate?: number | null;
  shipping_mode?: 'store_default' | 'own_delivery' | 'shipping_company' | null;
  shipping_method_id?: string | null;
  delivery_fee?: number | null;
  estimated_delivery_text?: string | null;
  requires_own_driver?: boolean;
  allow_own_delivery?: boolean;
  allow_shipping_company?: boolean;
  shipping_rate_mode?: 'fixed' | 'per_kg' | 'per_km' | 'zone' | null;
  shipping_per_kg_rate?: number | null;
  shipping_per_km_rate?: number | null;
  shipping_payment_options?: Array<'cod' | 'online' | 'bank_transfer'> | null;
};

export type UpdateProductPayload = Partial<CreateProductPayload>;

export async function createProduct(
  storeId: string,
  payload: CreateProductPayload,
): Promise<Product> {
  const res = await apiFetch<ItemResponse<ApiProductRow>>('/products', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return mapProduct(res.data);
}

export async function updateProduct(
  storeId: string,
  id: string,
  payload: UpdateProductPayload,
): Promise<Product> {
  const res = await apiFetch<ItemResponse<ApiProductRow>>(`/products/${id}`, {
    method: 'PATCH',
    storeId,
    body: payload,
  });
  return mapProduct(res.data);
}

/** Full product row (options + variations) for edit — list pages often omit heavy fields. */
export async function fetchProduct(storeId: string, id: string): Promise<Product> {
  const res = await apiFetch<ItemResponse<ApiProductRow>>(`/products/${id}`, {
    storeId,
  });
  return mapProduct(res.data);
}

export type ProductGroupMemberPayload = {
  child_product_id: string;
  selector_image_url?: string | null;
  sort_order?: number;
};

export type ProductGroupMemberRow = {
  id: string;
  store_id: string;
  parent_product_id: string;
  child_product_id: string;
  sort_order: number;
  selector_image_url?: string | null;
  child?: Product | null;
};

/** HiBrew coffee-only: list children of a grouped parent. */
export async function fetchProductGroupMembers(
  storeId: string,
  parentId: string,
): Promise<ProductGroupMemberRow[]> {
  const res = await apiFetch<{ data?: Array<Record<string, unknown>> }>(
    `/products/${parentId}/group-members`,
    { storeId },
  );
  return (res.data || []).map((row) => {
    const childRaw = row.child as ApiProductRow | undefined;
    return {
      id: String(row.id || ''),
      store_id: String(row.store_id || storeId),
      parent_product_id: String(row.parent_product_id || parentId),
      child_product_id: String(row.child_product_id || ''),
      sort_order: Number(row.sort_order || 0),
      selector_image_url:
        row.selector_image_url == null || row.selector_image_url === ''
          ? null
          : String(row.selector_image_url),
      child: childRaw ? mapProduct(childRaw) : null,
    };
  });
}

/** HiBrew coffee-only: replace ordered 3–4 child membership. */
export async function syncProductGroupMembers(
  storeId: string,
  parentId: string,
  members: ProductGroupMemberPayload[],
): Promise<ProductGroupMemberRow[]> {
  const res = await apiFetch<{ data?: Array<Record<string, unknown>> }>(
    `/products/${parentId}/group-members`,
    {
      method: 'PUT',
      storeId,
      body: { members },
    },
  );
  return (res.data || []).map((row) => {
    const childRaw = row.child as ApiProductRow | undefined;
    return {
      id: String(row.id || ''),
      store_id: String(row.store_id || storeId),
      parent_product_id: String(row.parent_product_id || parentId),
      child_product_id: String(row.child_product_id || ''),
      sort_order: Number(row.sort_order || 0),
      selector_image_url:
        row.selector_image_url == null || row.selector_image_url === ''
          ? null
          : String(row.selector_image_url),
      child: childRaw ? mapProduct(childRaw) : null,
    };
  });
}

/** Soft-delete → recycle bin (status=archived). */
export async function deleteProduct(
  storeId: string,
  id: string,
): Promise<Product | void> {
  const res = await apiFetch<ItemResponse<ApiProductRow> & { id?: string }>(
    `/products/${id}`,
    { method: 'DELETE', storeId },
  );
  return res?.data ? mapProduct(res.data) : undefined;
}

/** Restore from recycle bin → draft. */
export async function restoreProduct(
  storeId: string,
  id: string,
): Promise<Product> {
  const res = await apiFetch<ItemResponse<ApiProductRow>>(
    `/products/${id}/restore`,
    { method: 'POST', storeId },
  );
  return mapProduct(res.data);
}

/** Permanent delete — only for archived (recycle bin) products. */
export async function forceDeleteProduct(
  storeId: string,
  id: string,
): Promise<void> {
  await apiFetch(`/products/${id}/force`, { method: 'DELETE', storeId });
}

export async function togglePublishProduct(
  storeId: string,
  id: string,
): Promise<Product> {
  const res = await apiFetch<ItemResponse<ApiProductRow>>(
    `/products/${id}/toggle-publish`,
    { method: 'POST', storeId },
  );
  return mapProduct(res.data);
}

export type ProductCopySuggestion = {
  title: string;
  subtitle: string;
  description: string;
  seo_title?: string;
  seo_description?: string;
  tags?: string[];
  title_en?: string;
  title_ar?: string;
  subtitle_en?: string;
  subtitle_ar?: string;
  description_en?: string;
  description_ar?: string;
  seo_title_en?: string;
  seo_title_ar?: string;
  seo_description_en?: string;
  seo_description_ar?: string;
  seo_keywords_en?: string;
  seo_keywords_ar?: string;
  tags_en?: string[];
  tags_ar?: string[];
  brand?: string;
  categories?: string[];
  price_sar?: number | null;
  price_source?: 'image' | 'known_model' | 'catalog_match' | null;
  google_taxonomy?: string;
  barcode?: string;
  weight_kg?: number | null;
  used_image?: boolean;
  saved: boolean;
  model?: string;
};

/** AI product details from name (+ optional image) — does not save the product. */
export async function suggestProductCopy(
  storeId: string,
  payload: {
    name?: string;
    category?: string;
    brand?: string;
    product_type?: string;
    seed?: string;
    store_name?: string;
    locale?: 'ar' | 'en';
    image_url?: string;
    available_categories?: string[];
    available_brands?: string[];
    /** Prior catalog rows for this store — AI uses as real reference (not invent). */
    catalog_samples?: Array<{
      name?: string;
      name_ar?: string;
      brand?: string;
      category?: string;
      price?: number | null;
      sku?: string;
      tags?: string[];
    }>;
  },
): Promise<ProductCopySuggestion> {
  const res = await apiFetch<{ data: ProductCopySuggestion }>(
    '/ai-media/product-copy',
    { method: 'POST', storeId, body: payload, timeoutMs: 70_000 },
  );
  return res.data;
}

function mapVariation(row: Record<string, unknown>): ProductVariation {
  const optsRaw = row.options;
  let options: Record<string, string> = {};
  if (optsRaw && typeof optsRaw === 'object' && !Array.isArray(optsRaw)) {
    options = Object.fromEntries(
      Object.entries(optsRaw as Record<string, unknown>)
        .filter(([, v]) => v != null && v !== '')
        .map(([k, v]) => [k, String(v)]),
    );
  }
  return {
    id: String(row.id ?? ''),
    storeId: String(row.store_id ?? ''),
    productId: String(row.product_id ?? ''),
    sku: String(row.sku ?? ''),
    barcode: row.barcode == null || row.barcode === '' ? null : String(row.barcode),
    options,
    price: row.price == null || row.price === '' ? null : Number(row.price),
    compareAtPrice:
      row.compare_at_price == null || row.compare_at_price === ''
        ? null
        : Number(row.compare_at_price),
    stock: Number(row.stock ?? 0),
    weight: row.weight == null || row.weight === '' ? null : Number(row.weight),
    weightUnit: row.weight_unit == null || row.weight_unit === '' ? 'kg' : String(row.weight_unit),
    lowStockAlert:
      row.low_stock_alert == null || row.low_stock_alert === ''
        ? null
        : Number(row.low_stock_alert),
    unlimitedStock: Boolean(row.unlimited_stock ?? false),
    imageUrl: row.image_url == null || row.image_url === '' ? null : String(row.image_url),
    isActive: row.is_active === undefined ? true : Boolean(row.is_active),
  };
}

export type VariationPayload = {
  id?: string;
  sku: string;
  barcode?: string | null;
  options?: Record<string, string>;
  price?: number | null;
  compare_at_price?: number | null;
  stock?: number;
  weight?: number | null;
  weight_unit?: string | null;
  low_stock_alert?: number | null;
  unlimited_stock?: boolean;
  image_url?: string | null;
  is_active?: boolean;
};

export async function fetchVariations(
  storeId: string,
  productId: string,
): Promise<ProductVariation[]> {
  const res = await apiFetch<ListResponse<Record<string, unknown>>>(
    `/products/${productId}/variations`,
    { storeId },
  );
  return (res.data ?? []).map(mapVariation);
}

export async function createVariation(
  storeId: string,
  productId: string,
  payload: VariationPayload,
): Promise<ProductVariation> {
  const res = await apiFetch<ItemResponse<Record<string, unknown>>>(
    `/products/${productId}/variations`,
    { method: 'POST', storeId, body: payload },
  );
  return mapVariation(res.data);
}

export async function updateVariation(
  storeId: string,
  productId: string,
  id: string,
  payload: Partial<VariationPayload>,
): Promise<ProductVariation> {
  const res = await apiFetch<ItemResponse<Record<string, unknown>>>(
    `/products/${productId}/variations/${id}`,
    { method: 'PATCH', storeId, body: payload },
  );
  return mapVariation(res.data);
}

export async function deleteVariation(
  storeId: string,
  productId: string,
  id: string,
): Promise<void> {
  await apiFetch(`/products/${productId}/variations/${id}`, {
    method: 'DELETE',
    storeId,
  });
}

/** Create, update, or remove variant rows so the matrix matches the editor. */
export async function syncProductVariations(
  storeId: string,
  productId: string,
  variations: ProductVariation[],
): Promise<ProductVariation[]> {
  const remote = await fetchVariations(storeId, productId);
  const remoteIds = new Set(remote.map((row) => row.id));
  const kept = new Set<string>();
  const saved: ProductVariation[] = [];

  for (const v of variations) {
    const payload: VariationPayload = {
      id: v.id || undefined,
      sku: v.sku,
      barcode: v.barcode ?? null,
      options: v.options || {},
      price: v.price,
      compare_at_price: v.compareAtPrice ?? null,
      stock: Number(v.stock) || 0,
      weight: v.weight ?? null,
      weight_unit: v.weightUnit ?? 'kg',
      low_stock_alert: v.lowStockAlert ?? null,
      unlimited_stock: !!v.unlimitedStock,
      image_url: v.imageUrl || null,
      is_active: v.isActive !== false,
    };
    if (v.id && remoteIds.has(v.id)) {
      saved.push(await updateVariation(storeId, productId, v.id, payload));
      kept.add(v.id);
    } else {
      const created = await createVariation(storeId, productId, payload);
      saved.push(created);
      kept.add(created.id);
    }
  }

  for (const row of remote) {
    if (!kept.has(row.id)) {
      await deleteVariation(storeId, productId, row.id);
    }
  }

  return saved;
}

function mapCategory(row: Record<string, unknown>): StoreCategory {
  return {
    id: String(row.id ?? ''),
    storeId: String(row.store_id ?? ''),
    parentId: row.parent_id == null || row.parent_id === '' ? null : String(row.parent_id),
    name: String(row.name ?? ''),
    nameAr: row.name_ar == null || row.name_ar === '' ? null : String(row.name_ar),
    slug: String(row.slug ?? ''),
    imageUrl: row.image_url == null || row.image_url === '' ? null : String(row.image_url),
    sortOrder: Number(row.sort_order ?? 0),
    metaTitle: row.meta_title == null || row.meta_title === '' ? null : String(row.meta_title),
    metaDescription:
      row.meta_description == null || row.meta_description === ''
        ? null
        : String(row.meta_description),
    metaTitleEn:
      row.meta_title_en == null || row.meta_title_en === ''
        ? undefined
        : String(row.meta_title_en),
    metaDescriptionEn:
      row.meta_description_en == null || row.meta_description_en === ''
        ? undefined
        : String(row.meta_description_en),
    isActive: row.is_active === undefined ? true : Boolean(row.is_active),
  };
}

export type CategoryPayload = {
  name: string;
  name_ar?: string | null;
  slug?: string | null;
  parent_id?: string | null;
  image_url?: string | null;
  sort_order?: number;
  meta_title?: string | null;
  meta_description?: string | null;
  is_active?: boolean;
};

export async function fetchCategories(
  storeId: string,
  query: { q?: string; parent_id?: string; roots?: boolean; all?: boolean } = {
    all: true,
  },
): Promise<StoreCategory[]> {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.parent_id) params.set('parent_id', query.parent_id);
  if (query.roots) params.set('roots', '1');
  if (query.all !== false) params.set('all', '1');
  const qs = params.toString();
  // Public taxonomy GET (store.id). Auth header + no membership → 403 loop in admin.
  const res = await apiFetch<ListResponse<Record<string, unknown>>>(
    `/categories${qs ? `?${qs}` : ''}`,
    { storeId, skipAuth: true },
  );
  return (res.data ?? []).map(mapCategory);
}

export async function createCategory(
  storeId: string,
  payload: CategoryPayload,
): Promise<StoreCategory> {
  const res = await apiFetch<ItemResponse<Record<string, unknown>>>('/categories', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return mapCategory(res.data);
}

export async function updateCategory(
  storeId: string,
  id: string,
  payload: Partial<CategoryPayload>,
): Promise<StoreCategory> {
  const res = await apiFetch<ItemResponse<Record<string, unknown>>>(
    `/categories/${id}`,
    { method: 'PATCH', storeId, body: payload },
  );
  return mapCategory(res.data);
}

export async function deleteCategory(storeId: string, id: string): Promise<void> {
  await apiFetch(`/categories/${id}`, { method: 'DELETE', storeId });
}

export type OrderListQuery = {
  q?: string;
  status?: string;
  payment_status?: string;
  payment_method?: string;
  source?: string;
  from_date?: string;
  to_date?: string;
  sort?: string;
  dir?: 'asc' | 'desc';
  page?: number;
  per_page?: number;
  all?: boolean;
  /** Skip line-item eager load. List uses items_summary; open row loads items. */
  lean?: boolean;
};

export type OrderListResult = {
  data: Order[];
  meta: {
    total: number;
    page: number;
    per_page: number;
    last_page: number;
    sort: string;
    dir: string;
  };
};

export type OrderSummaryResult = {
  store_id: string;
  total: number;
  by_status: Record<string, number>;
};

export async function fetchOrders(
  storeId: string,
  query: OrderListQuery = { all: true, lean: true },
): Promise<Order[]> {
  const res = await fetchOrdersPage(storeId, {
    lean: true,
    ...query,
  });
  return res.data;
}

export async function fetchOrdersPage(
  storeId: string,
  query: OrderListQuery = {},
): Promise<OrderListResult> {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.status) params.set('status', query.status);
  if (query.payment_status) params.set('payment_status', query.payment_status);
  if (query.payment_method) params.set('payment_method', query.payment_method);
  if (query.source) params.set('source', query.source);
  if (query.from_date) params.set('from_date', query.from_date);
  if (query.to_date) params.set('to_date', query.to_date);
  if (query.sort) params.set('sort', query.sort);
  if (query.dir) params.set('dir', query.dir);
  if (query.page) params.set('page', String(query.page));
  if (query.per_page) params.set('per_page', String(query.per_page));
  if (query.all) params.set('all', '1');
  if (query.lean) params.set('lean', '1');

  const qs = params.toString();
  const res = await apiFetch<
    ListResponse<ApiOrderRow> & { meta?: OrderListResult['meta'] }
  >(`/orders${qs ? `?${qs}` : ''}`, { storeId });

  const data = (res.data ?? []).map(mapOrder);
  return {
    data,
    meta: res.meta ?? {
      total: data.length,
      page: 1,
      per_page: data.length || 25,
      last_page: 1,
      sort: query.sort ?? 'order_date',
      dir: query.dir ?? 'desc',
    },
  };
}

export async function fetchOrdersSummary(
  storeId: string,
): Promise<OrderSummaryResult> {
  return await apiFetch<OrderSummaryResult>('/orders?summary=1', { storeId });
}

export async function createOrder(
  storeId: string,
  payload: Record<string, unknown>,
): Promise<{ order: Order; customer?: Customer }> {
  const res = await apiFetch<{ data: ApiOrderRow; customer?: ApiCustomerRow }>('/orders', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return {
    order: mapOrder(res.data),
    customer: res.customer ? mapCustomer(res.customer) : undefined,
  };
}

export async function fetchOrder(storeId: string, id: string): Promise<Order> {
  const res = await apiFetch<{ data: ApiOrderRow }>(`/orders/${id}`, { storeId });
  return mapOrder(res.data);
}

export async function updateOrderStatus(
  storeId: string,
  id: string,
  status: Order['status'],
): Promise<Order> {
  const res = await apiFetch<ItemResponse<ApiOrderRow>>(`/orders/${id}`, {
    method: 'PATCH',
    storeId,
    body: { status },
  });
  return mapOrder(res.data);
}

export async function updateOrder(
  storeId: string,
  id: string,
  payload: Record<string, unknown>,
): Promise<Order> {
  const res = await apiFetch<ItemResponse<ApiOrderRow>>(`/orders/${id}`, {
    method: 'PATCH',
    storeId,
    body: orderPatchToApi(payload),
  });
  return mapOrder(res.data);
}

export async function createStorefrontOrder(
  storeId: string,
  payload: Record<string, unknown>,
): Promise<{ order: Order; customer?: Customer }> {
  const custId = String(payload.customer_id || '').trim();
  const custTok = String(payload.customer_token || '').trim();
  const extraHeaders: Record<string, string> = {};
  if (custId) extraHeaders['X-Sf-Customer-Id'] = custId;
  if (custTok) extraHeaders['X-Sf-Customer-Token'] = custTok;
  const res = await apiFetch<{ data: ApiOrderRow; customer?: ApiCustomerRow }>(
    '/storefront/orders',
    {
      method: 'POST',
      storeId,
      body: payload,
      skipAuth: true,
      headers: extraHeaders,
    },
  );
  return {
    order: mapOrder(res.data),
    customer: res.customer ? mapCustomer(res.customer) : undefined,
  };
}

export type StorefrontTrackOrderPayload = {
  order_number: string;
  phone: string;
  store_id?: string;
};

export type StorefrontTrackOrderResult = {
  order_number: string;
  status: string;
  payment_status?: string | null;
  payment_method?: string | null;
  shipping_status?: string | null;
  tracking_number?: string | null;
  courier_code?: string | null;
  items_summary?: string | null;
  items_count?: number;
  delivery_location?: string | null;
  total_amount?: number;
  shipping_cost?: number | null;
  currency?: string;
  updated_at?: string | null;
  order_date?: string | null;
  estimated_delivery?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_notes?: string | null;
  items?: Array<{
    id?: string;
    product_id?: string;
    product_name?: string;
    name?: string;
    sku?: string | null;
    image?: string | null;
    image_url?: string | null;
    quantity: number;
    unit_price: number;
    price?: number;
    subtotal?: number;
    variation_id?: string | null;
    selected_options?: Record<string, unknown> | null;
  }>;
};

export async function trackStorefrontOrder(
  storeId: string,
  payload: StorefrontTrackOrderPayload,
): Promise<StorefrontTrackOrderResult> {
  const res = await apiFetch<{ data: StorefrontTrackOrderResult }>(
    '/storefront/orders/track',
    {
      method: 'POST',
      storeId,
      body: payload,
    },
  );
  return res.data;
}

export type StorefrontCustomerOrderRow = {
  id: string;
  store_id: string;
  order_number: string;
  status: string;
  payment_status?: string | null;
  payment_method?: string | null;
  shipping_status?: string | null;
  tracking_number?: string | null;
  courier_code?: string | null;
  awb_number?: string | null;
  customer_notes?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  delivery_location?: string | null;
  shipping_cost?: number | null;
  delivery_location?: string | null;
  items_count?: number;
  items_summary?: string | null;
  total_amount: number;
  shipping_cost?: number;
  currency?: string;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  order_date?: string | null;
  updated_at?: string | null;
  items?: Array<{
    id?: string;
    product_id?: string;
    product_name?: string;
    sku?: string;
    image?: string | null;
    quantity: number;
    unit_price: number;
    subtotal?: number;
  }>;
};

/** Public: real orders for this customer + store_id only. */
export async function fetchStorefrontCustomerOrders(
  storeId: string,
  payload: { email?: string; phone?: string; customer_id?: string },
): Promise<StorefrontCustomerOrderRow[]> {
  const res = await apiFetch<{ data?: StorefrontCustomerOrderRow[] }>(
    '/storefront/orders/mine',
    {
      method: 'POST',
      storeId,
      body: {
        store_id: storeId,
        email: payload.email || undefined,
        phone: payload.phone || undefined,
        customer_id: payload.customer_id || undefined,
      },
    },
  );
  return Array.isArray(res?.data) ? res.data : [];
}

export type StorefrontCustomerNotificationRow = {
  id: string;
  store_id: string;
  order_id?: string | null;
  order_number?: string | null;
  event: string;
  channel: string;
  status: string;
  preview?: string | null;
  created_at?: string | null;
};

/** Public: real customer notification deliveries for this store_id. */
export async function fetchStorefrontCustomerNotifications(
  storeId: string,
  payload: { email?: string; phone?: string; limit?: number },
): Promise<StorefrontCustomerNotificationRow[]> {
  const res = await apiFetch<{
    success?: boolean;
    data?: { items?: StorefrontCustomerNotificationRow[] };
  }>('/storefront/notifications/mine', {
    method: 'POST',
    storeId,
    body: {
      store_id: storeId,
      email: payload.email || undefined,
      phone: payload.phone || undefined,
      limit: payload.limit ?? 40,
    },
  });
  return Array.isArray(res?.data?.items) ? res.data.items : [];
}

export type StorefrontCustomerGiftCardRow = {
  id: string;
  code: string;
  balance: number;
  currency: string;
  status: string;
};

/** Public: gift cards linked to customer email for this store_id only. */
export async function fetchStorefrontCustomerGiftCards(
  storeId: string,
  email: string,
): Promise<StorefrontCustomerGiftCardRow[]> {
  const res = await apiFetch<{ data?: StorefrontCustomerGiftCardRow[] }>(
    '/storefront/gift-cards/mine',
    {
      method: 'POST',
      storeId,
      body: { store_id: storeId, email: email.trim().toLowerCase() },
    },
  );
  return Array.isArray(res?.data) ? res.data : [];
}

export async function processOrderReturn(
  storeId: string,
  id: string,
  payload: {
    reason: string;
    reason_details?: string;
    refund_amount?: number;
    restock_inventory?: boolean;
    admin_notes?: string;
    status?: string;
  },
): Promise<{ order: Order; returnRecord: any }> {
  const res = await apiFetch<{ order: ApiOrderRow; return: any }>(`/orders/${id}/return`, {
    method: 'POST',
    storeId,
    body: payload,
  });
  return {
    order: mapOrder(res.order),
    returnRecord: res.return,
  };
}

export async function fetchOrderReturns(storeId: string): Promise<any[]> {
  const res = await apiFetch<any>('/orders-returns', { storeId });
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  return [];
}

export async function updateOrderCodStatus(
  storeId: string,
  id: string,
  cod_status: string,
  cod_notes?: string,
): Promise<Order> {
  try {
    const res = await apiFetch<{ order?: ApiOrderRow; data?: ApiOrderRow }>(
      `/orders/${encodeURIComponent(id)}/cod-status`,
      {
        method: 'POST',
        storeId,
        body: { cod_status, cod_notes },
      },
    );
    const row = res.order || res.data;
    if (!row) throw new Error('COD status update returned empty order');
    return mapOrder(row);
  } catch (err) {
    // Fallback: Hostinger dual-path may 404 POST /cod-status — PATCH /orders/{id} still works.
    const status = typeof (err as { status?: unknown })?.status === 'number'
      ? Number((err as { status: number }).status)
      : 0;
    const msg = err instanceof Error ? err.message : String(err);
    const missing = status === 404 || /not found|endpoint not found/i.test(msg);
    if (!missing) throw err;
    const patched = await apiFetch<{ data?: ApiOrderRow; order?: ApiOrderRow }>(
      `/orders/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        storeId,
        body: {
          cod_status,
          cod_notes,
          ...(cod_status === 'collected_by_courier' || cod_status === 'remitted_to_bank'
            ? { payment_status: 'paid' }
            : {}),
        },
      },
    );
    const row = patched.order || patched.data;
    if (!row) throw new Error('COD status update failed');
    return mapOrder(row);
  }
}

export async function fetchCodSummary(
  storeId: string,
): Promise<{
  total_orders: number;
  total_amount: number;
  pending_collection: { count: number; amount: number };
  collected_by_courier: { count: number; amount: number };
  remitted_to_bank: { count: number; amount: number };
}> {
  const res = await apiFetch<{ summary: any }>('/orders-cod-summary', { storeId });
  return res.summary;
}

export async function deleteOrder(
  storeId: string,
  id: string,
  opts?: { reason?: string },
): Promise<void> {
  const reason = opts?.reason?.trim();
  // Prefer JSON body; also append reason as query for hosts that strip DELETE bodies.
  const path =
    reason && reason.length > 0
      ? `/orders/${encodeURIComponent(id)}?reason=${encodeURIComponent(reason)}`
      : `/orders/${encodeURIComponent(id)}`;
  await apiFetch(path, {
    method: 'DELETE',
    storeId,
    body: reason ? { reason } : undefined,
  });
}

export async function fetchCustomers(
  storeId: string,
  opts?: { page?: number; per_page?: number; all?: boolean },
): Promise<Customer[]> {
  const qs = new URLSearchParams();
  if (opts?.all) {
    qs.set('all', '1');
  } else {
    if (opts?.page) qs.set('page', String(opts.page));
    if (opts?.per_page) qs.set('per_page', String(opts.per_page));
  }
  const q = qs.toString();
  const res = await apiFetch<ListResponse<ApiCustomerRow>>(
    `/customers${q ? `?${q}` : ''}`,
    { storeId },
  );
  return (res.data ?? []).map(mapCustomer);
}

export async function createCustomer(
  storeId: string,
  payload: Record<string, unknown>,
): Promise<Customer> {
  const res = await apiFetch<ItemResponse<ApiCustomerRow>>('/customers', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return mapCustomer(res.data);
}

export async function updateCustomer(
  storeId: string,
  id: string,
  payload: Record<string, unknown>,
): Promise<Customer> {
  const res = await apiFetch<ItemResponse<ApiCustomerRow>>(
    `/customers/${id}`,
    { method: 'PATCH', storeId, body: payload },
  );
  return mapCustomer(res.data);
}

export async function deleteCustomer(
  storeId: string,
  id: string,
): Promise<void> {
  await apiFetch(`/customers/${id}`, { method: 'DELETE', storeId });
}

export type CustomerWalletSnapshot = {
  balance: number;
  loyaltyPoints: number;
};

export type ApiWalletTransactionRow = {
  id: number | string;
  store_id: string;
  customer_id: string;
  type: 'add' | 'deduct';
  amount: number | string;
  balance_before: number | string;
  balance_after: number | string;
  reason?: string | null;
  employee_id?: string | null;
  employee_name?: string | null;
  notify_channel?: string | null;
  reset_loyalty?: boolean;
  created_at: string;
};

function mapWalletTransaction(row: ApiWalletTransactionRow): import('../types').CustomerWalletTransaction {
  return {
    id: row.id,
    storeId: String(row.store_id),
    customerId: String(row.customer_id),
    type: row.type,
    amount: Number(row.amount),
    balanceBefore: Number(row.balance_before),
    balanceAfter: Number(row.balance_after),
    reason: row.reason,
    employeeId: row.employee_id,
    employeeName: row.employee_name,
    notifyChannel: row.notify_channel,
    resetLoyalty: Boolean(row.reset_loyalty),
    createdAt: String(row.created_at),
  };
}

export type CustomerActivityRow = {
  id: string;
  activity_type: string;
  customer_name?: string | null;
  product_name?: string | null;
  order_id?: string | null;
  meta?: Record<string, unknown> | null;
  occurred_at?: string | null;
};

export async function fetchCustomerActivitiesApi(
  storeId: string,
  customerId: string,
): Promise<CustomerActivityRow[]> {
  const res = await apiFetch<{ data: CustomerActivityRow[] }>(
    `/customers/${customerId}/activities?per_page=50`,
    { storeId },
  );
  return Array.isArray(res?.data) ? res.data : [];
}

/** Store-wide recent public storefront activities (add_to_cart, checkout, …). */
export async function fetchStoreRecentActivitiesApi(
  storeId: string,
  perPage = 30,
): Promise<CustomerActivityRow[]> {
  const res = await apiFetch<{ data: CustomerActivityRow[] }>(
    `/customer-activities?per_page=${Math.min(100, Math.max(1, perPage))}`,
    { storeId },
  );
  return Array.isArray(res?.data) ? res.data : [];
}

export async function fetchCustomerWalletApi(
  storeId: string,
  customerId: string,
): Promise<CustomerWalletSnapshot> {
  const res = await apiFetch<{
    data: { balance: number; loyalty_points: number };
  }>(`/customers/${customerId}/wallet`, { storeId });
  return {
    balance: Number(res.data?.balance ?? 0),
    loyaltyPoints: Number(res.data?.loyalty_points ?? 0),
  };
}

export async function fetchCustomerWalletTransactionsApi(
  storeId: string,
  customerId: string,
): Promise<import('../types').CustomerWalletTransaction[]> {
  const res = await apiFetch<{ data: ApiWalletTransactionRow[] }>(
    `/customers/${customerId}/wallet/transactions`,
    { storeId },
  );
  return (res.data ?? []).map(mapWalletTransaction);
}

export type AdjustCustomerWalletPayload = {
  type: 'add' | 'deduct';
  amount: number;
  reason?: string;
  reset_loyalty?: boolean;
  notify_channel?: 'email' | 'sms' | 'whatsapp' | 'none';
  employee_id?: string;
  employee_name?: string;
};

export async function adjustCustomerWalletApi(
  storeId: string,
  customerId: string,
  payload: AdjustCustomerWalletPayload,
): Promise<{ wallet: CustomerWalletSnapshot; transaction: import('../types').CustomerWalletTransaction }> {
  const res = await apiFetch<{
    data: {
      balance: number;
      loyalty_points: number;
      transaction: ApiWalletTransactionRow;
    };
  }>(`/customers/${customerId}/wallet/adjust`, {
    method: 'POST',
    storeId,
    body: payload,
  });
  return {
    wallet: {
      balance: Number(res.data.balance),
      loyaltyPoints: Number(res.data.loyalty_points),
    },
    transaction: mapWalletTransaction(res.data.transaction),
  };
}

export async function fetchCoupons(storeId: string): Promise<CouponItem[]> {
  const res = await apiFetch<ListResponse<ApiCouponRow>>('/coupons', {
    storeId,
  });
  return (res.data ?? []).map(mapCoupon);
}

export type CreateCouponPayload = {
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_amount?: number;
  max_uses?: number | null;
  status?: CouponItem['status'];
  is_active?: boolean;
  expires_at?: string | null;
  design_type?: CouponItem['designType'];
  design_color?: string | null;
  design_image_url?: string | null;
};

export type UpdateCouponPayload = Partial<CreateCouponPayload> & {
  usage_count?: number;
};

export async function createCoupon(
  storeId: string,
  payload: CreateCouponPayload,
): Promise<CouponItem> {
  const res = await apiFetch<ItemResponse<ApiCouponRow>>('/coupons', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return mapCoupon(res.data);
}

export async function updateCoupon(
  storeId: string,
  id: string,
  payload: UpdateCouponPayload,
): Promise<CouponItem> {
  const res = await apiFetch<ItemResponse<ApiCouponRow>>(`/coupons/${id}`, {
    method: 'PATCH',
    storeId,
    body: payload,
  });
  return mapCoupon(res.data);
}

export async function deleteCoupon(storeId: string, id: string): Promise<void> {
  await apiFetch(`/coupons/${id}`, { method: 'DELETE', storeId });
}

/** Guest storefront coupon check — no Sanctum; scoped by store_id. */
/** Guest storefront gift card balance — no Sanctum; scoped by store_id. */
export async function validateStorefrontGiftCard(
  storeId: string,
  code: string,
): Promise<{
  valid: boolean;
  balance: number;
  currency: string;
  status?: string;
  message?: string;
}> {
  const clean = (code || '').trim().toUpperCase();
  if (!clean) {
    return { valid: false, balance: 0, currency: 'SAR', message: 'Gift card code required.' };
  }
  try {
    const res = await apiFetch<{
      data?: { code?: string; balance?: number; currency?: string; status?: string };
      message?: string;
    }>('/storefront/gift-cards/balance', {
      method: 'POST',
      storeId,
      skipAuth: true,
      body: { store_id: storeId, code: clean },
    });
    const row = res.data;
    const balance = Number(row?.balance ?? 0);
    const status = String(row?.status || 'active').toLowerCase();
    if (!row || status !== 'active' || balance <= 0) {
      return {
        valid: false,
        balance: 0,
        currency: row?.currency || 'SAR',
        message: res.message || 'Gift card is inactive or has no balance.',
      };
    }
    return {
      valid: true,
      balance,
      currency: row.currency || 'SAR',
      status: row.status,
    };
  } catch (err: unknown) {
    const message =
      err && typeof err === 'object' && 'message' in err
        ? String((err as { message?: string }).message || '')
        : '';
    return {
      valid: false,
      balance: 0,
      currency: 'SAR',
      message: message || 'Gift card not found.',
    };
  }
}

export async function validateStorefrontCoupon(
  storeId: string,
  code: string,
  cartTotal = 0,
): Promise<{ valid: boolean; discount: number; coupon?: CouponItem; message?: string }> {
  try {
    const res = await apiFetch<{
      valid: boolean;
      discount?: number;
      message?: string;
      data?: ApiCouponRow;
    }>('/storefront/coupons/validate', {
      method: 'POST',
      storeId,
      skipAuth: true,
      body: { store_id: storeId, code, cart_total: cartTotal },
    });
    return {
      valid: Boolean(res.valid),
      discount: Number(res.discount || 0),
      coupon: res.data ? mapCoupon({ ...res.data, store_id: storeId }) : undefined,
      message: res.message,
    };
  } catch (err: unknown) {
    const message =
      err && typeof err === 'object' && 'message' in err
        ? String((err as { message?: string }).message || '')
        : '';
    return { valid: false, discount: 0, message: message || 'Coupon code is invalid.' };
  }
}

export async function fetchShipping(storeId: string): Promise<ShippingZone[]> {
  const res = await apiFetch<ListResponse<ApiShippingRow>>('/shipping', {
    storeId,
  });
  return (res.data ?? []).map(mapShipping);
}

export async function fetchSeo(storeId: string): Promise<StoreSEOConfig> {
  const res = await apiFetch<{ data: ApiSeoRow | null }>('/seo', { storeId });
  return mapSeo(res.data, storeId);
}

export async function updateSeo(
  storeId: string,
  patch: Partial<StoreSEOConfig>,
): Promise<StoreSEOConfig> {
  const res = await apiFetch<ItemResponse<ApiSeoRow>>('/seo', {
    method: 'PATCH',
    storeId,
    body: seoPatchToApi(patch),
  });
  return mapSeo(res.data, storeId);
}

function mapMediaRow(row: any, storeId: string): MediaAsset {
  const sid = row.store_id || storeId;
  const rawUrl = String(row.url || '');
  const abs = (u?: string | null) => absolutizeMediaUrl(String(u || rawUrl || ''), sid);
  return {
    id: row.id,
    storeId: sid,
    fileName: row.file_name || 'media-asset',
    title: row.title || row.file_name || 'Media Asset',
    fileType: row.file_type || 'image',
    mimeType: row.mime || 'image/jpeg',
    fileSize: row.size_bytes || 0,
    width: row.width,
    height: row.height,
    originalUrl: abs(row.url),
    optimizedUrl: abs(row.optimized_url || row.url),
    webpUrl: abs(row.webp_url || row.url),
    avifUrl: row.avif_url ? abs(row.avif_url) : undefined,
    thumbnailUrl: abs(row.thumbnail_url || row.url),
    posterUrl: row.poster_url ? abs(row.poster_url) : undefined,
    altText: row.alt,
    caption: row.caption,
    folder: row.folder || 'general',
    tags: row.tags || [],
    uploadDate: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
    version: row.version || 1,
    processingStatus: row.processing_status || 'ready',
    optimizationStatus: row.optimization_status || 'optimized',
    source: (row.metadata?.gdriveFileId ? 'gdrive' : 'upload') as any,
    metadata: row.metadata,
  };
}

export async function fetchMedia(
  storeId: string,
  params?: Record<string, string>,
): Promise<MediaAsset[]> {
  const seen = new Set<string>();
  const out: MediaAsset[] = [];
  const pageSize = Math.min(200, Math.max(1, Number(params?.per_page || 100) || 100));
  let page = Math.max(1, Number(params?.page || 1) || 1);
  let lastPage = page;
  do {
    const query = new URLSearchParams({
      ...(params || {}),
      page: String(page),
      per_page: String(pageSize),
    });
    const res = await apiFetch<ListResponse<any> & { meta?: { last_page?: number } }>(`/media?${query.toString()}`, { storeId });
    for (const row of res.data ?? []) {
      const asset = mapMediaRow(row, storeId);
      const id = String(asset.id || '');
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(asset);
    }
    lastPage = Math.max(1, Number(res.meta?.last_page || 1) || 1);
    page += 1;
  } while (page <= lastPage && page <= 40);
  return out;
}

export async function createMedia(
  storeId: string,
  asset: Partial<MediaAsset>,
): Promise<MediaAsset> {
  const res = await apiFetch<ItemResponse<any>>('/media', {
    method: 'POST',
    storeId,
    // Large image payloads / Hostinger lag — do not abort at default 25s write timeout
    timeoutMs: 120_000,
    body: {
      file_name: asset.fileName,
      file_type: asset.fileType,
      mime: asset.mimeType,
      size_bytes: asset.fileSize,
      width: asset.width,
      height: asset.height,
      url: asset.originalUrl,
      optimized_url: asset.optimizedUrl,
      webp_url: asset.webpUrl,
      avif_url: asset.avifUrl,
      thumbnail_url: asset.thumbnailUrl,
      poster_url: asset.posterUrl,
      alt: asset.altText,
      caption: asset.caption,
      folder: asset.folder,
      metadata: asset.metadata,
    },
  });
  const row = res.data;
  return mapMediaRow(row, storeId);
}

export async function uploadMediaFile(
  storeId: string,
  file: File,
  meta?: { alt?: string; caption?: string; folder?: string; baseUrl?: string; timeoutMs?: number },
): Promise<MediaAsset> {
  const formData = new FormData();
  formData.append('file', file);
  if (meta?.alt) formData.append('alt', meta.alt);
  if (meta?.caption) formData.append('caption', meta.caption);
  if (meta?.folder) formData.append('folder', meta.folder);

  const res = await apiFetch<ItemResponse<any>>('/media', {
    method: 'POST',
    storeId,
    body: formData,
    baseUrl: meta?.baseUrl,
    // Multipart wallpaper / media upload on Hostinger needs a long window
    timeoutMs: meta?.timeoutMs ?? 120_000,
  });
  const row = res.data;
  const asset = mapMediaRow(
    {
      ...row,
      mime: row.mime || file.type || 'image/jpeg',
      size_bytes: row.size_bytes || file.size,
      folder: row.folder || 'general',
      created_at: row.created_at || new Date().toISOString(),
      updated_at: row.updated_at || new Date().toISOString(),
      file_type: row.file_type || 'image',
    },
    storeId,
  );
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('unityteck-media-changed', {
      detail: { id: asset.id, url: asset.originalUrl },
    }));
  }
  return asset;
}

export async function replaceMediaWithFile(
  storeId: string,
  id: string,
  file: File,
): Promise<{ url: string; version: number }> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await apiFetch<ItemResponse<any>>(`/media/${id}/replace`, {
    method: 'POST',
    storeId,
    body: formData,
  });
  const row = res.data || {};
  if (typeof window !== 'undefined' && row.url) {
    window.dispatchEvent(new CustomEvent('unityteck-media-changed', {
      detail: { id, url: row.url },
    }));
  }
  return {
    url: row.url,
    version: row.version || 1,
  };
}

export async function replaceMedia(
  storeId: string,
  id: string,
  payload: any,
): Promise<void> {
  await apiFetch(`/media/${id}/replace`, {
    method: 'POST',
    storeId,
    body: {
      url: payload.url,
      file_name: payload.fileName,
      file_type: payload.fileType,
      mime: payload.mimeType,
      size_bytes: payload.fileSize,
      width: payload.width,
      height: payload.height,
      optimized_url: payload.optimizedUrl,
      webp_url: payload.webpUrl,
      thumbnail_url: payload.thumbnailUrl,
      poster_url: payload.posterUrl,
    },
  });
}

export async function deleteMedia(
  storeId: string,
  id: string,
  force = false,
): Promise<void> {
  await apiFetch(`/media/${id}?force=${force ? 'true' : 'false'}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchMediaUsages(
  storeId: string,
  id: string,
): Promise<MediaUsage[]> {
  const res = await apiFetch<ListResponse<any>>(`/media/${id}/usages`, { storeId });
  return (res.data ?? []).map((u: any) => ({
    id: u.id,
    type: u.entity_type,
    label: `${u.entity_type}: ${u.entity_id}`,
    referenceId: u.entity_id,
  }));
}

export async function updateMedia(
  storeId: string,
  id: string,
  patch: {
    file_name?: string;
    alt?: string;
    caption?: string;
    folder?: string;
  },
): Promise<MediaAsset> {
  const res = await apiFetch<ItemResponse<any>>(`/media/${id}`, {
    method: 'PATCH',
    storeId,
    body: {
      file_name: patch.file_name,
      alt: patch.alt,
      caption: patch.caption,
      folder: patch.folder,
    },
  });
  const row = res.data;
  return {
    id: row.id,
    storeId: row.store_id || storeId,
    fileName: row.file_name,
    title: row.file_name,
    fileType: row.file_type || 'image',
    mimeType: row.mime || 'image/jpeg',
    fileSize: row.size_bytes || 0,
    width: row.width,
    height: row.height,
    originalUrl: row.url,
    optimizedUrl: row.optimized_url || row.url,
    webpUrl: row.webp_url || row.url,
    thumbnailUrl: row.thumbnail_url || row.url,
    altText: row.alt,
    caption: row.caption,
    folder: row.folder || 'general',
    uploadDate: row.created_at,
    updatedAt: row.updated_at,
    version: row.version || 1,
    processingStatus: row.processing_status || 'ready',
    optimizationStatus: row.optimization_status || 'optimized',
    source: 'upload',
  };
}

export async function fetchMediaFolders(storeId: string): Promise<MediaFolderRecord[]> {
  const res = await apiFetch<ListResponse<any> | null>('/media-folders', { storeId, allowNotFound: true });
  if (!res) return [];
  return (res.data ?? []).map((row: any) => ({
    id: row.id,
    storeId: row.store_id || storeId,
    name: row.name,
    slug: row.slug,
    parentId: row.parent_id ?? null,
    createdAt: row.created_at,
  }));
}

export async function createMediaFolder(
  storeId: string,
  payload: { name: string; slug?: string; parent_id?: string | null },
): Promise<MediaFolderRecord> {
  const res = await apiFetch<ItemResponse<any>>('/media-folders', {
    method: 'POST',
    storeId,
    body: payload,
  });
  const row = res.data;
  return {
    id: row.id,
    storeId: row.store_id || storeId,
    name: row.name,
    slug: row.slug,
    parentId: row.parent_id ?? null,
    createdAt: row.created_at,
  };
}

export async function updateMediaFolder(
  storeId: string,
  id: string,
  payload: { name?: string; slug?: string; parent_id?: string | null },
): Promise<MediaFolderRecord> {
  const res = await apiFetch<ItemResponse<any>>(`/media-folders/${id}`, {
    method: 'PATCH',
    storeId,
    body: payload,
  });
  const row = res.data;
  return {
    id: row.id,
    storeId: row.store_id || storeId,
    name: row.name,
    slug: row.slug,
    parentId: row.parent_id ?? null,
    createdAt: row.created_at,
  };
}

export async function deleteMediaFolder(
  storeId: string,
  id: string,
  moveAssets = true,
): Promise<void> {
  await apiFetch(`/media-folders/${id}?move_assets=${moveAssets ? 'true' : 'false'}`, {
    method: 'DELETE',
    storeId,
  });
}

function mapCategoryFieldOption(
  raw: unknown,
): string | import('../types').ProductCustomFieldOptionItem | null {
  if (typeof raw === 'string') {
    const label = raw.trim();
    return label || null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const label = String(row.label ?? row.value ?? row.name ?? '').trim();
  if (!label) return null;
  const imageUrl = String(row.imageUrl ?? row.image_url ?? '').trim();
  const labelArRaw = row.labelAr ?? row.label_ar;
  const labelAr =
    labelArRaw == null || String(labelArRaw).trim() === ''
      ? undefined
      : String(labelArRaw).trim();
  const priceRaw = row.price ?? row.extraPrice ?? row.extra_price;
  const compareRaw = row.compareAtPrice ?? row.compare_at_price ?? row.originalPrice;
  const price =
    priceRaw == null || priceRaw === '' ? undefined : Number(priceRaw);
  const compareAtPrice =
    compareRaw == null || compareRaw === '' ? undefined : Number(compareRaw);
  if (!imageUrl && price == null && compareAtPrice == null && !labelAr) return label;
  return {
    label,
    ...(labelAr ? { labelAr } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(price != null && Number.isFinite(price) ? { price } : {}),
    ...(compareAtPrice != null && Number.isFinite(compareAtPrice)
      ? { compareAtPrice }
      : {}),
  };
}

function mapCategoryField(row: Record<string, unknown>): CategoryFieldDefinition {
  const opts = row.options;
  let options: CategoryFieldDefinition['options'] = null;
  if (Array.isArray(opts)) {
    options = opts
      .map(mapCategoryFieldOption)
      .filter((x): x is NonNullable<typeof x> => x != null);
  } else if (typeof opts === 'object' && opts && 'choices' in opts) {
    const choices = (opts as { choices?: unknown }).choices;
    if (Array.isArray(choices)) {
      options = choices
        .map(mapCategoryFieldOption)
        .filter((x): x is NonNullable<typeof x> => x != null);
    }
  }

  const conditionsRaw = row.conditions;
  let conditions: CategoryFieldDefinition['conditions'] = null;
  if (Array.isArray(conditionsRaw)) {
    conditions = conditionsRaw
      .map((c) => {
        if (!c || typeof c !== 'object') return null;
        const rule = c as Record<string, unknown>;
        const fieldId = String(rule.fieldId ?? rule.field_id ?? '').trim();
        const operator = String(rule.operator ?? '').trim();
        if (!fieldId || !operator) return null;
        return {
          fieldId,
          operator,
          value: rule.value == null ? undefined : String(rule.value),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x != null);
  }

  return {
    id: String(row.id),
    storeId: String(row.store_id),
    categoryId: row.category_id ? String(row.category_id) : null,
    nameEn: String(row.name_en ?? ''),
    nameAr: row.name_ar ? String(row.name_ar) : null,
    fieldType: String(row.field_type || 'Short Text') as CategoryFieldDefinition['fieldType'],
    options,
    description:
      row.description == null || String(row.description).trim() === ''
        ? null
        : String(row.description),
    required: row.required === undefined ? false : Boolean(row.required),
    extraPrice: Number(row.extra_price ?? row.extraPrice ?? 0) || 0,
    contentEn:
      row.content_en == null || String(row.content_en).trim() === ''
        ? null
        : String(row.content_en),
    contentAr:
      row.content_ar == null || String(row.content_ar).trim() === ''
        ? null
        : String(row.content_ar),
    conditions,
    conditionJoin: row.condition_join === 'OR' || row.conditionJoin === 'OR' ? 'OR' : 'AND',
    conditionalRule:
      row.conditional_rule == null && row.conditionalRule == null
        ? null
        : String(row.conditional_rule ?? row.conditionalRule ?? ''),
    sort: Number(row.sort ?? 0),
    active: row.active === undefined ? true : Boolean(row.active),
  };
}

export async function fetchCategoryFieldDefinitions(
  storeId: string,
  categoryId?: string,
): Promise<CategoryFieldDefinition[]> {
  const qs = categoryId ? `?category_id=${encodeURIComponent(categoryId)}` : '';
  const res = await apiFetch<ListResponse<Record<string, unknown>>>(
    `/category-field-definitions${qs}`,
    { storeId },
  );
  return (res.data ?? []).map(mapCategoryField);
}

export type CategoryFieldDefinitionWritePayload = {
  category_id?: string | null;
  name_en: string;
  name_ar?: string | null;
  field_type: CategoryFieldDefinition['fieldType'];
  options?: CategoryFieldDefinition['options'];
  description?: string | null;
  required?: boolean;
  extra_price?: number;
  content_en?: string | null;
  content_ar?: string | null;
  conditions?: CategoryFieldDefinition['conditions'];
  condition_join?: 'AND' | 'OR' | null;
  conditional_rule?: string | null;
  sort?: number;
  active?: boolean;
};

export async function createCategoryFieldDefinition(
  storeId: string,
  payload: CategoryFieldDefinitionWritePayload,
): Promise<CategoryFieldDefinition> {
  const res = await apiFetch<ItemResponse<Record<string, unknown>>>(
    '/category-field-definitions',
    { method: 'POST', storeId, body: payload },
  );
  return mapCategoryField(res.data);
}

export async function updateCategoryFieldDefinition(
  storeId: string,
  id: string,
  payload: Partial<CategoryFieldDefinitionWritePayload>,
): Promise<CategoryFieldDefinition> {
  const res = await apiFetch<ItemResponse<Record<string, unknown>>>(
    `/category-field-definitions/${id}`,
    { method: 'PATCH', storeId, body: payload },
  );
  return mapCategoryField(res.data);
}

export async function deleteCategoryFieldDefinition(
  storeId: string,
  id: string,
): Promise<void> {
  await apiFetch(`/category-field-definitions/${id}`, { method: 'DELETE', storeId });
}

// ── Google Cloud / Site Kit Integration APIs ──

export interface GoogleStatusResponse {
  is_connected: boolean;
  store_id: string;
  calendar?: {
    ready?: boolean;
    calendar_id?: string | null;
    error?: string | null;
  };
  integration?: {
    id: string;
    store_id: string;
    is_connected: boolean;
    google_account_email: string | null;
    google_account_name: string | null;
    google_account_picture: string | null;
    ga4_property_id: string | null;
    ga4_property_name: string | null;
    ga4_measurement_id: string | null;
    gsc_site_url: string | null;
    gtm_account_id: string | null;
    gtm_container_id: string | null;
    google_ads_customer_id: string | null;
    google_ads_account_name: string | null;
    sync_status: 'not_connected' | 'connected' | 'syncing' | 'synced' | 'error';
    last_synced_at: string | null;
    last_error: string | null;
    analytics_snapshot?: any;
    search_console_snapshot?: any;
    pagespeed_mobile_snapshot?: any;
    pagespeed_desktop_snapshot?: any;
  };
}

export async function fetchGoogleStatus(storeId: string): Promise<GoogleStatusResponse> {
  return apiFetch<GoogleStatusResponse>('/google/status', { storeId });
}

export async function fetchGoogleAuthUrl(storeId: string, redirectUri?: string): Promise<{ auth_url: string; client_id: string; redirect_uri: string }> {
  const q = redirectUri ? `?redirect_uri=${encodeURIComponent(redirectUri)}` : '';
  return apiFetch<{ auth_url: string; client_id: string; redirect_uri: string }>(`/google/auth-url${q}`, { storeId });
}

export async function submitGoogleCallback(
  storeId: string,
  payload: {
    code?: string;
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
    email?: string;
    name?: string;
    redirect_uri?: string;
  },
): Promise<any> {
  return apiFetch('/google/callback', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function fetchGoogleProperties(storeId: string): Promise<{
  is_connected: boolean;
  current_selection?: Record<string, string | null>;
  properties: {
    analytics: { propertyId: string; displayName: string; account: string }[];
    search_console: { siteUrl: string; permissionLevel: string }[];
    tag_manager: { accountId: string; accountName: string; containerId: string; name: string }[];
    google_ads: { customerId: string; name: string }[];
  };
}> {
  return apiFetch('/google/properties', { storeId });
}

export async function saveGoogleProperties(storeId: string, properties: Record<string, any>): Promise<any> {
  return apiFetch('/google/properties', {
    method: 'POST',
    storeId,
    body: properties,
  });
}

export async function syncGoogleData(storeId: string): Promise<any> {
  return apiFetch('/google/sync', {
    method: 'POST',
    storeId,
  });
}

export async function disconnectGoogleAccountApi(storeId: string): Promise<any> {
  return apiFetch('/google/disconnect', {
    method: 'POST',
    storeId,
  });
}

export async function requestGoogleIndexing(
  storeId: string,
  url: string,
  type: 'URL_UPDATED' | 'URL_DELETED' = 'URL_UPDATED',
): Promise<{ ok: boolean; url?: string; message?: string; error?: string | null }> {
  return apiFetch('/google/indexing', {
    method: 'POST',
    storeId,
    body: { url, type },
  });
}

/** Google Calendar — e-commerce events for this store_id only */
export type GoogleCalendarEventRow = {
  id?: string | null;
  summary?: string;
  description?: string;
  location?: string;
  html_link?: string | null;
  status?: string | null;
  start?: string | null;
  end?: string | null;
  attendees?: string[];
};

export async function fetchGoogleCalendarEventsApi(
  storeId: string,
  max = 25
): Promise<{
  success: boolean;
  connected?: boolean;
  calendar_ready?: boolean;
  needs_reconnect?: boolean;
  message?: string;
  data?: { store_id: string; calendar_id?: string | null; events: GoogleCalendarEventRow[]; error?: string };
}> {
  return apiFetch(`/google/calendar/events?max=${encodeURIComponent(String(max))}`, {
    storeId,
    timeoutMs: 45_000,
  });
}

export async function createGoogleCalendarEventApi(
  storeId: string,
  payload: {
    summary: string;
    description?: string;
    location?: string;
    start: string;
    end: string;
    timezone?: string;
    attendee_email?: string;
    order_number?: string;
    event_type?: string;
  }
): Promise<{
  success: boolean;
  connected?: boolean;
  calendar_ready?: boolean;
  needs_reconnect?: boolean;
  message?: string;
  data?: { store_id: string; event?: GoogleCalendarEventRow & { calendar_id?: string } };
}> {
  return apiFetch('/google/calendar/events', {
    method: 'POST',
    storeId,
    timeoutMs: 45_000,
    body: payload,
  });
}

export async function fetchGoogleAnalyticsData(storeId: string): Promise<any> {
  return apiFetch('/google/analytics', { storeId });
}

export async function fetchGoogleSearchConsoleData(storeId: string): Promise<any> {
  return apiFetch('/google/search-console', { storeId });
}

export type GoogleAdsOverviewResponse = {
  store_id?: string;
  customer_id?: string;
  account_name?: string | null;
  connected?: boolean;
  ads_linked?: boolean;
  message?: string;
  geo_presets?: Array<{ id: string; name: string; name_ar: string }>;
  snapshot?: {
    kpis?: {
      cost?: number;
      impressions?: number;
      clicks?: number;
      conversions?: number;
      conversions_value?: number;
      roas?: number | null;
      currency?: string;
    };
    campaigns?: Array<{
      id: string;
      name: string;
      status: string;
      channel?: string;
      budget_id?: string | null;
      daily_budget?: number | null;
      impressions?: number;
      clicks?: number;
      cost?: number;
      conversions?: number;
      conversions_value?: number;
      roas?: number | null;
    }>;
    recommendations?: Array<{ type?: string; resource_name?: string }>;
    errors?: string[];
    synced_at?: string;
  } | null;
};

export async function fetchGoogleAdsOverview(
  storeId: string,
  refresh = false,
): Promise<GoogleAdsOverviewResponse> {
  const q = refresh ? '?refresh=1' : '';
  return apiFetch<GoogleAdsOverviewResponse>(`/google/ads/overview${q}`, { storeId });
}

export async function syncGoogleAdsApi(storeId: string): Promise<GoogleAdsOverviewResponse> {
  return apiFetch('/google/ads/sync', { method: 'POST', storeId });
}

export async function createGoogleAdsCampaignApi(
  storeId: string,
  body: {
    name: string;
    daily_budget_sar: number;
    status?: 'ENABLED' | 'PAUSED';
    cities?: string[];
    channel?: 'SEARCH' | 'PERFORMANCE_MAX';
    final_url?: string;
  },
): Promise<{ ok: boolean; campaign_id?: string; error?: string; note?: string }> {
  return apiFetch('/google/ads/campaigns', { method: 'POST', storeId, body });
}

export async function updateGoogleAdsCampaignApi(
  storeId: string,
  campaignId: string,
  body: {
    status?: 'ENABLED' | 'PAUSED';
    daily_budget_sar?: number;
    budget_id?: string;
    cities?: string[];
  },
): Promise<{ ok: boolean; results?: unknown; message?: string }> {
  return apiFetch(`/google/ads/campaigns/${encodeURIComponent(campaignId)}`, {
    method: 'PATCH',
    storeId,
    body,
  });
}

export async function uploadGoogleAdsConversionsApi(
  storeId: string,
  conversionAction: string,
): Promise<{ ok: boolean; uploaded?: number; skipped?: number; error?: string }> {
  return apiFetch('/google/ads/conversions/upload', {
    method: 'POST',
    storeId,
    body: { conversion_action: conversionAction },
  });
}

export async function fetchGooglePageSpeedData(
  storeId: string,
  strategy: 'mobile' | 'desktop' = 'mobile',
  refresh = false,
  url?: string,
): Promise<{
  strategy: 'mobile' | 'desktop';
  audit: Record<string, unknown> | null;
  tested_url?: string | null;
  source?: string | null;
  message?: string | null;
}> {
  const params = new URLSearchParams({ strategy });
  if (refresh) params.set('refresh', '1');
  if (url && url.trim()) params.set('url', url.trim());
  return apiFetch(`/google/pagespeed?${params.toString()}`, { storeId });
}

export async function fetchMasterGoogleIntegrations(): Promise<{
  data: {
    store_id: string;
    store_name: string;
    store_slug: string;
    is_connected: boolean;
    account_email: string | null;
    ga4_connected: boolean;
    ga4_id: string | null;
    gtm_connected: boolean;
    gtm_id: string | null;
    search_console_connected: boolean;
    gsc_site: string | null;
    google_ads_connected: boolean;
    ads_customer_id: string | null;
    sync_status: string;
    last_synced_at: string | null;
  }[];
  total_stores: number;
  total_connected: number;
}> {
  return apiFetch('/master/google/integrations', { portal: 'master' });
}

// ── Real Shipping Methods & Zones APIs ──

export async function fetchShippingMethods(storeId: string): Promise<any[]> {
  const res = await apiFetch<ListResponse<any>>('/shipping-methods', { storeId });
  return (res.data ?? []).map((row) => mapShippingMethodRow(row, storeId));
}

function shippingMethodToApi(payload: Record<string, unknown>): Record<string, unknown> {
  const body: Record<string, unknown> = { ...payload };
  const map: Record<string, string> = {
    nameAr: 'name_ar',
    fulfillmentMode: 'fulfillment_mode',
    baseRate: 'base_rate',
    perKgRate: 'per_kg_rate',
    perKmRate: 'per_km_rate',
    minOrderAmount: 'min_order_amount',
    freeShippingThreshold: 'free_shipping_threshold',
    estimatedDelivery: 'estimated_delivery',
    etaType: 'eta_type',
    etaValue: 'eta_value',
    trackingEnabled: 'tracking_enabled',
    isCodAllowed: 'is_cod_allowed',
    allowOnline: 'allow_online',
    allowBankTransfer: 'allow_bank_transfer',
    paymentOptions: 'payment_options',
    codFee: 'cod_fee',
    courierCode: 'courier_code',
    logoUrl: 'logo_url',
    vehicleType: 'vehicle_type',
    isActive: 'is_active',
    sortOrder: 'sort_order',
  };
  for (const [from, to] of Object.entries(map)) {
    if (from in body) {
      body[to] = body[from];
      delete body[from];
    }
  }
  return body;
}

export function mapShippingMethodRow(row: any, storeId: string): import('../types').ShippingMethodItem {
  return {
    id: String(row.id),
    storeId: String(row.store_id || storeId),
    name: row.name || '',
    nameAr: row.name_ar || row.nameAr || '',
    type: row.type || 'flat_rate',
    fulfillmentMode: row.fulfillment_mode || row.fulfillmentMode || 'courier',
    baseRate: Number(row.base_rate ?? row.baseRate ?? 0),
    perKgRate: Number(row.per_kg_rate ?? row.perKgRate ?? 0),
    perKmRate: Number(row.per_km_rate ?? row.perKmRate ?? 0),
    minOrderAmount: Number(row.min_order_amount ?? row.minOrderAmount ?? 0),
    freeShippingThreshold:
      row.free_shipping_threshold != null || row.freeShippingThreshold != null
        ? Number(row.free_shipping_threshold ?? row.freeShippingThreshold)
        : null,
    estimatedDelivery: row.estimated_delivery || row.estimatedDelivery || '2-3 Days',
    etaType: row.eta_type || row.etaType || undefined,
    etaValue: row.eta_value != null ? Number(row.eta_value) : row.etaValue ?? null,
    trackingEnabled: row.tracking_enabled ?? row.trackingEnabled ?? true,
    isCodAllowed: Boolean(row.is_cod_allowed ?? row.isCodAllowed),
    allowOnline: row.allow_online ?? row.allowOnline ?? true,
    allowBankTransfer: row.allow_bank_transfer ?? row.allowBankTransfer ?? false,
    paymentOptions: Array.isArray(row.payment_options || row.paymentOptions)
      ? (row.payment_options || row.paymentOptions)
      : undefined,
    codFee: Number(row.cod_fee ?? row.codFee ?? 0),
    courierCode: row.courier_code ?? row.courierCode ?? null,
    logoUrl: row.logo_url ?? row.logoUrl ?? null,
    vehicleType: row.vehicle_type ?? row.vehicleType ?? null,
    isActive: row.is_active ?? row.isActive ?? true,
    sortOrder: Number(row.sort_order ?? row.sortOrder ?? 0),
    description: row.description || undefined,
  };
}

export async function createShippingMethod(storeId: string, payload: Record<string, unknown>): Promise<any> {
  const res = await apiFetch<ItemResponse<any>>('/shipping-methods', {
    method: 'POST',
    storeId,
    body: shippingMethodToApi(payload),
  });
  return res.data;
}

export async function updateShippingMethod(storeId: string, id: string, payload: Record<string, unknown>): Promise<any> {
  const res = await apiFetch<ItemResponse<any>>(`/shipping-methods/${id}`, {
    method: 'PATCH',
    storeId,
    body: shippingMethodToApi(payload),
  });
  return res.data;
}

export async function deleteShippingMethod(storeId: string, id: string): Promise<void> {
  await apiFetch(`/shipping-methods/${id}`, {
    method: 'DELETE',
    storeId,
  });
}

// ── Delivery Drivers (own delivery) ──

export type DeliveryDriverRow = {
  id: string;
  store_id: string;
  name: string;
  name_ar?: string | null;
  phone: string;
  email?: string | null;
  vehicle_type?: string | null;
  city?: string | null;
  base_location?: string | null;
  service_areas?: string[] | null;
  rate_mode?: 'fixed' | 'per_kg' | 'per_km' | 'zone' | null;
  fixed_rate?: number | string | null;
  per_kg_rate?: number | string | null;
  per_km_rate?: number | string | null;
  same_day?: boolean;
  eta_text?: string | null;
  payment_options?: Array<'cod' | 'online' | 'bank_transfer'> | null;
  is_active: boolean;
  notes?: string | null;
};

export type DeliveryDriverPayload = {
  name: string;
  name_ar?: string | null;
  phone: string;
  email?: string | null;
  vehicle_type?: string | null;
  city?: string | null;
  base_location?: string | null;
  service_areas?: string[] | null;
  rate_mode?: 'fixed' | 'per_kg' | 'per_km' | 'zone' | null;
  fixed_rate?: number | null;
  per_kg_rate?: number | null;
  per_km_rate?: number | null;
  same_day?: boolean;
  eta_text?: string | null;
  payment_options?: Array<'cod' | 'online' | 'bank_transfer'> | null;
  is_active?: boolean;
  notes?: string | null;
};

export async function fetchDeliveryDriversApi(
  storeId: string,
  opts?: { is_active?: boolean; all?: boolean; q?: string; city?: string },
): Promise<DeliveryDriverRow[]> {
  const params = new URLSearchParams();
  if (opts?.all !== false) params.set('all', '1');
  if (opts?.is_active !== undefined) params.set('is_active', opts.is_active ? '1' : '0');
  if (opts?.q) params.set('q', opts.q);
  if (opts?.city) params.set('city', opts.city);
  const qs = params.toString();
  const res = await apiFetch<ListResponse<DeliveryDriverRow>>(
    `/delivery-drivers${qs ? `?${qs}` : ''}`,
    { storeId },
  );
  return Array.isArray(res?.data) ? res.data : [];
}

export async function createDeliveryDriverApi(
  storeId: string,
  payload: DeliveryDriverPayload,
): Promise<DeliveryDriverRow> {
  const res = await apiFetch<ItemResponse<DeliveryDriverRow>>('/delivery-drivers', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function updateDeliveryDriverApi(
  storeId: string,
  id: string,
  payload: Partial<DeliveryDriverPayload>,
): Promise<DeliveryDriverRow> {
  const res = await apiFetch<ItemResponse<DeliveryDriverRow>>(`/delivery-drivers/${id}`, {
    method: 'PATCH',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function deleteDeliveryDriverApi(storeId: string, id: string): Promise<void> {
  await apiFetch(`/delivery-drivers/${id}`, {
    method: 'DELETE',
    storeId,
  });
}

// ── Store Bank Accounts ──

export type StoreBankAccountRow = {
  id: string;
  store_id: string;
  bank_name: string;
  bank_name_ar?: string | null;
  account_title: string;
  account_title_ar?: string | null;
  iban: string;
  account_number?: string | null;
  payment_reference_prefix?: string | null;
  is_default: boolean;
  is_active: boolean;
};

export type StoreBankAccountPayload = {
  bank_name: string;
  bank_name_ar?: string | null;
  account_title: string;
  account_title_ar?: string | null;
  iban: string;
  account_number?: string | null;
  payment_reference_prefix?: string | null;
  is_default?: boolean;
  is_active?: boolean;
};

export async function fetchStoreBankAccountsApi(
  storeId: string,
  opts?: { is_active?: boolean },
): Promise<StoreBankAccountRow[]> {
  const params = new URLSearchParams();
  if (opts?.is_active !== undefined) params.set('is_active', opts.is_active ? '1' : '0');
  const qs = params.toString();
  const res = await apiFetch<ListResponse<StoreBankAccountRow>>(
    `/bank-accounts${qs ? `?${qs}` : ''}`,
    { storeId },
  );
  return Array.isArray(res?.data) ? res.data : [];
}

export async function createStoreBankAccountApi(
  storeId: string,
  payload: StoreBankAccountPayload,
): Promise<StoreBankAccountRow> {
  const res = await apiFetch<ItemResponse<StoreBankAccountRow>>('/bank-accounts', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function updateStoreBankAccountApi(
  storeId: string,
  id: string,
  payload: Partial<StoreBankAccountPayload>,
): Promise<StoreBankAccountRow> {
  const res = await apiFetch<ItemResponse<StoreBankAccountRow>>(`/bank-accounts/${id}`, {
    method: 'PATCH',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function deleteStoreBankAccountApi(storeId: string, id: string): Promise<void> {
  await apiFetch(`/bank-accounts/${id}`, {
    method: 'DELETE',
    storeId,
  });
}

// ── Order Installments ──

export type OrderInstallmentRow = {
  id: string;
  store_id: string;
  order_id: string;
  installment_number: number;
  amount: number;
  due_date: string;
  paid_at?: string | null;
  payment_transaction_id?: string | null;
  status: string;
  notes?: string | null;
};

export type CreateOrderInstallmentPayload = {
  installment_number: number;
  amount: number;
  due_date: string;
  notes?: string | null;
};

export type RecordInstallmentPaymentPayload = {
  installment_id: string;
  payment_transaction_id?: string | null;
  recorded_amount?: number | null;
  notes?: string | null;
};

export async function fetchOrderInstallmentsApi(
  storeId: string,
  orderId: string,
): Promise<OrderInstallmentRow[]> {
  const res = await apiFetch<ListResponse<OrderInstallmentRow>>(
    `/orders/${orderId}/installments`,
    { storeId },
  );
  return Array.isArray(res?.data) ? res.data : [];
}

export async function createOrderInstallmentsApi(
  storeId: string,
  orderId: string,
  payload: CreateOrderInstallmentPayload,
): Promise<OrderInstallmentRow> {
  const res = await apiFetch<ItemResponse<OrderInstallmentRow>>(
    `/orders/${orderId}/installments`,
    {
      method: 'POST',
      storeId,
      body: payload,
    },
  );
  return res.data;
}

export async function recordInstallmentPaymentApi(
  storeId: string,
  orderId: string,
  payload: RecordInstallmentPaymentPayload,
): Promise<{ data: OrderInstallmentRow; order?: ApiOrderRow; recorded_amount?: number }> {
  return apiFetch(`/orders/${orderId}/installments/record-payment`, {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function createShippingZone(storeId: string, payload: Record<string, unknown>): Promise<any> {
  const res = await apiFetch<ItemResponse<any>>('/shipping', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function updateShippingZone(storeId: string, id: string, payload: Record<string, unknown>): Promise<any> {
  const res = await apiFetch<ItemResponse<any>>(`/shipping/${id}`, {
    method: 'PATCH',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function deleteShippingZone(storeId: string, id: string): Promise<void> {
  await apiFetch(`/shipping/${id}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function calculateShippingRates(
  storeId: string,
  payload: {
    city: string;
    order_total: number;
    total_weight_kg?: number;
    distance_km?: number;
    fulfillment_mode?: 'own_delivery' | 'courier';
    product_ids?: string[];
  },
): Promise<{
  matched_zone: any;
  calculated_shipping_fee: number;
  is_free_shipping: boolean;
  available_methods: any[];
  fulfillment_hint?: 'own_delivery' | string;
  product_shipping?: Array<{
    product_id: string;
    shipping_mode: string | null;
    delivery_fee: number | null;
    estimated_delivery_text: string | null;
    requires_own_driver: boolean;
  }>;
}> {
  // Storefront path is guest-public; /shipping/calculate POST is also allow-listed in apiFetch.
  const res = await apiFetch<Record<string, any>>('/storefront/shipping/calculate', {
    method: 'POST',
    storeId,
    body: payload,
    skipAuth: true,
  });
  const rawList = Array.isArray(res?.available_methods)
    ? res.available_methods
    : Array.isArray(res?.methods)
      ? res.methods
      : Array.isArray(res?.data)
        ? res.data
        : [];
  const available_methods = rawList.map((row: any) => {
    const fee = Number(row?.fee ?? row?.rate ?? 0) || 0;
    return {
      ...row,
      id: String(row?.id || ''),
      name: String(row?.name || ''),
      name_ar: row?.name_ar ?? null,
      fee,
      rate: fee,
      is_free: Boolean(row?.is_free) || fee <= 0,
      estimated_delivery: row?.estimated_delivery ?? null,
      courier_code: row?.courier_code ?? null,
      logo_url: row?.logo_url ?? null,
      fulfillment_mode: row?.fulfillment_mode ?? null,
    };
  }).filter((m: any) => m.id && m.name);
  const calculated = Number(
    res?.calculated_shipping_fee ?? res?.rate ?? available_methods[0]?.fee ?? 0,
  );
  return {
    matched_zone: res?.matched_zone ?? null,
    calculated_shipping_fee: Number.isFinite(calculated) ? calculated : 0,
    is_free_shipping: Boolean(res?.is_free_shipping ?? res?.is_free),
    available_methods,
    fulfillment_hint: res?.fulfillment_hint,
    product_shipping: Array.isArray(res?.product_shipping) ? res.product_shipping : [],
  };
}

/** Example KSA courier methods merchants can install (real DB rows — not checkout mocks). */
export const EXAMPLE_SHIPPING_METHOD_PRESETS = [
  {
    name: 'RedBox',
    nameAr: 'ريدبوكس',
    type: 'flat_rate' as const,
    fulfillmentMode: 'courier' as const,
    baseRate: 24,
    estimatedDelivery: '5–7 business days',
    courierCode: 'redbox',
    logoUrl: '/shipping-methods/redbox.png',
    isCodAllowed: true,
    allowOnline: true,
    paymentOptions: ['cod', 'online'] as Array<'cod' | 'online' | 'bank_transfer'>,
  },
  {
    name: 'SMSA Express – Standard Shipping',
    nameAr: 'سمسا إكسبريس — الشحن القياسي',
    type: 'flat_rate' as const,
    fulfillmentMode: 'courier' as const,
    baseRate: 30,
    estimatedDelivery: '5–8 business days',
    courierCode: 'smsa',
    logoUrl: '/shipping-methods/smsa.png',
    isCodAllowed: true,
    allowOnline: true,
    paymentOptions: ['cod', 'online'] as Array<'cod' | 'online' | 'bank_transfer'>,
  },
  {
    name: 'Aramex',
    nameAr: 'أرامكس',
    type: 'flat_rate' as const,
    fulfillmentMode: 'courier' as const,
    baseRate: 30,
    estimatedDelivery: '5–8 business days',
    courierCode: 'aramex',
    logoUrl: '/shipping-methods/aramex.png',
    isCodAllowed: true,
    allowOnline: true,
    paymentOptions: ['cod', 'online'] as Array<'cod' | 'online' | 'bank_transfer'>,
  },
  {
    name: 'AyMakan',
    nameAr: 'أي مكان',
    type: 'flat_rate' as const,
    fulfillmentMode: 'courier' as const,
    baseRate: 28,
    estimatedDelivery: '3–5 business days',
    courierCode: 'aymakan',
    logoUrl: '/shipping-methods/aymakan.png',
    isCodAllowed: true,
    allowOnline: true,
    paymentOptions: ['cod', 'online'] as Array<'cod' | 'online' | 'bank_transfer'>,
  },
  {
    name: 'DHL Express',
    nameAr: 'دي إتش إل إكسبريس',
    type: 'flat_rate' as const,
    fulfillmentMode: 'courier' as const,
    baseRate: 55,
    estimatedDelivery: '2–4 business days',
    courierCode: 'dhl',
    logoUrl: '/shipping-methods/dhl-express.png',
    isCodAllowed: false,
    allowOnline: true,
    paymentOptions: ['online'] as Array<'cod' | 'online' | 'bank_transfer'>,
  },
  {
    name: 'J&T Express',
    nameAr: 'جيه آند تي إكسبريس',
    type: 'flat_rate' as const,
    fulfillmentMode: 'courier' as const,
    baseRate: 22,
    estimatedDelivery: '3–6 business days',
    courierCode: 'jt',
    logoUrl: '/shipping-methods/jt-express.png',
    isCodAllowed: true,
    allowOnline: true,
    paymentOptions: ['cod', 'online'] as Array<'cod' | 'online' | 'bank_transfer'>,
  },
  {
    name: 'Local Delivery',
    nameAr: 'توصيل محلي',
    type: 'same_day' as const,
    fulfillmentMode: 'own_delivery' as const,
    baseRate: 0,
    estimatedDelivery: '2–3 days',
    etaType: 'days' as const,
    courierCode: null,
    isCodAllowed: true,
    allowOnline: true,
    allowBankTransfer: true,
    paymentOptions: ['cod', 'online', 'bank_transfer'] as Array<'cod' | 'online' | 'bank_transfer'>,
  },
];

// ── Real Courier Integrations APIs ──

export async function fetchCouriers(storeId: string): Promise<any[]> {
  const res = await apiFetch<ListResponse<any>>('/couriers', { storeId });
  return res.data ?? [];
}

export async function saveCourierConnection(storeId: string, payload: Record<string, unknown>): Promise<any> {
  const res = await apiFetch<ItemResponse<any>>('/couriers', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function testCourierConnection(storeId: string, id: string): Promise<{ test_result: any; connection_status: string }> {
  return apiFetch(`/couriers/${id}/test`, {
    method: 'POST',
    storeId,
  });
}

export async function syncCourierConnection(storeId: string, id: string): Promise<any> {
  return apiFetch(`/couriers/${id}/sync`, {
    method: 'POST',
    storeId,
  });
}

export async function createCourierShipment(
  storeId: string,
  payload: { order_id: string; courier_provider: string; weight_kg?: number },
): Promise<any> {
  return apiFetch('/couriers/create-shipment', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function fetchCourierShipments(storeId: string, params?: { status?: string; provider?: string }): Promise<any[]> {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.provider) query.set('provider', params.provider);
  const qs = query.toString() ? `?${query.toString()}` : '';
  const res = await apiFetch<ListResponse<any>>(`/couriers/shipments${qs}`, { storeId });
  const raw = res.data ?? [];
  return raw.map((item: any) => ({
    id: String(item.id),
    storeId: String(item.store_id || storeId),
    orderId: String(item.order_id),
    courierId: item.courier_id ? String(item.courier_id) : undefined,
    provider: String(item.provider || 'spl'),
    awbNumber: String(item.awb_number || item.tracking_number || ''),
    trackingNumber: String(item.tracking_number || item.awb_number || ''),
    labelUrl: item.label_url,
    status: item.status || 'created',
    shippingCost: Number(item.shipping_cost || 0),
    codAmount: Number(item.cod_amount || 0),
    pickupRequestedAt: item.pickup_requested_at,
    deliveredAt: item.delivered_at,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    originAddress: item.origin_address,
    destinationAddress: item.destination_address || (item.order ? { location: item.order.delivery_location, city: item.order.city } : undefined),
    trackingEvents: item.tracking_events || [],
    order: item.order,
  }));
}

export async function updateCourierShipmentStatus(
  storeId: string,
  shipmentId: string,
  payload: { status: string; note?: string }
): Promise<any> {
  const res = await apiFetch<ItemResponse<any>>(`/couriers/shipments/${encodeURIComponent(shipmentId)}/status`, {
    method: 'PATCH',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function trackCourierShipment(storeId: string, trackingNumber: string): Promise<any> {
  return apiFetch(`/couriers/track/${encodeURIComponent(trackingNumber)}`, { storeId });
}

// ── Real Online Payment Gateway APIs ──

export function mapPaymentGatewayRow(
  row: Record<string, unknown>,
  storeId: string,
): import('../types').PaymentGatewayItem {
  const supportedRaw = row.supported_methods ?? row.supportedMethods;
  const supportedMethods = Array.isArray(supportedRaw)
    ? (supportedRaw as string[])
    : typeof supportedRaw === 'string'
      ? (() => {
          try {
            const parsed = JSON.parse(supportedRaw);
            return Array.isArray(parsed) ? (parsed as string[]) : [];
          } catch {
            return [];
          }
        })()
      : [];
  const showProductLogo =
    row.show_product_logo != null
      ? Boolean(row.show_product_logo)
      : supportedMethods.includes('show_product_logo');
  return {
    id: String(row.id || ''),
    storeId: String(row.store_id || row.storeId || storeId),
    provider: (row.provider as import('../types').PaymentGatewayProvider) || 'cod',
    title: String(row.title || row.provider || 'Gateway'),
    titleAr: row.title_ar != null ? String(row.title_ar) : row.titleAr != null ? String(row.titleAr) : undefined,
    isEnabled: Boolean(row.is_enabled ?? row.isEnabled ?? false),
    isSandbox: Boolean(row.is_sandbox ?? row.isSandbox ?? false),
    publicKey: row.public_key != null ? String(row.public_key) : row.publicKey != null ? String(row.publicKey) : undefined,
    maskedSecretKey:
      row.masked_secret_key != null
        ? String(row.masked_secret_key)
        : row.maskedSecretKey != null
          ? String(row.maskedSecretKey)
          : undefined,
    supportedMethods,
    showProductLogo,
    transactionFeePercent: Number(row.transaction_fee_percent ?? row.transactionFeePercent ?? 0),
    transactionFeeFixed: Number(row.transaction_fee_fixed ?? row.transactionFeeFixed ?? 0),
    status: (row.status as import('../types').PaymentGatewayItem['status']) || 'disconnected',
    webhookUrl: row.webhook_url != null ? String(row.webhook_url) : row.webhookUrl != null ? String(row.webhookUrl) : undefined,
    lastTestedAt:
      row.last_tested_at != null
        ? String(row.last_tested_at)
        : row.lastTestedAt != null
          ? String(row.lastTestedAt)
          : undefined,
  };
}

export async function fetchPaymentGateways(
  storeId: string,
): Promise<import('../types').PaymentGatewayItem[]> {
  const res = await apiFetch<ListResponse<any>>('/payment-gateways', { storeId });
  return (res.data ?? []).map((row) => mapPaymentGatewayRow(row as Record<string, unknown>, storeId));
}

export async function savePaymentGateway(storeId: string, payload: Record<string, unknown>): Promise<any> {
  const res = await apiFetch<ItemResponse<any>>('/payment-gateways', {
    method: 'POST',
    storeId,
    body: payload,
  });
  return res.data;
}

export async function testPaymentGateway(storeId: string, id: string): Promise<{ test_result: any; gateway_status: string }> {
  return apiFetch(`/payment-gateways/${id}/test`, {
    method: 'POST',
    storeId,
  });
}

/** Master Integration Health Center — aggregate payment + shipping health (store_id isolated rows). */
export type IntegrationHealthRow = {
  store_id: string;
  store_name?: string;
  category: 'payment' | 'shipping';
  provider: string;
  provider_name: string;
  overall_status: string;
  connection_status: string;
  auth_status: string;
  api_health_status: string;
  sandbox_status: string;
  production_verification_status: string;
  webhook_status: string;
  last_successful_test?: string | null;
  last_failed_test?: string | null;
  api_response_time_ms?: number | null;
  last_error_message?: string | null;
  integration_version?: string;
  supported_features?: Record<string, unknown>;
  is_sandbox?: boolean;
  has_credentials?: boolean;
  webhook_url?: string;
};

export async function fetchMasterIntegrationHealth(storeId?: string): Promise<{
  data: IntegrationHealthRow[];
  meta?: Record<string, unknown>;
}> {
  const q = storeId ? `?store_id=${encodeURIComponent(storeId)}` : '';
  return apiFetch(`/master/integrations/health${q}`, { portal: 'master' });
}

export async function runMasterIntegrationHealthTest(payload: {
  store_id: string;
  category: 'payment' | 'shipping';
  provider: string;
  test_type: string;
  allow_live?: boolean;
}): Promise<Record<string, unknown>> {
  return apiFetch('/master/integrations/health/test', {
    method: 'POST',
    portal: 'master',
    body: payload,
  });
}

export async function runMasterIntegrationHealthAudit(storeId: string): Promise<Record<string, unknown>> {
  return apiFetch('/master/integrations/health/audit', {
    method: 'POST',
    portal: 'master',
    body: { store_id: storeId },
  });
}

export async function fetchMasterIntegrationHealthLogs(params?: {
  store_id?: string;
  provider?: string;
  category?: 'payment' | 'shipping';
  success?: boolean;
  per_page?: number;
}): Promise<{ data: Array<Record<string, unknown>>; meta?: Record<string, unknown> }> {
  const qs = new URLSearchParams();
  if (params?.store_id) qs.set('store_id', params.store_id);
  if (params?.provider) qs.set('provider', params.provider);
  if (params?.category) qs.set('category', params.category);
  if (typeof params?.success === 'boolean') qs.set('success', params.success ? '1' : '0');
  if (params?.per_page) qs.set('per_page', String(params.per_page));
  const q = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch(`/master/integrations/health/logs${q}`, { portal: 'master' });
}

export type BankTransferProofRow = {
  id: string;
  store_id: string;
  order_id?: string | null;
  transaction_id?: string | null;
  media_url?: string | null;
  status: string;
  reviewed_by?: string | null;
  notes?: string | null;
  reviewed_at?: string | null;
  audit_trail?: Array<Record<string, unknown>>;
  created_at?: string | null;
};

export async function fetchBankTransferProofs(
  storeId: string,
  status?: string,
): Promise<{ data: BankTransferProofRow[] }> {
  const q = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch(`/payments/bank-transfer-proofs${q}`, { storeId });
}

export async function approveBankTransferProof(
  storeId: string,
  id: string,
  notes?: string,
): Promise<{ data: BankTransferProofRow; message?: string }> {
  return apiFetch(`/payments/bank-transfer-proofs/${id}/approve`, {
    method: 'POST',
    storeId,
    body: { notes },
  });
}

export async function rejectBankTransferProof(
  storeId: string,
  id: string,
  notes?: string,
): Promise<{ data: BankTransferProofRow; message?: string }> {
  return apiFetch(`/payments/bank-transfer-proofs/${id}/reject`, {
    method: 'POST',
    storeId,
    body: { notes },
  });
}

export async function uploadStorefrontBankTransferProof(payload: {
  store_id: string;
  order_id: string;
  transaction_id?: string;
  proof: File;
  notes?: string;
}): Promise<{ data: BankTransferProofRow; payment_status: string; message?: string }> {
  const fd = new FormData();
  fd.append('store_id', payload.store_id);
  fd.append('order_id', payload.order_id);
  if (payload.transaction_id) fd.append('transaction_id', payload.transaction_id);
  if (payload.notes) fd.append('notes', payload.notes);
  fd.append('proof', payload.proof);
  return apiFetch('/storefront/payments/bank-transfer-proofs', {
    method: 'POST',
    body: fd,
    skipAuth: true,
  });
}

export async function verifyPaymentServerSide(
  storeId: string,
  payload: {
    order_id: string;
    gateway_provider: string;
    transaction_reference: string;
    amount: number;
    payment_method: string;
    payload?: Record<string, unknown>;
  },
): Promise<any> {
  return apiFetch('/payments/verify', {
    method: 'POST',
    storeId,
    body: payload,
  });
}

export async function refundPaymentTransaction(
  storeId: string,
  transactionId: string,
  amount: number,
  reason?: string,
): Promise<any> {
  return apiFetch(`/payments/refund/${transactionId}`, {
    method: 'POST',
    storeId,
    body: { amount, reason },
  });
}

export async function fetchPaymentTransactions(
  storeId: string,
  params?: Record<string, string>,
): Promise<{ data: any[]; meta?: { total?: number; page?: number; per_page?: number } }> {
  const q = params ? '?' + new URLSearchParams(params).toString() : '';
  const res = await apiFetch<{ data?: any[]; meta?: { total?: number; page?: number; per_page?: number } }>(
    `/payments/transactions${q}`,
    { storeId },
  );
  const raw = Array.isArray(res?.data) ? res.data : [];
  const data = raw.map((item: any) => {
    const order = item.order || {};
    return {
      id: String(item.id),
      storeId: String(item.store_id || storeId),
      orderId: item.order_id ? String(item.order_id) : order.id ? String(order.id) : undefined,
      orderNumber: order.order_number ? String(order.order_number) : undefined,
      gatewayProvider: String(item.gateway_provider || ''),
      paymentMethod: String(item.payment_method || ''),
      transactionReference: String(item.transaction_reference || item.id || ''),
      gatewayTransactionId: item.gateway_transaction_id ? String(item.gateway_transaction_id) : undefined,
      amount: Number(item.amount || 0),
      currency: String(item.currency || 'SAR'),
      feeAmount: Number(item.fee_amount || 0),
      netAmount: Number(item.net_amount ?? item.amount ?? 0),
      status: String(item.status || 'pending'),
      cardBrand: item.card_brand ? String(item.card_brand) : undefined,
      cardLastFour: item.card_last_four ? String(item.card_last_four) : undefined,
      payerName: item.payer_name || order.customer_name || undefined,
      payerEmail: item.payer_email || order.customer_email || undefined,
      payerPhone: order.customer_phone ? String(order.customer_phone) : undefined,
      trackingNumber: order.tracking_number ? String(order.tracking_number) : undefined,
      createdAt: item.created_at || item.createdAt || new Date().toISOString(),
    };
  });
  return { data, meta: res?.meta };
}

// ── Public Storefront Saudi Payments (Mada, Apple Pay, Tabby, Tamara, COD) ──

export type StorefrontBankAccount = {
  id: string;
  bank_name: string;
  bank_name_ar?: string | null;
  account_title: string;
  account_title_ar?: string | null;
  iban: string;
  account_number?: string | null;
  payment_reference_prefix?: string | null;
};

export async function fetchStorefrontPaymentMethodsApi(
  storeId: string,
): Promise<{ methods: StorefrontPaymentMethod[]; bankAccount: StorefrontBankAccount | null }> {
  const res = await apiFetch<{
    success: boolean;
    methods: StorefrontPaymentMethod[];
    bank_account?: StorefrontBankAccount | null;
  }>(`/storefront/payments/methods?store_id=${encodeURIComponent(storeId)}`, {
    skipAuth: true,
    timeoutMs: 28_000,
  });
  return {
    methods: res.methods ?? [],
    bankAccount: res.bank_account ?? null,
  };
}

export async function fetchStorefrontBankAccountApi(
  storeId: string,
): Promise<StorefrontBankAccount | null> {
  const res = await apiFetch<{
    success: boolean;
    data: StorefrontBankAccount | null;
  }>(`/storefront/payments/bank-account?store_id=${encodeURIComponent(storeId)}`);
  return res.data ?? null;
}

export async function initiateStorefrontPaymentApi(payload: {
  store_id: string;
  order_id?: string;
  payment_method: string;
  amount: number;
  customer_name?: string;
  customer_phone?: string;
}): Promise<StorefrontPaymentSession> {
  return apiFetch<StorefrontPaymentSession>('/storefront/payments/initiate', {
    method: 'POST',
    body: payload,
  });
}

export async function verifyStorefrontPaymentApi(payload: {
  store_id: string;
  order_id: string;
  gateway_provider: string;
  payment_method: string;
  transaction_reference: string;
  amount: number;
  payload?: Record<string, unknown>;
}): Promise<PaymentVerifyResponse> {
  return apiFetch<PaymentVerifyResponse>('/storefront/payments/verify', {
    method: 'POST',
    body: payload,
  });
}

// ── Real Analytics Reports (Database Aggregated) ──

export type DashboardHomeTrafficSource = {
  id: string;
  name: string;
  name_ar: string;
  percentage: number;
  color: string;
  icon_type: string;
  visits: number;
};

export type DashboardHomeAnalytics = {
  store_id: string;
  /** Unique storefront sessions in the current calendar month */
  visitors_count: number;
  visitors_count_all_time?: number;
  visits_growth: number | null;
  /** Calendar days in selected range (month = 1…N). Field name kept for API compat. */
  visits_by_weekday: Array<{
    dayEn: string;
    dayAr: string;
    percentage: number;
    highlighted?: boolean;
    date?: string;
  }>;
  /** Real page_view attribution only — empty when no storefront events */
  traffic_sources?: DashboardHomeTrafficSource[];
  /** Real customer DOB age buckets — empty until birthdays exist for this store */
  visitors_by_age?: Array<{ label: string; percentage: number }>;
  /** product_id → units sold in selected range (from order_items; lean lists omit items) */
  sales_by_product?: Record<string, number>;
  /** Enriched top sellers (name/image) — includes archived catalog IDs */
  sales_by_product_rows?: Array<{
    product_id: string;
    units: number;
    name?: string;
    image_url?: string | null;
  }>;
};

export async function fetchDashboardHomeAnalytics(
  storeId: string,
  params?: { range?: string; from?: string; to?: string },
): Promise<DashboardHomeAnalytics> {
  const query = new URLSearchParams();
  if (params?.range) query.set('range', params.range);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qStr = query.toString();
  return apiFetch<DashboardHomeAnalytics>(`/analytics/dashboard-home${qStr ? `?${qStr}` : ''}`, {
    storeId,
    timeoutMs: 12_000,
  });
}

export async function fetchOverviewReportsApi(
  storeId: string,
  params?: { range?: string; from?: string; to?: string },
): Promise<any> {
  const query = new URLSearchParams();
  if (params?.range) query.set('range', params.range);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qStr = query.toString();
  return apiFetch(`/analytics/overview${qStr ? `?${qStr}` : ''}`, { storeId });
}

export async function fetchPaymentReportsApi(storeId: string): Promise<any> {
  return apiFetch('/analytics/payments', { storeId });
}

export async function fetchShippingReportsApi(storeId: string): Promise<any> {
  return apiFetch('/analytics/shipping', { storeId });
}

export async function fetchSalesRevenueReportsApi(
  storeId: string,
  params?: { range?: string; from?: string; to?: string },
): Promise<any> {
  const query = new URLSearchParams();
  if (params?.range) query.set('range', params.range);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qStr = query.toString();
  return apiFetch(`/analytics/sales-revenue${qStr ? `?${qStr}` : ''}`, { storeId });
}

export async function fetchCampaignAnalyticsReportsApi(
  storeId: string,
  params?: { range?: string; from?: string; to?: string },
): Promise<any> {
  const query = new URLSearchParams();
  if (params?.range) query.set('range', params.range);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qStr = query.toString();
  return apiFetch(`/analytics/campaigns${qStr ? `?${qStr}` : ''}`, { storeId });
}

export type MarketingAnalyticsResponse = {
  store_id: string;
  source: 'souq_internal';
  range: { from: string; to: string };
  kpis: {
    sessions: number;
    unique_visitors: number;
    page_views: number;
    new_visitors: number;
    returning_visitors: number;
    total_orders: number;
    revenue: number;
    conversion_rate: number;
    average_order_value: number;
    add_to_cart_rate: number;
    checkout_abandonment_rate: number;
    product_views: number;
    add_to_cart: number;
    checkouts_started: number;
    purchase_events: number;
  };
  traffic_by_source: Array<{ name: string; visits: number; percentage: number }>;
  traffic_by_medium: Array<{ medium: string; sessions: number }>;
  campaign_performance: Array<{
    campaign: string;
    channel: string;
    orders: number;
    revenue: number;
    conv_rate: number;
  }>;
  revenue_by_source: Array<{ source: string; orders: number; revenue: number }>;
  product_analytics: Array<{ product_id: string; views: number; orders: number; conv_rate: number }>;
};

export async function fetchMarketingAnalyticsApi(
  storeId: string,
  params?: { range?: string; from?: string; to?: string },
): Promise<MarketingAnalyticsResponse> {
  const query = new URLSearchParams();
  if (params?.range) query.set('range', params.range);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qStr = query.toString();
  return apiFetch<MarketingAnalyticsResponse>(`/analytics/marketing${qStr ? `?${qStr}` : ''}`, {
    storeId,
  });
}

export type StoreUtmLinkRow = {
  id: string;
  name: string;
  platform_key?: string | null;
  target_path?: string | null;
  product_id?: string | null;
  url: string;
  source: string;
  medium: string;
  campaign: string;
  term?: string | null;
  content?: string | null;
  created_at?: string;
  clicks: number;
  conversions: number;
  revenue: number;
};

export async function fetchStoreUtmLinksApi(storeId: string): Promise<{ data: StoreUtmLinkRow[] }> {
  return apiFetch<{ data: StoreUtmLinkRow[] }>('/utm-links', { storeId });
}

export async function createStoreUtmLinkApi(
  storeId: string,
  body: {
    name: string;
    platform_key?: string;
    target_path?: string;
    product_id?: string;
    target_url: string;
    utm_source: string;
    utm_medium: string;
    utm_campaign: string;
    utm_term?: string;
    utm_content?: string;
  },
): Promise<{ success: boolean; id: string }> {
  return apiFetch<{ success: boolean; id: string }>('/utm-links', {
    method: 'POST',
    storeId,
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function deleteStoreUtmLinkApi(storeId: string, id: string): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/utm-links/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchAiInsightsReportsApi(
  storeId: string,
  params?: { range?: string; from?: string; to?: string },
): Promise<any> {
  const query = new URLSearchParams();
  if (params?.range) query.set('range', params.range);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qStr = query.toString();
  return apiFetch(`/analytics/ai-insights${qStr ? `?${qStr}` : ''}`, { storeId });
}

export async function askAiStoreApi(
  storeId: string,
  question: string,
): Promise<any> {
  return apiFetch('/analytics/ai-insights/ask', {
    method: 'POST',
    body: { question },
    storeId,
  });
}

export async function fetchBehaviorAnalyticsReportsApi(
  storeId: string,
  params?: { range?: string; from?: string; to?: string },
): Promise<any> {
  const query = new URLSearchParams();
  if (params?.range) query.set('range', params.range);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qStr = query.toString();
  return apiFetch(`/analytics/behavior${qStr ? `?${qStr}` : ''}`, { storeId });
}

export async function fetchCustomerAnalyticsReportsApi(storeId: string): Promise<any> {
  return apiFetch('/analytics/customers', { storeId });
}

export async function fetchProductAnalyticsReportsApi(storeId: string): Promise<any> {
  return apiFetch('/analytics/products', { storeId });
}

export async function fetchChannelAnalyticsReportsApi(storeId: string): Promise<any> {
  return apiFetch('/analytics/channels', { storeId });
}

export async function fetchSearchQueriesReportsApi(storeId: string): Promise<any> {
  return apiFetch('/analytics/search-queries', { storeId });
}



// ── Real Theme Settings & Page Builder Persistence (Phase 2.2 / 2.3) ──

export async function fetchThemesCatalogApi(): Promise<any[]> {
  try {
    const res = await apiFetch<{ success: boolean; data: any[] }>('/themes-catalog');
    return Array.isArray(res.data) ? res.data : [];
  } catch {
    return [];
  }
}

export async function fetchThemeSettingsApi(storeId: string): Promise<any> {
  try {
    const res = await apiFetch<{ success: boolean; data: any; store_id?: string }>(
      `/stores/${storeId}/theme-settings`,
      // Storefront customers have no Sanctum — must stay skipAuth or Selia falls back to fashion defaults.
      { storeId, skipAuth: true },
    );
    if (typeof res.store_id === 'string' && res.store_id !== storeId) {
      throw new Error('Store mismatch');
    }
    const data = res.data;
    // Gateway may return settings object at root, or Laravel shape { settings, theme_id }
    if (data == null || Array.isArray(data)) return null;
    if (typeof (data as { store_id?: string }).store_id === 'string'
      && (data as { store_id?: string }).store_id !== storeId) {
      throw new Error('Store mismatch');
    }
    if (data.settings && typeof data.settings === 'object') {
      return { ...data, store_id: storeId };
    }
    return { store_id: storeId, theme_id: data.theme_id, settings: data };
  } catch {
    return null;
  }
}

export interface StoreReviewRecord {
  id: string;
  author: string;
  city: string;
  product: string;
  productAr?: string;
  rating: number;
  title: string;
  titleAr?: string;
  comment: string;
  commentAr?: string;
  verified: boolean;
  active: boolean;
  likes: number;
  date: string;
}

export async function fetchStoreReviewsApi(storeId: string): Promise<StoreReviewRecord[]> {
  const res = await apiFetch<{ success: boolean; data: StoreReviewRecord[] }>(
    `/stores/${storeId}/reviews`,
    { storeId },
  );
  return Array.isArray(res.data) ? res.data : [];
}

export async function submitStoreReviewApi(
  storeId: string,
  payload: Partial<StoreReviewRecord> & { author: string; comment: string },
): Promise<StoreReviewRecord> {
  const res = await apiFetch<{ success: boolean; data: StoreReviewRecord }>(
    `/stores/${storeId}/reviews`,
    { method: 'POST', storeId, skipAuth: true, body: payload },
  );
  return res.data;
}

export async function submitStorefrontContact(
  storeId: string,
  payload: { name: string; phone?: string; email?: string; message: string },
): Promise<void> {
  await apiFetch('/storefront/contact', {
    method: 'POST',
    storeId,
    skipAuth: true,
    body: { store_id: storeId, ...payload },
  });
}

export async function saveStoreReviewsApi(
  storeId: string,
  reviews: StoreReviewRecord[],
): Promise<StoreReviewRecord[]> {
  const res = await apiFetch<{ success: boolean; data: StoreReviewRecord[] }>(
    `/stores/${storeId}/reviews`,
    { method: 'PUT', storeId, body: { reviews } },
  );
  return Array.isArray(res.data) ? res.data : reviews;
}

/** Drop nested draft/archive keys — API merges those server-side; shipping them doubles body size. */
function slimThemeSettingsBody(settings?: Record<string, any>): Record<string, any> | undefined {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return settings;
  const {
    draft: _draft,
    by_theme: _byTheme,
    builder: _builder,
    globalStyles: _globalStyles,
    updatedAt: _updatedAt,
    ...rest
  } = settings;
  return rest;
}

/** CT-5 — request theme purchase / unlock (pending_payment until Master confirms real pay). */
export async function purchaseThemeApi(
  storeId: string,
  themeId: string,
  opts?: { confirm_payment?: boolean; source?: 'purchase' | 'master_grant' | 'subscription' },
): Promise<{
  success?: boolean;
  pending_payment?: boolean;
  already_unlocked?: boolean;
  unlocked?: boolean;
  theme_id?: string;
  price_sar?: number | null;
  message?: string;
  message_ar?: string;
}> {
  const body = {
    source: opts?.source || 'purchase',
    confirm_payment: Boolean(opts?.confirm_payment),
  };
  const tid = encodeURIComponent(themeId);
  const tryPurchase = async (path: string) =>
    apiFetch<any>(path, {
      method: 'POST',
      storeId,
      body,
      timeoutMs: 45_000,
    });

  try {
    // Laravel + dual-path primary (CT-5)
    const res = await tryPurchase(`/themes/${tid}/purchase`);
    return res && typeof res === 'object' ? res : { success: false };
  } catch (err: any) {
    const msg = String(err?.message || err || '');
    // Older Hostinger dual-path only had /marketplace/themes/{id}/purchase
    if (/endpoint not found|404|not found/i.test(msg)) {
      const res = await tryPurchase(`/marketplace/themes/${tid}/purchase`);
      return res && typeof res === 'object' ? res : { success: false };
    }
    throw err;
  }
}

export async function updateThemeSettingsApi(
  storeId: string,
  payload: { theme_id?: string; homepage_style?: string; settings?: Record<string, any>; publish?: boolean }
): Promise<any> {
  const body = {
    ...payload,
    settings: payload.settings !== undefined ? slimThemeSettingsBody(payload.settings) : undefined,
  };
  const res = await apiFetch<{ success: boolean; data: any }>(`/stores/${storeId}/theme-settings`, {
    method: 'PUT',
    storeId,
    body,
    // Hostinger MySQL merge + cache bust can exceed default 25s write timeout
    timeoutMs: 90_000,
  });
  // Lifetime: drop GET coalesce so next storefront/admin read sees new theme_id immediately.
  invalidateApiGetCache(storeId);
  return res.data;
}

export async function fetchBuilderLayoutApi(storeId: string): Promise<any> {
  try {
    const res = await apiFetch<{ success: boolean; data: any; store_id?: string }>(
      `/stores/${storeId}/builder-layout`,
      { storeId },
    );
    if (typeof res.store_id === 'string' && res.store_id !== storeId) {
      throw new Error('Store mismatch');
    }
    const data = res.data;
    if (data == null || Array.isArray(data)) {
      return { theme_id: undefined, blocks: [], published_blocks: [] };
    }
    return {
      ...data,
      blocks: Array.isArray(data.blocks) ? data.blocks : [],
      published_blocks: Array.isArray(data.published_blocks) ? data.published_blocks : [],
    };
  } catch {
    // Never crash Themes / Page Builder on API 500 / missing route
    return { theme_id: undefined, blocks: [], published_blocks: [] };
  }
}

export async function saveBuilderLayoutApi(
  storeId: string,
  payload: {
    theme_id?: string;
    blocks: any[];
    is_published?: boolean;
    seasonal_theme?: any;
    typography_settings?: any;
    header_settings?: any;
    mobile_menu_icon?: any;
  }
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any }>(`/stores/${storeId}/builder-layout`, {
    method: 'PUT',
    storeId,
    body: payload,
  });
  return res.data;
}

/** One page of one store. Never the whole 10,000-row catalog. */
export async function fetchStorefrontCatalogPage(
  storeId: string,
  page = 1,
  perPage = 48,
): Promise<{ data: Product[]; total: number; lastPage: number }> {
  const q = `?store_id=${encodeURIComponent(storeId)}&page=${page}&per_page=${perPage}`;
  // LIFETIME: always hit the Hostinger MySQL origin for this store_id
  // (tenant subdomains' /api often falls to SQLite → empty catalog).
  const res = await apiFetch<{ data?: ApiProductRow[]; meta?: { total?: number; last_page?: number } }>(
    `/storefront/catalog${q}`,
    { storeId, skipAuth: true, timeoutMs: 18_000, baseUrl: liveApiBaseForStore(storeId) },
  );
  const data = (res.data ?? []).map(mapProduct);
  return {
    data,
    total: Number(res.meta?.total ?? data.length),
    lastPage: Number(res.meta?.last_page ?? 1),
  };
}

export async function fetchWidgetProducts(
  storeId: string,
  query: { source?: string; category?: string; ids?: string; limit?: number },
): Promise<Array<{ id: string; store_id?: string; name?: string; name_ar?: string; price?: string | number; image_url?: string }>> {
  const params = new URLSearchParams({ store_id: storeId });
  if (query.source) params.set('source', query.source);
  if (query.category) params.set('category', query.category);
  if (query.ids) params.set('ids', query.ids);
  if (query.limit) params.set('limit', String(query.limit));
  const res = await apiFetch<{ data?: Array<{ id: string; store_id?: string; name?: string; name_ar?: string; price?: string | number; image_url?: string }> }>(
    `/storefront/catalog?${params.toString()}`,
    { storeId, skipAuth: true },
  );
  return res.data ?? [];
}

export async function fetchWidgetCategories(
  storeId: string,
): Promise<
  Array<{
    id: string;
    store_id?: string;
    name?: string;
    name_ar?: string;
    slug?: string;
    image_url?: string | null;
    parent_id?: string | null;
  }>
> {
  const res = await apiFetch<{
    data?: Array<{
      id: string;
      store_id?: string;
      name?: string;
      name_ar?: string;
      slug?: string;
      image_url?: string | null;
      parent_id?: string | null;
    }>;
  }>(`/storefront/categories?store_id=${encodeURIComponent(storeId)}`, {
    storeId,
    skipAuth: true,
  });
  return res.data ?? [];
}

export type StoreReviewRow = {
  id?: string;
  rating?: number;
  comment?: string;
  commentAr?: string;
  author?: string;
  product?: string;
  product_id?: string;
  verified?: boolean;
  active?: boolean;
  media_urls?: string[];
  image_url?: string;
  title?: string;
  titleAr?: string;
  date?: string;
};

export async function fetchStoreReviews(
  storeId: string,
  query?: { productId?: string; approvedOnly?: boolean },
): Promise<StoreReviewRow[]> {
  const params = new URLSearchParams();
  if (query?.productId) params.set('product_id', query.productId);
  if (query?.approvedOnly !== false) params.set('approved_only', '1');
  const qs = params.toString();
  try {
    const res = await apiFetch<{ data?: StoreReviewRow[] }>(
      `/stores/${encodeURIComponent(storeId)}/reviews${qs ? `?${qs}` : ''}`,
      { storeId, skipAuth: true },
    );
    return res.data ?? [];
  } catch {
    // Empty list on API failure — never spam product pages with uncaught review errors.
    return [];
  }
}

export async function fetchStorefrontProduct(
  storeId: string,
  productKey: string,
): Promise<Product> {
  const res = await apiFetch<{ data?: ApiProductRow }>(
    `/storefront/products/${encodeURIComponent(productKey)}?store_id=${encodeURIComponent(storeId)}`,
    { storeId, skipAuth: true },
  );
  if (!res.data) {
    throw new Error('Product not found');
  }
  return mapProduct(res.data);
}

export async function subscribeStoreNewsletter(storeId: string, email: string): Promise<void> {
  await apiFetch('/storefront/newsletter', {
    method: 'POST',
    storeId,
    skipAuth: true,
    body: { store_id: storeId, email },
  });
}

/** Guest storefront catalog — first page only, for the open store. */
export async function fetchStorefrontCatalog(storeId: string): Promise<Product[]> {
  const page = await fetchStorefrontCatalogPage(storeId);
  return page.data;
}

/** All published catalog pages for one store_id. Caps at API per_page 100. */
export async function fetchStorefrontCatalogAll(
  storeId: string,
  perPage = 100,
): Promise<{ data: Product[]; total: number }> {
  const first = await fetchStorefrontCatalogPage(storeId, 1, perPage);
  const all = [...first.data];
  const seen = new Set(all.map((row) => row.id));
  const restPages = [];
  for (let page = 2; page <= first.lastPage; page += 1) restPages.push(page);
  const rest = await Promise.all(restPages.map((page) => fetchStorefrontCatalogPage(storeId, page, perPage)));
  for (const next of rest) {
    for (const row of next.data) {
      if (!row?.id || seen.has(row.id)) continue;
      seen.add(row.id);
      all.push(row);
    }
  }
  return { data: all, total: first.total || all.length };
}

export async function fetchStorefrontThemeApi(storeId?: string, slug?: string): Promise<any> {
  const query = new URLSearchParams();
  if (storeId) query.set('store_id', storeId);
  if (slug) query.set('slug', slug);
  const q = query.toString();
  return apiFetch(`/storefront/theme${q ? `?${q}` : ''}`, { storeId, skipAuth: true });
}

export interface ThemePageRecord {
  id: string;
  store_id: string;
  slug: string;
  type: string;
  title_en?: string | null;
  title_ar?: string | null;
  draft_layout?: Record<string, unknown> | null;
  published_layout?: Record<string, unknown> | null;
  seo?: Record<string, unknown> | null;
  header_mode?: string;
  footer_mode?: string;
  status?: string;
  updated_at?: string | null;
}

export async function fetchThemePagesApi(storeId: string): Promise<ThemePageRecord[]> {
  const res = await apiFetch<{ success: boolean; data: ThemePageRecord[] }>(`/stores/${storeId}/pages`, { storeId });
  return res.data ?? [];
}

export async function fetchThemePageApi(storeId: string, pageKey: string): Promise<ThemePageRecord | null> {
  const res = await apiFetch<{ success: boolean; data: ThemePageRecord } | null>(
    `/stores/${storeId}/pages/${encodeURIComponent(pageKey)}`,
    { storeId, allowNotFound: true },
  );
  return res?.data ?? null;
}

export async function createThemePageApi(
  storeId: string,
  payload: {
    slug: string;
    type: string;
    title_en?: string;
    title_ar?: string;
    draft_layout?: Record<string, unknown> | null;
    published_layout?: Record<string, unknown> | null;
    seo?: Record<string, unknown> | null;
    status?: string;
  },
): Promise<ThemePageRecord> {
  const res = await apiFetch<{ success: boolean; data: ThemePageRecord }>(`/stores/${storeId}/pages`, {
    method: 'POST',
    storeId,
    body: payload,
    timeoutMs: 90_000,
  });
  return res.data;
}

export async function updateThemePageApi(
  storeId: string,
  pageId: string,
  payload: Partial<ThemePageRecord>,
): Promise<ThemePageRecord> {
  const res = await apiFetch<{ success: boolean; data: ThemePageRecord }>(
    `/stores/${storeId}/pages/${encodeURIComponent(pageId)}`,
    { method: 'PUT', storeId, body: payload, timeoutMs: 90_000 },
  );
  return res.data;
}

export async function publishThemePageApi(
  storeId: string,
  pageId: string,
): Promise<ThemePageRecord & { seo_warnings?: string[] }> {
  const res = await apiFetch<{ success: boolean; data: ThemePageRecord; warnings?: string[] }>(
    `/stores/${storeId}/pages/${encodeURIComponent(pageId)}/publish`,
    { method: 'POST', storeId, timeoutMs: 60_000 },
  );
  return { ...res.data, seo_warnings: res.warnings ?? [] };
}

export async function suggestThemeSeoApi(storeId: string, pageId: string) {
  return apiFetch<{ success: boolean; data: { saved: boolean; suggestions: Record<string, string>; faq: unknown[]; products: unknown[] } }>(
    `/stores/${storeId}/ai/seo`,
    { method: 'POST', storeId, body: { page_id: pageId } },
  );
}

export async function suggestThemeHeadingApi(storeId: string, pageId: string, widgetId: string, locale: 'en' | 'ar') {
  return apiFetch<{ success: boolean; data: { suggestion: string; saved: boolean } }>(
    `/stores/${storeId}/ai/heading`,
    { method: 'POST', storeId, body: { page_id: pageId, widget_id: widgetId, locale } },
  );
}

export async function suggestThemeAltApi(storeId: string, pageId: string, widgetId: string, fileName: string) {
  return apiFetch<{ success: boolean; data: { alt_en: string; alt_ar: string; saved: boolean } }>(
    `/stores/${storeId}/ai/alt`,
    { method: 'POST', storeId, body: { page_id: pageId, widget_id: widgetId, file_name: fileName } },
  );
}

export async function suggestThemeTranslateApi(storeId: string, pageId: string, widgetId: string, from: 'en' | 'ar', confirm: boolean) {
  return apiFetch<{ success: boolean; data: { source: string; target: string | null; target_key: string; saved: boolean } }>(
    `/stores/${storeId}/ai/translate`,
    { method: 'POST', storeId, body: { page_id: pageId, widget_id: widgetId, from, confirm } },
  );
}

export async function applyThemeSuggestionApi(
  storeId: string,
  pageId: string,
  fields: Record<string, string>,
  widgetId?: string,
) {
  return apiFetch<{ success: boolean; data: ThemePageRecord }>(
    `/stores/${storeId}/ai/apply`,
    { method: 'POST', storeId, body: { page_id: pageId, widget_id: widgetId, fields } },
  );
}

export async function deleteThemePageApi(storeId: string, pageId: string): Promise<void> {
  await apiFetch(`/stores/${storeId}/pages/${encodeURIComponent(pageId)}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function fetchThemeRevisionsApi(storeId: string, pageId: string): Promise<any[]> {
  const res = await apiFetch<{ success: boolean; data: any[] }>(
    `/stores/${storeId}/pages/${encodeURIComponent(pageId)}/revisions`,
    { storeId },
  );
  return res.data ?? [];
}

export async function restoreThemeRevisionApi(storeId: string, revisionId: string): Promise<ThemePageRecord> {
  const res = await apiFetch<{ success: boolean; data: ThemePageRecord }>(
    `/stores/${storeId}/revisions/${encodeURIComponent(revisionId)}/restore`,
    { method: 'POST', storeId },
  );
  return res.data;
}

export async function fetchStoreSettingsApi(storeId: string): Promise<Record<string, any>> {
  const res = await apiFetch<{ success: boolean; data: Record<string, any> }>(`/stores/${storeId}/store-settings`, { storeId });
  return res.data ?? {};
}

export async function updateStoreSettingsApi(
  storeId: string,
  settings: Record<string, any>
): Promise<Record<string, any>> {
  const res = await apiFetch<{ success: boolean; data: Record<string, any> }>(`/stores/${storeId}/store-settings`, {
    method: 'PUT',
    storeId,
    body: { settings },
  });
  return res.data ?? {};
}

// ====================================================================
// Multi-Domain & Store Routing APIs (Phase 6.1)
// ====================================================================

/**
 * Public dynamic domain and subdomain resolution for storefront.
 * Resolves incoming hostname (e.g. specialtycoffee.sa, car.unityteck.com) to matching store and active theme.
 */
export async function resolveDomainApi(
  domain: string,
  path?: string | null,
): Promise<DomainResolutionResult> {
  const params = new URLSearchParams();
  params.set('domain', domain);
  const pathHint = String(path || '').trim();
  if (pathHint) params.set('path', pathHint.startsWith('/') ? pathHint : `/${pathHint}`);
  try {
    // Laravel returns snake_case — map so storeId / activeThemeId hydrate (MySQL theme wins).
    const raw = await apiFetch<Record<string, unknown>>(`/storefront/resolve-domain?${params.toString()}`);
    const storeObj =
      raw.store && typeof raw.store === 'object' ? (raw.store as Record<string, unknown>) : undefined;
    const storeId = String(raw.storeId || raw.store_id || storeObj?.id || '').trim();
    const activeThemeId = String(
      raw.activeThemeId || raw.active_theme_id || '',
    ).trim();
    return {
      resolved: Boolean(raw.resolved),
      storeId: storeId || undefined,
      storeSlug: String(raw.storeSlug || raw.store_slug || storeObj?.slug || '') || undefined,
      storeName: String(raw.storeName || raw.store_name || storeObj?.name || '') || undefined,
      domain: String(raw.domain || domain),
      domainType: (raw.domainType || raw.domain_type) as DomainResolutionResult['domainType'],
      activeThemeId: activeThemeId || undefined,
      sslStatus: (raw.sslStatus || raw.ssl_status) as DomainResolutionResult['sslStatus'],
      store: storeObj as DomainResolutionResult['store'],
      message: typeof raw.message === 'string' ? raw.message : undefined,
    };
  } catch (err: any) {
    return {
      resolved: false,
      domain,
      message: err?.message || 'Domain resolution failed',
    };
  }
}

/**
 * List all domain bindings (store-isolated or platform-wide for master).
 */
export async function fetchDomainsApi(storeId?: string): Promise<DomainRecord[]> {
  const q = storeId ? `?store_id=${encodeURIComponent(storeId)}` : '';
  const res = await apiFetch<ListResponse<ApiDomainRow>>(`/domains${q}`, { storeId });
  return (res.data ?? []).map(mapDomain);
}

/**
 * Register a new custom domain for a store.
 */
export async function createDomainApi(
  payload: { domain_name: string; hosting_tier?: string; is_primary?: boolean; store_id?: string },
  storeId?: string,
): Promise<DomainRecord> {
  const res = await apiFetch<ItemResponse<ApiDomainRow>>('/domains', {
    method: 'POST',
    storeId: payload.store_id || storeId,
    body: payload,
  });
  return mapDomain(res.data);
}

/**
 * Trigger DNS verification for a domain binding.
 */
export async function verifyDomainDnsApi(
  id: string,
  storeId?: string,
): Promise<{ success: boolean; message: string; data?: DomainRecord }> {
  const res = await apiFetch<{ success: boolean; message: string; data: ApiDomainRow }>(`/domains/${id}/verify`, {
    method: 'POST',
    storeId,
  });
  return {
    success: res.success,
    message: res.message,
    data: res.data ? mapDomain(res.data) : undefined,
  };
}

/**
 * Toggle or reissue SSL status for a domain binding.
 */
export async function toggleDomainSslApi(
  id: string,
  storeId?: string,
): Promise<{ success: boolean; message: string; data?: DomainRecord }> {
  const res = await apiFetch<{ success: boolean; message: string; data: ApiDomainRow }>(`/domains/${id}/ssl`, {
    method: 'POST',
    storeId,
  });
  return {
    success: res.success,
    message: res.message,
    data: res.data ? mapDomain(res.data) : undefined,
  };
}

/**
 * Delete a domain binding.
 */
export async function deleteDomainApi(id: string, storeId?: string): Promise<void> {
  await apiFetch(`/domains/${id}`, {
    method: 'DELETE',
    storeId,
  });
}

/**
 * Fetch store notification configuration and bilingual templates (Phase 6.4)
 */
export async function fetchNotificationSettingsApi(
  storeId?: string
): Promise<{ success: boolean; data: any }> {
  return apiFetch<{ success: boolean; data: any }>('/notifications/settings', {
    storeId,
  });
}

/**
 * Update store notification channels and custom templates (Phase 6.4)
 */
export async function updateNotificationSettingsApi(
  payload: {
    channels: any;
    templates: any;
    merchant_alert_phones?: string[];
    merchant_alert_emails?: string[];
    locale?: string;
  },
  storeId?: string
): Promise<{ success: boolean; message: string; data?: any }> {
  return apiFetch<{ success: boolean; message: string; data?: any }>('/notifications/settings', {
    method: 'PUT',
    body: payload,
    storeId,
  });
}

/**
 * Send real test WhatsApp / SMS / Email alert (requires connected store channels)
 */
export async function sendTestNotificationApi(
  payload: {
    event: string;
    recipient_phone?: string;
    recipient_email?: string;
    channel: 'whatsapp' | 'sms' | 'email' | 'both' | 'all';
    order_id?: string;
  },
  storeId?: string
): Promise<{ success: boolean; data: any; message?: string; any_sent?: boolean }> {
  return apiFetch<{ success: boolean; data: any; message?: string; any_sent?: boolean }>(
    '/notifications/test',
    {
      method: 'POST',
      body: payload,
      storeId,
    }
  );
}

/** Real customer Email / WhatsApp / SMS delivery log for notification manage page */
export async function fetchNotificationDeliveriesApi(
  storeId?: string,
  params?: {
    channel?: 'all' | 'whatsapp' | 'sms' | 'email';
    status?: 'all' | 'sent' | 'failed' | 'skipped';
    event?: string;
    unread_only?: boolean;
    limit?: number;
  }
): Promise<{ success: boolean; data: { store_id: string; summary: any; items: any[] } }> {
  const query = new URLSearchParams();
  if (params?.channel && params.channel !== 'all') query.set('channel', params.channel);
  if (params?.status && params.status !== 'all') query.set('status', params.status);
  if (params?.event) query.set('event', params.event);
  if (params?.unread_only) query.set('unread_only', '1');
  if (params?.limit) query.set('limit', String(params.limit));
  const q = query.toString() ? `?${query.toString()}` : '';
  return apiFetch(`/notifications/deliveries${q}`, { storeId });
}

export async function markNotificationDeliveriesReadApi(
  storeId?: string,
  payload?: { ids?: string[]; all?: boolean }
): Promise<{ success: boolean; updated: number }> {
  return apiFetch('/notifications/deliveries/mark-read', {
    method: 'POST',
    body: payload || { all: true },
    storeId,
  });
}

/** Email Agent — OTP to verify merchant From address for this store_id */
export async function requestEmailAgentConnectOtpApi(
  storeId: string,
  email: string
): Promise<{
  success: boolean;
  ok?: boolean;
  delivery?: string;
  message?: string;
  dev_code?: string;
  expires_in?: number;
}> {
  return apiFetch('/email-agent/connect/request-otp', {
    method: 'POST',
    storeId,
    body: { email },
  });
}

export async function verifyEmailAgentConnectOtpApi(
  storeId: string,
  email: string,
  code: string
): Promise<{
  success: boolean;
  message?: string;
  data?: { store_id: string; from_address: string; verified: boolean; connected: boolean; note?: string | null };
}> {
  return apiFetch('/email-agent/connect/verify-otp', {
    method: 'POST',
    storeId,
    body: { email, code },
  });
}

/** Email Agent — merchant send after AI draft (ai-suite/text on client) */
export async function sendEmailAgentComposeApi(
  storeId: string,
  payload: { to: string; subject: string; body_html?: string; body_text?: string }
): Promise<{
  success: boolean;
  connected?: boolean;
  message?: string;
  data?: { store_id: string; to: string; subject: string; status: string; provider?: string; error?: string | null };
}> {
  return apiFetch('/email-agent/compose-send', {
    method: 'POST',
    storeId,
    timeoutMs: 60_000,
    body: payload,
  });
}

// ---------------------------------------------------------------------------
// Blog Articles, Settings & Article Commerce Tools APIs (Store-isolated)
// ---------------------------------------------------------------------------

export async function fetchBlogDataApi(
  storeId: string,
  params?: { q?: string; category?: string; status?: string; sort?: string; dir?: string }
): Promise<BlogApiResponse> {
  const query = new URLSearchParams();
  if (params?.q) query.set('q', params.q);
  if (params?.category) query.set('category', params.category);
  if (params?.status) query.set('status', params.status);
  if (params?.sort) query.set('sort', params.sort);
  if (params?.dir) query.set('dir', params.dir);
  const qStr = query.toString() ? `?${query.toString()}` : '';

  return apiFetch<BlogApiResponse>(`/stores/${storeId}/blog/articles${qStr}`, {
    storeId,
  });
}

export async function createBlogArticleApi(
  storeId: string,
  payload: Partial<BlogArticleItem>
): Promise<{ success: boolean; data: BlogArticleItem; message: string }> {
  return apiFetch<{ success: boolean; data: BlogArticleItem; message: string }>(
    `/stores/${storeId}/blog/articles`,
    {
      method: 'POST',
      body: payload,
      storeId,
    }
  );
}

export async function updateBlogArticleApi(
  storeId: string,
  articleId: string,
  payload: Partial<BlogArticleItem>
): Promise<{ success: boolean; data: BlogArticleItem; message: string }> {
  return apiFetch<{ success: boolean; data: BlogArticleItem; message: string }>(
    `/stores/${storeId}/blog/articles/${articleId}`,
    {
      method: 'PUT',
      body: payload,
      storeId,
    }
  );
}

export async function deleteBlogArticleApi(
  storeId: string,
  articleId: string
): Promise<{ success: boolean; message: string }> {
  return apiFetch<{ success: boolean; message: string }>(
    `/stores/${storeId}/blog/articles/${articleId}`,
    {
      method: 'DELETE',
      storeId,
    }
  );
}

export async function bulkBlogArticlesActionApi(
  storeId: string,
  action: 'publish' | 'draft' | 'delete',
  ids: string[]
): Promise<{ success: boolean; message: string; count: number }> {
  return apiFetch<{ success: boolean; message: string; count: number }>(
    `/stores/${storeId}/blog/articles/bulk`,
    {
      method: 'POST',
      body: { action, ids },
      storeId,
    }
  );
}

export async function updateBlogSettingsApi(
  storeId: string,
  payload: {
    post_settings?: Partial<BlogPostSettings>;
    seo_settings?: Partial<BlogSeoSettings>;
    featured_article_id?: string;
  }
): Promise<{
  success: boolean;
  message: string;
  post_settings: BlogPostSettings;
  seo_settings: BlogSeoSettings;
  featured_article_id: string;
}> {
  return apiFetch<{
    success: boolean;
    message: string;
    post_settings: BlogPostSettings;
    seo_settings: BlogSeoSettings;
    featured_article_id: string;
  }>(`/stores/${storeId}/blog/settings`, {
    method: 'PUT',
    body: payload,
    storeId,
  });
}

export async function fetchArticleCommerceToolsApi(
  storeId: string,
  articleId: string
): Promise<{ success: boolean; data: ArticleCommerceToolsConfig; article_id: string }> {
  return apiFetch<{ success: boolean; data: ArticleCommerceToolsConfig; article_id: string }>(
    `/stores/${storeId}/blog/commerce-tools/${articleId}`,
    {
      storeId,
      skipAuth: true,
    }
  );
}

export async function saveArticleCommerceToolsApi(
  storeId: string,
  articleId: string,
  config: ArticleCommerceToolsConfig
): Promise<{ success: boolean; message: string; data: ArticleCommerceToolsConfig }> {
  return apiFetch<{ success: boolean; message: string; data: ArticleCommerceToolsConfig }>(
    `/stores/${storeId}/blog/commerce-tools/${articleId}`,
    {
      method: 'PUT',
      body: { config },
      storeId,
    }
  );
}

// ── Real Affiliate Marketing (Hostinger MySQL / Laravel API) ──

export interface AffiliateOverviewData {
  summary: {
    totalSales: number;
    totalOrders: number;
    totalCommission: number;
    affiliatesCount: number;
    affiliateVisits: number;
    conversionRate: number;
    salesGrowth: string;
    ordersGrowth: string;
    commissionGrowth: string;
    affiliatesGrowth: string;
    visitsGrowth: string;
    conversionGrowth: string;
  };
  performance_series: Array<{ date: string; sales: number; orders: number }>;
  sales_by_offer: Array<{ name: string; percentage: number; amount: number }>;
  latest_updates: Array<{ id: string; label: string; time: string; status: string }>;
  opportunities: any[];
  partners: any[];
  orders: any[];
  payments: any[];
  program_settings: {
    enableProgram: boolean;
    enableMarketingMaterials: boolean;
    enableUniqueLinks: boolean;
  };
}

export async function fetchAffiliateOverviewApi(storeId: string): Promise<AffiliateOverviewData> {
  const res = await apiFetch<{ success: boolean; data: AffiliateOverviewData }>(
    `/stores/${storeId}/affiliate/overview`,
    { storeId }
  );
  return res.data;
}

export async function createAffiliateOpportunityApi(
  storeId: string,
  payload: {
    name: string;
    commissionType: 'fixed' | 'percentage';
    commissionValue: number;
    startDate?: string;
    endDate?: string;
    products?: string;
  }
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any; message: string }>(
    `/stores/${storeId}/affiliate/opportunities`,
    {
      method: 'POST',
      body: payload,
      storeId,
    }
  );
  return res.data;
}

export async function updateAffiliateOpportunityApi(
  storeId: string,
  id: string,
  payload: Record<string, any>
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any; message: string }>(
    `/stores/${storeId}/affiliate/opportunities/${id}`,
    {
      method: 'PATCH',
      body: payload,
      storeId,
    }
  );
  return res.data;
}

export async function deleteAffiliateOpportunityApi(
  storeId: string,
  id: string
): Promise<void> {
  await apiFetch(`/stores/${storeId}/affiliate/opportunities/${id}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function createAffiliatePartnerApi(
  storeId: string,
  payload: { name: string; location?: string; avatar?: string }
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any; message: string }>(
    `/stores/${storeId}/affiliate/partners`,
    {
      method: 'POST',
      body: payload,
      storeId,
    }
  );
  return res.data;
}

export async function createAffiliatePaymentApi(
  storeId: string,
  payload: { amount: number; status: 'Paid' | 'Under Review' }
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any; message: string }>(
    `/stores/${storeId}/affiliate/payments`,
    {
      method: 'POST',
      body: payload,
      storeId,
    }
  );
  return res.data;
}

export async function updateAffiliateSettingsApi(
  storeId: string,
  settings: Record<string, any>
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any; message: string }>(
    `/stores/${storeId}/affiliate/settings`,
    {
      method: 'PUT',
      body: settings,
      storeId,
    }
  );
  return res.data;
}

// ── Real Customer Loyalty Program (Hostinger MySQL / Laravel API) ──

export interface LoyaltyOverviewData {
  summary: {
    contributionToSales: string;
    ordersFromPoints: number;
    totalRedeemed: number;
    pointsIssued: number;
    registeredCustomers: number;
    salesGrowth: string;
    ordersGrowth: string;
    redeemedGrowth: string;
    pointsGrowth: string;
    customersStatus: string;
  };
  earn_rules: Array<{
    id: string;
    method?: string;
    methodAr: string;
    methodEn: string;
    points: number;
    active: boolean;
    config?: {
      points_per_sar?: number;
      qualifying_statuses?: string[];
      product_ids?: string[];
      mode?: 'double' | 'fixed';
      fixed_points_per_unit?: number;
      threshold_sar?: number;
      bonus_points?: number;
      points?: number;
      require_verified?: boolean;
      require_approval?: boolean;
      within_days?: number;
    };
  }>;
  rewards: Array<{ id: string; nameAr: string; nameEn: string; points: number; rewardType: string; status: string }>;
  redemptions: any[];
  activities: Array<{ id: string; label: string; time: string; status: string }>;
  performance_series: Array<{ date: string; sales: number; orders: number }>;
  usage_by_type: Array<{ name: string; percentage: number }>;
  settings: {
    enableLoyalty: boolean;
    appNotifications: boolean;
    emailNotifications: boolean;
    pointsExpiration: boolean;
  };
  game_settings?: {
    gameEnabled?: boolean;
    storefrontDockEnabled?: boolean;
    coinsPerSar?: number;
    minSpinCoins?: number;
    maxSpinCoins?: number;
    spinCooldownHours?: number;
    cardPaymentBonusCoins?: number;
    signupLocationBonusCoins?: number;
  };
}

export async function fetchLoyaltyOverviewApi(storeId: string): Promise<LoyaltyOverviewData> {
  const res = await apiFetch<{ success: boolean; data: LoyaltyOverviewData }>(
    `/stores/${storeId}/loyalty/overview`,
    { storeId }
  );
  return res.data;
}

export async function createLoyaltyRewardApi(
  storeId: string,
  payload: { name: string; points: number; rewardType?: string }
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any; message: string }>(
    `/stores/${storeId}/loyalty/rewards`,
    {
      method: 'POST',
      body: payload,
      storeId,
    }
  );
  return res.data;
}

export async function deleteLoyaltyRewardApi(
  storeId: string,
  id: string
): Promise<void> {
  await apiFetch(`/stores/${storeId}/loyalty/rewards/${id}`, {
    method: 'DELETE',
    storeId,
  });
}

export async function updateLoyaltyEarnRuleApi(
  storeId: string,
  id: string,
  payload: {
    active?: boolean;
    points?: number;
    config?: {
      points_per_sar?: number;
      qualifying_statuses?: string[];
      product_ids?: string[];
      mode?: 'double' | 'fixed';
      fixed_points_per_unit?: number;
      threshold_sar?: number;
      bonus_points?: number;
      points?: number;
      require_verified?: boolean;
      require_approval?: boolean;
      within_days?: number;
    };
  }
): Promise<any> {
  const path = `/stores/${storeId}/loyalty/earn-rules/${encodeURIComponent(id)}`;
  try {
    const res = await apiFetch<{ success: boolean; data: any; message: string }>(path, {
      method: 'PATCH',
      body: payload,
      storeId,
    });
    return res.data;
  } catch (err) {
    // Hostinger / some proxies return 404/405 for PATCH — retry with PUT then POST
    const status = err && typeof err === 'object' && 'status' in err ? Number((err as { status: number }).status) : 0;
    if (status !== 404 && status !== 405 && status !== 501) {
      throw err;
    }
    try {
      const res = await apiFetch<{ success: boolean; data: any; message: string }>(path, {
        method: 'PUT',
        body: payload,
        storeId,
      });
      return res.data;
    } catch (err2) {
      const status2 =
        err2 && typeof err2 === 'object' && 'status' in err2 ? Number((err2 as { status: number }).status) : 0;
      if (status2 !== 404 && status2 !== 405 && status2 !== 501) {
        throw err2;
      }
      const res = await apiFetch<{ success: boolean; data: any; message: string }>(path, {
        method: 'POST',
        body: payload,
        storeId,
      });
      return res.data;
    }
  }
}

export async function updateLoyaltySettingsApi(
  storeId: string,
  settings: Record<string, any>
): Promise<any> {
  const res = await apiFetch<{ success: boolean; data: any; message: string }>(
    `/stores/${storeId}/loyalty/settings`,
    {
      method: 'PUT',
      body: settings,
      storeId,
    }
  );
  return res.data;
}

export async function loyaltyDailySpinApi(
  storeId: string,
  customerId: string
): Promise<{ points: number; next_spin_at?: string | null }> {
  const res = await apiFetch<{
    success: boolean;
    data: { points: number; next_spin_at?: string | null };
  }>(`/stores/${storeId}/loyalty/spin`, {
    method: 'POST',
    body: { customer_id: customerId },
    storeId,
  });
  return res.data;
}

export type StorefrontLoyaltyCredit = {
  id: string;
  points: number;
  method?: string;
  reason?: string;
  source_event_id?: string;
  created_at?: string;
};

export async function fetchStorefrontLoyaltyBalanceApi(
  storeId: string,
  customerId: string,
): Promise<{ loyalty_points: number; recent_credits: StorefrontLoyaltyCredit[] }> {
  const res = await apiFetch<{
    success: boolean;
    data: { loyalty_points: number; recent_credits: StorefrontLoyaltyCredit[] };
  }>(`/storefront/${storeId}/loyalty/balance?customer_id=${encodeURIComponent(customerId)}`, {
    storeId,
    skipAuth: true,
  });
  return {
    loyalty_points: Number(res.data?.loyalty_points ?? 0),
    recent_credits: Array.isArray(res.data?.recent_credits) ? res.data.recent_credits : [],
  };
}

export async function loyaltySavedCardBonusApi(
  storeId: string,
  customerId: string,
  orderId?: string
): Promise<{ points: number }> {
  const res = await apiFetch<{ success: boolean; data: { points: number } }>(
    `/stores/${storeId}/loyalty/bonuses/saved-card`,
    {
      method: 'POST',
      body: { customer_id: customerId, order_id: orderId },
      storeId,
    }
  );
  return res.data;
}

export async function loyaltyLocationPushBonusApi(
  storeId: string,
  customerId: string
): Promise<{ points: number }> {
  const res = await apiFetch<{ success: boolean; data: { points: number } }>(
    `/stores/${storeId}/loyalty/bonuses/location-push`,
    {
      method: 'POST',
      body: { customer_id: customerId },
      storeId,
    }
  );
  return res.data;
}

/** @deprecated Prefer CashbackCampaign from cashbackService + mapApiCashbackRow */
export type CashbackCampaignApi = CashbackCampaign;

// ── Real Marketing Channels & Campaigns Performance APIs ──

export interface MarketingChannelItem {
  id: string;
  key: string;
  name: string;
  name_ar: string;
  type: string;
  type_ar: string;
  icon: string;
  color: string;
  visits: number;
  add_to_cart: number;
  completed_orders: number;
  conversion_rate: number;
  revenue: number;
  aov: number;
  growth: number;
  trend_sparkline: number[];
  roas: number | null;
  is_connected: boolean;
}

export interface MarketingChannelsOverviewData {
  store_id: string;
  period: {
    from: string;
    to: string;
    label: string;
  };
  kpis: {
    completed_orders: { value: number; growth: string; growth_value: number; label: string };
    revenue: { value: number; growth: string; growth_value: number; label: string };
    total_visits: { value: number; growth: string; growth_value: number; label: string };
    conversion_rate: { value: number; formatted: string; growth: string; growth_value: number; label: string };
    add_to_cart: { value: number; growth: string; growth_value: number; label: string };
    average_order_value: { value: number; growth: string; growth_value: number; label: string };
  };
  channels: MarketingChannelItem[];
  totals: {
    visits: number;
    add_to_cart: number;
    completed_orders: number;
    conversion_rate: number;
    revenue: number;
    aov: number;
    growth: number;
  };
  visits_trend: {
    current: Array<{ label: string; value: number }>;
    previous: Array<{ label: string; value: number }>;
  };
  orders_by_channel: Array<{
    name: string;
    name_ar: string;
    orders: number;
    color: string;
  }>;
  integrations: Array<{
    id: string;
    name: string;
    icon: string;
    last_synced: string;
    status: string;
    connected: boolean;
  }>;
}

export async function fetchChannelPerformanceOverviewApi(
  storeId: string,
  params?: { period?: string; from?: string; to?: string }
): Promise<MarketingChannelsOverviewData> {
  const query = new URLSearchParams();
  if (params?.period) query.set('period', params.period);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qStr = query.toString();
  const res = await apiFetch<any>(
    `/stores/${storeId}/marketing/channels/overview${qStr ? `?${qStr}` : ''}`,
    { storeId }
  );
  return res;
}

// ── Smart Cart Intercept (Flowers Store 1st-Click Popups & Live Tracking - Hostinger MySQL) ──

export interface CartInterceptConfig {
  enabled: boolean;
  active_modal: 'loyalty' | 'gift' | 'save_cart' | 'disabled';
  loyalty_points: number;
  discount_percent: number;
  coupon_code: string;
  title_en: string;
  title_ar: string;
  subtitle_en: string;
  subtitle_ar: string;
  gift_title_en?: string;
  gift_title_ar?: string;
  gift_subtitle_en?: string;
  gift_subtitle_ar?: string;
  save_cart_title_en?: string;
  save_cart_title_ar?: string;
  save_cart_subtitle_en?: string;
  save_cart_subtitle_ar?: string;
}

export interface CartInterceptTrackingLog {
  id: string;
  visitor_id: string;
  customer_id?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  modal_type: 'loyalty' | 'gift' | 'save_cart';
  action: 'impression' | 'collect_points' | 'get_code' | 'save_cart' | 'continue_as_guest' | 'later' | 'dismissed';
  product_id?: string | null;
  product_name?: string | null;
  product_price?: number | null;
  product_image?: string | null;
  status: 'viewed' | 'converted' | 'guest_continued' | 'dismissed';
  created_at: string;
  ip?: string;
  user_agent?: string;
}

export interface CartInterceptTrackingData {
  logs: CartInterceptTrackingLog[];
  metrics: {
    total_impressions: number;
    total_converted: number;
    total_guest_continued: number;
    total_dismissed: number;
    conversion_rate: number;
    by_modal: Record<string, { impressions: number; conversions: number }>;
  };
}

export interface CartInterceptCustomerRewards {
  loyalty_points: number;
  claimed_coupons: Array<{
    code: string;
    discount_percent: number;
    claimed_at: string;
    is_used: boolean;
  }>;
  saved_carts: Array<{
    id: string;
    items: any[];
    product_preview?: string;
    saved_at: string;
  }>;
  points_history?: Array<{
    points: number;
    reason: string;
    reason_ar: string;
    date: string;
  }>;
}

export async function fetchCartInterceptSettingsApi(storeId: string): Promise<CartInterceptConfig | null> {
  const res = await apiFetch<{ success: boolean; data: CartInterceptConfig } | null>(
    `/storefront/cart-intercept/${storeId}/settings`,
    { storeId, skipAuth: true, allowNotFound: true },
  );
  return res?.data ?? null;
}

export async function updateCartInterceptSettingsApi(
  storeId: string,
  payload: Partial<CartInterceptConfig>
): Promise<CartInterceptConfig> {
  const res = await apiFetch<{ success: boolean; data: CartInterceptConfig }>(
    `/stores/${storeId}/cart-intercept/settings`,
    {
      method: 'PUT',
      storeId,
      body: payload,
    }
  );
  return res.data;
}

export async function fetchCartInterceptTrackingApi(storeId: string): Promise<CartInterceptTrackingData> {
  const res = await apiFetch<{ success: boolean; data: CartInterceptTrackingData }>(
    `/stores/${storeId}/cart-intercept/tracking`,
    { storeId }
  );
  return res.data;
}

export async function trackCartInterceptActionApi(
  storeId: string,
  payload: {
    visitor_id: string;
    customer_id?: string | null;
    customer_name?: string | null;
    customer_email?: string | null;
    modal_type: 'loyalty' | 'gift' | 'save_cart';
    action: 'impression' | 'collect_points' | 'get_code' | 'save_cart' | 'continue_as_guest' | 'later' | 'dismissed';
    product_id?: string | null;
    product_name?: string | null;
    product_price?: number | null;
    product_image?: string | null;
    cart_items?: any[];
  }
): Promise<{ success: boolean; entry?: CartInterceptTrackingLog }> {
  return await apiFetch<{ success: boolean; entry?: CartInterceptTrackingLog }>(
    `/storefront/cart-intercept/${storeId}/track`,
    {
      method: 'POST',
      storeId,
      body: payload,
      skipAuth: true,
    }
  );
}

export async function fetchCartInterceptCustomerProfileApi(
  storeId: string,
  customerId: string
): Promise<CartInterceptCustomerRewards> {
  const res = await apiFetch<{ success: boolean; data: CartInterceptCustomerRewards }>(
    `/storefront/cart-intercept/${storeId}/customer/${encodeURIComponent(customerId)}`,
    { storeId, skipAuth: true }
  );
  return res.data;
}

export interface GiftingCardItem {
  id: string;
  titleEn: string;
  titleAr: string;
  category: string;
  imageUrl?: string;
}

export interface GiftingBoxItem {
  id: string;
  nameEn: string;
  nameAr: string;
  price: number;
  selected?: boolean;
  imageUrl?: string;
}

export interface GiftingOrderRecord {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  delivery_location: string;
  status: string;
  total_amount: number;
  is_gift: boolean;
  gift_message: string;
  recipient_name: string;
  date: string;
}

export interface GiftingSettingsData {
  enabled: boolean;
  allow_anonymous: boolean;
  max_message_length: number;
  cards: GiftingCardItem[];
  boxes: GiftingBoxItem[];
  sample_message: {
    en: string;
    ar: string;
  };
  real_orders: GiftingOrderRecord[];
}

export async function fetchGiftingSettingsApi(storeId: string): Promise<GiftingSettingsData> {
  const res = await apiFetch<{
    success: boolean;
    store_id: string;
    store_name: string;
    data: GiftingSettingsData;
  }>(`/stores/${storeId}/gifting/settings`, { storeId });
  return res.data;
}

export async function updateGiftingSettingsApi(
  storeId: string,
  payload: Partial<GiftingSettingsData>
): Promise<GiftingSettingsData> {
  const res = await apiFetch<{
    success: boolean;
    message: string;
    store_id: string;
    data: GiftingSettingsData;
  }>(`/stores/${storeId}/gifting/settings`, {
    method: 'PUT',
    storeId,
    body: payload,
  });
  return res.data;
}

/* ─── Cashback campaigns (store wallet only) ─── */

export type CashbackCampaignPayload = {
  name: string;
  image_url?: string | null;
  type: 'percentage' | 'fixed';
  value: number;
  min_cart_value?: number;
  max_cashback_per_order?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  status?: CashbackCampaign['status'];
  product_scope?: 'all' | 'include' | 'exclude';
  product_ids?: string[];
  credit_expiry_days?: number | null;
  hold_days?: number;
};

export async function fetchCashbackCampaignsApi(storeId: string): Promise<CashbackCampaign[]> {
  const res = await apiFetch<{ success: boolean; data: Record<string, unknown>[] }>(
    `/stores/${storeId}/cashback/campaigns`,
    { storeId },
  );
  return (res.data ?? []).map((row) => mapApiCashbackRow(row, storeId));
}

export async function createCashbackCampaignApi(
  storeId: string,
  payload: CashbackCampaignPayload | Record<string, unknown>,
): Promise<CashbackCampaign> {
  const res = await apiFetch<{ success: boolean; data: Record<string, unknown> }>(
    `/stores/${storeId}/cashback/campaigns`,
    { method: 'POST', storeId, body: payload },
  );
  return mapApiCashbackRow(res.data, storeId);
}

export async function updateCashbackCampaignApi(
  storeId: string,
  id: string,
  payload: Partial<CashbackCampaignPayload>,
): Promise<CashbackCampaign> {
  const res = await apiFetch<{ success: boolean; data: Record<string, unknown> }>(
    `/stores/${storeId}/cashback/campaigns/${id}`,
    { method: 'PATCH', storeId, body: payload },
  );
  return mapApiCashbackRow(res.data, storeId);
}

export async function deleteCashbackCampaignApi(storeId: string, id: string): Promise<void> {
  await apiFetch(`/stores/${storeId}/cashback/campaigns/${id}`, { method: 'DELETE', storeId });
}

export async function fetchStorefrontActiveCashbackApi(
  _storeId: string,
): Promise<CashbackCampaign | null> {
  // Public storefront cashback card disabled (all stores). Apply only via private promo code paste.
  return null;
}

export type SpecialOfferPayload = {
  title_ar?: string | null;
  title_en?: string | null;
  offer_type: SpecialOffer['offerType'];
  discount_value: number;
  min_order_value?: number | null;
  max_discount?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  message?: string | null;
  status?: SpecialOffer['status'];
  product_scope?: 'all' | 'specific';
  product_ids?: string[];
  banner_bg_color?: string | null;
  banner_image_url?: string | null;
};

export async function fetchSpecialOffersApi(storeId: string): Promise<SpecialOffer[]> {
  const res = await apiFetch<{ success: boolean; data: Record<string, unknown>[] }>(
    '/special-offers',
    { storeId },
  );
  return (res.data ?? []).map((row) => mapApiSpecialOfferRow(row, storeId));
}

export async function createSpecialOfferApi(
  storeId: string,
  payload: SpecialOfferPayload,
): Promise<SpecialOffer> {
  const res = await apiFetch<{ success: boolean; data: Record<string, unknown> }>(
    '/special-offers',
    { method: 'POST', storeId, body: payload },
  );
  return mapApiSpecialOfferRow(res.data, storeId);
}

export async function updateSpecialOfferApi(
  storeId: string,
  id: string,
  payload: Partial<SpecialOfferPayload>,
): Promise<SpecialOffer> {
  const res = await apiFetch<{ success: boolean; data: Record<string, unknown> }>(
    `/special-offers/${id}`,
    { method: 'PATCH', storeId, body: payload },
  );
  return mapApiSpecialOfferRow(res.data, storeId);
}

export async function deleteSpecialOfferApi(storeId: string, id: string): Promise<void> {
  await apiFetch(`/special-offers/${id}`, { method: 'DELETE', storeId });
}

export async function fetchStorefrontActiveSpecialOfferApi(
  storeId: string,
): Promise<SpecialOffer | null> {
  const res = await apiFetch<{ success: boolean; data: Record<string, unknown> | null } | null>(
    `/storefront/special-offers/active?store_id=${encodeURIComponent(storeId)}`,
    { storeId, skipAuth: true, allowNotFound: true },
  );
  if (!res?.data || Array.isArray(res.data) || typeof res.data !== 'object') return null;
  const offer = mapApiSpecialOfferRow(res.data, storeId);
  if (!offer.id || !(Number(offer.discountValue) > 0)) return null;
  return offer;
}

/** Al-Saeedi workshop appointments — store_id isolated. */
export type StoreAppointmentRow = {
  id: string;
  store_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  service_key: string;
  service_name_en?: string | null;
  service_name_ar?: string | null;
  additional_services?: string[];
  vehicle_make?: string | null;
  vehicle_model?: string | null;
  vehicle_year?: string | null;
  appointment_date: string;
  appointment_time: string;
  notes?: string | null;
  status: string;
  staff_name?: string | null;
  admin_note?: string | null;
};

export async function fetchStoreAppointmentsApi(
  storeId: string,
  status?: string,
): Promise<StoreAppointmentRow[]> {
  const q = status ? `?status=${encodeURIComponent(status)}` : '';
  const res = await apiFetch<{ success?: boolean; data?: StoreAppointmentRow[] }>(
    `/appointments${q}`,
    { storeId },
  );
  return Array.isArray(res.data) ? res.data : [];
}

export async function updateStoreAppointmentApi(
  storeId: string,
  appointmentId: string,
  patch: Partial<{
    status: string;
    staff_name: string;
    staff_id: string;
    admin_note: string;
    appointment_date: string;
    appointment_time: string;
  }>,
): Promise<StoreAppointmentRow> {
  const res = await apiFetch<{ success?: boolean; data: StoreAppointmentRow }>(
    `/appointments/${encodeURIComponent(appointmentId)}`,
    { method: 'PATCH', storeId, body: patch },
  );
  return res.data;
}

