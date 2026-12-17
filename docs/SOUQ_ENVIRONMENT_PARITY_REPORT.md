# Environment Parity Report

**Updated:** 2026-12-18 · Phase 0  
**Rule:** Do not claim local = live without same tests + build evidence.

---

## Environments in this project

| Env | URL / path | Role |
|-----|------------|------|
| **Local** | Vite `:3011` / API `:8010` (typical) | Dev |
| **Flowers live** | `https://giftshop-sa.com` | Storefront + `/admin` for `store-1` |
| **Central live** | `https://mieraf-ksa.com` | Coffee/Bleco/new stores + Master + souq-default admin |
| **Souq default SF** | `https://souq-default.mieraf-ksa.com` | Template storefront |
| **Staging** | Not clearly separate from live Hostinger | Often = live with care |

---

## Build / commit identity

| Surface | Commit / build | Notes |
|---------|----------------|-------|
| Local git HEAD | `156ca72` (2026-12-11) + **473 dirty files** | Not a clean release |
| `souq/main` | `e135ba3` (2026-12-03) | Behind local branch tip |
| Flowers live build id | **Not proven** this pass | Need `index`/`asset` hash or deploy manifest compare |
| Central live build id | **Not proven** | `.deploy-manifests/*.json` dirty locally |

**Parity verdict:** Local working tree **≠** clean git **≠** proven live artifact. Treat as **MISMATCH** until P1-01.

---

## Live probe snapshot (2026-12-18)

| Test ID | Env | Expected | Actual | Result |
|---------|-----|----------|--------|--------|
| H-01 | flowers `/api/health` | MySQL live | 200 · `active_live_mysql` · `u393490678_ksa` | PASS |
| H-02 | central `/api/health` | MySQL live | Same DB + counts as flowers | PASS (note: same DB name) |
| R-01 | resolve giftshop-sa.com | store-1 | store-1 · Selia | PASS |
| R-02 | resolve mieraf-ksa.com | coffee or marketing | **store-coffee · Selia** | PASS resolve / NOTE theme |
| R-03 | resolve souq-default… | souq-default | foundation theme_id | PASS resolve / NOTE vs Selia docs |
| P-01 | products store-1 | rows or empty | 200 · product data | PASS |
| P-02 | products store-coffee | rows | 200 · product data | PASS |
| S-01 | shipping calc Makkah store-1 | matched_zone when zones exist | matched_zone + fee 25 | PASS |

---

## Config / flags (names only)

| Concern | Finding |
|---------|---------|
| DB | Live health reports **one** MySQL name for both hosts — revisit flowers-isolation docs |
| Feature flags | Per-store plans in DB; local dirty `Plans.php` may differ from live |
| Provider connection | Per-store; empty = Not Connected |
| CDN / cache | Deploy uses hashed chunks + snap lock; stale chunk risk if partial FTP |

---

## Critical journey parity (status)

| Journey | Local | Live | Notes |
|---------|-------|------|-------|
| Login admin | Not browser-tested this pass | Path exists | Need session smoke later |
| Product list | Dirty code | API OK | UI deploy unknown |
| Checkout + shipping fee | Dirty coffee fulfillment files | Shipping API OK flowers | Full checkout UI not re-run |
| Payment webhook | Code present | Not sandbox-tested this pass | BLOCKED until keys |
| Subscription entitlement | Dirty migrations | Unknown live | |
| AI Advisor | Locked pack claimed deployed | Not re-probed UI | |
| Social Connected status | Locked UI | Must be real or Not Connected | |

---

## Arabic / theme / responsive

Not fully visually re-tested this Phase 0 pass. Track under P2 tasks. Live theme note: coffee apex is **Selia**, not HiBrew artisan.

---

## Next parity actions

1. Compare `.deploy-manifests` vs live asset hashes (read-only).  
2. Owner: which Hostinger account currently serves giftshop API (same DB observation).  
3. After G0: one smoke script per host for login bounce + catalog + checkout calculate.
