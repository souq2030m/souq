import { ApiRequestError, CENTRAL_LIVE_API, apiFetch, type ApiFetchOptions } from './client';
import type { ThemePack } from '../themes/themePack/themePackSchema';

export type PackRow = {
  id: string; name: string; name_ar: string; description: string; description_ar: string; category: string;
  version: string; preview: string; price_sar: number; audience: 'all' | 'selected'; status: 'draft' | 'published';
  unlocked?: number; requested?: number; active?: number; installs?: number;
};
type PackAccess = { store_id: string; allowed: number; unlocked: number; requested: number; active: number };
export type PackDetail = PackRow & { pack: ThemePack; stores: PackAccess[] };
export type LoadedPack = { pack: ThemePack; store: { id: string; name: string; logo: string | null } | null; usable?: boolean };

export type RefSite = { url: string; title: string; description: string; headings: string[]; colors: string[]; fonts: string[]; images?: { url: string; alt: string }[] };
type BriefExtra = { shots: string[]; palette: string[]; rights: boolean };

export type AutoSettings = { images: 'ai' | 'art' | 'manual'; max_images: number; after: 'review' | 'draft' | 'publish'; price_sar: number };

/** All pack files live on central hosting. */
const baseUrl = (import.meta.env.DEV && import.meta.env.VITE_THEME_PACKS_API) || CENTRAL_LIVE_API;
const origin = baseUrl.replace(/\/api\/?$/, '');

export const packAsset = (path: string) => (path.startsWith('/images/') ? origin + path : path);
export const packCacheKey = (storeId: string) => `souq_theme_pack:${storeId}`;

async function call<T>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  const res = await apiFetch<{ data: T } | null>(path, { baseUrl, timeoutMs: 30000, ...opts });
  return (res?.data ?? null) as T;
}
const post = <T = unknown>(path: string, body: unknown = {}, storeId?: string) => call<T>(path, { method: 'POST', body, storeId });

export const packApi = {
  live: (storeId: string) =>
    call<LoadedPack | null>(`/storefront/theme-pack?store_id=${encodeURIComponent(storeId)}`, { storeId, skipAuth: true, allowNotFound: true, timeoutMs: 8000 }),
  list: (storeId: string) => call<PackRow[]>(`/theme-packs?store_id=${encodeURIComponent(storeId)}`, { storeId, allowNotFound: true }),
  get: (storeId: string, id: string) => call<LoadedPack>(`/theme-packs/${id}?store_id=${encodeURIComponent(storeId)}`, { storeId }),
  act: <T = unknown>(storeId: string, id: string, action: 'activate' | 'request' | 'settings' | 'reset' | 'image', body?: unknown) =>
    post<T>(`/theme-packs/${id}/${action}`, body, storeId),
  deactivate: (storeId: string) => post('/theme-packs/deactivate', {}, storeId),
  admin: {
    list: () => call<PackRow[]>('/master/theme-packs'),
    get: (id: string) => call<PackDetail>(`/master/theme-packs/${id}`),
    image: (theme_id: string, data: string) => post<{ url: string }>('/master/theme-packs/image', { theme_id, data }),
    importImage: (url: string) => post<{ type: string; data: string }>('/master/theme-packs/import-image', { url, rights: true }),
    brief: (idea: string, locale: string, url = '', extra?: BriefExtra) =>
      call<{ brief: string; category: string; mood: string; sections: string[]; site: RefSite | null }>('/master/theme-packs/ai-brief', { method: 'POST', body: { idea, locale, url, ...extra }, timeoutMs: 120000 }),
    auto: () => call<AutoSettings>('/master/theme-packs/auto'),
    saveAuto: (s: AutoSettings) => post('/master/theme-packs/auto', s),
    aiTheme: (prompt: string, shots: string[]) => call<{ theme: any; images: Record<string, string> }>('/master/theme-packs/ai-theme', { method: 'POST', body: { prompt, shots }, timeoutMs: 150000 }),
    aiEdit: (prompt: string) => call<any>('/master/theme-packs/ai-edit', { method: 'POST', body: { prompt }, timeoutMs: 100000 }),
    aiImage: (prompt: string, ratio: string) => call<{ type: string; data: string }>('/master/theme-packs/ai-image', { method: 'POST', body: { prompt, ratio }, timeoutMs: 120000 }),
    create: (pack: ThemePack, replace = false, open?: { price_sar: number; status: string }) => post('/master/theme-packs', { pack, replace, ...open }),
    save: (id: string, body: { price_sar: number; audience: string; status: string; stores: string[] }) => post(`/master/theme-packs/${id}`, body),
    grant: (id: string, target: string, unlock: boolean) => post(`/master/theme-packs/${id}/grant`, { target, unlock }),
    remove: (id: string) => call(`/master/theme-packs/${id}`, { method: 'DELETE' }),
  },
};

export function packError(err: unknown, ar: boolean): string {
  const body = err instanceof ApiRequestError ? (err.payload as { message?: string; message_ar?: string; errors?: string[] }) : null;
  const msg = ar ? body?.message_ar || 'حدث خطأ، حاول مرة أخرى.' : body?.message || 'Something went wrong. Please try again.';
  return !ar && body?.errors?.length ? `${msg} ${body.errors.slice(0, 3).join('; ')}` : msg;
}
export const packStatus = (err: unknown) => (err instanceof ApiRequestError ? err.status : 0);
