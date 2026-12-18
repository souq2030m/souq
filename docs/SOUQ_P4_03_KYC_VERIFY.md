# P4-03 — KYC merchant + Master review (verify)

**Date:** 2026-12-18  
**Scope:** Inspect only — no KYC redesign / no Instant approve invent  
**Rules:** zero-mock · `store_id` · AR/EN · Master-only approve

---

## Verdict

| Surface | Status |
|---------|--------|
| Store UI | Present — `StoreKyc.tsx` · sidebar under pages/KYC · Holst |
| Master UI | Present — `MasterKycReview.tsx` · approve/reject/resubmit + reason |
| API (Hostinger router) | Present — `public/api/store_kyc_ops.php` via `live_extensions*.php` |
| API (Laravel `api.php`) | **DONE K1** — `StoreKycController` + migration · dual-path with `store_kyc_ops.php` |
| Submit → status | **`pending`** (not Instant approved) |
| Master PATCH | Master portal + bearer · statuses under_review/approved/rejected/needs_resubmit |
| Isolation | One row per `store_id` · duplicate doc-hash check across stores |
| Empty | No fake KYC rows · draft until merchant fills |
| i18n | `navKyc` EN/AR in dict · UI branches `isAr` |

---

## Gaps (optional Owner unlock)

| ID | Gap |
|----|-----|
| **K1** | ~~Laravel dual-path missing~~ → **CODE DONE** (`StoreKycController` + migration) |
| **K2** | Live deploy of KYC pack still Owner ask (uncommitted / not claimed live) |
| **K3** | E2E browser Master approve after real submit — Owner login |

**Not a gap:** Instant self-approve — submit correctly stays `pending`.

---

## Code map

| Layer | Path |
|-------|------|
| Store | `src/components/store/StoreKyc.tsx` |
| Master | `src/components/master/MasterKycReview.tsx` |
| Client API | `src/api/tenantApi.ts` (`/store/kyc`, `/master/kyc`) |
| Requirements | `src/services/kycRequirements.ts` |
| PHP ops | `public/api/store_kyc_ops.php` |
| Wire | `live_extensions.php` / `live_extensions_r2.php` |

---

## Status

**P4-03 VERIFY + K1 CODE DONE** · migrate + `deploy:api` ask · live E2E Owner
