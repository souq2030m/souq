import { apiFetch } from '../api/client';

export type MasterAiProviderRow = {
  id: string;
  name_en: string;
  name_ar: string;
  status: string;
  tier: string;
  wired: boolean;
  features: string[];
  api_key: { has_key?: boolean; masked?: string; preview?: string };
  settings_tab: string | null;
  note_en: string;
  note_ar: string;
};

export async function fetchAiProvidersOverview(): Promise<{
  providers: MasterAiProviderRow[];
  free_gemini_active: boolean;
  policy_en: string;
  policy_ar: string;
}> {
  return apiFetch('/master/ai-providers/overview', { portal: 'master' });
}

export async function saveStubProviderKey(
  provider: 'grok' | 'cursor_cloud',
  apiKey: string,
): Promise<{ ok: boolean; message: string; wired: boolean; status: string }> {
  return apiFetch(`/master/ai-providers/${encodeURIComponent(provider)}/api-key`, {
    method: 'POST',
    portal: 'master',
    body: { api_key: apiKey },
  });
}
