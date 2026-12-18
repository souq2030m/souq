# Dirty Tree Classification (P0-01)

**Date:** 2026-12-18  
**Branch context:** `docs/souq-phase0-audit` (+ uncommitted WIP from prior agents)  
**HEAD commit:** `b7c573b` (look-UI read-first) · prior tip before WIP: `156ca72`  
**Rule:** Do **not** `git add .` · do **not** discard · do **not** touch locked look while classifying.

~**470+** modified/untracked paths clustered below. Counts approximate.

| Cluster | ~Count | Risk if committed blindly | Suggested task branches (later) |
|---------|-------:|---------------------------|----------------------------------|
| `src/` other (api client, i18n, utils, auth, …) | 135 | Medium — mixed concerns | Split by feature |
| `apps/api/` Laravel | 71 | High — migrations + commerce | `fix/api-*` per topic |
| `src/components/store/` | 69 | High — merchant UI | One screen per branch |
| `public/images/` | 38 | Medium — assets only | media pack branch |
| `src/themes/coffeeRoasters/` | 38 | **LOCKED look** — Owner unlock only | coffee checkout-only if needed |
| `src/themes/souqSelia/` | 37 | Look-sensitive | Owner unlock / Selia-only tasks |
| `public/api/` dual path | 22 | High — must match Laravel | with matching API task |
| `scripts/` | 19 | Ops | separate |
| other / tmp / qa | 19 | **Do not commit** tmp HTML, `$nullgit`, `media-body.json` without review | delete/archive after confirm |
| `src/components/master/` | 14 | Master-only | master tasks |
| `src/components/storefront/` | 12 | Checkout paths | commerce branch |
| `.cursor/` | 3 | Rules OK | with docs |

## Recovery map (Dec 13 list × code)

| ID | Topic | Cluster | Status after 2026-12-18 probe |
|----|-------|---------|--------------------------------|
| R-02 | Categories ⋮ clip | store-ui | **Code uses `FloatingPopover`** — browser QA still needed |
| R-03 | Products sync button remove | store-ui | No obvious Sync CTA in current `StoreProducts` grep — confirm live UI |
| R-04 | AI `/api/media` 500 + overlap | api + AI UI | **GET `/api/media` + `/api/ai-media/quota` = 200** live — generate/overlap UI still open |
| R-05 | Live DB card off merchant | master | **FIXED P0-06** — removed from `StoreSettings` · Master-only (`MasterSettings` + `MasterGeneralView`) |
| R-07 | Language pill hide | StoreTopBar PrefsSwitcher | Still shown on store admin topbar — needs Owner intent (hide vs keep) |
| R-08 | 4 discount types | store-ui + ProductController | UI panel + API `persistDiscountMeta` in `products.data` — **finish verify save/load** |
| R-01 | Coffee checkout OTP test | coffee + storefront | Local WIP present — **test evidence missing** |
| — | AI packages / Social AI / KYC / import | api + store-ui | Large uncommitted features — separate branches |

## Safe commit order (Owner-approved session)

1. Docs / rules only (done: Phase 0 + look READ FIRST)  
2. Disposable cleanup list for Owner (`tmp-*.html`, `$nullgit`, …) — ask before delete  
3. Isolated bug: discount persist verify OR categories browser QA  
4. Never batch Selia + coffee + Master + API in one commit  

## Ban

- Committing coffee/Selia look “fixes” without Owner unlock  
- Committing secrets / `.env` / raw `media-body.json` if sensitive  
- Force-push / reset of dirty WIP  
