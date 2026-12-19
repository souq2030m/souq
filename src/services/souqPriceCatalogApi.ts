import { apiFetch } from '../api/client';

export type PublicPlanPrice = {
  code: string;
  name?: string;
  name_ar?: string | null;
  price_sar: number | null;
};

export type PublicAiPriceList = {
  packages?: Array<Record<string, unknown>>;
  addons?: Array<Record<string, unknown>>;
  openai_models?: Array<Record<string, unknown>>;
  openai_sell?: { margin_pct?: number | null; usd_to_sar?: number | null };
  basic_grant?: Record<string, unknown>;
};

export async function fetchPublicPlanPrices(): Promise<PublicPlanPrice[]> {
  const res = await apiFetch<{ data?: PublicPlanPrice[] }>('/storefront/marketplace/plans', {
    skipAuth: true,
  });
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchPublicAiPriceList(): Promise<PublicAiPriceList> {
  const res = await apiFetch<{ data?: PublicAiPriceList }>('/storefront/ai-price-list', {
    skipAuth: true,
  });
  return res.data && typeof res.data === 'object' ? res.data : {};
}

export function planPriceMap(rows: PublicPlanPrice[]): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const row of rows) {
    const code = String(row.code || '').toLowerCase();
    if (!code) continue;
    out[code] = row.price_sar == null ? null : Number(row.price_sar);
  }
  return out;
}
