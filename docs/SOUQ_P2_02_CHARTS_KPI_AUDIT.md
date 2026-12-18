# P2-02 — Chart / KPI real-data audit (`AUD-CHARTS`)

**Date:** 2026-12-18 · code inventory (no chart redesign)

## Verdict

Store dashboard / reports / analytics paths already carry **zero-mock comments** and empty states. No new invent formulas found that need emergency strip in this pass.

## Surfaces checked

| File | Invent risk | Notes |
|------|-------------|-------|
| `StoreDashboard.tsx` | Low | Explicit: no `orders×N` visits; profit from cost when present |
| `StoreReports.tsx` | Low | No invent growth / ROAS / device split |
| `ReportsOverview.tsx` | Low | Funnel mid-stages only from API |
| `StoreChannelPerformance.tsx` | Low | Offline fallback does not invent visits |
| `CustomerJourneyFunnel.tsx` | Low | Parent stages / analytics only |
| `StoreAnalytics.tsx` | Low | GA4 / tracking empty copy |
| `ReportsCampaigns.tsx` | Low | Spend/ROAS API only |
| `VisitsOrdersChart.tsx` | Scale only | SVG uses `orders * 8` for **pixel scale**, not fake visit counts |

## Residual / Owner

| Item | Action |
|------|--------|
| Live KPI vs API mismatch | Senior-SQA style probe per store after deploy |
| Master charts | Separate if Owner unlocks Master KPI audit |
| `AUD-CHARTS` deep browser | Owner login matrix |

**Status:** Inventory **DONE** — no code change required this slice.
