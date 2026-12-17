# Souq SaaS — Phase 0 Platform Audit

**Date:** 2026-12-18  
**Mode:** Read-only (Autonomous Master Playbook v2 · Phase 0)  
**Local HEAD:** `156ca72` (`cursor/fix-dev-stack-windows-php82`)  
**Remote `souq/main`:** `e135ba3`  
**Dirty working tree:** ~473 modified/untracked paths (BLOCKER for clean task branches)

> Playbook Phase 0 = inventory only. No production code changes in this pass.  
> Repo locks that still apply: `no-deploy-without-ask`, `owner-fahad-deploy-push-verify`, `zero-mock-saudi-saas`, `do-not-break-working-final`.

---

## 1) Architecture map (verified)

| Layer | Path / host | Notes |
|-------|-------------|--------|
| Admin SPA (Master + Store) | `src/` · Vite/React | Holst tokens · lazy Master tabs |
| Dual API | Laravel `apps/api/` + `public/api/*.php` | Hostinger shared PHP; dual-path must stay in sync |
| DB | Hostinger MySQL `u393490678_ksa` | Live health on **both** giftshop + mieraf returns same DB name |
| Media | R2 / Hostinger `stores/{store_id}/` | Versioned URLs |
| Themes | `src/themes/*` | Flagships + Selia + foundation + common |
| Deploy | `scripts/deploy-fast.mjs` delta FTP | Owner-ask only |
| Git remotes | `souq` (default push) · `origin` (legacy) | Push = Owner only per project lock |

### Live hosts (probe 2026-12-18)

| Host | Health | Resolve |
|------|--------|---------|
| `giftshop-sa.com` | 200 · `active_live_mysql` · DB `u393490678_ksa` | `store-1` · theme **`theme-souq-selia-default`** |
| `mieraf-ksa.com` | 200 · same DB + counts | apex → `store-coffee` · theme **`theme-souq-selia-default`** |
| `souq-default.mieraf-ksa.com` | via central | `store-souq-default` · theme **`theme-souq-global-foundation`** |

**Counts (live health):** stores 5 · products 281 · orders 42 · customers 52.

**Shipping smoke (store-1, city مكة المكرمة, total 150):** HTTP 200 · `matched_zone` set · fee 25 SAR.

---

## 2) Feature inventory (high level)

Labels: **V** verified live · **I** implemented in code · **P** partial · **B** broken/regression risk · **M** missing · **X** blocked by credentials/approval · **L** Owner-locked look (do not redesign)

### Merchant dashboard (`/admin`)

| Module | Status | Evidence / notes |
|--------|--------|------------------|
| Login / Clerk OTP / store email gate | I / V | Live admin path; Master owns email Active/Inactive |
| Home dashboard KPIs / visits charts | I / L | Locked 2026-12-02 look; zero-mock required |
| Products CRUD + variants | I / V | Live products API returns rows |
| Bulk / AI product import | P | New files uncommitted (`StoreAiProductImport`, `ProductImportController`) |
| Categories + custom fields | I / P | Migrations + UI WIP in dirty tree |
| Orders + status + invoice | I / V | Commerce A–Z marked DONE in locks |
| Customers | I | API + UI |
| Shipping zones / methods / calculate | I / V | Live Makkah match OK |
| Payments (Moyasar/Tabby/COD) | I / P | Code present; Connected only with real rows |
| Couriers (SMSA etc.) | I / P | Service classes exist; Not Connected until credentials |
| Inventory / warehouses | I / L | C1–C8 DONE per locks |
| Loyalty / coupons / gift cards | I | Commerce pack |
| Abandoned carts | I | |
| WhatsApp manager | I / P | Meta Cloud API config; per-store settings |
| Social Hub (Meta/TikTok/Snap) | I / P / L | Locked UI; Snap/TikTok may be partial/Not available |
| SEO / Google Site Kit | I / P | OAuth scaffolding; needs real connect |
| Themes + Customize + Page Builder | I / L / P | Selia wire; souq-default DB still foundation |
| Growth Advisor | I / L | Deployed + locked 2026-12-11 |
| AI Studio / Canva / Gemini media | I / P / X | Keys server-side; quotas/packages WIP uncommitted |
| KYC | P | New `StoreKyc` / Master review uncommitted |
| Plans / marketplace / AI add-ons | I / P | Plans.php + entitlements; pricing migrations dirty |
| Hosting / domain | I / P | Hostinger cloud helpers |
| Backup / restore | I | |
| Help chatbot | I / P | |

### Master Admin (`mieraf-ksa.com/master` only)

| Module | Status | Notes |
|--------|--------|-------|
| Stores Active/Inactive + login email | I / L | Master-only |
| Plans / grants / Control Center | I | |
| Themes marketplace publish | I / P | |
| Gemini / AI platform settings | I / P | |
| KYC review | P | Uncommitted |
| Cross-store products/orders | I | |

### Storefronts

| Tenant | Theme (live) | Status |
|--------|--------------|--------|
| Flowers `store-1` | Selia | V — catalog live |
| Coffee `store-coffee` | **Selia** (not HiBrew artisan) | V theme id; coffee UI lock may conflict with live theme |
| Bleco | Flagship car theme (code) | Not re-probed this pass |
| Souq default | Foundation in DB; frontend Selia path in docs | P — theme_id mismatch vs docs/47 intent |

### Commerce core journeys

| Journey | Status |
|---------|--------|
| Product → cart → checkout → order | I / V (prior SPC + docs/42 DONE) |
| Payment webhook paid only server-side | I — must never mark paid on redirect alone |
| Shipping zone → checkout fee | V for Makkah on flowers |
| Customer account (no `/admin`) | I / L |
| Order tracking | I |

---

## 3) Integration inventory (summary)

Full matrix: `docs/SOUQ_API_INTEGRATION_MATRIX.md`.

| Area | Code | Live truth |
|------|------|------------|
| Clerk | Yes | Required for admin OTP |
| Google OAuth / GA / GSC / PSI | Yes | Connect per store; not Instant Connected |
| Meta WhatsApp + Graph social | Yes | Per-store tokens |
| TikTok OAuth/publish | Yes | Env keys; app review may block |
| Snapchat | Publisher class | Often Not Connected / limited |
| Moyasar / Tabby | Gateway services | Per-store enable |
| SMSA courier | Service | Credentials gated |
| Gemini / OpenAI | Services | Server keys only |
| Unifonic / Taqnyat SMS | Config | Per-store prefs |
| Canva Connect | Config | Master testing tab |
| Retell / calling | Playbook Phase 10 | Mostly missing / blocked |
| Clarity | Playbook | Not confirmed wired |
| R2 / CDN media | Dual path PHP | Used |

---

## 4) Data / mock risk

- `src/data/mockData.ts` still large with `INITIAL_*` — **must not** hydrate live API-fail paths as production truth (zero-mock lock).
- `TenantContext.tsx` still references INITIAL heavily — regression risk if live API fails.
- Charts/KPIs: Owner lock requires real API or empty/0 — audit charts in follow-up task `AUD-CHARTS`.

---

## 5) Security / tenant isolation (spot check)

- Server-side `store_id` is the platform law; Master may pick any store but must not leak A→B payloads.
- Provider secrets: names in `.env.example` only — never commit values.
- Dirty tree includes `media-body.json`, tmp HTML, FTP helper scripts — **scan before any commit**.

---

## 6) Regression / risk hotspots

1. **~473 dirty files** vs last commit `156ca72` (2026-12-11) — local ≠ git ≠ possibly live.
2. **giftshop + mieraf health same DB** — confirm flowers Hostinger isolation docs vs current reality.
3. **Coffee live theme = Selia** while `coffee-frontend-ui-lock` assumes HiBrew artisan look.
4. **souq-default** DB `theme-souq-global-foundation` vs Selia wire intent in docs/47.
5. Dual Laravel + `public/api` — fix one without the other = incomplete.
6. Uncommitted AI packages / social AI / KYC / product import — unfinished recovery set.

---

## 7) What is already strong (do not rebuild)

- Shipping zone calculate (Makkah matched)  
- Live MySQL health both hosts  
- Products catalog per `store_id`  
- Commerce A–Z / SPC / inventory / Holst / Selia locks (Owner Fahad)  
- Delta deploy tooling  
- Social Hub locked UI patterns  
- Growth Advisor locked pack  

---

## 8) Audit deliverables created this session

| File | Purpose |
|------|---------|
| `docs/SOUQ_AUDIT.md` | This report |
| `docs/SOUQ_BACKLOG.md` | Prioritized tasks |
| `docs/SOUQ_EXECUTION_LOG.md` | Session progress |
| `docs/SOUQ_API_INTEGRATION_MATRIX.md` | Provider matrix |
| `docs/SOUQ_LAST_THREE_DAYS_RECOVERY_AUDIT.md` | Recovery |
| `docs/SOUQ_ENVIRONMENT_PARITY_REPORT.md` | Local/live parity |
| `docs/SOUQ_REPOSITORY_STRUCTURE.md` | Folder map |
| `docs/SOUQ_OPTIMIZATION_REPORT.md` | Baseline only (no optimize yet) |

---

## 9) Checkpoint (playbook §I)

| Bucket | Summary |
|--------|---------|
| Implemented + verified | Health MySQL, resolve-domain, products, Makkah shipping match, Selia on flowers |
| Implemented not connected | Many gateways/social/AI until merchant credentials |
| Partial / broken risk | Dirty uncommitted mega-WIP; coffee theme vs lock; souq-default theme_id |
| Missing | Calling agents, full Clarity, full LinkedIn, production billing automation depth |
| Local vs live | **Do not match** — 473 dirty files, last commit Dec 11 |
| Last 3 days | Mostly uncommitted local work + chats Dec 13 / Dec 17 — see recovery doc |
| Credentials needed | Consolidated later when blocked (not all keys upfront) |
| Next safe task | See backlog **P0-01** after Owner decides dirty-tree handling |
