import { apiFetch, invalidateApiGetCache } from './client';
import { readSfToken } from '../auth/sfCustomerSession';

export type EngagementQuestion = {
  id: string;
  question_no: string;
  product_id: string;
  product_name: string;
  product_name_ar: string;
  product_image: string;
  quantity: number;
  customer_name: string;
  customer_name_en: string;
  customer_phone: string;
  question: string;
  answer: string;
  status: 'pending' | 'answered';
  created_at: string;
};

export type EngagementReview = {
  id: string;
  review_no: string;
  product_id: string;
  product_name: string;
  product_name_ar: string;
  product_image: string;
  customer_name: string;
  customer_name_en: string;
  customer_phone: string;
  rating: number;
  comment: string;
  comment_en: string;
  reply: string;
  status: 'pending' | 'published' | 'hidden';
  created_at: string;
  date: string;
};

export type QuestionKpis = {
  total: number;
  answered: number;
  pending: number;
  response_rate: number;
  avg_response_hours: number;
};

export type ReviewKpis = {
  avg_rating: number;
  total: number;
  pending: number;
  new_reviews: number;
};

type ListRes<T, K> = { data?: T[]; count?: number; kpis?: K };

function qs(params: Record<string, string | number | undefined>): string {
  const u = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && String(v) !== '') u.set(k, String(v));
  });
  const s = u.toString();
  return s ? `?${s}` : '';
}

export async function fetchEngagementQuestions(
  storeId: string,
  query: { q?: string; status?: string; page?: number; per_page?: number } = {},
): Promise<{ rows: EngagementQuestion[]; count: number; kpis: QuestionKpis }> {
  const res = await apiFetch<ListRes<EngagementQuestion, QuestionKpis>>(
    `/stores/${encodeURIComponent(storeId)}/engagement/questions${qs(query)}`,
    { storeId },
  );
  return {
    rows: Array.isArray(res.data) ? res.data : [],
    count: Number(res.count || 0),
    kpis: res.kpis || { total: 0, answered: 0, pending: 0, response_rate: 0, avg_response_hours: 0 },
  };
}

export async function fetchEngagementReviews(
  storeId: string,
  query: { q?: string; status?: string; rating?: string | number; page?: number; per_page?: number } = {},
): Promise<{ rows: EngagementReview[]; count: number; kpis: ReviewKpis }> {
  const res = await apiFetch<ListRes<EngagementReview, ReviewKpis>>(
    `/stores/${encodeURIComponent(storeId)}/engagement/reviews${qs(query)}`,
    { storeId },
  );
  return {
    rows: Array.isArray(res.data) ? res.data : [],
    count: Number(res.count || 0),
    kpis: res.kpis || { avg_rating: 0, total: 0, pending: 0, new_reviews: 0 },
  };
}

export async function createEngagementQuestion(
  storeId: string,
  body: Record<string, string | number>,
): Promise<void> {
  await apiFetch(`/stores/${encodeURIComponent(storeId)}/engagement/questions`, {
    method: 'POST',
    storeId,
    body,
  });
  invalidateApiGetCache(storeId);
}

export async function replyEngagementQuestion(storeId: string, id: string, answer: string): Promise<void> {
  await apiFetch(`/stores/${encodeURIComponent(storeId)}/engagement/questions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    storeId,
    body: { answer },
  });
  invalidateApiGetCache(storeId);
}

export async function createEngagementReview(
  storeId: string,
  body: Record<string, string | number>,
): Promise<void> {
  await apiFetch(`/stores/${encodeURIComponent(storeId)}/engagement/reviews`, {
    method: 'POST',
    storeId,
    body,
  });
  invalidateApiGetCache(storeId);
}

export type ProductReviews = { count: number; average: number; data: { id: string; name: string; name_en: string; rating: number; comment: string; comment_en: string; reply?: string; created_at: string }[] };

export const fetchProductReviews = (storeId: string, productId: string) =>
  apiFetch<ProductReviews>(`/storefront/product-reviews${qs({ store_id: storeId, product_id: productId })}`, { storeId, skipAuth: true });

export const sendProductReview = (storeId: string, productId: string, body: { name: string; comment: string; rating: number }) =>
  apiFetch('/storefront/product-reviews', { method: 'POST', storeId, skipAuth: true, body: { ...body, store_id: storeId, product_id: productId, customer_token: readSfToken(storeId) || undefined } });

export async function patchEngagementReview(
  storeId: string,
  id: string,
  body: { reply?: string; status?: string },
): Promise<void> {
  await apiFetch(`/stores/${encodeURIComponent(storeId)}/engagement/reviews/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    storeId,
    body,
  });
  invalidateApiGetCache(storeId);
}
