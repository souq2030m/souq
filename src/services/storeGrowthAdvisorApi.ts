import { apiFetch } from '../api/client';

export type GrowthCategory =
  | 'upselling'
  | 'cross_selling'
  | 'product_recommendations'
  | 'seo_optimization'
  | 'abandoned_cart'
  | 'whatsapp_automation'
  | 'ai_chatbot'
  | 'ai_calling'
  | 'marketing_campaigns'
  | 'social_automation'
  | 'homepage_optimization'
  | 'checkout_optimization'
  | 'customer_retention'
  | 'loyalty_programs'
  | 'sales_analytics';

export type ExecutionMode =
  | 'recommendation_only'
  | 'merchant_approval'
  | 'preapproved_automation';

export type GrowthSeverity = 'critical' | 'attention' | 'opportunity';
export type GrowthStage = 'pre_order' | 'during_order' | 'post_order';
export type GrowthVerificationType = 'instant' | 'monitoring' | 'external_wait';
export type GrowthActionTier = 'platform' | 'diy' | 'ai' | 'upgrade' | 'merchant_services';

export interface GrowthAllowedAction {
  id: string;
  tier: GrowthActionTier;
  label_ar: string;
  label_en: string;
}

export interface GrowthHealth {
  score: number;
  grade: string;
  breakdown: {
    payments?: number;
    shipping?: number;
    catalog?: number;
    seo?: number;
    conversion?: number;
    retention?: number;
  };
}

export interface GrowthWallet {
  remaining_credits: number;
  daily_limit: number;
  monthly_limit: number;
  used_today: number;
  used_month: number;
}

export interface GrowthSettings {
  execution_mode: ExecutionMode;
  auto_daily_audit: boolean;
  auto_apply_seo: boolean;
  auto_apply_cart_recovery: boolean;
  last_audited_at?: string | null;
}

export interface GrowthRecommendation {
  id: string;
  store_id: string;
  category: GrowthCategory;
  feature_name: string;
  problem_identified: string;
  reason: string;
  supporting_store_data?: Record<string, unknown> | null;
  expected_benefit: string;
  expected_benefit_en?: string;
  expected_benefit_ar?: string;
  implementation_steps: string[];
  implementation_steps_ar?: string[];
  required_credits: number;
  action_key: string;
  manual_config_url?: string | null;
  status: 'pending' | 'approved' | 'executing' | 'completed' | 'skipped' | 'failed';
  severity?: GrowthSeverity;
  verification_type?: GrowthVerificationType;
  stage?: GrowthStage;
  title_ar?: string;
  title_en?: string;
  body_ar?: string;
  body_en?: string;
  allowed_actions?: GrowthAllowedAction[];
  accepted_plan?: {
    option_id?: string | null;
    custom_plan?: string | null;
    plan_text?: string | null;
    execution_mode?: string | null;
    auto_execute?: boolean;
    accepted_at?: string;
  } | null;
  created_at?: string;
  updated_at?: string;
}

export interface GrowthAction {
  id: string;
  store_id: string;
  recommendation_id?: string | null;
  action_type: string;
  merchant_user_id?: string | null;
  execution_mode: ExecutionMode;
  credits_cost: number;
  credits_refunded: number;
  proposed_changes?: Record<string, unknown> | null;
  before_state: Record<string, unknown>;
  after_state?: Record<string, unknown> | null;
  execution_result: 'pending' | 'success' | 'failed' | 'rolled_back';
  error_message?: string | null;
  is_rolled_back: boolean;
  rolled_back_at?: string | null;
  created_at: string;
  recommendation?: GrowthRecommendation | null;
}

export interface GrowthKpis {
  sales_sar: number;
  orders: number;
  avg_order_value_sar: number;
  abandonment_rate_pct: number;
  total_revenue_sar: number;
  paid_orders: number;
  repeat_customers: number;
  retention_rate_pct: number;
}

export interface GrowthOverviewResponse {
  ok: boolean;
  health: GrowthHealth;
  kpis?: GrowthKpis;
  wallet: GrowthWallet;
  settings: GrowthSettings;
  stats: {
    pending_recommendations: number;
    completed_recommendations: number;
  };
  recent_actions: GrowthAction[];
}

export async function fetchGrowthOverview(storeId: string): Promise<GrowthOverviewResponse> {
  return apiFetch('/growth-advisor/overview', {
    method: 'GET',
    storeId,
  });
}

export async function analyzeStoreGrowth(storeId: string): Promise<{ ok: boolean; data: unknown }> {
  return apiFetch('/growth-advisor/analyze', {
    method: 'POST',
    storeId,
  });
}

export async function fetchGrowthRecommendations(
  storeId: string,
  status?: string
): Promise<{ ok: boolean; data: GrowthRecommendation[]; count: number }> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch(`/growth-advisor/recommendations${query}`, {
    method: 'GET',
    storeId,
  });
}

export async function chatGrowthRecommendation(
  storeId: string,
  recId: string,
  body: {
    message: string;
    locale?: 'ar' | 'en';
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  }
): Promise<{ ok: boolean; reply: string; refused_off_topic?: boolean }> {
  return apiFetch(`/growth-advisor/recommendations/${recId}/chat`, {
    method: 'POST',
    storeId,
    body,
  });
}

export async function acceptGrowthRecommendation(
  storeId: string,
  recId: string,
  body: { option_id?: string; custom_plan?: string; plan_text?: string }
): Promise<{ ok: boolean; message: string; data: GrowthRecommendation }> {
  return apiFetch(`/growth-advisor/recommendations/${recId}/accept`, {
    method: 'POST',
    storeId,
    body,
  });
}

export async function verifyGrowthRecommendation(
  storeId: string,
  recId: string
): Promise<{
  ok: boolean;
  verification: { ok: boolean; status: string; message: string; evidence?: Record<string, unknown> };
  data: GrowthRecommendation;
}> {
  return apiFetch(`/growth-advisor/recommendations/${recId}/verify`, {
    method: 'POST',
    storeId,
  });
}

export async function skipGrowthRecommendation(
  storeId: string,
  recId: string
): Promise<{ ok: boolean; message: string }> {
  return apiFetch(`/growth-advisor/recommendations/${recId}/skip`, {
    method: 'POST',
    storeId,
  });
}

export async function updateGrowthSettings(
  storeId: string,
  settings: Partial<GrowthSettings & { daily_credit_limit?: number; monthly_credit_limit?: number }>
): Promise<{ ok: boolean; message: string; data: unknown }> {
  return apiFetch('/growth-advisor/settings', {
    method: 'PUT',
    storeId,
    body: settings,
  });
}

export async function fetchGrowthHistory(
  storeId: string
): Promise<{ ok: boolean; data: { data: GrowthAction[]; total: number } }> {
  return apiFetch('/growth-advisor/history', {
    method: 'GET',
    storeId,
  });
}
