import { apiFetch } from '../api/client';
import { runAiSuiteText } from './storeAiSuiteApi';

export type ImportHistoryRow = {
  id: string;
  store_id: string;
  file_name: string;
  status: string;
  total_rows: number;
  imported: number;
  failed: number;
  created_at: string;
  summary?: Record<string, unknown> | null;
};

export type GeminiImportFix = {
  row: number;
  issues?: string[];
  name?: string;
  nameAr?: string;
  category?: string;
  description?: string;
  sku?: string;
  note?: string;
};

function extractJson(text: string): unknown {
  const raw = String(text || '').trim();
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1].trim() : raw;
  const startArr = body.indexOf('[');
  const startObj = body.indexOf('{');
  const start = startArr >= 0 && (startObj < 0 || startArr < startObj) ? startArr : startObj;
  if (start < 0) return null;
  const slice = body.slice(start);
  try {
    return JSON.parse(slice);
  } catch {
    const endArr = slice.lastIndexOf(']');
    const endObj = slice.lastIndexOf('}');
    const end = Math.max(endArr, endObj);
    if (end > 0) {
      try {
        return JSON.parse(slice.slice(0, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function analyzeImportWithGemini(
  storeId: string,
  locale: 'ar' | 'en',
  rows: Array<Record<string, unknown>>,
): Promise<{ ok: boolean; model?: string; fixes: GeminiImportFix[]; message?: string; code?: string }> {
  try {
    const dedicated = await apiFetch<{
      ok?: boolean;
      model?: string;
      data?: { fixes?: GeminiImportFix[]; model?: string };
      message?: string;
      code?: string;
    }>('/products/import/analyze', {
      method: 'POST',
      storeId,
      timeoutMs: 90_000,
      allowNotFound: true,
      body: { locale, rows },
    });
    if (dedicated && (dedicated.ok || dedicated.data?.fixes)) {
      return {
        ok: true,
        model: dedicated.model || dedicated.data?.model,
        fixes: dedicated.data?.fixes || [],
      };
    }
  } catch {
    /* Hostinger live may not have the new route until deploy — Gemini text path already exists. */
  }

  const prompt =
    (locale === 'ar'
      ? 'صحّح صفوف استيراد المنتجات. أعد JSON فقط بهذا الشكل: {"fixes":[{"row":2,"issues":[],"name":"","nameAr":"","category":"","description":"","sku":"","note":""}]}. لا تخترع سعراً أو مخزوناً أو صوراً. لا تغيّر SKU إلا إذا كان فارغاً ويمكن اشتقاقه من الاسم. الصفوف:\n'
      : 'Fix product-import rows. Return JSON only: {"fixes":[{"row":2,"issues":[],"name":"","nameAr":"","category":"","description":"","sku":"","note":""}]}. Never invent price, stock, or images. Do not change SKU unless it is empty and can be derived from the name. Rows:\n') +
    JSON.stringify(rows).slice(0, 7000);

  const textRes = await runAiSuiteText(storeId, prompt);
  if (!textRes.ok) {
    return {
      ok: false,
      fixes: [],
      message: textRes.message || 'Gemini analysis failed',
      code: textRes.code,
    };
  }
  const parsed = extractJson(String(textRes.data?.content || ''));
  const fixes = Array.isArray(parsed)
    ? (parsed as GeminiImportFix[])
    : Array.isArray((parsed as { fixes?: GeminiImportFix[] } | null)?.fixes)
      ? ((parsed as { fixes: GeminiImportFix[] }).fixes)
      : [];
  return { ok: true, model: 'gemini', fixes };
}

export async function fetchImportHistory(storeId: string): Promise<ImportHistoryRow[]> {
  try {
    const res = await apiFetch<{ data?: ImportHistoryRow[] }>('/products/import/history', {
      storeId,
      allowNotFound: true,
    });
    return Array.isArray(res?.data) ? res.data : [];
  } catch {
    return [];
  }
}

export async function saveImportHistory(
  storeId: string,
  payload: {
    file_name: string;
    status: string;
    total_rows: number;
    imported: number;
    failed: number;
    summary?: Record<string, unknown>;
  },
): Promise<ImportHistoryRow | null> {
  try {
    const res = await apiFetch<{ data?: ImportHistoryRow }>('/products/import/history', {
      method: 'POST',
      storeId,
      allowNotFound: true,
      body: payload,
    });
    return res?.data || null;
  } catch {
    return null;
  }
}
