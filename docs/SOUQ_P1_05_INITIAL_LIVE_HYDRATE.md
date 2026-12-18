# P1-05 — `INITIAL_*` never live-hydrate on API fail

**Date:** 2026-12-18  
**Refs:** `docs/29` Wave 3.6 · zero-mock rules

## Policy

| Mode | Allowed |
|------|---------|
| `API_MODE` / live Hostinger | Empty / last real cache / API rows only — **no** `INITIAL_*` reinject on fail |
| Offline mock (`!isApiEnabled()`) | `INITIAL_*` OK for local demo |

## Findings → fixes (this slice)

| Spot | Before | After |
|------|--------|-------|
| `TenantContext` stores boot | Always merge `INITIAL_STORES` (fake KPI max) | **API_MODE:** saved list as-is or `[]` |
| `couponsMap` init | `isLiveApiActive()` only → seed before Sanctum | **`API_MODE` → `{}`** |
| Boot catch `/stores` fail | Already keep prev / empty in API_MODE | Unchanged (OK) |
| Soft refresh | API early-return; mock-only INITIAL heal | Unchanged (OK) |
| `mergeProductCatalogExtras` | Filled blanks from `INITIAL_PRODUCTS` on live | **Skip seed when `isApiEnabled()`** |

## Still mock-only (OK)

- `mockData.ts` itself  
- Soft refresh / boot branches behind `!API_MODE`  
- Default context stub values (unused when Provider mounts)

## Deploy

UI change — live after Owner `deploy:fast*` ask. No API deploy required for this slice.
