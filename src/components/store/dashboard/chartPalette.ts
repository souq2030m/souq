/**
 * Shared dashboard chart palette — matches Visits by Day (purple peak + cyan/teal bars).
 * Used by Sales vs Profit, Traffic Sources, Visitors by Age.
 */
export const DASHBOARD_CHART_COLORS = [
  '#7b2cbf', // purple peak
  '#9d4edd', // purple soft
  '#48cae4', // cyan
  '#90e0ef', // light cyan
  '#a0c4ff', // soft blue
  '#80ed99', // mint
  '#0077b6', // deep blue
] as const;

export const DASHBOARD_CHART_PURPLE = '#7b2cbf';
export const DASHBOARD_CHART_PURPLE_SOFT = '#9d4edd';
export const DASHBOARD_CHART_CYAN = '#48cae4';
export const DASHBOARD_CHART_CYAN_SOFT = '#90e0ef';
export const DASHBOARD_CHART_BLUE = '#a0c4ff';
export const DASHBOARD_CHART_MINT = '#80ed99';

/** Stale Hostinger greys / old teal — never paint Traffic Sources with these. */
const STALE_TRAFFIC_COLORS = new Set(['#64748b', '#0d9488', '#14b8a6', '#94a3b8', '#6b7280']);

/**
 * Visits-by-Day rainbow for Traffic Sources (channel-stable; index fallback).
 * Ignores stale API greys so local UI matches the Day chart without waiting on API deploy.
 */
export function trafficSourceChartColor(
  name: string | null | undefined,
  index: number,
  apiColor?: string | null,
): string {
  const key = String(name || '').trim().toLowerCase();
  const byChannel: Array<[string, string]> = [
    ['direct', DASHBOARD_CHART_CYAN],
    ['google ads', DASHBOARD_CHART_PURPLE],
    ['googleads', DASHBOARD_CHART_PURPLE],
    ['cpc', DASHBOARD_CHART_PURPLE],
    ['organic', DASHBOARD_CHART_MINT],
    ['whatsapp', DASHBOARD_CHART_MINT],
    ['instagram', DASHBOARD_CHART_PURPLE_SOFT],
    ['tiktok', '#0077b6'],
    ['snapchat', DASHBOARD_CHART_BLUE],
    ['facebook', DASHBOARD_CHART_CYAN_SOFT],
    ['email', DASHBOARD_CHART_PURPLE_SOFT],
    ['youtube', '#0077b6'],
    ['referral', DASHBOARD_CHART_BLUE],
  ];
  for (const [needle, color] of byChannel) {
    if (key === needle || key.includes(needle)) return color;
  }

  const api = typeof apiColor === 'string' ? apiColor.trim() : '';
  if (api && !STALE_TRAFFIC_COLORS.has(api.toLowerCase())) {
    return api;
  }
  // Same pack as Visits by Day bars — rotate so adjacent slices differ
  const order = [2, 0, 1, 5, 4, 3, 6]; // cyan, purple, soft purple, mint, blue, light cyan, deep
  const pick = order[index % order.length] ?? index;
  return DASHBOARD_CHART_COLORS[pick % DASHBOARD_CHART_COLORS.length];
}
