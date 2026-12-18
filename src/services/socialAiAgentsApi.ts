/**
 * Social Media AI Agents — real live search + draft approve → schedule/post.
 * Per store_id only. Zero fake KPIs.
 */

import { apiFetch } from '../api/client';

export type SocialAiAgentType =
  | 'trends'
  | 'analysis'
  | 'competitor'
  | 'viral_products'
  | 'viral_ads';

export type SocialAiAgentSettings = {
  store_id: string;
  enabled: boolean;
  default_platform: string;
  competitor_hint?: string | null;
  tables_ready?: boolean;
  agents?: SocialAiAgentType[];
};

export type SocialAiInsight = {
  title: string;
  summary: string;
  title_ar?: string;
  summary_ar?: string;
};

export type SocialAiSource = {
  title?: string;
  uri?: string;
};

export type SocialAiDraft = {
  id?: string;
  store_id?: string;
  agent_type?: SocialAiAgentType | string;
  status?: string;
  platform: string;
  caption?: string | null;
  caption_ar?: string | null;
  image_url?: string | null;
  media_type?: string;
  research?: Record<string, unknown> | null;
  sources?: SocialAiSource[] | null;
  scheduled_for?: string | null;
  social_post_id?: string | null;
  error_message?: string | null;
  created_at?: string;
  hook?: string;
  hook_ar?: string;
};

export type SocialAiRunResult = {
  agent_type: string;
  insights: SocialAiInsight[];
  sources: SocialAiSource[];
  search_query?: string | null;
  empty?: boolean;
  message?: string | null;
  drafts: SocialAiDraft[];
};

export async function fetchSocialAiSettings(storeId: string): Promise<SocialAiAgentSettings> {
  const res = await apiFetch<{ data: SocialAiAgentSettings }>('/social/ai-agents/settings', {
    storeId,
    allowNotFound: true,
  });
  return (
    res?.data || {
      store_id: storeId,
      enabled: false,
      default_platform: 'instagram',
      tables_ready: false,
    }
  );
}

export async function updateSocialAiSettings(
  storeId: string,
  patch: Partial<Pick<SocialAiAgentSettings, 'enabled' | 'default_platform' | 'competitor_hint'>>,
): Promise<SocialAiAgentSettings> {
  const res = await apiFetch<{ data: SocialAiAgentSettings }>('/social/ai-agents/settings', {
    method: 'PUT',
    storeId,
    body: patch,
  });
  if (!res?.data) {
    throw new Error('Could not save Social AI Agents settings.');
  }
  return res.data;
}

export async function runSocialAiAgent(
  storeId: string,
  body: {
    agent_type: SocialAiAgentType;
    competitor_hint?: string;
    prompt?: string;
    save_drafts?: boolean;
  },
): Promise<{
  ok: boolean;
  data?: SocialAiRunResult;
  message?: string;
  message_ar?: string;
  code?: string;
  payment_required?: boolean;
}> {
  try {
    return await apiFetch('/social/ai-agents/run', {
      method: 'POST',
      storeId,
      timeoutMs: 120_000,
      body,
    });
  } catch (err: unknown) {
    const anyErr = err as {
      status?: number;
      payload?: { message?: string; message_ar?: string; code?: string; payment_required?: boolean };
      message?: string;
    };
    const payload = anyErr?.payload;
    if (anyErr?.status === 402 || payload?.payment_required) {
      return {
        ok: false,
        payment_required: true,
        code: payload?.code || 'payment_required',
        message: payload?.message || anyErr.message || 'AI unlock required',
        message_ar: payload?.message_ar,
      };
    }
    throw err;
  }
}

export async function fetchSocialAiDrafts(
  storeId: string,
  status?: string,
): Promise<SocialAiDraft[]> {
  const q = status ? `?status=${encodeURIComponent(status)}` : '';
  const res = await apiFetch<{ data: SocialAiDraft[] }>(`/social/ai-agents/drafts${q}`, {
    storeId,
    allowNotFound: true,
  });
  return Array.isArray(res?.data) ? res.data : [];
}

export async function approveSocialAiDraft(
  storeId: string,
  draftId: string,
  body: {
    publish_now?: boolean;
    scheduled_for?: string;
    platform?: string;
    caption?: string;
    image_url?: string;
    locale?: 'ar' | 'en';
  },
): Promise<{ draft: SocialAiDraft; post?: unknown }> {
  const res = await apiFetch<{ data: { draft: SocialAiDraft; post?: unknown }; message?: string }>(
    `/social/ai-agents/drafts/${encodeURIComponent(draftId)}/approve`,
    {
      method: 'POST',
      storeId,
      body,
    },
  );
  if (!res?.data?.draft) {
    throw new Error(res?.message || 'Approve failed.');
  }
  return res.data;
}

export async function rejectSocialAiDraft(storeId: string, draftId: string): Promise<SocialAiDraft> {
  const res = await apiFetch<{ data: SocialAiDraft }>(
    `/social/ai-agents/drafts/${encodeURIComponent(draftId)}/reject`,
    { method: 'POST', storeId },
  );
  if (!res?.data) {
    throw new Error('Reject failed.');
  }
  return res.data;
}
