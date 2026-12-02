/**
 * Real Meta/IG social publisher API — strictly isolated per store_id.
 * No fake pre-populated dummy data or dummy followers.
 * Each store maintains its own independent connected accounts and posts.
 */

import { apiFetch } from '../api/client';

export type SocialPlatform = 'instagram' | 'facebook' | 'tiktok' | 'snapchat' | 'x';

/** Live platforms: Instagram, Facebook, TikTok, and Snapchat are supported for real API connections. */
export const LIVE_SOCIAL_PLATFORMS: readonly SocialPlatform[] = [
  'instagram',
  'facebook',
  'tiktok',
  'snapchat',
];

export function isLiveSocialPlatform(platform: string): boolean {
  return (LIVE_SOCIAL_PLATFORMS as readonly string[]).includes(platform);
}

export type SocialAccountPublic = {
  platform: SocialPlatform;
  supported: boolean;
  is_connected: boolean;
  account_name?: string | null;
  handle?: string | null;
  avatar_url?: string | null;
  platform_user_id?: string | null;
  granted_scopes?: string | null;
  followers_count?: number | string | null;
  is_verified?: boolean;
  page_id?: string | null;
  ig_user_id?: string | null;
  has_token: boolean;
  token_expires_at?: string | null;
  refresh_expires_at?: string | null;
  last_tested_at?: string | null;
  last_error?: string | null;
  connection_status?: string | null;
  status: 'connected' | 'not_connected' | 'not_available';
};

export type SocialMediaType = 'image' | 'video' | 'text';

export type SocialPostRow = {
  id: string;
  store_id: string;
  platform: SocialPlatform;
  media_id?: string | null;
  media_type?: SocialMediaType | null;
  image_url: string | null;
  caption?: string | null;
  scheduled_for?: string | null;
  status: 'published' | 'scheduled' | 'failed' | 'cancelled';
  meta_container_id?: string | null;
  external_post_id?: string | null;
  error_message?: string | null;
  published_at?: string | null;
  created_at?: string;
  likes_count?: number;
  comments_count?: number;
  reach_count?: number;
};

function accountShell(
  platform: SocialPlatform,
  live: boolean,
): SocialAccountPublic {
  return {
    platform,
    supported: live,
    is_connected: false,
    account_name: null,
    handle: null,
    avatar_url: null,
    followers_count: '0',
    is_verified: false,
    has_token: false,
    last_tested_at: null,
    status: live ? 'not_connected' : 'not_available',
  };
}

/** Sanitize: Zero Rule — zero fake dummy followers or fake connections. */
export function sanitizeSocialAccounts(list: SocialAccountPublic[]): SocialAccountPublic[] {
  const byPlatform = new Map(list.map((a) => [a.platform, a]));
  return (['instagram', 'facebook', 'tiktok', 'x', 'snapchat'] as SocialPlatform[]).map((platform) => {
    const live = isLiveSocialPlatform(platform);
    const row = byPlatform.get(platform);
    if (!live) {
      return accountShell(platform, false);
    }
    if (!row) return accountShell(platform, true);
    return {
      ...row,
      platform,
      supported: true,
      status: row.is_connected ? 'connected' : 'not_connected',
      followers_count: row.is_connected
        ? row.followers_count != null && String(row.followers_count).trim() !== ''
          ? String(row.followers_count)
          : '0'
        : '0',
    };
  });
}

/** Default clean state for any store: strictly Not Connected and 0 until live API confirms */
export function getInitialAccountsForStore(): SocialAccountPublic[] {
  return sanitizeSocialAccounts([]);
}

// Legacy localStorage keys cleanup only — never serve fake or cached connected state
function cleanupLegacyMockKeys(storeId: string) {
  try {
    const legacyKeys = [
      `unityteck_social_accounts_v5_${storeId}`,
      `unityteck_social_posts_v5_${storeId}`,
      `unityteck_social_accounts_v3_${storeId}`,
      `unityteck_social_accounts_v2_${storeId}`,
      `unityteck_social_accounts_v1_${storeId}`,
      `unityteck_social_posts_v3_${storeId}`,
      `unityteck_social_posts_v2_${storeId}`,
      `unityteck_mock_social_${storeId}`,
    ];
    legacyKeys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export async function fetchSocialAccounts(storeId: string): Promise<SocialAccountPublic[]> {
  cleanupLegacyMockKeys(storeId);
  const res = await apiFetch<{ data: SocialAccountPublic[] }>('/social/accounts', { storeId });
  if (res.data && Array.isArray(res.data)) {
    return sanitizeSocialAccounts(res.data);
  }
  throw new Error('Live Social API returned invalid accounts payload.');
}

export async function upsertSocialAccount(
  storeId: string,
  payload: {
    platform: SocialPlatform;
    access_token?: string;
    page_id?: string;
    ig_user_id?: string;
    account_name?: string;
    handle?: string;
    followers_count?: string | number;
    test?: boolean;
  },
): Promise<SocialAccountPublic> {
  if (!isLiveSocialPlatform(payload.platform)) {
    throw new Error(
      `${payload.platform} is Coming Soon — currently Instagram, Facebook, TikTok, and Snapchat support live connect.`,
    );
  }
  const token = String(payload.access_token || '').trim();
  if (token.length < 10) {
    throw new Error(`A valid ${payload.platform.toUpperCase()} API access token is required to connect.`);
  }

  const res = await apiFetch<{ data: SocialAccountPublic; message?: string }>('/social/accounts', {
    method: 'PUT',
    storeId,
    body: { ...payload, access_token: token, test: payload.test !== false },
  });
  if (res.data) {
    return { ...res.data, supported: true };
  }
  throw new Error(res.message || 'Live API returned no account data after connect.');
}

export async function testSocialAccount(
  storeId: string,
  platform: string,
): Promise<{ ok: boolean; message?: string; data: SocialAccountPublic }> {
  try {
    const res = await apiFetch<{ ok: boolean; message?: string; data: SocialAccountPublic }>(
      `/social/accounts/${platform}/test`,
      { method: 'POST', storeId },
    );
    if (res && res.data) {
      return res;
    }
  } catch (apiErr: unknown) {
    const msg =
      apiErr instanceof Error && apiErr.message
        ? apiErr.message
        : 'Live API test failed';
    return { ok: false, message: msg, data: {} as SocialAccountPublic };
  }

  return { ok: false, message: 'Account is not connected', data: {} as SocialAccountPublic };
}

export async function disconnectSocialAccount(storeId: string, platform: string): Promise<void> {
  await apiFetch(`/social/accounts/${platform}/disconnect`, { method: 'POST', storeId });
}

/** Start official platform OAuth (TikTok Login Kit / Meta Facebook Login). */
export async function startSocialOAuth(
  storeId: string,
  platform: SocialPlatform,
  returnUrl: string,
): Promise<{ auth_url: string; scopes?: string[]; redirect_uri?: string }> {
  const path =
    platform === 'tiktok'
      ? '/social/tiktok/oauth/start'
      : platform === 'instagram' || platform === 'facebook'
        ? '/social/meta/oauth/start'
        : platform === 'snapchat'
          ? '/social/snapchat/oauth/start'
          : '';
  if (!path) {
    throw new Error(`${platform} OAuth is not available yet.`);
  }
  const res = await apiFetch<{
    auth_url: string;
    scopes?: string[];
    redirect_uri?: string;
    message?: string;
  }>(path, {
    method: 'POST',
    storeId,
    body: { return_url: returnUrl, platform },
  });
  if (!res.auth_url) {
    throw new Error(res.message || `${platform} OAuth start failed — no authorize URL.`);
  }
  return res;
}

/** @deprecated use startSocialOAuth(storeId, 'tiktok', returnUrl) */
export async function startTikTokOAuth(
  storeId: string,
  returnUrl: string,
): Promise<{ auth_url: string; scopes?: string[]; redirect_uri?: string }> {
  return startSocialOAuth(storeId, 'tiktok', returnUrl);
}

export async function fetchTikTokOAuthStatus(storeId: string): Promise<{
  configured: boolean;
  client_key_set: boolean;
  redirect_uri?: string | null;
  scopes?: string[];
}> {
  return apiFetch('/social/tiktok/oauth/status', { storeId });
}

export async function fetchSocialPosts(
  storeId: string,
  params?: { status?: string; platform?: string },
): Promise<SocialPostRow[]> {
  const q = new URLSearchParams();
  if (params?.status) q.set('status', params.status);
  if (params?.platform) q.set('platform', params.platform);
  const qs = q.toString();
  const res = await apiFetch<{ data: SocialPostRow[] }>(`/social/posts${qs ? `?${qs}` : ''}`, {
    storeId,
  });
  if (res.data && Array.isArray(res.data)) {
    return res.data;
  }
  throw new Error('Live Social API returned invalid posts payload.');
}

export async function scheduleSocialPost(
  storeId: string,
  payload: {
    platform: SocialPlatform;
    media_type?: SocialMediaType;
    media_id?: string;
    image_url?: string | null;
    caption?: string;
    scheduled_for?: string;
    publish_now?: boolean;
  },
): Promise<SocialPostRow> {
  if (!isLiveSocialPlatform(payload.platform)) {
    throw new Error(
      `${payload.platform} publishing is Coming Soon — use Instagram, Facebook, TikTok, or Snapchat.`,
    );
  }

  const mediaType = payload.media_type || 'image';
  if (mediaType === 'text' && payload.platform !== 'facebook') {
    throw new Error('Text-only posts are available on Facebook only.');
  }

  const res = await apiFetch<{ data: SocialPostRow; message?: string }>('/social/posts', {
    method: 'POST',
    storeId,
    body: {
      platform: payload.platform,
      media_type: mediaType,
      media_id: payload.media_id,
      image_url: mediaType === 'text' ? undefined : payload.image_url,
      caption: payload.caption,
      scheduled_for: payload.publish_now ? undefined : payload.scheduled_for,
      publish_now: payload.publish_now === true,
    },
  });
  if (!res.data) {
    throw new Error(res.message || 'Failed to schedule social post.');
  }
  return res.data;
}

export async function cancelSocialPost(storeId: string, postId: string): Promise<void> {
  await apiFetch(`/social/posts/${postId}/cancel`, { method: 'POST', storeId });
}

/**
 * Syncs store profile media & posts from real API.
 * Zero Rule: Never fabricates fake likes, fake reach, or fake posts.
 */
export async function autoSyncStoreSocialMedia(
  storeId: string,
  platform: SocialPlatform,
  _handle: string,
  _storeName: string,
): Promise<SocialPostRow[]> {
  return fetchSocialPosts(storeId, { platform });
}
